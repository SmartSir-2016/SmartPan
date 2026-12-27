import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { existsSync, createWriteStream } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import {
  AppError,
  badRequest,
  conflict,
  isAbortError,
  notFound,
} from './errors.js';
import { Pan115Client, normalizeCookie, sortFileEntries } from './pan115.js';
import { normalize123Credentials } from './pan123.js';
import { createQrLoginSession, login123WithPassword, pollQrLogin } from './pan123web.js';
import { TransferManager } from './transfer.js';
import {
  GUANGYA_DEFAULT_CLIENT_ID,
  clearGuangyaTokenCache,
  generateGuangyaDeviceId,
  generateGuangyaPlayDeviceId,
  guangyaTokenSubject,
  normalizeGuangyaPhone,
} from './guangya.js';
import {
  accountConnected,
  accountHasCredentials,
  accountPanSignature,
  accountProvider,
  accountTokenSaver,
  createPanClient,
  isPanItemId,
  panOptionsForAccount,
} from './providers.js';
import { runtimeInfo } from './config.js';
import { checkForUpdate } from './update.js';
import { AV_PREFIXES, normalizeAvPrefixes } from './av-prefixes.js';
import {
  DEFAULT_EXTENSIONS,
  VIDEO_SIZE_UNITS,
  normalizeExtensions,
  normalizeLocalDir,
  normalizeMinVideoSize,
  suggestLocalDir,
  ensureWithin,
  validateBaseUrl,
  validatePlayMode,
} from './strm.js';
import { refreshEmby, testEmby, listEmbyLibraries } from './emby.js';
import { computeNextRun, libraryNextRunAt, normalizeSchedule } from './schedule.js';
import { AUTOMATION_ACTION_TYPES, AUTOMATION_TRIGGER_TYPES, normalizeAutomation } from './automation.js';

const BODY_LIMIT = 1024 * 1024;
const QR_TTL_MS = 5 * 60 * 1000;
const PAN123_QR_TTL_MS = 5 * 60 * 1000;

const VIDEO_MIME = {
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  ts: 'video/mp2t',
  m2ts: 'video/mp2t',
  avi: 'video/x-msvideo',
  mov: 'video/quicktime',
  wmv: 'video/x-ms-wmv',
  flv: 'video/x-flv',
  mpg: 'video/mpeg',
  mpeg: 'video/mpeg',
  rmvb: 'application/vnd.rn-realmedia-vbr',
  iso: 'application/x-iso9660-image',
};

function sendJson(res, status, data) {
  if (res.headersSent) return;
  const payload = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': payload.length,
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function sendText(res, status, text) {
  if (res.headersSent) return;
  const body = Buffer.from(String(text));
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw new AppError(413, '请求内容过大', 'payload_too_large');
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  const content = Buffer.concat(chunks).toString('utf8');
  try {
    return JSON.parse(content);
  } catch {
    throw badRequest('请求内容不是有效的 JSON');
  }
}

function clientIp(req) {
  return req.socket?.remoteAddress || 'unknown';
}

function requestOrigin(req, trustProxy = true) {
  const forwardedProto = trustProxy
    ? String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim()
    : '';
  const protocol = forwardedProto === 'https' ? 'https' : req.socket?.encrypted ? 'https' : 'http';
  const forwardedHost = trustProxy
    ? String(req.headers['x-forwarded-host'] || '').split(',')[0].trim()
    : '';
  const host = forwardedHost || req.headers.host;
  try {
    return new URL(`${protocol}://${host}`).origin;
  } catch {
    return `${protocol}://127.0.0.1`;
  }
}

function networkSuggestions(req, config) {
  const result = [];
  const seen = new Set();
  const add = (label, value) => {
    if (!value || seen.has(value)) return;
    seen.add(value);
    result.push({ label, value });
  };
  add('当前访问地址', requestOrigin(req, config.trustProxy));
  // 容器里的网卡地址（172.x）通常不可从 Emby 访问，只有当前访问地址有意义。
  if (!existsSync('/.dockerenv') && config.trustProxy) {
    for (const entries of Object.values(os.networkInterfaces())) {
      for (const entry of entries || []) {
        if (entry.family === 'IPv4' && !entry.internal && !entry.address.startsWith('169.254.')) {
          add('局域网', `http://${entry.address}:${config.port}`);
        }
      }
    }
  }
  return result;
}

function taskView(task) {
  const active = task.status === 'running' || task.status === 'queued';
  return {
    ...task,
    canCancel: active,
    progress: Number(task.progress) || 0,
  };
}

function accountView(account, activeId = '') {
  if (!account) return null;
  const total = Number(account.spaceTotal) || 0;
  const used = Number(account.spaceUsed) || 0;
  return {
    id: account.id,
    name: account.name,
    userName: account.userName,
    userId: account.userId,
    vip: account.vip === true,
    vipLabel: account.vipLabel || '',
    vipLevel: account.vipLevel || '',
    vipExpireAt: account.vipExpireAt || null,
    forever: account.forever === true,
    spaceTotal: total,
    spaceUsed: used,
    spacePercent: total > 0 ? Math.min(100, Math.round((used / total) * 1000) / 10) : 0,
    provider: accountProvider(account),
    loginMode: accountProvider(account) === '123' ? (account.loginMode === 'web' ? 'web' : 'open') : '',
    clientId: account.clientId || '',
    phoneNumber: account.phoneNumber || '',
    hasClientSecret: Boolean(account.clientSecret),
    hasAccessToken: Boolean(account.accessToken),
    hasRefreshToken: Boolean(account.refreshToken),
    hasClientAccessToken: Boolean(account.clientAccessToken),
    hasClientRefreshToken: Boolean(account.clientRefreshToken),
    connected: accountConnected(account),
    checkedAt: account.checkedAt || null,
    createdAt: account.createdAt || null,
    active: account.id === activeId,
  };
}

function accountsView(store) {
  const activeId = store.settings.activeAccountId || store.activeAccount?.id || '';
  return store.accounts.map((account) => accountView(account, activeId));
}

function normalizeCoverPosition(value, fallback = '50% 50%') {
  const match = String(value || '').trim().match(/^(\d{1,3})%\s+(\d{1,3})%$/);
  if (!match) return fallback;
  const x = Math.min(100, Math.max(0, Number(match[1])));
  const y = Math.min(100, Math.max(0, Number(match[2])));
  return `${x}% ${y}%`;
}

function normalizeCoverZoom(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 100;
  return Math.min(300, Math.max(100, Math.round(number)));
}

function libraryView(library, sync, strmDir = '/strm', store = null) {
  const { currentLog, ...rest } = library;
  const account = store?.getAccount(library.accountId);
  return {
    ...rest,
    accountName: account?.name || account?.userName || '',
    localPath: path.join(strmDir, library.localDir),
    coverPosition: normalizeCoverPosition(library.coverPosition),
    coverZoom: normalizeCoverZoom(library.coverZoom),
    coverUrl: library.coverVersion
      ? `/api/libraries/${encodeURIComponent(library.id)}/cover?v=${encodeURIComponent(library.coverVersion)}`
      : '',
    logCount: Array.isArray(currentLog) ? currentLog.length : 0,
    activeTask: sync.activeForLibrary(library.id),
  };
}

function keywordList(value, label) {
  const source = Array.isArray(value)
    ? value
    : String(value ?? '')
      .split(/[,，;；\n]+/)
      .filter((item) => item !== '');
  const result = [];
  for (const item of source) {
    const text = String(item ?? '').trim();
    if (!text) continue;
    if (text.length > 60) throw badRequest(`${label}不能超过 60 个字符：${text.slice(0, 20)}…`);
    if (result.some((entry) => entry.toLowerCase() === text.toLowerCase())) continue;
    result.push(text);
  }
  if (result.length > 50) throw badRequest(`${label}最多 50 个，请精简后再保存`);
  return result;
}

function overlaps(a, b) {
  const left = path.resolve(a);
  const right = path.resolve(b);
  return left === right || left.startsWith(`${right}${path.sep}`) || right.startsWith(`${left}${path.sep}`);
}

function normalizeLibrary(body, current, { config, libraries, accounts = [], activeAccountId = '' }) {
  const name = String(body.name ?? current?.name ?? '').trim();
  if (!name) throw badRequest('请填写媒体库名称');
  if (name.length > 60) throw badRequest('媒体库名称不能超过 60 个字符');

  const remoteCid = String(body.remoteCid ?? current?.remoteCid ?? '0').trim();
  if (!isPanItemId(remoteCid)) throw badRequest('网盘文件夹 ID 不正确');

  const remotePath = String(body.remotePath ?? current?.remotePath ?? '根目录').trim() || '根目录';
  if (remotePath.length > 500) throw badRequest('远程路径过长');

  const defaultDir = suggestLocalDir(name, libraries.filter((item) => item.id !== current?.id).map((item) => item.localDir));
  const localDir = normalizeLocalDir(body.localDir ?? current?.localDir ?? defaultDir);
  const playMode = validatePlayMode(body.playMode ?? current?.playMode ?? 'redirect');
  const extensions = normalizeExtensions(body.extensions ?? current?.extensions ?? DEFAULT_EXTENSIONS);

  const group = String(body.group ?? current?.group ?? '').trim();
  if (group.length > 40) throw badRequest('分组目录不能超过 40 个字符');

  let accountId = String(body.accountId ?? current?.accountId ?? activeAccountId ?? '').trim();
  if (accounts.length > 0) {
    if (accountId && !accounts.some((item) => item.id === accountId)) {
      throw badRequest('选择的网盘账号不存在');
    }
    if (!accountId) accountId = activeAccountId || accounts[0].id;
  } else {
    accountId = '';
  }

  const scanMode = body.scanMode === undefined ? (current?.scanMode || 'update') : body.scanMode;
  if (scanMode !== 'update' && scanMode !== 'rebuild') {
    throw badRequest('扫描方式只能是「更新」或「重建」');
  }

  const rawInterval = body.requestIntervalMs === undefined
    ? (current?.requestIntervalMs ?? 0)
    : body.requestIntervalMs;
  const requestIntervalMs = Number(rawInterval);
  if (!Number.isFinite(requestIntervalMs) || requestIntervalMs < 0 || requestIntervalMs > 10000) {
    throw badRequest('API 额外补偿间隔需在 0 到 10000 毫秒之间');
  }

  const rawMinVideoSize = body.minVideoSize === undefined
    ? (current?.minVideoSize ?? 1)
    : body.minVideoSize;
  const minVideoSizeNumber = Number(rawMinVideoSize);
  if (!Number.isFinite(minVideoSizeNumber) || minVideoSizeNumber < 0) {
    throw badRequest('最小视频大小需为不小于 0 的数字');
  }
  const requestedSizeUnit = String(
    body.minVideoSizeUnit === undefined
      ? (current?.minVideoSizeUnit || 'MB')
      : body.minVideoSizeUnit,
  ).trim().toUpperCase();
  if (!VIDEO_SIZE_UNITS.includes(requestedSizeUnit)) {
    throw badRequest('最小视频大小单位只支持 KB 或 MB');
  }
  const minVideoSize = normalizeMinVideoSize(minVideoSizeNumber, requestedSizeUnit);

  const rawSchedule = body.schedule && typeof body.schedule === 'object'
    ? { ...(current?.schedule || {}), ...body.schedule }
    : (current?.schedule || { mode: 'manual' });
  if (rawSchedule.mode === 'interval') {
    const intervalMinutes = Number(rawSchedule.intervalMinutes);
    if (!Number.isInteger(intervalMinutes) || intervalMinutes < 5 || intervalMinutes > 10080) {
      throw badRequest('执行间隔需在 5 分钟到 7 天之间');
    }
  }
  const schedule = normalizeSchedule(rawSchedule);

  const excludeDirKeywords = body.excludeDirKeywords === undefined
    ? (current?.excludeDirKeywords || [])
    : keywordList(body.excludeDirKeywords, '排除目录关键词');
  const excludeFileKeywords = body.excludeFileKeywords === undefined
    ? (current?.excludeFileKeywords || [])
    : keywordList(body.excludeFileKeywords, '排除文件关键词');

  for (const other of libraries) {
    if (current && other.id === current.id) continue;
    if (overlaps(path.join(config.strmDir, localDir), path.join(config.strmDir, other.localDir))) {
      throw conflict(`本地目录与「${other.name}」重叠，请换一个目录`);
    }
  }

  return {
    name,
    group,
    accountId,
    remoteCid,
    remotePath,
    localDir,
    playMode,
    scanMode,
    requestIntervalMs,
    extensions,
    minVideoSize: minVideoSize.value,
    minVideoSizeUnit: minVideoSize.unit,
    excludeDirKeywords,
    excludeFileKeywords,
    schedule,
    nextRunAt: libraryNextRunAt({ ...current, schedule }),
    deleteOrphans: body.deleteOrphans === undefined ? current?.deleteOrphans !== false : Boolean(body.deleteOrphans),
    includeHidden: body.includeHidden === undefined ? current?.includeHidden === true : Boolean(body.includeHidden),
    enabled: body.enabled === undefined ? current?.enabled !== false : Boolean(body.enabled),
  };
}

function normalizeOrganizeTarget(body, current, { config, accounts = [], activeAccountId = '' }) {
  const name = String(body.name ?? current?.name ?? '').trim();
  if (!name) throw badRequest('请填写整理目录名称');
  if (name.length > 60) throw badRequest('整理目录名称不能超过 60 个字符');
  const cid = String(body.cid ?? current?.cid ?? '').trim();
  if (!isPanItemId(cid)) throw badRequest('网盘目录 ID 不正确');
  const pathValue = String(body.path ?? current?.path ?? '根目录').trim() || '根目录';
  if (pathValue.length > 500) throw badRequest('整理目录路径过长');

  let accountId = String(body.accountId ?? current?.accountId ?? activeAccountId ?? '').trim();
  if (accounts.length > 0) {
    if (accountId && !accounts.some((item) => item.id === accountId)) {
      throw badRequest('选择的网盘账号不存在');
    }
    if (!accountId) accountId = activeAccountId || accounts[0].id;
  } else {
    accountId = '';
  }

  const rawSchedule = body.schedule && typeof body.schedule === 'object'
    ? body.schedule
    : current?.schedule || {};
  const mode = rawSchedule.mode || 'daily';
  if (!['manual', 'daily', 'weekly', 'interval'].includes(mode)) throw badRequest('定时模式不正确');
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(rawSchedule.time || ''))
    ? String(rawSchedule.time)
    : '03:00';
  const weekdays = Array.isArray(rawSchedule.weekdays)
    ? [...new Set(rawSchedule.weekdays.map(Number).filter((day) => day >= 0 && day <= 6))]
    : (Array.isArray(current?.schedule?.weekdays) ? current.schedule.weekdays : [1]);
  const intervalMinutes = Number(rawSchedule.intervalMinutes ?? current?.schedule?.intervalMinutes ?? 1440);
  if (mode === 'interval' && (!Number.isInteger(intervalMinutes) || intervalMinutes < 10 || intervalMinutes > 10080)) {
    throw badRequest('整理间隔需在 10 分钟到 7 天之间');
  }
  const schedule = {
    mode,
    time,
    weekdays: weekdays.length > 0 ? weekdays : [1],
    intervalMinutes: Number.isInteger(intervalMinutes) ? intervalMinutes : 1440,
  };

  const enabled = body.enabled === undefined ? current?.enabled !== false : Boolean(body.enabled);
  const allowAI = body.allowAI === undefined ? current?.allowAI !== false : Boolean(body.allowAI);
  const autoApply = body.autoApply === undefined ? current?.autoApply !== false : Boolean(body.autoApply);
  const namingMode = body.namingMode === undefined
    ? (current?.namingMode === 'av' ? 'av' : 'movie')
    : (body.namingMode === 'av' ? 'av' : 'movie');
  const mediaType = body.mediaType === undefined
    ? (['auto', 'movie', 'tv'].includes(current?.mediaType) ? current.mediaType : 'auto')
    : (['auto', 'movie', 'tv'].includes(body.mediaType) ? body.mediaType : 'auto');
  const rawBatchSize = body.batchSize ?? current?.batchSize ?? 60;
  const batchSize = Number(rawBatchSize);
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 120) {
    throw badRequest('每次整理数量需在 1 到 120 之间');
  }
  return {
    name,
    accountId,
    cid,
    path: pathValue,
    enabled,
    allowAI,
    autoApply,
    namingMode,
    mediaType,
    batchSize,
    schedule,
    nextRunAt: enabled ? computeNextRun(schedule) : null,
  };
}

function proxyHost(req) {
  try {
    return new URL(requestOrigin(req)).hostname;
  } catch {
    return '127.0.0.1';
  }
}

function proxyView(proxy, proxies, req) {
  const runtime = proxies.status(proxy.id);
  const port = runtime.port || proxy.listenPort;
  return {
    ...proxy,
    running: runtime.running,
    runtimePort: port,
    runtimeError: runtime.error || '',
    lastClient: runtime.lastClient || null,
    entry: proxy.publicEntry || `http://${proxyHost(req)}:${port}`,
  };
}

function normalizeProxy(body, current, { config, existing }) {
  const name = String(body.name ?? current?.name ?? '').trim();
  if (!name) throw badRequest('请填写反代名称');
  if (name.length > 60) throw badRequest('反代名称不能超过 60 个字符');

  const rawUrl = String(body.embyUrl ?? current?.embyUrl ?? '').trim();
  let embyUrl;
  try {
    const parsed = new URL(rawUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
    parsed.search = '';
    parsed.hash = '';
    parsed.pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    embyUrl = parsed.toString().replace(/\/$/, '');
  } catch {
    throw badRequest('Emby 地址格式不正确');
  }

  const apiKey = String(body.apiKey ?? current?.apiKey ?? '').trim();
  if (!apiKey) throw badRequest('请填写 Emby API Key');
  if (apiKey.length > 1000) throw badRequest('Emby API Key 过长');

  const listenPort = Number(body.listenPort ?? current?.listenPort ?? 18096);
  if (!Number.isInteger(listenPort) || listenPort < 1024 || listenPort > 65535) {
    throw badRequest('反代端口需在 1024 到 65535 之间');
  }
  if (listenPort === config.port) throw badRequest('反代端口不能与 SmartPan 主端口相同');
  for (const item of existing) {
    if (current && item.id === current.id) continue;
    if (Number(item.listenPort) === listenPort) {
      throw conflict(`端口 ${listenPort} 已被「${item.name}」使用`);
    }
  }

  const strmRoot = String(body.strmRoot ?? current?.strmRoot ?? '').trim().replace(/\/+$/, '');
  if (strmRoot && !path.isAbsolute(strmRoot)) {
    throw badRequest('Emby 看到的 STRM 根路径必须是绝对路径');
  }

  const clientUserAgent = String(body.clientUserAgent ?? current?.clientUserAgent ?? '').trim();
  if (clientUserAgent.length > 300 || /[\r\n]/.test(clientUserAgent)) {
    throw badRequest('客户端 User-Agent 不能超过 300 字符，也不能包含换行');
  }
  const streamMode = ['auto', 'redirect', 'relay'].includes(body.streamMode ?? current?.streamMode)
    ? (body.streamMode ?? current?.streamMode)
    : 'auto';

  const rawEntry = String(body.publicEntry ?? current?.publicEntry ?? '').trim().replace(/\/+$/, '');
  let publicEntry = '';
  if (rawEntry) {
    try {
      const parsed = new URL(rawEntry);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      publicEntry = parsed.toString().replace(/\/$/, '');
    } catch {
      throw badRequest('反代入口格式不正确');
    }
  }

  return {
    name,
    embyUrl,
    apiKey,
    listenPort,
    strmRoot,
    clientUserAgent,
    streamMode,
    publicEntry,
    skipTlsVerify: body.skipTlsVerify === undefined
      ? current?.skipTlsVerify === true
      : Boolean(body.skipTlsVerify),
    enabled: body.enabled === undefined
      ? current?.enabled !== false
      : Boolean(body.enabled),
  };
}

export function publicSettings(store) {
  const settings = store.settings;
  return {
    avPrefixes: Array.isArray(settings.avPrefixes) ? settings.avPrefixes : [],
    builtinAvPrefixes: AV_PREFIXES,
    streamBaseUrl: settings.streamBaseUrl || '',
    authUsername: store.state?.auth?.username || 'smartpan',
    authDefault: store.state?.auth?.isDefault === true,
    streamToken: settings.streamToken,
    embyUrl: settings.embyUrl || '',
    embyApiKey: settings.embyApiKey || '',
    autoRefreshEmby: settings.autoRefreshEmby !== false,
    downloadUserAgent: settings.downloadUserAgent || '',
    maxScanDepth: Number(settings.maxScanDepth) || 12,
    requestIntervalMs: Number.isFinite(Number(settings.requestIntervalMs))
      ? Number(settings.requestIntervalMs)
      : 300,
    organizeIntervalMs: Number(settings.organizeIntervalMs) || 1500,
    organizeScanDepth: Number(settings.organizeScanDepth) || 3,
    organizeAiMaxCalls: Number.isFinite(Number(settings.organizeAiMaxCalls))
      ? Number(settings.organizeAiMaxCalls)
      : 8,
    tmdbApiKey: settings.tmdbApiKey || '',
    omdbApiKey: settings.omdbApiKey || '',
    tmdbLanguage: settings.tmdbLanguage || 'zh-CN',
    tmdbApiBase: settings.tmdbApiBase || 'https://api.themoviedb.org',
    tmdbImageBase: settings.tmdbImageBase || 'https://image.tmdb.org',
    tmdbRequestIntervalMs: Number.isFinite(Number(settings.tmdbRequestIntervalMs))
      ? Number(settings.tmdbRequestIntervalMs)
      : 250,
    tmdbProxyEnabled: settings.tmdbProxyEnabled === true,
    tmdbProxyUrl: settings.tmdbProxyUrl || '',
    tmdbProxyUsername: settings.tmdbProxyUsername || '',
    tmdbProxyPassword: settings.tmdbProxyPassword || '',
    aiBaseUrl: settings.aiBaseUrl || '',
    aiApiKey: settings.aiApiKey || '',
    aiModel: settings.aiModel || 'gpt-4o-mini',
    cookieSet: Boolean(store.accounts.some((item) => accountHasCredentials(item)) || settings.cookie),
    updatedAt: settings.updatedAt,
  };
}

function decodeName(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function createApi({ config, store, sync, auth, proxies, organizer, logs, logger = console, webdav = null, mounts = null, posterwall = null, automations = null }) {
  const qrSessions = new Map();
  const pan123QrSessions = new Map();
  const panCache = new Map();
  const playPanCache = new Map();
  const accountRefreshAt = new Map();
  const guangyaSmsSessions = new Map();
  const guangyaSmsCooldown = new Map();
  const guangyaPlaySmsSessions = new Map();
  const guangyaPlaySmsCooldown = new Map();
  const transfers = new TransferManager({
    store,
    config,
    logger,
    panForAccount: (accountId) => getPan(accountId),
  });
  const ACCOUNT_AUTO_REFRESH_MS = 5 * 60 * 1000;
  const GUANGYA_SMS_TTL_MS = 10 * 60 * 1000;
  const GUANGYA_SMS_COOLDOWN_MS = 60 * 1000;

  function accountFor(id = '') {
    return id ? store.getAccount(id) : store.activeAccount;
  }

  function getPan(accountId = '') {
    const account = accountFor(accountId);
    const key = account?.id || 'default';
    const userAgent = store.settings.downloadUserAgent;
    const interval = Number(store.settings.requestIntervalMs) || 0;
    const signature = `${accountPanSignature(account, store.settings)}\u0000${userAgent}\u0000${interval}`;
    const cached = panCache.get(key);
    if (!cached || cached.signature !== signature) {
      const pan = createPanClient(panOptionsForAccount(account, store.settings, {
        userAgent,
        requestIntervalMs: interval,
        writeIntervalMs: interval,
        onTokens: accountTokenSaver(store, account?.id || ''),
        onOfflineTasks: (tasks) => {
          const current = account?.id ? store.getAccount(account.id) : null;
          if (!current) return;
          store.upsertAccount({
            ...current,
            id: current.id,
            offlineTasks: tasks,
          });
        },
        onUnauthorized: accountProvider(account) === '123' && account?.loginMode === 'web'
          ? () => {
            const current = account?.id ? store.getAccount(account.id) : null;
            if (!current || (!current.connected && !current.accessToken)) return;
            store.upsertAccount({
              ...current,
              id: current.id,
              accessToken: '',
              tokenExpiresAt: '',
              connected: false,
            });
            panCache.delete(current.id);
            for (const key of [...playPanCache.keys()]) {
              if (key.startsWith(`${current.id}|`)) playPanCache.delete(key);
            }
          }
          : undefined,
      }));
      panCache.set(key, { pan, signature });
      return pan;
    }
    return cached.pan;
  }

  function cookieFor(accountId = '') {
    const account = accountFor(accountId);
    if (account && accountProvider(account) !== '115') return '';
    return account?.cookie || (accountId ? '' : store.settings.cookie) || '';
  }

  function getPlayPan(accountId, userAgent) {
    const account = accountFor(accountId);
    const ua = String(userAgent || store.settings.downloadUserAgent || '').slice(0, 300);
    const key = `${account?.id || 'default'}|${ua}`;
    const signature = `${accountPanSignature(account, store.settings)}\u0000${ua}`;
    const cached = playPanCache.get(key);
    if (!cached || cached.signature !== signature) {
      const pan = createPanClient(panOptionsForAccount(account, store.settings, {
        userAgent: ua,
        requestIntervalMs: 0,
        writeIntervalMs: 0,
        onTokens: accountTokenSaver(store, account?.id || ''),
      }));
      playPanCache.set(key, { pan, signature });
      if (playPanCache.size > 100) {
        playPanCache.delete(playPanCache.keys().next().value);
      }
      return pan;
    }
    return cached.pan;
  }

  function requireAutomationIdle(actionLabel = '执行该操作') {
    if (!automations) return;
    const status = automations.status();
    if (status.running || (Array.isArray(status.queue) && status.queue.length > 0)) {
      throw conflict(`自动联动正在运行，请等待完成后再${actionLabel}`);
    }
  }

  function requireConnected(accountId = '') {
    const account = accountFor(accountId);
    if (!accountHasCredentials(account) && !(!account && store.settings.cookie)) {
      throw new AppError(401, '请先连接 115、123 或光鸭云盘账号', 'pan_not_connected');
    }
  }

  function requireOfflineAccount(accountId = '') {
    requireConnected(accountId);
    const account = accountFor(accountId);
    if (account && !['115', '123', 'guangya'].includes(accountProvider(account))) {
      throw new AppError(400, '该网盘暂时不支持离线下载', 'pan_provider_unsupported');
    }
  }

  function saveAccount(account) {
    const active = store.activeAccount;
    if (!active) return;
    store.upsertAccount({ ...active, ...account, id: active.id, cookie: active.cookie, connected: true });
    panCache.clear();
    playPanCache.clear();
  }

  function saveCookie(cookie, account, options = {}) {
    const current = options.accountId ? store.getAccount(options.accountId) : store.activeAccount;
    const payload = {
      ...(current || {}),
      ...(account || {}),
      cookie,
      connected: true,
    };
    if (options.accountId) payload.id = options.accountId;
    if (options.name) payload.name = options.name;
    if (!payload.name) payload.name = account?.userName || '115 账号';
    store.upsertAccount(payload);
    panCache.clear();
    playPanCache.clear();
  }

  async function fetchAccountDetail(cookie) {
    const client = new Pan115Client({
      cookie,
      userAgent: store.settings.downloadUserAgent,
      requestIntervalMs: store.settings.requestIntervalMs,
    });
    return client.getAccountDetail();
  }

  function tokenFields(pan) {
    if (pan?.provider === '123') {
      if (pan.loginMode === 'web') {
        return {
          loginMode: 'web',
          accessToken: pan.accessToken || '',
          loginUuid: pan.loginUuid || '',
          tokenExpiresAt: '',
        };
      }
      return {
        accessToken: pan.accessToken || '',
        tokenExpiresAt: pan.tokenExpiresAt ? new Date(pan.tokenExpiresAt).toISOString() : '',
      };
    }
    if (pan?.provider === 'guangya') {
      const fields = {
        accessToken: pan.accessToken || '',
        refreshToken: pan.refreshToken || '',
        tokenExpiresAt: pan.tokenExpiresAt ? new Date(pan.tokenExpiresAt).toISOString() : '',
        userId: pan.userId || '',
      };
      if (pan.clientAccessToken || pan.clientRefreshToken) {
        fields.clientAccessToken = pan.clientAccessToken || '';
        fields.clientRefreshToken = pan.clientRefreshToken || '';
        fields.clientTokenExpiresAt = pan.clientTokenExpiresAt
          ? new Date(pan.clientTokenExpiresAt).toISOString()
          : '';
        fields.clientDeviceId = pan.clientDeviceId || '';
      }
      return fields;
    }
    return {};
  }

  async function save123WebAccount({
    existingId = '',
    name = '',
    token = '',
    loginUuid = '',
    deviceType = '',
    osVersion = '',
    makeActive = false,
  } = {}) {
    const existing = existingId ? store.getAccount(existingId) : null;
    if (existingId && !existing) throw notFound('网盘账号不存在');
    const draft = {
      provider: '123',
      loginMode: 'web',
      accessToken: token,
      loginUuid,
      deviceType,
      osVersion,
    };
    const pan = createPanClient(panOptionsForAccount(draft, store.settings, {
      requestIntervalMs: store.settings.requestIntervalMs,
    }));
    const detail = await pan.getAccountDetail();
    if (existing?.userId && detail.userId && String(existing.userId) !== String(detail.userId)) {
      throw conflict('登录账号与当前 123 云盘账号不一致，请使用同一个账号');
    }
    if (detail.userId && store.accounts.some((item) => (
      item.id !== existing?.id
      && accountProvider(item) === '123'
      && item.userId === String(detail.userId)
    ))) {
      throw conflict('这个 123 云盘账号已经添加过了');
    }
    const account = store.upsertAccount({
      ...(existing || {}),
      ...draft,
      ...detail,
      ...tokenFields(pan),
      id: existing?.id,
      provider: '123',
      loginMode: 'web',
      loginUuid,
      deviceType,
      osVersion,
      clientId: '',
      clientSecret: '',
      connected: true,
      name: name || existing?.name || detail.userName || '123 账号',
    });
    if (!existing && (!store.settings.activeAccountId || makeActive)) {
      store.setActiveAccount(account.id);
    }
    panCache.clear();
    playPanCache.clear();
    return { account: store.getAccount(account.id), existing };
  }

  const COVER_TYPES = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  const COVER_LIMIT = 8 * 1024 * 1024;

  function coverDir() {
    return path.join(config.dataDir, 'covers');
  }

  function coverFile(library, mime = library.coverMime) {
    const ext = COVER_TYPES[mime];
    return ext ? path.join(coverDir(), `${library.id}.${ext}`) : '';
  }

  async function readCoverBody(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > COVER_LIMIT) throw new AppError(413, '封面图片不能超过 8 MB', 'payload_too_large');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  function validImage(buffer, mime) {
    if (!buffer || buffer.length < 12) return false;
    if (mime === 'image/png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }
    if (mime === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mime === 'image/gif') {
      return buffer.subarray(0, 4).toString('ascii') === 'GIF8';
    }
    if (mime === 'image/webp') {
      return buffer.subarray(0, 4).toString('ascii') === 'RIFF'
        && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    }
    return false;
  }

  async function removeCoverFiles(libraryId) {
    await fs.mkdir(coverDir(), { recursive: true }).catch(() => {});
    for (const ext of Object.values(COVER_TYPES)) {
      await fs.unlink(path.join(coverDir(), `${libraryId}.${ext}`)).catch(() => {});
    }
  }

  async function handleLibraryCover(req, res, url, method) {
    const match = url.pathname.match(/^\/api\/libraries\/([a-f0-9]+)\/cover$/);
    if (!match) return false;
    const library = store.findLibrary(match[1]);
    if (!library) throw notFound('媒体库不存在');

    if (method === 'GET' || method === 'HEAD') {
      if (!library.coverMime || !library.coverVersion) {
        res.writeHead(404);
        res.end();
        return true;
      }
      const file = coverFile(library);
      let content;
      try {
        content = await fs.readFile(file);
      } catch {
        res.writeHead(404);
        res.end();
        return true;
      }
      res.writeHead(200, {
        'Content-Type': library.coverMime,
        'Content-Length': content.length,
        'Cache-Control': 'private, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      });
      if (method === 'HEAD') res.end();
      else res.end(content);
      return true;
    }

    if (method === 'POST') {
      const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (!COVER_TYPES[mime]) throw badRequest('封面只支持 PNG / JPEG / WebP / GIF');
      const buffer = await readCoverBody(req);
      if (!buffer.length) throw badRequest('封面图片为空');
      if (!validImage(buffer, mime)) throw badRequest('图片内容与格式不匹配');
      await fs.mkdir(coverDir(), { recursive: true, mode: 0o700 });
      const ext = COVER_TYPES[mime];
      const target = path.join(coverDir(), `${library.id}.${ext}`);
      const temp = `${target}.${process.pid}.tmp`;
      await fs.writeFile(temp, buffer, { mode: 0o600 });
      await fs.rename(temp, target);
      await removeCoverFilesExcept(library.id, ext);
      store.mutate((state) => {
        const item = state.libraries.find((entry) => entry.id === library.id);
        if (!item) return;
        item.coverMime = mime;
        item.coverVersion = String(Date.now());
      });
      sendJson(res, 200, { library: libraryView(store.findLibrary(library.id), sync, config.strmDir, store) });
      return true;
    }

    if (method === 'DELETE') {
      await removeCoverFiles(library.id);
      store.mutate((state) => {
        const item = state.libraries.find((entry) => entry.id === library.id);
        if (!item) return;
        item.coverMime = '';
        item.coverVersion = '';
      });
      sendJson(res, 200, { library: libraryView(store.findLibrary(library.id), sync, config.strmDir, store) });
      return true;
    }

    return false;
  }

  async function removeCoverFilesExcept(libraryId, keepExt) {
    for (const ext of Object.values(COVER_TYPES)) {
      if (ext === keepExt) continue;
      await fs.unlink(path.join(coverDir(), `${libraryId}.${ext}`)).catch(() => {});
    }
  }

  function webdavView(req) {
    const settings = store.state.webdav || {};
    const status = webdav?.status() || { running: false, port: 5211, error: '' };
    return {
      enabled: settings.enabled === true,
      username: settings.username || '',
      passwordSet: Boolean(settings.password),
      port: status.port || 5211,
      running: status.running === true,
      error: status.error || '',
      address: `http://${proxyHost(req)}:${status.port || 5211}/dav`,
      accounts: webdav?.accountFolders().map((item) => ({
        id: item.account.id,
        name: item.folder,
        userName: item.account.userName || '',
      })) || [],
    };
  }

  function mountsView(req) {
    const settings = store.state.mounts || {};
    const runtime = mounts?.status() || { running: 0, fuseAvailable: false, root: '/app/mounts', points: [] };
    return {
      enabled: settings.enabled === true,
      root: settings.root || '/app/mounts',
      cache: settings.cache || {},
      fuseAvailable: runtime.fuseAvailable === true,
      running: runtime.running || 0,
      points: (settings.points || []).map((point) => {
        const account = store.getAccount(point.accountId);
        return {
          ...point,
          accountName: account?.name || account?.userName || '',
          status: mounts?.statusFor(point) || { running: false, error: '' },
        };
      }),
      accounts: (webdav?.accountFolders() || []).map((item) => ({
        id: item.account.id,
        name: item.folder,
        userName: item.account.userName || '',
      })),
    };
  }

  function mountSafeName(value) {
    return String(value || 'mount')
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim()
      .slice(0, 60) || 'mount';
  }

  function normalizeMountPoint(body, current = null) {
    const name = String(body.name ?? current?.name ?? '').trim();
    if (!name) throw badRequest('请填写挂载点名称');
    if (name.length > 60) throw badRequest('挂载点名称不能超过 60 个字符');
    const accountId = String(body.accountId ?? current?.accountId ?? '').trim();
    const account = accountId ? store.getAccount(accountId) : null;
    if (!account) throw badRequest('请选择网盘账号');
    const remotePath = String(body.remotePath ?? current?.remotePath ?? '')
      .replace(/^\/+|\/+$/g, '')
      .trim();
    if (remotePath.length > 500) throw badRequest('网盘目录路径过长');
    const remoteCid = String(body.remoteCid ?? current?.remoteCid ?? '0').trim();
    if (!isPanItemId(remoteCid)) throw badRequest('网盘目录 ID 不正确');
    const root = store.state.mounts?.root || '/app/mounts';
    let mountPath = String(body.mountPath ?? current?.mountPath ?? '').trim();
    if (!mountPath) mountPath = `${root}/${mountSafeName(name)}`;
    if (!mountPath.startsWith(`${root}/`)) throw badRequest(`挂载目录必须位于 ${root} 下`);
    if (mountPath.includes('..') || mountPath.includes('//')) throw badRequest('挂载目录不能包含 .. 或 //');
    for (const point of store.state.mounts?.points || []) {
      if (current && point.id === current.id) continue;
      if (point.mountPath === mountPath) throw conflict(`挂载目录与「${point.name}」重复`);
    }
    return {
      name,
      accountId,
      remotePath,
      remoteCid,
      mountPath,
      autoStart: body.autoStart === undefined ? current?.autoStart !== false : Boolean(body.autoStart),
    };
  }

  async function handleMounts(req, res, url, method) {
    if (url.pathname === '/api/mounts' && method === 'GET') {
      sendJson(res, 200, mountsView(req));
      return true;
    }

    if (url.pathname === '/api/mounts' && method === 'PUT') {
      const body = await readJson(req);
      const current = store.state.mounts || {};
      const cache = body.cache && typeof body.cache === 'object' ? body.cache : current.cache || {};
      const enabled = body.enabled === undefined ? current.enabled === true : Boolean(body.enabled);
      const maxSizeGb = Number(cache.maxSizeGb ?? current.cache?.maxSizeGb ?? 10);
      const maxAgeDays = Number(cache.maxAgeDays ?? current.cache?.maxAgeDays ?? 7);
      if (!Number.isFinite(maxSizeGb) || maxSizeGb < 1 || maxSizeGb > 1024) {
        throw badRequest('缓存容量需在 1–1024 GB 之间');
      }
      if (!Number.isFinite(maxAgeDays) || maxAgeDays < 1 || maxAgeDays > 365) {
        throw badRequest('缓存保留天数需在 1–365 天之间');
      }
      store.mutate((state) => {
        state.mounts = {
          ...state.mounts,
          enabled,
          cache: {
            enabled: cache.enabled !== false,
            maxSizeGb: Math.round(maxSizeGb),
            maxAgeDays: Math.round(maxAgeDays),
            dir: '/data/fuse_read_cache',
          },
        };
      });
      await mounts?.reload();
      sendJson(res, 200, mountsView(req));
      return true;
    }

    if (url.pathname === '/api/mounts' && method === 'POST') {
      const body = await readJson(req);
      const input = normalizeMountPoint(body);
      const point = {
        id: crypto.randomBytes(6).toString('hex'),
        ...input,
        createdAt: new Date().toISOString(),
      };
      store.mutate((state) => {
        state.mounts.points.push(point);
      });
      if (store.state.mounts.enabled && point.autoStart) {
        try {
          await mounts.startPoint(point);
        } catch (error) {
          mounts.updateRecord(point.id, { error: error.message, startedAt: null });
        }
      }
      sendJson(res, 201, mountsView(req));
      return true;
    }

    const match = url.pathname.match(/^\/api\/mounts\/([a-f0-9]+)(?:\/(start|stop|restart))?$/);
    if (!match) return false;
    const point = (store.state.mounts?.points || []).find((item) => item.id === match[1]);
    if (!point) throw notFound('挂载点不存在');
    const action = match[2] || '';

    if (method === 'DELETE' && !action) {
      await mounts.stopPoint(point.id);
      const mountRoot = path.resolve(store.state.mounts?.root || '/app/mounts');
      const mountDir = path.resolve(point.mountPath || '');
      if (mountDir === mountRoot || !mountDir.startsWith(`${mountRoot}${path.sep}`)) {
        throw badRequest('挂载点目录必须位于挂载根目录下');
      }
      try {
        await fs.rm(mountDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } catch (error) {
        throw new AppError(500, `删除挂载目录失败：${error.message}`);
      }
      store.mutate((state) => {
        state.mounts.points = state.mounts.points.filter((item) => item.id !== point.id);
      });
      sendJson(res, 200, mountsView(req));
      return true;
    }

    if (method === 'PUT' && !action) {
      const body = await readJson(req);
      const input = normalizeMountPoint(body, point);
      await mounts.stopPoint(point.id);
      store.mutate((state) => {
        const target = state.mounts.points.find((item) => item.id === point.id);
        if (target) Object.assign(target, input);
      });
      const updated = store.state.mounts.points.find((item) => item.id === point.id);
      if (store.state.mounts.enabled && updated.autoStart) {
        try {
          await mounts.startPoint(updated);
        } catch (error) {
          mounts.updateRecord(updated.id, { error: error.message, startedAt: null });
        }
      }
      sendJson(res, 200, mountsView(req));
      return true;
    }

    if (method === 'POST' && action) {
      if (action === 'stop') {
        await mounts.stopPoint(point.id);
      } else if (action === 'start' || action === 'restart') {
        if (action === 'restart') await mounts.stopPoint(point.id);
        try {
          await mounts.startPoint(point);
        } catch (error) {
          mounts.updateRecord(point.id, { error: error.message, startedAt: null });
          throw conflict(error.message);
        }
      }
      sendJson(res, 200, mountsView(req));
      return true;
    }

    return false;
  }

  async function handleWebdav(req, res, url, method) {
    if (url.pathname === '/api/webdav' && method === 'GET') {
      sendJson(res, 200, webdavView(req));
      return true;
    }
    if (url.pathname === '/api/webdav' && method === 'PUT') {
      const body = await readJson(req);
      const current = store.state.webdav || {};
      const enabled = body.enabled === undefined ? current.enabled === true : Boolean(body.enabled);
      const username = String(body.username ?? current.username ?? '').trim().slice(0, 60);
      const password = body.password === undefined || body.password === ''
        ? String(current.password || '')
        : String(body.password);
      if (password.length > 200) throw badRequest('WebDAV 密码不能超过 200 个字符');
      if (enabled && (!username || !password)) {
        throw badRequest('启用 WebDAV 前请先设置用户名和密码');
      }
      store.mutate((state) => {
        state.webdav = { enabled, port: 5211, username, password };
      });
      await webdav?.restart();
      sendJson(res, 200, webdavView(req));
      return true;
    }
    if (url.pathname === '/api/webdav/restart' && method === 'POST') {
      await webdav?.restart();
      sendJson(res, 200, webdavView(req));
      return true;
    }
    return false;
  }

  async function handleOverview(req, res) {
    const libraries = store.libraries.map((library) => libraryView(library, sync, config.strmDir, store));
    const tasks = store.tasks
      .slice()
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 8)
      .map(taskView);
    const lastSync = store.libraries
      .map((library) => library.lastSyncAt)
      .filter(Boolean)
      .sort()
      .at(-1) || null;
    sendJson(res, 200, {
      stats: {
        libraries: store.libraries.length,
        enabledLibraries: store.libraries.filter((library) => library.enabled !== false).length,
        files: store.libraries.reduce((sum, library) => sum + (Number(library.fileCount) || 0), 0),
        totalBytes: store.libraries.reduce((sum, library) => sum + (Number(library.totalBytes) || 0), 0),
        activeTasks: sync.activeCount(),
        lastSyncAt: lastSync,
      },
      libraries,
      tasks,
      account: store.account,
      system: runtimeInfo(config),
      emby: {
        configured: Boolean(store.settings.embyUrl && store.settings.embyApiKey),
        autoRefresh: store.settings.autoRefreshEmby !== false,
        proxies: store.state.embyProxies.length,
        runningProxies: store.state.embyProxies.filter((proxy) => proxies.status(proxy.id).running).length,
      },
    });
  }

  async function removeStrmDirectory(relativeDir) {
    const root = path.resolve(config.strmDir);
    const target = ensureWithin(root, path.join(root, String(relativeDir)));
    if (target === root) throw badRequest('不能删除 STRM 根目录');
    await fs.rm(target, { recursive: true, force: true });
    let parent = path.dirname(target);
    while (parent !== root) {
      try {
        const entries = await fs.readdir(parent);
        if (entries.length > 0) break;
        await fs.rmdir(parent);
      } catch {
        break;
      }
      parent = path.dirname(parent);
    }
    return path.relative(root, target) || relativeDir;
  }

  async function listStrmOrphans() {
    const managedRoots = new Set(
      store.libraries
        .map((library) => String(library.localDir || '').split('/')[0])
        .filter(Boolean),
    );
    const systemNames = new Set(['@eaDir', '#recycle', 'lost+found', '.snapshot', '@tmp']);
    let entries = [];
    try {
      entries = await fs.readdir(config.strmDir, { withFileTypes: true });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    return entries
      .filter((entry) => entry.isDirectory() && !entry.isSymbolicLink())
      .map((entry) => entry.name)
      .filter((name) => !managedRoots.has(name) && !systemNames.has(name) && !name.startsWith('.'))
      .sort((a, b) => a.localeCompare(b, 'zh-CN'))
      .map((name) => ({ name, path: path.join(config.strmDir, name) }));
  }

  async function handleStrmOrphans(req, res, url, method) {
    if (url.pathname === '/api/strm/orphans' && method === 'GET') {
      sendJson(res, 200, { orphans: await listStrmOrphans() });
      return true;
    }
    if (url.pathname === '/api/strm/orphans/cleanup' && method === 'POST') {
      const body = await readJson(req);
      const names = Array.isArray(body.names) ? [...new Set(body.names.map(String))] : [];
      if (names.length === 0) throw badRequest('请选择要清理的目录');
      const current = await listStrmOrphans();
      const allowed = new Set(current.map((item) => item.name));
      const selected = names.filter((name) => allowed.has(name));
      if (selected.length !== names.length) throw conflict('目录列表已变化，请刷新后重试');
      const removed = [];
      for (const name of selected) {
        const relative = await removeStrmDirectory(name);
        removed.push(relative);
        logs.info('system', `清理孤立 STRM 目录：${name}`);
      }
      sendJson(res, 200, { ok: true, removed });
      return true;
    }
    return false;
  }

  async function handleLibraries(req, res, url, method) {
    if (method === 'GET') {
      const logMatch = url.pathname.match(/^\/api\/libraries\/([a-f0-9]+)\/log$/);
      if (logMatch) {
        const library = store.findLibrary(logMatch[1]);
        if (!library) throw notFound('媒体库不存在');
        sendJson(res, 200, {
          library: libraryView(library, sync, config.strmDir, store),
          log: Array.isArray(library.currentLog) ? library.currentLog : [],
          lastLogRunAt: library.lastLogRunAt || null,
          lastLogTaskId: library.lastLogTaskId || '',
        });
        return true;
      }
      if (url.pathname !== '/api/libraries') return false;
      sendJson(res, 200, { libraries: store.libraries.map((library) => libraryView(library, sync, config.strmDir, store)) });
      return true;
    }
    if (method === 'POST') {
      if (url.pathname !== '/api/libraries') return false;
      const body = await readJson(req);
      const input = normalizeLibrary(body, null, { config, libraries: store.libraries, accounts: store.accounts, activeAccountId: store.settings.activeAccountId });
      const library = {
        id: crypto.randomBytes(6).toString('hex'),
        ...input,
        createdAt: new Date().toISOString(),
        lastSyncAt: null,
        lastAttemptAt: null,
        lastStatus: 'idle',
        lastError: '',
        fileCount: 0,
        totalBytes: 0,
        lastDurationMs: null,
        lastTaskId: null,
        lastLogRunAt: null,
        lastLogTaskId: '',
        currentLog: [],
        coverMime: '',
        coverVersion: '',
        coverPosition: normalizeCoverPosition(body.coverPosition),
        coverZoom: normalizeCoverZoom(body.coverZoom),
      };
      await fs.mkdir(path.join(config.strmDir, library.localDir), { recursive: true });
      store.mutate((state) => state.libraries.push(library));
      automations?.reconcileSchedules();
      sendJson(res, 201, { library: libraryView(library, sync, config.strmDir, store) });
      return true;
    }
    if (method === 'PUT' || method === 'DELETE') {
      const match = url.pathname.match(/^\/api\/libraries\/([a-f0-9]+)$/);
      if (!match) throw notFound('媒体库不存在');
      const library = store.findLibrary(match[1]);
      if (!library) throw notFound('媒体库不存在');
      if (method === 'DELETE') {
        if (sync.activeForLibrary(library.id)) throw conflict('请先等待当前同步结束');
        if (posterwall) {
          await posterwall.removeLibraryCaches(library.id, { scan: true }).catch(() => {});
        }
        const removedStrm = await removeStrmDirectory(library.localDir);
        store.mutate((state) => {
          state.libraries = state.libraries.filter((item) => item.id !== library.id);
        });
        await removeCoverFiles(library.id).catch(() => {});
        logs.info('system', `删除媒体库：${library.name}`, { detail: `已删除 STRM 目录 /${removedStrm}` });
        sendJson(res, 200, { ok: true, removedStrm });
        return true;
      }
      if (sync.activeForLibrary(library.id)) {
        throw conflict('该媒体库正在同步，请等待任务结束后再修改');
      }
      const body = await readJson(req);
      const input = normalizeLibrary(body, library, { config, libraries: store.libraries, accounts: store.accounts, activeAccountId: store.settings.activeAccountId });
      const coverPosition = body.coverPosition === undefined
        ? normalizeCoverPosition(library.coverPosition)
        : normalizeCoverPosition(body.coverPosition);
      const coverZoom = body.coverZoom === undefined
        ? normalizeCoverZoom(library.coverZoom)
        : normalizeCoverZoom(body.coverZoom);
      await fs.mkdir(path.join(config.strmDir, input.localDir), { recursive: true });
      store.mutate((state) => {
        const target = state.libraries.find((item) => item.id === library.id);
        if (target) Object.assign(target, input, { coverPosition, coverZoom });
      });
      automations?.reconcileSchedules();
      sendJson(res, 200, { library: libraryView(store.findLibrary(library.id), sync, config.strmDir, store) });
      return true;
    }
    return false;
  }

  async function handleLibraryAction(req, res, url, method) {
    if (method !== 'POST') return false;
    requireAutomationIdle('手动执行媒体库同步');
    if (url.pathname === '/api/libraries/sync-all') {
      const anyConnected = store.libraries.some((library) => {
        const account = accountFor(library.accountId);
        return accountHasCredentials(account) || (!account && store.settings.cookie);
      });
      if (!anyConnected) throw new AppError(401, '请先连接至少一个网盘账号', 'pan_not_connected');
      let baseUrl = store.settings.streamBaseUrl;
      if (!baseUrl) {
        baseUrl = requestOrigin(req, config.trustProxy);
        store.mutate((state) => {
          state.settings.streamBaseUrl = baseUrl;
        });
      }
      validateBaseUrl(baseUrl);
      const tasks = sync.enqueueAll({ trigger: 'manual', baseUrl });
      sendJson(res, 202, { tasks: tasks.map(taskView) });
      return true;
    }
    const match = url.pathname.match(/^\/api\/libraries\/([a-f0-9]+)\/sync$/);
    if (!match) return false;
    const library = store.findLibrary(match[1]);
    if (!library) throw notFound('媒体库不存在');
    const libraryAccount = accountFor(library.accountId);
    if (!accountHasCredentials(libraryAccount) && !(!libraryAccount && store.settings.cookie)) {
      throw new AppError(401, '该媒体库绑定的网盘账号尚未连接', 'pan_not_connected');
    }
    let baseUrl = store.settings.streamBaseUrl;
    if (!baseUrl) {
      baseUrl = requestOrigin(req, config.trustProxy);
      store.mutate((state) => {
        state.settings.streamBaseUrl = baseUrl;
      });
    }
    validateBaseUrl(baseUrl);
    const task = sync.enqueue(library.id, { trigger: 'manual', baseUrl });
    sendJson(res, 202, { task: taskView(task) });
    return true;
  }

  async function handleTasks(req, res, url, method) {
    if (url.pathname === '/api/tasks' && method === 'GET') {
      const status = url.searchParams.get('status') || '';
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 20, 1), 100);
      let tasks = store.tasks.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      if (status) tasks = tasks.filter((task) => task.status === status);
      sendJson(res, 200, {
        tasks: tasks.slice(0, limit).map(taskView),
        activeCount: sync.activeCount(),
      });
      return true;
    }
    if (url.pathname === '/api/tasks/clear' && method === 'POST') {
      const removed = store.tasks.filter((task) => !['running', 'queued'].includes(task.status)).length;
      store.mutate((state) => {
        state.tasks = state.tasks.filter((task) => ['running', 'queued'].includes(task.status));
      });
      sendJson(res, 200, { removed });
      return true;
    }
    const match = url.pathname.match(/^\/api\/tasks\/([a-f0-9]+)\/cancel$/);
    if (match && method === 'POST') {
      const result = sync.cancel(match[1]);
      sendJson(res, 200, result);
      return true;
    }
    return false;
  }

  async function handleSettings(req, res, method) {
    if (method === 'GET') {
      sendJson(res, 200, {
        settings: publicSettings(store),
        account: store.account,
        suggestions: networkSuggestions(req, config),
      });
      return true;
    }
    if (method !== 'PUT') return false;
    const body = await readJson(req);
    const warnings = [];
    const next = {};
    if (body.streamBaseUrl !== undefined) {
      next.streamBaseUrl = body.streamBaseUrl ? validateBaseUrl(body.streamBaseUrl) : '';
      if (next.streamBaseUrl && next.streamBaseUrl !== store.settings.streamBaseUrl) {
        warnings.push('播放地址已变更，需要重新同步媒体库后新地址才会生效');
      }
    }
    if (body.embyUrl !== undefined) {
      const value = String(body.embyUrl || '').trim();
      if (value) {
        try {
          const parsed = new URL(value);
          if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
          next.embyUrl = value.replace(/\/+$/, '');
        } catch {
          throw badRequest('Emby 地址格式不正确');
        }
      } else {
        next.embyUrl = '';
      }
    }
    if (body.embyApiKey !== undefined) next.embyApiKey = String(body.embyApiKey || '').trim();
    if (body.autoRefreshEmby !== undefined) next.autoRefreshEmby = Boolean(body.autoRefreshEmby);
    if (body.downloadUserAgent !== undefined) {
      const value = String(body.downloadUserAgent || '').trim();
      if (value.length > 300 || /[\r\n]/.test(value)) {
        throw badRequest('User-Agent 不能超过 300 字符，也不能包含换行');
      }
      next.downloadUserAgent = value;
    }
    if (body.maxScanDepth !== undefined) {
      const value = Number(body.maxScanDepth);
      if (!Number.isInteger(value) || value < 1 || value > 30) {
        throw badRequest('扫描深度需在 1 到 30 之间');
      }
      next.maxScanDepth = value;
    }
    if (body.requestIntervalMs !== undefined) {
      const value = Number(body.requestIntervalMs);
      if (!Number.isInteger(value) || value < 0 || value > 10000) {
        throw badRequest('网盘请求间隔需在 0 到 10000 毫秒之间');
      }
      next.requestIntervalMs = value;
    }
    if (body.organizeIntervalMs !== undefined) {
      const value = Number(body.organizeIntervalMs);
      if (!Number.isInteger(value) || value < 300 || value > 60000) {
        throw badRequest('整理操作间隔需在 300 到 60000 毫秒之间');
      }
      next.organizeIntervalMs = value;
    }
    if (body.organizeScanDepth !== undefined) {
      const value = Number(body.organizeScanDepth);
      if (!Number.isInteger(value) || value < 1 || value > 5) {
        throw badRequest('整理扫描深度需在 1 到 5 之间');
      }
      next.organizeScanDepth = value;
    }
    if (body.organizeAiMaxCalls !== undefined) {
      const value = Number(body.organizeAiMaxCalls);
      if (!Number.isInteger(value) || value < 0 || value > 100) {
        throw badRequest('单次整理 AI 调用上限需在 0 到 100 之间');
      }
      next.organizeAiMaxCalls = value;
    }
    if (body.avPrefixes !== undefined) {
      next.avPrefixes = normalizeAvPrefixes(body.avPrefixes).slice(0, 2000);
    }
    if (body.tmdbApiKey !== undefined) next.tmdbApiKey = String(body.tmdbApiKey || '').trim();
    if (body.omdbApiKey !== undefined) next.omdbApiKey = String(body.omdbApiKey || '').trim();
    if (body.tmdbLanguage !== undefined) {
      const value = String(body.tmdbLanguage || 'zh-CN').trim();
      if (!/^[a-zA-Z]{2,3}(?:-[a-zA-Z]{2,4})?$/.test(value)) throw badRequest('TMDB 搜索语言格式不正确');
      next.tmdbLanguage = value;
    }
    for (const [field, label] of [['tmdbApiBase', 'TMDB API 域名'], ['tmdbImageBase', 'TMDB 图片域名']]) {
      if (body[field] === undefined) continue;
      const value = String(body[field] || '').trim();
      try {
        const parsed = new URL(value);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
        next[field] = value.replace(/\/+$/, '');
      } catch {
        throw badRequest(`${label}格式不正确`);
      }
    }
    if (body.tmdbRequestIntervalMs !== undefined) {
      const value = Number(body.tmdbRequestIntervalMs);
      if (!Number.isInteger(value) || value < 0 || value > 10000) {
        throw badRequest('TMDB 请求间隔需在 0 到 10000 毫秒之间');
      }
      next.tmdbRequestIntervalMs = value;
    }
    if (body.tmdbProxyEnabled !== undefined) next.tmdbProxyEnabled = Boolean(body.tmdbProxyEnabled);
    if (body.tmdbProxyUrl !== undefined) {
      const value = String(body.tmdbProxyUrl || '').trim();
      if (value) {
        try {
          const parsed = new URL(value);
          if (parsed.protocol !== 'http:') throw new Error();
          next.tmdbProxyUrl = value;
        } catch {
          throw badRequest('TMDB 代理地址格式不正确，目前仅支持 http:// 代理');
        }
      } else {
        next.tmdbProxyUrl = '';
      }
    }
    if (body.tmdbProxyUsername !== undefined) next.tmdbProxyUsername = String(body.tmdbProxyUsername || '').trim();
    if (body.tmdbProxyPassword !== undefined) next.tmdbProxyPassword = String(body.tmdbProxyPassword || '');
    if (body.aiBaseUrl !== undefined) {
      const value = String(body.aiBaseUrl || '').trim();
      if (value) {
        try {
          const parsed = new URL(value);
          if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
          next.aiBaseUrl = value.replace(/\/+$/, '');
        } catch {
          throw badRequest('AI 接口地址格式不正确');
        }
      } else {
        next.aiBaseUrl = '';
      }
    }
    if (body.aiApiKey !== undefined) next.aiApiKey = String(body.aiApiKey || '').trim();
    if (body.aiModel !== undefined) {
      const value = String(body.aiModel || '').trim();
      if (value.length > 120) throw badRequest('AI 模型名称过长');
      next.aiModel = value || 'gpt-4o-mini';
    }

    const currentAuth = auth.credentials();
    let nextAuthUsername = currentAuth.username;
    let nextAuthPassword = '';
    let authChanged = false;
    if (body.authUsername !== undefined) {
      nextAuthUsername = String(body.authUsername || '').trim();
      if (!nextAuthUsername || nextAuthUsername.length > 60 || /[\r\n]/.test(nextAuthUsername)) {
        throw badRequest('登录账号需为 1 到 60 个字符，且不能包含换行');
      }
    }
    if (body.authPassword !== undefined || body.authPasswordConfirm !== undefined) {
      const newPassword = String(body.authPassword || '');
      const confirmPassword = String(body.authPasswordConfirm || '');
      if (newPassword) {
        if (newPassword !== confirmPassword) throw badRequest('两次输入的新密码不一致');
        if (newPassword.length < 4 || newPassword.length > 200) {
          throw badRequest('密码长度需为 4 到 200 个字符');
        }
        nextAuthPassword = newPassword;
      } else if (confirmPassword) {
        throw badRequest('请填写新密码');
      }
    }
    if (nextAuthUsername !== currentAuth.username || nextAuthPassword) {
      auth.updateCredentials({
        username: nextAuthUsername,
        password: nextAuthPassword || undefined,
      });
      authChanged = true;
    }

    store.mutate((state) => Object.assign(state.settings, next));
    if (authChanged) {
      res.setHeader('Set-Cookie', auth.setCookieHeader(req));
    }
    sendJson(res, 200, {
      settings: publicSettings(store),
      warnings,
    });
    return true;
  }

  async function handleTransfers(req, res, url, method) {
    if (url.pathname === '/api/transfers' && method === 'GET') {
      sendJson(res, 200, transfers.list());
      return true;
    }
    if (url.pathname === '/api/transfers' && method === 'POST') {
      const body = await readJson(req);
      const job = transfers.create(body);
      sendJson(res, 202, { job });
      return true;
    }
    const match = url.pathname.match(/^\/api\/transfers\/([a-f0-9]+)$/);
    if (!match) return false;
    if (method === 'GET') {
      sendJson(res, 200, { job: transfers.get(match[1]) });
      return true;
    }
    return false;
  }

  async function handlePan(req, res, url, method) {
    if (url.pathname === '/api/115/cookie' && method === 'POST') {
      const body = await readJson(req);
      const accountId = String(body.accountId || '').trim();
      const existing = accountId ? store.getAccount(accountId) : null;
      const current = existing || (accountId ? null : store.activeAccount);
      if (current && accountProvider(current) !== '115') throw badRequest('123 云盘账号不支持 Cookie 登录');
      const cookie = normalizeCookie(body.cookie);
      const detail = await fetchAccountDetail(cookie);
      if (accountId && !existing) throw notFound('网盘账号不存在');
      saveCookie(cookie, detail, { accountId, name: String(body.name || '').trim() });
      const account = accountId ? store.getAccount(accountId) : store.activeAccount;
      sendJson(res, 200, {
        account: accountView(account, store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    if (url.pathname === '/api/115/test' && method === 'POST') {
      const body = await readJson(req).catch(() => ({}));
      const accountId = String(body.accountId || url.searchParams.get('accountId') || '').trim();
      const account = accountId ? store.getAccount(accountId) : store.activeAccount;
      if (!account) throw notFound('网盘账号不存在');
      if (!accountHasCredentials(account)) throw new AppError(401, '该账号尚未配置登录凭证', 'pan_not_connected');
      const pan = getPan(account.id);
      const detail = await pan.getAccountDetail();
      const updated = store.upsertAccount({
        ...account,
        ...detail,
        ...tokenFields(pan),
        id: account.id,
        cookie: account.cookie,
        connected: true,
      });
      sendJson(res, 200, {
        account: accountView(updated, store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    if (url.pathname === '/api/115/logout' && method === 'POST') {
      const body = await readJson(req).catch(() => ({}));
      const accountId = String(body.accountId || '').trim();
      const account = accountId ? store.getAccount(accountId) : store.activeAccount;
      if (account) {
        if (accountProvider(account) === '123') {
          store.upsertAccount({
            ...account,
            id: account.id,
            accessToken: '',
            tokenExpiresAt: '',
            connected: false,
          });
        } else if (accountProvider(account) === 'guangya') {
          clearGuangyaTokenCache(account.id);
          store.upsertAccount({
            ...account,
            id: account.id,
            accessToken: '',
            refreshToken: '',
            tokenExpiresAt: '',
            clientAccessToken: '',
            clientRefreshToken: '',
            clientTokenExpiresAt: '',
            connected: false,
          });
        } else {
          store.upsertAccount({ ...account, id: account.id, cookie: '', connected: false });
        }
      }
      panCache.clear();
      playPanCache.clear();
      sendJson(res, 200, { ok: true, accounts: accountsView(store) });
      return true;
    }

    if (url.pathname === '/api/115/browse' && method === 'GET') {
      const accountId = String(url.searchParams.get('accountId') || '').trim();
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireConnected(accountId);
      const cid = url.searchParams.get('cid') || '0';
      if (!isPanItemId(cid)) throw badRequest('文件夹 ID 不正确');
      const offset = Math.max(Number(url.searchParams.get('offset')) || 0, 0);
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 100, 1), 300);
      const sortField = String(url.searchParams.get('sort') || '');
      const sortOrder = String(url.searchParams.get('order') || 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc';
      const orderMap = { name: 'file_name', size: 'file_size', updatedAt: 'user_utime' };
      const order = orderMap[sortField] || '';
      const result = await getPan(accountId).listPage(cid, offset, limit, order
        ? { order, asc: sortOrder === 'asc' }
        : {});
      result.items = sortFileEntries(result.items, sortField || 'name', sortOrder);
      result.accountId = accountId || store.settings.activeAccountId;
      sendJson(res, 200, result);
      return true;
    }

    if (url.pathname === '/api/115/files/mkdir' && method === 'POST') {
      const body = await readJson(req);
      const accountId = String(body.accountId || '').trim();
      const cid = String(body.cid || '0');
      const name = String(body.name || '').trim();
      if (!isPanItemId(cid)) throw badRequest('目标文件夹 ID 不正确');
      if (!name || name.length > 255 || /[\\/]/.test(name)) throw badRequest('文件夹名称不正确');
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireConnected(accountId);
      const pan = getPan(accountId);
      if (body.reuse) {
        try {
          const newCid = await pan.mkdir(cid, name);
          sendJson(res, 200, { ok: true, cid: newCid });
          return true;
        } catch (error) {
          const children = await pan.listAll(cid);
          const existing = children.find((item) => item.isDir && item.name === name);
          if (existing) {
            sendJson(res, 200, { ok: true, cid: existing.id, existing: true });
            return true;
          }
          throw error;
        }
      }
      const newCid = await pan.mkdir(cid, name);
      sendJson(res, 200, { ok: true, cid: newCid });
      return true;
    }

    if (url.pathname === '/api/115/files/rename' && method === 'POST') {
      const body = await readJson(req);
      const accountId = String(body.accountId || '').trim();
      const id = String(body.id || '');
      const name = String(body.name || '').trim();
      if (!isPanItemId(id)) throw badRequest('文件 ID 不正确');
      if (!name || name.length > 255 || /[\\/]/.test(name)) throw badRequest('文件名不正确');
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireConnected(accountId);
      await getPan(accountId).rename(id, name);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (url.pathname === '/api/115/files/move' && method === 'POST') {
      const body = await readJson(req);
      const accountId = String(body.accountId || '').trim();
      const ids = (Array.isArray(body.ids) ? body.ids : [body.id]).map(String).filter((id) => isPanItemId(id));
      const targetCid = String(body.targetCid || '0');
      if (ids.length === 0) throw badRequest('请选择要移动的文件');
      if (!isPanItemId(targetCid)) throw badRequest('目标文件夹 ID 不正确');
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireConnected(accountId);
      await getPan(accountId).move(ids, targetCid);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (url.pathname === '/api/115/files/copy' && method === 'POST') {
      const body = await readJson(req);
      const accountId = String(body.accountId || '').trim();
      const ids = (Array.isArray(body.ids) ? body.ids : [body.id]).map(String).filter((id) => isPanItemId(id));
      const targetCid = String(body.targetCid || '0');
      if (ids.length === 0) throw badRequest('请选择要复制的文件');
      if (!isPanItemId(targetCid)) throw badRequest('目标文件夹 ID 不正确');
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireConnected(accountId);
      await getPan(accountId).copy(ids, targetCid);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (url.pathname === '/api/115/files/delete' && method === 'POST') {
      const body = await readJson(req);
      const accountId = String(body.accountId || '').trim();
      const ids = (Array.isArray(body.ids) ? body.ids : [body.id]).map(String).filter((id) => isPanItemId(id));
      if (ids.length === 0) throw badRequest('请选择要删除的文件');
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireConnected(accountId);
      await getPan(accountId).delete(ids, { signal: req.signal });
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (url.pathname === '/api/115/files/offline' && method === 'GET') {
      const accountId = String(url.searchParams.get('accountId') || '').trim();
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireOfflineAccount(accountId);
      const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
      const result = await getPan(accountId).offlineTaskList(page);
      sendJson(res, 200, result);
      return true;
    }

    if (url.pathname === '/api/115/files/offline' && method === 'POST') {
      const body = await readJson(req);
      const accountId = String(body.accountId || '').trim();
      const targetCid = String(body.targetCid || '0');
      const rawLinks = Array.isArray(body.urls) ? body.urls : String(body.urls || '').split(/\r?\n/);
      const urls = rawLinks.map((value) => String(value || '').trim()).filter(Boolean);
      if (urls.length === 0) throw badRequest('请填写离线下载链接');
      if (urls.length > 200) throw badRequest('一次最多提交 200 条离线链接');
      if (!isPanItemId(targetCid)) throw badRequest('保存目录 CID 不正确');
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireOfflineAccount(accountId);
      await getPan(accountId).offlineAdd(urls, targetCid);
      sendJson(res, 200, { ok: true, count: urls.length });
      return true;
    }

    if (url.pathname === '/api/115/files/upload' && method === 'POST') {
      const accountId = String(url.searchParams.get('accountId') || '').trim();
      const cid = String(url.searchParams.get('cid') || '0');
      const rawName = String(url.searchParams.get('filename') || '').trim();
      const filename = path.basename(rawName);
      if (!isPanItemId(cid)) throw badRequest('目标文件夹 CID 不正确');
      if (!filename || filename !== rawName || filename === '.' || filename === '..' || /[\\/]/.test(filename) || filename.length > 255) throw badRequest('上传文件名不正确');
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      requireConnected(accountId);
      const declared = Number(req.headers['content-length'] || 0);
      if (declared > 5 * 1024 * 1024 * 1024) throw badRequest('单个文件不能超过 5GB');
      const pan = getPan(accountId);
      const account = accountFor(accountId);
      const provider = account ? accountProvider(account) : '115';
      let userId = String(account?.userId || '');
      if (provider === '115' && !userId) {
        const detail = await pan.getAccountDetail();
        userId = String(detail?.userId || '');
      }
      if (provider === '115' && !userId) throw badRequest('无法读取 115 用户 ID，请重新连接账号');
      let tempPath = '';
      try {
        tempPath = path.join(os.tmpdir(), `smartpan-upload-${crypto.randomBytes(8).toString('hex')}`);
        await pipeline(req, createWriteStream(tempPath));
        const stat = await fs.stat(tempPath);
        if (!stat.size) throw badRequest('上传文件为空');
        if (stat.size > 5 * 1024 * 1024 * 1024) throw badRequest('单个文件不能超过 5GB');
        const result = await pan.uploadFile(tempPath, filename, cid, userId, { size: stat.size, signal: req.signal });
        sendJson(res, 200, { ok: true, ...result });
      } finally {
        if (tempPath) await fs.unlink(tempPath).catch(() => {});
      }
      return true;
    }

    if (url.pathname === '/api/115/qrcode/start' && method === 'POST') {
      const body = await readJson(req).catch(() => ({}));
      const accountId = String(body.accountId || url.searchParams.get('accountId') || '').trim();
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      const client = new Pan115Client({ userAgent: store.settings.downloadUserAgent });
      const session = await client.startQrLogin();
      const id = crypto.randomBytes(16).toString('hex');
      qrSessions.set(id, {
        ...session,
        client,
        accountId,
        name: String(body.name || '').trim(),
        createdAt: Date.now(),
        loggedIn: false,
      });
      sendJson(res, 200, {
        id,
        imageUrl: `/api/115/qrcode/image?id=${id}`,
        expiresIn: 300,
      });
      return true;
    }

    if (url.pathname === '/api/115/qrcode/image' && method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const session = qrSessions.get(id);
      if (!session) throw notFound('二维码已过期，请刷新');
      const image = await session.client.qrImage(session.uid);
      res.writeHead(200, {
        'Content-Type': image.contentType,
        'Content-Length': image.buffer.length,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(image.buffer);
      return true;
    }

    if (url.pathname === '/api/115/qrcode/poll' && method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const session = qrSessions.get(id);
      if (!session) throw notFound('二维码已过期，请重新获取');
      if (Date.now() - session.createdAt > QR_TTL_MS) {
        qrSessions.delete(id);
        throw badRequest('二维码已过期，请重新获取');
      }
      const controller = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) controller.abort();
      });
      const status = await session.client.qrStatus(session, controller.signal);
      if (status.status === 0) {
        sendJson(res, 200, { status: 'waiting', message: status.message });
        return true;
      }
      if (status.status === 1) {
        sendJson(res, 200, { status: 'scanned', message: status.message });
        return true;
      }
      if (status.status === 2) {
        if (session.loggedIn) {
          sendJson(res, 200, {
            status: 'success',
            account: accountView(store.activeAccount, store.settings.activeAccountId),
            accounts: accountsView(store),
          });
          return true;
        }
        session.loggedIn = true;
        try {
          const result = await session.client.qrLogin(session, controller.signal);
          let account = null;
          if (session.accountId) {
            saveCookie(result.cookie, result.account, { accountId: session.accountId, name: session.name });
            account = store.getAccount(session.accountId);
          } else if (store.accounts.length === 0) {
            saveCookie(result.cookie, result.account, { name: session.name });
            account = store.activeAccount;
          } else {
            account = store.upsertAccount({
              ...(result.account || {}),
              cookie: result.cookie,
              connected: true,
              name: session.name || result.account?.userName || '115 账号',
            });
            fetchAccountDetail(result.cookie)
              .then((detail) => {
                store.upsertAccount({ ...account, ...detail, id: account.id, cookie: result.cookie, connected: true });
              })
              .catch(() => {});
          }
          qrSessions.delete(id);
          sendJson(res, 200, {
            status: 'success',
            account: accountView(account, store.settings.activeAccountId),
            accounts: accountsView(store),
          });
        } catch (error) {
          session.loggedIn = false;
          throw error;
        }
        return true;
      }
      qrSessions.delete(id);
      sendJson(res, 200, { status: 'expired', message: status.message });
      return true;
    }

    if (url.pathname === '/api/115/account' && method === 'GET') {
      sendJson(res, 200, {
        account: accountView(store.activeAccount, store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    return false;
  }

  async function handleAccounts(req, res, url, method) {
    if (url.pathname === '/api/accounts' && method === 'GET') {
      sendJson(res, 200, {
        accounts: accountsView(store),
        activeAccountId: store.settings.activeAccountId,
      });
      return true;
    }

    if (url.pathname === '/api/accounts/123/qr/start' && method === 'POST') {
      const body = await readJson(req).catch(() => ({}));
      const accountId = String(body.accountId || '').trim();
      const existing = accountId ? store.getAccount(accountId) : null;
      if (accountId && !existing) throw notFound('网盘账号不存在');
      if (existing && accountProvider(existing) !== '123') {
        throw badRequest('只能重新扫码登录 123 云盘账号');
      }
      const now = Date.now();
      for (const [id, session] of pan123QrSessions) {
        if (now - session.createdAt > PAN123_QR_TTL_MS) pan123QrSessions.delete(id);
      }
      const qr = await createQrLoginSession();
      const sessionId = crypto.randomBytes(12).toString('hex');
      pan123QrSessions.set(sessionId, {
        ...qr,
        accountId: existing?.id || '',
        name: String(body.name || '').trim().slice(0, 60),
        makeActive: body.makeActive === true,
        createdAt: now,
      });
      sendJson(res, 200, {
        sessionId,
        qrContent: qr.qrContent,
        expiresIn: qr.expiresIn || 180,
      });
      return true;
    }

    if (url.pathname === '/api/accounts/123/qr/poll' && method === 'POST') {
      const body = await readJson(req).catch(() => ({}));
      const sessionId = String(body.sessionId || '').trim();
      const session = pan123QrSessions.get(sessionId);
      if (!session) throw notFound('二维码已过期，请重新获取');
      if (Date.now() - session.createdAt > PAN123_QR_TTL_MS) {
        pan123QrSessions.delete(sessionId);
        throw badRequest('二维码已过期，请重新获取');
      }
      const result = await pollQrLogin({
        uniID: session.uniID,
        loginUuid: session.loginUuid,
      });
      if (result.status !== 'confirmed') {
        if (result.status === 'expired' || result.status === 'rejected') {
          pan123QrSessions.delete(sessionId);
        }
        sendJson(res, 200, {
          status: result.status,
          message: result.message || '',
        });
        return true;
      }
      const { account } = await save123WebAccount({
        existingId: session.accountId,
        name: session.name,
        token: result.token,
        loginUuid: session.loginUuid,
        deviceType: session.deviceType,
        osVersion: session.osVersion,
        makeActive: session.makeActive,
      });
      pan123QrSessions.delete(sessionId);
      sendJson(res, 200, {
        status: 'success',
        account: accountView(account, store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    if (url.pathname === '/api/accounts/123/password' && method === 'POST') {
      const body = await readJson(req);
      const accountId = String(body.accountId || '').trim();
      const existing = accountId ? store.getAccount(accountId) : null;
      if (accountId && !existing) throw notFound('网盘账号不存在');
      if (existing && accountProvider(existing) !== '123') {
        throw badRequest('只能更新 123 云盘账号');
      }
      const accountName = String(body.account ?? body.passport ?? '').trim();
      const password = String(body.password || '');
      if (!accountName || !password) {
        throw badRequest('请填写 123 云盘手机号/账号和密码');
      }
      if (accountName.length > 200 || password.length > 200) {
        throw badRequest('123 云盘账号或密码过长');
      }
      const login = await login123WithPassword({ account: accountName, password });
      const { account } = await save123WebAccount({
        existingId: existing?.id || '',
        name: String(body.name || '').trim().slice(0, 60),
        token: login.token,
        loginUuid: login.loginUuid,
        deviceType: login.deviceType,
        osVersion: login.osVersion,
        makeActive: body.makeActive === true,
      });
      sendJson(res, 200, {
        status: 'success',
        account: accountView(account, store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    if (url.pathname === '/api/accounts' && method === 'POST') {
      const body = await readJson(req);
      if (body.provider === 'guangya') {
        throw badRequest('请使用光鸭云盘短信验证码登录');
      }
      if (body.provider === '123' || body.clientId || body.clientSecret) {
        const credentials = normalize123Credentials(body);
        if (!credentials.clientId || !credentials.clientSecret) {
          throw badRequest('请填写 123 云盘 Client ID 和 Client Secret');
        }
        const draft = {
          provider: '123',
          loginMode: 'open',
          clientId: credentials.clientId,
          clientSecret: credentials.clientSecret,
          accessToken: credentials.accessToken,
        };
        const pan = createPanClient(panOptionsForAccount(draft, store.settings, {
          requestIntervalMs: store.settings.requestIntervalMs,
        }));
        const detail = await pan.getAccountDetail();
        if (detail.userId && store.accounts.some((item) => accountProvider(item) === '123' && item.userId === String(detail.userId))) {
          throw conflict('这个 123 云盘账号已经添加过了');
        }
        const account = store.upsertAccount({
          ...draft,
          ...detail,
          ...tokenFields(pan),
          connected: true,
          name: String(body.name || '').trim() || detail.userName || '123 账号',
        });
        if (!store.settings.activeAccountId || body.makeActive === true) {
          store.setActiveAccount(account.id);
        }
        sendJson(res, 201, {
          account: accountView(store.getAccount(account.id), store.settings.activeAccountId),
          accounts: accountsView(store),
        });
        return true;
      }
      const cookie = normalizeCookie(body.cookie);
      const detail = await fetchAccountDetail(cookie);
      if (detail.userId && store.accounts.some((item) => accountProvider(item) === '115' && item.userId === detail.userId)) {
        throw conflict('这个 115 账号已经添加过了');
      }
      const account = store.upsertAccount({
        ...detail,
        provider: '115',
        cookie,
        connected: true,
        name: String(body.name || '').trim() || detail.userName || '115 账号',
      });
      if (!store.settings.activeAccountId || body.makeActive === true) {
        store.setActiveAccount(account.id);
      }
      sendJson(res, 201, {
        account: accountView(store.getAccount(account.id), store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    if (url.pathname === '/api/accounts/guangya/sms/send' && method === 'POST') {
      const body = await readJson(req);
      const now = Date.now();
      for (const [id, session] of guangyaSmsSessions) {
        if (now - session.createdAt > GUANGYA_SMS_TTL_MS) guangyaSmsSessions.delete(id);
      }
      for (const [phone, until] of guangyaSmsCooldown) {
        if (until <= now) guangyaSmsCooldown.delete(phone);
      }
      const accountId = String(body.accountId || '').trim();
      const existing = accountId ? store.getAccount(accountId) : null;
      if (accountId && !existing) throw notFound('网盘账号不存在');
      if (existing && accountProvider(existing) !== 'guangya') {
        throw badRequest('该账号不是光鸭云盘账号');
      }
      const clientId = String(body.clientId || existing?.clientId || GUANGYA_DEFAULT_CLIENT_ID).trim();
      const phoneNumber = normalizeGuangyaPhone(body.phoneNumber || existing?.phoneNumber);
      if (!phoneNumber) throw badRequest('请填写光鸭云盘手机号');
      const cooldownUntil = guangyaSmsCooldown.get(phoneNumber) || 0;
      if (cooldownUntil > now) {
        const seconds = Math.max(1, Math.ceil((cooldownUntil - now) / 1000));
        throw new AppError(429, `验证码发送过于频繁，请 ${seconds} 秒后重试`, 'guangya_sms_cooldown');
      }
      const deviceId = String(existing?.deviceId || '').trim() || generateGuangyaDeviceId();
      const draft = {
        provider: 'guangya',
        clientId,
        phoneNumber,
        deviceId,
      };
      const pan = createPanClient(panOptionsForAccount(draft, store.settings, {
        requestIntervalMs: 0,
        writeIntervalMs: 0,
      }));
      const result = await pan.sendSmsCode(phoneNumber);
      const id = crypto.randomBytes(16).toString('hex');
      guangyaSmsSessions.set(id, {
        id,
        accountId: existing?.id || '',
        name: String(body.name || existing?.name || '').trim(),
        clientId,
        phoneNumber: result.phoneNumber || phoneNumber,
        deviceId,
        verificationId: result.verificationId,
        captchaToken: result.captchaToken,
        createdAt: now,
      });
      guangyaSmsCooldown.set(result.phoneNumber || phoneNumber, now + GUANGYA_SMS_COOLDOWN_MS);
      sendJson(res, 200, {
        id,
        phoneNumber: result.phoneNumber || phoneNumber,
        clientId,
        expiresIn: Math.floor(GUANGYA_SMS_TTL_MS / 1000),
      });
      return true;
    }

    if (url.pathname === '/api/accounts/guangya/sms/complete' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = String(body.id || '').trim();
      const session = guangyaSmsSessions.get(sessionId);
      if (!session || Date.now() - session.createdAt > GUANGYA_SMS_TTL_MS) {
        guangyaSmsSessions.delete(sessionId);
        throw badRequest('光鸭云盘验证码会话已过期，请重新发送验证码');
      }
      const code = String(body.code || '').trim();
      if (!code) throw badRequest('请填写短信验证码');
      const existing = session.accountId ? store.getAccount(session.accountId) : null;
      if (session.accountId && !existing) throw notFound('要更新的光鸭云盘账号不存在');
      const draft = {
        provider: 'guangya',
        clientId: session.clientId,
        phoneNumber: session.phoneNumber,
        deviceId: session.deviceId,
        accountId: existing?.id || '',
      };
      const pan = createPanClient(panOptionsForAccount(draft, store.settings, {
        requestIntervalMs: 0,
        writeIntervalMs: 0,
      }));
      const tokens = await pan.completeSmsLogin({
        verificationId: session.verificationId,
        code,
        phoneNumber: session.phoneNumber,
        captchaToken: session.captchaToken,
      });
      const detail = await pan.getAccountDetail();
      const userId = String(detail.userId || tokens.userId || '').trim();
      if (userId && store.accounts.some((item) => item.id !== (existing?.id || '') && accountProvider(item) === 'guangya' && item.userId === userId)) {
        throw conflict('这个光鸭云盘账号已经添加过了');
      }
      const name = String(body.name || session.name || existing?.name || '').trim()
        || detail.userName
        || session.phoneNumber
        || '光鸭账号';
      const account = store.upsertAccount({
        ...(existing || {}),
        ...draft,
        ...detail,
        ...tokenFields(pan),
        provider: 'guangya',
        clientId: session.clientId,
        phoneNumber: session.phoneNumber,
        deviceId: session.deviceId,
        name,
        connected: true,
        accessToken: pan.accessToken || tokens.accessToken || detail.accessToken || '',
        refreshToken: pan.refreshToken || tokens.refreshToken || detail.refreshToken || '',
        tokenExpiresAt: pan.tokenExpiresAt
          ? new Date(pan.tokenExpiresAt).toISOString()
          : (detail.tokenExpiresAt || tokens.tokenExpiresAt || ''),
      });
      if (!store.settings.activeAccountId || body.makeActive === true) {
        store.setActiveAccount(account.id);
      }
      guangyaSmsSessions.delete(sessionId);
      panCache.clear();
      playPanCache.clear();
      sendJson(res, existing ? 200 : 201, {
        account: accountView(store.getAccount(account.id), store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    if (url.pathname === '/api/accounts/guangya/play/sms/send' && method === 'POST') {
      const body = await readJson(req);
      const now = Date.now();
      const accountId = String(body.accountId || '').trim();
      const account = accountId ? store.getAccount(accountId) : null;
      if (!account) throw notFound('网盘账号不存在');
      if (accountProvider(account) !== 'guangya') throw badRequest('该账号不是光鸭云盘账号');
      const phoneNumber = normalizeGuangyaPhone(account.phoneNumber || body.phoneNumber);
      if (!phoneNumber) throw badRequest('账号尚未保存光鸭云盘手机号，请先重新登录主账号');
      for (const [id, session] of guangyaPlaySmsSessions) {
        if (now - session.createdAt > GUANGYA_SMS_TTL_MS) guangyaPlaySmsSessions.delete(id);
      }
      for (const [phone, until] of guangyaPlaySmsCooldown) {
        if (until <= now) guangyaPlaySmsCooldown.delete(phone);
      }
      const cooldownUntil = guangyaPlaySmsCooldown.get(phoneNumber) || 0;
      if (cooldownUntil > now) {
        const seconds = Math.max(1, Math.ceil((cooldownUntil - now) / 1000));
        throw new AppError(429, `验证码发送过于频繁，请 ${seconds} 秒后重试`, 'guangya_play_sms_cooldown');
      }
      const clientDeviceId = String(account.clientDeviceId || '').trim() || generateGuangyaPlayDeviceId();
      const draft = {
        ...account,
        clientDeviceId,
      };
      const pan = createPanClient(panOptionsForAccount(draft, store.settings, {
        requestIntervalMs: 0,
        writeIntervalMs: 0,
      }));
      const result = await pan.sendClientSmsCode(phoneNumber);
      const id = crypto.randomBytes(16).toString('hex');
      guangyaPlaySmsSessions.set(id, {
        id,
        accountId: account.id,
        phoneNumber: result.phoneNumber || phoneNumber,
        clientDeviceId,
        verificationId: result.verificationId,
        captchaToken: result.captchaToken,
        createdAt: now,
      });
      guangyaPlaySmsCooldown.set(phoneNumber, now + GUANGYA_SMS_COOLDOWN_MS);
      sendJson(res, 200, {
        id,
        phoneNumber: result.phoneNumber || phoneNumber,
        expiresIn: Math.floor(GUANGYA_SMS_TTL_MS / 1000),
      });
      return true;
    }

    if (url.pathname === '/api/accounts/guangya/play/sms/complete' && method === 'POST') {
      const body = await readJson(req);
      const sessionId = String(body.id || '').trim();
      const session = guangyaPlaySmsSessions.get(sessionId);
      if (!session || Date.now() - session.createdAt > GUANGYA_SMS_TTL_MS) {
        guangyaPlaySmsSessions.delete(sessionId);
        throw badRequest('光鸭云盘播放通道验证码会话已过期，请重新发送验证码');
      }
      const code = String(body.code || '').trim();
      if (!code) throw badRequest('请填写短信验证码');
      const existing = store.getAccount(session.accountId);
      if (!existing) throw notFound('光鸭云盘账号不存在');
      const draft = {
        ...existing,
        clientDeviceId: session.clientDeviceId,
      };
      const pan = createPanClient(panOptionsForAccount(draft, store.settings, {
        requestIntervalMs: 0,
        writeIntervalMs: 0,
      }));
      await pan.completeClientSmsLogin({
        verificationId: session.verificationId,
        code,
        phoneNumber: session.phoneNumber,
      });
      const tokenSub = guangyaTokenSubject(pan.clientAccessToken);
      if (tokenSub && existing.userId && String(tokenSub) !== String(existing.userId)) {
        clearGuangyaTokenCache(existing.id);
        throw badRequest('客户端凭据与当前光鸭云盘账号不一致，请使用同一个账号登录');
      }
      const account = store.upsertAccount({
        ...existing,
        ...tokenFields(pan),
        provider: 'guangya',
        clientDeviceId: session.clientDeviceId,
        clientAccessToken: pan.clientAccessToken,
        clientRefreshToken: pan.clientRefreshToken,
        clientTokenExpiresAt: pan.clientTokenExpiresAt
          ? new Date(pan.clientTokenExpiresAt).toISOString()
          : '',
        checkedAt: new Date().toISOString(),
        connected: true,
      });
      guangyaPlaySmsSessions.delete(sessionId);
      panCache.clear();
      playPanCache.clear();
      sendJson(res, 200, {
        account: accountView(store.getAccount(account.id), store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    const match = url.pathname.match(/^\/api\/accounts\/([a-f0-9]+)(?:\/(active|refresh|test))?$/);
    if (!match) return false;
    const account = store.getAccount(match[1]);
    if (!account) throw notFound('网盘账号不存在');
    const action = match[2] || '';

    if (method === 'DELETE' && !action) {
      const libraries = store.libraries.filter((item) => item.accountId === account.id);
      const targets = store.state.organizeTargets.filter((item) => item.accountId === account.id);
      if (libraries.length > 0 || targets.length > 0) {
        throw conflict(
          `该账号仍被 ${libraries.length} 个媒体库、${targets.length} 个整理目录使用，请先切换这些任务绑定的账号`,
        );
      }
      store.removeAccount(account.id);
      if (accountProvider(account) === 'guangya') clearGuangyaTokenCache(account.id);
      sendJson(res, 200, { ok: true, accounts: accountsView(store), activeAccountId: store.settings.activeAccountId });
      return true;
    }

    if (method === 'PUT' && !action) {
      const body = await readJson(req);
      if (accountProvider(account) === 'guangya') {
        const updated = store.upsertAccount({
          ...account,
          id: account.id,
          provider: 'guangya',
          name: String(body.name ?? account.name).trim() || account.name,
        });
        if (body.makeActive === true) store.setActiveAccount(updated.id);
        sendJson(res, 200, {
          account: accountView(store.getAccount(updated.id), store.settings.activeAccountId),
          accounts: accountsView(store),
        });
        return true;
      }
      if (accountProvider(account) === '123') {
        if (account.loginMode === 'web') {
          const updated = store.upsertAccount({
            ...account,
            id: account.id,
            provider: '123',
            loginMode: 'web',
            name: String(body.name ?? account.name).trim() || account.name,
          });
          if (body.makeActive === true) store.setActiveAccount(updated.id);
          panCache.clear();
          playPanCache.clear();
          sendJson(res, 200, {
            account: accountView(store.getAccount(updated.id), store.settings.activeAccountId),
            accounts: accountsView(store),
          });
          return true;
        }
        const clientId = body.clientId !== undefined ? String(body.clientId || '').trim() : account.clientId;
        const clientSecret = String(body.clientSecret || '').trim() || account.clientSecret;
        const secretChanged = clientId !== account.clientId || clientSecret !== account.clientSecret;
        const accessToken = body.accessToken !== undefined && String(body.accessToken || '').trim() !== ''
          ? String(body.accessToken || '').trim()
          : (secretChanged ? '' : account.accessToken);
        const changed = secretChanged || accessToken !== account.accessToken;
        let detail = {};
        let token = {};
        if (changed) {
          const draft = { provider: '123', loginMode: 'open', clientId, clientSecret, accessToken };
          const pan = createPanClient(panOptionsForAccount(draft, store.settings, {
            requestIntervalMs: store.settings.requestIntervalMs,
          }));
          detail = await pan.getAccountDetail();
          token = tokenFields(pan);
          if (detail.userId && store.accounts.some((item) => item.id !== account.id && accountProvider(item) === '123' && item.userId === String(detail.userId))) {
            throw conflict('这个 123 云盘账号已经添加过了');
          }
        }
        const updated = store.upsertAccount({
          ...account,
          ...detail,
          ...token,
          id: account.id,
          provider: '123',
          loginMode: 'open',
          clientId,
          clientSecret,
          accessToken: token.accessToken || accessToken,
          connected: changed ? true : account.connected,
          name: String(body.name ?? account.name).trim() || account.name,
        });
        if (body.makeActive === true) store.setActiveAccount(updated.id);
        panCache.clear();
        playPanCache.clear();
        sendJson(res, 200, {
          account: accountView(store.getAccount(updated.id), store.settings.activeAccountId),
          accounts: accountsView(store),
        });
        return true;
      }
      let cookie = account.cookie;
      let detail = {};
      if (body.cookie !== undefined) {
        cookie = normalizeCookie(body.cookie);
        detail = await fetchAccountDetail(cookie);
        if (detail.userId && store.accounts.some((item) => item.id !== account.id && accountProvider(item) === '115' && item.userId === detail.userId)) {
          throw conflict('这个 115 账号已经添加过了');
        }
      }
      const updated = store.upsertAccount({
        ...account,
        ...detail,
        id: account.id,
        provider: '115',
        cookie,
        connected: Boolean(cookie),
        name: String(body.name ?? account.name).trim() || account.name,
      });
      if (body.makeActive === true) store.setActiveAccount(updated.id);
      panCache.clear();
      playPanCache.clear();
      sendJson(res, 200, {
        account: accountView(store.getAccount(updated.id), store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    if (method === 'POST' && action === 'active') {
      store.setActiveAccount(account.id);
      sendJson(res, 200, {
        account: accountView(store.getAccount(account.id), store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    if (method === 'POST' && (action === 'refresh' || action === 'test')) {
      if (!accountHasCredentials(account)) throw new AppError(401, '该账号尚未配置登录凭证', 'pan_not_connected');
      const autoRefresh = action === 'refresh' && url.searchParams.get('auto') === '1';
      const lastChecked = Math.max(
        Date.parse(account.checkedAt || '') || 0,
        accountRefreshAt.get(account.id) || 0,
      );
      if (autoRefresh && Date.now() - lastChecked < ACCOUNT_AUTO_REFRESH_MS) {
        sendJson(res, 200, {
          account: accountView(store.getAccount(account.id), store.settings.activeAccountId),
          accounts: accountsView(store),
        });
        return true;
      }
      const pan = getPan(account.id);
      const detail = await pan.getAccountDetail();
      const updated = store.upsertAccount({
        ...account,
        ...detail,
        ...tokenFields(pan),
        id: account.id,
        cookie: account.cookie,
        connected: true,
      });
      accountRefreshAt.set(account.id, Date.now());
      sendJson(res, 200, {
        account: accountView(store.getAccount(updated.id), store.settings.activeAccountId),
        accounts: accountsView(store),
      });
      return true;
    }

    return false;
  }

  async function handleOrganize(req, res, url, method) {
    if (url.pathname === '/api/organize/targets' && method === 'GET') {
      sendJson(res, 200, {
        targets: store.state.organizeTargets
          .slice()
          .sort((a, b) => {
            const left = Date.parse(a.createdAt) || 0;
            const right = Date.parse(b.createdAt) || 0;
            if (right !== left) return right - left;
            return String(a.name).localeCompare(String(b.name), 'zh-CN');
          }),
      });
      return true;
    }
    if (url.pathname === '/api/organize/targets' && method === 'POST') {
      const body = await readJson(req);
      const input = normalizeOrganizeTarget(body, null, { config, accounts: store.accounts, activeAccountId: store.settings.activeAccountId });
      const target = {
        id: crypto.randomBytes(6).toString('hex'),
        ...input,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastRunAt: null,
        lastStatus: 'idle',
        lastSummary: '',
        lastError: '',
        lastDurationMs: null,
      };
      store.mutate((state) => state.organizeTargets.push(target));
      automations?.reconcileSchedules();
      logs.info('organize', `添加定时整理目录：${target.name}`, { targetId: target.id, detail: target.path });
      sendJson(res, 201, { target });
      return true;
    }
    const targetMatch = url.pathname.match(/^\/api\/organize\/targets\/([a-f0-9]+)(?:\/(run|manual|merge|merge-bulk|ai-code))?$/);
    if (targetMatch) {
      const target = store.state.organizeTargets.find((item) => item.id === targetMatch[1]);
      if (!target) throw notFound('整理目录不存在');
      const action = targetMatch[2] || '';
      if (method === 'PUT' && !action) {
        const body = await readJson(req);
        const input = normalizeOrganizeTarget(body, target, { config, accounts: store.accounts, activeAccountId: store.settings.activeAccountId });
        store.mutate((state) => {
          const item = state.organizeTargets.find((entry) => entry.id === target.id);
          if (item) Object.assign(item, input, { updatedAt: new Date().toISOString() });
        });
        automations?.reconcileSchedules();
        sendJson(res, 200, {
          target: store.state.organizeTargets.find((item) => item.id === target.id),
        });
        logs.info('organize', `更新定时整理目录：${target.name}`, { targetId: target.id });
        return true;
      }
      if (method === 'DELETE' && !action) {
        if (organizer.runningTargets.has(target.id)) throw conflict('该整理目录正在执行，请等待完成后再删除');
        store.mutate((state) => {
          state.organizeTargets = state.organizeTargets.filter((item) => item.id !== target.id);
        });
        sendJson(res, 200, { ok: true });
        logs.info('organize', `删除定时整理目录：${target.name}`, { targetId: target.id });
        return true;
      }
      if (method === 'POST' && action === 'run') {
        requireAutomationIdle('手动执行目录整理');
        if (sync.activeCount() > 0) throw conflict('同步任务正在运行，请等待完成后再整理');
        const result = await organizer.runTarget(target, { scheduled: false });
        sendJson(res, 200, {
          result,
          target: store.state.organizeTargets.find((item) => item.id === target.id),
        });
        return true;
      }
      if (method === 'POST' && action === 'manual') {
        requireAutomationIdle('手动执行目录整理');
        if (sync.activeCount() > 0) throw conflict('同步任务正在运行，请等待完成后再整理');
        const body = await readJson(req);
        const result = await organizer.manualApply({
          targetId: target.id,
          sourceId: String(body.sourceId || ''),
          kind: String(body.kind || ''),
          title: String(body.title || ''),
          year: body.year,
          tmdbId: String(body.tmdbId || ''),
          code: String(body.code || ''),
          mediaType: String(body.mediaType || ''),
          ignore: Boolean(body.ignore),
        });
        sendJson(res, 200, result);
        return true;
      }
      if (method === 'POST' && action === 'ai-code') {
        const body = await readJson(req);
        const result = await organizer.recognizeAvWithAI({
          targetId: target.id,
          sourceId: String(body.sourceId || ''),
        });
        sendJson(res, 200, result);
        return true;
      }
      if (method === 'POST' && action === 'merge') {
        requireAutomationIdle('手动处理目录整理重复冲突');
        if (sync.activeCount() > 0) throw conflict('同步任务正在运行，请等待完成后再整理');
        const body = await readJson(req);
        const result = await organizer.mergeDuplicate({
          targetId: target.id,
          sourceId: String(body.sourceId || ''),
          mode: String(body.mode || 'merge'),
          deleteEmpty: body.deleteEmpty !== false,
        });
        sendJson(res, 200, result);
        return true;
      }
      if (method === 'POST' && action === 'merge-bulk') {
        requireAutomationIdle('手动处理目录整理重复冲突');
        if (sync.activeCount() > 0) throw conflict('同步任务正在运行，请等待完成后再整理');
        const body = await readJson(req);
        const result = await organizer.mergeDuplicates({
          targetId: target.id,
          sourceIds: Array.isArray(body.sourceIds) ? body.sourceIds : [],
          mode: String(body.mode || 'keep'),
          deleteEmpty: body.deleteEmpty === true,
          allowNonExact: body.allowNonExact === true,
        });
        sendJson(res, 200, result);
        return true;
      }
    }

    if (url.pathname === '/api/tmdb/test' && method === 'POST') {
      const result = await organizer.testTmdb();
      sendJson(res, 200, result);
      return true;
    }
    if (url.pathname === '/api/ai/test' && method === 'POST') {
      const result = await organizer.testAI();
      sendJson(res, 200, result);
      return true;
    }
    if (url.pathname === '/api/tmdb/search' && method === 'POST') {
      const body = await readJson(req);
      const results = await organizer.searchTmdb(body.query, body.year, body.type);
      sendJson(res, 200, { results });
      return true;
    }
    if (url.pathname === '/api/tmdb/image' && method === 'GET') {
      const imagePath = String(url.searchParams.get('path') || '');
      if (!/^\/[A-Za-z0-9/_.-]+$/.test(imagePath) || imagePath.includes('..') || !/\.(?:jpe?g|png|webp)$/i.test(imagePath)) {
        throw badRequest('TMDB 图片路径不正确');
      }
      const image = await organizer.fetchTmdbImage(imagePath);
      res.writeHead(200, {
        'Content-Type': image.contentType,
        'Content-Length': image.body.length,
        'Cache-Control': 'public, max-age=86400',
      });
      res.end(image.body);
      return true;
    }
    if (url.pathname === '/api/organize/preview' && method === 'POST') {
      requireAutomationIdle('手动执行目录整理');
      if (sync.activeCount() > 0) throw conflict('同步任务正在运行，请等待完成后再整理，避免增加网盘请求压力');
      const body = await readJson(req);
      const cid = String(body.cid || '').trim();
      if (!isPanItemId(cid)) throw badRequest('目录 ID 不正确');
      const accountId = String(body.accountId || '').trim();
      if (accountId && !store.getAccount(accountId)) throw notFound('网盘账号不存在');
      const plan = await organizer.preview({
        cid,
        allowAI: body.allowAI !== false,
        accountId,
        namingMode: body.namingMode === 'av' ? 'av' : 'movie',
        mediaType: ['auto', 'movie', 'tv'].includes(body.mediaType) ? body.mediaType : 'auto',
      });
      logs.info('organize', '目录整理扫描完成', {
        detail: `CID ${cid}，可整理 ${plan.operations.length} 项，跳过 ${plan.skipped.length} 项，AI ${plan.stats.aiUsed} 次`,
      });
      sendJson(res, 200, {
        plan: {
          ...plan,
          expiresAt: new Date(plan.expiresAt).toISOString(),
        },
      });
      return true;
    }
    if (url.pathname === '/api/organize/apply' && method === 'POST') {
      requireAutomationIdle('手动执行目录整理');
      if (sync.activeCount() > 0) throw conflict('同步任务正在运行，请等待完成后再整理');
      const body = await readJson(req);
      const planId = String(body.planId || '');
      const ids = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 60) : [];
      const result = await organizer.apply({ planId, ids });
      logs[result.failed > 0 ? 'warn' : 'info']('organize', '目录整理执行完成', {
        detail: `成功 ${result.success}，失败 ${result.failed}，跳过 ${result.skipped}${result.fatal ? `；${result.fatal}` : ''}`,
      });
      sendJson(res, 200, result);
      return true;
    }
    const match = url.pathname.match(/^\/api\/organize\/plans\/([a-f0-9]+)$/);
    if (match && method === 'GET') {
      organizer.prune();
      const plan = organizer.plans.get(match[1]);
      if (!plan) throw notFound('整理预览已过期，请重新扫描');
      sendJson(res, 200, { plan: { ...plan, expiresAt: new Date(plan.expiresAt).toISOString() } });
      return true;
    }
    return false;
  }

  async function handleAutomations(req, res, url, method) {
    if (!automations) throw notFound('自动联动未初始化');
    if (url.pathname === '/api/automations/status' && method === 'GET') {
      sendJson(res, 200, {
        status: automations.status(),
        manualBlocked: automations.blocksManual(),
      });
      return true;
    }
    if (url.pathname === '/api/automations' && method === 'GET') {
      sendJson(res, 200, {
        automations: store.state.automations,
        status: automations.status(),
      });
      return true;
    }
    if (url.pathname === '/api/automations' && method === 'POST') {
      const body = await readJson(req);
      const input = buildAutomationInput(body, null);
      const now = new Date().toISOString();
      const automation = {
        ...input,
        id: crypto.randomBytes(6).toString('hex'),
        createdAt: now,
        updatedAt: now,
        lastRunAt: null,
        lastStatus: 'idle',
        lastError: '',
        lastSummary: '',
        lastTrigger: '',
        lastDurationMs: 0,
      };
      store.mutate((state) => {
        state.automations.push(automation);
      });
      automations.reconcileSchedules();
      logs.info('system', `新增自动联动：${automation.name}`, { detail: automationSummary(automation) });
      sendJson(res, 201, { automation });
      return true;
    }
    const match = url.pathname.match(/^\/api\/automations\/([^/]+)(?:\/(run))?$/);
    if (!match) return false;
    const id = decodeURIComponent(match[1]);
    const action = match[2] || '';
    const current = store.state.automations.find((item) => item.id === id);
    if (!current) throw notFound('自动联动不存在');
    if (action === 'run' && method === 'POST') {
      const status = automations.runNow(id);
      sendJson(res, 202, { ok: true, status });
      return true;
    }
    if (method === 'PUT' && !action) {
      const body = await readJson(req);
      const input = buildAutomationInput(body, current);
      store.mutate((state) => {
        const item = state.automations.find((entry) => entry.id === id);
        if (!item) return;
        Object.assign(item, input, {
          id,
          createdAt: current.createdAt,
          lastRunAt: current.lastRunAt,
          lastStatus: current.lastStatus,
          lastError: current.lastError,
          lastSummary: current.lastSummary,
          lastTrigger: current.lastTrigger,
          lastDurationMs: current.lastDurationMs,
          updatedAt: new Date().toISOString(),
        });
      });
      automations.reconcileSchedules();
      sendJson(res, 200, {
        automation: store.state.automations.find((item) => item.id === id),
      });
      return true;
    }
    if (method === 'DELETE' && !action) {
      if (automations.isBusy(id)) throw conflict('该自动联动正在执行或排队中，请等待结束后再删除');
      store.mutate((state) => {
        state.automations = state.automations.filter((item) => item.id !== id);
      });
      automations.reconcileSchedules();
      logs.info('system', `删除自动联动：${current.name}`);
      sendJson(res, 200, { ok: true });
      return true;
    }
    return false;
  }

  function buildAutomationInput(body, current) {
    const source = body && typeof body === 'object' ? body : {};
    const hasActions = source.actions !== undefined;
    const rawActions = hasActions ? source.actions : current?.actions;
    if (!Array.isArray(rawActions) || rawActions.length === 0) {
      throw badRequest('请至少添加一个执行任务');
    }
    if (rawActions.length > 20) throw badRequest('联动执行任务最多添加 20 个');
    if (source.trigger !== undefined) {
      const type = source.trigger?.type;
      if (type !== undefined && !AUTOMATION_TRIGGER_TYPES.includes(type)) {
        throw badRequest('触发条件类型不正确');
      }
    }
    if (hasActions) {
      for (const action of rawActions) {
        if (!action || typeof action !== 'object' || !AUTOMATION_ACTION_TYPES.includes(action.type)) {
          throw badRequest('执行任务类型不正确');
        }
        if (action.type === 'delay') {
          const seconds = Number(action.seconds);
          if (!Number.isFinite(seconds) || seconds < 1 || seconds > 86400) {
            throw badRequest('延时秒数需在 1 到 86400 之间');
          }
        }
        if (action.type === 'emby_refresh' && action.embyMode === 'library' && !action.embyLibraryId) {
          throw badRequest('请选择要刷新的 Emby 媒体库');
        }
        if (action.libraryId && !store.findLibrary(action.libraryId)) {
          throw badRequest('选择的媒体库不存在');
        }
        if (action.organizeTargetId && !store.state.organizeTargets.some((target) => target.id === action.organizeTargetId)) {
          throw badRequest('选择的整理目录不存在');
        }
      }
    }
    const name = String(source.name ?? current?.name ?? '').trim();
    if (!name) throw badRequest('请填写自动联动名称');
    if (name.length > 80) throw badRequest('自动联动名称不能超过 80 个字符');
    const enabled = source.enabled === undefined ? current?.enabled !== false : Boolean(source.enabled);
    const input = normalizeAutomation({
      id: current?.id || '',
      name,
      enabled,
      trigger: source.trigger ?? current?.trigger,
      actions: rawActions,
      nextRunAt: current?.nextRunAt,
      lastRunAt: current?.lastRunAt,
      lastStatus: current?.lastStatus,
      lastError: current?.lastError,
      lastSummary: current?.lastSummary,
      lastTrigger: current?.lastTrigger,
      lastDurationMs: current?.lastDurationMs,
      createdAt: current?.createdAt,
    });
    const triggerChanged = source.trigger !== undefined;
    const enabledChanged = source.enabled !== undefined && enabled !== (current?.enabled !== false);
    if (input.trigger.type === 'offline_complete') {
      input.nextRunAt = null;
    } else if (!enabled) {
      input.nextRunAt = null;
    } else if (!current || triggerChanged || enabledChanged || !current.nextRunAt) {
      input.nextRunAt = computeNextRun({
        mode: input.trigger.type,
        time: input.trigger.time,
        weekdays: input.trigger.weekdays,
        intervalMinutes: input.trigger.intervalMinutes,
      });
    } else {
      input.nextRunAt = current.nextRunAt;
    }
    if (current) {
      input.lastRunAt = current.lastRunAt;
      input.lastStatus = current.lastStatus;
      input.lastError = current.lastError;
      input.lastSummary = current.lastSummary;
      input.lastTrigger = current.lastTrigger;
      input.lastDurationMs = current.lastDurationMs;
    }
    return input;
  }

  function automationSummary(automation) {
    const { trigger, actions } = automation;
    return `${automation.name}：${trigger.type === 'offline_complete' ? '离线下载完成' : trigger.type}，${actions.length} 个执行任务`;
  }

  async function handleEmby(req, res, url, method) {
    if (url.pathname === '/api/emby/libraries' && method === 'GET') {
      const configured = Boolean(store.settings.embyUrl && store.settings.embyApiKey);
      if (!configured) {
        sendJson(res, 200, { configured: false, libraries: [] });
        return true;
      }
      const libraries = await listEmbyLibraries({
        url: store.settings.embyUrl,
        apiKey: store.settings.embyApiKey,
      });
      sendJson(res, 200, { configured: true, libraries });
      return true;
    }
    if (url.pathname === '/api/emby/proxies' && method === 'GET') {
      sendJson(res, 200, {
        proxies: store.state.embyProxies.map((proxy) => proxyView(proxy, proxies, req)),
      });
      return true;
    }

    if (url.pathname === '/api/emby/proxies' && method === 'POST') {
      const body = await readJson(req);
      const input = normalizeProxy(body, null, {
        config,
        existing: store.state.embyProxies,
      });
      const proxy = {
        id: crypto.randomBytes(6).toString('hex'),
        ...input,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store.mutate((state) => state.embyProxies.push(proxy));
      await proxies.apply(proxy);
      const view = proxyView(proxy, proxies, req);
      sendJson(res, 201, {
        proxy: view,
        warning: view.runtimeError || '',
      });
      return true;
    }

    const match = url.pathname.match(/^\/api\/emby\/proxies\/([a-f0-9]+)(?:\/(test|refresh|restart))?$/);
    if (match) {
      const proxy = store.state.embyProxies.find((item) => item.id === match[1]);
      if (!proxy) throw notFound('Emby 反代配置不存在');
      const action = match[2] || '';

      if (method === 'GET' && !action) {
        sendJson(res, 200, { proxy: proxyView(proxy, proxies, req) });
        return true;
      }
      if (method === 'DELETE' && !action) {
        await proxies.remove(proxy.id);
        store.mutate((state) => {
          state.embyProxies = state.embyProxies.filter((item) => item.id !== proxy.id);
        });
        sendJson(res, 200, { ok: true });
        return true;
      }
      if (method === 'PUT' && !action) {
        const body = await readJson(req);
        const input = normalizeProxy(body, proxy, {
          config,
          existing: store.state.embyProxies,
        });
        store.mutate((state) => {
          const target = state.embyProxies.find((item) => item.id === proxy.id);
          if (target) Object.assign(target, input, { updatedAt: new Date().toISOString() });
        });
        const updated = store.state.embyProxies.find((item) => item.id === proxy.id);
        await proxies.apply(updated);
        const view = proxyView(updated, proxies, req);
        sendJson(res, 200, {
          proxy: view,
          warning: view.runtimeError || '',
        });
        return true;
      }
      if (method === 'POST' && action === 'test') {
        const result = await testEmby({
          url: proxy.embyUrl,
          apiKey: proxy.apiKey,
          skipTlsVerify: proxy.skipTlsVerify === true,
        });
        sendJson(res, 200, result);
        return true;
      }
      if (method === 'POST' && action === 'refresh') {
        const result = await refreshEmby({
          url: proxy.embyUrl,
          apiKey: proxy.apiKey,
          skipTlsVerify: proxy.skipTlsVerify === true,
        });
        sendJson(res, 200, result);
        return true;
      }
      if (method === 'POST' && action === 'restart') {
        await proxies.apply(proxy);
        sendJson(res, 200, { proxy: proxyView(proxy, proxies, req) });
        return true;
      }
    }

    if (url.pathname === '/api/emby/test' && method === 'POST') {
      const body = await readJson(req);
      const urlValue = body.url || store.settings.embyUrl;
      const keyValue = body.apiKey || store.settings.embyApiKey;
      const result = await testEmby({
        url: urlValue,
        apiKey: keyValue,
        skipTlsVerify: body.skipTlsVerify === true,
      });
      sendJson(res, 200, result);
      return true;
    }
    if (url.pathname === '/api/emby/refresh' && method === 'POST') {
      const result = await refreshEmby({
        url: store.settings.embyUrl,
        apiKey: store.settings.embyApiKey,
      });
      sendJson(res, 200, result);
      return true;
    }
    return false;
  }

  async function handleSystem(req, res) {
    let storage = null;
    try {
      const stat = await fs.statfs(config.strmDir);
      storage = {
        free: Number(stat.bavail) * Number(stat.bsize),
        total: Number(stat.blocks) * Number(stat.bsize),
      };
    } catch {
      storage = null;
    }
    sendJson(res, 200, {
      ...runtimeInfo(config),
      suggestions: networkSuggestions(req, config),
      storage,
    });
  }

  async function handleSession(req, res, method) {
    if (method === 'GET') {
      const authenticated = auth.isAuthenticated(req);
      sendJson(res, 200, {
        authRequired: auth.required,
        authenticated,
        ...(authenticated ? { username: auth.username } : {}),
        defaultCredentials: auth.defaultCredentials,
        version: config.version,
      });
      return true;
    }
    return false;
  }

  async function handleLogin(req, res) {
    if (!auth.required) {
      sendJson(res, 200, { ok: true });
      return true;
    }
    const ip = clientIp(req);
    if (auth.rateLimited(ip)) throw new AppError(429, '尝试次数过多，请一分钟后再试', 'rate_limited');
    const body = await readJson(req);
    if (!auth.authenticate(body.username, body.password)) {
      auth.recordFailure(ip);
      throw new AppError(401, '账号或密码不正确', 'bad_password');
    }
    auth.clearFailures(ip);
    res.setHeader('Set-Cookie', auth.setCookieHeader(req));
    sendJson(res, 200, { ok: true });
    return true;
  }

  function handleLogout(res) {
    res.setHeader('Set-Cookie', auth.clearCookieHeader());
    sendJson(res, 200, { ok: true });
  }

  async function handlePlay(req, res, url) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range, If-Range, Content-Type');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const match = url.pathname.match(/^\/api\/play\/(proxy|redirect)\/([^/]+)\/(.+)$/);
    if (!match) {
      sendText(res, 404, '播放地址无效');
      return;
    }
    const mode = match[1];
    const pickCode = decodeName(match[2]);
    const fileName = decodeName(match[3]);
    if (!/^[A-Za-z0-9._-]{1,2048}$/.test(pickCode)) {
      sendText(res, 400, '播放文件 ID 不合法');
      return;
    }
    const token = url.searchParams.get('token') || '';
    const expected = Buffer.from(store.settings.streamToken);
    const actual = Buffer.from(token);
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
      sendText(res, 403, '播放令牌无效');
      return;
    }
    const accountId = String(url.searchParams.get('account') || '').trim();
    if (accountId && !store.getAccount(accountId)) {
      sendText(res, 503, '播放账号不存在或已被删除');
      return;
    }
    const account = accountId ? store.getAccount(accountId) : store.activeAccount;
    if (!accountHasCredentials(account) && !(!account && store.settings.cookie)) {
      sendText(res, 503, '网盘账号尚未连接');
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method Not Allowed');
      return;
    }

    let download;
    const clientUserAgent = String(req.headers['user-agent'] || '');
    const pan = mode === 'redirect' ? getPlayPan(accountId, clientUserAgent) : getPan(accountId);
    try {
      download = await pan.resolveDownload(pickCode);
    } catch (error) {
      logger.warn?.(`解析播放地址失败 [${pickCode}]: ${error.message}`);
      sendText(res, 502, error.message || '无法获取播放地址');
      return;
    }

    if (mode === 'redirect') {
      res.writeHead(302, {
        Location: download.url,
        'Cache-Control': 'no-store',
      });
      res.end();
      return;
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    const upstreamHeaders = {
      ...pan.streamHeaders({ userAgent: download.userAgent || pan.userAgent || store.settings.downloadUserAgent }),
      Accept: '*/*',
      'Accept-Encoding': 'identity',
    };
    if (req.headers.range) upstreamHeaders.Range = req.headers.range;
    if (req.headers['if-range']) upstreamHeaders['If-Range'] = req.headers['if-range'];

    let upstream;
    try {
      upstream = await fetch(download.url, {
        method: req.method === 'HEAD' ? 'GET' : 'GET',
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: controller.signal,
      });
    } catch (error) {
      if (isAbortError(error)) return;
      logger.warn?.(`CDN 连接失败 [${pickCode}]: ${error.message}`);
      sendText(res, 502, '无法连接播放节点');
      return;
    }

    if ([401, 403, 404].includes(upstream.status)) {
      await upstream.body?.cancel().catch(() => {});
      pan.invalidateDownload(pickCode);
      try {
        const fresh = await pan.resolveDownload(pickCode, { force: true });
        if (fresh.userAgent) upstreamHeaders['User-Agent'] = fresh.userAgent;
        upstream = await fetch(fresh.url, {
          method: 'GET',
          headers: upstreamHeaders,
          redirect: 'follow',
          signal: controller.signal,
        });
      } catch (error) {
        if (!isAbortError(error)) logger.warn?.(`CDN 重试失败 [${pickCode}]: ${error.message}`);
      }
    }

    if (!upstream) {
      sendText(res, 502, '无法连接播放节点');
      return;
    }

    if (!upstream.ok && upstream.status !== 206 && upstream.status !== 416) {
      await upstream.body?.cancel().catch(() => {});
      sendText(res, 502, `播放节点返回 ${upstream.status}`);
      return;
    }

    const ext = path.extname(fileName).slice(1).toLowerCase();
    const contentType = upstream.headers.get('content-type');
    const headers = {
      'Content-Type':
        contentType && contentType !== 'application/octet-stream'
          ? contentType
          : VIDEO_MIME[ext] || 'application/octet-stream',
      'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
      'Cache-Control': 'private, max-age=0',
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(path.basename(fileName)).replace(/'/g, '%27')}`,
      'X-Accel-Buffering': 'no',
    };
    const contentRange = upstream.headers.get('content-range');
    const contentLength = upstream.headers.get('content-length');
    if (contentRange) headers['Content-Range'] = contentRange;
    if (contentLength) headers['Content-Length'] = contentLength;
    const etag = upstream.headers.get('etag');
    const lastModified = upstream.headers.get('last-modified');
    if (etag) headers.ETag = etag;
    if (lastModified) headers['Last-Modified'] = lastModified;

    if (upstream.status === 416) {
      await upstream.body?.cancel().catch(() => {});
      res.writeHead(416, headers);
      res.end();
      return;
    }

    if (req.method === 'HEAD') {
      if (!headers['Content-Length'] && contentRange) {
        const total = contentRange.split('/').at(-1);
        if (/^\d+$/.test(total || '')) headers['Content-Length'] = total;
      }
      await upstream.body?.cancel().catch(() => {});
      res.writeHead(upstream.status, headers);
      res.end();
      return;
    }

    res.writeHead(upstream.status, headers);
    try {
      await pipeline(Readable.fromWeb(upstream.body), res);
    } catch (error) {
      if (!isAbortError(error) && !res.destroyed) {
        logger.warn?.(`串流中断 [${pickCode}]: ${error.message}`);
      }
      res.destroy();
    }
  }

  async function handlePosterWall(req, res, url, method) {
    if (!posterwall) throw notFound('海报墙未初始化');
    if (url.pathname === '/api/posterwall' && method === 'GET') {
      const refresh = ['1', 'true', 'yes'].includes(String(url.searchParams.get('refresh') || '').toLowerCase());
      const data = await posterwall.page(String(url.searchParams.get('libraryId') || ''), {
        offset: Number(url.searchParams.get('offset')) || 0,
        limit: Number(url.searchParams.get('limit')) || 60,
        status: String(url.searchParams.get('status') || 'all'),
        type: String(url.searchParams.get('type') || 'all'),
        search: String(url.searchParams.get('search') || ''),
        refresh,
      });
      sendJson(res, 200, { ...data, items: posterwall.publicItems(data.items) });
      return true;
    }
    if (url.pathname === '/api/posterwall/cache/clean' && method === 'POST') {
      const result = await posterwall.cleanupAllCaches();
      sendJson(res, 200, { ok: true, ...result });
      return true;
    }
    if (url.pathname === '/api/posterwall/jav-files' && method === 'GET') {
      const data = await posterwall.mediaFiles();
      sendJson(res, 200, data);
      return true;
    }
    if (url.pathname === '/api/posterwall/settings' && method === 'PUT') {
      const body = await readJson(req);
      const settings = posterwall.saveSettings(body.settings || body);
      sendJson(res, 200, { settings });
      return true;
    }
    if (url.pathname === '/api/posterwall/subtitle/options' && method === 'GET') {
      const result = await posterwall.subtitleOptions(
        String(url.searchParams.get('libraryId') || ''),
        { itemId: String(url.searchParams.get('itemId') || '') },
      );
      sendJson(res, 200, result);
      return true;
    }
    if (url.pathname === '/api/posterwall/subtitle/search' && method === 'POST') {
      requireAutomationIdle('搜索字幕');
      const body = await readJson(req);
      const result = await posterwall.searchSubtitles(String(body.libraryId || ''), {
        itemId: String(body.itemId || ''),
        source: String(body.source || 'xunlei'),
        target: String(body.target || ''),
        query: String(body.query || ''),
      });
      sendJson(res, 200, result);
      return true;
    }
    if (url.pathname === '/api/posterwall/subtitle/download' && method === 'POST') {
      requireAutomationIdle('下载字幕');
      const body = await readJson(req);
      const result = await posterwall.downloadSubtitleResult(String(body.libraryId || ''), {
        itemId: String(body.itemId || ''),
        token: String(body.token || ''),
      });
      sendJson(res, 200, result);
      return true;
    }
    if (url.pathname === '/api/posterwall/subtitle' && method === 'POST') {
      requireAutomationIdle('手动下载字幕');
      const body = await readJson(req);
      const result = await posterwall.downloadSubtitles(String(body.libraryId || ''), {
        itemId: String(body.itemId || ''),
      });
      sendJson(res, 200, result);
      return true;
    }
    if (url.pathname === '/api/posterwall/scrape' && method === 'POST') {
      requireAutomationIdle('手动执行海报墙刮削');
      const body = await readJson(req);
      const job = await posterwall.startScrape(String(body.libraryId || ''), {
        itemId: String(body.itemId || ''),
        tmdbId: body.tmdbId ? String(body.tmdbId) : '',
        javSource: body.javSource ? String(body.javSource) : '',
        javCode: body.javCode ? String(body.javCode) : '',
        force: body.force === true,
      });
      sendJson(res, 202, { job });
      return true;
    }
    if (url.pathname === '/api/posterwall/jav-cookie-test' && method === 'POST') {
      const body = await readJson(req);
      const result = await posterwall.testJavCookie({ jav: body.jav || {} });
      sendJson(res, 200, { result });
      return true;
    }
    if (url.pathname === '/api/posterwall/jav-test' && method === 'POST') {
      const body = await readJson(req);
      const result = await posterwall.testJavSource(body);
      sendJson(res, 200, { result });
      return true;
    }
    if (url.pathname === '/api/posterwall/stop' && method === 'POST') {
      sendJson(res, 200, { job: posterwall.stop() });
      return true;
    }
    if (url.pathname === '/api/posterwall/status' && method === 'GET') {
      sendJson(res, 200, { job: posterwall.status() });
      return true;
    }
    if (url.pathname === '/api/posterwall/item' && method === 'GET') {
      const result = await posterwall.itemDetail(
        String(url.searchParams.get('libraryId') || ''),
        String(url.searchParams.get('id') || ''),
      );
      sendJson(res, 200, result);
      return true;
    }
    if (url.pathname === '/api/posterwall/thumb' && method === 'GET') {
      const image = await posterwall.thumbForItem(
        String(url.searchParams.get('libraryId') || ''),
        String(url.searchParams.get('id') || ''),
      );
      if (!image?.body) {
        res.writeHead(404);
        res.end();
        return true;
      }
      res.writeHead(200, {
        'Content-Type': image.contentType || 'image/webp',
        'Content-Length': image.body.length,
        'Cache-Control': 'private, max-age=604800',
      });
      res.end(image.body);
      return true;
    }
    if (url.pathname === '/api/posterwall/poster' && method === 'GET') {
      const image = await posterwall.posterForItem(
        String(url.searchParams.get('libraryId') || ''),
        String(url.searchParams.get('id') || ''),
      );
      if (!image?.body) {
        res.writeHead(404);
        res.end();
        return true;
      }
      res.writeHead(200, {
        'Content-Type': image.contentType || 'image/jpeg',
        'Content-Length': image.body.length,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(image.body);
      return true;
    }
    if (url.pathname === '/api/posterwall/image' && method === 'GET') {
      const requested = String(url.searchParams.get('path') || '');
      const image = await posterwall.resolveImage(requested);
      if (!image) throw notFound('图片不存在');
      const body = await fs.readFile(image.file);
      res.writeHead(200, {
        'Content-Type': image.contentType,
        'Content-Length': body.length,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(body);
      return true;
    }
    return false;
  }

  async function handle(req, res, url) {
    const { pathname } = url;
    const method = req.method || 'GET';

    if (pathname === '/api/health') {
      sendJson(res, 200, { ok: true, version: config.version });
      return;
    }
    if (pathname === '/api/session') {
      await handleSession(req, res, method);
      return;
    }
    if (pathname === '/api/login' && method === 'POST') {
      await handleLogin(req, res);
      return;
    }
    if (pathname === '/api/logout' && method === 'POST') {
      handleLogout(res);
      return;
    }
    if (pathname.startsWith('/api/play/')) {
      await handlePlay(req, res, url);
      return;
    }

    if (pathname === '/api/overview' && method === 'GET') {
      await handleOverview(req, res);
      return;
    }
    if (pathname === '/api/system' && method === 'GET') {
      await handleSystem(req, res);
      return;
    }
    if (pathname === '/api/update' && method === 'GET') {
      const update = await checkForUpdate({ currentVersion: config.version });
      sendJson(res, 200, update);
      return;
    }
    if (pathname === '/api/logs' && method === 'GET') {
      const types = String(url.searchParams.get('types') || '')
        .split(',')
        .map((item) => item.trim())
        .filter((item) => ['sync', 'organize', 'posterwall', 'system'].includes(item));
      sendJson(res, 200, {
        logs: logs.list({
          limit: url.searchParams.get('limit') || 200,
          type: url.searchParams.get('type') || '',
          level: url.searchParams.get('level') || '',
          types,
        }),
      });
      return;
    }
    if (pathname === '/api/logs/clear' && method === 'POST') {
      const body = await readJson(req).catch(() => ({}));
      const types = Array.isArray(body.types)
        ? body.types.filter((item) => ['sync', 'organize', 'posterwall', 'system'].includes(item))
        : ['sync', 'organize', 'posterwall', 'system'].includes(body.type) ? [body.type] : [];
      if (types.length > 0) {
        for (const type of types) await logs.clear(type);
      } else {
        await logs.clear();
      }
      sendJson(res, 200, { ok: true });
      return;
    }
    if (pathname.startsWith('/api/automations')) {
      if (await handleAutomations(req, res, url, method)) return;
    }
    if (pathname.startsWith('/api/organize/')) {
      if (await handleOrganize(req, res, url, method)) return;
    }
    if ((pathname === '/api/tmdb/test' || pathname === '/api/tmdb/search') && method === 'POST') {
      if (await handleOrganize(req, res, url, method)) return;
    }
    if (pathname === '/api/ai/test' && method === 'POST') {
      if (await handleOrganize(req, res, url, method)) return;
    }
    if (pathname === '/api/tmdb/image' && method === 'GET') {
      if (await handleOrganize(req, res, url, method)) return;
    }
    if (pathname === '/api/strm/orphans' || pathname === '/api/strm/orphans/cleanup') {
      if (await handleStrmOrphans(req, res, url, method)) return;
    }
    if (pathname === '/api/posterwall' || pathname.startsWith('/api/posterwall/')) {
      if (await handlePosterWall(req, res, url, method)) return;
    }
    if (pathname === '/api/libraries' && ['GET', 'POST'].includes(method)) {
      await handleLibraries(req, res, url, method);
      return;
    }
    if (pathname.startsWith('/api/libraries/')) {
      if (/^\/api\/libraries\/[a-f0-9]+\/cover$/.test(pathname)) {
        if (await handleLibraryCover(req, res, url, method)) return;
      }
      if (pathname.endsWith('/sync') || pathname === '/api/libraries/sync-all') {
        if (await handleLibraryAction(req, res, url, method)) return;
      } else if (await handleLibraries(req, res, url, method)) {
        return;
      }
    }
    if (pathname.startsWith('/api/tasks')) {
      if (await handleTasks(req, res, url, method)) return;
    }
    if (pathname === '/api/settings' && ['GET', 'PUT'].includes(method)) {
      if (await handleSettings(req, res, method)) return;
    }
    if (pathname === '/api/settings/rotate-token' && method === 'POST') {
      if (sync.activeCount() > 0) throw conflict('有同步任务正在运行，请等待任务结束后再重置令牌');
      const token = crypto.randomBytes(24).toString('base64url');
      store.mutate((state) => {
        state.settings.streamToken = token;
      });
      await store.saveNow();
      sendJson(res, 200, {
        streamToken: token,
        warning: '播放令牌已重置，请重新同步所有媒体库，否则旧 STRM 将无法播放',
      });
      return;
    }
    if (pathname === '/api/transfers' || pathname.startsWith('/api/transfers/')) {
      if (await handleTransfers(req, res, url, method)) return;
    }
    if (pathname.startsWith('/api/115/')) {
      if (await handlePan(req, res, url, method)) return;
    }
    if (pathname === '/api/accounts' || pathname.startsWith('/api/accounts/')) {
      if (await handleAccounts(req, res, url, method)) return;
    }
    if (pathname === '/api/webdav' || pathname === '/api/webdav/restart') {
      if (await handleWebdav(req, res, url, method)) return;
    }
    if (pathname === '/api/mounts' || pathname.startsWith('/api/mounts/')) {
      if (await handleMounts(req, res, url, method)) return;
    }
    if (pathname.startsWith('/api/emby/')) {
      if (await handleEmby(req, res, url, method)) return;
    }

    throw notFound('接口不存在');
  }

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [id, session] of qrSessions) {
      if (now - session.createdAt > QR_TTL_MS) qrSessions.delete(id);
    }
    for (const [id, session] of pan123QrSessions) {
      if (now - session.createdAt > PAN123_QR_TTL_MS) pan123QrSessions.delete(id);
    }
    for (const [id, session] of guangyaSmsSessions) {
      if (now - session.createdAt > GUANGYA_SMS_TTL_MS) guangyaSmsSessions.delete(id);
    }
    for (const [id, session] of guangyaPlaySmsSessions) {
      if (now - session.createdAt > GUANGYA_SMS_TTL_MS) guangyaPlaySmsSessions.delete(id);
    }
    for (const [phone, until] of guangyaSmsCooldown) {
      if (until <= now) guangyaSmsCooldown.delete(phone);
    }
    for (const [phone, until] of guangyaPlaySmsCooldown) {
      if (until <= now) guangyaPlaySmsCooldown.delete(phone);
    }
  }, 60_000);
  cleanup.unref?.();

  return {
    handle,
    close() {
      clearInterval(cleanup);
      transfers.close();
    },
  };
}

export function apiError(res, error, logger = console) {
  if (res.headersSent || res.writableEnded || res.destroyed) {
    res.destroy();
    return;
  }
  if (error instanceof AppError) {
    sendJson(res, error.status, { error: error.message, code: error.code });
    return;
  }
  if (
    error
    && Number.isInteger(error.status)
    && error.status >= 400
    && error.status < 600
    && error.message
  ) {
    sendJson(res, error.status, { error: error.message, code: error.code || 'request_failed' });
    return;
  }
  logger.error('请求处理失败:', error);
  sendJson(res, 500, { error: '服务器内部错误', code: 'internal_error' });
}

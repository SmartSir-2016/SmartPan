import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeSchedule } from './schedule.js';
import { normalizeMinVideoSize } from './strm.js';
import { normalizeJavSettings } from './jav.js';
import { normalizeAvPrefixes } from './av-prefixes.js';
import { normalizeSubtitleSettings } from './subtitles.js';
import { normalizeAutomation } from './automation.js';
import { accountConnected, accountHasCredentials, accountProvider } from './providers.js';

const DEFAULT_UA = '';
export const LIBRARY_LOG_LIMIT = 300;

function keywordList(value) {
  const source = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,，;；\n]+/)
      : [];
  const result = [];
  for (const item of source) {
    const text = String(item ?? '').trim().slice(0, 60);
    if (!text) continue;
    if (result.some((entry) => entry.toLowerCase() === text.toLowerCase())) continue;
    result.push(text);
    if (result.length >= 50) break;
  }
  return result;
}

function libraryLog(value) {
  const entries = Array.isArray(value) ? value : [];
  return entries
    .filter((entry) => entry && entry.message)
    .slice(-LIBRARY_LOG_LIMIT)
    .map((entry) => ({
      time: String(entry.time || ''),
      level: ['info', 'warn', 'error'].includes(entry.level) ? entry.level : 'info',
      message: String(entry.message).slice(0, 300),
      detail: String(entry.detail || '').slice(0, 800),
    }));
}

/**
 * 兼容旧版本配置：补齐媒体库新增字段，避免前端拿到 undefined。
 */
export function normalizeStoredLibrary(library) {  const item = { ...library };
  item.group = String(item.group || '').trim().slice(0, 40);
  item.scanMode = item.scanMode === 'rebuild' ? 'rebuild' : 'update';
  item.requestIntervalMs = Number.isFinite(Number(item.requestIntervalMs))
    ? Math.min(Math.max(Math.trunc(Number(item.requestIntervalMs)), 0), 10000)
    : 0;
  item.excludeDirKeywords = keywordList(item.excludeDirKeywords);
  item.excludeFileKeywords = keywordList(item.excludeFileKeywords);
  const minVideoSize = normalizeMinVideoSize(item.minVideoSize, item.minVideoSizeUnit);
  item.minVideoSize = minVideoSize.value;
  item.minVideoSizeUnit = minVideoSize.unit;
  item.schedule = normalizeSchedule(item.schedule);
  item.currentLog = libraryLog(item.currentLog);
  item.lastLogRunAt = item.lastLogRunAt || null;
  item.lastLogTaskId = item.lastLogTaskId || '';
  item.coverMime = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(item.coverMime)
    ? item.coverMime
    : '';
  item.coverVersion = item.coverVersion ? String(item.coverVersion) : '';
  const coverPosition = String(item.coverPosition || '').match(/^(\d{1,3})%\s+(\d{1,3})%$/);
  item.coverPosition = coverPosition
    ? `${Math.min(100, Number(coverPosition[1]))}% ${Math.min(100, Number(coverPosition[2]))}%`
    : '50% 50%';
  item.coverZoom = Math.min(300, Math.max(100, Math.round(Number(item.coverZoom) || 100)));
  return item;
}

export function normalizeAuth(raw = {}) {
  const source = asObject(raw);
  return {
    username: String(source.username || 'smartpan').trim().slice(0, 60) || 'smartpan',
    passwordHash: typeof source.passwordHash === 'string' ? source.passwordHash : '',
    passwordSalt: typeof source.passwordSalt === 'string' ? source.passwordSalt : '',
    isDefault: source.isDefault === true,
    updatedAt: source.updatedAt || null,
  };
}

export function normalizeAccount(raw = {}) {
  const cookie = String(raw.cookie || '').trim();
  const provider = accountProvider(raw);
  const clientId = String(raw.clientId || '').trim();
  const clientSecret = String(raw.clientSecret || '').trim();
  const accessToken = String(raw.accessToken || '').trim();
  const refreshToken = String(raw.refreshToken || '').trim();
  const phoneNumber = String(raw.phoneNumber || raw.phone || '').trim();
  const deviceId = String(raw.deviceId || '').trim();
  const clientDeviceId = String(raw.clientDeviceId || '').trim();
  const clientAccessToken = String(raw.clientAccessToken || '').trim();
  const clientRefreshToken = String(raw.clientRefreshToken || '').trim();
  const clientTokenExpiresAt = raw.clientTokenExpiresAt || null;
  const tokenExpiresAt = raw.tokenExpiresAt || null;
  const vip = raw.vip === true;
  const defaultName = provider === '123' ? '123 账号' : (provider === 'guangya' ? '光鸭账号' : '115 账号');
  const account = {
    id: /^[a-f0-9]{6,40}$/i.test(String(raw.id || '')) ? String(raw.id) : crypto.randomBytes(6).toString('hex'),
    provider,
    name: String(raw.name || raw.userName || defaultName).trim().slice(0, 60) || defaultName,
    loginMode: provider === '123' && raw.loginMode === 'web' ? 'web' : 'open',
    loginUuid: String(raw.loginUuid || '').trim(),
    deviceType: String(raw.deviceType || '').trim().slice(0, 80),
    osVersion: String(raw.osVersion || '').trim().slice(0, 80),
    offlineTasks: Array.isArray(raw.offlineTasks)
      ? raw.offlineTasks
        .filter((task) => task && (task.id || task.taskId))
        .slice(-100)
        .map((task) => ({
          id: String(task.id ?? task.taskId),
          name: String(task.name || task.url || '离线任务').slice(0, 300),
          url: String(task.url || '').slice(0, 3000),
          targetCid: String(task.targetCid || task.cid || '0').slice(0, 80),
          addedAt: task.addedAt || null,
        }))
      : [],
    cookie,
    clientId,
    clientSecret,
    accessToken,
    refreshToken,
    phoneNumber,
    deviceId,
    clientDeviceId,
    clientAccessToken,
    clientRefreshToken,
    clientTokenExpiresAt,
    tokenExpiresAt,
    userName: String(raw.userName || '').trim().slice(0, 100),
    userId: String(raw.userId || '').trim().slice(0, 60),
    vip,
    vipLabel: String(raw.vipLabel || (vip ? 'VIP' : '普通用户')).slice(0, 40),
    vipLevel: String(raw.vipLevel || '').slice(0, 40),
    vipExpireAt: raw.vipExpireAt || null,
    forever: raw.forever === true,
    spaceTotal: Number(raw.spaceTotal) || 0,
    spaceUsed: Number(raw.spaceUsed) || 0,
    connected: raw.connected === undefined
      ? accountHasCredentials({ ...raw, provider, cookie, clientId, clientSecret, accessToken, refreshToken })
      : Boolean(raw.connected),
    checkedAt: raw.checkedAt || null,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
  return account;
}

function mirrorActiveAccount(state) {
  const active = state.accounts.find((item) => item.id === state.settings.activeAccountId) || state.accounts[0] || null;
  state.settings.activeAccountId = active?.id || '';
  state.settings.cookie = active && accountProvider(active) === '115' ? (active.cookie || '') : '';
  state.account = active
    ? {
        connected: accountConnected(active),
        provider: accountProvider(active),
        userName: active.userName || active.name,
        userId: active.userId,
        vip: active.vip,
        vipLabel: active.vipLabel || (active.vip ? 'VIP' : '普通用户'),
        checkedAt: active.checkedAt || null,
      }
    : {
        connected: false,
        provider: '115',
        userName: '',
        userId: '',
        vip: false,
        vipLabel: '',
        checkedAt: null,
      };
}

function normalizeWebdav(raw = {}) {
  return {
    enabled: raw.enabled === true,
    port: 5211,
    username: String(raw.username || 'smartpan').trim().slice(0, 60) || 'smartpan',
    password: String(raw.password || ''),
  };
}

function normalizeMounts(raw = {}) {
  const source = asObject(raw);
  const cache = asObject(source.cache);
  const points = Array.isArray(source.points)
    ? source.points
        .filter((item) => item && item.id && item.name)
        .map((item) => ({
          ...item,
          autoStart: item.autoStart !== false,
        }))
    : [];
  return {
    enabled: source.enabled === true,
    root: '/app/mounts',
    cache: {
      enabled: cache.enabled !== false,
      maxSizeGb: Math.min(Math.max(Number(cache.maxSizeGb) || 10, 1), 1024),
      maxAgeDays: Math.min(Math.max(Number(cache.maxAgeDays) || 7, 1), 365),
      dir: '/data/fuse_read_cache',
    },
    points,
  };
}


export function createDefaultState() {
  return {
    version: 1,
    settings: {
      cookie: '',
      streamBaseUrl: '',
      streamToken: crypto.randomBytes(24).toString('base64url'),
      embyUrl: '',
      embyApiKey: '',
      autoRefreshEmby: true,
      downloadUserAgent: DEFAULT_UA,
      maxScanDepth: 12,
      requestIntervalMs: 300,
      organizeIntervalMs: 1500,
      organizeScanDepth: 3,
      organizeAiMaxCalls: 8,
      avPrefixes: [],
      tmdbApiKey: '',
      omdbApiKey: '',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.themoviedb.org',
      tmdbImageBase: 'https://image.tmdb.org',
      tmdbRequestIntervalMs: 250,
      tmdbProxyEnabled: false,
      tmdbProxyUrl: '',
      tmdbProxyUsername: '',
      tmdbProxyPassword: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: 'gpt-4o-mini',
      updatedAt: new Date().toISOString(),
    },
    account: {
      connected: false,
      provider: '115',
      userName: '',
      userId: '',
      vip: false,
      vipLabel: '',
      checkedAt: null,
    },
    accounts: [],
    auth: {
      username: 'smartpan',
      passwordHash: '',
      passwordSalt: '',
      isDefault: true,
      updatedAt: null,
    },
    webdav: {
      enabled: false,
      port: 5211,
      username: 'smartpan',
      password: '',
    },
    mounts: {
      enabled: false,
      root: '/app/mounts',
      cache: {
        enabled: true,
        maxSizeGb: 10,
        maxAgeDays: 7,
        dir: '/data/fuse_read_cache',
      },
      points: [],
    },
    libraries: [],
    tasks: [],
    embyProxies: [],
    organizeTargets: [],
    automations: [],
    posterWall: normalizePosterWall(),
  };
}

function normalizePosterWall(raw = {}) {
  const source = asObject(raw);
  const images = asObject(source.images);
  const imageKeys = ['poster', 'logo', 'background', 'detailBackground', 'episodes', 'actors'];
  const defaults = {
    poster: true,
    logo: true,
    background: true,
    detailBackground: false,
    episodes: true,
    actors: true,
  };
  return {
    nfo: source.nfo !== false,
    writeMode: source.writeMode === 'overwrite' ? 'overwrite' : 'fill',
    missingSkipAfter: Number.isFinite(Number(source.missingSkipAfter))
      ? Math.min(Math.max(Math.trunc(Number(source.missingSkipAfter)), 0), 100)
      : 3,
    remotePreview: source.remotePreview !== false,
    autoDownloadPoster: source.autoDownloadPoster !== false,
    subtitles: normalizeSubtitleSettings(source.subtitles),
    images: Object.fromEntries(imageKeys.map((key) => [key, images[key] === undefined ? defaults[key] : images[key] !== false])),
    jav: normalizeJavSettings(source.jav),
  };
}

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function mergeState(input) {
  const base = createDefaultState();
  const source = asObject(input);
  const settings = asObject(source.settings);
  const account = asObject(source.account);
  const accounts = Array.isArray(source.accounts)
    ? source.accounts.filter((item) => item && typeof item === 'object').map(normalizeAccount)
    : [];
  if (accounts.length === 0 && String(settings.cookie || '').trim()) {
    accounts.push(
      normalizeAccount({
        id: 'legacy0001',
        name: account.userName || '115 账号',
        cookie: settings.cookie,
        ...account,
        createdAt: settings.updatedAt || new Date().toISOString(),
      }),
    );
  }
  const activeAccountId = accounts.some((item) => item.id === settings.activeAccountId)
    ? String(settings.activeAccountId)
    : accounts[0]?.id || '';

  const libraries = Array.isArray(source.libraries)
    ? source.libraries.filter((item) => item && item.id).map((item) => {
        const library = normalizeStoredLibrary(item);
        if (!accounts.some((entry) => entry.id === library.accountId)) {
          library.accountId = activeAccountId;
        }
        return library;
      })
    : [];
  const organizeTargets = Array.isArray(source.organizeTargets)
    ? source.organizeTargets.filter((item) => item && item.id).map((item) => {
        const target = { ...item };
        if (!accounts.some((entry) => entry.id === target.accountId)) {
          target.accountId = activeAccountId;
        }
        return target;
      })
    : [];

  const posterWall = normalizePosterWall(source.posterWall);
  const automations = Array.isArray(source.automations)
    ? source.automations
        .filter((item) => item && item.id)
        .map((item) => normalizeAutomation(item))
    : [];
  const legacyAvPrefixes = posterWall.jav?.prefixes || [];
  const avPrefixes = normalizeAvPrefixes([
    ...(Array.isArray(settings.avPrefixes) ? settings.avPrefixes : []),
    ...legacyAvPrefixes,
  ]);
  if (legacyAvPrefixes.length > 0) posterWall.jav.prefixes = [];

  const state = {
    ...base,
    version: 1,
    settings: {
      ...base.settings,
      ...settings,
      avPrefixes,
      streamToken: String(settings.streamToken || base.settings.streamToken),
      downloadUserAgent:
        String(settings.downloadUserAgent || '').trim() === 'Mozilla/5.0 115Browser/27.0.5.7'
          ? ''
          : String(settings.downloadUserAgent || '').trim(),
      maxScanDepth: Number(settings.maxScanDepth) || 12,
      requestIntervalMs: Number.isFinite(Number(settings.requestIntervalMs))
        ? Math.min(Math.max(Number(settings.requestIntervalMs), 0), 10000)
        : 300,
      organizeIntervalMs: Number.isFinite(Number(settings.organizeIntervalMs))
        ? Math.min(Math.max(Number(settings.organizeIntervalMs), 300), 60000)
        : 1500,
      organizeScanDepth: Number.isFinite(Number(settings.organizeScanDepth))
        ? Math.min(Math.max(Number(settings.organizeScanDepth), 1), 5)
        : 3,
      organizeAiMaxCalls: Number.isFinite(Number(settings.organizeAiMaxCalls))
        ? Math.min(Math.max(Number(settings.organizeAiMaxCalls), 0), 100)
        : 8,
      tmdbApiKey: String(settings.tmdbApiKey || '').trim(),
      omdbApiKey: String(settings.omdbApiKey || '').trim(),
      tmdbLanguage: String(settings.tmdbLanguage || 'zh-CN').trim(),
      tmdbApiBase: String(settings.tmdbApiBase || 'https://api.themoviedb.org').trim(),
      tmdbImageBase: String(settings.tmdbImageBase || 'https://image.tmdb.org').trim(),
      tmdbRequestIntervalMs: Number.isFinite(Number(settings.tmdbRequestIntervalMs))
        ? Math.min(Math.max(Number(settings.tmdbRequestIntervalMs), 0), 10000)
        : 250,
      tmdbProxyEnabled: settings.tmdbProxyEnabled === true,
      tmdbProxyUrl: String(settings.tmdbProxyUrl || '').trim(),
      tmdbProxyUsername: String(settings.tmdbProxyUsername || '').trim(),
      tmdbProxyPassword: String(settings.tmdbProxyPassword || ''),
      aiBaseUrl: String(settings.aiBaseUrl || '').trim(),
      aiApiKey: String(settings.aiApiKey || '').trim(),
      aiModel: String(settings.aiModel || 'gpt-4o-mini').trim(),
      autoRefreshEmby: settings.autoRefreshEmby !== false,
      activeAccountId,
    },
    account: {
      ...base.account,
      ...account,
      connected: Boolean(account.connected),
    },
    accounts,
    auth: normalizeAuth(source.auth),
    webdav: normalizeWebdav(source.webdav),
    mounts: normalizeMounts(source.mounts),
    posterWall,
    libraries,
    tasks: Array.isArray(source.tasks) ? source.tasks.filter((item) => item && item.id).slice(-40) : [],
    embyProxies: Array.isArray(source.embyProxies)
      ? source.embyProxies.filter((item) => item && item.id)
      : [],
    organizeTargets,
    automations,
  };

  for (const task of state.tasks) {
    if (task.status === 'running' || task.status === 'queued') {
      task.status = 'failed';
      task.phase = '已中断';
      task.error = '服务重启，任务已中断';
      task.finishedAt = new Date().toISOString();
      task.canCancel = false;
    }
  }
  for (const target of state.organizeTargets) {
    if (target.lastStatus === 'running') {
      target.lastStatus = 'failed';
      target.lastError = '服务重启，整理已中断';
      target.lastSummary = '服务重启，整理已中断';
    }
  }
  mirrorActiveAccount(state);

  return state;
}

export class Store {
  constructor({ file, logger = console }) {
    this.file = file;
    this.logger = logger;
    this.state = createDefaultState();
    this.writeChain = Promise.resolve();
    this.saveTimer = null;
    this.dirty = false;
    this.initialized = false;
  }

  async init() {
    await fs.mkdir(path.dirname(this.file), { recursive: true, mode: 0o700 });
    try {
      const content = await fs.readFile(this.file, 'utf8');
      this.state = mergeState(JSON.parse(content));
      this.initialized = true;
    } catch (error) {
      if (error.code !== 'ENOENT') {
        const backup = `${this.file}.corrupt-${Date.now()}`;
        this.logger.warn?.(`读取配置失败，已备份到 ${backup}：${error.message}`);
        await fs.rename(this.file, backup).catch(() => {});
      }
      this.state = createDefaultState();
      this.initialized = true;
    }
    await this.saveNow();
    return this;
  }

  get settings() {
    return this.state.settings;
  }

  get libraries() {
    return this.state.libraries;
  }

  get tasks() {
    return this.state.tasks;
  }

  get automations() {
    return this.state.automations;
  }

  get account() {
    return this.state.account;
  }

  get accounts() {
    return this.state.accounts;
  }

  get activeAccount() {
    return (
      this.state.accounts.find((item) => item.id === this.state.settings.activeAccountId)
      || this.state.accounts[0]
      || null
    );
  }

  getAccount(id) {
    return this.state.accounts.find((item) => item.id === id) || null;
  }

  upsertAccount(input = {}) {
    const existing = input.id ? this.getAccount(input.id) : null;
    const normalized = normalizeAccount({ ...(existing || {}), ...input });
    this.mutate((state) => {
      const index = state.accounts.findIndex((item) => item.id === normalized.id);
      if (index >= 0) state.accounts[index] = normalized;
      else state.accounts.push(normalized);
      if (!state.accounts.some((item) => item.id === state.settings.activeAccountId)) {
        state.settings.activeAccountId = state.accounts[0]?.id || '';
      }
      for (const library of state.libraries) {
        if (!state.accounts.some((item) => item.id === library.accountId)) {
          library.accountId = state.settings.activeAccountId;
        }
      }
      for (const target of state.organizeTargets) {
        if (!state.accounts.some((item) => item.id === target.accountId)) {
          target.accountId = state.settings.activeAccountId;
        }
      }
      mirrorActiveAccount(state);
    });
    return this.getAccount(normalized.id);
  }

  removeAccount(id) {
    this.mutate((state) => {
      state.accounts = state.accounts.filter((item) => item.id !== id);
      if (state.settings.activeAccountId === id) {
        state.settings.activeAccountId = state.accounts[0]?.id || '';
      }
      for (const library of state.libraries) {
        if (library.accountId === id || !state.accounts.some((item) => item.id === library.accountId)) {
          library.accountId = state.settings.activeAccountId;
        }
      }
      for (const target of state.organizeTargets) {
        if (target.accountId === id || !state.accounts.some((item) => item.id === target.accountId)) {
          target.accountId = state.settings.activeAccountId;
        }
      }
      mirrorActiveAccount(state);
    });
  }

  setActiveAccount(id) {
    if (!this.getAccount(id)) return false;
    this.mutate((state) => {
      state.settings.activeAccountId = id;
      mirrorActiveAccount(state);
    });
    return true;
  }

  findLibrary(id) {
    return this.state.libraries.find((library) => library.id === id);
  }

  findTask(id) {
    return this.state.tasks.find((task) => task.id === id);
  }

  mutate(fn) {
    const result = fn(this.state);
    this.state.settings.updatedAt = new Date().toISOString();
    this.saveSoon();
    return result;
  }

  addTask(task) {
    this.mutate((state) => {
      state.tasks.push(task);
      const finished = state.tasks.filter((item) => !['queued', 'running'].includes(item.status));
      if (finished.length > 30) {
        const keep = new Set(finished.slice(-30).map((item) => item.id));
        state.tasks = state.tasks.filter(
          (item) => ['queued', 'running'].includes(item.status) || keep.has(item.id),
        );
      }
    });
  }

  saveSoon() {
    this.dirty = true;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flush().catch((error) => this.logger.error?.('保存配置失败:', error));
    }, 250);
    this.saveTimer.unref?.();
  }

  async flush() {
    if (!this.dirty) return this.writeChain;
    this.dirty = false;
    const snapshot = JSON.stringify(this.state, null, 2);
    this.writeChain = this.writeChain
      .catch(() => {})
      .then(async () => {
        const dir = path.dirname(this.file);
        const temp = path.join(dir, `.config-${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`);
        await fs.writeFile(temp, snapshot, { encoding: 'utf8', mode: 0o600 });
        await fs.rename(temp, this.file);
      });
    return this.writeChain;
  }

  async saveNow() {
    this.dirty = true;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    return this.flush();
  }

  async close() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.dirty = true;
    await this.flush();
  }
}

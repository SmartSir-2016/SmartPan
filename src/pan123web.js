import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, openAsBlob } from 'node:fs';
import { stat } from 'node:fs/promises';
import { AppError, isAbortError, upstreamError } from './errors.js';

const WEB_BASE = 'https://www.123pan.cn';
const WEB_FALLBACK_BASE = 'https://api.123278.com';
const WEB_YUN_BASE = 'https://yun.123pan.com';
const LOGIN_BASE = 'https://login.123pan.com';
const FALLBACK_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const PAGE_SIZE = 100;
const UPLOAD_PART_SIZE = 5 * 1024 * 1024;
const DEVICE_TYPES = ['M2007J3SY', '2201123C', '23013RK75C', 'M2102K1AC'];
const OS_VERSIONS = ['Android_13', 'Android_12', 'Android_11', 'Android_10'];

function text(value) {
  return value === undefined || value === null ? '' : String(value);
}

function number(value, fallback = 0) {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

function numericId(value) {
  const string = text(value).trim();
  if (/^\d+$/.test(string) && Number.isSafeInteger(Number(string))) return Number(string);
  return string;
}

function parseTime(value) {
  if (!value) return null;
  if (typeof value === 'number' || /^\d+$/.test(String(value))) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return null;
    return new Date(numeric > 1e12 ? numeric : numeric * 1000).toISOString();
  }
  const string = String(value).trim();
  const local = string.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/);
  const date = new Date(local ? `${local[1]}T${local[2]}+08:00` : string);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, Math.max(0, ms));
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function timeoutSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(Math.max(1000, Number(timeoutMs) || 30000));
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function randomLoginUuid() {
  return randomBytes(16).toString('hex');
}

function randomDevice() {
  return {
    deviceType: DEVICE_TYPES[Math.floor(Math.random() * DEVICE_TYPES.length)],
    osVersion: OS_VERSIONS[Math.floor(Math.random() * OS_VERSIONS.length)],
  };
}

function qrHeaders(loginUuid = '') {
  return {
    'content-type': 'application/json;charset=UTF-8',
    'app-version': '3',
    platform: 'web',
    'user-agent': FALLBACK_UA,
    ...(loginUuid ? { loginuuid: loginUuid } : {}),
  };
}

function webHeaders({ accessToken = '', loginUuid = '', deviceType = '', osVersion = '' } = {}) {
  const device = {
    deviceType: deviceType || DEVICE_TYPES[0],
    osVersion: osVersion || OS_VERSIONS[0],
  };
  return {
    accept: 'application/json, text/plain, */*',
    'content-type': 'application/json',
    platform: 'android',
    devicename: 'Xiaomi',
    'app-version': '61',
    'x-app-version': '2.4.0',
    'user-agent': `123pan/v2.4.0(${device.osVersion};Xiaomi)`,
    osversion: device.osVersion,
    devicetype: device.deviceType,
    ...(loginUuid ? { loginuuid: loginUuid } : {}),
    ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
  };
}

function webError(payload, status = 502) {
  const code = Number(payload?.code ?? payload?.Code ?? 0);
  const message = text(payload?.message || payload?.msg || payload?.Msg || '');
  if (code === 20101) {
    return new AppError(401, '123 云盘登录已被其他设备挤下线，请重新扫码或使用密码登录', 'pan123_web_unauthorized');
  }
  if (code === 2 || code === 401 || status === 401) {
    return new AppError(401, message || '123 云盘网页登录已过期，请重新扫码或使用密码登录', 'pan123_web_unauthorized');
  }
  if (code === 429 || status === 429) {
    return new AppError(429, message || '123 云盘请求过于频繁，请稍后重试', 'pan123_web_rate_limited');
  }
  if (code === 5066 || code === 404 || status === 404) {
    return new AppError(404, message || '123 云盘文件不存在', 'pan123_web_file_missing');
  }
  return upstreamError(message ? `123 云盘：${message}` : `123 云盘接口返回错误（${status}）`, {
    code,
    payload,
  });
}

async function readJsonResponse(response) {
  const raw = await response.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw upstreamError('123 云盘返回了无法解析的数据');
  }
}

async function anonymousRequest(url, { fetchImpl = globalThis.fetch, timeoutMs = 15000, signal } = {}) {
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: qrHeaders(),
      signal: timeoutSignal(signal, timeoutMs),
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw upstreamError(`无法连接 123 云盘登录接口：${error?.message || '网络错误'}`);
  }
  const payload = await readJsonResponse(response);
  return { response, payload };
}

function buildQrContent(url, uniID) {
  const value = text(url).trim();
  if (!value || !uniID) throw upstreamError('123 云盘没有返回二维码地址');
  return `${value}${value.includes('?') ? '&' : '?'}env=production&uniID=${encodeURIComponent(uniID)}&source=123pan&type=login`;
}

export async function createQrLoginSession({ fetchImpl = globalThis.fetch, signal } = {}) {
  const loginUuid = randomLoginUuid();
  const device = randomDevice();
  const { response, payload } = await anonymousRequest(
    `${LOGIN_BASE}/api/user/qr-code/generate`,
    { fetchImpl, signal },
  );
  const code = Number(payload?.code ?? -1);
  if (!response.ok || code !== 0) throw webError(payload, response.status);
  const data = payload?.data || {};
  const uniID = text(data.uniID);
  const url = text(data.url);
  return {
    loginUuid,
    deviceType: device.deviceType,
    osVersion: device.osVersion,
    uniID,
    url,
    qrContent: buildQrContent(url, uniID),
    expiresIn: 180,
  };
}

export async function pollQrLogin({ uniID, loginUuid = '', fetchImpl = globalThis.fetch, signal } = {}) {
  if (!uniID) throw new AppError(400, '缺少 123 云盘二维码会话');
  const target = new URL('/api/user/qr-code/result', LOGIN_BASE);
  target.searchParams.set('uniID', uniID);
  let response;
  try {
    response = await fetchImpl(target, {
      method: 'GET',
      headers: qrHeaders(),
      signal: timeoutSignal(signal, 15000),
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw upstreamError(`无法连接 123 云盘扫码接口：${error?.message || '网络错误'}`);
  }
  const payload = await readJsonResponse(response);
  const code = Number(payload?.code ?? -1);
  const data = payload?.data || {};
  if (code === 200) {
    const token = text(data.token);
    if (!token) {
      return { status: 'rejected', message: '请使用 123 云盘 App 扫码并确认登录' };
    }
    return {
      status: 'confirmed',
      token,
      scanPlatform: number(data.login_type),
    };
  }
  if (!response.ok || code !== 0) throw webError(payload, response.status);
  const loginStatus = number(data.loginStatus, -1);
  if (loginStatus === 3) {
    const token = text(data.token);
    if (!token) {
      return { status: 'rejected', message: '请使用 123 云盘 App 扫码并确认登录' };
    }
    return {
      status: 'confirmed',
      token,
      scanPlatform: number(data.scanPlatform ?? data.scan_type),
    };
  }
  if (loginStatus === 1) return { status: 'scanned' };
  if (loginStatus === 2) return { status: 'rejected', message: '已在手机端拒绝登录' };
  if (loginStatus === 4) return { status: 'expired', message: '二维码已过期' };
  return { status: 'waiting' };
}

export async function login123WithPassword({
  account,
  password,
  fetchImpl = globalThis.fetch,
  signal,
} = {}) {
  const passport = text(account).trim();
  const secret = text(password);
  if (!passport || !secret) {
    throw new AppError(400, '请填写 123 云盘手机号/账号和密码', 'pan123_password_missing');
  }
  const loginUuid = randomLoginUuid();
  const device = randomDevice();
  let response;
  try {
    response = await fetchImpl(new URL('/b/api/user/sign_in', WEB_BASE), {
      method: 'POST',
      headers: webHeaders({
        loginUuid,
        deviceType: device.deviceType,
        osVersion: device.osVersion,
      }),
      body: JSON.stringify({
        type: 1,
        passport,
        password: secret,
      }),
      signal: timeoutSignal(signal, 30000),
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw upstreamError(`无法连接 123 云盘登录接口：${error?.message || '网络错误'}`);
  }
  const payload = await readJsonResponse(response);
  const code = Number(payload?.code ?? -1);
  if (code === 2 || code === 401 || response.status === 401) {
    throw new AppError(401, payload?.message || '123 云盘登录会话已失效', 'pan123_password_unauthorized');
  }
  if (code === 429 || response.status === 429) {
    throw new AppError(429, payload?.message || '123 云盘登录请求过于频繁，请稍后重试', 'pan123_password_rate_limited');
  }
  if (!response.ok || code !== 200) {
    const message = text(payload?.message || payload?.msg || '');
    throw new AppError(400, message || '123 云盘手机号/账号或密码错误', 'pan123_password_login_failed');
  }
  const token = text(payload?.data?.token);
  if (!token) throw upstreamError('123 云盘登录成功，但没有返回登录凭证');
  return {
    token,
    loginUuid,
    deviceType: device.deviceType,
    osVersion: device.osVersion,
  };
}

function normalizeWebOfflineTask(task = {}) {
  const status = number(task.status ?? task.Status, 0);
  const statusKey = status === 2
    ? 'done'
    : status === 1
      ? 'failed'
      : 'active';
  const statusText = status === 2
    ? '已完成'
    : status === 1
      ? '下载失败'
      : status === 3
        ? '重试中'
        : '下载中';
  const percent = statusKey === 'done'
    ? 100
    : Math.max(0, Math.min(100, number(task.progress ?? task.Progress, 0)));
  return {
    id: text(task.task_id ?? task.taskId ?? task.TaskID),
    name: text(task.name ?? task.upload_name ?? task.uploadName ?? '离线任务'),
    statusKey,
    statusText,
    rawStatus: status,
    percent: Math.round(percent * 10) / 10,
    size: number(task.size ?? task.Size, 0),
    rate: number(task.speed ?? task.Speed, 0),
    savePath: '',
    saveCid: '',
    url: '',
    error: status === 1 ? '下载失败' : '',
    addedAt: null,
    updatedAt: null,
    source: '123',
  };
}

export function encodeWebPickCode(item) {
  const metadata = {
    i: text(item?.id ?? item?.FileId ?? item?.fileId),
    e: text(item?.sha1 ?? item?.etag ?? item?.Etag),
    k: text(item?.s3keyFlag ?? item?.s3keyflag ?? item?.S3KeyFlag),
    t: number(item?.type ?? item?.Type, item?.isDir ? 1 : 0),
    n: text(item?.name ?? item?.FileName ?? item?.fileName),
    s: number(item?.size ?? item?.Size, 0),
  };
  return `w${Buffer.from(JSON.stringify(metadata), 'utf8').toString('base64url')}`;
}

export function decodeWebPickCode(value) {
  const raw = text(value).trim();
  if (!raw.startsWith('w')) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw.slice(1), 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || !parsed.i) return null;
    return {
      id: text(parsed.i),
      etag: text(parsed.e),
      s3keyFlag: text(parsed.k),
      type: number(parsed.t, 0),
      name: text(parsed.n),
      size: number(parsed.s, 0),
    };
  } catch {
    return null;
  }
}

function b64url(value) {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function decodeB64url(value) {
  try {
    return Buffer.from(value, 'base64url').toString('utf8');
  } catch {
    return '';
  }
}

function queryParam(value, key) {
  const [query] = String(value || '').split('?');
  const params = new URLSearchParams(query || '');
  return params.get(key) || '';
}

function rewriteDownloadUrl(value) {
  try {
    const parsed = new URL(value);
    if (parsed.hostname.includes('web-pro')) {
      const params = new URLSearchParams(parsed.search);
      const encoded = params.get('params') || '';
      if (!encoded) return parsed.toString();
      const innerUrl = new URL(decodeB64url(encoded) || encoded);
      innerUrl.searchParams.set('auto_redirect', '0');
      params.set('params', b64url(innerUrl.toString()));
      parsed.search = params.toString();
      return parsed.toString();
    }
    parsed.searchParams.set('auto_redirect', '0');
    return `https://web-pro2.123952.com/download-v2/?params=${encodeURIComponent(b64url(parsed.toString()))}&is_s3=0`;
  } catch {
    return value;
  }
}

async function resolveRedirectUrl(value, fetchImpl, signal) {
  let response;
  try {
    response = await fetchImpl(value, {
      method: 'GET',
      redirect: 'manual',
      signal: timeoutSignal(signal, 15000),
    });
  } catch {
    return '';
  }
  if (response.status >= 300 && response.status < 400) {
    const location = response.headers?.get('location') || '';
    await response.body?.cancel?.().catch(() => {});
    return location;
  }
  let body = '';
  try {
    body = await response.text();
  } catch {
    return '';
  }
  const match = body.slice(0, 1000).match(/href=['"](https?:\/\/[^'"]+)['"]/i);
  if (match) return match[1];
  if (response.ok) {
    const decoded = queryParam(value, 'params');
    if (decoded) {
      const inner = decodeB64url(decoded);
      if (/^https:\/\//i.test(inner)) return inner;
    }
  }
  return '';
}

async function fileMd5(filePath) {
  const hash = createHash('md5');
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest('hex');
}

export class Pan123WebClient {
  constructor({
    accountId = '',
    accessToken = '',
    loginUuid = '',
    deviceType = '',
    osVersion = '',
    userAgent = '',
    requestIntervalMs = 0,
    writeIntervalMs = 0,
    fetchImpl = globalThis.fetch,
    onUnauthorized = null,
  } = {}) {
    this.provider = '123';
    this.loginMode = 'web';
    this.accountId = text(accountId);
    this.accessToken = text(accessToken).trim();
    this.loginUuid = text(loginUuid).trim() || randomLoginUuid();
    const device = randomDevice();
    this.deviceType = text(deviceType).trim() || device.deviceType;
    this.osVersion = text(osVersion).trim() || device.osVersion;
    this.userAgent = text(userAgent).trim() || FALLBACK_UA;
    this.requestIntervalMs = Math.max(0, Number(requestIntervalMs) || 0);
    this.writeIntervalMs = Math.max(0, Number(writeIntervalMs) || 0);
    this.fetchImpl = fetchImpl;
    this.onUnauthorized = typeof onUnauthorized === 'function' ? onUnauthorized : null;
    this.downloadCache = new Map();
    this.downloadPending = new Map();
    this.fileCache = new Map();
    this.lastRequestAt = 0;
    this.throttleTail = Promise.resolve();
  }

  hasCredentials() {
    return Boolean(this.accessToken);
  }

  tokenInfo() {
    return {
      accessToken: this.accessToken,
      loginUuid: this.loginUuid,
      loginMode: 'web',
      tokenExpiresAt: '',
    };
  }

  async #wait(signal) {
    if (!this.requestIntervalMs) return;
    let release;
    const previous = this.throttleTail;
    this.throttleTail = new Promise((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const wait = this.lastRequestAt + this.requestIntervalMs - Date.now();
      if (wait > 0) await sleep(wait, signal);
      this.lastRequestAt = Date.now();
    } finally {
      release();
    }
  }

  async #request(path, {
    method = 'GET',
    query = null,
    body = null,
    signal,
    timeout = 30000,
    base = WEB_BASE,
    auth = true,
    fallback = true,
  } = {}) {
    await this.#wait(signal);
    const makeUrl = (origin) => {
      const target = new URL(path, origin);
      if (query) {
        for (const [key, value] of Object.entries(query)) {
          if (value !== undefined && value !== null) target.searchParams.set(key, String(value));
        }
      }
      return target;
    };
    const headers = webHeaders(auth ? this : {});
    const makeInit = (origin) => {
      const init = {
        method,
        headers,
        signal: timeoutSignal(signal, timeout),
        redirect: 'follow',
      };
      if (body !== null) init.body = JSON.stringify(body);
      return init;
    };
    let response;
    let target = makeUrl(base);
    try {
      response = await this.fetchImpl(target, makeInit(base));
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (fallback && base === WEB_BASE && path.includes('/api/')) {
        target = makeUrl(WEB_FALLBACK_BASE);
        try {
          response = await this.fetchImpl(target, makeInit(WEB_FALLBACK_BASE));
        } catch (fallbackError) {
          if (isAbortError(fallbackError)) throw fallbackError;
          throw upstreamError(`无法连接 123 云盘：${fallbackError?.message || '网络错误'}`);
        }
      } else {
        throw upstreamError(`无法连接 123 云盘：${error?.message || '网络错误'}`);
      }
    }
    const payload = await readJsonResponse(response);
    const code = Number(payload?.code ?? payload?.Code ?? 0);
    if (!response.ok || (code !== 0 && code !== 200)) {
      const error = webError(payload, response.status);
      if (error.code === 'pan123_web_unauthorized') this.onUnauthorized?.();
      throw error;
    }
    return payload?.data ?? payload;
  }

  async getAccountDetail(signal) {
    const data = await this.#request('/b/api/user/info', { signal });
    const info = data || {};
    const vip = Boolean(info.Vip ?? info.vip);
    const vipLevel = text(info.VipLevel ?? info.vipLevel ?? '');
    const vipExpire = text(info.VipExpire ?? info.vipExpire ?? '');
    const permanent = number(info.SpacePermanent ?? info.spacePermanent, 0);
    const temporary = number(info.SpaceTemp ?? info.spaceTemp, 0);
    return {
      userName: text(info.Nickname || info.nickname || '123 云盘用户'),
      userId: text(info.UID ?? info.uid ?? info.userId ?? ''),
      vip,
      vipLabel: vip ? (vipLevel ? `VIP ${vipLevel}` : 'VIP') : '普通用户',
      vipLevel,
      vipExpireAt: vipExpire || null,
      forever: false,
      spaceTotal: permanent + temporary,
      spaceUsed: number(info.SpaceUsed ?? info.spaceUsed, 0),
      connected: true,
      checkedAt: new Date().toISOString(),
      ...this.tokenInfo(),
    };
  }

  async listPage(cid = '0', offset = 0, limit = PAGE_SIZE, { signal, order = '', asc = null } = {}) {
    const safeCid = /^\d+$/.test(String(cid)) ? String(cid) : '0';
    const safeLimit = Math.min(Math.max(Number(limit) || PAGE_SIZE, 1), PAGE_SIZE);
    const safeOffset = Math.max(Number(offset) || 0, 0);
    const pageStart = Math.floor(safeOffset / safeLimit) * safeLimit;
    const page = Math.floor(pageStart / safeLimit) + 1;
    const skip = safeOffset - pageStart;
    const orderMap = {
      name: 'file_name',
      file_name: 'file_name',
      size: 'size',
      file_size: 'size',
      updatedAt: 'update_at',
      updated_at: 'update_at',
      user_utime: 'update_at',
    };
    const orderBy = orderMap[String(order || '')] || 'file_id';
    const orderDirection = asc === false ? 'desc' : 'asc';
    const data = await this.#request('/api/file/list/new', {
      query: {
        driveId: 0,
        limit: safeLimit,
        next: 0,
        orderBy,
        orderDirection,
        parentFileId: safeCid,
        trashed: 'false',
        SearchData: '',
        Page: page,
        OnlyLookAbnormalFile: 0,
      },
      signal,
      timeout: 30000,
    });
    const rawItems = Array.isArray(data?.InfoList)
      ? data.InfoList
      : (Array.isArray(data?.infoList) ? data.infoList : []);
    const items = rawItems
      .filter((item) => Number(item?.Trashed ?? item?.trashed ?? 0) !== 1)
      .slice(skip, skip + safeLimit)
      .map((item) => {
        const id = text(item?.FileId ?? item?.fileId ?? '');
        const isDir = number(item?.Type ?? item?.type, 0) === 1 || item?.isDir === true;
        const normalized = {
          id,
          cid: text(item?.ParentFileId ?? item?.parentFileId ?? safeCid),
          parentId: text(item?.ParentFileId ?? item?.parentFileId ?? safeCid),
          name: text(item?.FileName ?? item?.fileName ?? '未命名'),
          isDir,
          size: number(item?.Size ?? item?.size, 0),
          pickCode: encodeWebPickCode(item),
          sha1: text(item?.Etag ?? item?.etag ?? ''),
          updatedAt: parseTime(item?.UpdateAt ?? item?.updateAt ?? item?.CreateAt ?? item?.createAt),
          raw: undefined,
        };
        this.fileCache.set(id, item);
        return normalized;
      });
    const total = number(data?.Total ?? data?.total, NaN);
    return {
      cid: safeCid,
      offset: safeOffset,
      limit: safeLimit,
      total: Number.isFinite(total)
        ? total
        : (rawItems.length < safeLimit ? safeOffset + items.length : safeOffset + rawItems.length + 1),
      items,
    };
  }

  async listAll(cid, { signal, onPage } = {}) {
    const all = [];
    let offset = 0;
    let total = Infinity;
    for (let page = 0; page < 1000; page += 1) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const result = await this.listPage(cid, offset, PAGE_SIZE, { signal });
      total = result.total;
      all.push(...result.items);
      onPage?.(result, all.length);
      if (result.items.length === 0) break;
      offset += result.items.length;
      if (Number.isFinite(total) && offset >= total) break;
    }
    return all;
  }

  async mkdir(pid, name, { signal } = {}) {
    await this.#wait(signal);
    const data = await this.#request('/a/api/file/upload_request', {
      method: 'POST',
      body: {
        driveId: 0,
        etag: '',
        fileName: String(name),
        parentFileId: numericId(pid),
        size: 0,
        type: 1,
        duplicate: 1,
        NotReuse: true,
        event: 'newCreateFolder',
        operateType: 1,
      },
      signal,
    });
    const id = data?.FileId ?? data?.fileId ?? data?.Info?.FileId;
    if (!id) throw upstreamError('123 云盘新建文件夹成功，但没有返回目录 ID');
    return String(id);
  }

  async rename(id, name, { signal } = {}) {
    await this.#wait(signal);
    await this.#request('/a/api/file/rename', {
      method: 'POST',
      body: { driveId: 0, fileId: numericId(id), fileName: String(name) },
      signal,
    });
    return true;
  }

  async move(ids, targetCid, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids])
      .map(numericId)
      .filter((id) => id !== '');
    for (let index = 0; index < list.length; index += 100) {
      await this.#request('/b/api/file/mod_pid', {
        method: 'POST',
        body: {
          fileIdList: list.slice(index, index + 100).map((id) => ({ FileId: id })),
          parentFileId: numericId(targetCid),
        },
        signal,
      });
    }
    return true;
  }

  async copy(ids, targetCid, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids]).map((id) => String(id)).filter(Boolean);
    if (list.length === 0) return true;
    const fileList = list.map((id) => {
      const raw = this.fileCache.get(id);
      if (!raw) return { FileId: numericId(id) };
      return {
        FileId: numericId(raw.FileId ?? raw.fileId ?? id),
        FileName: text(raw.FileName ?? raw.fileName),
        Type: number(raw.Type ?? raw.type, 0),
        Size: number(raw.Size ?? raw.size, 0),
        DriveId: 0,
      };
    });
    const task = await this.#request('/b/api/restful/goapi/v1/file/copy/async', {
      method: 'POST',
      body: { fileList, targetFileId: numericId(targetCid) },
      signal,
    });
    const taskId = task?.taskId
      ?? task?.taskID
      ?? (typeof task === 'string' || typeof task === 'number' ? task : '');
    if (!taskId) throw upstreamError('123 云盘没有返回复制任务 ID');
    await this.#waitCopyTask(taskId, signal);
    return true;
  }

  async #waitCopyTask(taskId, signal) {
    for (let attempt = 0; attempt < 240; attempt += 1) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const data = await this.#request('/b/api/restful/goapi/v1/file/copy/task', {
        query: { taskId },
        signal,
      });
      const status = number(data?.status ?? data?.Status, 1);
      if (status === 2) return;
      if (status === 3 || status === 4) throw upstreamError('123 云盘复制文件失败');
      await sleep(500, signal);
    }
    throw upstreamError('123 云盘复制文件超时，请稍后在目录中确认');
  }

  async delete(ids, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids])
      .map(numericId)
      .filter((id) => id !== '');
    for (let index = 0; index < list.length; index += 100) {
      await this.#wait(signal);
      await this.#request('/a/api/file/trash', {
        method: 'POST',
        body: {
          driveId: 0,
          fileTrashInfoList: list.slice(index, index + 100).map((FileId) => ({ FileId })),
          operation: true,
        },
        signal,
      });
    }
    return true;
  }

  async uploadFile(filePath, filename, targetCid, userId, { signal, size = 0, onProgress = null } = {}) {
    const name = text(filename).trim();
    if (!name) throw new AppError(400, '123 云盘上传缺少文件名', 'pan123_upload_invalid');
    const statInfo = await stat(filePath);
    const total = Math.max(0, Number(size) || statInfo.size || 0);
    if (total <= 0) throw new AppError(400, '123 云盘不支持上传空文件', 'pan123_upload_empty');
    const md5 = await fileMd5(filePath);
    const created = await this.#request('/b/api/file/upload_request', {
      method: 'POST',
      body: {
        driveId: 0,
        etag: md5,
        fileName: name,
        parentFileId: numericId(targetCid),
        size: total,
        type: 0,
        duplicate: 1,
      },
      signal,
      timeout: 60000,
    });
    if (created?.Reuse) {
      const reusedId = text(created.FileId ?? created.Info?.FileId);
      if (!reusedId) throw upstreamError('123 云盘秒传成功，但没有返回文件 ID');
      onProgress?.(total);
      return { fileId: reusedId, pickCode: encodeWebPickCode({
        id: reusedId,
        etag: md5,
        type: 0,
        name,
        size: total,
      }) };
    }
    const bucket = text(created?.Bucket ?? created?.bucket);
    const storageNode = text(created?.StorageNode ?? created?.storageNode);
    const key = text(created?.Key ?? created?.key);
    const uploadId = text(created?.UploadId ?? created?.uploadId);
    const fileId = text(created?.FileId ?? created?.fileId);
    if (!bucket || !key || !uploadId || !fileId) {
      throw upstreamError('123 云盘上传初始化失败：返回信息不完整');
    }
    const partSize = UPLOAD_PART_SIZE;
    const totalParts = Math.max(1, Math.ceil(total / partSize));
    const blob = await openAsBlob(filePath);
    try {
      for (let batchStart = 1; batchStart <= totalParts; batchStart += 32) {
        const batchEnd = Math.min(totalParts, batchStart + 31);
        const links = await this.#request('/b/api/file/s3_repare_upload_parts_batch', {
          method: 'POST',
          body: {
            bucket,
            key,
            partNumberStart: batchStart,
            partNumberEnd: batchEnd + 1,
            uploadId,
            StorageNode: storageNode,
          },
          signal,
          timeout: 60000,
        });
        const presigned = links?.presignedUrls || links?.PresignedUrls || {};
        for (let partNumber = batchStart; partNumber <= batchEnd; partNumber += 1) {
          if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
          const uploadUrl = text(presigned[String(partNumber)] || presigned[partNumber]);
          if (!uploadUrl) throw upstreamError(`123 云盘没有返回第 ${partNumber} 个上传分片地址`);
          const offset = (partNumber - 1) * partSize;
          const length = Math.min(partSize, total - offset);
          const data = Buffer.from(await blob.slice(offset, offset + length).arrayBuffer());
          let lastError = null;
          for (let attempt = 0; attempt < 3; attempt += 1) {
            try {
              const response = await this.fetchImpl(uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Length': String(data.length) },
                body: data,
                signal: timeoutSignal(signal, 120000),
              });
              if (!response.ok) {
                let detail = '';
                try {
                  detail = await response.text();
                } catch {
                  detail = '';
                }
                throw new Error(detail || `HTTP ${response.status}`);
              }
              lastError = null;
              break;
            } catch (error) {
              if (isAbortError(error)) throw error;
              lastError = error;
              if (attempt < 2) await sleep(1000 * (attempt + 1), signal);
            }
          }
          if (lastError) throw upstreamError(`123 云盘上传分片失败：${lastError.message || '网络错误'}`);
          onProgress?.(Math.min(total, offset + length));
        }
      }
      const partsData = await this.#request('/b/api/file/s3_list_upload_parts', {
        method: 'POST',
        body: { bucket, key, uploadId, storageNode },
        signal,
        timeout: 60000,
      });
      const confirmed = new Set(
        (partsData?.Parts || partsData?.parts || []).map((part) => number(part?.PartNumber ?? part?.partNumber, 0)),
      );
      const missing = [];
      for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
        if (!confirmed.has(partNumber)) missing.push(partNumber);
      }
      if (missing.length > 0) {
        throw upstreamError(`123 云盘上传分片不完整，缺少 ${missing.slice(0, 5).join('、')}`);
      }
      await this.#request('/b/api/file/s3_complete_multipart_upload', {
        method: 'POST',
        body: { bucket, key, uploadId, storageNode },
        signal,
        timeout: 60000,
      });
      if (total > 64 * 1024 * 1024) await sleep(3000, signal);
      const completed = await this.#request('/b/api/file/upload_complete/v2', {
        method: 'POST',
        body: {
          StorageNode: storageNode,
          bucket,
          fileId,
          fileSize: total,
          isMultipart: true,
          key,
          uploadId,
        },
        signal,
        timeout: 120000,
      });
      const info = completed?.file_info || completed?.fileInfo || completed?.info || {};
      const finalId = text(info.fileId ?? info.FileId ?? completed?.fileId ?? completed?.FileId ?? fileId);
      if (!finalId) throw upstreamError('123 云盘上传完成，但没有返回文件 ID');
      onProgress?.(total);
      return {
        fileId: finalId,
        pickCode: encodeWebPickCode({
          id: finalId,
          etag: text(info.Etag ?? info.etag ?? md5),
          s3keyFlag: text(info.S3KeyFlag ?? info.s3keyFlag ?? ''),
          type: 0,
          name: text(info.FileName ?? info.fileName ?? name),
          size: number(info.Size ?? info.size, total),
        }),
      };
    } finally {
      await blob.close?.().catch?.(() => {});
    }
  }

  async resolveDownload(pickCode, { signal, force = false } = {}) {
    const key = text(pickCode);
    if (!key) throw new AppError(400, '缺少 123 云盘文件信息');
    const cached = this.downloadCache.get(key);
    if (!force && cached && cached.expiresAt > Date.now()) return cached.value;
    if (!force && this.downloadPending.has(key)) return this.downloadPending.get(key);
    const promise = (async () => {
      const metadata = decodeWebPickCode(key);
      const raw = metadata || { id: key, name: '', etag: '', s3keyFlag: '', type: 0, size: 0 };
      let payload;
      try {
        payload = await this.#request('/a/api/file/download_info', {
          method: 'POST',
          body: {
            driveId: 0,
            etag: raw.etag,
            fileId: numericId(raw.id),
            s3keyFlag: raw.s3keyFlag,
            type: number(raw.type, 0),
            fileName: raw.name,
            size: number(raw.size, 0),
          },
          signal,
          timeout: 30000,
        });
      } catch (error) {
        payload = error?.details?.payload?.data || null;
        if (!payload) throw error;
      }
      let url = text(payload?.RedirectUrl ?? payload?.redirect_url ?? payload?.RedirectURL);
      if (!url) {
        const rawDownload = text(payload?.DownloadUrl ?? payload?.download_url ?? payload?.DownloadURL);
        if (rawDownload) {
          const rewritten = rewriteDownloadUrl(rawDownload);
          const resolved = await resolveRedirectUrl(rewritten, this.fetchImpl, signal);
          url = resolved || rawDownload;
        }
      }
      if (!url) throw upstreamError('123 云盘没有返回下载地址');
      return { url, userAgent: this.userAgent };
    })()
      .then((value) => {
        this.downloadCache.set(key, { value, expiresAt: Date.now() + 8 * 60 * 1000 });
        if (this.downloadCache.size > 200) {
          this.downloadCache.delete(this.downloadCache.keys().next().value);
        }
        return value;
      })
      .finally(() => this.downloadPending.delete(key));
    this.downloadPending.set(key, promise);
    return promise;
  }

  invalidateDownload(pickCode) {
    this.downloadCache.delete(String(pickCode));
  }

  streamHeaders({ userAgent = '' } = {}) {
    return {
      'User-Agent': text(userAgent).trim() || this.userAgent,
      Referer: 'https://www.123pan.com/',
      Accept: '*/*',
    };
  }

  async offlineAdd(urls, targetCid = '0', { signal } = {}) {
    const list = (Array.isArray(urls) ? urls : String(urls || '').split(/\r?\n/))
      .map((value) => String(value || '').trim())
      .filter(Boolean);
    if (list.length === 0) throw new AppError(400, '请填写离线下载链接');
    const resolved = await this.#request('/b/api/v2/offline_download/task/resolve', {
      method: 'POST',
      body: { urls: list.join('\n') },
      base: WEB_FALLBACK_BASE,
      signal,
      timeout: 60000,
    });
    const resources = [];
    let firstError = '';
    for (const item of (Array.isArray(resolved?.list) ? resolved.list : [])) {
      if (number(item?.result, 1) !== 0) {
        if (!firstError) firstError = text(item?.err_msg || item?.errMsg || item?.message || '');
        continue;
      }
      const resourceId = number(item?.id, 0);
      if (!resourceId) continue;
      const fileIds = (Array.isArray(item?.files) ? item.files : [])
        .map((file) => number(file?.id, 0))
        .filter(Boolean);
      resources.push({
        resource_id: resourceId,
        select_file_id: fileIds,
      });
    }
    if (resources.length === 0) {
      throw upstreamError(firstError || '123 云盘离线下载链接解析失败');
    }
    const submitted = await this.#request('/b/api/v2/offline_download/task/submit', {
      method: 'POST',
      body: {
        resource_list: resources,
        upload_dir: numericId(targetCid || '0'),
      },
      base: WEB_FALLBACK_BASE,
      signal,
      timeout: 60000,
    });
    const taskList = Array.isArray(submitted?.task_list) ? submitted.task_list : [];
    if (taskList.length > 0 && taskList.every((task) => number(task?.result, 1) !== 0)) {
      throw upstreamError('123 云盘离线下载任务提交失败');
    }
    return true;
  }

  async offlineTasks() {
    return [];
  }

  async offlineTaskList(page = 1, { signal } = {}) {
    let data;
    let lastError;
    for (const base of [WEB_BASE, WEB_FALLBACK_BASE, WEB_YUN_BASE]) {
      try {
        data = await this.#request('/b/api/offline_download/task/list', {
          method: 'POST',
          body: {
            current_page: Math.max(1, Number(page) || 1),
            page_size: 50,
            status_arr: [0, 1, 2, 3],
          },
          base,
          signal,
          timeout: 30000,
        });
        lastError = null;
        break;
      } catch (error) {
        if (isAbortError(error)) throw error;
        lastError = error;
      }
    }
    if (lastError) throw lastError;
    const tasks = Array.isArray(data?.list)
      ? data.list.map((task) => normalizeWebOfflineTask(task))
      : [];
    return { source: '123', tasks };
  }
}

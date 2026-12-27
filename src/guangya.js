import crypto from 'node:crypto';
import { createReadStream, openAsBlob } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { AppError, isAbortError, upstreamError } from './errors.js';

const ACCOUNT_BASE = 'https://account.guangyapan.com';
const API_BASE = 'https://api.guangyapan.com';
const DEFAULT_CLIENT_ID = 'aMe-8VSlkrbQXpUR';
const PLAY_CLIENT_ID = 'atcFkeidp8ndm9yC';
const PLAY_CLIENT_VERSION = 'guangyapan-drive/1.0.3';
const PLAY_SDK_VERSION = '9.1.2';
const PLAY_PLATFORM_VERSION = '13';
const FALLBACK_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36';
const PAGE_SIZE = 100;
const TOKEN_SKEW_MS = 60 * 1000;

const tokenCache = new Map();
const tokenPending = new Map();
const clientTokenCache = new Map();
const clientTokenPending = new Map();
let throttleTail = Promise.resolve();
let lastRequestAt = 0;

export const GUANGYA_DEFAULT_CLIENT_ID = DEFAULT_CLIENT_ID;
export const GUANGYA_PLAY_CLIENT_ID = PLAY_CLIENT_ID;

export function generateGuangyaDeviceId() {
  return crypto.randomBytes(16).toString('hex');
}

export function generateGuangyaPlayDeviceId() {
  return crypto.randomUUID();
}

export function guangyaTokenSubject(token) {
  try {
    const part = String(token || '').split('.')[1];
    if (!part) return '';
    const payload = JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    return text(payload?.sub);
  } catch {
    return '';
  }
}

export function normalizeGuangyaPhone(input) {
  let phone = String(input || '').trim().replace(/\s+/g, '');
  if (!phone) return '';
  if (phone.startsWith('+')) {
    if (phone.startsWith('+86') && phone.length > 3) return `+86 ${phone.slice(3)}`;
    return phone;
  }
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('86') && digits.length > 11) {
    return `+86 ${digits.slice(2)}`;
  }
  if (digits.length === 11 && digits.startsWith('1')) return `+86 ${digits}`;
  return phone;
}

export function clearGuangyaTokenCache(accountId = '') {
  if (!accountId) return;
  tokenCache.delete(`account:${accountId}`);
  clientTokenCache.delete(`account:${accountId}`);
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
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function waitForRequestSlot(intervalMs, signal) {
  if (!intervalMs || intervalMs <= 0) return;
  let release;
  const previous = throttleTail;
  throttleTail = new Promise((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const wait = lastRequestAt + intervalMs - Date.now();
    if (wait > 0) await sleep(wait, signal);
    lastRequestAt = Date.now();
  } finally {
    release();
  }
}

function text(value) {
  return value === undefined || value === null ? '' : String(value);
}

function number(value, fallback = 0) {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

function parseTime(value) {
  if (!value) return null;
  if (typeof value === 'number' || /^\d+$/.test(String(value))) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return null;
    return new Date(numeric > 1e12 ? numeric : numeric * 1000).toISOString();
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function parseTokenExpiry(value) {
  if (!value) return 0;
  if (typeof value === 'number') return value > 1e12 ? value : value * 1000;
  const parsed = parseTime(value);
  return parsed ? Date.parse(parsed) : 0;
}

function timeoutSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(Math.max(1000, Number(timeoutMs) || 30000));
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function messageOf(payload) {
  return text(
    payload?.error_description
    || payload?.errorDesc
    || payload?.message
    || payload?.msg
    || payload?.error
    || payload?.error_msg,
  ).trim();
}

function isSuccessMessage(message) {
  const value = String(message || '').trim().toLowerCase();
  return ['', 'ok', 'success', '成功', '操作成功'].includes(value);
}

function accountError(payload, response) {
  const status = Number(response?.status) || 502;
  const message = messageOf(payload) || `光鸭云盘账号接口返回错误（${status}）`;
  if (status === 401 || status === 403) {
    return new AppError(401, message || '光鸭云盘登录状态已失效', 'guangya_unauthorized');
  }
  return new AppError(status >= 500 ? 502 : 400, `光鸭云盘：${message}`, 'guangya_auth_error');
}

function apiError(payload, response) {
  const status = Number(response?.status) || 502;
  const code = Number(payload?.code ?? 0);
  const message = messageOf(payload) || `光鸭云盘接口返回错误（${status}）`;
  const error = (() => {
    if (status === 401 || status === 403 || code === 401 || code === 403) {
      return new AppError(401, message || '光鸭云盘登录状态已失效', 'guangya_unauthorized');
    }
    if (status === 429 || code === 429) {
      return new AppError(429, message || '光鸭云盘请求过于频繁，请稍后重试', 'guangya_rate_limited');
    }
    return upstreamError(`光鸭云盘：${message}`);
  })();
  error.code = code;
  return error;
}

function assertAccountPayload(payload, response) {
  if (!response.ok || payload?.error || payload?.error_code) {
    throw accountError(payload, response);
  }
  return payload;
}

function assertApiPayload(payload, response, { acceptCodes = [] } = {}) {
  const code = Number(payload?.code ?? 0);
  const message = messageOf(payload);
  const accepted = acceptCodes.includes(code) || (code === 0 && isSuccessMessage(message));
  if (!response.ok || !accepted) {
    throw apiError(payload, response);
  }
  return payload;
}

function rootParentId(cid) {
  const value = String(cid ?? '').trim();
  return value === '0' || !value ? '' : value;
}

function offlineNameFromUrl(value, resolved = null) {
  const btName = text(resolved?.btResInfo?.fileName).trim();
  if (btName) return btName;
  const raw = text(value).trim();
  try {
    const parsed = new URL(raw);
    const name = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '');
    return name || 'offline_download';
  } catch {
    return raw || 'offline_download';
  }
}

function offlineFileIndexes(resolved = null) {
  const subfiles = Array.isArray(resolved?.btResInfo?.subfiles)
    ? resolved.btResInfo.subfiles
    : [];
  if (subfiles.length === 0) return [];
  return subfiles.map((file, index) => {
    const value = Number(file?.fileIndex);
    return Number.isFinite(value) ? value : index;
  });
}

function offlineStatusInfo(status) {
  const value = Number(status);
  if (value === 2) return { statusKey: 'done', statusText: '已完成' };
  if (value === 3) return { statusKey: 'failed', statusText: '下载失败' };
  if (value === 4) return { statusKey: 'failed', statusText: '已取消' };
  if (value === 5) return { statusKey: 'done', statusText: '部分完成' };
  if (value === 1) return { statusKey: 'active', statusText: '下载中' };
  return { statusKey: 'active', statusText: '排队中' };
}

function resolveData(payload) {
  return payload?.data && typeof payload.data === 'object' ? payload.data : payload;
}

async function fileMd5(filePath) {
  const hash = crypto.createHash('md5');
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest('hex');
}

function normalizeOssEndpoint(endpoint, bucket) {
  let value = text(endpoint).trim();
  if (!value) throw upstreamError('光鸭云盘上传地址为空');
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  let url;
  try {
    url = new URL(value);
  } catch {
    throw upstreamError('光鸭云盘上传地址无效');
  }
  const name = text(bucket).trim();
  if (name && !url.host.toLowerCase().startsWith(`${name.toLowerCase()}.`)) {
    url.host = `${name}.${url.host}`;
  }
  return url.origin;
}

function ossObjectUrl(endpoint, bucket, objectPath) {
  const base = normalizeOssEndpoint(endpoint, bucket);
  const object = text(objectPath).replace(/^\/+/, '');
  const encoded = object.split('/').map((segment) => encodeURIComponent(segment)).join('/');
  return { base, object, url: `${base}/${encoded}` };
}

async function uploadOssObject({
  endpoint,
  bucket,
  objectPath,
  accessKeyId,
  secretAccessKey,
  sessionToken,
  filePath,
  size,
  md5,
  signal,
  fetchImpl,
  onProgress = null,
}) {
  const { base, object, url } = ossObjectUrl(endpoint, bucket, objectPath);
  const date = new Date().toUTCString();
  const contentType = 'application/octet-stream';
  const contentMd5 = Buffer.from(String(md5), 'hex').toString('base64');
  const ossHeaders = sessionToken ? { 'x-oss-security-token': String(sessionToken) } : {};
  const canonicalizedHeaders = Object.entries(ossHeaders)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}:${String(value).trim()}\n`)
    .join('');
  const stringToSign = `PUT\n${contentMd5}\n${contentType}\n${date}\n${canonicalizedHeaders}/${bucket}/${object}`;
  const signature = crypto.createHmac('sha1', secretAccessKey).update(stringToSign).digest('base64');
  let body;
  let duplex;
  if (typeof onProgress === 'function') {
    body = Readable.toWeb(Readable.from((async function* () {
      let sent = 0;
      for await (const chunk of createReadStream(filePath)) {
        sent += chunk.length;
        onProgress(sent);
        yield chunk;
      }
    })()));
    duplex = 'half';
  } else {
    body = await openAsBlob(filePath);
  }
  const response = await fetchImpl(url, {
    method: 'PUT',
    headers: {
      Date: date,
      'Content-Type': contentType,
      'Content-MD5': contentMd5,
      'Content-Length': String(size),
      Authorization: `OSS ${accessKeyId}:${signature}`,
      ...ossHeaders,
    },
    body,
    ...(duplex ? { duplex } : {}),
    signal: timeoutSignal(signal, 30 * 60 * 1000),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw upstreamError(`光鸭云盘对象存储上传失败（HTTP ${response.status}）${body ? `：${body.slice(0, 200)}` : ''}`);
  }
  return base;
}

export class PanGuangyaClient {
  constructor({
    accountId = '',
    clientId = DEFAULT_CLIENT_ID,
    phoneNumber = '',
    deviceId = '',
    accessToken = '',
    refreshToken = '',
    tokenExpiresAt = null,
    clientDeviceId = '',
    clientAccessToken = '',
    clientRefreshToken = '',
    clientTokenExpiresAt = null,
    userId = '',
    userAgent = '',
    requestIntervalMs = 0,
    writeIntervalMs = 0,
    fetchImpl = globalThis.fetch,
    onTokens = null,
  } = {}) {
    this.provider = 'guangya';
    this.accountId = text(accountId).trim();
    this.clientId = text(clientId).trim() || DEFAULT_CLIENT_ID;
    this.phoneNumber = normalizeGuangyaPhone(phoneNumber);
    this.deviceId = text(deviceId).trim() || generateGuangyaDeviceId();
    this.accessToken = text(accessToken).trim();
    this.refreshToken = text(refreshToken).trim();
    this.tokenExpiresAt = parseTokenExpiry(tokenExpiresAt);
    this.clientDeviceId = text(clientDeviceId).trim() || generateGuangyaPlayDeviceId();
    this.clientAccessToken = text(clientAccessToken).trim();
    this.clientRefreshToken = text(clientRefreshToken).trim();
    this.clientTokenExpiresAt = parseTokenExpiry(clientTokenExpiresAt);
    this.userId = text(userId).trim();
    this.userAgent = text(userAgent).trim() || FALLBACK_UA;
    this.requestIntervalMs = Math.max(0, Number(requestIntervalMs) || 0);
    this.writeIntervalMs = Math.max(0, Number(writeIntervalMs) || 0);
    this.fetchImpl = fetchImpl;
    this.onTokens = typeof onTokens === 'function' ? onTokens : null;
    this.downloadCache = new Map();
    this.downloadPending = new Map();
    this.preferClientDownload = false;
    const cached = tokenCache.get(this.#cacheKey());
    if (cached) {
      this.accessToken = cached.accessToken || this.accessToken;
      this.refreshToken = cached.refreshToken || this.refreshToken;
      this.tokenExpiresAt = cached.tokenExpiresAt || this.tokenExpiresAt;
    }
    const cachedPlay = clientTokenCache.get(this.#playCacheKey());
    if (cachedPlay) {
      this.clientAccessToken = cachedPlay.accessToken || this.clientAccessToken;
      this.clientRefreshToken = cachedPlay.refreshToken || this.clientRefreshToken;
      this.clientTokenExpiresAt = cachedPlay.expiresAt || this.clientTokenExpiresAt;
    }
  }

  #cacheKey() {
    return this.accountId
      ? `account:${this.accountId}`
      : `session:${this.clientId}\u0000${this.phoneNumber}\u0000${this.deviceId}`;
  }

  #playCacheKey() {
    return this.accountId
      ? `account:${this.accountId}`
      : `play-session:${PLAY_CLIENT_ID}\u0000${this.phoneNumber}\u0000${this.clientDeviceId}`;
  }

  #rememberTokens() {
    const value = {
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      tokenExpiresAt: this.tokenExpiresAt,
    };
    if (this.accessToken || this.refreshToken) tokenCache.set(this.#cacheKey(), value);
    try {
      this.onTokens?.(this.tokenInfo());
    } catch {
      // Token persistence is best-effort; the current request can still continue.
    }
  }

  tokenInfo() {
    return {
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      tokenExpiresAt: this.tokenExpiresAt ? new Date(this.tokenExpiresAt).toISOString() : '',
      userId: this.userId,
    };
  }

  #adoptTokens(payload) {
    const data = resolveData(payload);
    const accessToken = text(data?.access_token || data?.accessToken).trim();
    if (!accessToken) throw upstreamError('光鸭云盘登录成功，但没有返回 access_token');
    this.accessToken = accessToken;
    if (text(data?.refresh_token || data?.refreshToken).trim()) {
      this.refreshToken = text(data?.refresh_token || data?.refreshToken).trim();
    }
    const expiresIn = Number(data?.expires_in ?? data?.expiresIn);
    if (Number.isFinite(expiresIn) && expiresIn > 0) {
      this.tokenExpiresAt = Date.now() + expiresIn * 1000;
    } else {
      this.tokenExpiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
    }
    if (text(data?.sub || data?.userId || data?.user_id).trim()) {
      this.userId = text(data?.sub || data?.userId || data?.user_id).trim();
    }
    this.#rememberTokens();
    return this.tokenInfo();
  }

  clientTokenInfo() {
    return {
      clientAccessToken: this.clientAccessToken,
      clientRefreshToken: this.clientRefreshToken,
      clientTokenExpiresAt: this.clientTokenExpiresAt ? new Date(this.clientTokenExpiresAt).toISOString() : '',
      clientDeviceId: this.clientDeviceId,
    };
  }

  #rememberClientTokens() {
    const value = {
      accessToken: this.clientAccessToken,
      refreshToken: this.clientRefreshToken,
      expiresAt: this.clientTokenExpiresAt,
    };
    if (this.clientAccessToken || this.clientRefreshToken) {
      clientTokenCache.set(this.#playCacheKey(), value);
    }
    try {
      this.onTokens?.(this.clientTokenInfo());
    } catch {
      // Token persistence is best-effort; the current request can still continue.
    }
  }

  #adoptClientTokens(payload) {
    const data = resolveData(payload);
    const accessToken = text(data?.access_token || data?.accessToken).trim();
    if (!accessToken) throw upstreamError('光鸭云盘客户端登录成功，但没有返回 access_token');
    this.clientAccessToken = accessToken;
    if (text(data?.refresh_token || data?.refreshToken).trim()) {
      this.clientRefreshToken = text(data?.refresh_token || data?.refreshToken).trim();
    }
    const expiresIn = Number(data?.expires_in ?? data?.expiresIn);
    if (Number.isFinite(expiresIn) && expiresIn > 0) {
      this.clientTokenExpiresAt = Date.now() + expiresIn * 1000;
    } else {
      this.clientTokenExpiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
    }
    this.#rememberClientTokens();
    return this.clientTokenInfo();
  }

  #clearClientToken() {
    this.clientAccessToken = '';
    this.clientTokenExpiresAt = 0;
    clientTokenCache.delete(this.#playCacheKey());
  }

  #clientAccountHeaders(extra = {}) {
    return {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': this.userAgent,
      'x-client-id': PLAY_CLIENT_ID,
      'x-device-id': this.clientDeviceId,
      'x-platform-version': PLAY_PLATFORM_VERSION,
      'x-client-version': PLAY_CLIENT_VERSION,
      'x-sdk-version': PLAY_SDK_VERSION,
      'x-protocol-version': '301',
      ...extra,
    };
  }

  #clientApiHeaders() {
    return {
      Accept: 'application/json, text/plain, */*',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.clientAccessToken}`,
      dt: PLAY_PLATFORM_VERSION,
      Origin: 'https://www.guangyapan.com',
      Referer: 'https://www.guangyapan.com/',
      'User-Agent': this.userAgent,
    };
  }

  async #clientAccountRequest(path, {
    body,
    headers = {},
    signal,
    timeout = 30000,
  } = {}) {
    try {
      const requestHeaders = this.#clientAccountHeaders(headers);
      const init = {
        method: 'POST',
        headers: requestHeaders,
        redirect: 'follow',
        signal: timeoutSignal(signal, timeout),
      };
      if (body !== undefined) {
        init.body = JSON.stringify({ ...body, client_id: PLAY_CLIENT_ID });
      }
      const response = await this.fetchImpl(`${ACCOUNT_BASE}${path}`, init);
      const raw = await response.text();
      let payload = {};
      try {
        payload = raw ? JSON.parse(raw) : {};
      } catch {
        throw upstreamError('光鸭云盘客户端登录接口返回了无法解析的数据');
      }
      if (!response.ok || payload?.error || payload?.error_code) {
        throw accountError(payload, response);
      }
      return payload;
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (error?.name === 'TimeoutError') throw upstreamError('光鸭云盘客户端登录接口超时，请稍后重试');
      if (!error?.status) throw upstreamError(`无法连接光鸭云盘客户端登录服务：${error?.message || '网络错误'}`);
      throw error;
    }
  }

  async #clientApiRequest(path, {
    body,
    signal,
    timeout = 30000,
    retryAuth = true,
  } = {}) {
    let lastError;
    const attempts = retryAuth ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        await this.ensureClientAccessToken({ force: attempt > 0 });
        const response = await this.fetchImpl(`${API_BASE}${path}`, {
          method: 'POST',
          headers: this.#clientApiHeaders(),
          body: JSON.stringify(body ?? {}),
          redirect: 'follow',
          signal: timeoutSignal(signal, timeout),
        });
        const raw = await response.text();
        let payload = {};
        try {
          payload = raw ? JSON.parse(raw) : {};
        } catch {
          throw upstreamError('光鸭云盘客户端接口返回了无法解析的数据');
        }
        const code = Number(payload?.code ?? 0);
        if (attempt + 1 < attempts && (
          response.status === 401
          || response.status === 403
          || [110, 117, 118, 401, 403].includes(code)
        )) {
          this.#clearClientToken();
          lastError = apiError(payload, response);
          continue;
        }
        return assertApiPayload(payload, response);
      } catch (error) {
        if (isAbortError(error)) throw error;
        if (error?.name === 'TimeoutError') throw upstreamError('光鸭云盘客户端请求超时，请稍后重试');
        if (!error?.status) throw upstreamError(`无法连接光鸭云盘客户端：${error?.message || '网络错误'}`);
        if (attempt + 1 < attempts && (error?.status === 401 || [110, 117, 118].includes(Number(error?.code)))) {
          this.#clearClientToken();
          lastError = error;
          continue;
        }
        throw error;
      }
    }
    throw lastError || new AppError(401, '光鸭云盘客户端认证失败', 'guangya_unauthorized');
  }

  #accountHeaders({ auth = false, extra = {} } = {}) {
    const headers = {
      Accept: '*/*',
      Origin: 'https://www.guangyapan.com',
      Referer: 'https://www.guangyapan.com/',
      'User-Agent': this.userAgent,
      'X-Client-Id': this.clientId,
      'X-Client-Version': '0.0.1',
      'X-Device-Id': this.deviceId,
      'X-Device-Model': 'chrome%2F147.0.0.0',
      'X-Device-Name': 'PC-Chrome',
      'X-Device-Sign': `wdi10.${this.deviceId}`,
      'X-Net-Work-Type': 'NONE',
      'X-OS-Version': 'MacIntel',
      'X-Platform-Version': '1',
      'X-Protocol-Version': '301',
      'X-Provider-Name': 'NONE',
      'X-SDK-Version': '9.0.2',
      ...extra,
    };
    if (auth && this.accessToken) headers.Authorization = `Bearer ${this.accessToken}`;
    return headers;
  }

  #apiHeaders(extra = {}) {
    return {
      Accept: 'application/json, text/plain, */*',
      Authorization: `Bearer ${this.accessToken}`,
      Did: this.deviceId,
      Dt: '4',
      Origin: 'https://www.guangyapan.com',
      Referer: 'https://www.guangyapan.com/',
      'User-Agent': this.userAgent,
      ...extra,
    };
  }

  async #accountRequest(path, {
    method = 'POST',
    body,
    auth = false,
    headers = {},
    signal,
    timeout = 30000,
    retryAuth = false,
  } = {}) {
    let lastError;
    const attempts = retryAuth && auth ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        if (auth) await this.ensureAccessToken({ force: attempt > 0 });
        const requestHeaders = this.#accountHeaders({ auth, extra: headers });
        const init = {
          method,
          headers: requestHeaders,
          redirect: 'follow',
          signal: timeoutSignal(signal, timeout),
        };
        if (body !== undefined) {
          requestHeaders['Content-Type'] = 'application/json';
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchImpl(`${ACCOUNT_BASE}${path}`, init);
        const raw = await response.text();
        let payload = {};
        try {
          payload = raw ? JSON.parse(raw) : {};
        } catch {
          throw upstreamError('光鸭云盘账号接口返回了无法解析的数据');
        }
        if (!response.ok || payload?.error || payload?.error_code) {
          if (attempt + 1 < attempts && auth && (response.status === 401 || response.status === 403)) {
            this.#clearToken();
            lastError = accountError(payload, response);
            continue;
          }
          throw accountError(payload, response);
        }
        return payload;
      } catch (error) {
        if (isAbortError(error)) throw error;
        if (error?.name === 'TimeoutError') throw upstreamError('光鸭云盘账号接口超时，请稍后重试');
        if (!error?.status) throw upstreamError(`无法连接光鸭云盘账号服务：${error?.message || '网络错误'}`);
        if (attempt + 1 < attempts && auth && error?.status === 401) {
          this.#clearToken();
          lastError = error;
          continue;
        }
        throw error;
      }
    }
    throw lastError || new AppError(401, '光鸭云盘认证失败', 'guangya_unauthorized');
  }

  async #apiRequest(path, {
    method = 'POST',
    body,
    signal,
    timeout = 30000,
    retryAuth = true,
    acceptCodes = [],
  } = {}) {
    let lastError;
    const attempts = retryAuth ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        await this.ensureAccessToken({ force: attempt > 0 });
        const headers = this.#apiHeaders();
        const init = {
          method,
          headers,
          redirect: 'follow',
          signal: timeoutSignal(signal, timeout),
        };
        if (body !== undefined) {
          headers['Content-Type'] = 'application/json';
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchImpl(`${API_BASE}${path}`, init);
        const raw = await response.text();
        let payload = {};
        try {
          payload = raw ? JSON.parse(raw) : {};
        } catch {
          throw upstreamError('光鸭云盘接口返回了无法解析的数据');
        }
        const code = Number(payload?.code ?? 0);
        if (attempt + 1 < attempts && (response.status === 401 || response.status === 403 || code === 401 || code === 403)) {
          this.#clearToken();
          lastError = apiError(payload, response);
          continue;
        }
        return assertApiPayload(payload, response, { acceptCodes });
      } catch (error) {
        if (isAbortError(error)) throw error;
        if (error?.name === 'TimeoutError') throw upstreamError('光鸭云盘请求超时，请稍后重试');
        if (!error?.status) throw upstreamError(`无法连接光鸭云盘：${error?.message || '网络错误'}`);
        if (attempt + 1 < attempts && error?.status === 401) {
          this.#clearToken();
          lastError = error;
          continue;
        }
        throw error;
      }
    }
    throw lastError || new AppError(401, '光鸭云盘认证失败', 'guangya_unauthorized');
  }

  #clearToken() {
    this.accessToken = '';
    this.tokenExpiresAt = 0;
    tokenCache.delete(this.#cacheKey());
  }

  async ensureAccessToken({ force = false } = {}) {
    const now = Date.now();
    const cached = tokenCache.get(this.#cacheKey());
    if (!force && cached?.accessToken && cached.tokenExpiresAt > now + TOKEN_SKEW_MS) {
      this.accessToken = cached.accessToken;
      this.refreshToken = cached.refreshToken || this.refreshToken;
      this.tokenExpiresAt = cached.tokenExpiresAt;
      return this.accessToken;
    }
    if (!force && this.accessToken && (!this.tokenExpiresAt || this.tokenExpiresAt > now + TOKEN_SKEW_MS)) {
      return this.accessToken;
    }
    if (!this.refreshToken && !force) {
      if (this.accessToken) return this.accessToken;
      throw new AppError(401, '请先登录光鸭云盘', 'guangya_unauthorized');
    }
    if (!force && this.accessToken && !this.refreshToken) return this.accessToken;
    return this.refreshAccessToken();
  }

  async refreshAccessToken() {
    if (!this.refreshToken) {
      throw new AppError(401, '光鸭云盘 refresh_token 不存在，请重新登录', 'guangya_unauthorized');
    }
    const key = this.#cacheKey();
    if (tokenPending.has(key)) {
      const value = await tokenPending.get(key);
      this.accessToken = value.accessToken;
      this.refreshToken = value.refreshToken;
      this.tokenExpiresAt = value.expiresAt;
      if (value.userId) this.userId = value.userId;
      return value.accessToken;
    }
    const pending = (async () => {
      const payload = await this.#accountRequest('/v1/auth/token', {
        method: 'POST',
        headers: { 'X-Action': '401' },
        body: {
          client_id: this.clientId,
          grant_type: 'refresh_token',
          refresh_token: this.refreshToken,
        },
      });
      this.#adoptTokens(payload);
      return {
        accessToken: this.accessToken,
        refreshToken: this.refreshToken,
        expiresAt: this.tokenExpiresAt,
        userId: this.userId,
      };
    })().finally(() => tokenPending.delete(key));
    tokenPending.set(key, pending);
    const value = await pending;
    return value.accessToken;
  }

  async ensureClientAccessToken({ force = false } = {}) {
    const now = Date.now();
    const cached = clientTokenCache.get(this.#playCacheKey());
    if (!force && cached?.accessToken && cached.expiresAt > now + TOKEN_SKEW_MS) {
      this.clientAccessToken = cached.accessToken;
      this.clientRefreshToken = cached.refreshToken || this.clientRefreshToken;
      this.clientTokenExpiresAt = cached.expiresAt;
      return this.clientAccessToken;
    }
    if (!force && this.clientAccessToken && (!this.clientTokenExpiresAt || this.clientTokenExpiresAt > now + TOKEN_SKEW_MS)) {
      return this.clientAccessToken;
    }
    if (!this.clientRefreshToken) {
      if (this.clientAccessToken && !force) return this.clientAccessToken;
      throw new AppError(400, '尚未启用光鸭云盘大文件播放通道，请在账号卡片点击「启用大文件播放」', 'guangya_play_not_enabled');
    }
    return this.refreshClientAccessToken();
  }

  async refreshClientAccessToken() {
    if (!this.clientRefreshToken) {
      throw new AppError(400, '尚未启用光鸭云盘大文件播放通道，请在账号卡片点击「启用大文件播放」', 'guangya_play_not_enabled');
    }
    const key = this.#playCacheKey();
    if (clientTokenPending.has(key)) {
      const value = await clientTokenPending.get(key);
      this.clientAccessToken = value.accessToken;
      this.clientRefreshToken = value.refreshToken;
      this.clientTokenExpiresAt = value.expiresAt;
      return value.accessToken;
    }
    const pending = (async () => {
      const payload = await this.#clientAccountRequest('/v1/auth/token', {
        body: {
          grant_type: 'refresh_token',
          refresh_token: this.clientRefreshToken,
        },
      });
      this.#adoptClientTokens(payload);
      return {
        accessToken: this.clientAccessToken,
        refreshToken: this.clientRefreshToken,
        expiresAt: this.clientTokenExpiresAt,
      };
    })().finally(() => clientTokenPending.delete(key));
    clientTokenPending.set(key, pending);
    const value = await pending;
    return value.accessToken;
  }

  async sendSmsCode(phoneNumber) {
    const phone = normalizeGuangyaPhone(phoneNumber || this.phoneNumber);
    if (!phone) throw new AppError(400, '请填写光鸭云盘手机号', 'guangya_phone_missing');
    const init = await this.#accountRequest('/v1/shield/captcha/init', {
      method: 'POST',
      body: {
        client_id: this.clientId,
        action: 'POST:/v1/auth/verification',
        device_id: this.deviceId,
        meta: {
          username: phone,
          phone_number: phone,
          VERIFICATION_PHONE: phone,
        },
      },
    });
    const captchaToken = text(resolveData(init)?.captcha_token).trim();
    if (!captchaToken) throw upstreamError('光鸭云盘验证码初始化失败');
    const sent = await this.#accountRequest('/v1/auth/verification', {
      method: 'POST',
      headers: { 'X-Captcha-Token': captchaToken },
      body: {
        phone_number: phone,
        target: 'ANY',
        client_id: this.clientId,
      },
    });
    const verificationId = text(resolveData(sent)?.verification_id).trim();
    if (!verificationId) throw upstreamError('光鸭云盘没有返回验证码会话 ID');
    return { verificationId, captchaToken, phoneNumber: phone, deviceId: this.deviceId, clientId: this.clientId };
  }

  async completeSmsLogin({
    verificationId,
    code,
    phoneNumber = '',
    captchaToken = '',
    verificationToken = '',
  }) {
    if (!verificationId) throw new AppError(400, '验证码会话不存在，请重新发送验证码');
    if (!code) throw new AppError(400, '请填写短信验证码');
    let token = verificationToken;
    if (!token) {
      const verified = await this.#accountRequest('/v1/auth/verification/verify', {
        method: 'POST',
        body: {
          verification_id: verificationId,
          verification_code: String(code),
          client_id: this.clientId,
        },
      });
      token = text(resolveData(verified)?.verification_token).trim();
    }
    if (!token) throw upstreamError('光鸭云盘验证码校验失败：没有返回 verification_token');
    const signin = await this.#accountRequest('/v1/auth/signin', {
      method: 'POST',
      headers: captchaToken ? { 'X-Captcha-Token': captchaToken } : {},
      body: {
        verification_code: String(code),
        verification_token: token,
        username: normalizeGuangyaPhone(phoneNumber || this.phoneNumber),
        client_id: this.clientId,
      },
    });
    return this.#adoptTokens(signin);
  }

  async sendClientSmsCode(phoneNumber) {
    const phone = normalizeGuangyaPhone(phoneNumber || this.phoneNumber);
    if (!phone) throw new AppError(400, '请填写光鸭云盘手机号', 'guangya_phone_missing');
    const init = await this.#clientAccountRequest('/v1/shield/captcha/init', {
      body: {
        action: 'POST:/v1/auth/verification',
        device_id: this.clientDeviceId,
        meta: { phone_number: phone },
      },
    });
    const initData = resolveData(init) || {};
    const captchaToken = text(initData.captcha_token).trim();
    if (initData.url || !captchaToken) {
      throw upstreamError('光鸭云盘要求官方人机验证，请先在官方客户端完成验证后重试');
    }
    const sent = await this.#clientAccountRequest('/v1/auth/verification', {
      headers: { 'x-captcha-token': captchaToken },
      body: {
        phone_number: phone,
        target: 'ANY',
        usage: 'SIGN_IN',
        selected_channel: 'VERIFICATION_PHONE',
      },
    });
    const sentData = resolveData(sent) || {};
    if (sentData.is_user === false) {
      throw upstreamError('该手机号尚未注册光鸭云盘，请先在官方客户端注册');
    }
    const verificationId = text(sentData.verification_id).trim();
    if (!verificationId) throw upstreamError('光鸭云盘客户端登录没有返回验证码会话 ID');
    return { verificationId, captchaToken, phoneNumber: phone, deviceId: this.clientDeviceId };
  }

  async completeClientSmsLogin({
    verificationId,
    code,
    phoneNumber = '',
  }) {
    if (!verificationId) throw new AppError(400, '验证码会话不存在，请重新发送验证码');
    if (!code) throw new AppError(400, '请填写短信验证码');
    const verified = await this.#clientAccountRequest('/v1/auth/verification/verify', {
      body: {
        verification_id: verificationId,
        verification_code: String(code),
      },
    });
    const verificationToken = text(resolveData(verified)?.verification_token).trim();
    if (!verificationToken) throw upstreamError('光鸭云盘客户端验证码校验失败：没有返回 verification_token');
    const signin = await this.#clientAccountRequest('/v1/auth/signin', {
      body: {
        verification_code: String(code),
        verification_token: verificationToken,
        username: normalizeGuangyaPhone(phoneNumber || this.phoneNumber),
      },
    });
    return this.#adoptClientTokens(signin);
  }

  async getUserInfo() {
    const payload = await this.#accountRequest('/v1/user/me', {
      method: 'GET',
      auth: true,
      retryAuth: true,
    });
    return resolveData(payload) || {};
  }

  async getAccountDetail(signal) {
    await this.ensureAccessToken();
    const me = await this.getUserInfo();
    let assets = {};
    try {
      const payload = await this.#apiRequest('/nd.bizassets.s/v1/get_assets', {
        method: 'POST',
        body: {},
        signal,
      });
      assets = resolveData(payload) || {};
    } catch {
      assets = {};
    }
    const userId = text(
      me.sub
      || me.uid
      || me.userId
      || me.user_id
      || this.userId,
    ).trim();
    const userName = text(
      me.nickname
      || me.name
      || me.username
      || me.userName
      || this.phoneNumber
      || userId
      || '光鸭用户',
    ).trim();
    const permanent = number(assets.totalSpaceSize ?? assets.spaceTotal, 0);
    const used = number(assets.usedSpaceSize ?? assets.spaceUsed, 0);
    return {
      ...this.tokenInfo(),
      userName,
      userId,
      vip: me.vip === true || me.vip === 1,
      vipLabel: text(me.vipLabel || (me.vip === true ? 'VIP' : '普通用户')),
      vipLevel: text(me.vipLevel || ''),
      vipExpireAt: me.vipExpireAt || me.vip_expire_at || null,
      forever: me.forever === true,
      spaceTotal: permanent,
      spaceUsed: used,
      connected: true,
      checkedAt: new Date().toISOString(),
    };
  }

  async listPage(cid = '0', offset = 0, limit = PAGE_SIZE, { signal, order = '', asc = null } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || PAGE_SIZE, 1), PAGE_SIZE);
    const safeOffset = Math.max(Number(offset) || 0, 0);
    const pageStart = Math.floor(safeOffset / safeLimit) * safeLimit;
    const page = Math.floor(pageStart / safeLimit);
    const skip = safeOffset - pageStart;
    const orderMap = {
      name: 0,
      file_name: 0,
      size: 1,
      file_size: 1,
      updatedAt: 3,
      user_utime: 3,
      updated_at: 3,
    };
    const orderBy = orderMap[order] ?? 3;
    const sortType = asc === false ? 0 : 1;
    await waitForRequestSlot(this.requestIntervalMs, signal);
    const payload = await this.#apiRequest('/userres/v1/file/get_file_list', {
      method: 'POST',
      body: {
        parentId: rootParentId(cid),
        page,
        pageSize: safeLimit,
        orderBy,
        sortType,
      },
      signal,
    });
    const data = resolveData(payload) || {};
    const rawItems = Array.isArray(data.list) ? data.list : [];
    const items = rawItems.slice(skip, skip + safeLimit).map((item) => {
      const id = text(item?.fileId ?? item?.fileID ?? item?.id);
      const isDir = number(item?.resType, 0) === 2 || item?.isDir === true;
      return {
        id,
        cid: text(item?.parentId || (rootParentId(cid) ? cid : '0')),
        parentId: text(item?.parentId || (rootParentId(cid) ? cid : '0')),
        name: text(item?.fileName ?? item?.name ?? '未命名'),
        isDir,
        size: number(item?.fileSize ?? item?.size, 0),
        pickCode: id,
        sha1: text(item?.sha1 ?? item?.hash ?? ''),
        updatedAt: parseTime(item?.utime ?? item?.updatedAt ?? item?.ctime),
        raw: undefined,
      };
    });
    const total = number(data.total, safeOffset + items.length);
    return {
      cid: text(cid || '0'),
      offset: safeOffset,
      limit: safeLimit,
      total,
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
      if (offset >= total) break;
    }
    return all;
  }

  async mkdir(pid, name, { signal } = {}) {
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const payload = await this.#apiRequest('/nd.bizuserres.s/v1/file/create_dir', {
      method: 'POST',
      body: { parentId: rootParentId(pid), dirName: String(name) },
      signal,
    });
    const id = resolveData(payload)?.fileId;
    if (!id) throw upstreamError('光鸭云盘新建文件夹成功，但没有返回目录 ID');
    return String(id);
  }

  async rename(id, name, { signal } = {}) {
    await waitForRequestSlot(this.writeIntervalMs, signal);
    await this.#apiRequest('/nd.bizuserres.s/v1/file/rename', {
      method: 'POST',
      body: { fileId: String(id), newName: String(name) },
      signal,
    });
    return true;
  }

  async move(ids, targetCid, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids]).map(String).filter(Boolean);
    if (list.length === 0) return true;
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const payload = await this.#apiRequest('/nd.bizuserres.s/v1/file/move_file', {
      method: 'POST',
      body: { fileIds: list, parentId: rootParentId(targetCid) },
      signal,
    });
    await this.waitTaskDone(resolveData(payload)?.taskId, { signal });
    return true;
  }

  async copy(ids, targetCid, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids]).map(String).filter(Boolean);
    if (list.length === 0) return true;
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const payload = await this.#apiRequest('/nd.bizuserres.s/v1/file/copy_file', {
      method: 'POST',
      body: { fileIds: list, parentId: rootParentId(targetCid) },
      signal,
    });
    await this.waitTaskDone(resolveData(payload)?.taskId, { signal });
    return true;
  }

  async delete(ids, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids]).map(String).filter(Boolean);
    if (list.length === 0) return true;
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const payload = await this.#apiRequest('/nd.bizuserres.s/v1/file/delete_file', {
      method: 'POST',
      body: { fileIds: list },
      signal,
    });
    await this.waitTaskDone(resolveData(payload)?.taskId, { signal });
    return true;
  }

  async waitTaskDone(taskId, { signal } = {}) {
    if (!taskId) return true;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const payload = await this.#apiRequest('/nd.bizuserres.s/v1/get_task_status', {
        method: 'POST',
        body: { taskId: String(taskId) },
        signal,
      });
      const status = Number(resolveData(payload)?.status);
      if (status === 2) return true;
      if (status === -1 || status === 3) {
        throw upstreamError(`光鸭云盘任务失败（taskId=${taskId}）`);
      }
      await sleep(300, signal);
    }
    throw upstreamError(`光鸭云盘任务超时（taskId=${taskId}）`);
  }

  async uploadFile(filePath, filename, targetCid, userId, { signal, size = 0, onProgress = null } = {}) {
    const name = text(filename).trim();
    if (!name) throw new AppError(400, '光鸭云盘上传缺少文件名', 'guangya_upload_invalid');
    const statInfo = await stat(filePath);
    const total = Math.max(0, Number(size) || Number(statInfo.size) || 0);
    const md5 = await fileMd5(filePath);
    const payload = await this.#apiRequest('/nd.bizuserres.s/v1/get_res_center_token', {
      method: 'POST',
      body: {
        capacity: 2,
        parentId: rootParentId(targetCid),
        name,
        res: { fileSize: total, md5 },
      },
      signal,
      timeout: 60000,
      acceptCodes: [156],
    });
    const data = resolveData(payload) || {};
    const code = Number(payload?.code ?? 0);
    const message = messageOf(payload);
    const taskId = text(data.taskId ?? data.taskID);
    const directFileId = text(data.fileId ?? data.fileID ?? data.file_id);
    if (!taskId) {
      if (directFileId) {
        onProgress?.(total);
        return { fileId: directFileId, pickCode: directFileId };
      }
      throw upstreamError('光鸭云盘上传初始化失败：没有返回 taskId');
    }
    const alreadyDone = code === 156 || /上传已完成|秒传成功|upload completed|already uploaded/i.test(message);
    if (!alreadyDone) {
      const credentials = data.creds && typeof data.creds === 'object' ? data.creds : {};
      const accessKeyId = text(
        data.accessKeyID
        ?? data.accessKeyId
        ?? credentials.accessKeyID
        ?? credentials.accessKeyId,
      );
      const secretAccessKey = text(
        data.secretAccessKey
        ?? credentials.secretAccessKey,
      );
      const sessionToken = text(
        data.sessionToken
        ?? credentials.sessionToken,
      );
      const endpoint = text(data.endPoint ?? data.endpoint ?? data.fullEndPoint ?? data.fullEndpoint);
      const bucket = text(data.bucketName ?? data.bucket);
      const objectPath = text(data.objectPath ?? data.object);
      if (!accessKeyId || !secretAccessKey || !endpoint || !bucket || !objectPath) {
        throw upstreamError('光鸭云盘上传初始化失败：上传凭据不完整');
      }
      await uploadOssObject({
        endpoint,
        bucket,
        objectPath,
        accessKeyId,
        secretAccessKey,
        sessionToken,
        filePath,
        size: total,
        md5,
        signal,
        fetchImpl: this.fetchImpl,
        onProgress,
      });
    }
    const fileId = await this.#waitUploadFile(taskId, { signal });
    if (!fileId) throw upstreamError('光鸭云盘上传完成，但没有返回文件 ID');
    onProgress?.(total);
    return { fileId, pickCode: fileId };
  }

  async #waitUploadFile(taskId, { signal } = {}) {
    for (let attempt = 0; attempt < 300; attempt += 1) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const payload = await this.#apiRequest('/nd.bizuserres.s/v1/file/get_info_by_task_id', {
        method: 'POST',
        body: { taskId: String(taskId) },
        signal,
        timeout: 30000,
        acceptCodes: [0, 145, 146, 147, 155, 163],
      });
      const data = resolveData(payload) || {};
      const fileId = text(data.fileId ?? data.fileID ?? data.file_id);
      if (fileId) return fileId;
      await sleep(1000, signal);
    }
    throw upstreamError(`光鸭云盘上传任务超时（taskId=${taskId}）`);
  }

  async resolveDownload(fileId, { signal, force = false } = {}) {
    if (!fileId) throw new AppError(400, '缺少光鸭云盘文件 ID');
    const key = String(fileId);
    const cached = this.downloadCache.get(key);
    if (!force && cached && cached.expiresAt > Date.now()) return cached.value;
    if (!force && this.downloadPending.has(key)) return this.downloadPending.get(key);
    const promise = (async () => {
      const hasPlayAuth = Boolean(this.clientAccessToken || this.clientRefreshToken);
      const fetchClient = async () => {
        if (!hasPlayAuth) {
          throw new AppError(
            400,
            '当前账号非会员，光鸭网页接口限制单文件 10MB。请在账号卡片点击「启用大文件播放」后再播放，或开通光鸭会员。',
            'guangya_web_size_limit',
          );
        }
        const payload = await this.#clientApiRequest('/userres/v1/get_res_download_url', {
          body: { fileId: key },
          signal,
        });
        return this.#extractDownloadUrl(payload);
      };
      if (this.preferClientDownload && hasPlayAuth) {
        return fetchClient();
      }
      try {
        const payload = await this.#apiRequest('/nd.bizuserres.s/v1/get_res_download_url', {
          method: 'POST',
          body: { fileId: key },
          signal,
        });
        return this.#extractDownloadUrl(payload);
      } catch (error) {
        if (Number(error?.code) === 254) this.preferClientDownload = true;
        if (hasPlayAuth) {
          try {
            return await fetchClient();
          } catch (fallbackError) {
            if (Number(error?.code) === 254) throw fallbackError;
            throw error;
          }
        }
        if (Number(error?.code) === 254) {
          throw new AppError(
            400,
            '当前账号非会员，光鸭网页接口限制单文件 10MB。请在账号卡片点击「启用大文件播放」后再播放，或开通光鸭会员。',
            'guangya_web_size_limit',
          );
        }
        throw error;
      }
    })()
      .then((value) => {
        const entry = typeof value === 'string' ? { url: value, userAgent: this.userAgent } : value;
        this.downloadCache.set(key, { value: entry, expiresAt: Date.now() + 5 * 60 * 1000 });
        if (this.downloadCache.size > 200) {
          this.downloadCache.delete(this.downloadCache.keys().next().value);
        }
        return entry;
      })
      .finally(() => this.downloadPending.delete(key));
    this.downloadPending.set(key, promise);
    return promise;
  }

  #extractDownloadUrl(payload) {
    const data = resolveData(payload) || {};
    const url = text(data.signedURL ?? data.downloadUrl ?? data.url).trim();
    if (!/^https?:\/\//i.test(url)) throw upstreamError('光鸭云盘没有返回下载地址');
    return url;
  }

  invalidateDownload(fileId) {
    this.downloadCache.delete(String(fileId));
  }

  streamHeaders({ userAgent = '' } = {}) {
    return {
      'User-Agent': text(userAgent).trim() || this.userAgent,
      Referer: 'https://www.guangyapan.com/',
      Accept: '*/*',
    };
  }

  async offlineAdd(urls, targetCid = '0', { signal } = {}) {
    const list = (Array.isArray(urls) ? urls : String(urls || '').split(/\r?\n/))
      .map((value) => String(value || '').trim())
      .filter(Boolean);
    if (list.length === 0) throw new AppError(400, '请填写离线下载链接');
    for (const url of list) {
      const resolvedPayload = await this.#apiRequest('/cloudcollection/v1/resolve_res', {
        method: 'POST',
        body: { url },
        signal,
        timeout: 60000,
      });
      const resolved = resolveData(resolvedPayload) || {};
      const taskUrl = text(resolved.url).trim() || url;
      const body = {
        url: taskUrl,
        parentId: rootParentId(targetCid),
        newName: offlineNameFromUrl(taskUrl, resolved),
      };
      const fileIndexes = offlineFileIndexes(resolved);
      if (fileIndexes.length > 0) body.fileIndexes = fileIndexes;
      const createdPayload = await this.#apiRequest('/cloudcollection/v1/create_task', {
        method: 'POST',
        body,
        signal,
        timeout: 60000,
      });
      const created = resolveData(createdPayload) || {};
      if (!text(created.taskId)) {
        throw upstreamError('光鸭云盘离线下载任务提交成功，但没有返回任务 ID');
      }
    }
    return true;
  }

  async offlineTasks() {
    return [];
  }

  async offlineTaskList(page = 1, { signal } = {}) {
    const payload = await this.#apiRequest('/cloudcollection/v1/list_task', {
      method: 'POST',
      body: { pageSize: 50 },
      signal,
      timeout: 30000,
    });
    const data = resolveData(payload) || {};
    const rawTasks = Array.isArray(data.list) ? data.list : [];
    const tasks = rawTasks.map((task) => {
      const status = number(task?.status, 0);
      const info = offlineStatusInfo(status);
      const percent = info.statusKey === 'done'
        ? 100
        : Math.max(0, Math.min(100, number(task?.progress, 0)));
      return {
        id: text(task?.taskId),
        name: text(task?.fileName || task?.res || '离线任务'),
        statusKey: info.statusKey,
        statusText: info.statusText,
        rawStatus: status,
        percent: Math.round(percent * 10) / 10,
        size: number(task?.totalSize, 0),
        rate: 0,
        savePath: '',
        saveCid: '',
        url: text(task?.res),
        error: info.statusKey === 'failed' ? info.statusText : '',
        addedAt: parseTime(task?.createTime),
        updatedAt: null,
        source: 'guangya',
      };
    });
    return { source: 'guangya', tasks };
  }
}

export function normalizeGuangyaAccountInput(input = {}) {
  return {
    clientId: text(input.clientId || input.clientID || DEFAULT_CLIENT_ID).trim() || DEFAULT_CLIENT_ID,
    phoneNumber: normalizeGuangyaPhone(input.phoneNumber || input.phone),
    deviceId: text(input.deviceId).trim(),
  };
}

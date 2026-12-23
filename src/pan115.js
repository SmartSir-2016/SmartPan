import { AppError, upstreamError } from './errors.js';
import { randomBytes } from 'node:crypto';
import { createReadStream, openAsBlob } from 'node:fs';
import { Readable } from 'node:stream';
import { encode, decode } from './m115.js';

const API = {
  fileList: 'https://webapi.115.com/files',
  dirAdd: 'https://webapi.115.com/files/add',
  fileMove: 'https://webapi.115.com/files/move',
  fileCopy: 'https://webapi.115.com/files/copy',
  fileRename: 'https://webapi.115.com/files/batch_rename',
  fileDelete: 'https://webapi.115.com/rb/delete',
  uploadInit: 'https://uplb.115.com/3.0/sampleinitupload.php',
  userNav: 'https://my.115.com/?ct=ajax&ac=nav',
  userSpace: 'https://webapi.115.com/user/space',
  download: 'https://proapi.115.com/app/chrome/downurl',
  downloadAndroid: 'https://proapi.115.com/android/2.0/ufile/download',
  appVersion: 'https://appversion.115.com/1/web/1.0/api/chrome',
  qrToken: 'https://qrcodeapi.115.com/api/1.0/web/1.0/token',
  qrStatus: 'https://qrcodeapi.115.com/get/status/',
  qrLogin: 'https://passportapi.115.com/app/1.0/web/1.0/login/qrcode',
  qrImage: 'https://qrcodeapi.115.com/api/1.0/mac/1.0/qrcode',
};

const FALLBACK_BROWSER_UA = 'Mozilla/5.0 115Browser/36.0.1';
const FALLBACK_ANDROID_UA = 'Mozilla/5.0; Darwin/10.0; UDown/39.1.1';
let versionCache = null;
let versionPending = null;

/**
 * 115 会校验客户端版本号。硬编码的 27.x 已经会被拒绝（错误码 50029），
 * 所以启动后第一次请求前从官方 appversion 接口取当前版本，进程内缓存 6 小时。
 */
export async function resolve115Versions(fetchImpl = globalThis.fetch) {
  if (versionCache && versionCache.expiresAt > Date.now()) return versionCache.value;
  if (versionPending) return versionPending;
  versionPending = (async () => {
    let value = {
      browser: FALLBACK_BROWSER_UA,
      android: FALLBACK_ANDROID_UA,
      fetchedAt: null,
    };
    try {
      const response = await fetchImpl(API.appVersion, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      });
      if (response.ok) {
        const body = await response.json();
        const win = String(body?.data?.win?.version_code || body?.data?.win64?.version_code || '').trim();
        const android = String(body?.data?.android?.version_code || '').trim();
        if (/^\d+(\.\d+){1,3}$/.test(win)) value.browser = `Mozilla/5.0 115Browser/${win}`;
        if (/^\d+(\.\d+){1,3}$/.test(android)) value.android = `Mozilla/5.0; Darwin/10.0; UDown/${android}`;
        value.fetchedAt = new Date().toISOString();
      }
    } catch {
      // 离线启动时使用内置回退版本，5 分钟后再次尝试实际接口。
    }
    versionCache = {
      value,
      expiresAt: Date.now() + (value.fetchedAt ? 6 * 60 * 60 * 1000 : 5 * 60 * 1000),
    };
    return value;
  })().finally(() => {
    versionPending = null;
  });
  return versionPending;
}

const DEFAULT_UA = FALLBACK_BROWSER_UA;
const PAGE_SIZE = 1150;

let throttleTail = Promise.resolve();
let lastRequestAt = 0;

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

/**
 * 所有 Pan115Client 共享一个发送节拍。115 对短时间内的目录请求很敏感，
 * 这个间隔只作用于目录列表接口，不影响本地写 STRM，也不影响播放直链解析。
 */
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

export function normalizeCookie(input) {
  if (typeof input !== 'string' || !input.trim()) {
    throw new AppError(400, '请填写 115 Cookie', 'invalid_cookie');
  }

  const map = new Map();
  for (const part of input.split(';')) {
    const item = part.trim();
    if (!item) continue;
    const index = item.indexOf('=');
    if (index <= 0) continue;
    const key = item
      .slice(0, index)
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim();
    const value = item
      .slice(index + 1)
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim();
    if (!key || !value) continue;
    map.set(key.toUpperCase(), value);
  }

  for (const required of ['UID', 'CID', 'SEID']) {
    if (!map.get(required)) {
      throw new AppError(400, `Cookie 缺少 ${required}，请从 115 网页登录态中完整复制`, 'invalid_cookie');
    }
  }

  const ordered = [];
  for (const key of ['UID', 'CID', 'SEID', 'KID']) {
    if (map.has(key)) {
      ordered.push(`${key}=${map.get(key)}`);
      map.delete(key);
    }
  }
  for (const [key, value] of map) {
    if (key === 'PHPSESSID' || key.startsWith('__')) continue;
    ordered.push(`${key}=${value}`);
  }
  return ordered.join('; ');
}

function parseTime(value) {
  if (!value) return null;
  if (/^\d+$/.test(String(value))) {
    const seconds = Number(value);
    if (!seconds) return null;
    return new Date(seconds > 1e12 ? seconds : seconds * 1000).toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function number(value, fallback = 0) {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

function text(value) {
  return value === undefined || value === null ? '' : String(value);
}

const FILE_NAME_COLLATOR = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });

export function sortFileEntries(items, field = 'name', order = 'asc') {
  const direction = String(order).toLowerCase() === 'desc' ? -1 : 1;
  const valueOf = (item, name) => {
    if (name === 'size') return number(item?.size, 0);
    if (name === 'updatedAt') {
      const value = Date.parse(item?.updatedAt || '');
      return Number.isFinite(value) ? value : 0;
    }
    return String(item?.name || '');
  };
  return (Array.isArray(items) ? items : []).slice().sort((left, right) => {
    if (Boolean(left?.isDir) !== Boolean(right?.isDir)) return left?.isDir ? -1 : 1;
    const leftValue = valueOf(left, field);
    const rightValue = valueOf(right, field);
    const difference = typeof leftValue === 'number'
      ? leftValue - rightValue
      : FILE_NAME_COLLATOR.compare(leftValue, rightValue);
    if (difference !== 0) return difference * direction;
    return FILE_NAME_COLLATOR.compare(String(left?.name || ''), String(right?.name || ''));
  });
}

function offlineStatusKey(task, source = 'lixian') {
  const message = text(
    task?.status_text
    || task?.statusText
    || task?.status_msg
    || task?.statusMessage
    || task?.msg
    || task?.message,
  ).trim();
  if (/下载成功|已完成|完成|已下载|成功/.test(message)) return 'done';
  if (/已失败|失败|错误|失效|删除|不存在/.test(message)) return 'failed';
  if (/暂停/.test(message)) return 'paused';
  if (/等待|下载中|进行中|搜索|解析|缓冲|处理|排队/.test(message)) return 'active';
  const status = Number(task?.status);
  if (Number.isFinite(status)) {
    if (status === 2 || status === 10 || status === 11) return 'done';
    if (status < 0 || status === 3 || status === 9) return 'failed';
    if (status === 4 || status === 12) return 'active';
    if (source === 'clouddownload' && status >= 1 && status <= 9) return 'failed';
    if (status === 0 || status === 1) return 'active';
  }
  return 'active';
}

export function normalizeOfflineTask(task = {}, source = 'lixian') {
  const statusKey = offlineStatusKey(task, source);
  const rawPercent = number(
    task?.percentDone ?? task?.percent_done ?? task?.percent ?? task?.progress,
    0,
  );
  const percent = statusKey === 'done'
    ? 100
    : Math.max(0, Math.min(100, rawPercent));
  const message = text(
    task?.status_text
    || task?.statusText
    || task?.status_msg
    || task?.statusMessage
    || task?.msg
    || task?.message
    || task?.error
    || task?.error_msg,
  ).trim();
  const fallbackText = {
    active: '下载中',
    paused: '已暂停',
    done: '已完成',
    failed: '失败',
  }[statusKey] || '下载中';
  const name = text(task?.name || task?.title || task?.url || task?.info_hash || '离线任务');
  return {
    id: text(task?.info_hash || task?.file_id || task?.fid || task?.id || name),
    name,
    statusKey,
    statusText: message || fallbackText,
    rawStatus: task?.status,
    percent: Math.round(percent * 10) / 10,
    size: number(task?.size ?? task?.file_size, 0),
    rate: number(task?.rateDownload ?? task?.rate_download ?? task?.speed, 0),
    savePath: text(task?.save_path || task?.savepath || task?.path),
    saveCid: text(task?.wp_path_id || task?.cid),
    url: text(task?.url || task?.link || task?.original_url),
    error: text(task?.error || task?.error_msg),
    addedAt: parseTime(task?.add_time || task?.addTime || task?.created_at || task?.create_time),
    updatedAt: parseTime(
      task?.last_update
      || task?.lastUpdate
      || task?.updated_at
      || task?.update_time,
    ),
    source,
  };
}

function decodeCookieResponse(data) {
  if (!data) return {};
  if (data.cookie && typeof data.cookie === 'object') return data.cookie;
  if (data.UID || data.uid) return data;
  return {};
}

function mergeAbortSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!signal) return timeout;
  return AbortSignal.any([signal, timeout]);
}

export class Pan115Client {
  constructor({ cookie = '', userAgent = '', requestIntervalMs = 0, writeIntervalMs = 0, fetchImpl = globalThis.fetch } = {}) {
    this.provider = '115';
    this.cookie = cookie;
    this.userAgent = userAgent || '';
    this.androidUA = '';
    this.requestIntervalMs = Math.max(0, Number(requestIntervalMs) || 0);
    this.writeIntervalMs = Math.max(0, Number(writeIntervalMs) || 0);
    this.autoUA = !this.userAgent;
    this.fetchImpl = fetchImpl;
    this.downloadCache = new Map();
    this.downloadPending = new Map();
    this.qrJar = new Map();
  }

  async ensureUserAgent() {
    if (this.userAgent) return;
    const versions = await resolve115Versions(this.fetchImpl);
    this.userAgent = versions.browser || DEFAULT_UA;
    this.androidUA = versions.android || FALLBACK_ANDROID_UA;
  }

  setCookie(cookie) {
    this.cookie = normalizeCookie(cookie);
    this.downloadCache.clear();
    this.qrJar.clear();
  }

  hasCookie() {
    return Boolean(this.cookie);
  }

  captureCookies(response) {
    const values = response?.headers?.getSetCookie?.() || [];
    for (const value of values) {
      const first = String(value).split(';')[0];
      const index = first.indexOf('=');
      if (index <= 0) continue;
      const name = first.slice(0, index).trim();
      const cookieValue = first.slice(index + 1).trim();
      if (!name) continue;
      if (!cookieValue || /max-age=0/i.test(value)) this.qrJar.delete(name);
      else this.qrJar.set(name, cookieValue);
    }
  }

  currentCookieHeader() {
    if (this.qrJar.size === 0) return this.cookie;
    const map = new Map();
    for (const part of String(this.cookie || '').split(';')) {
      const index = part.indexOf('=');
      if (index <= 0) continue;
      map.set(part.slice(0, index).trim(), part.slice(index + 1).trim());
    }
    for (const [name, value] of this.qrJar) map.set(name, value);
    return [...map].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  cookieHeader() {
    return this.currentCookieHeader();
  }

  streamHeaders({ userAgent = '' } = {}) {
    const headers = {
      'User-Agent': userAgent || this.userAgent,
      Referer: 'https://115.com/',
      Accept: '*/*',
    };
    const cookie = this.currentCookieHeader();
    if (cookie) headers.Cookie = cookie;
    return headers;
  }

  headers(extra = {}) {
    const headers = {
      Accept: 'application/json, text/plain, */*',
      Referer: 'https://115.com/',
      Origin: 'https://115.com',
      'User-Agent': this.userAgent,
      ...extra,
    };
    const cookie = this.currentCookieHeader();
    if (cookie) headers.Cookie = cookie;
    return headers;
  }

  async request(url, options = {}, { timeout = 30000, signal, raw = false } = {}) {
    await this.ensureUserAgent();
    let response;
    try {
      response = await this.fetchImpl(url, {
        ...options,
        headers: this.headers(options.headers),
        redirect: 'follow',
        signal: mergeAbortSignal(signal, timeout),
      });
    } catch (error) {
      if (error?.name === 'AbortError' || error?.name === 'TimeoutError') {
        if (signal?.aborted) throw error;
        throw upstreamError('连接 115 超时，请检查网络后重试');
      }
      throw upstreamError(`无法连接 115：${error?.message || '网络错误'}`);
    }

    if (raw) {
      if (!response.ok) {
        throw upstreamError(`115 接口返回 HTTP ${response.status}`);
      }
      this.captureCookies(response);
      return response;
    }

    this.captureCookies(response);
    const bodyText = await response.text();
    let body;
    try {
      body = bodyText ? JSON.parse(bodyText) : {};
    } catch {
      const preview = bodyText.slice(0, 800);
      if (/^\s*<|<!doctype|<html|访问过于频繁|请稍后|安全验证|验证码/is.test(preview)) {
        throw new AppError(
          429,
          '115 返回了风控验证页面。请暂停 LitePan 等其他 115 客户端，等待 30–60 分钟，并在对应媒体库的编辑页提高「115 请求间隔」后重试',
          'pan_risk_control',
        );
      }
      throw upstreamError('115 返回了无法解析的数据，请稍后重试');
    }

    if (response.status === 401 || response.status === 403) {
      throw new AppError(401, '115 登录状态已失效，请重新扫码或更新 Cookie', 'pan_unauthorized');
    }
    if (!response.ok) {
      throw upstreamError(body?.error || body?.message || `115 接口返回 HTTP ${response.status}`);
    }

    const state = body?.state;
    if (state === false || state === 0) {
      const message = body?.error || body?.message || body?.msg || body?.error_msg || '115 接口请求失败';
      if (/登录|login|失效|expired/i.test(message)) {
        throw new AppError(401, '115 登录状态已失效，请重新扫码或更新 Cookie', 'pan_unauthorized');
      }
      throw new AppError(502, message, 'pan_api_error');
    }
    return body;
  }

  async getUser(signal) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    const body = await this.request(API.userNav, { method: 'GET' }, { signal });
    const data = body?.data || body || {};
    const vip = Boolean(number(data.vip, 0) || number(data.forever, 0) || data.is_vip);
    const vipInfo = data.vip_info || data.vipInfo || (typeof data.vip === 'object' ? data.vip : {});
    const forever = Boolean(
      number(data.forever, 0)
      || vipInfo.forever === true
      || vipInfo.is_forever === true,
    );
    const vipExpireAt = parseTime(
      data.expire
      || data.expire_time
      || data.vip_expire
      || data.vip_expire_time
      || data.vip_end_time
      || data.privilege?.expire
      || data.privilege?.expire_time
      || vipInfo.expire
      || vipInfo.expire_time
      || vipInfo.expire_date
      || vipInfo.end_time,
    );
    return {
      connected: true,
      userId: text(data.user_id || data.uid),
      userName: text(data.user_name || data.uname || '115 用户'),
      vip,
      vipLabel: vip ? (text(vipInfo.level_name || data.vip_level_name) || 'VIP') : '普通用户',
      vipLevel: text(vipInfo.level || data.vip_level),
      vipExpireAt,
      forever,
      checkedAt: new Date().toISOString(),
    };
  }

  /**
   * 115 的空间接口在不同版本返回结构不完全一致，这里做兼容解析；
   * 失败时不阻塞账号保存，前端会显示为未知。
   */
  async getSpace(signal) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    let body;
    try {
      body = await this.request(API.userSpace, { method: 'GET' }, { signal });
    } catch {
      return null;
    }
    const data = body?.data || body || {};
    const sizeOf = (value) => {
      if (value === undefined || value === null) return 0;
      if (typeof value === 'object') return number(value.size ?? value.bytes ?? value.total, 0);
      return number(value, 0);
    };
    const total = sizeOf(
      data.all_total
      ?? data.total
      ?? data.total_size
      ?? data.totalSize
      ?? data.total_space
      ?? data.space_total
      ?? data.spaceTotal,
    );
    const used = sizeOf(
      data.all_use
      ?? data.used
      ?? data.used_size
      ?? data.usedSize
      ?? data.used_space
      ?? data.space_used
      ?? data.spaceUsed,
    );
    if (total <= 0 && used <= 0) return null;
    return {
      spaceTotal: total,
      spaceUsed: used,
      checkedAt: new Date().toISOString(),
    };
  }

  async getAccountDetail(signal) {
    const user = await this.getUser(signal);
    let space = null;
    try {
      space = await this.getSpace(signal);
    } catch {
      space = null;
    }
    return {
      ...user,
      ...(space || {}),
    };
  }

  async listPage(cid = '0', offset = 0, limit = 100, { signal, order = '', asc = null } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    await waitForRequestSlot(this.requestIntervalMs, signal);
    const safeCid = /^\d+$/.test(String(cid)) ? String(cid) : '0';
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), PAGE_SIZE);
    const safeOffset = Math.max(Number(offset) || 0, 0);
    const params = new URLSearchParams({
      aid: '1',
      cid: safeCid,
      o: order || 'user_ptime',
      asc: asc === null || asc === undefined ? '0' : (asc ? '1' : '0'),
      ...(order ? { custom_order: '1' } : {}),
      offset: String(safeOffset),
      show_dir: '1',
      limit: String(safeLimit),
      snap: '0',
      natsort: '0',
      record_open_time: '1',
      format: 'json',
      fc_mix: '0',
    });

    const body = await this.request(`${API.fileList}?${params}`, { method: 'GET' }, { signal });
    const rawItems = Array.isArray(body?.data) ? body.data : [];
    if (safeCid !== '0' && rawItems.length > 0) {
      const parentIds = rawItems.map((item) => text(item.pid)).filter(Boolean);
      if (parentIds.length === rawItems.length && !parentIds.includes(safeCid)) {
        throw new AppError(
          404,
          '115 目录不存在或已被删除，请检查媒体库/整理目录的远端路径',
          'pan_folder_missing',
        );
      }
    }
    const items = rawItems.map((item) => {
      const isDir = !item?.fid && item?.cid !== undefined;
      return {
        id: isDir ? text(item.cid) : text(item.fid),
        cid: isDir ? text(item.cid) : text(item.cid || safeCid),
        parentId: text(item.pid || safeCid),
        name: text(item.n || item.name || '未命名'),
        isDir,
        size: number(item.s, 0),
        pickCode: text(item.pc || item.pick_code),
        sha1: text(item.sha || item.sha1),
        updatedAt: parseTime(item.t || item.te || item.user_ptime),
        raw: undefined,
      };
    });

    return {
      cid: safeCid,
      offset: safeOffset,
      limit: safeLimit,
      total: number(body?.count, items.length),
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
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const body = await this.request(
      API.dirAdd,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ pid: String(pid), cname: String(name) }).toString(),
      },
      { signal },
    );
    const cid = body?.cid ?? body?.category_id ?? body?.data?.cid ?? body?.data?.category_id;
    if (!cid) throw upstreamError('115 新建文件夹成功，但没有返回目录 ID');
    return String(cid);
  }

  async rename(id, name, { signal } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const form = new URLSearchParams();
    form.set(`files_new_name[${id}]`, String(name));
    await this.request(
      API.fileRename,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      },
      { signal },
    );
    return true;
  }

  async move(fid, pid, { signal } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    const list = (Array.isArray(fid) ? fid : [fid]).map(String).filter(Boolean);
    if (list.length === 0) return true;
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const form = new URLSearchParams();
    if (list.length === 1) form.set('fid', list[0]);
    else list.forEach((id, index) => form.set(`fid[${index}]`, id));
    form.set('pid', String(pid));
    await this.request(
      API.fileMove,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      },
      { signal },
    );
    return true;
  }

  async copy(ids, pid, { signal } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    const list = (Array.isArray(ids) ? ids : [ids]).map(String).filter(Boolean);
    if (list.length === 0) return true;
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const form = new URLSearchParams();
    if (list.length === 1) form.set('fid', list[0]);
    else list.forEach((id, index) => form.set(`fid[${index}]`, id));
    form.set('pid', String(pid));
    await this.request(
      API.fileCopy,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      },
      { signal },
    );
    return true;
  }

  async delete(ids, { signal } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    const list = (Array.isArray(ids) ? ids : [ids]).map(String).filter(Boolean);
    if (list.length === 0) return true;
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const form = new URLSearchParams();
    if (list.length === 1) form.set('fid', list[0]);
    else list.forEach((id, index) => form.set(`fid[${index}]`, id));
    await this.request(
      API.fileDelete,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      },
      { signal },
    );
    return true;
  }

  async offlineAdd(urls, targetCid = 0, { signal, savepath = '' } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    const list = (Array.isArray(urls) ? urls : [urls]).map((value) => String(value || '').trim()).filter(Boolean);
    if (list.length === 0) throw new AppError(400, '请填写离线下载链接');
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const form = new URLSearchParams();
    if (list.length === 1) form.set('url', list[0]);
    else list.forEach((value, index) => form.set(`url[${index}]`, value));
    form.set('wp_path_id', String(targetCid || '0'));
    if (savepath) form.set('savepath', String(savepath));
    await this.request(
      `https://115.com/web/lixian/?ct=lixian&ac=${list.length > 1 ? 'add_task_urls' : 'add_task_url'}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Origin: 'https://115.com',
          Referer: 'https://115.com/',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: form.toString(),
      },
      { signal, timeout: 60000 },
    );
    return true;
  }

  async offlineTasks(page = 1, { signal } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    await waitForRequestSlot(this.requestIntervalMs, signal);
    const target = new URL('https://115.com/web/lixian/');
    target.searchParams.set('ct', 'lixian');
    target.searchParams.set('ac', 'task_lists');
    target.searchParams.set('page', String(Math.max(1, Number(page) || 1)));
    const body = await this.request(
      target.toString(),
      {
        method: 'GET',
        headers: { Referer: 'https://115.com/', 'X-Requested-With': 'XMLHttpRequest' },
      },
      { signal, timeout: 60000 },
    );
    const tasks = Array.isArray(body?.tasks)
      ? body.tasks
      : Array.isArray(body?.data?.tasks)
        ? body.data.tasks
        : [];
    return tasks;
  }

  async offlineTaskList(page = 1, { signal } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    const safePage = Math.max(1, Number(page) || 1);
    const headers = { Referer: 'https://115.com/', 'X-Requested-With': 'XMLHttpRequest' };
    let cloudTasks = [];
    try {
      await waitForRequestSlot(this.requestIntervalMs, signal);
      const target = new URL('https://clouddownload.115.com/web/');
      target.searchParams.set('ac', 'task_lists');
      target.searchParams.set('page', String(safePage));
      target.searchParams.set('page_size', '50');
      target.searchParams.set('stat', '0');
      const body = await this.request(
        target.toString(),
        { method: 'GET', headers },
        { signal, timeout: 60000 },
      );
      if (Array.isArray(body?.tasks)) cloudTasks = body.tasks;
      else if (Array.isArray(body?.data?.tasks)) cloudTasks = body.data.tasks;
    } catch {
      cloudTasks = [];
    }
    if (cloudTasks.length > 0) {
      return {
        source: 'clouddownload',
        tasks: cloudTasks.map((task) => normalizeOfflineTask(task, 'clouddownload')),
      };
    }
    const legacyTasks = await this.offlineTasks(safePage, { signal });
    return {
      source: 'lixian',
      tasks: legacyTasks.map((task) => normalizeOfflineTask(task, 'lixian')),
    };
  }

  async uploadFile(filePath, filename, targetCid, userId, { signal, size = 0, onProgress = null } = {}) {
    if (!this.cookie) throw new AppError(401, '请先连接 115 网盘', 'pan_not_connected');
    if (!userId) throw new AppError(400, '缺少 115 用户 ID，请重新连接账号后再试');
    await this.ensureUserAgent();
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const initForm = new URLSearchParams({
      userid: String(userId),
      filename: String(filename),
      filesize: String(size),
      target: `U_1_${String(targetCid || '0')}`,
    });
    const initBody = await this.request(
      API.uploadInit,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://115.com', Referer: 'https://115.com/' },
        body: initForm.toString(),
      },
      { signal, timeout: 60000 },
    );
    const uploadInfo = initBody?.data || initBody;
    if (!uploadInfo?.host || !uploadInfo?.object || !uploadInfo?.accessid || !uploadInfo?.policy || !uploadInfo?.signature) {
      throw upstreamError('115 上传初始化失败：返回数据不完整');
    }
    let response;
    if (typeof onProgress === 'function') {
      const boundary = `----SmartPan${randomBytes(12).toString('hex')}`;
      const fields = [
        ['key', String(uploadInfo.object)],
        ['policy', String(uploadInfo.policy)],
        ['OSSAccessKeyId', String(uploadInfo.accessid)],
        ['signature', String(uploadInfo.signature)],
        ['success_action_status', '200'],
      ];
      if (uploadInfo.callback) fields.push(['callback', String(uploadInfo.callback)]);
      const safeName = String(filename).replace(/[\r\n"]/g, '_');
      const head = Buffer.from(
        fields
          .map(([key, value]) => `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`)
          .join('')
        + `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${safeName}"\r\nContent-Type: application/octet-stream\r\n\r\n`,
        'utf8',
      );
      const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
      const declaredSize = Math.max(0, Number(size) || 0);
      const totalLength = head.length + declaredSize + tail.length;
      const bodyStream = Readable.from((async function* () {
        yield head;
        let sent = 0;
        for await (const chunk of createReadStream(filePath)) {
          sent += chunk.length;
          onProgress(sent);
          yield chunk;
        }
        yield tail;
      })());
      response = await this.fetchImpl(uploadInfo.host, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': String(totalLength),
        },
        body: Readable.toWeb(bodyStream),
        duplex: 'half',
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(30 * 60 * 1000)])
          : AbortSignal.timeout(30 * 60 * 1000),
      });
    } else {
      const form = new FormData();
      form.append('key', String(uploadInfo.object));
      form.append('policy', String(uploadInfo.policy));
      form.append('OSSAccessKeyId', String(uploadInfo.accessid));
      form.append('signature', String(uploadInfo.signature));
      form.append('success_action_status', '200');
      if (uploadInfo.callback) form.append('callback', String(uploadInfo.callback));
      const blob = await openAsBlob(filePath);
      form.append('file', blob, String(filename));
      response = await this.fetchImpl(uploadInfo.host, {
        method: 'POST',
        body: form,
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(30 * 60 * 1000)])
          : AbortSignal.timeout(30 * 60 * 1000),
      });
    }
    const text = await response.text();
    let result = null;
    try {
      result = text ? JSON.parse(text) : null;
    } catch {
      result = null;
    }
    if (!response.ok) {
      throw upstreamError(result?.error || result?.message || `115 上传失败：HTTP ${response.status}`);
    }
    if (result && (result.state === false || result.state === 0)) {
      throw new AppError(502, result.error || result.message || '115 上传失败', 'pan_api_error');
    }
    const fileId = String(result?.data?.file_id || result?.file_id || '');
    const pickCode = String(result?.data?.pick_code || result?.pick_code || '');
    if (!fileId && !pickCode) {
      throw upstreamError('115 上传已完成，但没有返回文件登记信息，请刷新目录确认文件是否存在');
    }
    return { fileId, pickCode };
  }

  async resolveDownload(pickCode, { signal, force = false } = {}) {
    if (!pickCode) throw new AppError(400, '缺少文件 pickcode');
    const key = String(pickCode);
    const cached = this.downloadCache.get(key);
    if (!force && cached && cached.expiresAt > Date.now()) return cached.value;

    if (!force && this.downloadPending.has(key)) return this.downloadPending.get(key);

    const promise = this.#resolveDownload(key, signal)
      .then((value) => {
        this.downloadCache.set(key, { value, expiresAt: Date.now() + 8 * 60 * 1000 });
        if (this.downloadCache.size > 200) {
          const oldest = this.downloadCache.keys().next().value;
          this.downloadCache.delete(oldest);
        }
        return value;
      })
      .finally(() => this.downloadPending.delete(key));
    this.downloadPending.set(key, promise);
    return promise;
  }

  async #resolveDownload(pickCode, signal) {
    let lastError;
    try {
      const result = await this.#downloadWeb(pickCode, signal);
      if (result?.url) return { ...result, userAgent: this.userAgent };
    } catch (error) {
      lastError = error;
    }

    try {
      const result = await this.#downloadAndroid(pickCode, signal);
      if (result?.url) {
        return { ...result, userAgent: this.androidUA || FALLBACK_ANDROID_UA };
      }
    } catch (error) {
      lastError = error;
    }

    throw lastError || upstreamError('无法获取 115 播放地址');
  }

  async #downloadWeb(pickCode, signal) {
    const encrypted = encode(JSON.stringify({ pickcode: pickCode }));
    const params = new URLSearchParams({ t: String(Math.floor(Date.now() / 1000)) });
    const body = await this.request(
      `${API.download}?${params}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json;charset=UTF-8',
        },
        body: new URLSearchParams({ data: encrypted.data }).toString(),
      },
      { signal },
    );
    return this.#parseDownloadBody(body, encrypted.key, pickCode);
  }

  async #downloadAndroid(pickCode, signal) {
    const encrypted = encode(JSON.stringify({ pick_code: pickCode }));
    const params = new URLSearchParams({ t: String(Math.floor(Date.now() / 1000)) });
    const body = await this.request(
      `${API.downloadAndroid}?${params}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json;charset=UTF-8',
          'User-Agent': this.androidUA || FALLBACK_ANDROID_UA,
        },
        body: new URLSearchParams({ data: encrypted.data }).toString(),
      },
      { signal },
    );
    return this.#parseDownloadBody(body, encrypted.key, pickCode);
  }

  #parseDownloadBody(body, key, pickCode) {
    let payload = body?.data;
    if (typeof payload === 'string') {
      const trimmed = payload.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          payload = JSON.parse(trimmed);
        } catch {
          throw upstreamError('115 播放地址格式异常');
        }
      } else {
        try {
          payload = JSON.parse(decode(payload, key).toString('utf8'));
        } catch {
          throw upstreamError('115 播放地址解密失败，Cookie 可能已失效');
        }
      }
    }
    if (!payload || typeof payload !== 'object') {
      throw upstreamError('115 没有返回播放地址，请稍后重试');
    }

    // Android 下载接口返回 { url: "https://..." }，网页接口返回以 fid 为键的映射。
    if (typeof payload.url === 'string' && payload.url) {
      return {
        url: payload.url,
        fileName: text(payload.file_name || payload.fileName || ''),
        size: number(payload.file_size || payload.size, 0),
        pickCode,
      };
    }

    const first = Object.values(payload)[0];
    if (!first || typeof first !== 'object') {
      throw upstreamError('115 没有返回播放地址，文件可能已失效');
    }
    const url =
      (typeof first.url === 'string' && first.url) ||
      (first.url && typeof first.url.url === 'string' && first.url.url) ||
      (typeof first.file_url === 'string' && first.file_url) ||
      '';
    if (!url) throw upstreamError('115 没有返回有效播放地址');

    return {
      url,
      fileName: text(first.file_name || first.fn || ''),
      size: number(first.file_size || first.fs, 0),
      pickCode,
    };
  }

  invalidateDownload(pickCode) {
    this.downloadCache.delete(String(pickCode));
  }

  async startQrLogin() {
    const body = await this.request(API.qrToken, { method: 'GET' }, { timeout: 20000 });
    const data = body?.data;
    if (!data?.uid) throw upstreamError('无法获取 115 登录二维码');
    return {
      uid: text(data.uid),
      sign: text(data.sign),
      time: number(data.time, Math.floor(Date.now() / 1000)),
      qrcode: text(data.qrcode),
    };
  }

  async qrStatus(session, signal) {
    const params = new URLSearchParams({
      uid: session.uid,
      time: String(session.time),
      sign: session.sign,
      _: String(Date.now()),
    });
    let body;
    try {
      body = await this.request(`${API.qrStatus}?${params}`, { method: 'GET' }, { timeout: 25000, signal });
    } catch (error) {
      if (error instanceof AppError && error.status === 502) {
        return { status: 0, message: '等待扫码', raw: null };
      }
      throw error;
    }
    const data = body?.data || {};
    const status = number(data.status, 0);
    const labels = {
      0: '等待扫码',
      1: '已扫码，请在手机上确认',
      2: '登录成功',
      '-1': '二维码已过期',
      '-2': '已取消登录',
    };
    return { status, message: labels[String(status)] || data.msg || '等待扫码', raw: data };
  }

  async qrLogin(session, signal) {
    const body = await this.request(
      API.qrLogin,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json;charset=UTF-8',
        },
        body: new URLSearchParams({ account: session.uid, app: 'web' }).toString(),
      },
      { timeout: 20000, signal },
    );
    const credential = decodeCookieResponse(body?.data);
    if (typeof body?.data?.cookie === 'string') {
      return {
        cookie: normalizeCookie(body.data.cookie),
        account: {
          connected: true,
          userName: text(body?.data?.user_name || body?.data?.userName || '115 用户'),
          userId: text(body?.data?.user_id || ''),
          vip: Boolean(number(body?.data?.is_vip, 0)),
          vipLabel: number(body?.data?.is_vip, 0) ? 'VIP' : '普通用户',
          checkedAt: new Date().toISOString(),
        },
      };
    }
    if (!credential.UID && !credential.uid) {
      throw upstreamError('扫码已确认，但 115 未返回登录凭证，请重试');
    }
    const cookie = normalizeCookie(
      [
        `UID=${credential.UID || credential.uid}`,
        `CID=${credential.CID || credential.cid}`,
        `SEID=${credential.SEID || credential.seid}`,
        `KID=${credential.KID || credential.kid || ''}`,
      ].join('; '),
    );
    return {
      cookie,
      account: {
        connected: true,
        userName: text(body?.data?.user_name || body?.data?.userName || '115 用户'),
        userId: text(body?.data?.user_id || ''),
        vip: Boolean(number(body?.data?.is_vip, 0)),
        vipLabel: number(body?.data?.is_vip, 0) ? 'VIP' : '普通用户',
        checkedAt: new Date().toISOString(),
      },
    };
  }

  async qrImage(uid) {
    await this.ensureUserAgent();
    const headers = { 'User-Agent': this.userAgent, Referer: 'https://115.com/' };
    const cookie = this.currentCookieHeader();
    if (cookie) headers.Cookie = cookie;
    const response = await this.fetchImpl(`${API.qrImage}?uid=${encodeURIComponent(uid)}`, {
      headers,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw upstreamError('无法加载 115 登录二维码');
    return {
      contentType: response.headers.get('content-type') || 'image/png',
      buffer: Buffer.from(await response.arrayBuffer()),
    };
  }
}

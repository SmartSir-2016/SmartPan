import { createHash } from 'node:crypto';
import { createReadStream, openAsBlob } from 'node:fs';
import { stat } from 'node:fs/promises';
import { AppError, isAbortError, upstreamError } from './errors.js';

const API_BASE = 'https://open-api.123pan.com';
const FALLBACK_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const PAGE_SIZE = 100;
const TOKEN_SKEW_MS = 5 * 60 * 1000;

const tokenCache = new Map();
const tokenPending = new Map();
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

function numericId(value) {
  const string = text(value).trim();
  if (/^\d+$/.test(string) && Number.isSafeInteger(Number(string))) return Number(string);
  return string;
}

async function fileMd5(filePath) {
  const hash = createHash('md5');
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest('hex');
}

function pickUploadServer(servers) {
  const list = Array.isArray(servers) ? servers : [];
  for (const entry of list) {
    const value = typeof entry === 'string' ? entry : text(entry?.url || entry?.server || entry?.host);
    if (value.trim()) return value.trim();
  }
  return '';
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

function offlineNameFromUrl(value) {
  const raw = text(value).trim();
  try {
    const parsed = new URL(raw);
    const name = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '');
    return name || raw;
  } catch {
    return raw || '离线任务';
  }
}

function tokenExpiry(data) {
  if (Number.isFinite(Number(data?.expiresIn))) {
    return Date.now() + Number(data.expiresIn) * 1000;
  }
  const parsed = parseTime(data?.expiredAt || data?.expiresAt);
  return parsed ? Date.parse(parsed) : Date.now() + 30 * 24 * 60 * 60 * 1000;
}

function tokenCacheKey(clientId, clientSecret) {
  const secret = clientSecret
    ? createHash('sha256').update(String(clientSecret)).digest('hex')
    : '';
  return `${clientId}\u0000${secret}`;
}

function timeoutSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(Math.max(1000, Number(timeoutMs) || 30000));
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function errorFromPayload(payload, status = 502) {  const code = Number(payload?.code ?? 0);
  const message = text(payload?.message || payload?.msg || payload?.error || payload?.error_msg);
  if (code === 401 || status === 401) {
    return new AppError(401, message || '123 云盘登录状态已失效，请检查 Client ID / Client Secret', 'pan123_unauthorized');
  }
  if (code === 429 || status === 429) {
    return new AppError(429, message || '123 云盘请求过于频繁，请稍后重试', 'pan123_rate_limited');
  }
  if (code === 5066) {
    return new AppError(404, message || '123 云盘文件不存在', 'pan123_file_missing');
  }
  return upstreamError(message ? `123 云盘：${message}` : `123 云盘接口返回错误（${status}）`);
}

function assertPayload(payload, response) {
  const code = Number(payload?.code ?? 0);
  if (!response.ok || code !== 0) {
    throw errorFromPayload(payload, response.status);
  }
  return payload?.data ?? payload;
}

export class Pan123Client {
  constructor({
    clientId = '',
    clientSecret = '',
    accessToken = '',
    tokenExpiresAt = null,
    userAgent = '',
    requestIntervalMs = 0,
    writeIntervalMs = 0,
    fetchImpl = globalThis.fetch,
    offlineTasks = [],
    onOfflineTasks = null,
  } = {}) {
    this.provider = '123';
    this.clientId = text(clientId).trim();
    this.clientSecret = text(clientSecret).trim();
    this.accessToken = text(accessToken).trim();
    this.tokenExpiresAt = 0;
    if (tokenExpiresAt) {
      const parsed = parseTime(tokenExpiresAt);
      this.tokenExpiresAt = parsed ? Date.parse(parsed) : 0;
    }
    this.userAgent = text(userAgent).trim() || FALLBACK_UA;
    this.requestIntervalMs = Math.max(0, Number(requestIntervalMs) || 0);
    this.writeIntervalMs = Math.max(0, Number(writeIntervalMs) || 0);
    this.fetchImpl = fetchImpl;
    this.downloadCache = new Map();
    this.downloadPending = new Map();
    this.offlineTaskEntries = (Array.isArray(offlineTasks) ? offlineTasks : [])
      .filter((task) => task && (task.id || task.taskId))
      .slice(-100)
      .map((task) => ({
        id: text(task.id ?? task.taskId),
        name: text(task.name || task.url || '离线任务'),
        url: text(task.url || ''),
        targetCid: text(task.targetCid || task.cid || '0'),
        addedAt: task.addedAt || null,
      }));
    this.onOfflineTasks = typeof onOfflineTasks === 'function' ? onOfflineTasks : null;
  }

  hasCredentials() {
    return Boolean((this.clientId && this.clientSecret) || this.accessToken);
  }

  tokenInfo() {
    return {
      accessToken: this.accessToken,
      tokenExpiresAt: this.tokenExpiresAt ? new Date(this.tokenExpiresAt).toISOString() : '',
    };
  }

  #invalidateToken() {
    const key = tokenCacheKey(this.clientId, this.clientSecret);
    tokenCache.delete(key);
    this.accessToken = '';
    this.tokenExpiresAt = 0;
  }

  async #fetchToken() {
    if (!this.clientId || !this.clientSecret) {
      throw new AppError(401, '请先填写 123 云盘 Client ID 和 Client Secret', 'pan123_credentials_missing');
    }
    let response;
    let payload;
    try {
      response = await this.fetchImpl(`${API_BASE}/api/v1/access_token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Platform: 'open_platform',
          'User-Agent': this.userAgent,
        },
        body: JSON.stringify({ clientID: this.clientId, clientSecret: this.clientSecret }),
        signal: timeoutSignal(null, 30000),
      });
      const body = await response.text();
      payload = body ? JSON.parse(body) : {};
    } catch (error) {
      if (isAbortError(error)) throw error;
      throw upstreamError(`无法连接 123 云盘授权接口：${error?.message || '网络错误'}`);
    }
    const data = assertPayload(payload, response);
    const accessToken = text(data?.accessToken || data?.access_token).trim();
    if (!accessToken) throw upstreamError('123 云盘没有返回 access_token');
    return {
      accessToken,
      expiresAt: tokenExpiry(data),
    };
  }

  async ensureAccessToken({ force = false } = {}) {
    if (!this.hasCredentials()) {
      throw new AppError(401, '请先配置 123 云盘 Client ID / Client Secret', 'pan123_credentials_missing');
    }
    const key = tokenCacheKey(this.clientId, this.clientSecret);
    const now = Date.now();
    const cached = tokenCache.get(key);
    if (!force && cached && cached.expiresAt > now + TOKEN_SKEW_MS) {
      this.accessToken = cached.accessToken;
      this.tokenExpiresAt = cached.expiresAt;
      return this.accessToken;
    }
    if (!force && this.accessToken && (!this.tokenExpiresAt || this.tokenExpiresAt > now + TOKEN_SKEW_MS)) {
      return this.accessToken;
    }
    if (!force && tokenPending.has(key)) {
      const value = await tokenPending.get(key);
      this.accessToken = value.accessToken;
      this.tokenExpiresAt = value.expiresAt;
      return this.accessToken;
    }
    const pending = this.#fetchToken()
      .then((value) => {
        tokenCache.set(key, value);
        this.accessToken = value.accessToken;
        this.tokenExpiresAt = value.expiresAt;
        return value;
      })
      .finally(() => tokenPending.delete(key));
    tokenPending.set(key, pending);
    const value = await pending;
    return value.accessToken;
  }

  async requestAccessToken() {
    const token = await this.ensureAccessToken({ force: true });
    return { accessToken: token, ...this.tokenInfo() };
  }

  async #apiRequest(path, {
    method = 'GET',
    query,
    body,
    signal,
    timeout = 30000,
    auth = true,
    retryAuth = true,
  } = {}) {
    let lastError;
    const attempts = retryAuth && auth ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        let token = '';
        if (auth) token = await this.ensureAccessToken({ force: attempt > 0 });
        const url = new URL(path, API_BASE);
        if (query) {
          for (const [key, value] of Object.entries(query)) {
            if (value === undefined || value === null || value === '') continue;
            url.searchParams.set(key, String(value));
          }
        }
        const headers = {
          Platform: 'open_platform',
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': this.userAgent,
        };
        if (auth) headers.Authorization = `Bearer ${token}`;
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
        const response = await this.fetchImpl(url.toString(), init);
        const textBody = await response.text();
        let payload = {};
        try {
          payload = textBody ? JSON.parse(textBody) : {};
        } catch {
          if (/风控|验证|captcha|登录/i.test(textBody)) {
            throw new AppError(429, '123 云盘返回了风控验证页面，请稍后重试', 'pan123_risk_control');
          }
          throw upstreamError('123 云盘返回了无法解析的数据');
        }
        const code = Number(payload?.code ?? 0);
        if ((!response.ok || code !== 0) && attempt === 0 && auth && (response.status === 401 || code === 401)) {
          this.#invalidateToken();
          lastError = errorFromPayload(payload, response.status);
          continue;
        }
        return assertPayload(payload, response);
      } catch (error) {
        if (isAbortError(error)) throw error;
        if (error?.name === 'TimeoutError') throw upstreamError('123 云盘请求超时，请稍后重试');
        if (!error?.status && error?.name !== 'AppError') {
          throw upstreamError(`无法连接 123 云盘：${error?.message || '网络错误'}`);
        }
        if (error?.status === 400 || error?.status === 404) throw error;
        if (attempt === 0 && auth && error?.status === 401) {
          this.#invalidateToken();
          lastError = error;
          continue;
        }
        throw error;
      }
    }
    throw lastError || new AppError(401, '123 云盘认证失败', 'pan123_unauthorized');
  }

  async request(url, options = {}, { signal, timeout = 30000 } = {}) {
    const parsed = new URL(url, API_BASE);
    const query = Object.fromEntries(parsed.searchParams.entries());
    const method = String(options.method || 'GET').toUpperCase();
    let body;
    if (options.body !== undefined) {
      if (typeof options.body === 'string') {
        try {
          body = JSON.parse(options.body);
        } catch {
          body = options.body;
        }
      } else {
        body = options.body;
      }
    }
    return this.#apiRequest(parsed.pathname, { method, query, body, signal, timeout });
  }

  async getAccountDetail(signal) {
    const data = await this.#apiRequest('/api/v1/user/info', { signal });
    const vipInfo = Array.isArray(data?.vipInfo)
      ? data.vipInfo
      : (Array.isArray(data?.vip_info) ? data.vip_info : []);
    const vip = data?.vip === true || vipInfo.length > 0;
    const vipLevel = vipInfo[0]?.vipLevel ?? vipInfo[0]?.level ?? '';
    const vipLabel = vipInfo[0]?.vipLabel || vipInfo[0]?.label || (vip ? 'VIP' : '普通用户');
    const permanent = number(data?.spacePermanent ?? data?.SpacePermanent, 0);
    const temporary = number(data?.spaceTemp ?? data?.SpaceTemp, 0);
    return {
      userName: text(data?.nickname || data?.userName || data?.username || '123 云盘用户'),
      userId: text(data?.uid ?? data?.UID ?? data?.userId ?? data?.userID ?? ''),
      vip,
      vipLabel: text(vipLabel),
      vipLevel: text(vipLevel),
      vipExpireAt: data?.vipExpireAt || data?.vip_expire_at || null,
      forever: data?.forever === true,
      spaceTotal: permanent + temporary,
      spaceUsed: number(data?.spaceUsed ?? data?.SpaceUsed, 0),
      connected: true,
      checkedAt: new Date().toISOString(),
      ...this.tokenInfo(),
    };
  }

  async listPage(cid = '0', offset = 0, limit = 100, { signal, order = '', asc = null } = {}) {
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
      // 开放平台旧列表接口不保证支持 update_at，按文件 ID 稳定取页后由上层按修改时间排序。
      updatedAt: 'file_id',
      user_utime: 'file_id',
      updated_at: 'file_id',
    };
    const orderBy = orderMap[order] || (order ? String(order) : 'file_id');
    const orderDirection = asc === false ? 'desc' : 'asc';
    await waitForRequestSlot(this.requestIntervalMs, signal);
    const body = await this.#apiRequest('/api/v1/file/list', {
      query: {
        parentFileId: safeCid,
        page,
        limit: safeLimit,
        orderBy,
        orderDirection,
      },
      signal,
      timeout: 30000,
    });
    const rawItems = Array.isArray(body?.fileList)
      ? body.fileList
      : Array.isArray(body?.FileList)
        ? body.FileList
        : (Array.isArray(body?.infoList)
          ? body.infoList
          : (Array.isArray(body?.InfoList) ? body.InfoList : []));
    const rawTotal = Number(body?.total ?? body?.Total);
    const items = rawItems
      .filter((item) => Number(item?.trashed ?? item?.Trashed) !== 1)
      .slice(skip, skip + safeLimit)
      .map((item) => {
        const id = text(
          item?.fileId
          ?? item?.fileID
          ?? item?.FileId
          ?? item?.FileID
          ?? item?.file_id,
        );
        const isDir = Number(item?.type ?? item?.Type) === 1 || item?.isDir === true;
        return {
          id,
          cid: text(
            item?.parentFileId
            ?? item?.parentFileID
            ?? item?.ParentFileId
            ?? item?.ParentFileID
            ?? item?.parentId
            ?? safeCid,
          ),
          parentId: text(
            item?.parentFileId
            ?? item?.parentFileID
            ?? item?.ParentFileId
            ?? item?.ParentFileID
            ?? item?.parentId
            ?? safeCid,
          ),
          name: text(item?.filename ?? item?.fileName ?? item?.FileName ?? item?.name ?? '未命名'),
          isDir,
          size: number(item?.size ?? item?.Size, 0),
          pickCode: id,
          sha1: text(item?.etag ?? item?.Etag ?? item?.sha1),
          updatedAt: parseTime(
            item?.updateAt
            ?? item?.updatedAt
            ?? item?.UpdateAt
            ?? item?.createAt
            ?? item?.CreateAt,
          ),
          raw: undefined,
        };
      });
    const total = Number.isFinite(rawTotal)
      ? rawTotal
      : (rawItems.length < safeLimit ? safeOffset + items.length : safeOffset + rawItems.length + 1);
    return {
      cid: safeCid,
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
    const body = await this.#apiRequest('/upload/v1/file/mkdir', {
      method: 'POST',
      body: { name: String(name), parentID: numericId(pid) },
      signal,
    });
    const id = body?.dirID ?? body?.dirId ?? body?.fileID ?? body?.fileId;
    if (!id) throw upstreamError('123 云盘新建文件夹成功，但没有返回目录 ID');
    return String(id);
  }

  async rename(id, name, { signal } = {}) {
    await waitForRequestSlot(this.writeIntervalMs, signal);
    await this.#apiRequest('/api/v1/file/name', {
      method: 'PUT',
      body: { fileId: numericId(id), fileName: String(name) },
      signal,
    });
    return true;
  }

  async move(ids, targetCid, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids]).map(numericId).filter(Boolean);
    if (list.length === 0) return true;
    for (let index = 0; index < list.length; index += 100) {
      await waitForRequestSlot(this.writeIntervalMs, signal);
      await this.#apiRequest('/api/v1/file/move', {
        method: 'POST',
        body: {
          fileIDs: list.slice(index, index + 100),
          toParentFileID: numericId(targetCid),
        },
        signal,
      });
    }
    return true;
  }

  async copy(ids, targetCid, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids]).map(numericId).filter(Boolean);
    if (list.length === 0) return true;
    for (const id of list) {
      await waitForRequestSlot(this.writeIntervalMs, signal);
      await this.#apiRequest('/api/v1/file/copy', {
        method: 'POST',
        body: {
          fileId: id,
          targetDirId: numericId(targetCid),
        },
        signal,
      });
    }
    return true;
  }

  async delete(ids, { signal } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids]).map(numericId).filter(Boolean);
    if (list.length === 0) return true;
    for (let index = 0; index < list.length; index += 100) {
      await waitForRequestSlot(this.writeIntervalMs, signal);
      await this.#apiRequest('/api/v1/file/trash', {
        method: 'POST',
        body: { fileIDs: list.slice(index, index + 100) },
        signal,
      });
    }
    return true;
  }

  async uploadFile(filePath, filename, targetCid, userId, { signal, size = 0, onProgress = null } = {}) {
    const name = text(filename).trim();
    if (!name) throw new AppError(400, '123 云盘上传缺少文件名', 'pan123_upload_invalid');
    const statInfo = await stat(filePath);
    const total = Math.max(0, Number(size) || Number(statInfo.size) || 0);
    const md5 = await fileMd5(filePath);
    await waitForRequestSlot(this.writeIntervalMs, signal);
    const created = await this.#apiRequest('/upload/v2/file/create', {
      method: 'POST',
      body: {
        parentFileID: numericId(targetCid),
        filename: name,
        etag: md5,
        size: total,
      },
      signal,
      timeout: 60000,
    });
    const createdFileId = text(created?.fileID ?? created?.fileId);
    if (created?.reuse === true) {
      if (!createdFileId) throw upstreamError('123 云盘秒传成功，但没有返回文件 ID');
      onProgress?.(total);
      return { fileId: createdFileId, pickCode: createdFileId };
    }
    const preuploadID = text(created?.preuploadID ?? created?.preuploadId);
    if (!preuploadID) {
      if (createdFileId) {
        onProgress?.(total);
        return { fileId: createdFileId, pickCode: createdFileId };
      }
      throw upstreamError('123 云盘上传初始化失败：没有返回上传任务 ID');
    }
    let server = pickUploadServer(created?.servers);
    if (!server) {
      const domains = await this.#apiRequest('/upload/v2/file/domain', { signal, timeout: 60000 });
      server = pickUploadServer(Array.isArray(domains) ? domains : (domains?.servers || domains?.domains || []));
    }
    if (!server) throw upstreamError('123 云盘上传初始化失败：没有返回上传服务器');
    let uploadUrl;
    try {
      uploadUrl = new URL('/upload/v2/file/slice', new URL(server).origin).toString();
    } catch {
      throw upstreamError('123 云盘上传服务器地址无效');
    }
    const sliceSize = Number(created?.sliceSize) > 0 ? Number(created.sliceSize) : 10 * 1024 * 1024;
    const blob = await openAsBlob(filePath);
    let offset = 0;
    let sliceNo = 1;
    while (offset < total) {
      const length = Math.min(sliceSize, total - offset);
      const buffer = Buffer.from(await blob.slice(offset, offset + length).arrayBuffer());
      const sliceMD5 = createHash('md5').update(buffer).digest('hex');
      let lastError = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const token = await this.ensureAccessToken({ force: attempt > 0 });
          const form = new FormData();
          form.append('preuploadID', preuploadID);
          form.append('sliceNo', String(sliceNo));
          form.append('sliceMD5', sliceMD5);
          form.append('slice', new Blob([buffer]), name);
          const response = await this.fetchImpl(uploadUrl, {
            method: 'POST',
            headers: {
              Platform: 'open_platform',
              Authorization: `Bearer ${token}`,
              Accept: 'application/json',
              'User-Agent': this.userAgent,
            },
            body: form,
            signal: timeoutSignal(signal, 30 * 60 * 1000),
          });
          const raw = await response.text();
          let payload = {};
          try {
            payload = raw ? JSON.parse(raw) : {};
          } catch {
            throw upstreamError('123 云盘分片上传返回了无法解析的数据');
          }
          if (response.status === 401 && attempt === 0) {
            this.#invalidateToken();
            lastError = errorFromPayload(payload, response.status);
            continue;
          }
          if (!response.ok || Number(payload?.code ?? 0) !== 0) {
            throw errorFromPayload(payload, response.status);
          }
          lastError = null;
          break;
        } catch (error) {
          if (isAbortError(error)) throw error;
          if (error?.name === 'TimeoutError') throw upstreamError('123 云盘分片上传超时，请稍后重试');
          if (error?.status === 401 && attempt === 0) {
            this.#invalidateToken();
            lastError = error;
            continue;
          }
          throw error;
        }
      }
      if (lastError) throw lastError;
      offset += length;
      sliceNo += 1;
      onProgress?.(offset);
    }
    const completed = await this.#apiRequest('/upload/v2/file/upload_complete', {
      method: 'POST',
      body: { preuploadID },
      signal,
      timeout: 120000,
    });
    const fileId = text(completed?.fileID ?? completed?.fileId ?? createdFileId);
    if (!fileId) throw upstreamError('123 云盘上传完成，但没有返回文件 ID');
    onProgress?.(total);
    return { fileId, pickCode: fileId };
  }

  async resolveDownload(pickCode, { signal, force = false } = {}) {    if (!pickCode) throw new AppError(400, '缺少 123 云盘文件 ID');
    const key = String(pickCode);
    const cached = this.downloadCache.get(key);
    if (!force && cached && cached.expiresAt > Date.now()) return cached.value;
    if (!force && this.downloadPending.has(key)) return this.downloadPending.get(key);
    const promise = this.#apiRequest('/api/v1/file/download_info', {
      query: { fileId: key },
      signal,
    })
      .then((data) => {
        const url = text(data?.downloadUrl ?? data?.downloadURL ?? data?.url);
        if (!url) throw upstreamError('123 云盘没有返回下载地址');
        return { url, userAgent: this.userAgent };
      })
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

  async offlineAdd(urls, targetCid = 0, { signal } = {}) {
    const list = (Array.isArray(urls) ? urls : String(urls || '').split(/\r?\n/))
      .map((value) => String(value || '').trim())
      .filter(Boolean);
    if (list.length === 0) throw new AppError(400, '请填写离线下载链接');
    const invalid = list.find((value) => !/^https?:\/\//i.test(value));
    if (invalid) {
      throw new AppError(400, '123 云盘开放平台离线下载仅支持 HTTP / HTTPS 链接', 'pan123_offline_url_invalid');
    }
    const safeTarget = String(targetCid || '0');
    for (const url of list) {
      await waitForRequestSlot(this.writeIntervalMs, signal);
      const body = { url };
      if (safeTarget && safeTarget !== '0') body.dirID = numericId(safeTarget);
      const data = await this.#apiRequest('/api/v1/offline/download', {
        method: 'POST',
        body,
        signal,
        timeout: 60000,
      });
      const taskId = text(data?.taskID ?? data?.taskId ?? data?.task_id);
      if (!taskId) throw upstreamError('123 云盘离线下载任务提交成功，但没有返回任务 ID');
      this.offlineTaskEntries.push({
        id: taskId,
        name: offlineNameFromUrl(url),
        url,
        targetCid: safeTarget,
        addedAt: new Date().toISOString(),
      });
      this.offlineTaskEntries = this.offlineTaskEntries.slice(-100);
      this.onOfflineTasks?.(this.offlineTaskEntries.map((task) => ({ ...task })));
    }
    return true;
  }

  async offlineTasks() {
    return this.offlineTaskEntries.map((task) => ({ ...task }));
  }

  async offlineTaskList(page = 1, { signal } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    if (safePage > 1) return { source: '123', tasks: [] };
    const tasks = [];
    for (const task of this.offlineTaskEntries) {
      let process = {};
      let error = '';
      try {
        await waitForRequestSlot(this.requestIntervalMs, signal);
        process = await this.#apiRequest('/api/v1/offline/download/process', {
          query: { taskID: task.id },
          signal,
          timeout: 30000,
        });
      } catch (requestError) {
        if (isAbortError(requestError)) throw requestError;
        try {
          await waitForRequestSlot(this.requestIntervalMs, signal);
          process = await this.#apiRequest('/api/v1/offline/download/process', {
            method: 'POST',
            body: { taskID: numericId(task.id) },
            signal,
            timeout: 30000,
          });
        } catch (fallbackError) {
          if (isAbortError(fallbackError)) throw fallbackError;
          error = fallbackError.message || requestError.message || '查询离线任务失败';
        }
      }
      const status = number(process?.status, error ? 1 : 0);
      const statusKey = status === 2 ? 'done' : status === 1 ? 'failed' : 'active';
      const statusText = status === 2
        ? '已完成'
        : status === 1
          ? '下载失败'
          : status === 3
            ? '重试中'
            : '下载中';
      const percent = status === 2
        ? 100
        : Math.max(0, Math.min(100, number(process?.process ?? process?.progress, 0)));
      tasks.push({
        id: task.id,
        name: task.name,
        statusKey,
        statusText,
        rawStatus: status,
        percent: Math.round(percent * 10) / 10,
        size: 0,
        rate: 0,
        savePath: '',
        saveCid: task.targetCid,
        url: task.url,
        error: error || (status === 1 ? '下载失败' : ''),
        addedAt: task.addedAt || null,
        updatedAt: null,
        source: '123',
      });
    }
    return { source: '123', tasks };
  }
}

export function normalize123Credentials(input = {}) {
  const clientId = text(input.clientId || input.clientID).trim();
  const clientSecret = text(input.clientSecret).trim();
  const accessToken = text(input.accessToken || input.access_token).trim();
  return { clientId, clientSecret, accessToken };
}

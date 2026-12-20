import http from 'node:http';
import https from 'node:https';
import { AppError, upstreamError } from './errors.js';

function normalizeEmbyUrl(value) {
  let url;
  try {
    url = new URL(String(value || '').trim());
  } catch {
    throw new AppError(400, 'Emby 地址格式不正确', 'invalid_emby_url');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError(400, 'Emby 地址只支持 http 或 https', 'invalid_emby_url');
  }
  url.hash = '';
  url.search = '';
  return url.toString().replace(/\/$/, '');
}

function requestEmby(url, { method = 'GET', timeout = 15000, skipTlsVerify = false } = {}) {
  const target = new URL(url);
  const transport = target.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.request(
      target,
      {
        method,
        headers: { Accept: 'application/json' },
        rejectUnauthorized: !skipTlsVerify,
      },
      (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');
          let data = null;
          if (body) {
            try {
              data = JSON.parse(body);
            } catch {
              data = null;
            }
          }
          resolve({ status: response.statusCode || 0, data, body });
        });
      },
    );
    request.setTimeout(timeout, () => {
      request.destroy(new Error('timeout'));
    });
    request.on('error', (error) => {
      if (error.message === 'timeout') reject(upstreamError('连接 Emby 超时，请检查地址和网络'));
      else reject(upstreamError(`无法连接 Emby：${error.message || '网络错误'}`));
    });
    request.end();
  });
}

function embyApiBase(base) {
  const parsed = new URL(base);
  const pathname = parsed.pathname.replace(/\/+$/, '');
  const suffix = pathname.endsWith('/emby') ? pathname : `${pathname}/emby`;
  return `${parsed.origin}${suffix}`;
}

export async function testEmby({ url, apiKey, skipTlsVerify = false }) {
  const base = normalizeEmbyUrl(url);
  if (!apiKey) throw new AppError(400, '请填写 Emby API Key', 'missing_emby_key');
  const target = new URL(`${embyApiBase(base)}/System/Info`);
  target.searchParams.set('api_key', apiKey);
  const response = await requestEmby(target, { skipTlsVerify });
  if (response.status === 401 || response.status === 403) {
    throw new AppError(400, 'Emby API Key 无效或权限不足', 'invalid_emby_key');
  }
  if (response.status < 200 || response.status >= 300) {
    throw upstreamError(`Emby 返回 HTTP ${response.status}`);
  }
  return {
    serverName: response.data?.ServerName || response.data?.serverName || 'Emby',
    version: response.data?.Version || response.data?.version || '',
  };
}

export async function refreshEmby({ url, apiKey, skipTlsVerify = false }) {
  const base = normalizeEmbyUrl(url);
  if (!apiKey) throw new AppError(400, '请先在设置中填写 Emby API Key', 'missing_emby_key');
  const target = new URL(`${embyApiBase(base)}/Library/Refresh`);
  target.searchParams.set('api_key', apiKey);
  const response = await requestEmby(target, { method: 'POST', skipTlsVerify, timeout: 20000 });
  if (response.status === 401 || response.status === 403) {
    throw new AppError(400, 'Emby API Key 无效或权限不足', 'invalid_emby_key');
  }
  if (response.status !== 204 && (response.status < 200 || response.status >= 300)) {
    throw upstreamError(`Emby 刷新接口返回 HTTP ${response.status}`);
  }
  return { ok: true };
}

export async function listEmbyLibraries({ url, apiKey, skipTlsVerify = false }) {
  const base = normalizeEmbyUrl(url);
  if (!apiKey) throw new AppError(400, '请先在设置中填写 Emby API Key', 'missing_emby_key');
  const target = new URL(`${embyApiBase(base)}/Library/VirtualFolders`);
  target.searchParams.set('api_key', apiKey);
  const response = await requestEmby(target, { skipTlsVerify, timeout: 20000 });
  if (response.status === 401 || response.status === 403) {
    throw new AppError(400, 'Emby API Key 无效或权限不足', 'invalid_emby_key');
  }
  if (response.status < 200 || response.status >= 300) {
    throw upstreamError(`Emby 媒体库接口返回 HTTP ${response.status}`);
  }
  const items = Array.isArray(response.data) ? response.data : [];
  return items
    .map((item) => ({
      id: String(item.ItemId || item.Id || item.itemId || item.id || ''),
      name: String(item.Name || item.name || ''),
      collectionType: String(item.CollectionType || item.collectionType || ''),
      locations: Array.isArray(item.Locations) ? item.Locations.map(String) : [],
    }))
    .filter((item) => item.id && item.name);
}

export async function refreshEmbyLibrary({ url, apiKey, libraryId, skipTlsVerify = false }) {
  const base = normalizeEmbyUrl(url);
  if (!apiKey) throw new AppError(400, '请先在设置中填写 Emby API Key', 'missing_emby_key');
  const id = String(libraryId || '').trim();
  if (!id) throw new AppError(400, '请选择要刷新的 Emby 媒体库', 'missing_emby_library');
  const target = new URL(`${embyApiBase(base)}/Items/${encodeURIComponent(id)}/Refresh`);
  target.searchParams.set('Recursive', 'true');
  target.searchParams.set('MetadataRefreshMode', 'Default');
  target.searchParams.set('ImageRefreshMode', 'Default');
  target.searchParams.set('ReplaceAllImages', 'false');
  target.searchParams.set('ReplaceAllMetadata', 'false');
  target.searchParams.set('api_key', apiKey);
  const response = await requestEmby(target, { method: 'POST', skipTlsVerify, timeout: 20000 });
  if (response.status === 401 || response.status === 403) {
    throw new AppError(400, 'Emby API Key 无效或权限不足', 'invalid_emby_key');
  }
  if (response.status !== 204 && (response.status < 200 || response.status >= 300)) {
    throw upstreamError(`Emby 媒体库刷新接口返回 HTTP ${response.status}`);
  }
  return { ok: true };
}

import crypto from 'node:crypto';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';
import zlib from 'node:zlib';
import { AppError, badRequest, conflict, notFound } from './errors.js';
import {
  accountHasCredentials,
  accountTokenSaver,
  createPanClient,
  isPanItemId,
  panOptionsForAccount,
} from './providers.js';
import { refreshEmby } from './emby.js';
import { computeNextRun } from './schedule.js';
import { AV_PREFIXES, normalizeAvPrefixes } from './av-prefixes.js';
import { safeSegment } from './strm.js';

const PLAN_TTL_MS = 30 * 60 * 1000;
const MAX_ITEMS = 120;
const MAX_AI_CALLS = 8;
const TV_RE = /(?:^|[\s._-])(?:S\d{1,2}(?:E\d{1,3})?|Season[\s._-]*\d+|EP?\d{1,3}|第[一二三四五六七八九十\d]+季)(?:$|[\s._-])/i;
const RELEASE_TAGS = new Set([
  '2160p', '1080p', '720p', '480p', '4k', '8k', 'bluray', 'blu-ray', 'webdl', 'web-dl',
  'webrip', 'hdtv', 'remux', 'hevc', 'avc', 'x264', 'x265', 'h264', 'h265', '10bit',
  '8bit', 'hdr', 'hdr10', 'dolby', 'vision', 'dv', 'atmos', 'dts', 'dts-hd', 'truehd',
  'aac', 'ac3', 'ddp', 'dd', 'proper', 'repack', 'extended', 'remastered', 'nf', 'amzn',
  'dsnp', 'hmax', 'max', 'web', 'hq', '3d', 'uhd',
]);

const tmdbCache = new Map();
const aiCache = new Map();
function tmdbCacheTtl(value) {
  return value ? 10 * 60_000 : 30_000;
}
let tmdbTail = Promise.resolve();
let lastTmdbAt = 0;

function sourceLabel(source) {
  if (source === 'ai') return 'AI';
  if (source === 'tmdb') return 'TMDB';
  if (source === 'av') return 'AV';
  if (source === 'av-ai') return 'AV-AI';
  return '本地';
}

function isStandardSkippedReason(reason) {
  return /符合规范，无需整理|目标文件夹内已存在同名视频，无需整理|已保留的版本文件夹|已保留的版本文件/.test(String(reason || ''));
}

function unorganizedCategory(item) {
  const reason = String(item?.reason || '');
  if (/没有视频/.test(reason)) return 'no-video';
  if (/目标文件夹.*已存在/.test(reason)) return 'target-exists';
  if (/重复/.test(reason) || item?.duplicate) return 'duplicate';
  if (/无法识别|未识别|没有识别/.test(reason) || item?.manual) return 'unrecognized';
  return 'other';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function tmdbThrottle(intervalMs) {
  if (!intervalMs || intervalMs <= 0) return;
  let release;
  const previous = tmdbTail;
  tmdbTail = new Promise((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    const wait = lastTmdbAt + intervalMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastTmdbAt = Date.now();
  } finally {
    release();
  }
}

export { computeNextRun };

function proxyAuthorization(settings) {
  if (!settings.tmdbProxyUsername && !settings.tmdbProxyPassword) return '';
  return `Proxy-Authorization: Basic ${Buffer.from(`${settings.tmdbProxyUsername}:${settings.tmdbProxyPassword}`).toString('base64')}\r\n`;
}

function decodeChunked(buffer) {
  const chunks = [];
  let offset = 0;
  while (true) {
    const lineEnd = buffer.indexOf('\r\n', offset);
    if (lineEnd < 0) return null;
    const size = parseInt(buffer.subarray(offset, lineEnd).toString('ascii'), 16);
    if (!Number.isFinite(size)) return null;
    offset = lineEnd + 2;
    if (size === 0) return Buffer.concat(chunks);
    if (buffer.length < offset + size + 2) return null;
    chunks.push(buffer.subarray(offset, offset + size));
    offset += size + 2;
  }
}

function decodeBody(buffer, headers) {
  const encoding = String(headers['content-encoding'] || '').toLowerCase();
  try {
    if (encoding.includes('gzip')) return zlib.gunzipSync(buffer);
    if (encoding.includes('deflate')) return zlib.inflateSync(buffer);
    if (encoding.includes('br')) return zlib.brotliDecompressSync(buffer);
  } catch {
    return buffer;
  }
  return buffer;
}

function rawHttpsResponse(tlsSocket, url, timeout, accept = 'application/json', requestOptions = {}) {
  return new Promise((resolve, reject) => {
    let buffer = Buffer.alloc(0);
    let headers = null;
    let statusCode = 0;
    let finished = false;
    let timer;
    const fail = (error) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      tlsSocket.destroy();
      reject(error);
    };
    const complete = () => {
      if (finished) return;
      let body;
      if (String(headers['transfer-encoding'] || '').toLowerCase().includes('chunked')) {
        body = decodeChunked(buffer);
        if (!body) return;
      } else if (headers['content-length'] !== undefined) {
        const length = Number(headers['content-length']);
        if (!Number.isFinite(length) || buffer.length < length) return;
        body = buffer.subarray(0, length);
      } else {
        return;
      }
      finished = true;
      clearTimeout(timer);
      tlsSocket.end();
      resolve({ status: statusCode, headers, body: decodeBody(body, headers) });
    };
    const onData = (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (!headers) {
        const marker = buffer.indexOf('\r\n\r\n');
        if (marker < 0) return;
        const head = buffer.subarray(0, marker).toString('latin1');
        buffer = buffer.subarray(marker + 4);
        const lines = head.split('\r\n');
        statusCode = Number(lines[0].split(' ')[1]);
        const redirect = requestOptions.allowRedirects !== false && statusCode >= 300 && statusCode < 400;
        if ((statusCode < 200 || statusCode >= 300) && !redirect) {
          fail(new Error(`HTTP ${statusCode}`));
          return;
        }
        headers = {};
        for (const line of lines.slice(1)) {
          const index = line.indexOf(':');
          if (index <= 0) continue;
          const name = line.slice(0, index).trim().toLowerCase();
          const value = line.slice(index + 1).trim();
          if (name === 'set-cookie') {
            if (!Array.isArray(headers[name])) headers[name] = [];
            headers[name].push(value);
          } else {
            headers[name] = value;
          }
        }
        if (redirect) {
          finished = true;
          clearTimeout(timer);
          tlsSocket.end();
          resolve({ status: statusCode, headers, body: Buffer.alloc(0) });
          return;
        }
      }
      complete();
    };
    tlsSocket.on('data', onData);
    tlsSocket.once('error', fail);
    tlsSocket.once('close', () => {
      if (!finished && headers) complete();
      if (!finished) fail(new Error('TMDB 代理连接提前关闭'));
    });
    timer = setTimeout(() => fail(new Error('TMDB 代理请求超时')), timeout);
    timer.unref?.();
    const method = String(requestOptions.method || 'GET').toUpperCase();
    const bodyText = requestOptions.body === undefined || requestOptions.body === null
      ? ''
      : String(requestOptions.body);
    const requestHeaders = {
      Host: url.host,
      Accept: accept,
      'Accept-Encoding': 'identity',
      Connection: 'close',
      ...(requestOptions.headers || {}),
    };
    if (bodyText) requestHeaders['Content-Length'] = String(Buffer.byteLength(bodyText));
    const headLines = [`${method} ${url.pathname}${url.search} HTTP/1.1`];
    for (const [key, value] of Object.entries(requestHeaders)) {
      if (value === undefined || value === null || value === '') continue;
      headLines.push(`${key}: ${String(value).replace(/[\r\n]+/g, ' ')}`);
    }
    tlsSocket.write(`${headLines.join('\r\n')}\r\n\r\n${bodyText}`);
  });
}

function mergeProxyCookies(existing, setCookies) {
  const map = new Map();
  for (const part of String(existing || '').split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    map.set(part.slice(0, index).trim(), part.slice(index + 1).trim());
  }
  for (const raw of Array.isArray(setCookies) ? setCookies : (setCookies ? [setCookies] : [])) {
    const first = String(raw).split(';')[0];
    const index = first.indexOf('=');
    if (index <= 0) continue;
    const name = first.slice(0, index).trim();
    const value = first.slice(index + 1).trim();
    if (!value || /max-age=0/i.test(String(raw))) map.delete(name);
    else map.set(name, value);
  }
  return [...map].map(([name, value]) => `${name}=${value}`).join('; ');
}

export function requestViaHttpProxy(url, settings, timeout = 20000, asJson = true, requestOptions = {}) {
  const redirectsLeft = Number.isFinite(Number(requestOptions.redirects))
    ? Math.max(0, Number(requestOptions.redirects))
    : 5;
  return new Promise((resolve, reject) => {
    let settled = false;
    let proxySocket;
    let timer;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      proxySocket?.destroy();
      reject(error);
    };
    try {
      const proxy = new URL(settings.tmdbProxyUrl);
      if (proxy.protocol !== 'http:') throw new Error('目前仅支持 HTTP 代理');
      const targetPort = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
      proxySocket = net.connect(Number(proxy.port) || 80, proxy.hostname);
      timer = setTimeout(() => fail(new Error('TMDB 代理连接超时')), timeout);
      timer.unref?.();

      proxySocket.once('error', fail);
      proxySocket.once('close', () => {
        if (!settled) fail(new Error('TMDB 代理连接已关闭'));
      });
      proxySocket.once('connect', () => {
        proxySocket.write(
          `CONNECT ${url.hostname}:${targetPort} HTTP/1.1\r\nHost: ${url.hostname}:${targetPort}\r\nProxy-Connection: Keep-Alive\r\n${proxyAuthorization(settings)}\r\n`,
        );
      });

      let buffer = Buffer.alloc(0);
      const onData = (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        const marker = buffer.indexOf('\r\n\r\n');
        if (marker < 0) return;
        proxySocket.off('data', onData);
        const head = buffer.subarray(0, marker).toString('latin1');
        if (!/^HTTP\/1\.[01]\s+200/i.test(head)) {
          clearTimeout(timer);
          fail(new Error(`TMDB 代理 CONNECT 失败：${head.split('\r\n')[0]}`));
          return;
        }
        if (url.protocol !== 'https:') {
          clearTimeout(timer);
          fail(new Error('TMDB 代理目前只支持 HTTPS 目标'));
          return;
        }
        const tlsSocket = tls.connect({
          socket: proxySocket,
          servername: url.hostname,
          rejectUnauthorized: true,
        });
        tlsSocket.once('error', fail);
        tlsSocket.once('secureConnect', () => {
          clearTimeout(timer);
          rawHttpsResponse(
            tlsSocket,
            url,
            timeout,
            asJson ? 'application/json' : 'image/*, */*',
            requestOptions,
          ).then((response) => {
            if (settled) return;
            if (response.status >= 300 && response.status < 400) {
              const location = response.headers?.location;
              if (!location || redirectsLeft <= 0 || requestOptions.allowRedirects === false) {
                fail(new Error(`HTTP ${response.status}`));
                return;
              }
              settled = true;
              clearTimeout(timer);
              proxySocket?.destroy();
              const nextUrl = new URL(location, url);
              const method = String(requestOptions.method || 'GET').toUpperCase();
              const nextOptions = {
                ...requestOptions,
                redirects: redirectsLeft - 1,
              };
              const setCookies = response.headers?.['set-cookie'];
              if (setCookies) {
                const nextHeaders = { ...(nextOptions.headers || {}) };
                const cookie = mergeProxyCookies(
                  nextHeaders.Cookie || nextHeaders.cookie || '',
                  setCookies,
                );
                delete nextHeaders.cookie;
                nextHeaders.Cookie = cookie;
                nextOptions.headers = nextHeaders;
              }
              if (response.status === 303 || ((response.status === 301 || response.status === 302) && method === 'POST')) {
                nextOptions.method = 'GET';
                nextOptions.body = '';
                if (nextOptions.headers) {
                  nextOptions.headers = { ...nextOptions.headers };
                  delete nextOptions.headers['Content-Type'];
                  delete nextOptions.headers['content-type'];
                }
              }
              requestViaHttpProxy(nextUrl, settings, timeout, asJson, nextOptions)
                .then(resolve, reject);
              return;
            }
            settled = true;
            resolve(asJson ? JSON.parse(response.body.toString('utf8')) : response);
          }).catch(fail);
        });
      };
      proxySocket.on('data', onData);
    } catch (error) {
      fail(error);
    }
  });
}

export async function tmdbRequestJson(settings, pathname, params, timeout = 20000) {
  const base = new URL(settings.tmdbApiBase || 'https://api.themoviedb.org');
  const url = new URL(pathname, base.origin);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  const retryable = (error) => {
    const message = String(error?.message || '');
    if (/HTTP 429|HTTP 5\d\d/.test(message)) return true;
    if (/HTTP 4\d\d/.test(message)) return false;
    return true;
  };
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await tmdbThrottle(settings.tmdbRequestIntervalMs);
    try {
      if (settings.tmdbProxyEnabled && settings.tmdbProxyUrl) {
        return await requestViaHttpProxy(url, settings, timeout);
      }
      return await fetchJson(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      lastError = error;
      if (attempt >= 2 || !retryable(error)) throw error;
      await sleep(500 * (attempt + 1));
    }
  }
  throw lastError;
}

function normalizeSpaces(value) {
  return String(value || '')
    .replace(/[._]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeTitle(value) {
  return normalizeSpaces(value)
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[-–—\s]+|[-–—\s]+$/g, '')
    .trim();
}

function normalizeTitleForMatch(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function titlesMatch(localTitle, ...candidates) {
  const local = normalizeTitleForMatch(localTitle);
  if (!local) return false;
  return candidates.filter(Boolean).some((candidate) => {
    const other = normalizeTitleForMatch(candidate);
    if (!other || other.length < 2) return false;
    return local === other || local.includes(other) || other.includes(local);
  });
}

function yearsCompatible(a, b) {
  if (!a || !b) return true;
  return Math.abs(Number(a) - Number(b)) <= 1;
}

function titleContainsYear(title, year) {
  return Boolean(year) && String(title || '').includes(String(year));
}

function pickTmdbResult(results, { title, year, mediaType = 'movie' }) {
  const list = Array.isArray(results) ? results : [];
  const titleOf = (item) => (mediaType === 'tv' ? item.name : item.title) || '';
  const originalOf = (item) => (mediaType === 'tv' ? item.original_name : item.original_title) || '';
  const yearOf = (item) => Number(String((mediaType === 'tv' ? item.first_air_date : item.release_date) || '').slice(0, 4)) || null;
  const matched = list.filter((item) => titlesMatch(title, titleOf(item), originalOf(item)));
  if (year) {
    const exact = matched.find((item) => yearOf(item) === Number(year));
    if (exact) return exact;
    const near = matched.find((item) => yearsCompatible(year, yearOf(item)));
    if (near) return near;
    if (titleContainsYear(title, year)) {
      const normalizedTitle = normalizeTitleForMatch(title);
      const exactTitle = matched.find((item) => (
        normalizeTitleForMatch(titleOf(item)) === normalizedTitle
        || normalizeTitleForMatch(originalOf(item)) === normalizedTitle
      ));
      if (exactTitle) return exactTitle;
    }
    return null;
  }
  return matched[0] || list[0] || null;
}

async function tmdbAlternativeTitles({ id, mediaType = 'movie', apiKey, settings }) {
  if (!apiKey || !id) return [];
  const key = `alternative:${String(apiKey).slice(-8)}:${mediaType}:${id}`;
  const cached = tmdbCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const pathname = mediaType === 'tv'
    ? `/3/tv/${encodeURIComponent(id)}/alternative_titles`
    : `/3/movie/${encodeURIComponent(id)}/alternative_titles`;
  let value = [];
  let fetched = false;
  for (let attempt = 0; attempt < 2 && !fetched; attempt += 1) {
    try {
      const data = await tmdbRequestJson(settings, pathname, { api_key: apiKey }, 12000);
      const entries = mediaType === 'tv'
        ? (Array.isArray(data?.results) ? data.results : [])
        : (Array.isArray(data?.titles) ? data.titles : []);
      value = [...new Set(entries
        .map((entry) => entry?.title || entry?.name || '')
        .filter(Boolean))];
      fetched = true;
    } catch {
      if (attempt === 0) await sleep(350);
    }
  }
  if (!fetched) return [];
  tmdbCache.set(key, { value, expiresAt: Date.now() + tmdbCacheTtl(value) });
  if (tmdbCache.size > 500) tmdbCache.delete(tmdbCache.keys().next().value);
  return value;
}

async function pickTmdbResultWithAlternatives(results, { title, year, mediaType = 'movie', apiKey, settings }) {
  const list = Array.isArray(results) ? results : [];
  const direct = pickTmdbResult(list, { title, year, mediaType });
  if (direct) return direct;
  const yearOf = (item) => Number(String((mediaType === 'tv' ? item.first_air_date : item.release_date) || '').slice(0, 4)) || null;
  const exactYear = year ? list.filter((item) => yearOf(item) === Number(year)) : [];
  const compatible = year
    ? list.filter((item) => !exactYear.includes(item) && yearsCompatible(year, yearOf(item)))
    : list;
  const candidates = [...new Set([...exactYear, ...compatible])].slice(0, 5);
  for (const item of candidates) {
    const titles = await tmdbAlternativeTitles({
      id: item.id,
      mediaType,
      apiKey,
      settings,
    });
    if (titlesMatch(title, ...titles)) return item;
  }
  return null;
}

export function parseMediaName(rawName, { isFolder = false } = {}) {
  let base = String(rawName || '').normalize('NFC').trim();
  if (!base) return { title: '', year: null, tmdbId: null, tv: false };
  if (!isFolder) {
    const ext = path.extname(base);
    if (/^\.[a-z0-9]{1,6}$/i.test(ext)) base = base.slice(0, -ext.length);
  }
  base = base
    .replace(/\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:com|net|org|cc|tv|me|cn|hk|tw|jp|kr|uk|de|fr|ru|in|co|la|ws|biz|app|site|online|fun|link|live|pro|asia|mobi|name|us|ca|au|xyz|top|vip|club|info|io)\b/gi, ' ')
    .replace(/^(?:hk|tw|jp|kr|us|cn|mo|sg)(?=[\u4e00-\u9fff])/i, ' ')
    .replace(/(?:中文字幕|中英字幕|简繁字幕|简体字幕|繁体中文字幕|中字|国语|粤语|双语|简繁|高清|超清|蓝光|下载|迅雷|磁力|电影天堂|无水印)/gi, ' ')
    .replace(/(?:全集|合集|全\d+集|完结|TV版|剧集)/gi, ' ');
  const tv = TV_RE.test(base);

  let tmdbId = null;
  const tmdbPatterns = [
    /[{\[]\s*tmdb(?:id)?[\s._:=#-]*(\d+)\s*[}\]]/i,
    /\btmdb(?:id)?[\s._:=#-]*(\d+)\b/i,
  ];
  for (const pattern of tmdbPatterns) {
    const match = base.match(pattern);
    if (match) {
      tmdbId = match[1];
      base = base.replace(match[0], ' ');
      break;
    }
  }

  base = base
    .replace(/\b(?:season|s)[\s._-]*\d{1,2}(?:[\s._-]*e\d{1,3})?\b/gi, ' ')
    .replace(/\b(?:ep|e)[\s._-]*\d{1,3}\b/gi, ' ')
    .replace(/第\s*[零〇一二两三四五六七八九十\d]{1,3}\s*季/g, ' ')
    .replace(/第\s*[零〇一二两三四五六七八九十\d]{1,3}\s*[集话]/g, ' ')
    .replace(/[-–—]{2,}/g, ' ');

  const yearMatches = [...base.matchAll(/(?:^|[\s._([-])((?:19|20)\d{2})(?=$|[\s._)\]}-])/g)];
  let year = null;
  if (yearMatches.length > 0) {
    year = Number(yearMatches[yearMatches.length - 1][1]);
    const index = yearMatches[yearMatches.length - 1].index + yearMatches[yearMatches.length - 1][0].indexOf(yearMatches[yearMatches.length - 1][1]);
    base = base.slice(0, index).replace(/[\s._([【-]+$/, '');
  }

  base = base
    .replace(/^[\[(【][^\])】]{1,60}[\])】]\s*/, '')
    .replace(/[\[(【][^\])】]{0,80}[\])】]\s*$/, '')
    .replace(/\s*-\s*[A-Za-z0-9@._-]{2,30}$/, '');
  const tokens = normalizeSpaces(base).split(' ').filter(Boolean);
  const titleTokens = [];
  for (const token of tokens) {
    if (!year && RELEASE_TAGS.has(token.toLowerCase())) break;
    if (RELEASE_TAGS.has(token.toLowerCase())) break;
    titleTokens.push(token);
  }
  const title = sanitizeTitle(titleTokens.join(' '));
  return { title, year, tmdbId, tv };
}

export function buildTargetName({ title, year, tmdbId }) {
  const cleanTitle = sanitizeTitle(title);
  if (!cleanTitle || !year || !tmdbId) return null;
  return `${cleanTitle} (${year}) {tmdb-${tmdbId}}`;
}

function canonicalTargetName(value) {
  const raw = String(value || '').trim();
  const parsed = parseMediaName(raw, { isFolder: true });
  const target = buildTargetName(parsed);
  return target && target === raw ? { ...parsed, target } : null;
}

function canonicalVideoTarget(filename) {
  const ext = path.extname(String(filename || ''));
  const target = canonicalTargetName(path.basename(String(filename || ''), ext));
  return target ? { ...target, ext } : null;
}

export function seasonFolderName(season) {
  const number = Number(season);
  const normalized = Number.isFinite(number) && number >= 0 ? Math.floor(number) : 1;
  return `Season ${String(normalized).padStart(2, '0')}`;
}

export function episodeFileName(seriesFolder, season, episode, ext = '') {
  const number = Number(season);
  const normalizedSeason = Number.isFinite(number) && number >= 0 ? Math.floor(number) : 1;
  const seasonCode = String(normalizedSeason).padStart(2, '0');
  const episodeCode = String(Math.max(1, Number(episode) || 1)).padStart(2, '0');
  return `${seriesFolder} S${seasonCode}E${episodeCode}${ext}`;
}

function recoverVersionedEpisodeSequence(videos, folderName) {
  if (!Array.isArray(videos) || videos.length < 2) return null;
  const folder = String(folderName || '').trim();
  if (!folder) return null;
  const prefix = `${folder} - `;
  const prefixLower = prefix.toLowerCase();
  const entries = [];
  let label = '';
  for (const video of videos) {
    const ext = path.extname(video.name || '');
    const stem = path.basename(video.name || '', ext);
    if (!stem.toLowerCase().startsWith(prefixLower)) return null;
    const suffix = stem.slice(prefix.length).trim();
    if (!suffix) return null;
    const numbered = suffix.match(/^(.*?)\s*\((\d+)\)$/);
    const base = (numbered ? numbered[1] : suffix).trim();
    const index = numbered ? Number(numbered[2]) : 1;
    if (!base || !Number.isInteger(index) || index < 1) return null;
    if (!label) label = base.toLowerCase();
    if (base.toLowerCase() !== label) return null;
    entries.push({ video, index });
  }
  entries.sort((left, right) => left.index - right.index);
  if (entries.some((entry, index) => entry.index !== index + 1)) return null;
  return entries;
}

function isVersionedEpisodeName(name, targetStem) {
  const ext = path.extname(String(name || ''));
  const stem = path.basename(String(name || ''), ext);
  return stem.toLowerCase().startsWith(`${String(targetStem || '').toLowerCase()} - `);
}

const CHINESE_DIGITS = {
  零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
};

function parseChineseNumber(value) {
  const text = String(value || '').trim();
  if (/^\d+$/.test(text)) return Number(text);
  if (!text || !/^[零〇一二两三四五六七八九十]+$/.test(text)) return null;
  if (text === '十') return 10;
  if (text.startsWith('十')) return 10 + (CHINESE_DIGITS[text[1]] || 0);
  if (text.endsWith('十')) return (CHINESE_DIGITS[text[0]] || 0) * 10;
  if (text.includes('十')) {
    const [left, right] = text.split('十');
    return (CHINESE_DIGITS[left] || 0) * 10 + (CHINESE_DIGITS[right] || 0);
  }
  return CHINESE_DIGITS[text] ?? null;
}

export function parseSeasonText(value) {
  const text = String(value || '').normalize('NFC');
  if (/^specials?$/i.test(text.trim())) return 0;
  let match = text.match(/season[\s._-]*0*(\d{1,2})/i);
  if (match) return Number(match[1]);
  match = text.match(/(?:^|[\s._-])s0*(\d{1,2})(?=$|[\s._-])/i);
  if (match) return Number(match[1]);
  match = text.match(/第\s*([零〇一二两三四五六七八九十\d]{1,3})\s*季/);
  if (match) return parseChineseNumber(match[1]);
  return null;
}

/**
 * 从剧集文件名/父目录推断季和集。返回 null 表示不像单集视频。
 */
export function parseEpisodeInfo(rawName, parentNames = [], { loose = false } = {}) {
  let base = String(rawName || '').normalize('NFC').trim();
  if (!base) return null;
  const ext = path.extname(base);
  if (/^\.[a-z0-9]{1,6}$/i.test(ext)) base = base.slice(0, -ext.length);
  const normalized = base.replace(/[._]+/g, ' ');

  const direct = normalized.match(/\bS(\d{1,2})[\s._-]*E(\d{1,3})\b/i)
    || normalized.match(/(?:^|[\s._-])S(\d{1,2})E(\d{1,3})(?=$|[\s._-])/i);
  if (direct) {
    return {
      season: Number(direct[1]),
      episode: Number(direct[2]),
      explicitSeason: true,
    };
  }

  const cross = normalized.match(/(?:^|[\s._-])(\d{1,2})x(\d{1,3})(?=$|[\s._-])/i);
  if (cross) {
    return {
      season: Number(cross[1]),
      episode: Number(cross[2]),
      explicitSeason: true,
    };
  }

  let season = null;
  for (let index = parentNames.length - 1; index >= 0; index -= 1) {
    const parsed = parseSeasonText(parentNames[index]);
    if (parsed !== null) {
      season = parsed;
      break;
    }
  }

  let episode = null;
  const patterns = [
    /(?:^|[\s._-])[Ee][Pp]?[\s._-]*(\d{1,3})(?=$|[\s._-])/,
    /第\s*([零〇一二两三四五六七八九十\d]{1,3})\s*[集话]/,
    /[\[\(【]\s*(\d{1,3})\s*[\]\)】]/,
  ];
  for (const pattern of patterns) {
    const match = normalized.match(pattern);
    if (match) {
      const value = /^\d+$/.test(match[1]) ? Number(match[1]) : parseChineseNumber(match[1]);
      if (Number.isInteger(value) && value > 0 && value < 1000) {
        episode = value;
        break;
      }
    }
  }

  if (episode === null && (loose || season !== null)) {
    const tagged = normalized.match(/(?:^|[\s._-])(\d{1,3})(?=[\s._-]+(?:2160p|1080p|720p|480p|4k|web[- ]?dl|bluray|blu-ray|hdtv|remux)\b)/i);
    if (tagged) {
      const value = Number(tagged[1]);
      const isYear = value >= 1900 && value <= 2099;
      if (value > 0 && value < 1000 && !isYear) episode = value;
    }
  }

  if (episode === null && (loose || season !== null)) {
    const match = normalized.match(/(?:^|[\s._-])(\d{1,3})(?:\s*v\d)?$/i);
    if (match) {
      const value = Number(match[1]);
      const isYear = value >= 1900 && value <= 2099;
      const isResolution = [480, 576, 720, 1080, 2160].includes(value);
      if (value > 0 && value < 1000 && !isYear && !isResolution) episode = value;
    }
  }

  if (episode === null) return null;
  return {
    season: season ?? 1,
    episode,
    explicitSeason: season !== null,
  };
}

export function versionSuffix(filename) {
  const name = String(filename || '');
  const lower = name.toLowerCase();
  const tags = [];
  if (/(?:2160p|4k|uhd)/i.test(lower)) tags.push('2160P');
  else if (/1080p/i.test(lower)) tags.push('1080P');
  else if (/720p/i.test(lower)) tags.push('720P');
  else if (/480p/i.test(lower)) tags.push('480P');
  if (/remux/i.test(lower)) tags.push('REMUX');
  else if (/blu-?ray/i.test(lower)) tags.push('BluRay');
  else if (/web-?dl/i.test(lower)) tags.push('WEB-DL');
  if (/hdr10|hdr/i.test(lower)) tags.push('HDR');
  if (/dolby.?vision|dovi|\bdv\b/i.test(lower)) tags.push('DV');
  if (/导演剪辑|director.?s.?cut/i.test(lower)) tags.push('导演剪辑版');
  else if (/加长|extended/i.test(lower)) tags.push('加长版');
  if (tags.length === 0) return '版本2';
  return [...new Set(tags)].slice(0, 3).join(' ');
}

const MOVIE_SIDECAR_EXTENSIONS = new Set([
  '.nfo', '.srt', '.ass', '.ssa', '.vtt', '.sub', '.idx', '.sup', '.smi',
]);

const VERSION_QUALITY_RE = /(?:2160p|4k|uhd|1080p|720p|480p|remux|blu-?ray|web-?dl|webrip|hdr|dolby|hevc|avc|x264|x265|h\.?264|h\.?265|dts|truehd|atmos|aac|ddp|ac3|10bit)/i;

function sanitizeVersionLabel(value) {
  return String(value || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/[\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[-–—\s]+|[-–—\s]+$/g, '')
    .trim()
    .slice(0, 80);
}

export function movieVersionLabel(filename, targetFolder) {
  const ext = path.extname(String(filename || ''));
  const stem = path.basename(String(filename || ''), ext);
  const target = String(targetFolder || '');
  if (target && stem.toLowerCase().startsWith(`${target.toLowerCase()} - `)) {
    const direct = sanitizeVersionLabel(stem.slice(target.length + 3));
    if (direct) return direct;
  }
  const brackets = [...stem.matchAll(/\[([^\]]+)\]/g)]
    .map((match) => sanitizeVersionLabel(match[1]))
    .filter(Boolean);
  for (let index = brackets.length - 1; index >= 0; index -= 1) {
    if (VERSION_QUALITY_RE.test(brackets[index])) return brackets[index];
  }
  const dash = stem.match(/\s[-–—]\s(.+)$/);
  if (dash && VERSION_QUALITY_RE.test(dash[1])) {
    const label = sanitizeVersionLabel(dash[1]);
    if (label) return label;
  }
  return sanitizeVersionLabel(versionSuffix(filename)) || '版本2';
}

/**
 * 为同一电影文件夹里的多个版本生成唯一命名。
 * Emby 用 “影片名 - 版本描述” 识别同一电影的多版本。
 */
export function planMovieVersionFiles(children, targetFolder, isVideo) {
  const videos = (Array.isArray(children) ? children : [])
    .filter((item) => !item.isDir && isVideo(item.name))
    .sort((left, right) => String(left.name).localeCompare(String(right.name), 'zh-CN'));
  if (videos.length <= 1) return null;
  const sidecars = (Array.isArray(children) ? children : [])
    .filter((item) => {
      if (item.isDir || isVideo(item.name)) return false;
      return MOVIE_SIDECAR_EXTENSIONS.has(path.extname(item.name).toLowerCase());
    });
  const videoStems = new Map(videos.map((video) => [
    String(video.id),
    path.basename(video.name, path.extname(video.name)),
  ]));
  const sidecarAssignments = new Map();
  const assignedSidecars = new Set();
  const sidecarOwner = (sidecar) => {
    const ext = path.extname(sidecar.name);
    const stem = path.basename(sidecar.name, ext).toLowerCase();
    let owner = null;
    for (const video of videos) {
      const videoStem = videoStems.get(String(video.id)).toLowerCase();
      if (
        stem === videoStem
        || stem.startsWith(`${videoStem}.`)
        || stem.startsWith(`${videoStem}-`)
      ) {
        if (!owner || videoStem.length > owner.stem.length) owner = { video, stem: videoStem };
      }
    }
    return owner;
  };
  for (const sidecar of sidecars) {
    const owner = sidecarOwner(sidecar);
    if (!owner) continue;
    const list = sidecarAssignments.get(String(owner.video.id)) || [];
    list.push(sidecar);
    sidecarAssignments.set(String(owner.video.id), list);
    assignedSidecars.add(String(sidecar.id));
  }
  const sourceIds = new Set([
    ...videos.map((video) => String(video.id)),
    ...assignedSidecars,
  ]);
  const reserved = new Set(
    (Array.isArray(children) ? children : [])
      .filter((item) => !sourceIds.has(String(item.id)))
      .map((item) => String(item.name).toLowerCase()),
  );
  const plannedNames = new Set();
  const labels = new Map();
  const plans = [];
  for (const video of videos) {
    const ext = path.extname(video.name);
    let label = movieVersionLabel(video.name, targetFolder) || '版本2';
    const count = (labels.get(label.toLowerCase()) || 0) + 1;
    labels.set(label.toLowerCase(), count);
    if (count > 1) label = `${label} (${count})`;
    let targetName = safeSegment(`${targetFolder} - ${label}${ext}`);
    let counter = 2;
    while (reserved.has(targetName.toLowerCase()) || plannedNames.has(targetName.toLowerCase())) {
      targetName = safeSegment(`${targetFolder} - ${label} (${counter})${ext}`);
      counter += 1;
    }
    reserved.add(targetName.toLowerCase());
    plannedNames.add(targetName.toLowerCase());
    plans.push({
      video,
      sourceStem: videoStems.get(String(video.id)),
      targetName,
      targetStem: targetName.slice(0, targetName.length - ext.length),
    });
  }
  const sidecarRenames = [];
  for (const plan of plans) {
    const list = sidecarAssignments.get(String(plan.video.id)) || [];
    for (const sidecar of list) {
      const ext = path.extname(sidecar.name);
      const stem = path.basename(sidecar.name, ext);
      const sourceStem = plan.sourceStem;
      const remainder = stem.length > sourceStem.length ? stem.slice(sourceStem.length) : '';
      let targetName = safeSegment(`${plan.targetStem}${remainder}${ext}`);
      let counter = 2;
      while (reserved.has(targetName.toLowerCase()) || plannedNames.has(targetName.toLowerCase())) {
        targetName = safeSegment(`${plan.targetStem}${remainder} (${counter})${ext}`);
        counter += 1;
      }
      reserved.add(targetName.toLowerCase());
      plannedNames.add(targetName.toLowerCase());
      if (targetName !== sidecar.name) {
        sidecarRenames.push({
          sourceId: sidecar.id,
          sourceName: sidecar.name,
          targetName,
        });
      }
    }
  }
  const videoRenames = plans
    .filter((plan) => plan.targetName !== plan.video.name)
    .map((plan) => ({
      sourceId: plan.video.id,
      sourceName: plan.video.name,
      targetName: plan.targetName,
    }));
  return {
    videos,
    videoRenames,
    sidecarRenames,
    changes: videoRenames.length > 0 || sidecarRenames.length > 0,
  };
}

function parseUncensoredAvCode(text) {
  const cleaned = String(text || '')
    .toUpperCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^[^@\s]*@/, ' ')
    .replace(/\b(?:1080P|720P|4K|FHD|HD|SD)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  const makers = 'PACO|CARIB|1PON|10MU|HEYZO|TOKYO-HOT|TOKYOHOT|FC2';
  let match = cleaned.match(new RegExp(`\\b(${makers})[-_ ]+(\\d{6})[-_ ]+(\\d{2,4})\\b`));
  if (match) {
    const maker = match[1];
    const date = match[2];
    const sequence = match[3];
    return { base: `${date}_${sequence}`, suffix: '', code: `${date}_${sequence}-${maker}` };
  }
  match = cleaned.match(new RegExp(`\\b(\\d{6})([-_])(\\d{2,4})[-_ ]+(${makers})\\b`));
  if (match) {
    const date = match[1];
    const separator = match[2];
    const sequence = match[3];
    const maker = match[4];
    return { base: `${date}${separator}${sequence}`, suffix: '', code: `${date}${separator}${sequence}-${maker}` };
  }
  match = cleaned.match(/\b(FC2)[-_ ]*PPV[-_ ]*(\d{5,9})\b/);
  if (match) {
    const code = `FC2-PPV-${match[2]}`;
    return { base: code, suffix: '', code };
  }
  match = cleaned.match(/\b(HEYZO)[-_ ]*(\d{3,5})\b/);
  if (match) {
    const code = `HEYZO-${match[2]}`;
    return { base: code, suffix: '', code };
  }
  return null;
}

const avPrefixPatternCache = new Map();

function normalizeAvSuffix(rawSuffix = '') {
  const value = String(rawSuffix || '').toUpperCase();
  if (value === 'UNCENSORED' || value === 'CH' || value === 'SUB') {
    return value === 'UNCENSORED' ? 'UC' : 'C';
  }
  return value;
}

function avPrefixPattern(prefixes = []) {
  const custom = normalizeAvPrefixes(prefixes);
  const key = custom.join('|');
  let pattern = avPrefixPatternCache.get(key);
  if (!pattern) {
    const known = [...new Set([...AV_PREFIXES, ...custom])]
      .filter((value) => value.length >= 2)
      .sort((left, right) => right.length - left.length || left.localeCompare(right));
    const escaped = known
      .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');
    pattern = new RegExp(
      `(?<![A-Z])(${escaped})(?:\\s*[-_.]?\\s*)(\\d{2,5})(?:\\s*[-_.]?\\s*(UC|UNCENSORED|LTX|CH|SUB|C|U|LEAK))?(?![A-Z0-9])`,
      'g',
    );
    if (avPrefixPatternCache.size >= 20) avPrefixPatternCache.clear();
    avPrefixPatternCache.set(key, pattern);
  }
  return pattern;
}

export function parseAvCode(rawName, { isFolder = false, prefixes = [] } = {}) {
  let text = String(rawName || '').normalize('NFKC').toUpperCase().trim();
  if (!text) return null;
  if (!isFolder) {
    const ext = path.extname(text);
    if (/^\.[A-Z0-9]{1,6}$/i.test(ext)) text = text.slice(0, -ext.length);
  }
  text = text.replace(/\[[^\]]*\]/g, ' ').replace(/\([^)]*\)/g, ' ').trim();
  if (!text) return null;
  // Download-site prefixes such as avfan09.com@ or AVGP09@ are not part of
  // the product code. Keep the segment after the final @.
  text = text.replace(/^.*@/, ' ').trim();
  if (!text) return null;

  const uncensored = parseUncensoredAvCode(text);
  if (uncensored) return uncensored;

  const knownPattern = avPrefixPattern(prefixes);
  knownPattern.lastIndex = 0;
  const knownMatches = [...text.matchAll(knownPattern)];
  if (knownMatches.length > 0) {
    const match = [...knownMatches].sort((left, right) => (
      left.index - right.index || right[1].length - left[1].length
    ))[0];
    const base = `${match[1]}-${match[2]}`;
    const suffix = normalizeAvSuffix(match[3] || '');
    return { base, suffix, code: `${base}${suffix ? `-${suffix}` : ''}` };
  }

  text = text
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;

  const pattern = /(?<![A-Z])([A-Z]{2,10})\s*(\d{2,5})(?:\s*(UC|UNCENSORED|LTX|CH|SUB|C|U|LEAK))?\b/g;
  const matches = [...text.matchAll(pattern)];
  if (matches.length === 0) return null;

  const groups = new Map();
  for (const match of matches) {
    const base = `${match[1]}-${match[2]}`;
    const suffix = normalizeAvSuffix(match[3] || '');
    if (!groups.has(base)) groups.set(base, []);
    groups.get(base).push(suffix);
  }
  const ranked = [...groups.entries()].sort((left, right) => {
    if (right[1].length !== left[1].length) return right[1].length - left[1].length;
    return right[1].length - left[1].length;
  });
  const [base, suffixes] = ranked[0];
  const priority = ['UC', 'LTX', 'C', 'U', 'LEAK'];
  const suffix = priority.find((item) => suffixes.includes(item)) || '';
  return {
    base,
    suffix,
    code: `${base}${suffix ? `-${suffix}` : ''}`,
  };
}

function normalizeAvCode(value, prefixes = []) {
  const parsed = parseAvCode(String(value || ''), { isFolder: false, prefixes });
  return parsed?.code || null;
}

function tmdbCacheKey(title, year, apiKey = '', language = '') {
  return `${String(apiKey).slice(-8)}|${language}|${String(title).toLowerCase()}|${year || ''}`;
}
async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function tmdbSearch({ title, year, apiKey, settings }) {
  if (!apiKey) return null;
  const language = settings.tmdbLanguage || 'zh-CN';
  const key = `movie-search:${tmdbCacheKey(title, year, apiKey, language)}`;
  const cached = tmdbCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const params = {
    api_key: apiKey,
    language,
    query: title,
    include_adult: 'false',
  };
  if (year) params.year = String(year);
  let value = null;
  let failed = false;
  try {
    let data = await tmdbRequestJson(settings, '/3/search/movie', params);
    let result = await pickTmdbResultWithAlternatives(data?.results, {
      title,
      year,
      mediaType: 'movie',
      apiKey,
      settings,
    });
    if (!result && year) {
      const withoutYear = { ...params };
      delete withoutYear.year;
      data = await tmdbRequestJson(settings, '/3/search/movie', withoutYear);
      result = await pickTmdbResultWithAlternatives(data?.results, {
        title,
        year,
        mediaType: 'movie',
        apiKey,
        settings,
      });
    }
    if (result?.id) {
      const releaseYear = Number(String(result.release_date || '').slice(0, 4)) || null;
      value = {
        id: String(result.id),
        year: releaseYear,
        title: result.title || title,
        originalTitle: result.original_title || '',
      };
    }
  } catch {
    failed = true;
    value = null;
  }
  if (!failed || value) {
    tmdbCache.set(key, { value, expiresAt: Date.now() + tmdbCacheTtl(value) });
  } else {
    tmdbCache.delete(key);
  }
  return value;
}

async function tmdbMovie({ id, apiKey, settings }) {
  if (!apiKey || !id) return null;
  const language = settings.tmdbLanguage || 'zh-CN';
  const key = `movie:${String(apiKey).slice(-8)}:${language}:${id}`;
  const cached = tmdbCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  let value = null;
  try {
    const data = await tmdbRequestJson(settings, `/3/movie/${encodeURIComponent(id)}`, {
      api_key: apiKey,
      language,
    });
    if (data?.id) {
      value = {
        id: String(data.id),
        year: Number(String(data.release_date || '').slice(0, 4)) || null,
        title: data.title || '',
        originalTitle: data.original_title || '',
      };
    }
  } catch {
    value = null;
  }
  tmdbCache.set(key, { value, expiresAt: Date.now() + tmdbCacheTtl(value) });
  return value;
}

async function tmdbSearchTv({ title, year, apiKey, settings }) {
  if (!apiKey) return null;
  const language = settings.tmdbLanguage || 'zh-CN';
  const key = `tv-search:${tmdbCacheKey(title, year, apiKey, language)}`;
  const cached = tmdbCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const params = {
    api_key: apiKey,
    language,
    query: title,
    include_adult: 'false',
  };
  if (year) params.first_air_date_year = String(year);
  let value = null;
  let failed = false;
  try {
    let data = await tmdbRequestJson(settings, '/3/search/tv', params);
    let result = await pickTmdbResultWithAlternatives(data?.results, {
      title,
      year,
      mediaType: 'tv',
      apiKey,
      settings,
    });
    if (!result && year) {
      const withoutYear = { ...params };
      delete withoutYear.first_air_date_year;
      data = await tmdbRequestJson(settings, '/3/search/tv', withoutYear);
      result = await pickTmdbResultWithAlternatives(data?.results, {
        title,
        year,
        mediaType: 'tv',
        apiKey,
        settings,
      });
    }
    if (result?.id) {
      value = {
        id: String(result.id),
        year: Number(String(result.first_air_date || '').slice(0, 4)) || null,
        title: result.name || title,
        originalTitle: result.original_name || '',
      };
    }
  } catch {
    failed = true;
    value = null;
  }
  if (!failed || value) {
    tmdbCache.set(key, { value, expiresAt: Date.now() + tmdbCacheTtl(value) });
  } else {
    tmdbCache.delete(key);
  }
  return value;
}

async function tmdbTv({ id, apiKey, settings }) {
  if (!apiKey || !id) return null;
  const language = settings.tmdbLanguage || 'zh-CN';
  const key = `tv:${String(apiKey).slice(-8)}:${language}:${id}`;
  const cached = tmdbCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  let value = null;
  try {
    const data = await tmdbRequestJson(settings, `/3/tv/${encodeURIComponent(id)}`, {
      api_key: apiKey,
      language,
    });
    if (data?.id) {
      value = {
        id: String(data.id),
        year: Number(String(data.first_air_date || '').slice(0, 4)) || null,
        title: data.name || '',
        originalTitle: data.original_name || '',
      };
    }
  } catch {
    value = null;
  }
  tmdbCache.set(key, { value, expiresAt: Date.now() + tmdbCacheTtl(value) });
  return value;
}

function parseAiJson(content) {
  const text = String(content || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function askAI({ baseUrl, apiKey, model, filename, language = 'zh-CN', hint = null }) {
  const hintText = hint && (hint.title || hint.year || hint.tmdbId)
    ? `本地已解析：title=${hint.title || ''}，year=${hint.year || ''}，tmdb_id=${hint.tmdbId || ''}`
    : '';
  const key = `${baseUrl}|${model}|${language}|${hintText}|${filename}`;
  const cached = aiCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const url = /\/chat\/completions$/i.test(baseUrl) ? baseUrl : `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const prompt = [
    '你是影视文件名识别器。只输出 JSON，不要解释。',
    '格式：{"title":"影片名","original_title":"原始片名","aliases":["别名1","别名2"],"year":2014,"tmdb_id":137106}',
    `当前 TMDB 搜索语言是 ${language}。title 优先使用这个语言的官方标题；如果不知道这个语言的标题，再使用你最确定的片名。`,
    'original_title 填原始语言标题（英文/日文等）；aliases 最多填 5 个可用于 TMDB 搜索的其他中文、英文或繁体别名；没有就填 []。',
    'tmdb_id 不确定时填 null，不要编造；文件名里已有可信的 tmdb_id 时优先保留；year 必须是 4 位数字。',
    hintText,
    `文件名：${filename}`,
  ].filter(Boolean).join('\n');
  const request = async (withFormat) => {
    const body = {
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: '你只返回 JSON。' },
        { role: 'user', content: prompt },
      ],
    };
    if (withFormat) body.response_format = { type: 'json_object' };
    return fetchJson(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  };
  let data;
  try {
    data = await request(true);
  } catch {
    try {
      data = await request(false);
    } catch {
      aiCache.set(key, { value: null, expiresAt: Date.now() + 5 * 60_000 });
      return null;
    }
  }
  const content = data?.choices?.[0]?.message?.content;
  const parsed = parseAiJson(content);
  if (!parsed) {
    aiCache.set(key, { value: null, expiresAt: Date.now() + 5 * 60_000 });
    return null;
  }
  const year = Number(parsed.year);
  const aliases = (Array.isArray(parsed.aliases) ? parsed.aliases : [])
    .map((entry) => sanitizeTitle(entry || ''))
    .filter(Boolean)
    .slice(0, 5);
  const value = {
    title: sanitizeTitle(parsed.title || ''),
    originalTitle: sanitizeTitle(parsed.original_title || parsed.originalTitle || ''),
    aliases,
    year: Number.isInteger(year) && year >= 1888 && year <= new Date().getFullYear() + 2 ? year : null,
    tmdbId: /^\d+$/.test(String(parsed.tmdb_id || '')) ? String(parsed.tmdb_id) : null,
  };
  aiCache.set(key, { value, expiresAt: Date.now() + 30 * 60_000 });
  if (aiCache.size > 500) aiCache.delete(aiCache.keys().next().value);
  return value;
}

async function askAvAI({ baseUrl, apiKey, model, filename, prefixes = [] }) {
  const customPrefixes = normalizeAvPrefixes(prefixes);
  const key = `av|${baseUrl}|${model}|${filename}|${customPrefixes.join(',')}`;
  const cached = aiCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const url = /\/chat\/completions$/i.test(baseUrl) ? baseUrl : `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const prompt = [
    '你是日本AV番号识别器。只输出 JSON，不要解释。',
    '格式：{"code":"SSIS-461-UC"}',
    '提取标准番号；有码番号格式为“字母-数字”，字母和数字之间必须有横杠。',
    '如果是无码/素人番号（例如 050726_100-PACO、040420-001-CARIB、FC2-PPV-1234567、HEYZO-1234），保留“日期_序号-厂牌”或原厂牌编号格式，厂牌大写。',
    '如果文件名带有 C、UC、U、LTX 等后缀，请保留在番号后面，例如 DASD-504-C。',
    '忽略下载站域名、分辨率、重复片段；无法识别时 code 填 null。',
    customPrefixes.length ? `这些是额外的自定义番号前缀：${customPrefixes.slice(0, 200).join(', ')}` : '',
    `文件名：${filename}`,
  ].filter(Boolean).join('\n');
  const request = async (withFormat) => {
    const body = {
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: '你只返回 JSON。' },
        { role: 'user', content: prompt },
      ],
    };
    if (withFormat) body.response_format = { type: 'json_object' };
    return fetchJson(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  };
  let data;
  try {
    data = await request(true);
  } catch {
    try {
      data = await request(false);
    } catch {
      aiCache.set(key, { value: null, expiresAt: Date.now() + 5 * 60_000 });
      return null;
    }
  }
  const parsed = parseAiJson(data?.choices?.[0]?.message?.content);
  if (!parsed) {
    aiCache.set(key, { value: null, expiresAt: Date.now() + 5 * 60_000 });
    return null;
  }
  const code = normalizeAvCode(parsed.code, customPrefixes);
  aiCache.set(key, { value: code ? { code } : null, expiresAt: Date.now() + 30 * 60_000 });
  if (aiCache.size > 500) aiCache.delete(aiCache.keys().next().value);
  return code ? { code } : null;
}

async function recognize(rawName, { isFolder, settings, allowAI, ctx, mediaType = 'movie' }) {
  const parsed = parseMediaName(rawName, { isFolder });
  const isTv = mediaType === 'tv';
  if (parsed.tv && !isTv) {
    return { ok: false, reason: '疑似剧集文件/目录，已跳过', parsed };
  }
  const fetchDetail = isTv ? tmdbTv : tmdbMovie;
  const searchTitle = isTv ? tmdbSearchTv : tmdbSearch;
  const mediaLabel = isTv ? '剧集' : '影片';
  const aiMaxCalls = Math.max(0, Math.min(Number(settings.organizeAiMaxCalls ?? MAX_AI_CALLS) || 0, 100));
  let title = parsed.title;
  let year = parsed.year;
  let tmdbId = parsed.tmdbId;
  let source = 'local';
  let aiUsed = false;
  let aiAttempted = false;
  let aiBlockedReason = '';

  let detail = null;
  let detailVerified = false;
  if (tmdbId && settings.tmdbApiKey) {
    detail = await fetchDetail({ id: tmdbId, apiKey: settings.tmdbApiKey, settings });
    if (
      detail
      && (!title || (
        titlesMatch(title, detail.title, detail.originalTitle)
        && (yearsCompatible(year, detail.year) || titleContainsYear(title, year))
      ))
    ) {
      title = detail.title || title;
      year = year || detail.year;
      tmdbId = detail.id;
      source = 'tmdb';
      detailVerified = true;
    }
  }

  let searchResult = null;
  if (!detailVerified && title && settings.tmdbApiKey) {
    searchResult = await searchTitle({ title, year, apiKey: settings.tmdbApiKey, settings });
    if (searchResult) {
      title = searchResult.title || title;
      year = searchResult.year || year;
      tmdbId = searchResult.id;
      source = 'tmdb';
    }
  }

  if (!detailVerified && !searchResult && tmdbId && settings.tmdbApiKey) {
    // 文件夹名里的 TMDB ID 与片名/年份不一致，不能继续信任
    tmdbId = null;
  }

  if (!title || !year || !tmdbId) {
    if (!allowAI) {
      aiBlockedReason = 'AI 兜底已关闭';
    } else if (!settings.aiBaseUrl || !settings.aiModel) {
      aiBlockedReason = '未配置 AI 接口或模型';
    } else if (aiMaxCalls <= 0) {
      aiBlockedReason = 'AI 调用已关闭';
    } else if (ctx.aiCalls >= aiMaxCalls) {
      aiBlockedReason = `AI 调用次数已达上限（${aiMaxCalls} 次）`;
    } else {
      aiAttempted = true;
      ctx.aiCalls += 1;
      const ai = await askAI({
        baseUrl: settings.aiBaseUrl,
        apiKey: settings.aiApiKey,
        model: settings.aiModel,
        filename: rawName,
        language: settings.tmdbLanguage || 'zh-CN',
        hint: { title, year, tmdbId },
      });
      if (ai) {
        aiUsed = true;
        const aiYear = ai.year || year;
        const searchCandidates = [...new Set([
          ai.title,
          ai.originalTitle,
          ...(ai.aliases || []),
          title,
        ].map((entry) => sanitizeTitle(entry || '')).filter(Boolean))];
        title = ai.title || ai.originalTitle || title;
        year = aiYear || year;
        source = 'ai';
        let found = null;
        if (settings.tmdbApiKey) {
          for (const candidate of searchCandidates) {
            found = await searchTitle({
              title: candidate,
              year: aiYear,
              apiKey: settings.tmdbApiKey,
              settings,
            });
            if (found) break;
          }
        }
        if (found) {
          title = found.title || title;
          year = found.year || year;
          tmdbId = found.id;
        } else if (ai.tmdbId && settings.tmdbApiKey) {
          const aiDetail = await fetchDetail({ id: ai.tmdbId, apiKey: settings.tmdbApiKey, settings });
          const altTitles = await tmdbAlternativeTitles({
            id: ai.tmdbId,
            mediaType: isTv ? 'tv' : 'movie',
            apiKey: settings.tmdbApiKey,
            settings,
          });
          const titleMatches = searchCandidates.some((candidate) => (
            titlesMatch(candidate, aiDetail?.title, aiDetail?.originalTitle, ...altTitles)
          ));
          if (
            aiDetail
            && titleMatches
            && (
              yearsCompatible(aiYear, aiDetail.year)
              || titleContainsYear(ai.title || title, aiYear)
            )
          ) {
            title = aiDetail.title || title;
            year = aiDetail.year || year;
            tmdbId = aiDetail.id;
          } else {
            tmdbId = null;
          }
        } else if (ai.tmdbId && !settings.tmdbApiKey) {
          tmdbId = ai.tmdbId;
        }
      }
    }
  }

  if (!title || !year) {
    const detail = aiAttempted ? 'AI 未返回可用的片名或年份' : aiBlockedReason;
    return {
      ok: false,
      manual: true,
      reason: detail ? `${detail}，无法识别${mediaLabel}的片名或年份` : `无法识别${mediaLabel}的片名或年份`,
      parsed,
    };
  }
  if (!tmdbId) {
    return {
      ok: false,
      manual: true,
      reason: aiAttempted
        ? `AI 已介入，但 TMDB 仍未找到匹配${mediaLabel}`
        : settings.tmdbApiKey ? `TMDB 未找到匹配${mediaLabel}` : '缺少 TMDB API Key，无法生成 tmdb ID',
      parsed,
    };
  }
  const target = buildTargetName({ title, year, tmdbId });
  if (!target) return { ok: false, manual: true, reason: '生成的名称无效', parsed };
  return { ok: true, title, year, tmdbId, target, source, aiUsed, parsed, mediaType };
}

async function recognizeAv(rawName, { isFolder, settings, allowAI, ctx, prefixes = [] }) {
  const local = parseAvCode(rawName, { isFolder, prefixes });
  const aiMaxCalls = Math.max(0, Math.min(Number(settings.organizeAiMaxCalls ?? MAX_AI_CALLS) || 0, 100));
  if (local) {
    return {
      ok: true,
      code: local.code,
      target: local.code,
      source: 'av',
      aiUsed: false,
      parsed: local,
    };
  }

  if (!allowAI) {
    return { ok: false, reason: '无法识别番号，AI 兜底已关闭', manual: true, parsed: { code: '' } };
  }
  if (!settings.aiBaseUrl || !settings.aiModel) {
    return { ok: false, reason: '无法识别番号，未配置 AI 接口或模型，可手动填写', manual: true, parsed: { code: '' } };
  }
  if (aiMaxCalls <= 0) {
    return { ok: false, reason: '无法识别番号，AI 调用已关闭，可手动填写', manual: true, parsed: { code: '' } };
  }
  if (ctx.aiCalls >= aiMaxCalls) {
    return { ok: false, reason: `无法识别番号，AI 调用次数已达上限（${aiMaxCalls} 次），可手动填写`, manual: true, parsed: { code: '' } };
  }
  ctx.aiCalls += 1;
  const ai = await askAvAI({
    baseUrl: settings.aiBaseUrl,
    apiKey: settings.aiApiKey,
    model: settings.aiModel,
    filename: rawName,
    prefixes,
  });
  if (ai?.code) {
    return {
      ok: true,
      code: ai.code,
      target: ai.code,
      source: 'av-ai',
      aiUsed: true,
      parsed: { code: ai.code },
    };
  }
  return { ok: false, reason: 'AI 未识别出有效番号，可手动填写', manual: true, parsed: { code: '' } };
}

export class Organizer {
  constructor({ store, config, logger = console, logs = null, sync = null, panFactory = (options) => createPanClient(options) }) {
    this.store = store;
    this.config = config;
    this.logger = logger;
    this.logs = logs;
    this.sync = sync;
    this.panFactory = panFactory;
    this.plans = new Map();
    this.applying = false;
    this.timer = null;
    this.runningTargets = new Set();
  }

  avPrefixes() {
    return normalizeAvPrefixes([
      ...normalizeAvPrefixes(this.store?.settings?.avPrefixes || []),
      ...(this.store?.state?.posterWall?.jav?.prefixes || []),
      ...(this.store?.state?.settings?.jav?.prefixes || []),
    ]);
  }

  pan(accountId = '') {
    const account = accountId ? this.store.getAccount(accountId) : this.store.activeAccount;
    return this.panFactory(panOptionsForAccount(account, this.store.settings, {
      writeIntervalMs: this.store.settings.organizeIntervalMs,
      onTokens: accountTokenSaver(this.store, account?.id || ''),
    }));
  }

  prune() {
    const now = Date.now();
    for (const [id, plan] of this.plans) {
      if (plan.expiresAt <= now) this.plans.delete(id);
    }
  }

  async testTmdb() {
    const settings = this.store.settings;
    if (!settings.tmdbApiKey) throw badRequest('请先填写 TMDB API Key');
    const data = await tmdbRequestJson(settings, '/3/configuration', {
      api_key: settings.tmdbApiKey,
    }, 15000);
    return {
      ok: true,
      images: Boolean(data?.images),
    };
  }

  async testAI() {
    const settings = this.store.settings;
    if (!settings.aiBaseUrl) throw badRequest('请先填写 AI 接口地址');
    if (!settings.aiModel) throw badRequest('请先填写 AI 模型');
    const result = await askAI({
      baseUrl: settings.aiBaseUrl,
      apiKey: settings.aiApiKey,
      model: settings.aiModel,
      filename: 'The Lego Movie 2014 1080p BluRay.mkv',
    });
    if (!result?.title || !result?.year) {
      throw new AppError(502, 'AI 返回内容无法解析，请检查接口地址和模型名', 'ai_test_failed');
    }
    return {
      ok: true,
      title: result.title,
      year: result.year,
      tmdbId: result.tmdbId || '',
    };
  }

  async recognizeAvWithAI({ targetId, sourceId }) {
    const target = this.store.state.organizeTargets.find((item) => item.id === targetId);
    if (!target) throw notFound('整理目录不存在');
    if (target.namingMode !== 'av') throw badRequest('只有番号命名模式支持 AI 识别番号');
    const pending = (target.pendingManual || []).find((item) => String(item.sourceId) === String(sourceId));
    if (!pending) throw notFound('该条目不在待识别列表中，可能已被处理');
    const settings = this.store.settings;
    if (!settings.aiBaseUrl || !settings.aiModel) {
      throw badRequest('请先在整理设置中配置 AI 接口和模型');
    }
    const result = await askAvAI({
      baseUrl: settings.aiBaseUrl,
      apiKey: settings.aiApiKey,
      model: settings.aiModel,
      filename: pending.name,
      prefixes: this.avPrefixes(),
    });
    if (!result?.code) throw new AppError(502, 'AI 没有识别出有效番号，请手动填写', 'ai_no_match');
    return { ok: true, code: result.code, name: pending.name };
  }

  async searchTmdb(query, year = '', type = 'auto') {    const settings = this.store.settings;
    if (!settings.tmdbApiKey) throw badRequest('请先在整理设置中填写 TMDB API Key');
    const title = String(query || '').trim();
    if (!title) throw badRequest('请输入片名');
    const requested = ['movie', 'tv', 'auto'].includes(type) ? type : 'auto';
    const searchOne = async (mediaType) => {
      const endpoint = mediaType === 'tv' ? '/3/search/tv' : '/3/search/movie';
      const data = await tmdbRequestJson(settings, endpoint, {
        api_key: settings.tmdbApiKey,
        language: settings.tmdbLanguage || 'zh-CN',
        query: title,
        include_adult: 'false',
        ...(year
          ? { [mediaType === 'tv' ? 'first_air_date_year' : 'year']: String(year) }
          : {}),
      }, 15000);
      return (Array.isArray(data?.results) ? data.results : []).slice(0, 10).map((item) => {
        const date = mediaType === 'tv' ? item.first_air_date : item.release_date;
        return {
          id: String(item.id),
          title: (mediaType === 'tv' ? item.name : item.title)
            || (mediaType === 'tv' ? item.original_name : item.original_title)
            || '',
          originalTitle: (mediaType === 'tv' ? item.original_name : item.original_title) || '',
          year: Number(String(date || '').slice(0, 4)) || null,
          type: mediaType,
          overview: item.overview || '',
          poster: item.poster_path
            ? `/api/tmdb/image?path=${encodeURIComponent(`/t/p/w200${item.poster_path}`)}`
            : '',
          voteAverage: Number(item.vote_average) || 0,
        };
      });
    };
    if (requested !== 'auto') return searchOne(requested);
    const [movies, shows] = await Promise.all([searchOne('movie'), searchOne('tv')]);
    const seen = new Set();
    return [...movies, ...shows].filter((item) => {
      const key = `${item.type}-${item.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 20);
  }

  async fetchTmdbImage(pathname) {
    const settings = this.store.settings;
    const base = new URL(settings.tmdbImageBase || 'https://image.tmdb.org');
    const url = new URL(pathname, `${base.origin}/`);
    if (url.host !== base.host) throw badRequest('TMDB 图片地址不正确');
    if (settings.tmdbProxyEnabled && settings.tmdbProxyUrl) {
      const response = await requestViaHttpProxy(url, settings, 15000, false);
      return {
        body: response.body,
        contentType: response.headers['content-type'] || 'image/jpeg',
      };
    }
    const response = await fetch(url, {
      headers: { Accept: 'image/*,*/*' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new AppError(502, `TMDB 图片加载失败：HTTP ${response.status}`, 'tmdb_image_failed');
    return {
      body: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get('content-type') || 'image/jpeg',
    };
  }

  startScheduler() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.tick().catch((error) => this.logger.warn?.('整理定时检查失败:', error.message));
    }, 30_000);
    this.timer.unref?.();
    setTimeout(() => {
      this.tick().catch((error) => this.logger.warn?.('整理定时检查失败:', error.message));
    }, 1500).unref?.();
  }

  stopScheduler() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick() {
    if (this.applying) return;
    if (this.runningTargets.size > 0) return;
    if (this.sync?.activeCount() > 0) return;
    const now = Date.now();
    const targets = this.store.state.organizeTargets.filter((target) => target.enabled !== false);
    for (const target of targets) {
      if (target.schedule?.mode === 'manual') continue;
      if (this.runningTargets.has(target.id)) continue;
      const next = Date.parse(target.nextRunAt || '');
      if (!Number.isFinite(next)) {
        this.store.mutate((state) => {
          const item = state.organizeTargets.find((entry) => entry.id === target.id);
          if (item) item.nextRunAt = computeNextRun(item.schedule);
        });
        continue;
      }
      if (next > now) continue;
      await this.runTarget(target, { scheduled: true }).catch((error) => {
        this.logger.warn?.(`定时整理失败 [${target.name}]:`, error.message);
      });
    }
  }

  async runTarget(target, { scheduled = false, automationName = '' } = {}) {
    if (this.applying) throw conflict('已有整理任务正在执行');
    if (this.runningTargets.size > 0) throw conflict('已有整理任务正在执行');
    if (this.runningTargets.has(target.id)) throw conflict('该整理目录正在执行');
    if (scheduled && target.enabled === false) return null;
    const started = Date.now();
    this.runningTargets.add(target.id);
    const runLog = [];
    let currentProgress = 1;
    let currentPhase = '准备扫描';
    let currentProcessed = 0;
    let currentTotal = 0;
    let currentRemaining = 0;
    let currentPending = 0;
    let currentPendingOps = 0;
    let currentOrganized = 0;
    const appendLog = (level, message, detail = '', progress = currentProgress) => {
      runLog.push({
        time: new Date().toISOString(),
        level,
        message,
        detail,
        progress,
      });
      if (runLog.length > 300) runLog.splice(0, runLog.length - 300);
      this.store.mutate((state) => {
        const item = state.organizeTargets.find((entry) => entry.id === target.id);
        if (!item) return;
        item.currentLog = runLog.slice();
        item.progress = currentProgress;
        item.phase = currentPhase;
        item.processed = currentProcessed;
        item.total = currentTotal;
        item.remaining = currentRemaining;
        item.pending = currentPending;
        item.pendingOps = currentPendingOps;
        item.organized = currentOrganized;
      });
    };
    const setProgress = (percent, phase, counts = null) => {
      currentProgress = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
      if (phase) currentPhase = phase;
      if (counts) {
        currentProcessed = Math.max(0, Number(counts.processed) || 0);
        currentTotal = Math.max(0, Number(counts.total) || 0);
        currentRemaining = Math.max(0, Number(counts.remaining) || 0);
        currentPending = Math.max(0, Number(counts.pending) || 0);
        currentPendingOps = Math.max(0, Number(counts.pendingOps) || 0);
        currentOrganized = Math.max(0, Number(counts.organized) || 0);
      }
      this.store.mutate((state) => {
        const item = state.organizeTargets.find((entry) => entry.id === target.id);
        if (!item) return;
        item.progress = currentProgress;
        item.phase = currentPhase;
        item.processed = currentProcessed;
        item.total = currentTotal;
        item.remaining = currentRemaining;
        item.pending = currentPending;
        item.pendingOps = currentPendingOps;
        item.organized = currentOrganized;
      });
    };
    const updateTarget = (patch = {}) => {
      this.store.mutate((state) => {
        const item = state.organizeTargets.find((entry) => entry.id === target.id);
        if (!item) return;
        Object.assign(item, patch, {
          currentLog: runLog.slice(),
          progress: currentProgress,
          phase: currentPhase,
          processed: currentProcessed,
          total: currentTotal,
          remaining: currentRemaining,
          pending: currentPending,
          pendingOps: currentPendingOps,
          organized: currentOrganized,
        });
      });
    };
    const triggerLabel = scheduled
      ? '定时触发'
      : automationName
        ? `自动联动：${automationName}`
        : '手动触发';
    appendLog('info', '开始整理', `${triggerLabel} · ${target.path || target.cid}`, 1);
    this.store.mutate((state) => {
      const item = state.organizeTargets.find((entry) => entry.id === target.id);
      if (!item) return;
      item.lastRunAt = new Date(started).toISOString();
      item.lastStatus = 'running';
      item.lastError = '';
      item.nextRunAt = computeNextRun(item.schedule, started);
      item.currentLog = runLog.slice();
      item.pendingManual = [];
      item.pendingDuplicates = [];
      item.pendingUnorganized = [];
      item.pendingOperations = [];
      item.lastLogRunAt = new Date(started).toISOString();
      item.progress = currentProgress;
      item.phase = currentPhase;
      item.processed = 0;
      item.total = 0;
      item.remaining = 0;
      item.pending = 0;
      item.pendingOps = 0;
      item.organized = 0;
    });
    this.logs?.info('organize', `开始整理：${target.name}`, {
      targetId: target.id,
      detail: `目录 ${target.path || target.cid}，${triggerLabel}`,
    });
    try {
      const plan = await this.preview({
        cid: target.cid,
        allowAI: target.allowAI !== false,
        accountId: target.accountId,
        namingMode: target.namingMode === 'av' ? 'av' : 'movie',
        mediaType: ['auto', 'movie', 'tv'].includes(target.mediaType) ? target.mediaType : 'auto',
        onProgress: (event) => {
          if (!event?.label) return;
          currentProgress = Math.max(0, Math.min(100, Math.round(Number(event.percent) || currentProgress)));
          currentPhase = event.phase || '扫描';
          currentProcessed = Math.max(0, Number(event.processed) || 0);
          currentTotal = Math.max(0, Number(event.total) || 0);
          currentRemaining = Math.max(0, Number(event.remaining) || 0);
          currentPending = Math.max(0, Number(event.unorganized ?? event.pending) || 0);
          currentPendingOps = Math.max(0, Number(event.pendingOps) || 0);
          currentOrganized = Math.max(0, Number(event.organized) || 0);
          appendLog('info', event.label, event.detail || '', event.percent);
        },
      });
      plan.targetId = target.id;
      currentTotal = Math.max(currentTotal, Number(plan.stats?.total) || 0);
      const batchSize = Math.max(1, Math.min(Number(target.batchSize) || 60, 120));
      const batchOperations = plan.operations.slice(0, batchSize);
      const remaining = Math.max(0, plan.operations.length - batchOperations.length);
      setProgress(60, '整理', currentTotal
        ? {
          processed: currentTotal,
          total: currentTotal,
          remaining: 0,
          pending: Number(plan.stats?.unorganized ?? plan.stats?.pending) || currentPending,
          pendingOps: Number(plan.stats?.pendingOps ?? plan.operations.length) || plan.operations.length,
          organized: Number(plan.stats?.organized) || Math.max(0, currentTotal - (Number(plan.stats?.unorganized) || currentPending)),
        }
        : null);
      const manualItems = plan.skipped
        .filter((item) => item.manual)
        .map((item) => ({
          id: crypto.randomBytes(5).toString('hex'),
          name: item.name,
          kind: item.kind,
          sourceId: item.sourceId,
          reason: item.reason,
          parsedTitle: item.parsedTitle || '',
          parsedYear: item.parsedYear || null,
          parsedTmdbId: item.parsedTmdbId || '',
          parsedCode: item.parsedCode || '',
          namingMode: target.namingMode === 'av' ? 'av' : 'movie',
          mediaType: item.mediaType || (target.mediaType === 'tv' ? 'tv' : 'movie'),
        }));
      const duplicateItems = plan.duplicates || [];
      const unorganizedItems = plan.skipped
        .filter((item) => !item.manual && !item.duplicate && !isStandardSkippedReason(item.reason))
        .map((item) => ({
          id: crypto.randomBytes(5).toString('hex'),
          name: item.name,
          kind: item.kind,
          sourceId: item.sourceId,
          reason: item.reason,
          category: unorganizedCategory(item),
          mediaType: item.mediaType || '',
        }));
      appendLog('info', '扫描完成', `可整理 ${plan.operations.length} 项，本次最多执行 ${batchSize} 项，跳过 ${plan.skipped.length} 项，待手动识别 ${manualItems.length} 项，重复冲突 ${duplicateItems.length} 项，未整理 ${unorganizedItems.length} 项`, 55);
      for (const item of plan.skipped) {
        appendLog('warn', `跳过：${item.name}`, item.reason, 55);
      }
      for (const item of duplicateItems) {
        appendLog('warn', `重复冲突：${item.sourceName}`, item.reason, 55);
      }
      updateTarget({
        pendingManual: manualItems,
        pendingDuplicates: duplicateItems,
        pendingUnorganized: unorganizedItems,
        pendingOperations: [],
      });
      this.logs?.info('organize', `整理扫描完成：${target.name}`, {
        targetId: target.id,
        detail: `可整理 ${plan.operations.length} 项，跳过 ${plan.skipped.length} 项，AI ${plan.stats.aiUsed} 次，待手动 ${manualItems.length} 项，重复 ${duplicateItems.length} 项`,
      });
      if (scheduled && target.autoApply === false) {
        for (const operation of plan.operations) {
          const targetDetail = operation.kind === 'series'
            ? `${operation.targetFolder} / ${operation.episodes.length} 集`
            : `${operation.targetFolder}${operation.targetFile ? ` / ${operation.targetFile}` : ''}`;
          appendLog('info', `预览[${sourceLabel(operation.source)}]：${operation.sourceName}`, `目标 ${targetDetail}`);
        }
        const summary = `预览 ${plan.operations.length} 项，未执行修改`;
        setProgress(100, '预览完成');
        appendLog('info', '定时预览完成', summary, 100);
        updateTarget({
          lastStatus: 'preview',
          lastError: '',
          lastSummary: summary,
          lastDurationMs: Date.now() - started,
          progress: 100,
          phase: '预览完成',
          pendingOperations: plan.operations.map((operation) => ({
            sourceId: operation.sourceId,
            sourceName: operation.sourceName,
            kind: operation.kind,
            reason: '等待执行整理',
          })),
        });
        this.logs?.info('organize', `定时预览完成：${target.name}`, {
          targetId: target.id,
          detail: summary,
        });
        return { previewOnly: true, planId: plan.id, operations: plan.operations.length };
      }
      let result = {
        success: 0,
        failed: 0,
        skipped: plan.operations.length,
        results: [],
      };
      if (batchOperations.length > 0) {
        result = await this.apply({
          planId: plan.id,
          ids: batchOperations.map((operation) => operation.id),
          onResult: (item, meta) => {
            currentProgress = meta.percent;
            currentPhase = '整理';
            appendLog(
              item.status === 'success' ? 'info' : item.status === 'failed' ? 'error' : 'warn',
              `${item.status === 'success' ? '完成' : item.status === 'failed' ? '失败' : '跳过'}[${sourceLabel(item.source)}]：${item.sourceName}`,
              item.message,
              meta.percent,
            );
          },
        });
      } else {
        for (const item of result.results || []) {
          appendLog(
            item.status === 'success' ? 'info' : item.status === 'failed' ? 'error' : 'warn',
            `${item.status === 'success' ? '完成' : item.status === 'failed' ? '失败' : '跳过'}[${sourceLabel(item.source)}]：${item.sourceName}`,
            item.message,
          );
        }
      }
      const failed = result.failed + (result.fatal ? 1 : 0);
      const status = failed > 0 ? 'failed' : result.success > 0 ? 'success' : 'skipped';
      const unorganizedTotal = Number(plan.stats?.unorganized ?? plan.stats?.pending) || plan.operations.length;
      const organizedTotal = Number(plan.stats?.organized)
        || Math.max(0, currentTotal - unorganizedTotal);
      currentPending = Math.max(0, unorganizedTotal - result.success);
      currentPendingOps = Math.max(0, (Number(plan.stats?.pendingOps) || plan.operations.length) - result.success);
      currentOrganized = Math.min(currentTotal, organizedTotal + result.success);
      const attemptedOperationIds = new Set(batchOperations.map((operation) => String(operation.id)));
      const successfulOperationIds = new Set(
        (result.results || [])
          .filter((item) => item.status === 'success')
          .map((item) => String(item.operationId || '')),
      );
      const failedOperationIds = new Set(
        (result.results || [])
          .filter((item) => item.status !== 'success')
          .map((item) => String(item.operationId || '')),
      );
      const pendingOperationItems = plan.operations
        .filter((operation) => {
          const id = String(operation.id);
          return failedOperationIds.has(id) || !successfulOperationIds.has(id);
        })
        .map((operation) => {
          const id = String(operation.id);
          return {
            sourceId: operation.sourceId,
            sourceName: operation.sourceName,
            kind: operation.kind,
            reason: failedOperationIds.has(id)
              ? '本次整理未成功'
              : attemptedOperationIds.has(id)
                ? '本次整理未完成'
                : '超过单次整理数量，等待下次整理',
          };
        });
      const summary = `总 ${currentTotal}，已整理 ${currentOrganized}，未整理 ${currentPending}；成功 ${result.success}，失败 ${result.failed}，跳过 ${result.skipped}${remaining > 0 ? `，本轮计划还有 ${remaining} 项，下次运行继续` : ''}`;
      setProgress(100, '完成', {
        processed: currentTotal,
        total: currentTotal,
        remaining: 0,
        pending: currentPending,
        pendingOps: currentPendingOps,
        organized: currentOrganized,
      });
      appendLog(failed > 0 ? 'error' : 'info', '整理完成', `${summary}${result.fatal ? `；${result.fatal}` : ''}`, 100);
      updateTarget({
        lastStatus: status,
        lastError: result.fatal || '',
        lastSummary: summary,
        lastDurationMs: Date.now() - started,
        progress: 100,
        phase: '完成',
        pendingOperations: pendingOperationItems,
      });
      this.logs?.[status === 'failed' ? 'error' : 'info']('organize', `整理完成：${target.name}`, {
        targetId: target.id,
        detail: `${summary}${result.fatal ? `；${result.fatal}` : ''}`,
      });
      return { ...result, remaining };
    } catch (error) {
      setProgress(100, '失败');
      appendLog('error', '运行失败', error.message || '整理失败', 100);
      updateTarget({
        lastStatus: 'failed',
        lastError: error.message || '整理失败',
        lastSummary: error.message || '整理失败',
        lastDurationMs: Date.now() - started,
        progress: 100,
        phase: '失败',
      });
      this.logs?.error('organize', `整理失败：${target.name}`, {
        targetId: target.id,
        detail: error.message || '整理失败',
      });
      throw error;
    } finally {
      this.runningTargets.delete(target.id);
      this.store.saveSoon();
    }
  }

  async manualApply({ targetId, sourceId, kind, title, year, tmdbId, code = '', mediaType = '', ignore = false }) {
    if (this.applying) throw conflict('已有整理任务正在执行');
    if (this.runningTargets.size > 0) throw conflict('已有整理任务正在执行');
    const target = this.store.state.organizeTargets.find((item) => item.id === targetId);
    if (!target) throw notFound('整理目录不存在');
    const pending = (target.pendingManual || []).find((item) => item.sourceId === String(sourceId));
    if (!pending) throw notFound('该条目不在待识别列表中，可能已被处理，请重新运行一次整理');
    if (ignore) {
      this.store.mutate((state) => {
        const item = state.organizeTargets.find((entry) => entry.id === target.id);
        if (!item) return;
        item.pendingManual = (item.pendingManual || []).filter((entry) => entry.sourceId !== String(sourceId));
        item.currentLog = [
          ...(item.currentLog || []),
          {
            time: new Date().toISOString(),
            level: 'warn',
            message: `标记无匹配：${pending.name}`,
            detail: '已从待识别列表移除，不会修改网盘文件',
          },
        ].slice(-300);
        item.lastSummary = `标记无匹配：${pending.name}`;
      });
      this.logs?.info('organize', `手动标记无匹配：${pending.name}`, { targetId: target.id });
      return {
        ok: true,
        ignored: true,
        message: '已标记无匹配',
        target: this.store.state.organizeTargets.find((item) => item.id === target.id),
      };
    }
    if (!['folder', 'video'].includes(kind)) throw badRequest('条目类型不正确');
    if (kind !== pending.kind) throw badRequest('条目类型不匹配，请重新运行整理');
    const isAv = target.namingMode === 'av' || pending.namingMode === 'av';
    const isTv = !isAv && (mediaType === 'tv' || pending.mediaType === 'tv');
    let targetFolder;
    let targetDetail;
    if (isAv) {
      const parsed = parseAvCode(String(code || ''), { isFolder: false, prefixes: this.avPrefixes() });
      if (!parsed) throw badRequest('请填写正确的番号，例如 DASD-504-C');
      targetFolder = parsed.code;
      targetDetail = `${targetFolder}（AV 番号）`;
    } else {
      const cleanTitle = sanitizeTitle(title);
      const cleanYear = Number(year);
      let cleanTmdbId = String(tmdbId || '').trim();
      if (!cleanTitle) throw badRequest('请填写影片名');
      if (!Number.isInteger(cleanYear) || cleanYear < 1888 || cleanYear > new Date().getFullYear() + 2) {
        throw badRequest('请填写正确的年份');
      }
      if (!/^\d+$/.test(cleanTmdbId)) {
        if (!this.store.settings.tmdbApiKey) throw badRequest('请填写 TMDB ID，或先配置 TMDB API Key');
        const found = await tmdbSearch({
          title: cleanTitle,
          year: cleanYear,
          apiKey: this.store.settings.tmdbApiKey,
          settings: this.store.settings,
        });
        if (!found) throw badRequest('TMDB 未找到匹配影片，请手动填写 TMDB ID');
        cleanTmdbId = found.id;
      }
      targetFolder = buildTargetName({ title: cleanTitle, year: cleanYear, tmdbId: cleanTmdbId });
      if (!targetFolder) throw badRequest('无法生成目标名称');
      targetDetail = `${cleanTitle} / ${cleanYear} / tmdb-${cleanTmdbId}${mediaType === 'tv' ? ' / 电视剧' : ''}`;
    }
    const pan = this.pan(target.accountId);
    const maxDepth = Math.min(Math.max(Number(this.store.settings.organizeScanDepth) || 3, 1), 5);
    const listVideosRecursive = async (folderId, depth = 0) => {
      const children = await pan.listAll(folderId);
      const found = children.filter((item) => !item.isDir && this.isVideo(item.name));
      if (depth >= maxDepth) return found;
      for (const child of children) {
        if (!child.isDir) continue;
        if (/^(extras?|特典|花絮|sample|预告|字幕|subs?|scans?)$/i.test(child.name)) continue;
        found.push(...await listVideosRecursive(child.id, depth + 1));
      }
      return found;
    };
    const started = Date.now();
    let message = '';
    this.applying = true;
    try {
      if (kind === 'folder') {
        const children = await pan.listAll(String(sourceId));
        const videos = children.filter((item) => !item.isDir && this.isVideo(item.name));
        if (isTv) {
          const episodes = await this.collectSeriesEpisodes(
            { id: String(sourceId), name: pending.name },
            (folderId) => pan.listAll(folderId),
            { force: true },
          );
          const nestedVideos = await listVideosRecursive(String(sourceId));
          if (nestedVideos.length === 0) throw badRequest('该剧集文件夹内没有视频，无法整理');
          const parentChildren = await pan.listAll(target.cid);
          if (targetFolder !== pending.name && parentChildren.some((item) => item.isDir && item.name === targetFolder)) {
            throw conflict(`目标文件夹已存在：${targetFolder}`);
          }
          if (pending.name !== targetFolder) await pan.rename(String(sourceId), targetFolder);
          let renamed = 0;
          let skipped = 0;
          if (episodes && episodes.length > 0) {
            const seasonCids = new Map();
            for (const episode of episodes) {
              try {
                const seasonName = seasonFolderName(episode.season);
                let seasonCid = seasonCids.get(seasonName);
                if (!seasonCid) {
                  const rootChildren = await pan.listAll(String(sourceId));
                  seasonCid = rootChildren.find((item) => item.isDir && item.name === seasonName)?.id || null;
                  if (!seasonCid) {
                    try {
                      seasonCid = await pan.mkdir(String(sourceId), seasonName);
                    } catch (error) {
                      if (/已存在|exist/i.test(String(error.message))) {
                        const children = await pan.listAll(String(sourceId));
                        seasonCid = children.find((item) => item.isDir && item.name === seasonName)?.id || null;
                      }
                      if (!seasonCid) throw error;
                    }
                  }
                  seasonCids.set(seasonName, seasonCid);
                }
                const targetName = episodeFileName(targetFolder, episode.season, episode.episode, episode.ext);
                const seasonChildren = await pan.listAll(seasonCid);
                if (seasonChildren.some((item) => item.id !== episode.sourceId && item.name === targetName)) {
                  skipped += 1;
                  continue;
                }
                if (episode.sourceParentCid !== seasonCid) await pan.move(episode.sourceId, seasonCid);
                if (episode.sourceName !== targetName) await pan.rename(episode.sourceId, targetName);
                renamed += 1;
              } catch {
                skipped += 1;
              }
            }
          }
          message = episodes && episodes.length > 0
            ? `剧集文件夹已整理为 ${targetFolder}，已重命名 ${renamed} 集${skipped ? `，${skipped} 集跳过` : ''}`
            : `剧集文件夹已整理为 ${targetFolder}，检测到 ${nestedVideos.length} 个视频（含子目录），但未解析出季集号，已保留原文件名`;
        } else {
          if (videos.length !== 1) throw badRequest(`该文件夹内有 ${videos.length} 个视频，无法自动整理`);
          const video = videos[0];
          const targetFile = `${targetFolder}${path.extname(video.name)}`;
          if (video.name !== targetFile && children.some((item) => item.name === targetFile)) {
            throw conflict(`目标文件名已存在：${targetFile}`);
          }
          const parentChildren = await pan.listAll(target.cid);
          if (targetFolder !== pending.name && parentChildren.some((item) => item.isDir && item.name === targetFolder)) {
            throw conflict(`目标文件夹已存在：${targetFolder}`);
          }
          if (pending.name !== targetFolder) await pan.rename(String(sourceId), targetFolder);
          if (video.name !== targetFile) await pan.rename(video.id, targetFile);
          message = `文件夹已整理为 ${targetFolder}`;
        }
      } else {
        let folderCid = null;
        const parentChildren = await pan.listAll(target.cid);
        const existing = parentChildren.find((item) => item.isDir && item.name === targetFolder);
        if (existing) {
          folderCid = existing.id;
        } else {
          folderCid = await pan.mkdir(target.cid, targetFolder);
        }
        const targetFile = `${targetFolder}${path.extname(pending.name)}`;
        const children = await pan.listAll(folderCid);
        if (children.some((item) => item.name === targetFile)) {
          throw conflict(`目标文件夹内已存在：${targetFile}`);
        }
        await pan.move(String(sourceId), folderCid);
        if (pending.name !== targetFile) await pan.rename(String(sourceId), targetFile);
        message = `视频已整理为 ${targetFolder}/${targetFile}`;
      }
      this.store.mutate((state) => {
        const item = state.organizeTargets.find((entry) => entry.id === target.id);
        if (!item) return;
        item.pendingManual = (item.pendingManual || []).filter((entry) => entry.sourceId !== String(sourceId));
        const log = [
          {
            time: new Date(started).toISOString(),
            level: 'info',
            message: `手动识别：${pending.name}`,
            detail: `识别为 ${targetDetail}`,
          },
          {
            time: new Date().toISOString(),
            level: 'info',
            message: '手动整理完成',
            detail: message,
          },
        ];
        item.currentLog = [...(item.currentLog || []), ...log].slice(-300);
        item.lastSummary = `手动识别：${pending.name}`;
      });
      this.logs?.info('organize', `手动识别整理：${pending.name}`, {
        targetId: target.id,
        detail: message,
      });
      return {
        ok: true,
        message,
        target: this.store.state.organizeTargets.find((item) => item.id === target.id),
      };
    } catch (error) {
      this.store.mutate((state) => {
        const item = state.organizeTargets.find((entry) => entry.id === target.id);
        if (!item) return;
        item.currentLog = [
          ...(item.currentLog || []),
          {
            time: new Date().toISOString(),
            level: 'error',
            message: `手动识别失败：${pending.name}`,
            detail: error.message || '整理失败',
          },
        ].slice(-300);
      });
      throw error;
    } finally {
      this.applying = false;
    }
  }

  async hasVideosDeep(pan, folderId) {
    let children;
    try {
      children = await pan.listAll(folderId);
    } catch {
      return true;
    }
    for (const child of children) {
      if (child.isDir) {
        if (await this.hasVideosDeep(pan, child.id)) return true;
      } else if (this.isVideo(child.name)) {
        return true;
      }
    }
    return false;
  }

  async deleteSourceFolderIfNoVideos(pan, folderId, targetId = '') {
    if (!folderId || String(folderId) === String(targetId || '')) return false;
    if (await this.hasVideosDeep(pan, folderId)) return false;
    try {
      await pan.delete([folderId]);
      return true;
    } catch {
      return false;
    }
  }

  async pruneEmptySourceTree(pan, folderId) {
    let children;
    try {
      children = await pan.listAll(folderId);
    } catch {
      return false;
    }
    let remaining = 0;
    for (const child of children) {
      if (child.isDir) {
        const removed = await this.pruneEmptySourceTree(pan, child.id);
        if (!removed) remaining += 1;
      } else {
        remaining += 1;
      }
    }
    if (remaining !== 0) return false;
    try {
      await pan.delete([folderId]);
      return true;
    } catch {
      return false;
    }
  }

  async mergeDuplicate({ targetId, sourceId, mode = 'merge', deleteEmpty = true, force = false }) {
    if (this.applying) throw conflict('已有整理任务正在执行');
    if (this.runningTargets.size > 0) throw conflict('已有整理任务正在执行');
    const target = this.store.state.organizeTargets.find((item) => item.id === targetId);
    if (!target) throw notFound('整理目录不存在');
    const pending = (target.pendingDuplicates || []).find((item) => item.sourceId === String(sourceId));
    if (!pending) throw notFound('该重复条目不在列表中，可能已被处理，请重新运行一次整理');
    if (!['merge', 'keep', 'delete'].includes(mode)) throw badRequest('重复处理方式不正确');
    if (mode === 'merge' && pending.sourceSha1 && pending.targetSha1 && pending.sourceSha1 === pending.targetSha1) {
      throw conflict('两个视频的 SHA1 相同，属于完全重复，请使用“删除重复文件夹”');
    }
    const pan = this.pan(target.accountId);
    this.applying = true;
    const started = Date.now();
    try {
      let message = '';
      if (pending.kind === 'multi-folder') {
        if (mode === 'delete') {
          await pan.delete([pending.sourceId]);
          message = `已删除重复多版本源文件夹：${pending.sourceName}`;
        } else if (mode === 'merge') {
          const sourceChildren = await pan.listAll(pending.sourceId);
          const sourceVideos = sourceChildren.filter((item) => !item.isDir && this.isVideo(item.name));
          const targetChildren = await pan.listAll(pending.targetId);
          if (sourceVideos.length === 0) {
            throw conflict('源多版本文件夹内已经没有视频，请重新运行整理后再处理');
          }
          const targetNames = new Set(targetChildren.map((item) => item.name));
          let moved = 0;
          for (const sourceVideo of sourceVideos) {
            const ext = path.extname(sourceVideo.name);
            let targetFile = `${pending.targetFolder} - ${versionSuffix(sourceVideo.name)}${ext}`;
            let counter = 2;
            while (targetNames.has(targetFile)) {
              targetFile = `${pending.targetFolder} - 版本${counter}${ext}`;
              counter += 1;
            }
            await pan.move(sourceVideo.id, pending.targetId);
            await pan.rename(sourceVideo.id, targetFile);
            targetNames.add(targetFile);
            moved += 1;
          }
          const removed = await this.deleteSourceFolderIfNoVideos(pan, pending.sourceId, pending.targetId);
          message = `已合并 ${moved} 个视频到 ${pending.targetFolder} 多版本${removed ? '，已删除源文件夹' : ''}`;
        } else {
          throw conflict('多版本文件夹重复请选择“合并为多版本”或“删除重复”');
        }
      } else if (pending.kind === 'av-video') {
        if (mode === 'delete') {
          if (!pending.exactDuplicate && !force) throw conflict('只有 SHA1 相同的重复视频才能直接删除');
          await pan.delete([pending.sourceId]);
          message = `已删除重复视频：${pending.sourceVideoName}`;
        } else if (mode === 'merge') {
          const targetChildren = await pan.listAll(pending.targetId);
          const ext = path.extname(pending.sourceVideoName || '');
          let targetFile = pending.suggestedFile
            || `${pending.targetName} - ${versionSuffix(pending.sourceVideoName)}${ext}`;
          let counter = 2;
          while (targetChildren.some((item) => item.name === targetFile)) {
            targetFile = `${pending.targetName} - 版本${counter}${ext}`;
            counter += 1;
          }
          await pan.move(pending.sourceId, pending.targetId);
          await pan.rename(pending.sourceId, targetFile);
          message = `已合并视频多版本：${targetFile}`;
        } else {
          throw conflict('视频重复请选择“合并为多版本”或“删除重复视频”');
        }
      } else if (pending.kind === 'episode') {
        if (mode === 'merge' || mode === 'keep') {
          if (!pending.targetSeasonId || !pending.suggestedFile) {
            throw conflict('剧集重复信息已过期，请重新运行整理');
          }
          const seasonChildren = await pan.listAll(pending.targetSeasonId);
          if (seasonChildren.some((item) => item.name === pending.suggestedFile)) {
            throw conflict(`目标多版本文件已存在：${pending.suggestedFile}`);
          }
          if (String(pending.sourceParentCid || '') !== String(pending.targetSeasonId)) {
            await pan.move(pending.sourceId, pending.targetSeasonId);
          }
          await pan.rename(pending.sourceId, pending.suggestedFile);
          message = mode === 'keep'
            ? `已保留为剧集多版本：${pending.suggestedFile}`
            : `已合并剧集多版本：${pending.suggestedFile}`;
        } else if (mode === 'delete') {
          if (!pending.exactDuplicate && !force) {
            throw conflict('只有 SHA1 相同的重复剧集文件才能直接删除');
          }
          await pan.delete([pending.sourceId]);
          message = `已删除重复剧集文件：${pending.sourceVideoName}`;
        } else {
          throw conflict('剧集重复请选择“合并为多版本”或“删除重复文件”');
        }
        const sourceRootId = pending.sourceParentId;
        if (sourceRootId && String(sourceRootId) !== String(pending.targetSeriesId || '')) {
          await this.deleteSourceFolderIfNoVideos(pan, sourceRootId, pending.targetSeriesId);
        }
      } else if (mode === 'delete') {
        if (!pending.exactDuplicate && !force) throw conflict('只有 SHA1 相同的完全重复文件夹才能直接删除');
        const sourceChildren = await pan.listAll(pending.sourceId);
        const targetChildren = await pan.listAll(pending.targetId);
        const sourceVideos = sourceChildren.filter((item) => !item.isDir && this.isVideo(item.name));
        const targetVideos = targetChildren.filter((item) => !item.isDir && this.isVideo(item.name));
        if (sourceVideos.length !== 1 || targetVideos.length !== 1) {
          throw conflict('源或目标目录已经不是单视频状态，请重新运行整理后再处理');
        }
        if (!force && (!sourceVideos[0].sha1 || sourceVideos[0].sha1 !== targetVideos[0].sha1)) {
          throw conflict('视频 SHA1 已变化，不能直接删除，请重新运行整理');
        }
        await pan.delete([pending.sourceId]);
        message = `已删除重复源文件夹：${pending.sourceName}`;
      } else if (mode === 'merge') {
        const sourceChildren = await pan.listAll(pending.sourceId);
        const targetChildren = await pan.listAll(pending.targetId);
        const sourceVideos = sourceChildren.filter((item) => !item.isDir && this.isVideo(item.name));
        const sourceDirs = sourceChildren.filter((item) => item.isDir);
        const targetVideos = targetChildren.filter((item) => !item.isDir && this.isVideo(item.name));
        if (sourceVideos.length !== 1) {
          throw conflict('源文件夹已经不是单视频状态，请重新运行整理后再处理');
        }
        if (targetVideos.length !== 1) {
          throw conflict('目标文件夹已经不是单视频状态，请重新运行整理后再处理');
        }
        const sourceVideo = sourceVideos[0];
        const ext = path.extname(sourceVideo.name);
        let targetFile = pending.suggestedFile || `${pending.targetName} - ${versionSuffix(sourceVideo.name)}${ext}`;
        let counter = 2;
        while (targetChildren.some((item) => item.name === targetFile)) {
          targetFile = `${pending.targetName} - 版本${counter}${ext}`;
          counter += 1;
        }
        const targetBase = targetFile.slice(0, targetFile.length - ext.length);
        await pan.move(sourceVideo.id, pending.targetId);
        await pan.rename(sourceVideo.id, targetFile);
        targetChildren.push({ id: sourceVideo.id, name: targetFile, isDir: false });
        const extras = sourceChildren.filter((item) => !item.isDir && item.id !== sourceVideo.id);
        for (const extra of extras) {
          const extraExt = path.extname(extra.name);
          const language = extra.name.match(/\.([a-z]{2,3})\.(?:srt|ass|ssa|sup|vtt)$/i)?.[1];
          const baseName = language ? `${targetBase}.${language}${extraExt}` : `${targetBase}${extraExt}`;
          let extraName = baseName;
          let extraCounter = 2;
          while (targetChildren.some((item) => item.name === extraName)) {
            extraName = `${targetBase} - ${extraCounter}${extraExt}`;
            extraCounter += 1;
          }
          await pan.move(extra.id, pending.targetId);
          await pan.rename(extra.id, extraName);
          targetChildren.push({ id: extra.id, name: extraName, isDir: false });
        }
        let movedDirs = 0;
        for (const dir of sourceDirs) {
          let dirName = dir.name;
          let dirCounter = 2;
          while (targetChildren.some((item) => item.name === dirName)) {
            dirName = `${dir.name} - ${dirCounter}`;
            dirCounter += 1;
          }
          if (dirName !== dir.name) await pan.rename(dir.id, dirName);
          await pan.move(dir.id, pending.targetId);
          targetChildren.push({ id: dir.id, name: dirName, isDir: true });
          movedDirs += 1;
        }
        let deleteNote = '';
        if (deleteEmpty) {
          const removed = await this.deleteSourceFolderIfNoVideos(pan, pending.sourceId, pending.targetId);
          deleteNote = removed ? '，已删除源文件夹' : '，源文件夹仍有视频，未删除';
        }
        message = `已合并为多版本：${targetFile}${extras.length ? `，同时移动 ${extras.length} 个字幕/附件` : ''}${movedDirs ? `，移动 ${movedDirs} 个子目录` : ''}${deleteNote}`;
      } else {
        const parentChildren = await pan.listAll(target.cid);
        let version = 2;
        let newFolder = `${pending.targetName} - 版本${version}`;
        while (parentChildren.some((item) => item.isDir && item.name === newFolder)) {
          version += 1;
          newFolder = `${pending.targetName} - 版本${version}`;
        }
        const sourceChildren = await pan.listAll(pending.sourceId);
        const sourceVideos = sourceChildren.filter((item) => !item.isDir && this.isVideo(item.name));
        const sourceVideo = sourceVideos[0];
        await pan.rename(pending.sourceId, newFolder);
        if (sourceVideo) {
          await pan.rename(sourceVideo.id, `${newFolder}${path.extname(sourceVideo.name)}`);
        }
        message = `已保留两个文件夹：${newFolder}`;
      }
      this.store.mutate((state) => {
        const item = state.organizeTargets.find((entry) => entry.id === target.id);
        if (!item) return;
        item.pendingDuplicates = (item.pendingDuplicates || []).filter((entry) => entry.sourceId !== String(sourceId));
        if (Number(item.pending) > 0) item.pending = Number(item.pending) - 1;
        if (Number(item.organized || 0) < Number(item.total || 0)) {
          item.organized = Number(item.organized || 0) + 1;
        }
        item.currentLog = [
          ...(item.currentLog || []),
          {
            time: new Date(started).toISOString(),
            level: 'info',
            message: `处理重复：${pending.sourceName}`,
            detail: message,
          },
        ].slice(-300);
        item.lastSummary = `重复处理：${pending.sourceName}`;
      });
      this.logs?.info('organize', `重复处理：${pending.sourceName}`, {
        targetId: target.id,
        detail: message,
      });
      return {
        ok: true,
        message,
        target: this.store.state.organizeTargets.find((item) => item.id === target.id),
      };
    } catch (error) {
      this.store.mutate((state) => {
        const item = state.organizeTargets.find((entry) => entry.id === target.id);
        if (!item) return;
        item.currentLog = [
          ...(item.currentLog || []),
          {
            time: new Date().toISOString(),
            level: 'error',
            message: `重复处理失败：${pending.sourceName}`,
            detail: error.message || '重复处理失败',
          },
        ].slice(-300);
      });
      throw error;
    } finally {
      this.applying = false;
    }
  }

  /**
   * 批量处理重复冲突。只允许 keep（保留两个文件夹）或 delete（删除 SHA1 完全重复）。
   */
  async mergeDuplicates({ targetId, sourceIds = [], mode = 'keep', deleteEmpty = false, allowNonExact = false }) {
    if (this.applying) throw conflict('已有整理任务正在执行');
    if (this.runningTargets.size > 0) throw conflict('已有整理任务正在执行');
    if (!['keep', 'delete', 'merge'].includes(mode)) throw badRequest('批量处理方式不正确');
    const target = this.store.state.organizeTargets.find((item) => item.id === targetId);
    if (!target) throw notFound('整理目录不存在');
    const ids = [...new Set((Array.isArray(sourceIds) ? sourceIds : []).map(String).filter(Boolean))];
    if (ids.length === 0) throw badRequest('请先选择要处理的重复项');
    const pending = target.pendingDuplicates || [];
    const selected = pending.filter((item) => ids.includes(String(item.sourceId)));
    if (selected.length === 0) throw badRequest('所选条目已不在重复列表中，请重新运行整理');
    let actionable = selected;
    if (mode === 'delete' && !allowNonExact) {
      actionable = selected.filter((item) => item.exactDuplicate);
    } else if (mode === 'merge') {
      actionable = selected.filter((item) => !item.exactDuplicate);
    }
    const actionableSet = new Set(actionable.map((item) => item.sourceId));
    const skipped = selected
      .filter((item) => !actionableSet.has(item.sourceId))
      .map((item) => ({
        sourceId: item.sourceId,
        sourceName: item.sourceName,
        reason: mode === 'keep'
          ? '剧集重复不支持保留两个文件夹，请逐条合并或删除'
          : mode === 'merge'
            ? 'SHA1 完全相同，请用删除重复文件夹'
            : '不是 SHA1 完全重复，不能批量删除',
      }));
    const results = [];
    for (const item of actionable) {
      try {
        const result = await this.mergeDuplicate({
          targetId,
          sourceId: item.sourceId,
          mode,
          deleteEmpty: mode === 'merge' ? true : false,
          force: mode === 'delete' && allowNonExact,
        });
        results.push({ sourceId: item.sourceId, sourceName: item.sourceName, status: 'success', message: result.message });
      } catch (error) {
        results.push({
          sourceId: item.sourceId,
          sourceName: item.sourceName,
          status: 'failed',
          message: error.message || '处理失败',
        });
      }
    }
    const success = results.filter((item) => item.status === 'success').length;
    const failed = results.filter((item) => item.status === 'failed').length;
    return {
      ok: failed === 0,
      mode,
      success,
      failed,
      skipped: skipped.length,
      results,
      skippedItems: skipped,
      target: this.store.state.organizeTargets.find((item) => item.id === target.id),
    };
  }

  /**
   * 递归收集剧集文件夹里的视频并解析季/集；不是剧集结构时返回 null。
   */
  async collectSeriesEpisodes(dir, listFolder, { force = false } = {}) {
    const episodes = [];
    const maxDepth = Math.min(Math.max(Number(this.store.settings.organizeScanDepth) || 3, 1), 5);
    const walk = async (folderId, folderName, parentNames, depth) => {
      if (depth > maxDepth) return;
      const children = await listFolder(folderId);
      const videos = children.filter((item) => !item.isDir && this.isVideo(item.name));
      const subdirs = children.filter((item) => item.isDir);
      const seasonHere = parseSeasonText(folderName) !== null;
      const numberedVideos = videos.filter((video) => /^\s*\d{1,3}(?=[.\s_-]|$)/.test(String(video.name || ''))).length;
      const loose = seasonHere
        || depth > 0
        || force
        || (videos.length > 1 && numberedVideos >= 2)
        || (parentNames.length === 0 && videos.length > 1 && /\{tmdb-\d+\}/i.test(folderName));
      const recovered = depth === 0 && parentNames.length === 0 && force
        ? recoverVersionedEpisodeSequence(videos, folderName)
        : null;
      const recoveredIds = new Set((recovered || []).map((entry) => String(entry.video.id)));
      if (recovered) {
        for (const { video, index } of recovered) {
          const ext = path.extname(video.name);
          episodes.push({
            sourceId: video.id,
            sourceName: video.name,
            sourceParentCid: folderId,
            sourceParentName: folderName,
            sourceStem: path.basename(video.name, ext),
            ext,
            season: 1,
            episode: index,
            explicitSeason: false,
            size: video.size || 0,
            sha1: video.sha1 || '',
          });
        }
      }
      for (const video of videos) {
        if (recoveredIds.has(String(video.id))) continue;
        const info = parseEpisodeInfo(video.name, [...parentNames, folderName], { loose });
        if (!info) continue;
        const ext = path.extname(video.name);
        episodes.push({
          sourceId: video.id,
          sourceName: video.name,
          sourceParentCid: folderId,
          sourceParentName: folderName,
          sourceStem: path.basename(video.name, ext),
          ext,
          season: info.season,
          episode: info.episode,
          explicitSeason: info.explicitSeason,
          size: video.size || 0,
          sha1: video.sha1 || '',
        });
      }
      for (const subdir of subdirs) {
        if (/^(extras?|特典|花絮|sample|预告|字幕|subs?|scans?)$/i.test(subdir.name)) continue;
        await walk(subdir.id, subdir.name, [...parentNames, folderName], depth + 1);
      }
    };
    await walk(dir.id, dir.name, [], 0);
    if (episodes.length === 0) return null;
    const strong = TV_RE.test(dir.name)
      || episodes.some((item) => item.explicitSeason)
      || episodes.length > 1;
    if (!strong && !force) return null;
    episodes.sort((left, right) => (left.season - right.season) || (left.episode - right.episode));
    return episodes;
  }

  async previewAv({ cid, allowAI = true, accountId = '', onProgress = null }) {
    const account = accountId ? this.store.getAccount(accountId) : this.store.activeAccount;
    if (!accountHasCredentials(account) && !(!account && this.store.settings.cookie)) {
      throw new AppError(401, '请先连接 115、123 或光鸭云盘账号', 'pan_not_connected');
    }
    if (!isPanItemId(cid)) throw badRequest('目录 ID 不正确');
    this.prune();
    const pan = this.pan(accountId);
    const avPrefixes = this.avPrefixes();
    const entries = await pan.listAll(String(cid), {
      onPage: (result, loaded) => {
        const total = Number(result.total) || loaded;
        onProgress?.({
          phase: '读取目录',
          percent: total ? Math.min(15, Math.max(1, Math.round((loaded / total) * 15))) : 2,
          processed: loaded,
          total,
          remaining: Math.max(0, total - loaded),
          label: `读取目录 ${loaded}/${total}`,
          detail: '正在从网盘获取文件列表',
        });
      },
    });
    const dirs = entries.filter((item) => item.isDir);
    const videos = entries.filter((item) => !item.isDir && this.isVideo(item.name));
    const scanTotal = dirs.length + videos.length;
    const existingFolders = new Map(dirs.map((item) => [item.name.toLowerCase(), item]));
    const operations = [];
    const skipped = [];
    const duplicates = [];
    const ctx = { aiCalls: 0 };
    let candidateCount = 0;
    let unorganizedCount = 0;
    const totalCount = dirs.length + videos.length;
    const add = (operation) => {
      if (operations.length >= MAX_ITEMS) return false;
      operations.push({ id: crypto.randomBytes(6).toString('hex'), ...operation });
      return true;
    };
    const report = (index, label, detail = '') => {
      if (!onProgress) return;
      onProgress({
        phase: '扫描',
        percent: totalCount ? 15 + Math.round((index / totalCount) * 45) : 60,
        processed: index,
        total: totalCount,
        remaining: Math.max(0, totalCount - index),
        pending: unorganizedCount,
        pendingOps: candidateCount,
        unorganized: unorganizedCount,
        organized: Math.max(0, index - unorganizedCount),
        label,
        detail,
      });
    };

    for (let index = 0; index < dirs.length; index += 1) {
      const dir = dirs[index];
      if (/ - 版本\d+$/i.test(dir.name)) {
        skipped.push({
          name: dir.name,
          kind: 'folder',
          sourceId: dir.id,
          reason: '已保留的版本文件夹，跳过重复检测',
        });
        continue;
      }
      report(index, `扫描 ${index + 1}/${dirs.length + videos.length}：${dir.name}`, '正在识别番号...');
      const result = await recognizeAv(dir.name, {
        isFolder: true,
        settings: this.store.settings,
        allowAI,
        ctx,
        prefixes: avPrefixes,
      });
      if (!result.ok) {
        unorganizedCount += 1;
        skipped.push({
          name: dir.name,
          kind: 'folder',
          sourceId: dir.id,
          reason: result.reason,
          manual: Boolean(result.manual),
          parsedCode: result.parsed?.code || '',
          namingMode: 'av',
        });
        continue;
      }
      const targetFolder = result.target;
      const sourceParsed = result.parsed?.base ? result.parsed : parseAvCode(result.code, { prefixes: avPrefixes });
      let duplicateTarget = existingFolders.get(targetFolder.toLowerCase());
      if (!duplicateTarget && sourceParsed) {
        duplicateTarget = [...existingFolders.values()].find((folder) => (
          folder.id !== dir.id && parseAvCode(folder.name, { isFolder: true, prefixes: avPrefixes })?.base === sourceParsed.base
        )) || null;
      }
      if (duplicateTarget && duplicateTarget.id !== dir.id) {
        const targetParsed = parseAvCode(duplicateTarget.name, { isFolder: true, prefixes: avPrefixes });
        if (targetParsed && sourceParsed && targetParsed.base === sourceParsed.base) {
          const sourceChildren = await pan.listAll(dir.id);
          const targetChildren = await pan.listAll(duplicateTarget.id);
          const sourceVideos = sourceChildren.filter((item) => !item.isDir && this.isVideo(item.name));
          const targetVideos = targetChildren.filter((item) => !item.isDir && this.isVideo(item.name));
          const sourceDirs = sourceChildren.filter((item) => item.isDir);
          const sameSha1 = Boolean(
            sourceVideos[0]?.sha1
            && targetVideos[0]?.sha1
            && sourceVideos[0].sha1 === targetVideos[0].sha1,
          );
          if (sourceVideos.length === 1 && targetVideos.length === 1) {
            const sourceVideo = sourceVideos[0];
            const targetVideo = targetVideos[0];
            const ext = path.extname(sourceVideo.name);
            let suggestedFile = `${duplicateTarget.name} - ${versionSuffix(sourceVideo.name)}${ext}`;
            let counter = 2;
            while (targetChildren.some((item) => item.name === suggestedFile)) {
              suggestedFile = `${duplicateTarget.name} - 版本${counter}${ext}`;
              counter += 1;
            }
            const suspectedSame = Boolean(
              sameSha1
              || (sourceVideo.size > 0 && sourceVideo.size === targetVideo.size),
            );
            if (sameSha1 && add({
              kind: 'auto-delete-folder',
              sourceId: dir.id,
              sourceName: dir.name,
              targetFolder: duplicateTarget.name,
              source: result.source || 'local',
            })) {
              continue;
            }
            duplicates.push({
              id: crypto.randomBytes(6).toString('hex'),
              sourceId: dir.id,
              sourceName: dir.name,
              sourceVideoId: sourceVideo.id,
              sourceVideoName: sourceVideo.name,
              sourceSize: sourceVideo.size || 0,
              sourceSha1: sourceVideo.sha1 || '',
              sourceExtraFiles: sourceChildren
                .filter((item) => !item.isDir && item.id !== sourceVideo.id)
                .map((item) => ({ id: item.id, name: item.name })),
              sourceDirs: sourceDirs.map((item) => ({ id: item.id, name: item.name })),
              targetId: duplicateTarget.id,
              targetName: duplicateTarget.name,
              targetVideoId: targetVideo.id,
              targetVideoName: targetVideo.name,
              targetSize: targetVideo.size || 0,
              targetSha1: targetVideo.sha1 || '',
              targetFolder: duplicateTarget.name,
              suggestedFile,
              exactDuplicate: sameSha1,
              suspectedSame,
              namingMode: 'av',
              reason: sameSha1
                ? '源视频与目标视频 SHA1 相同，属于完全重复'
                : suspectedSame
                  ? '目标文件夹已存在，疑似相同视频'
                  : '目标文件夹已存在，可合并为多版本',
            });
            skipped.push({
              name: dir.name,
              kind: 'folder',
              sourceId: dir.id,
              duplicate: true,
              reason: sameSha1 ? '目标文件夹已存在，已标记为完全重复' : '目标文件夹已存在，已标记为重复冲突',
            });
            unorganizedCount += 1;
            continue;
          }
          if (sourceVideos.length > 1 || targetVideos.length > 1) {
            const firstSource = sourceVideos[0] || {};
            const firstTarget = targetVideos[0] || {};
            const ext = path.extname(firstSource.name || '');
            duplicates.push({
              id: crypto.randomBytes(6).toString('hex'),
              kind: 'multi-folder',
              namingMode: 'av',
              sourceId: dir.id,
              sourceName: dir.name,
              sourceVideos: sourceVideos.map((item) => ({
                id: item.id,
                name: item.name,
                size: item.size || 0,
                sha1: item.sha1 || '',
              })),
              multiVideoCount: sourceVideos.length,
              sourceVideoId: firstSource.id || '',
              sourceVideoName: firstSource.name || '',
              sourceSize: sourceVideos.reduce((sum, item) => sum + (Number(item.size) || 0), 0),
              sourceSha1: '',
              sourceExtraFiles: sourceChildren
                .filter((item) => !item.isDir && !this.isVideo(item.name))
                .map((item) => ({ id: item.id, name: item.name })),
              sourceDirs: sourceDirs.map((item) => ({ id: item.id, name: item.name })),
              targetId: duplicateTarget.id,
              targetName: duplicateTarget.name,
              targetVideos: targetVideos.map((item) => ({
                id: item.id,
                name: item.name,
                size: item.size || 0,
                sha1: item.sha1 || '',
              })),
              targetVideoId: firstTarget.id || '',
              targetVideoName: firstTarget.name || '',
              targetSize: targetVideos.reduce((sum, item) => sum + (Number(item.size) || 0), 0),
              targetSha1: '',
              targetFolder: duplicateTarget.name,
              suggestedFile: `${duplicateTarget.name} - ${versionSuffix(firstSource.name || '')}${ext}`,
              exactDuplicate: false,
              suspectedSame: false,
              reason: '目标文件夹已存在，文件夹内有多个视频，可合并多版本或删除源文件夹',
            });
            skipped.push({
              name: dir.name,
              kind: 'folder',
              sourceId: dir.id,
              duplicate: true,
              reason: '目标文件夹已存在，已标记为多版本文件夹重复',
            });
            unorganizedCount += 1;
            continue;
          }
          unorganizedCount += 1;
          skipped.push({
            name: dir.name,
            kind: 'folder',
            sourceId: dir.id,
            reason: `目标文件夹「${duplicateTarget.name}」已存在（源目录：${sourceVideos.length} 个视频、${sourceChildren.length - sourceVideos.length} 个其他项目、${sourceDirs.length} 个子目录）`,
          });
          continue;
        }
        unorganizedCount += 1;
        skipped.push({ name: dir.name, kind: 'folder', sourceId: dir.id, reason: `目标文件夹「${targetFolder}」已存在` });
        continue;
      }
      const children = await pan.listAll(dir.id);
      const childVideos = children.filter((item) => !item.isDir && this.isVideo(item.name));
      if (childVideos.length === 0) {
        candidateCount += 1;
        unorganizedCount += 1;
        add({
          kind: 'delete',
          sourceId: dir.id,
          sourceName: dir.name,
          targetFolder: '删除（无视频）',
          source: result.source,
        });
        continue;
      }
      if (childVideos.length > 1) {
        if (dir.name === targetFolder) {
          skipped.push({
            name: dir.name,
            kind: 'folder',
            sourceId: dir.id,
            reason: '多版本番号文件夹，已符合规范，无需整理',
          });
          continue;
        }
        candidateCount += 1;
        unorganizedCount += 1;
        add({
          kind: 'folder',
          sourceId: dir.id,
          sourceName: dir.name,
          targetFolder,
          targetFile: null,
          folderNeedsRename: true,
          source: result.source,
          code: result.code,
          aiUsed: result.aiUsed,
        });
        continue;
      }
      const expectedFile = `${targetFolder}${path.extname(childVideos[0].name)}`;
      if (dir.name === targetFolder && childVideos[0].name === expectedFile) {
        skipped.push({ name: dir.name, kind: 'folder', sourceId: dir.id, reason: '番号和文件名已符合规范，无需整理' });
        continue;
      }
      candidateCount += 1;
      unorganizedCount += 1;
      add({
        kind: 'folder',
        sourceId: dir.id,
        sourceName: dir.name,
        targetFolder,
        targetFile: null,
        folderNeedsRename: dir.name !== targetFolder,
        source: result.source,
        code: result.code,
        aiUsed: result.aiUsed,
      });
    }

    for (let index = 0; index < videos.length; index += 1) {
      const video = videos[index];
      const videoStem = path.basename(video.name, path.extname(video.name));
      if (/ - 版本\d+$/i.test(videoStem)) {
        skipped.push({
          name: video.name,
          kind: 'video',
          sourceId: video.id,
          reason: '已保留的版本文件，跳过重复检测',
        });
        continue;
      }
      report(dirs.length + index, `扫描 ${dirs.length + index + 1}/${dirs.length + videos.length}：${video.name}`, '正在识别番号...');
      const result = await recognizeAv(video.name, {
        isFolder: false,
        settings: this.store.settings,
        allowAI,
        ctx,
        prefixes: avPrefixes,
      });
      if (!result.ok) {
        unorganizedCount += 1;
        skipped.push({
          name: video.name,
          kind: 'video',
          sourceId: video.id,
          reason: result.reason,
          manual: Boolean(result.manual),
          parsedCode: result.parsed?.code || '',
          namingMode: 'av',
        });
        continue;
      }
      const targetFolder = result.target;
      const targetFile = `${targetFolder}${path.extname(video.name)}`;
      const existing = existingFolders.get(targetFolder.toLowerCase());
      if (existing) {
        const children = await pan.listAll(existing.id);
        const targetVideo = children.find((item) => !item.isDir && item.name === targetFile);
        if (targetVideo) {
          const sameSha1 = Boolean(video.sha1 && targetVideo.sha1 && video.sha1 === targetVideo.sha1);
          if (sameSha1 && add({
            kind: 'auto-delete-video',
            sourceId: video.id,
            sourceName: video.name,
            targetFolder: existing.name,
            source: result.source || 'local',
          })) {
            continue;
          }
          const ext = path.extname(video.name);
          let suggestedFile = `${existing.name} - ${versionSuffix(video.name)}${ext}`;
          let counter = 2;
          while (children.some((item) => item.name === suggestedFile)) {
            suggestedFile = `${existing.name} - 版本${counter}${ext}`;
            counter += 1;
          }
          duplicates.push({
            id: crypto.randomBytes(6).toString('hex'),
            kind: 'av-video',
            namingMode: 'av',
            sourceId: video.id,
            sourceName: video.name,
            sourceVideoId: video.id,
            sourceVideoName: video.name,
            sourceSize: video.size || 0,
            sourceSha1: video.sha1 || '',
            targetId: existing.id,
            targetName: existing.name,
            targetVideoId: targetVideo.id,
            targetVideoName: targetVideo.name,
            targetSize: targetVideo.size || 0,
            targetSha1: targetVideo.sha1 || '',
            targetFolder: existing.name,
            suggestedFile,
            exactDuplicate: sameSha1,
            suspectedSame: Boolean(sameSha1 || (video.size > 0 && video.size === targetVideo.size)),
            reason: sameSha1
              ? '源视频与目标视频 SHA1 相同，属于完全重复'
              : '目标视频已存在，可合并为多版本或删除源视频',
          });
          skipped.push({
            name: video.name,
            kind: 'video',
            sourceId: video.id,
            duplicate: true,
            reason: sameSha1 ? '目标文件夹内已存在同番号视频，标记为完全重复' : '目标文件夹内已存在同番号视频，标记为重复冲突',
          });
          unorganizedCount += 1;
          continue;
        }
      }
      candidateCount += 1;
      unorganizedCount += 1;
      add({
        kind: 'root-video',
        sourceId: video.id,
        sourceName: video.name,
        targetFolder,
        targetFile,
        existingFolderCid: existing?.id || null,
        folderNeedsRename: false,
        source: result.source,
        code: result.code,
        aiUsed: result.aiUsed,
      });
    }

    const plan = {
      id: crypto.randomBytes(10).toString('hex'),
      cid: String(cid),
      createdAt: new Date().toISOString(),
      expiresAt: Date.now() + PLAN_TTL_MS,
      operations,
      skipped,
      duplicates,
      namingMode: 'av',
      stats: {
        folders: operations.filter((item) => item.kind === 'folder').length,
        rootVideos: operations.filter((item) => item.kind === 'root-video').length,
        aiUsed: operations.filter((item) => item.aiUsed).length,
        tmdbUsed: 0,
        skipped: skipped.length,
        duplicates: duplicates.length,
        total: totalCount,
        organized: Math.max(0, totalCount - unorganizedCount),
        unorganized: unorganizedCount,
        pending: unorganizedCount,
        pendingOps: candidateCount,
        planned: operations.length,
      },
    };
    this.plans.set(plan.id, plan);
    return plan;
  }

  async preview({ cid, allowAI = true, accountId = '', onProgress = null, namingMode = 'movie', mediaType = 'auto' }) {
    if (namingMode === 'av') {
      return this.previewAv({ cid, allowAI, accountId, onProgress });
    }
    const forceTv = mediaType === 'tv';
    const forceMovie = mediaType === 'movie';
    const account = accountId ? this.store.getAccount(accountId) : this.store.activeAccount;
    if (!accountHasCredentials(account) && !(!account && this.store.settings.cookie)) {
      throw new AppError(401, '请先连接 115、123 或光鸭云盘账号', 'pan_not_connected');
    }
    if (!isPanItemId(cid)) throw badRequest('目录 ID 不正确');
    this.prune();
    const pan = this.pan(accountId);
    const avPrefixes = this.avPrefixes();
    const entries = await pan.listAll(String(cid), {
      onPage: (result, loaded) => {
        const total = Number(result.total) || loaded;
        onProgress?.({
          phase: '读取目录',
          percent: total ? Math.min(15, Math.max(1, Math.round((loaded / total) * 15))) : 2,
          processed: loaded,
          total,
          remaining: Math.max(0, total - loaded),
          label: `读取目录 ${loaded}/${total}`,
          detail: '正在从网盘获取文件列表',
        });
      },
    });
    const dirs = entries.filter((item) => item.isDir);
    const videos = entries.filter((item) => !item.isDir);
    const scanTotal = dirs.length + videos.length;
    const reportScan = (index, label, detail = '') => {
      if (!onProgress) return;
      const percent = scanTotal ? 15 + Math.round((index / scanTotal) * 45) : 60;
      onProgress({
        phase: '扫描',
        percent,
        processed: index,
        total: scanTotal,
        remaining: Math.max(0, scanTotal - index),
        label,
        detail,
      });
    };
    const existingFolders = new Map(dirs.map((item) => [item.name.toLowerCase(), item]));
    const operations = [];
    const skipped = [];
    const duplicates = [];
    const ctx = { aiCalls: 0 };
    let tmdbUsed = 0;
    let aiUsed = 0;
    const folderChildrenCache = new Map();
    const listFolder = async (folderId) => {
      if (!folderChildrenCache.has(folderId)) {
        folderChildrenCache.set(folderId, await pan.listAll(folderId));
      }
      return folderChildrenCache.get(folderId);
    };
    const maxVideoDepth = 5;
    const folderHasVideoDeep = async (folderId, depth = 0) => {
      const children = await listFolder(folderId);
      if (children.some((item) => !item.isDir && this.isVideo(item.name))) return true;
      if (depth >= maxVideoDepth) return false;
      for (const child of children) {
        if (!child.isDir) continue;
        if (await folderHasVideoDeep(child.id, depth + 1)) return true;
      }
      return false;
    };

    const add = (operation) => {
      if (operations.length >= MAX_ITEMS) return false;
      operations.push({ id: crypto.randomBytes(6).toString('hex'), ...operation });
      return true;
    };

    for (let dirIndex = 0; dirIndex < dirs.length; dirIndex += 1) {
      if (operations.length >= MAX_ITEMS) break;
      const dir = dirs[dirIndex];
      reportScan(dirIndex, `扫描 ${dirIndex + 1}/${scanTotal}：${dir.name}`, '正在识别目录...');
      const directChildren = await listFolder(dir.id);
      const hasDirectVideo = directChildren.some((item) => !item.isDir && this.isVideo(item.name));
      if (!hasDirectVideo && !(await folderHasVideoDeep(dir.id))) {
        add({
          kind: 'delete',
          sourceId: dir.id,
          sourceName: dir.name,
          targetFolder: '删除（无视频）',
          targetFile: null,
          reason: '文件夹内没有视频文件',
          source: 'local',
        });
        continue;
      }
      const seriesEpisodes = await this.collectSeriesEpisodes(dir, listFolder, { force: forceTv });
      if (seriesEpisodes && !forceMovie) {
        const canonical = canonicalTargetName(dir.name);
        const result = canonical
          ? {
              ok: true,
              title: canonical.title,
              year: canonical.year,
              tmdbId: canonical.tmdbId,
              target: canonical.target,
              source: 'local',
              aiUsed: false,
              parsed: canonical,
              mediaType: 'tv',
            }
          : await recognize(dir.name, {
              isFolder: true,
              settings: this.store.settings,
              allowAI,
              ctx,
              mediaType: 'tv',
            });
        if (!result.ok) {
          skipped.push({
            name: dir.name,
            kind: 'folder',
            sourceId: dir.id,
            reason: result.reason,
            manual: Boolean(result.manual),
            mediaType: 'tv',
            parsedTitle: result.parsed?.title || '',
            parsedYear: result.parsed?.year || null,
            parsedTmdbId: result.parsed?.tmdbId || '',
          });
          continue;
        }
        if (result.source === 'tmdb') tmdbUsed += 1;
        if (result.aiUsed) aiUsed += 1;
        const targetFolder = result.target;
        const existing = existingFolders.get(targetFolder.toLowerCase());
        let existingFolderCid = null;
        if (dir.name === targetFolder) {
          existingFolderCid = dir.id;
        } else if (existing && existing.id !== dir.id) {
          const targetParsed = parseMediaName(existing.name, { isFolder: true });
          if (targetParsed.tmdbId && targetParsed.tmdbId !== result.tmdbId) {
            skipped.push({
              name: dir.name,
              kind: 'folder',
              sourceId: dir.id,
              reason: `目标目录已存在且 TMDB ID 不一致：${existing.name}`,
            });
            continue;
          }
          existingFolderCid = existing.id;
        }
        let episodes = [];
        const seenEpisodes = new Map();
        const episodeTargetFolderCid = existingFolderCid || dir.id;
        const episodeTargetChildren = await listFolder(episodeTargetFolderCid);
        for (const episode of seriesEpisodes) {
          const key = `${episode.season}-${episode.episode}`;
          const versionedStem = episodeFileName(targetFolder, episode.season, episode.episode);
          if (isVersionedEpisodeName(episode.sourceName, versionedStem)) {
            continue;
          }
          if (seenEpisodes.has(key)) {
            const targetEpisode = seenEpisodes.get(key);
            const targetStem = versionedStem;
            let suggestedFile = `${targetStem} - ${versionSuffix(episode.sourceName)}${episode.ext}`;
            let versionCounter = 2;
            while (episodeTargetChildren.some((item) => item.name === suggestedFile)) {
              suggestedFile = `${targetStem} - 版本${versionCounter}${episode.ext}`;
              versionCounter += 1;
            }
            const sameSha1 = Boolean(
              episode.sha1 && targetEpisode.sha1 && episode.sha1 === targetEpisode.sha1,
            );
            const suspectedSame = Boolean(
              sameSha1 || (episode.size > 0 && episode.size === targetEpisode.size),
            );
            if (sameSha1 && add({
              kind: 'auto-delete-episode',
              sourceId: episode.sourceId,
              sourceName: `${dir.name} / ${episode.sourceName}`,
              sourceParentId: dir.id,
              targetSeriesId: dir.id,
              targetFolder,
              source: 'local',
            })) {
              continue;
            }
            duplicates.push({
              id: crypto.randomBytes(6).toString('hex'),
              kind: 'episode',
              sourceId: episode.sourceId,
              sourceName: `${dir.name} / ${episode.sourceName}`,
              sourceVideoId: episode.sourceId,
              sourceVideoName: episode.sourceName,
              sourceParentId: dir.id,
              sourceParentCid: episode.sourceParentCid,
              sourceParentName: dir.name,
              targetSeriesId: dir.id,
              sourceSize: episode.size || 0,
              sourceSha1: episode.sha1 || '',
              targetId: targetEpisode.sourceId,
              targetName: `${dir.name} / ${targetEpisode.sourceName}`,
              targetVideoId: targetEpisode.sourceId,
              targetVideoName: targetEpisode.sourceName,
              targetSeasonId: targetEpisode.sourceParentCid,
              targetSeasonName: targetEpisode.sourceParentName,
              targetFolder,
              targetSize: targetEpisode.size || 0,
              targetSha1: targetEpisode.sha1 || '',
              suggestedFile,
              exactDuplicate: sameSha1,
              suspectedSame,
              reason: sameSha1
                ? '同一季同一集 SHA1 相同，属于完全重复'
                : suspectedSame
                  ? '同一季同一集已有文件，视频大小相同但 SHA1 不同'
                  : '同一季同一集已有文件，可合并为多版本',
            });
            skipped.push({
              name: `${dir.name} / ${episode.sourceName}`,
              kind: 'episode',
              sourceId: episode.sourceId,
              duplicate: true,
              reason: `同一季同一集重复：S${String(episode.season).padStart(2, '0')}E${String(episode.episode).padStart(2, '0')}`,
            });
            continue;
          }
          seenEpisodes.set(key, episode);
          episodes.push(episode);
        }
        if (episodes.length === 0) continue;
        const targetSeason = (episode) => seasonFolderName(episode.season);
        const targetName = (episode) => episodeFileName(targetFolder, episode.season, episode.episode, episode.ext);
        const alreadyStandard = dir.name === targetFolder
          && episodes.every((episode) => {
            if (episode.sourceParentName !== targetSeason(episode)) return false;
            const targetStem = episodeFileName(targetFolder, episode.season, episode.episode);
            return episode.sourceName === targetName(episode)
              || isVersionedEpisodeName(episode.sourceName, targetStem);
          });
        if (alreadyStandard) {
          skipped.push({
            name: dir.name,
            kind: 'folder',
            reason: '剧集目录和文件名已符合规范，无需整理',
          });
          continue;
        }
        if (existingFolderCid) {
          const targetFolderChildren = await listFolder(existingFolderCid);
          const targetSeasonDirs = new Map(
            targetFolderChildren.filter((child) => child.isDir).map((child) => [child.name, child]),
          );
          const keptEpisodes = [];
          for (const episode of episodes) {
            const seasonName = targetSeason(episode);
            const seasonDir = targetSeasonDirs.get(seasonName);
            if (!seasonDir) {
              keptEpisodes.push(episode);
              continue;
            }
            const seasonChildren = await listFolder(seasonDir.id);
            const targetStem = episodeFileName(targetFolder, episode.season, episode.episode);
            if (isVersionedEpisodeName(episode.sourceName, targetStem)) {
              if (String(episode.sourceParentCid) === String(seasonDir.id)) {
                continue;
              }
              keptEpisodes.push({ ...episode, targetNameOverride: episode.sourceName });
              continue;
            }
            const targetFile = seasonChildren.find((item) => (
              !item.isDir
              && this.isVideo(item.name)
              && path.basename(item.name, path.extname(item.name)).toLowerCase() === targetStem.toLowerCase()
            ));
            if (!targetFile) {
              keptEpisodes.push(episode);
              continue;
            }
            if (String(targetFile.id) === String(episode.sourceId)) {
              // 这一集已经在目标 Season 中且文件名规范，不需要再移动/重命名。
              continue;
            }
            const sameSha1 = Boolean(
              episode.sha1 && targetFile.sha1 && episode.sha1 === targetFile.sha1,
            );
            const suspectedSame = Boolean(
              sameSha1 || (episode.size > 0 && episode.size === targetFile.size),
            );
            if (sameSha1 && add({
              kind: 'auto-delete-episode',
              sourceId: episode.sourceId,
              sourceName: `${dir.name} / ${episode.sourceName}`,
              sourceParentId: dir.id,
              targetSeriesId: existingFolderCid || dir.id,
              targetFolder,
              source: 'local',
            })) {
              continue;
            }
            let suggestedFile = `${targetStem} - ${versionSuffix(episode.sourceName)}${episode.ext}`;
            let versionCounter = 2;
            while (seasonChildren.some((item) => item.name === suggestedFile)) {
              suggestedFile = `${targetStem} - 版本${versionCounter}${episode.ext}`;
              versionCounter += 1;
            }
            duplicates.push({
              id: crypto.randomBytes(6).toString('hex'),
              kind: 'episode',
              sourceId: episode.sourceId,
              sourceName: `${dir.name} / ${episode.sourceName}`,
              sourceVideoId: episode.sourceId,
              sourceVideoName: episode.sourceName,
              sourceParentId: dir.id,
              sourceParentCid: episode.sourceParentCid,
              sourceParentName: dir.name,
              targetSeriesId: existingFolderCid,
              sourceSize: episode.size || 0,
              sourceSha1: episode.sha1 || '',
              targetId: targetFile.id,
              targetName: `${targetFolder} / ${seasonName}`,
              targetVideoId: targetFile.id,
              targetVideoName: targetFile.name,
              targetSeasonId: seasonDir.id,
              targetSeasonName: seasonName,
              targetFolder,
              targetSize: targetFile.size || 0,
              targetSha1: targetFile.sha1 || '',
              suggestedFile,
              exactDuplicate: sameSha1,
              suspectedSame,
              reason: sameSha1
                ? '源视频与目标视频 SHA1 相同，属于完全重复'
                : suspectedSame
                  ? '目标剧集文件已存在，视频大小相同但 SHA1 不同'
                  : '目标剧集文件已存在，可合并为多版本',
            });
            skipped.push({
              name: `${dir.name} / ${episode.sourceName}`,
              kind: 'episode',
              sourceId: episode.sourceId,
              duplicate: true,
              reason: sameSha1
                ? '目标剧集文件已存在，标记为完全重复'
                : '目标剧集文件已存在，标记为重复冲突',
            });
          }
          episodes = keptEpisodes;
          if (episodes.length === 0) continue;
        }
        add({
          kind: 'series',
          sourceId: dir.id,
          sourceName: dir.name,
          targetFolder,
          targetFile: null,
          existingFolderCid,
          folderNeedsRename: !existingFolderCid && dir.name !== targetFolder,
          episodes,
          episodeCount: episodes.length,
          source: result.source,
          title: result.title,
          year: result.year,
          tmdbId: result.tmdbId,
        });
        continue;
      }

      if (forceTv) {
        const canonical = canonicalTargetName(dir.name);
        skipped.push({
          name: dir.name,
          kind: 'folder',
          sourceId: dir.id,
          reason: '已选择电视剧，但无法从文件名解析季集号，已跳过',
          manual: true,
          mediaType: 'tv',
          parsedTitle: canonical?.title || '',
          parsedYear: canonical?.year || null,
          parsedTmdbId: canonical?.tmdbId || '',
        });
        continue;
      }

      const canonicalFolder = canonicalTargetName(dir.name);
      const result = canonicalFolder && !forceTv
        ? {
            ok: true,
            title: canonicalFolder.title,
            year: canonicalFolder.year,
            tmdbId: canonicalFolder.tmdbId,
            target: canonicalFolder.target,
            source: 'local',
            aiUsed: false,
            parsed: canonicalFolder,
            mediaType: 'movie',
          }
        : await recognize(dir.name, {
            isFolder: true,
            settings: this.store.settings,
            allowAI,
            ctx,
            mediaType: forceTv ? 'tv' : 'movie',
          });
      if (!result.ok) {
        skipped.push({
          name: dir.name,
          kind: 'folder',
          sourceId: dir.id,
          reason: result.reason,
          manual: Boolean(result.manual),
          mediaType: forceTv ? 'tv' : 'movie',
          parsedTitle: result.parsed?.title || '',
          parsedYear: result.parsed?.year || null,
          parsedTmdbId: result.parsed?.tmdbId || '',
        });
        continue;
      }
      if (result.source === 'tmdb') tmdbUsed += 1;
      if (result.aiUsed) aiUsed += 1;
      const targetFolder = result.target;
      if (dir.name === targetFolder) {
        const children = await listFolder(dir.id);
        const videos = children.filter((item) => !item.isDir && this.isVideo(item.name));
        if (videos.length === 0) {
          skipped.push({ name: dir.name, kind: 'folder', reason: '文件夹内没有视频，已跳过' });
          continue;
        }
        if (videos.length > 1) {
          const versionPlan = planMovieVersionFiles(children, targetFolder, (name) => this.isVideo(name));
          if (!versionPlan) {
            skipped.push({
              name: dir.name,
              kind: 'folder',
              sourceId: dir.id,
              reason: '多版本文件夹，已符合规范，无需整理',
            });
            continue;
          }
          if (!versionPlan.changes) {
            skipped.push({
              name: dir.name,
              kind: 'folder',
              sourceId: dir.id,
              reason: '多版本文件夹和文件名已符合规范，无需整理',
            });
            continue;
          }
          add({
            kind: 'folder',
            sourceId: dir.id,
            sourceName: dir.name,
            targetFolder,
            targetFile: null,
            folderNeedsRename: false,
            multiVersion: true,
            videoRenames: versionPlan.videoRenames,
            sidecarRenames: versionPlan.sidecarRenames,
            source: result.source,
            title: result.title,
            year: result.year,
            tmdbId: result.tmdbId,
          });
          continue;
        }
        const expectedFile = `${targetFolder}${path.extname(videos[0].name)}`;
        if (videos[0].name === expectedFile) {
          skipped.push({ name: dir.name, kind: 'folder', reason: '文件夹和视频名已符合规范，无需整理' });
          continue;
        }
        add({
          kind: 'folder',
          sourceId: dir.id,
          sourceName: dir.name,
          targetFolder,
          targetFile: null,
          folderNeedsRename: false,
          source: result.source,
          title: result.title,
          year: result.year,
          tmdbId: result.tmdbId,
        });
        continue;
      }
      const exists = existingFolders.get(targetFolder.toLowerCase());
      if (exists && exists.id !== dir.id) {
        const targetParsed = parseMediaName(exists.name, { isFolder: true });
        if (targetParsed.tmdbId && targetParsed.tmdbId === result.tmdbId) {
          const sourceChildren = await listFolder(dir.id);
          const targetChildren = await listFolder(exists.id);
          const sourceVideos = sourceChildren.filter((item) => !item.isDir && this.isVideo(item.name));
          const targetVideos = targetChildren.filter((item) => !item.isDir && this.isVideo(item.name));
          const sourceDirs = sourceChildren.filter((item) => item.isDir);
          const sameSha1 = Boolean(
            sourceVideos[0]?.sha1
            && targetVideos[0]?.sha1
            && sourceVideos[0].sha1 === targetVideos[0].sha1,
          );
          if (sourceVideos.length === 1 && targetVideos.length === 1) {
            const sourceVideo = sourceVideos[0];
            const targetVideo = targetVideos[0];
            const ext = path.extname(sourceVideo.name);
            let suggestedFile = `${targetFolder} - ${versionSuffix(sourceVideo.name)}${ext}`;
            let counter = 2;
            while (targetChildren.some((item) => item.name === suggestedFile)) {
              suggestedFile = `${targetFolder} - 版本${counter}${ext}`;
              counter += 1;
            }
            const suspectedSame = Boolean(
              sameSha1
              || (sourceVideo.size > 0 && sourceVideo.size === targetVideo.size),
            );
            if (sameSha1 && add({
              kind: 'auto-delete-folder',
              sourceId: dir.id,
              sourceName: dir.name,
              targetFolder,
              source: result.source || 'local',
            })) {
              continue;
            }
            duplicates.push({
              id: crypto.randomBytes(6).toString('hex'),
              sourceId: dir.id,
              sourceName: dir.name,
              sourceVideoId: sourceVideo.id,
              sourceVideoName: sourceVideo.name,
              sourceSize: sourceVideo.size || 0,
              sourceSha1: sourceVideo.sha1 || '',
              sourceExtraFiles: sourceChildren
                .filter((item) => !item.isDir && item.id !== sourceVideo.id)
                .map((item) => ({ id: item.id, name: item.name })),
              sourceDirs: sourceDirs.map((item) => ({ id: item.id, name: item.name })),
              targetId: exists.id,
              targetName: exists.name,
              targetVideoId: targetVideo.id,
              targetVideoName: targetVideo.name,
              targetSize: targetVideo.size || 0,
              targetSha1: targetVideo.sha1 || '',
              targetFolder,
              suggestedFile,
              exactDuplicate: sameSha1,
              suspectedSame,
              reason: sameSha1
                ? '源视频与目标视频 SHA1 相同，属于完全重复'
                : suspectedSame
                  ? '目标文件夹已存在，疑似相同视频'
                  : '目标文件夹已存在，可合并为多版本',
            });
            skipped.push({
              name: dir.name,
              kind: 'folder',
              sourceId: dir.id,
              duplicate: true,
              reason: sameSha1 ? '目标文件夹已存在，已标记为完全重复' : '目标文件夹已存在，已标记为重复冲突',
            });
            continue;
          }
          skipped.push({
            name: dir.name,
            kind: 'folder',
            sourceId: dir.id,
            reason: `目标文件夹「${targetFolder}」已存在（源目录：${sourceVideos.length} 个视频、${sourceChildren.length - sourceVideos.length} 个其他项目、${sourceDirs.length} 个子目录）`,
          });
          continue;
        }
        skipped.push({
          name: dir.name,
          kind: 'folder',
          sourceId: dir.id,
          reason: `目标文件夹「${targetFolder}」已存在`,
        });
        continue;
      }
      const versionPlan = planMovieVersionFiles(directChildren, targetFolder, (name) => this.isVideo(name));
      add({
        kind: 'folder',
        sourceId: dir.id,
        sourceName: dir.name,
        targetFolder,
        targetFile: null,
        folderNeedsRename: true,
        ...(versionPlan ? {
          multiVersion: true,
          videoRenames: versionPlan.videoRenames,
          sidecarRenames: versionPlan.sidecarRenames,
        } : {}),
        source: result.source,
        title: result.title,
        year: result.year,
        tmdbId: result.tmdbId,
      });
    }

    for (let videoIndex = 0; videoIndex < videos.length; videoIndex += 1) {
      if (operations.length >= MAX_ITEMS) break;
      const video = videos[videoIndex];
      reportScan(dirs.length + videoIndex, `扫描 ${dirs.length + videoIndex + 1}/${scanTotal}：${video.name}`, '正在识别视频...');
      if (!this.isVideo(video.name)) continue;
      const canonicalVideo = canonicalVideoTarget(video.name);
      const result = canonicalVideo && !forceTv
        ? {
            ok: true,
            title: canonicalVideo.title,
            year: canonicalVideo.year,
            tmdbId: canonicalVideo.tmdbId,
            target: canonicalVideo.target,
            source: 'local',
            aiUsed: false,
            parsed: canonicalVideo,
            mediaType: 'movie',
          }
        : await recognize(video.name, {
            isFolder: false,
            settings: this.store.settings,
            allowAI,
            ctx,
            mediaType: forceTv ? 'tv' : 'movie',
          });
      if (!result.ok) {
        skipped.push({
          name: video.name,
          kind: 'video',
          sourceId: video.id,
          reason: result.reason,
          manual: Boolean(result.manual),
          mediaType: forceTv ? 'tv' : 'movie',
          parsedTitle: result.parsed?.title || '',
          parsedYear: result.parsed?.year || null,
          parsedTmdbId: result.parsed?.tmdbId || '',
        });
        continue;
      }
      if (result.source === 'tmdb') tmdbUsed += 1;
      if (result.aiUsed) aiUsed += 1;
      const ext = path.extname(video.name);
      const targetFolder = result.target;
      const targetFile = `${targetFolder}${ext}`;
      const existing = existingFolders.get(targetFolder.toLowerCase());
      if (existing) {
        const children = await listFolder(existing.id);
        if (children.some((item) => !item.isDir && item.name === targetFile)) {
          skipped.push({ name: video.name, kind: 'video', reason: '目标文件夹内已存在同名视频，无需整理' });
          continue;
        }
      }
      add({
        kind: 'root-video',
        sourceId: video.id,
        sourceName: video.name,
        targetFolder,
        targetFile,
        existingFolderCid: existing?.id || null,
        folderNeedsRename: false,
        source: result.source,
        title: result.title,
        year: result.year,
        tmdbId: result.tmdbId,
      });
    }

    const standardSkipped = skipped.filter((item) => isStandardSkippedReason(item.reason)).length;
    const unorganizedCount = Math.max(
      0,
      operations.length + skipped.length - standardSkipped,
    );
    const totalCount = Math.max(scanTotal, operations.length + skipped.length);
    const plan = {
      id: crypto.randomBytes(10).toString('hex'),
      cid: String(cid),
      accountId: accountId || '',
      createdAt: new Date().toISOString(),
      expiresAt: Date.now() + PLAN_TTL_MS,
      operations,
      skipped,
      duplicates,
      stats: {
        folders: operations.filter((item) => item.kind === 'folder').length,
        rootVideos: operations.filter((item) => item.kind === 'root-video').length,
        aiUsed,
        tmdbUsed,
        skipped: skipped.length,
        duplicates: duplicates.length,
        total: totalCount,
        organized: Math.max(0, totalCount - unorganizedCount),
        unorganized: unorganizedCount,
        pending: unorganizedCount,
        planned: operations.length,
      },
    };
    this.plans.set(plan.id, plan);
    return plan;
  }

  isVideo(name) {
    return /\.(mp4|mkv|ts|m2ts|avi|mov|wmv|flv|webm|iso|rmvb|mpg|mpeg)$/i.test(String(name));
  }

  async moveEpisodeAttachments({ pan, episode, seasonCid, targetStem, parentCache }) {
    let children = parentCache.get(episode.sourceParentCid);
    if (!children) {
      children = await pan.listAll(episode.sourceParentCid);
      parentCache.set(episode.sourceParentCid, children);
    }
    const allowed = new Set(['.srt', '.ass', '.ssa', '.sub', '.idx', '.nfo']);
    const sourceStem = episode.sourceStem.toLowerCase();
    let moved = 0;
    for (const child of children) {
      if (child.isDir || child.id === episode.sourceId) continue;
      const ext = path.extname(child.name);
      if (!allowed.has(ext.toLowerCase())) continue;
      const stem = path.basename(child.name, ext).toLowerCase();
      if (stem !== sourceStem && !stem.startsWith(`${sourceStem}.`)) continue;
      const suffix = child.name.slice(episode.sourceStem.length);
      const targetName = `${targetStem}${suffix}`;
      if (child.name === targetName && episode.sourceParentCid === seasonCid) continue;
      if (episode.sourceParentCid !== seasonCid) await pan.move(child.id, seasonCid);
      if (child.name !== targetName) await pan.rename(child.id, targetName);
      moved += 1;
    }
    return moved;
  }

  async apply({ planId, ids, onResult = null, onProgress = null }) {
    if (this.applying) throw conflict('已有整理任务正在执行');
    this.prune();
    const plan = this.plans.get(planId);
    if (!plan) throw notFound('整理预览已过期，请重新扫描');
    const selected = new Set(Array.isArray(ids) && ids.length > 0 ? ids : plan.operations.map((item) => item.id));
    const operations = plan.operations.filter((item) => selected.has(item.id));
    if (operations.length === 0) throw badRequest('没有选择要整理的项目');
    if (operations.length > 60) throw badRequest('单次最多执行 60 个整理操作');

    this.applying = true;
    const pan = this.pan(plan.accountId);
    const results = [];
    const totalUnits = operations.reduce((sum, operation) => (
      sum + (operation.kind === 'series' ? operation.episodes.length : 1)
    ), 0);
    let processedUnits = 0;
    const pushResult = (result) => {
      results.push(result);
      processedUnits += 1;
      const percent = totalUnits
        ? Math.min(99, 55 + Math.round((processedUnits / totalUnits) * 44))
        : 99;
      onProgress?.({ percent, processed: processedUnits, total: totalUnits });
      onResult?.(result, { percent });
    };
    let fatal = null;
    try {
      for (const op of operations) {
        try {
          if (op.kind === 'auto-delete-video') {
            await pan.delete([op.sourceId]);
            pushResult({
              sourceId: op.sourceId,
              operationId: op.id,
              sourceName: op.sourceName,
              source: op.source || 'local',
              status: 'success',
              message: '已自动删除 SHA1 相同的重复源视频',
            });
            continue;
          }
          if (op.kind === 'auto-delete-folder') {
            await pan.delete([op.sourceId]);
            pushResult({
              sourceId: op.sourceId,
              operationId: op.id,
              sourceName: op.sourceName,
              source: op.source || 'local',
              status: 'success',
              message: '已自动删除 SHA1 相同的重复源文件夹',
            });
            continue;
          }
          if (op.kind === 'auto-delete-episode') {
            await pan.delete([op.sourceId]);
            let folderDeleted = false;
            if (op.sourceParentId && String(op.sourceParentId) !== String(op.targetSeriesId || '')) {
              folderDeleted = await this.deleteSourceFolderIfNoVideos(pan, op.sourceParentId, op.targetSeriesId);
            }
            pushResult({
              sourceId: op.sourceId,
              operationId: op.id,
              sourceName: op.sourceName,
              source: op.source || 'local',
              status: 'success',
              message: `已自动删除 SHA1 相同的重复剧集文件${folderDeleted ? '，源文件夹已删除' : ''}`,
            });
            continue;
          }
          if (op.kind === 'delete') {
            await pan.delete([op.sourceId]);
            pushResult({
              sourceId: op.sourceId,
              operationId: op.id,
              sourceName: op.sourceName,
              source: op.source || 'local',
              status: 'success',
              message: '文件夹内没有视频，已删除',
            });
            continue;
          }
          if (op.kind === 'folder') {
            const children = await pan.listAll(op.sourceId);
            const videos = children.filter((item) => !item.isDir && this.isVideo(item.name));
            if (videos.length === 0) {
              pushResult({
                sourceId: op.sourceId,
                operationId: op.id,
                sourceName: op.sourceName,
                source: op.source || 'local',
                status: 'skipped',
                message: '文件夹内没有视频，已跳过',
              });
              continue;
            }
            if (op.multiVersion) {
              if (op.folderNeedsRename && op.sourceName !== op.targetFolder) {
                const parentChildren = await pan.listAll(plan.cid);
                if (parentChildren.some((item) => item.isDir
                  && item.name === op.targetFolder
                  && String(item.id) !== String(op.sourceId))) {
                  throw conflict(`目标文件夹已存在：${op.targetFolder}`);
                }
                await pan.rename(op.sourceId, op.targetFolder);
              }
              const currentChildren = await pan.listAll(op.sourceId);
              const renames = [...(op.videoRenames || []), ...(op.sidecarRenames || [])];
              const renameSourceIds = new Set(renames.map((item) => String(item.sourceId)));
              let renamed = 0;
              for (const rename of renames) {
                const file = currentChildren.find((item) => String(item.id) === String(rename.sourceId));
                if (!file || file.name === rename.targetName) continue;
                const collision = currentChildren.some((item) => String(item.id) !== String(file.id)
                  && !renameSourceIds.has(String(item.id))
                  && String(item.name).toLowerCase() === String(rename.targetName).toLowerCase());
                if (collision) throw conflict(`目标文件名已存在：${rename.targetName}`);
                await pan.rename(file.id, rename.targetName);
                file.name = rename.targetName;
                renamed += 1;
              }
              pushResult({
                sourceId: op.sourceId,
                operationId: op.id,
                sourceName: op.sourceName,
                source: op.source || 'local',
                status: 'success',
                message: `多版本文件夹已整理为 ${op.targetFolder}${renamed ? `，重命名 ${renamed} 个文件` : ''}`,
              });
              continue;
            }
            if (videos.length > 1) {
              if (op.folderNeedsRename && op.sourceName !== op.targetFolder) {
                await pan.rename(op.sourceId, op.targetFolder);
                pushResult({
                  sourceId: op.sourceId,
                  operationId: op.id,
                  sourceName: op.sourceName,
                  source: op.source || 'local',
                  status: 'success',
                  message: `已重命名文件夹为 ${op.targetFolder}，保留 ${videos.length} 个视频版本`,
                });
                continue;
              }
              pushResult({
                sourceId: op.sourceId,
                operationId: op.id,
                sourceName: op.sourceName,
                source: op.source || 'local',
                status: 'skipped',
                message: `文件夹内有 ${videos.length} 个视频，已跳过`,
              });
              continue;
            }
            const video = videos[0];
            const targetFile = `${op.targetFolder}${path.extname(video.name)}`;
            if (!op.folderNeedsRename && video.name === targetFile) {
              pushResult({
                sourceId: op.sourceId,
                operationId: op.id,
                sourceName: op.sourceName,
                source: op.source || 'local',
                status: 'skipped',
                message: '已符合命名规范，无需整理',
              });
              continue;
            }
            if (video.name !== targetFile && children.some((item) => item.name === targetFile)) {
              pushResult({
                sourceId: op.sourceId,
                operationId: op.id,
                sourceName: op.sourceName,
                source: op.source || 'local',
                status: 'skipped',
                message: `目标文件名已存在：${targetFile}`,
              });
              continue;
            }
            if (op.folderNeedsRename) await pan.rename(op.sourceId, op.targetFolder);
            if (video.name !== targetFile) await pan.rename(video.id, targetFile);
            pushResult({
              sourceId: op.sourceId,
              operationId: op.id,
              sourceName: op.sourceName,
                source: op.source || 'local',
              status: 'success',
              message: `已整理为 ${op.targetFolder}`,
            });
          } else if (op.kind === 'series') {
            let seriesCid = op.existingFolderCid;
            if (!seriesCid) {
              if (op.folderNeedsRename && op.sourceName !== op.targetFolder) {
                await pan.rename(op.sourceId, op.targetFolder);
              }
              seriesCid = op.sourceId;
            }
            const seasonCids = new Map();
            const parentCache = new Map();
            const seriesChildren = await pan.listAll(seriesCid);
            for (const child of seriesChildren) {
              if (child.isDir) seasonCids.set(child.name, child.id);
            }
            for (const episode of op.episodes) {
              const seasonName = seasonFolderName(episode.season);
              const targetName = episode.targetNameOverride
                || episodeFileName(op.targetFolder, episode.season, episode.episode, episode.ext);
              try {
                let seasonCid = seasonCids.get(seasonName);
                if (!seasonCid) {
                  try {
                    seasonCid = await pan.mkdir(seriesCid, seasonName);
                  } catch (error) {
                    if (/已存在|exist/i.test(String(error.message))) {
                      const children = await pan.listAll(seriesCid);
                      seasonCid = children.find((item) => item.isDir && item.name === seasonName)?.id || null;
                    }
                    if (!seasonCid) throw error;
                  }
                  seasonCids.set(seasonName, seasonCid);
                }
                const seasonChildren = await pan.listAll(seasonCid);
                if (seasonChildren.some((item) => item.name === targetName && String(item.id) !== String(episode.sourceId))) {
                  pushResult({
                    sourceId: episode.sourceId,
                    operationId: op.id,
                    sourceName: `${op.sourceName} / ${episode.sourceName}`,
                    source: op.source || 'local',
                    status: 'skipped',
                    message: `目标剧集文件已存在：${op.targetFolder}/${seasonName}/${targetName}`,
                  });
                  continue;
                }
                if (episode.sourceParentCid !== seasonCid) await pan.move(episode.sourceId, seasonCid);
                if (episode.sourceName !== targetName) await pan.rename(episode.sourceId, targetName);
                const targetStem = path.basename(targetName, episode.ext);
                const attachments = await this.moveEpisodeAttachments({
                  pan,
                  episode,
                  seasonCid,
                  targetStem,
                  parentCache,
                });
                pushResult({
                  sourceId: episode.sourceId,
                  operationId: op.id,
                  sourceName: `${op.sourceName} / ${episode.sourceName}`,
                  source: op.source || 'local',
                  status: 'success',
                  message: `已整理为 ${op.targetFolder}/${seasonName}/${targetName}${attachments ? `（含 ${attachments} 个字幕/附件）` : ''}`,
                });
              } catch (error) {
                const message = `第 ${episode.season} 季第 ${episode.episode} 集：${error.message || '整理失败'}`;
                pushResult({
                  sourceId: episode.sourceId,
                  operationId: op.id,
                  sourceName: `${op.sourceName} / ${episode.sourceName}`,
                  source: op.source || 'local',
                  status: 'failed',
                  message,
                });
                if (error.status === 429 || error.code === 'pan_risk_control' || error.status === 401) {
                  fatal = message;
                  break;
                }
                await sleep(300);
              }
            }
            if (!fatal && op.existingFolderCid && String(op.existingFolderCid) !== String(op.sourceId)) {
              await this.deleteSourceFolderIfNoVideos(pan, op.sourceId, op.existingFolderCid);
            }
            if (fatal) break;
          } else {
            let folderCid = op.existingFolderCid;
            let createdFolder = false;
            if (!folderCid) {
              try {
                folderCid = await pan.mkdir(plan.cid, op.targetFolder);
                createdFolder = true;
              } catch (error) {
                if (/已存在|exist/i.test(String(error.message))) {
                  const children = await pan.listAll(plan.cid);
                  const found = children.find((item) => item.isDir && item.name === op.targetFolder);
                  folderCid = found?.id || null;
                }
                if (!folderCid) throw error;
              }
            }
            const existingChildren = await pan.listAll(folderCid);
            if (existingChildren.some((item) => item.name === op.targetFile)) {
              pushResult({
                sourceId: op.sourceId,
                operationId: op.id,
                sourceName: op.sourceName,
                source: op.source || 'local',
                status: 'skipped',
                message: `目标文件夹内已存在：${op.targetFile}`,
              });
              continue;
            }
            await pan.move(op.sourceId, folderCid);
            if (op.sourceName !== op.targetFile) await pan.rename(op.sourceId, op.targetFile);
            pushResult({
              sourceId: op.sourceId,
              operationId: op.id,
              sourceName: op.sourceName,
              source: op.source || 'local',
              status: 'success',
              message: `${createdFolder ? `已新建文件夹 ${op.targetFolder}，` : ''}已移动到 ${op.targetFolder}/${op.targetFile}`,
            });
          }
        } catch (error) {
          const message = error.message || '整理失败';
          pushResult({
            sourceId: op.sourceId,
            operationId: op.id,
            sourceName: op.sourceName,
                source: op.source || 'local',
            status: 'failed',
            message,
          });
          if (error.status === 429 || error.code === 'pan_risk_control' || error.status === 401) {
            fatal = message;
            break;
          }
          await sleep(500);
        }
      }
      if (results.some((item) => item.status === 'success')) {
        const settings = this.store.settings;
        if (settings.autoRefreshEmby && settings.embyUrl && settings.embyApiKey) {
          refreshEmby({ url: settings.embyUrl, apiKey: settings.embyApiKey }).catch(() => {});
        }
      }
    } finally {
      this.applying = false;
    }
    for (const item of results) {
      const level = item.status === 'failed' ? 'error' : item.status === 'skipped' ? 'warn' : 'info';
      this.logs?.[level]('organize', `${item.status === 'success' ? '整理完成' : item.status === 'skipped' ? '整理跳过' : '整理失败'}[${sourceLabel(item.source)}]：${item.sourceName}`, {
        detail: item.message,
        targetId: plan.targetId || '',
      });
    }
    return {
      planId,
      results,
      fatal,
      success: results.filter((item) => item.status === 'success').length,
      failed: results.filter((item) => item.status === 'failed').length,
      skipped: results.filter((item) => item.status === 'skipped').length,
    };
  }
}

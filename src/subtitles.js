import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DEFAULT_LANGUAGES = ['zh-CN'];
const DEFAULT_TIME_MATCH_THRESHOLD_SECONDS = 60;
const DEFAULT_SOURCES = ['opensubtitles', 'assrt', 'subdl', 'shooter', 'xunlei', 'subhd', 'zimuku'];
const SUBTITLE_EXT_RE = /\.(?:srt|ass|ssa|vtt)$/i;
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const SEVEN_ZIP_MAGIC = Buffer.from('377abcaF271c', 'hex');
const RAR_MAGIC = Buffer.from('Rar!', 'latin1');
const APP_USER_AGENT = 'SmartPan Subtitle Client 1.0';
const execFileAsync = promisify(execFile);
const SUBDL_LANGUAGE_CODES = [
  'en', 'fr', 'es', 'de', 'it', 'pt', 'pb', 'nl', 'ru', 'ar', 'ja', 'zh', 'ko',
  'sv', 'no', 'da', 'fi', 'pl', 'cs', 'hu', 'ro', 'tr', 'el', 'he', 'th', 'vi',
  'id', 'bg', 'hr', 'sr', 'sl', 'sk', 'uk', 'fa', 'mk', 'bs', 'ca', 'eu', 'gl',
  'is', 'ms', 'tl',
];
const openSubtitlesTokens = new Map();
const shooterHashCache = new Map();

export const SUBTITLE_LANGUAGE_OPTIONS = [
  { code: 'zh-CN', label: '简体中文' },
  { code: 'zh-TW', label: '繁体中文' },
  { code: 'en-US', label: '英语' },
  { code: 'ja-JP', label: '日语' },
  { code: 'ko-KR', label: '韩语' },
  { code: 'es-ES', label: '西班牙语' },
  { code: 'fr-FR', label: '法语' },
  { code: 'de-DE', label: '德语' },
  { code: 'ru-RU', label: '俄语' },
  { code: 'pt-BR', label: '葡萄牙语' },
  { code: 'it-IT', label: '意大利语' },
];

export const SUBTITLE_SOURCE_OPTIONS = [
  { id: 'opensubtitles', label: 'OpenSubtitles' },
  { id: 'assrt', label: 'Assrt' },
  { id: 'subdl', label: 'SubDL' },
  { id: 'shooter', label: '射手影音' },
  { id: 'xunlei', label: '迅雷看看' },
  { id: 'subhd', label: 'SubHD' },
  { id: 'zimuku', label: '字幕库' },
];

const LANGUAGE_ALIASES = new Map([
  ['zh', 'zh-CN'],
  ['zh-cn', 'zh-CN'],
  ['zh-hans', 'zh-CN'],
  ['chs', 'zh-CN'],
  ['chi', 'zh-CN'],
  ['zho', 'zh-CN'],
  ['cn', 'zh-CN'],
  ['简体', 'zh-CN'],
  ['簡體', 'zh-CN'],
  ['简中', 'zh-CN'],
  ['簡中', 'zh-CN'],
  ['简体中文', 'zh-CN'],
  ['簡體中文', 'zh-CN'],
  ['简体字', 'zh-CN'],
  ['zh-tw', 'zh-TW'],
  ['zh-hant', 'zh-TW'],
  ['cht', 'zh-TW'],
  ['tw', 'zh-TW'],
  ['繁体', 'zh-TW'],
  ['繁體', 'zh-TW'],
  ['繁中', 'zh-TW'],
  ['繁体中文', 'zh-TW'],
  ['繁體中文', 'zh-TW'],
  ['繁体字', 'zh-TW'],
  ['en', 'en-US'],
  ['en-us', 'en-US'],
  ['eng', 'en-US'],
  ['英语', 'en-US'],
  ['英文', 'en-US'],
  ['ja', 'ja-JP'],
  ['ja-jp', 'ja-JP'],
  ['jpn', 'ja-JP'],
  ['jp', 'ja-JP'],
  ['日语', 'ja-JP'],
  ['日文', 'ja-JP'],
  ['ko', 'ko-KR'],
  ['ko-kr', 'ko-KR'],
  ['kor', 'ko-KR'],
  ['kr', 'ko-KR'],
  ['韩语', 'ko-KR'],
  ['韩文', 'ko-KR'],
  ['es', 'es-ES'],
  ['es-es', 'es-ES'],
  ['spa', 'es-ES'],
  ['西班牙语', 'es-ES'],
  ['fr', 'fr-FR'],
  ['fr-fr', 'fr-FR'],
  ['fra', 'fr-FR'],
  ['fre', 'fr-FR'],
  ['法语', 'fr-FR'],
  ['de', 'de-DE'],
  ['de-de', 'de-DE'],
  ['deu', 'de-DE'],
  ['ger', 'de-DE'],
  ['deutsch', 'de-DE'],
  ['德语', 'de-DE'],
  ['ru', 'ru-RU'],
  ['ru-ru', 'ru-RU'],
  ['rus', 'ru-RU'],
  ['俄语', 'ru-RU'],
  ['pt', 'pt-BR'],
  ['pt-br', 'pt-BR'],
  ['por', 'pt-BR'],
  ['葡萄牙语', 'pt-BR'],
  ['it', 'it-IT'],
  ['it-it', 'it-IT'],
  ['ita', 'it-IT'],
  ['意大利语', 'it-IT'],
]);

const LANGUAGE_RULES = [
  ['zh-CN', /(?:简体|簡體|简中|簡中|chs|chi|zho|zh[-_]?cn|zh[-_]?hans|chinese|simplified)/i],
  ['zh-TW', /(?:繁体|繁體|繁中|cht|zh[-_]?tw|zh[-_]?hant|big5|traditional)/i],
  ['en-US', /(?:英语|英文|eng|en[-_]?us|english)/i],
  ['ja-JP', /(?:日语|日文|jpn|ja[-_]?jp|japanese)/i],
  ['ko-KR', /(?:韩语|韩文|kor|ko[-_]?kr|korean)/i],
  ['es-ES', /(?:西班牙语|spa|es[-_]?es|spanish)/i],
  ['fr-FR', /(?:法语|fra|fre|fr[-_]?fr|french)/i],
  ['de-DE', /(?:德语|deu|ger|de[-_]?de|german|deutsch)/i],
  ['ru-RU', /(?:俄语|rus|ru[-_]?ru|russian)/i],
  ['pt-BR', /(?:葡萄牙语|por|pt[-_]?br|portuguese)/i],
  ['it-IT', /(?:意大利语|ita|it[-_]?it|italian)/i],
];

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function canonicalLanguage(value) {
  const token = String(value ?? '').trim();
  if (!token) return '';
  const lower = token.toLowerCase().replace(/_/g, '-');
  if (LANGUAGE_ALIASES.has(lower)) return LANGUAGE_ALIASES.get(lower);
  if (!/^[a-z]{2}(?:-[a-z0-9]{2,8})*$/i.test(lower)) return '';
  const [language, ...rest] = lower.split('-');
  return [language, ...rest.map((part) => (
    part.length === 2 ? part.toUpperCase() : `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`
  ))].join('-');
}

export function normalizeSubtitleLanguages(value) {
  const source = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,，;；\n]+/)
      : [];
  const languages = [];
  for (const item of source) {
    const language = canonicalLanguage(item);
    if (!language) continue;
    if (languages.some((entry) => entry.toLowerCase() === language.toLowerCase())) continue;
    languages.push(language);
    if (languages.length >= 20) break;
  }
  return languages.length > 0 ? languages : DEFAULT_LANGUAGES.slice();
}

function normalizeSourceSettings(source) {
  const raw = asObject(source?.sourceSettings);
  const open = asObject(raw.opensubtitles || raw.openSubtitles);
  const assrt = asObject(raw.assrt);
  const subdl = asObject(raw.subdl);
  const subhd = asObject(raw.subhd);
  const zimuku = asObject(raw.zimuku);
  const limited = (value, max) => String(value ?? '').trim().slice(0, max);
  const legacySubhdCookie = limited(source?.subhdCookie, 12000);
  return {
    opensubtitles: {
      apiKey: limited(open.apiKey || open.api_key || source?.openSubtitlesApiKey, 1000),
      username: limited(open.username || source?.openSubtitlesUsername, 200),
      password: limited(open.password || source?.openSubtitlesPassword, 500),
    },
    assrt: {
      token: limited(assrt.token || source?.assrtToken, 1000),
    },
    subdl: {
      apiKey: limited(subdl.apiKey || subdl.api_key || source?.subdlApiKey, 1000),
    },
    shooter: {},
    xunlei: {},
    subhd: {
      cookie: limited(subhd.cookie || legacySubhdCookie, 12000),
    },
    zimuku: {
      cookie: limited(zimuku.cookie, 12000),
    },
  };
}

export function normalizeSubtitleSettings(raw = {}) {
  const source = asObject(raw);
  const sourceValues = Array.isArray(source.sources)
    ? source.sources
    : typeof source.sources === 'string'
      ? source.sources.split(/[,，;；\n]+/)
      : [];
  const allowedSources = new Set(SUBTITLE_SOURCE_OPTIONS.map((entry) => entry.id));
  const sources = [];
  for (const value of sourceValues) {
    const id = String(value ?? '').trim().toLowerCase();
    if (!allowedSources.has(id) || sources.includes(id)) continue;
    sources.push(id);
  }
  const hadNewSchema = source.timeMatchThresholdSeconds !== undefined
    || source.sourceSettings !== undefined;
  if (
    !hadNewSchema
    && sources.length === 2
    && sources[0] === 'xunlei'
    && sources[1] === 'subhd'
  ) {
    sources.splice(0, sources.length, ...DEFAULT_SOURCES);
  }
  const sourceSettings = normalizeSourceSettings(source);
  const thresholdValue = source.timeMatchThresholdSeconds;
  const thresholdNumber = Number(thresholdValue);
  return {
    languages: normalizeSubtitleLanguages(source.languages),
    sources: sources.length > 0 ? sources : DEFAULT_SOURCES.slice(),
    timeMatchThresholdSeconds: (
      thresholdValue === '' || thresholdValue === null || thresholdValue === undefined
        || !Number.isFinite(thresholdNumber)
    )
      ? DEFAULT_TIME_MATCH_THRESHOLD_SECONDS
      : Math.min(Math.max(Math.trunc(thresholdNumber), 0), 3600),
    sourceSettings,
    // Backward-compatible field used by the older one-click download path.
    subhdCookie: sourceSettings.subhd.cookie,
  };
}

export function languageCodesFromLabels(value) {
  const values = Array.isArray(value) ? value : [value];
  const text = values
    .filter((entry) => entry !== undefined && entry !== null)
    .map((entry) => String(entry))
    .join(' ')
    .toLowerCase();
  if (!text.trim()) return [];
  const codes = [];
  const add = (code) => {
    if (!codes.includes(code)) codes.push(code);
  };
  for (const [code, pattern] of LANGUAGE_RULES) {
    if (pattern.test(text)) add(code);
  }
  if (/(?:中英|双语|双语字幕)/i.test(text)) {
    add('zh-CN');
    add('en-US');
  }
  for (const token of text.split(/[\s,，;；/|()（）[\]【】]+/)) {
    if (!token) continue;
    const code = canonicalLanguage(token);
    if (code && !codes.includes(code)) codes.push(code);
  }
  return codes;
}

export function subtitleFileName(base, language, ext = 'srt') {
  const safeExt = String(ext || 'srt')
    .replace(/^\./, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') || 'srt';
  return `${String(base || '')}.${String(language || '')}.${safeExt}`;
}

function candidateText(candidate) {
  return [
    candidate.title,
    candidate.version,
    candidate.extra,
    candidate.name,
    candidate.simpleName,
  ].filter(Boolean).join(' ');
}

function extensionRank(ext) {
  const value = String(ext || '').toLowerCase();
  if (value === 'srt') return 0;
  if (value === 'ass') return 1;
  if (value === 'ssa') return 2;
  if (value === 'vtt') return 3;
  return 9;
}

export function chooseSubtitleCandidate(candidates, { language, season = 0, episode = 0, year = '' } = {}) {
  let list = (Array.isArray(candidates) ? candidates : [])
    .filter((candidate) => candidate && candidate.languages?.includes(language));
  if (episode > 0) {
    const marker = new RegExp(
      `(?:S0*${Number(season)}[\\s._-]*E0*${Number(episode)}|第\\s*0*${Number(episode)}\\s*[集话]|(?:^|[^A-Za-z0-9])E0*${Number(episode)}(?:[^A-Za-z0-9]|$))`,
      'i',
    );
    const matching = list.filter((candidate) => marker.test(candidateText(candidate)));
    if (matching.length === 0) return null;
    list = matching;
  }
  if (list.length === 0) return null;
  const yearText = String(year || '');
  const yearBonus = (candidate) => (
    yearText && candidateText(candidate).includes(yearText) ? 1 : 0
  );
  list.sort((left, right) => (
    extensionRank(left.ext) - extensionRank(right.ext)
    || (Number(right.score) || 0) - (Number(left.score) || 0)
    || yearBonus(right) - yearBonus(left)
  ));
  return list[0] || null;
}

async function fetchWithTimeout(url, options = {}, timeout = 15000) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

function normalizeExtension(value, url = '') {
  const fromValue = String(value || '').replace(/^\./, '').toLowerCase();
  if (SUBTITLE_EXT_RE.test(`.${fromValue}`)) return fromValue;
  try {
    const ext = path.extname(new URL(url).pathname).replace(/^\./, '').toLowerCase();
    if (SUBTITLE_EXT_RE.test(`.${ext}`)) return ext;
  } catch {
    // ignore malformed URL
  }
  return 'srt';
}

async function requestJson(url, options = {}, timeout = 15000) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeout),
  });
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // handled below
  }
  if (!response.ok) {
    throw new Error(data?.message || data?.error || data?.msg || `HTTP ${response.status}`);
  }
  if (!data || typeof data !== 'object') throw new Error('字幕源返回了无法解析的数据');
  return data;
}

function normalizedLanguageCodes(value) {
  return languageCodesFromLabels(value);
}

function sourceSettingsFor(settings, id) {
  return asObject(settings?.sourceSettings?.[id]);
}

function chineseErrorMessage(error) {
  return error?.message ? String(error.message) : '字幕源请求失败';
}

async function searchXunlei(query) {
  const keyword = String(query || '').trim();
  if (!keyword) return [];
  const url = `https://api-shoulei-ssl.xunlei.com/oracle/subtitle?name=${encodeURIComponent(keyword)}`;
  const response = await fetchWithTimeout(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Referer: 'https://sub.xunlei.com/',
      Accept: 'application/json,text/plain,*/*',
    },
  });
  const data = await response.json().catch(() => null);
  if (!data || Number(data.code) !== 0 || !Array.isArray(data.data)) {
    throw new Error(data?.msg || data?.message || '迅雷字幕接口返回异常');
  }
  return data.data
    .filter((item) => item && item.url)
    .map((item) => {
      const labels = Array.isArray(item.languages) && item.languages.length
        ? item.languages
        : [item.simple_name, item.name];
      return {
        source: 'xunlei',
        id: String(item.gcid || item.cid || item.url),
        title: String(item.name || item.simple_name || ''),
        version: String(item.simple_name || ''),
        extra: String(item.extra_name || ''),
        name: String(item.name || ''),
        simpleName: String(item.simple_name || ''),
        languages: languageCodesFromLabels(labels),
        languageLabels: Array.isArray(item.languages) ? item.languages : [],
        ext: normalizeExtension(item.ext, item.url),
        duration: Number(item.duration) > 0 ? Number(item.duration) / 1000 : null,
        score: Number(item.score) || 0,
        downloadUrl: String(item.url),
      };
    });
}

async function fetchText(url, options = {}, timeout = 15000) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeout),
  });
  return { response, text: await response.text() };
}

function openSubtitlesDuration(attributes = {}) {
  const feature = asObject(attributes.feature_details);
  const runtime = Number(feature.runtime || attributes.runtime || 0);
  if (!Number.isFinite(runtime) || runtime <= 0) return null;
  return runtime > 600 ? runtime : runtime * 60;
}

async function getOpenSubtitlesToken(sourceSettings) {
  const apiKey = String(sourceSettings?.apiKey || '').trim();
  const username = String(sourceSettings?.username || '').trim();
  const password = String(sourceSettings?.password || '');
  if (!apiKey || !username || !password) return '';
  const key = `${apiKey}\u0000${username}\u0000${password}`;
  const cached = openSubtitlesTokens.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.token;
  const data = await requestJson('https://api.opensubtitles.com/api/v1/login', {
    method: 'POST',
    headers: {
      'Api-Key': apiKey,
      'User-Agent': APP_USER_AGENT,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  }, 15000);
  if (!data?.token) throw new Error('OpenSubtitles 登录失败，请检查用户名和密码');
  openSubtitlesTokens.set(key, {
    token: String(data.token),
    expiresAt: Date.now() + 20 * 60 * 60 * 1000,
  });
  return String(data.token);
}

async function searchOpenSubtitles({ query, item, target, settings }) {
  const sourceSettings = sourceSettingsFor(settings, 'opensubtitles');
  const apiKey = String(sourceSettings.apiKey || '').trim();
  if (!apiKey) throw new Error('请先在刮削设置填写 OpenSubtitles API Key');
  const params = new URLSearchParams({
    query: String(query || item?.parsed?.title || item?.name || '').trim(),
    order_by: 'download_count',
    page: '1',
    type: item?.type === 'tv' ? 'episode' : 'movie',
  });
  if (item?.parsed?.year) params.set('year', String(item.parsed.year));
  if (item?.type === 'movie' && item?.parsed?.tmdbId) params.set('tmdb_id', String(item.parsed.tmdbId));
  if (item?.type === 'tv' && target?.season) params.set('season_number', String(target.season));
  if (item?.type === 'tv' && target?.episode) params.set('episode_number', String(target.episode));
  const data = await requestJson(`https://api.opensubtitles.com/api/v1/subtitles?${params}`, {
    headers: {
      'Api-Key': apiKey,
      'User-Agent': APP_USER_AGENT,
      Accept: 'application/json',
    },
  }, 15000);
  const rows = Array.isArray(data?.data) ? data.data : [];
  const results = [];
  for (const row of rows) {
    const attributes = asObject(row?.attributes);
    const feature = asObject(attributes.feature_details);
    const languageCode = languageCodesFromLabels([attributes.language])[0] || '';
    const files = Array.isArray(attributes.files) ? attributes.files : [];
    for (const file of files) {
      if (!file?.file_id) continue;
      const title = String(file.file_name || attributes.release || feature.title || row.id || '');
      results.push({
        source: 'opensubtitles',
        id: String(file.file_id),
        fileId: Number(file.file_id),
        title,
        version: String(attributes.release || feature.title || ''),
        extra: String(attributes.comment || attributes.feature_details?.movie_name || ''),
        name: title,
        simpleName: String(feature.title || ''),
        languages: languageCode ? [languageCode] : [],
        languageLabels: [String(attributes.language || '')].filter(Boolean),
        ext: normalizeExtension('', String(file.file_name || '')),
        duration: openSubtitlesDuration(attributes),
        score: Number(attributes.download_count) || 0,
        downloads: Number(attributes.download_count) || 0,
        year: Number(feature.year) || null,
        season: Number(feature.season_number) || null,
        episode: Number(feature.episode_number) || null,
      });
    }
  }
  return results;
}

async function searchAssrt({ query, settings }) {
  const token = String(sourceSettingsFor(settings, 'assrt').token || '').trim();
  if (!token) throw new Error('请先在刮削设置填写 Assrt Token');
  const data = await requestJson('https://api.assrt.net/v1/sub/search', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'User-Agent': APP_USER_AGENT,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ q: String(query || ''), cnt: '30', pos: '0' }).toString(),
  }, 15000);
  if (Number(data.status) !== 0) {
    throw new Error(data.message || data.error || 'Assrt 搜索失败');
  }
  const subs = Array.isArray(data?.sub?.subs) ? data.sub.subs : [];
  return subs.map((sub) => {
    const languageText = sub?.lang?.desc || sub?.lang?.lang || '';
    const title = String(sub?.native_name || sub?.videoname || sub?.filename || 'Assrt 字幕');
    const ext = normalizeExtension(sub?.subtype || sub?.ext || '', sub?.url || '');
    return {
      source: 'assrt',
      id: String(sub?.id || ''),
      title,
      version: String(sub?.videoname || sub?.native_name || ''),
      extra: String(sub?.filename || sub?.author || ''),
      name: String(sub?.filename || title),
      simpleName: String(sub?.videoname || title),
      languages: languageCodesFromLabels(languageText ? [languageText] : [title]),
      languageLabels: [languageText].filter(Boolean),
      ext,
      duration: Number(sub?.duration) > 0 ? Number(sub.duration) : null,
      score: Number(sub?.vote || sub?.score || 0) || 0,
      downloads: Number(sub?.download_count || sub?.downloadcount || 0) || 0,
      year: Number(sub?.year) || null,
      season: Number(sub?.season) || null,
      episode: Number(sub?.episode) || null,
    };
  }).filter((entry) => entry.id);
}

function subdlLanguageCodes(value) {
  const code = String(value || '').trim().toUpperCase();
  if (code === 'ZH') return ['zh-CN', 'zh-TW'];
  const map = {
    EN: 'en-US', FR: 'fr-FR', ES: 'es-ES', DE: 'de-DE', IT: 'it-IT', PT: 'pt-BR', PB: 'pt-BR',
    NL: 'nl-NL', RU: 'ru-RU', AR: 'ar-SA', JA: 'ja-JP', KO: 'ko-KR', SV: 'sv-SE', NO: 'no-NO',
    DA: 'da-DK', FI: 'fi-FI', PL: 'pl-PL', CS: 'cs-CZ', HU: 'hu-HU', RO: 'ro-RO', TR: 'tr-TR',
    EL: 'el-GR', HE: 'he-IL', TH: 'th-TH', VI: 'vi-VN', ID: 'id-ID', BG: 'bg-BG', HR: 'hr-HR',
    SR: 'sr-RS', SL: 'sl-SI', SK: 'sk-SK', UK: 'uk-UA', FA: 'fa-IR', MK: 'mk-MK', BS: 'bs-BA',
    CA: 'ca-ES', EU: 'eu-ES', GL: 'gl-ES', IS: 'is-IS', MS: 'ms-MY', TL: 'tl-PH',
  };
  return map[code] ? [map[code]] : [];
}

async function searchSubdl({ query, item, target, settings }) {
  const apiKey = String(sourceSettingsFor(settings, 'subdl').apiKey || '').trim();
  if (!apiKey) throw new Error('请先在刮削设置填写 SubDL API Key');
  const params = new URLSearchParams({
    api_key: apiKey,
    film_name: String(query || item?.parsed?.title || item?.name || '').trim(),
    type: item?.type === 'tv' ? 'tv' : 'movie',
    languages: SUBDL_LANGUAGE_CODES.join(',').toUpperCase(),
    subs_per_page: '30',
    comment: '1',
    releases: '1',
    hi: '1',
  });
  if (item?.type === 'tv' && target?.season) params.set('season_number', String(target.season));
  if (item?.type === 'tv' && target?.episode) params.set('episode_number', String(target.episode));
  const data = await requestJson(`https://api.subdl.com/api/v1/subtitles?${params}`, {
    headers: { 'User-Agent': APP_USER_AGENT, Accept: 'application/json' },
  }, 15000);
  if (data.status === false || data.status === 'false') {
    const message = String(data.error || 'SubDL 搜索失败');
    if (/not found|cannot find|can't find/i.test(message)) return [];
    throw new Error(message);
  }
  const subs = Array.isArray(data?.subtitles) ? data.subtitles : [];
  return subs.map((sub) => {
    const languages = subdlLanguageCodes(sub?.language);
    const rawUrl = String(sub?.url || '');
    const downloadUrl = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://dl.subdl.com${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
    return {
      source: 'subdl',
      id: String(sub?.name || rawUrl),
      title: String(sub?.name || 'SubDL 字幕'),
      version: Array.isArray(sub?.releases) ? sub.releases.join(' ') : '',
      extra: String(sub?.comment || ''),
      name: String(sub?.name || ''),
      simpleName: String(sub?.releases?.[0] || sub?.name || ''),
      languages,
      languageLabels: [String(sub?.language || '')].filter(Boolean),
      ext: normalizeExtension('', rawUrl),
      duration: Number(sub?.duration) > 0 ? Number(sub.duration) : null,
      score: Number(sub?.download_count || 0) || 0,
      downloads: Number(sub?.download_count || 0) || 0,
      year: Number(sub?.year) || null,
      season: Number(sub?.season) || null,
      episode: Number(sub?.episode) || null,
      downloadUrl,
    };
  }).filter((entry) => (
    entry.downloadUrl
    && (!item || item.type !== 'tv' || !target?.episode || !entry.season || !entry.episode || entry.episode === Number(target.episode))
  ));
}

async function readStreamRange(url, start, end) {
  const response = await fetch(url, {
    headers: {
      Range: `bytes=${start}-${end}`,
      Accept: '*/*',
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok && response.status !== 206) {
    throw new Error(`读取视频流失败：HTTP ${response.status}`);
  }
  if (response.status !== 206) {
    const length = Number(response.headers.get('content-length') || 0);
    if (!length || length > 65536) {
      await response.body?.cancel?.().catch(() => {});
      throw new Error('播放地址不支持分段读取，无法计算射手影音哈希');
    }
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const contentRange = String(response.headers.get('content-range') || '');
  const total = Number(contentRange.match(/\/(\d+)$/)?.[1]) || 0;
  return { buffer, total };
}

async function shooterVideoHash(streamUrl) {
  const url = String(streamUrl || '').trim();
  if (!url) throw new Error('STRM 文件里没有可用的播放地址');
  const cached = shooterHashCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const first = await readStreamRange(url, 4096, 8191);
  const total = first.total;
  if (!total || total < 12288) throw new Error('视频文件太小，无法计算射手影音哈希');
  const offsets = [4096, Math.floor(total / 3) * 2, Math.floor(total / 3), total - 8192];
  const chunks = [first.buffer];
  for (let index = 1; index < offsets.length; index += 1) {
    const start = offsets[index];
    const range = await readStreamRange(url, start, start + 4095);
    chunks.push(range.buffer);
  }
  const value = chunks.map((chunk) => crypto.createHash('md5').update(chunk).digest('hex')).join(';');
  shooterHashCache.set(url, { value, expiresAt: Date.now() + 60 * 60 * 1000 });
  if (shooterHashCache.size > 300) {
    shooterHashCache.delete(shooterHashCache.keys().next().value);
  }
  return value;
}

function shooterLanguage(languageCode) {
  if (languageCode === 'zh-CN' || languageCode === 'zh-TW') return 'Chn';
  if (languageCode === 'en-US') return 'Eng';
  return '';
}

async function searchShooter({ query, item, target, settings }) {
  const languageCodes = normalizeSubtitleSettings(settings).languages;
  const requested = new Map();
  for (const language of languageCodes) {
    const apiLanguage = shooterLanguage(language);
    if (!apiLanguage) continue;
    const current = requested.get(apiLanguage) || [];
    current.push(language);
    requested.set(apiLanguage, current);
  }
  if (requested.size === 0) return [];
  if (!target?.streamUrl) throw new Error('STRM 文件里没有可用的播放地址');
  const fileHash = await shooterVideoHash(target.streamUrl);
  const results = [];
  for (const [apiLanguage, languages] of requested.entries()) {
    const body = new URLSearchParams({
      filehash: fileHash,
      pathinfo: String(target.base || query || item?.name || ''),
      format: 'json',
      lang: apiLanguage,
    });
    let response;
    try {
      response = await fetchWithTimeout('https://www.shooter.cn/api/subapi.php', {
        method: 'POST',
        headers: {
          'User-Agent': 'SmartPan Subtitle Client 1.0',
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: body.toString(),
      }, 20000);
    } catch (error) {
      throw new Error(`射手影音请求失败：${error.message}`);
    }
    const text = await response.text();
    if (!text || ['', '\u00ff', '\uFFFD'].includes(text.trim())) continue;
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('射手影音返回了无法解析的数据');
    }
    for (const itemData of Array.isArray(data) ? data : []) {
      const files = Array.isArray(itemData.Files) ? itemData.Files : [];
      for (const file of files) {
        if (!file?.Link) continue;
        results.push({
          source: 'shooter',
          id: String(file.Link),
          title: String(itemData.Desc || ''),
          version: String(itemData.Desc || ''),
          extra: '',
          name: String(itemData.Desc || ''),
          simpleName: String(itemData.Desc || ''),
          languages: languages.slice(),
          languageLabels: languages.slice(),
          ext: normalizeExtension(file.Ext, file.Link),
          duration: null,
          score: 0,
          downloads: 0,
          downloadUrl: String(file.Link),
        });
      }
    }
  }
  return results;
}

async function searchZimuku({ query, settings }) {
  const cookie = String(sourceSettingsFor(settings, 'zimuku').cookie || '').trim();
  const headers = {
    'User-Agent': USER_AGENT,
    Accept: 'text/html,application/xhtml+xml',
    ...(cookie ? { Cookie: cookie } : {}),
  };
  const searchUrl = `https://zimuku.org/search?q=${encodeURIComponent(String(query || ''))}&chost=zimuku.org`;
  const pageOptions = {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: '',
  };
  const searchPage = await fetchText(searchUrl, pageOptions, 15000);
  if (!searchPage.response.ok) {
    if ([401, 403, 404].includes(searchPage.response.status)) {
      throw new Error('字幕库访问受限或需要验证码，请在刮削设置填写字幕库 Cookie 后重试');
    }
    throw new Error(`字幕库搜索失败：HTTP ${searchPage.response.status}`);
  }
  if (/网站防火墙|请输入验证码|访问认证/.test(searchPage.text) && !/\/subs\//i.test(searchPage.text)) {
    throw new Error('字幕库搜索触发了验证码，请在刮削设置填写字幕库 Cookie');
  }
  const filmParagraph = searchPage.text.match(/<p[^>]*class=["'][^"']*\btt\b[^"']*clearfix[^"']*["'][^>]*>([\s\S]*?)<\/p>/i)?.[1] || '';
  const filmHref = filmParagraph.match(/href=["']([^"']+)["']/i)?.[1];
  if (!filmHref) return [];
  const filmUrl = new URL(filmHref, 'https://zimuku.org').toString();
  const detailPage = await fetchText(filmUrl, pageOptions, 15000);
  if (!detailPage.response.ok) {
    throw new Error(`字幕库详情加载失败：HTTP ${detailPage.response.status}`);
  }
  const html = detailPage.text;
  const table = html.match(/<table[^>]*id=["']subtb["'][^>]*>([\s\S]*?)<\/table>/i)?.[1] || html;
  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const results = [];
  for (const rowMatch of rows) {
    const row = rowMatch[1];
    const anchor = row.match(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const titleAttr = row.match(/<a[^>]*title=["']([^"']+)["']/i)?.[1];
    const title = decodeHtml(titleAttr || stripHtml(anchor[2])).trim();
    if (!title) continue;
    const ext = normalizeExtension(
      stripHtml(row.match(/class=["'][^"']*label-info[^"']*["'][^>]*>([\s\S]*?)<\/span>/i)?.[1] || ''),
      anchor[1],
    );
    const languageLabels = [...row.matchAll(/<img[^>]*alt=["']([^"']+)["']/gi)]
      .map((match) => decodeHtml(match[1]))
      .filter(Boolean);
    const numberValues = [...row.matchAll(/>\s*([\d.]+)\s*万?\s*</g)]
      .map((match) => Number(match[1]))
      .filter((value) => Number.isFinite(value));
    const downloads = numberValues.length > 0 ? numberValues[numberValues.length - 1] : 0;
    results.push({
      source: 'zimuku',
      id: anchor[1],
      title,
      version: title,
      extra: '',
      name: title,
      simpleName: title,
      languages: languageCodesFromLabels(languageLabels.length ? languageLabels : [title]),
      languageLabels,
      ext,
      duration: null,
      score: downloads,
      downloads,
      detailUrl: new URL(anchor[1], filmUrl).toString(),
    });
  }
  return results;
}

async function downloadOpenSubtitles(candidate, settings) {
  const sourceSettings = sourceSettingsFor(settings, 'opensubtitles');
  const apiKey = String(sourceSettings.apiKey || '').trim();
  if (!apiKey) throw new Error('请先在刮削设置填写 OpenSubtitles API Key');
  let token = '';
  try {
    token = await getOpenSubtitlesToken(sourceSettings);
  } catch {
    token = '';
  }
  const headers = {
    'Api-Key': apiKey,
    'User-Agent': APP_USER_AGENT,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const data = await requestJson('https://api.opensubtitles.com/api/v1/download', {
    method: 'POST',
    headers,
    body: JSON.stringify({ file_id: Number(candidate.fileId || candidate.id) }),
  }, 15000);
  if (!data.link) throw new Error(data.message || 'OpenSubtitles 没有返回下载地址');
  const response = await fetchWithTimeout(String(data.link), {
    headers: { 'User-Agent': APP_USER_AGENT, Accept: '*/*' },
  }, 20000);
  return Buffer.from(await response.arrayBuffer());
}

async function downloadAssrt(candidate, settings) {
  const token = String(sourceSettingsFor(settings, 'assrt').token || '').trim();
  if (!token) throw new Error('请先在刮削设置填写 Assrt Token');
  const data = await requestJson('https://api.assrt.net/v1/sub/detail', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'User-Agent': APP_USER_AGENT,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ id: String(candidate.id) }).toString(),
  }, 15000);
  const detail = Array.isArray(data?.sub?.subs) ? data.sub.subs[0] : null;
  if (!detail) throw new Error('Assrt 没有返回字幕详情');
  const files = Array.isArray(detail.filelist)
    ? detail.filelist
        .map((entry) => ({ url: entry?.url, filename: entry?.f || entry?.filename || '' }))
        .filter((entry) => entry.url)
    : [];
  let target = files.find((entry) => SUBTITLE_EXT_RE.test(path.extname(entry.filename || ''))) || files[0];
  if (!target && detail.url) target = { url: detail.url, filename: detail.filename || '' };
  if (!target) throw new Error('Assrt 字幕没有可下载文件');
  const response = await fetchWithTimeout(new URL(target.url, 'https://api.assrt.net').toString(), {
    headers: { 'User-Agent': APP_USER_AGENT, Accept: '*/*' },
  }, 20000);
  return Buffer.from(await response.arrayBuffer());
}

async function downloadSubdl(candidate) {
  const url = String(candidate.downloadUrl || '');
  if (!url) throw new Error('SubDL 没有下载地址');
  const response = await fetchWithTimeout(url, {
    headers: { 'User-Agent': APP_USER_AGENT, Accept: '*/*' },
  }, 20000);
  return Buffer.from(await response.arrayBuffer());
}

async function downloadZimuku(candidate, settings) {
  const cookie = String(sourceSettingsFor(settings, 'zimuku').cookie || '').trim();
  const headers = {
    'User-Agent': USER_AGENT,
    Accept: 'text/html,application/xhtml+xml',
    ...(cookie ? { Cookie: cookie } : {}),
  };
  const detailUrl = String(candidate.detailUrl || '');
  if (!detailUrl) throw new Error('字幕库没有字幕详情地址');
  const detail = await fetchText(detailUrl, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: '',
  }, 15000);
  if (!detail.response.ok) throw new Error(`字幕库详情加载失败：HTTP ${detail.response.status}`);
  const downHref = detail.text.match(/<a[^>]*id=["']down1["'][^>]*href=["']([^"']+)["']/i)?.[1]
    || detail.text.match(/<a[^>]*href=["']([^"']+)["'][^>]*id=["']down1["']/i)?.[1];
  if (!downHref) throw new Error('字幕库没有找到下载页面');
  const downUrl = new URL(downHref, detailUrl).toString();
  const downPage = await fetchText(downUrl, {
    headers: { ...headers, Referer: detailUrl },
  }, 15000);
  const links = [...new Set([...downPage.text.matchAll(/<a[^>]*rel=["']nofollow["'][^>]*href=["']([^"']+)["']/gi)]
    .map((match) => match[1])
    .filter((href) => /\/download\//i.test(href)))];
  if (links.length === 0) throw new Error('字幕库没有找到下载链接');
  let lastError = null;
  for (const href of links) {
    try {
      const response = await fetchWithTimeout(new URL(href, downUrl).toString(), {
        headers: { ...headers, Referer: downUrl, Accept: '*/*' },
      }, 20000);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length === 0 || invalidSubtitleContent(buffer)) {
        lastError = new Error('字幕库下载到的不是有效字幕文件');
        continue;
      }
      return buffer;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('字幕库字幕下载失败');
}

export async function searchSubtitleSource(source, context = {}) {
  const id = String(source || '').trim().toLowerCase();
  const { query = '', settings = {} } = context;
  if (id === 'opensubtitles') return searchOpenSubtitles(context);
  if (id === 'assrt') return searchAssrt(context);
  if (id === 'subdl') return searchSubdl(context);
  if (id === 'shooter') return searchShooter(context);
  if (id === 'xunlei') return searchXunlei(query);
  if (id === 'subhd') return searchSubhd(query, sourceSettingsFor(settings, 'subhd').cookie);
  if (id === 'zimuku') return searchZimuku(context);
  throw new Error(`不支持的字幕源：${source}`);
}

async function downloadShooter(candidate) {
  const url = String(candidate?.downloadUrl || '');
  if (!url) throw new Error('射手影音没有下载地址');
  const response = await fetchWithTimeout(url, {
    headers: { 'User-Agent': 'SmartPan Subtitle Client 1.0', Accept: '*/*' },
  }, 20000);
  return Buffer.from(await response.arrayBuffer());
}

export async function downloadSubtitleSourceCandidate(candidate, settings = {}) {
  const source = String(candidate?.source || '').trim().toLowerCase();
  if (source === 'opensubtitles') return downloadOpenSubtitles(candidate, settings);
  if (source === 'assrt') return downloadAssrt(candidate, settings);
  if (source === 'subdl') return downloadSubdl(candidate);
  if (source === 'xunlei') return downloadXunlei(candidate);
  if (source === 'subhd') {
    return downloadSubhd(candidate, sourceSettingsFor(settings, 'subhd').cookie);
  }
  if (source === 'shooter') return downloadShooter(candidate);
  if (source === 'zimuku') return downloadZimuku(candidate, settings);
  throw new Error(`不支持的字幕源：${source}`);
}

export function rankSubtitleResults(candidates, {
  languages = [],
  threshold = DEFAULT_TIME_MATCH_THRESHOLD_SECONDS,
  targetDuration = 0,
} = {}) {
  const targetSeconds = Number(targetDuration) > 0 ? Number(targetDuration) : 0;
  const limit = Number(threshold) >= 0 ? Number(threshold) : DEFAULT_TIME_MATCH_THRESHOLD_SECONDS;
  const list = (Array.isArray(candidates) ? candidates : []).map((candidate) => {
    const candidateLanguages = Array.isArray(candidate.languages) ? candidate.languages : [];
    const language = languages.find((entry) => candidateLanguages.includes(entry))
      || candidateLanguages[0]
      || languages[0]
      || 'und';
    const languageRank = languages.indexOf(language);
    const duration = Number(candidate.duration) > 0 ? Number(candidate.duration) : 0;
    const durationDelta = (targetSeconds > 0 && duration > 0)
      ? Math.abs(duration - targetSeconds)
      : null;
    const timeMatched = durationDelta === null ? null : durationDelta <= limit;
    return {
      ...candidate,
      language,
      languageRank: languageRank >= 0 ? languageRank : languages.length,
      timeMatched,
      durationDelta,
      targetDuration: targetSeconds > 0 ? targetSeconds : null,
    };
  });
  const timeRank = (entry) => {
    if (entry.timeMatched === true) return 0;
    if (entry.timeMatched === null) return 1;
    return 2;
  };
  return list.sort((left, right) => (
    left.languageRank - right.languageRank
    || timeRank(left) - timeRank(right)
    || (left.durationDelta ?? Number.MAX_SAFE_INTEGER) - (right.durationDelta ?? Number.MAX_SAFE_INTEGER)
    || (Number(right.score) || 0) - (Number(left.score) || 0)
    || (Number(right.downloads) || 0) - (Number(left.downloads) || 0)
  ));
}

function decodeHtml(value) {
  return String(value ?? '').replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|#39|nbsp);/gi, (match, entity) => {
    const key = String(entity).toLowerCase();
    if (key === 'amp') return '&';
    if (key === 'lt') return '<';
    if (key === 'gt') return '>';
    if (key === 'quot') return '"';
    if (key === 'apos' || key === '#39') return "'";
    if (key === 'nbsp') return ' ';
    if (key.startsWith('#x')) return String.fromCodePoint(parseInt(key.slice(2), 16) || 0);
    if (key.startsWith('#')) return String.fromCodePoint(parseInt(key.slice(1), 10) || 0);
    return match;
  });
}

function stripHtml(value) {
  return decodeHtml(String(value ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseSubhdSearchResults(html) {
  const chunks = String(html || '').split(/<div\s+class=["']bg-white shadow-sm rounded-3 mb-4["']\s*>/i).slice(1);
  const results = [];
  for (const chunk of chunks) {
    const sidMatch = chunk.match(/href=["']\/a\/([^"']+)["']/i);
    if (!sidMatch) continue;
    const linkTitle = chunk.match(/class=["']link-dark align-middle["'][^>]*>([\s\S]*?)<\/a>/i)?.[1]
      || chunk.match(/class=["']link-dark align-middle["'][^>]*\/>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)?.[1]
      || '';
    const versionBlock = chunk.match(/class=["']view-text text-secondary["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
    const version = stripHtml(versionBlock.match(/<a[^>]*>([\s\S]*?)<\/a>/i)?.[1] || versionBlock);
    const tagsBlock = chunk.match(/class=["']text-truncate py-2 f11["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
    const tags = stripHtml(tagsBlock);
    const title = stripHtml(linkTitle) || version;
    if (!title && !version) continue;
    const ext = /\bASS\b/i.test(tags) && !/\bSRT\b/i.test(tags) ? 'ass' : 'srt';
    results.push({
      source: 'subhd',
      id: decodeURIComponent(sidMatch[1]),
      title,
      version,
      extra: tags,
      name: version,
      simpleName: title,
      languages: languageCodesFromLabels(tags ? [tags] : [title, version]),
      languageLabels: [tags],
      ext,
      score: 0,
      url: `https://subhd.me/a/${encodeURIComponent(sidMatch[1])}`,
    });
  }
  return results;
}

class CookieJar {
  constructor(cookie = '') {
    this.cookies = new Map();
    for (const part of String(cookie || '').split(';')) {
      const eq = part.indexOf('=');
      if (eq <= 0) continue;
      const name = part.slice(0, eq).trim();
      const value = part.slice(eq + 1).trim();
      if (name) this.cookies.set(name, value);
    }
  }

  header() {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  absorb(response) {
    let lines = [];
    if (typeof response.headers?.getSetCookie === 'function') {
      lines = response.headers.getSetCookie();
    } else {
      const raw = response.headers?.get?.('set-cookie');
      if (raw) lines = [raw];
    }
    for (const line of lines || []) {
      const first = String(line).split(';')[0];
      const eq = first.indexOf('=');
      if (eq <= 0) continue;
      const name = first.slice(0, eq).trim();
      const value = first.slice(eq + 1).trim();
      if (name) this.cookies.set(name, value);
    }
  }
}

async function sessionFetch(url, options, jar, timeout = 15000) {
  const headers = { ...(options.headers || {}) };
  const cookie = jar.header();
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(url, {
    ...options,
    headers,
    signal: AbortSignal.timeout(timeout),
    redirect: 'follow',
  });
  jar.absorb(response);
  return response;
}

async function sessionJson(url, options, jar) {
  const response = await sessionFetch(url, options, jar);
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // handled below
  }
  if (!response.ok) {
    throw new Error(data?.msg || data?.message || `SubHD HTTP ${response.status}`);
  }
  if (!data || typeof data !== 'object') throw new Error('SubHD 返回了无法解析的数据');
  return data;
}

async function searchSubhd(query, cookie = '') {
  const keyword = String(query || '').trim();
  if (!keyword) return [];
  const jar = new CookieJar(cookie);
  const response = await sessionFetch(
    `https://subhd.me/search/${encodeURIComponent(keyword)}`,
    {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
    },
    jar,
  );
  const html = await response.text();
  if (!/href=["']\/a\//i.test(html) && /人机验证|请完成验证|访问过于频繁/i.test(html)) {
    throw new Error('SubHD 搜索触发了人机验证，请稍后重试');
  }
  return parseSubhdSearchResults(html);
}

async function downloadXunlei(candidate) {
  const response = await fetchWithTimeout(candidate.downloadUrl, {
    headers: {
      'User-Agent': USER_AGENT,
      Referer: 'https://sub.xunlei.com/',
      Accept: '*/*',
    },
  });
  return Buffer.from(await response.arrayBuffer());
}

function subhdFriendlyError(error, cookie = '') {
  const message = String(error?.message || '');
  const hasWxg = /(?:^|;\s*)wxg=/i.test(String(cookie || ''));
  if (/微信|公众号|发送.*数字|Please send the number/i.test(message)) {
    return new Error(hasWxg
      ? 'SubHD 仍未识别 wxg Cookie；请重新在浏览器完成微信验证后，把完整 Cookie 再保存一次'
      : 'SubHD 需要微信验证；请复制浏览器验证后的 wxg Cookie（_aztj_sess 不是微信验证 Cookie）并保存');
  }
  if (/人机验证|验证码|Turnstile/i.test(message)) {
    return new Error('SubHD 需要人机验证，请先在浏览器完成验证或改用迅雷字幕');
  }
  if (/临时页面|时间过长|本临时页面|失效/i.test(message)) {
    return new Error('SubHD 下载验证页已失效或需要验证；请填写含 wxg 的 SubHD Cookie，或改用迅雷字幕');
  }
  return error;
}

async function downloadSubhd(candidate, cookie = '') {
  const origin = 'https://subhd.me';
  const jar = new CookieJar(cookie);
  const detailUrl = `${origin}/a/${encodeURIComponent(candidate.id)}`;
  await sessionFetch(detailUrl, {
    headers: { 'User-Agent': USER_AGENT, Referer: `${origin}/` },
  }, jar);
  let prepared;
  try {
    prepared = await sessionJson(`${origin}/api/sub/prepare-download`, {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        Referer: detailUrl,
        Origin: origin,
        Accept: 'application/json',
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({ sid: candidate.id }),
    }, jar);
  } catch (error) {
    throw subhdFriendlyError(error, cookie);
  }
  if (!prepared.success || !prepared.url) {
    throw subhdFriendlyError(new Error(prepared.msg || 'SubHD 准备下载失败'), cookie);
  }
  let prepareTarget;
  try {
    prepareTarget = new URL(prepared.url, origin);
  } catch {
    throw new Error('SubHD 返回了无效的下载地址');
  }
  if (SUBTITLE_EXT_RE.test(pathnameExt(prepareTarget.pathname)) || /\.zip$/i.test(prepareTarget.pathname)) {
    return Buffer.from(await (await sessionFetch(prepareTarget.toString(), {
      headers: { 'User-Agent': USER_AGENT, Referer: detailUrl },
    }, jar)).arrayBuffer());
  }
  const downUrl = prepareTarget.toString();
  try {
    await sessionFetch(downUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Referer: detailUrl,
        Accept: 'text/html,application/xhtml+xml',
      },
    }, jar);
  } catch {
    // The API below returns the useful gating/error message.
  }
  let downloaded;
  try {
    downloaded = await sessionJson(`${origin}/api/sub/down`, {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        Referer: downUrl,
        Origin: origin,
        Accept: 'application/json',
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({
        sid: candidate.id,
        turnstileToken: '',
        timeZone: 'Asia/Shanghai',
      }),
    }, jar);
  } catch (error) {
    throw subhdFriendlyError(error, cookie);
  }
  if (!downloaded.success || !downloaded.pass || !downloaded.url) {
    throw subhdFriendlyError(new Error(downloaded.msg || 'SubHD 下载失败'), cookie);
  }
  const fileUrl = new URL(downloaded.url, origin);
  const response = await sessionFetch(fileUrl.toString(), {
    headers: { 'User-Agent': USER_AGENT, Referer: downUrl, Accept: '*/*' },
  }, jar);
  return Buffer.from(await response.arrayBuffer());
}

function pathnameExt(pathname) {
  const match = String(pathname || '').match(/\.[a-z0-9]{2,5}$/i);
  return match ? match[0].toLowerCase() : '';
}

function decodeZipName(bytes, utf8) {
  if (utf8) return bytes.toString('utf8');
  const utf8Text = bytes.toString('utf8');
  if (!utf8Text.includes('\uFFFD')) return utf8Text;
  try {
    return new TextDecoder('gbk').decode(bytes);
  } catch {
    return bytes.toString('latin1');
  }
}

const LANGUAGE_FILE_PATTERNS = {
  'zh-cn': /(?:简体|簡體|规范|規範|简中|簡中|chs|zh[-_]?cn|zh[-_]?hans|gb|simplified)/i,
  'zh-tw': /(?:繁体|繁體|繁中|cht|zh[-_]?tw|zh[-_]?hant|big5|traditional)/i,
  'en-us': /(?:英语|英文|eng|english|en[-_]?us|\ben\b)/i,
  'ja-jp': /(?:日语|日文|jpn|japanese|ja[-_]?jp|\bja\b)/i,
  'ko-kr': /(?:韩语|韩文|kor|korean|ko[-_]?kr|\bko\b)/i,
  'de-de': /(?:德语|德文|german|deutsch|deu|ger|de[-_]?de|\bde\b)/i,
  'es-es': /(?:西班牙语|spanish|spa|es[-_]?es|\bes\b)/i,
  'fr-fr': /(?:法语|french|fra|fre|fr[-_]?fr|\bfr\b)/i,
  'ru-ru': /(?:俄语|russian|rus|ru[-_]?ru|\bru\b)/i,
  'pt-br': /(?:葡萄牙语|portuguese|por|pt[-_]?br|\bpt\b)/i,
  'it-it': /(?:意大利语|italian|ita|it[-_]?it|\bit\b)/i,
};

function languageFilePattern(language = '') {
  const lower = String(language || '').toLowerCase();
  if (LANGUAGE_FILE_PATTERNS[lower]) return LANGUAGE_FILE_PATTERNS[lower];
  const short = lower.split('-')[0];
  if (!/^[a-z]{2,3}$/.test(short)) return null;
  return new RegExp(`(?:^|[._\\-\\s])${short}(?:$|[._\\-\\s])`, 'i');
}

function selectExtractedSubtitle(files, language = '') {
  if (!Array.isArray(files) || files.length === 0) return null;
  const languageLower = String(language || '').toLowerCase();
  const pattern = languageFilePattern(languageLower);
  const preferred = pattern
    ? files.filter((file) => pattern.test(file.name.toLowerCase()))
    : files;
  const pool = preferred.length > 0 ? preferred : files;
  pool.sort((left, right) => extensionRank(left.ext) - extensionRank(right.ext));
  return { buffer: pool[0].content, ext: pool[0].ext };
}

export function extractSubtitleArchive(buffer, language = '') {
  const source = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []);
  if (!source.subarray(0, 4).equals(ZIP_MAGIC)) {
    return { buffer: source, ext: '' };
  }
  let eocd = -1;
  for (let index = source.length - 22; index >= Math.max(0, source.length - 65557); index -= 1) {
    if (source.readUInt32LE(index) === 0x06054b50) {
      eocd = index;
      break;
    }
  }
  if (eocd < 0) throw new Error('字幕压缩包损坏');
  const entries = source.readUInt16LE(eocd + 10);
  const centralOffset = source.readUInt32LE(eocd + 16);
  const files = [];
  let cursor = centralOffset;
  for (let index = 0; index < entries && cursor + 46 <= source.length; index += 1) {
    if (source.readUInt32LE(cursor) !== 0x02014b50) break;
    const flags = source.readUInt16LE(cursor + 8);
    const method = source.readUInt16LE(cursor + 10);
    const compressedSize = source.readUInt32LE(cursor + 20);
    const uncompressedSize = source.readUInt32LE(cursor + 24);
    const nameLength = source.readUInt16LE(cursor + 28);
    const extraLength = source.readUInt16LE(cursor + 30);
    const commentLength = source.readUInt16LE(cursor + 32);
    const localOffset = source.readUInt32LE(cursor + 42);
    const nameBytes = source.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = decodeZipName(nameBytes, Boolean(flags & 0x800));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (!name || name.endsWith('/') || (flags & 0x1)) continue;
    const ext = path.extname(name).replace(/^\./, '').toLowerCase();
    if (!SUBTITLE_EXT_RE.test(`.${ext}`)) continue;
    if (localOffset + 30 > source.length || source.readUInt32LE(localOffset) !== 0x04034b50) continue;
    const localNameLength = source.readUInt16LE(localOffset + 26);
    const localExtraLength = source.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > source.length) continue;
    const compressed = source.subarray(dataStart, dataEnd);
    let content;
    try {
      if (method === 0) content = Buffer.from(compressed);
      else if (method === 8) content = zlib.inflateRawSync(compressed);
      else continue;
    } catch {
      continue;
    }
    if (content.length !== uncompressedSize && uncompressedSize > 0 && method === 0) continue;
    files.push({ name, ext, content });
  }
  if (files.length === 0) throw new Error('字幕压缩包里没有 SRT/ASS 文件');
  return selectExtractedSubtitle(files, language) || { buffer: source, ext: '' };
}

async function listExtractedSubtitles(dir) {
  const entries = [];
  const walk = async (currentDir) => {
    let dirEntries;
    try {
      dirEntries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of dirEntries) {
      const full = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
        continue;
      }
      if (!entry.isFile() || !SUBTITLE_EXT_RE.test(entry.name)) continue;
      try {
        entries.push({
          name: entry.name,
          ext: path.extname(entry.name).replace(/^\./, '').toLowerCase(),
          content: await fs.readFile(full),
        });
      } catch {
        // skip unreadable entries
      }
    }
  };
  await walk(dir);
  return entries;
}

async function extractWith7zip(buffer, language = '') {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-subtitle-'));
  try {
    const archivePath = path.join(tempDir, 'archive.bin');
    const outputDir = path.join(tempDir, 'out');
    await fs.mkdir(outputDir, { recursive: true });
    await fs.writeFile(archivePath, buffer);
    let lastError = null;
    for (const command of ['7zz', '7z', '7za', '7zr']) {
      try {
        await execFileAsync(command, [
          'x',
          '-y',
          '-bso0',
          '-bsp0',
          `-o${outputDir}`,
          archivePath,
        ], {
          timeout: 120000,
          maxBuffer: 1024 * 1024,
          windowsHide: true,
        });
        lastError = null;
        break;
      } catch (error) {
        if (error?.code === 'ENOENT') {
          lastError = error;
          continue;
        }
        lastError = error;
        if (await listExtractedSubtitles(outputDir).then((items) => items.length > 0).catch(() => false)) {
          break;
        }
        throw new Error(`7zip 解包失败：${String(error?.message || '未知错误').split('\n')[0]}`);
      }
    }
    const files = await listExtractedSubtitles(outputDir);
    if (files.length === 0) {
      if (lastError?.code === 'ENOENT') {
        throw new Error('当前容器缺少 7zip 解包工具，无法自动解包 RAR/7z；请升级镜像后重试');
      }
      throw new Error('RAR/7z 压缩包里没有可读取的 SRT/ASS 字幕');
    }
    const selected = selectExtractedSubtitle(files, language);
    if (!selected) throw new Error('RAR/7z 压缩包里没有可读取的 SRT/ASS 字幕');
    return selected;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function extractSubtitleArchiveAsync(buffer, language = '') {
  const source = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []);
  if (source.subarray(0, 4).equals(ZIP_MAGIC)) {
    return extractSubtitleArchive(source, language);
  }
  if (
    source.subarray(0, 4).equals(RAR_MAGIC)
    || source.subarray(0, 6).equals(SEVEN_ZIP_MAGIC)
  ) {
    return extractWith7zip(source, language);
  }
  return { buffer: source, ext: '' };
}

async function findExistingSubtitle(dirAbs, base, language) {
  const names = await fs.readdir(dirAbs).catch(() => []);
  const prefix = `${base}.${language}.`.toLowerCase();
  return names.find((name) => (
    name.toLowerCase().startsWith(prefix) && SUBTITLE_EXT_RE.test(name)
  )) || '';
}

function invalidSubtitleContent(buffer) {
  const head = buffer.subarray(0, 512).toString('utf8').replace(/^\uFEFF/, '').trimStart().toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html') || head.startsWith('<?xml');
}

export async function saveSubtitleCandidate({
  candidate,
  target,
  language = '',
  overwrite = false,
  settings = {},
  logger = console,
}) {
  const normalized = normalizeSubtitleSettings(settings || {});
  const languageCode = String(language || candidate?.language || candidate?.languages?.[0] || normalized.languages[0] || 'und');
  const existing = await findExistingSubtitle(target.dirAbs, target.base, languageCode);
  if (existing && !overwrite) {
    return {
      downloaded: null,
      skipped: {
        base: target.base,
        language: languageCode,
        file: path.join(target.dirAbs, existing),
        reason: 'exists',
      },
    };
  }
  const rawBuffer = await downloadSubtitleSourceCandidate(candidate, normalized);
  const archive = await extractSubtitleArchiveAsync(rawBuffer, languageCode);
  const ext = archive.ext || candidate?.ext || 'srt';
  if (archive.buffer.length === 0 || invalidSubtitleContent(archive.buffer)) {
    throw new Error('下载到的不是有效字幕文件');
  }
  const fileName = subtitleFileName(target.base, languageCode, ext);
  const destination = path.join(target.dirAbs, fileName);
  await fs.mkdir(target.dirAbs, { recursive: true });
  await fs.writeFile(destination, archive.buffer);
  const downloaded = {
    base: target.base,
    language: languageCode,
    source: candidate?.source || '',
    ext,
    file: destination,
    relative: fileName,
  };
  logger?.info?.(`字幕下载完成：${fileName}（${candidate?.source || ''}）`);
  return { downloaded, skipped: null };
}

export async function downloadSubtitlesForTargets({ item, targets, settings, logger = console }) {
  const subtitleSettings = normalizeSubtitleSettings(settings || {});
  const overwrite = settings?.overwrite === true;
  const result = {
    itemId: String(item?.id || ''),
    itemName: String(item?.name || ''),
    languages: subtitleSettings.languages,
    sources: subtitleSettings.sources,
    downloaded: [],
    skipped: [],
    failed: [],
    missing: [],
  };
  const searchCache = new Map();
  async function searchSource(source, target) {
    const key = `${source}\u0000${target.relative || target.query}`;
    if (!searchCache.has(key)) {
      searchCache.set(key, searchSubtitleSource(source, {
        query: target.query,
        item,
        target,
        settings: subtitleSettings,
      }));
    }
    return searchCache.get(key);
  }

  for (const target of Array.isArray(targets) ? targets : []) {
    for (const language of subtitleSettings.languages) {
      const existing = await findExistingSubtitle(target.dirAbs, target.base, language);
      if (existing && !overwrite) {
        result.skipped.push({
          base: target.base,
          language,
          file: path.join(target.dirAbs, existing),
          reason: 'exists',
        });
        continue;
      }
      let saved = false;
      let hadCandidate = false;
      for (const source of subtitleSettings.sources) {
        let candidates = [];
        try {
          candidates = await searchSource(source, target);
        } catch (error) {
          result.failed.push({
            base: target.base,
            language,
            source,
            message: error.message || '字幕搜索失败',
          });
          continue;
        }
        const candidate = chooseSubtitleCandidate(candidates, {
          language,
          season: target.season,
          episode: target.episode,
          year: target.year,
        });
        if (!candidate) continue;
        hadCandidate = true;
        try {
          const savedResult = await saveSubtitleCandidate({
            candidate,
            target,
            language,
            overwrite,
            settings: subtitleSettings,
            logger,
          });
          if (savedResult.downloaded) {
            result.downloaded.push(savedResult.downloaded);
            saved = true;
          } else if (savedResult.skipped) {
            result.skipped.push(savedResult.skipped);
            saved = true;
          }
          if (saved) break;
        } catch (error) {
          result.failed.push({
            base: target.base,
            language,
            source,
            message: error.message || '字幕下载失败',
          });
        }
      }
      if (!saved && !hadCandidate && !result.failed.some((entry) => (
        entry.base === target.base && entry.language === language
      ))) {
        result.missing.push({ base: target.base, language });
      }
      await sleep(180);
    }
  }
  return result;
}

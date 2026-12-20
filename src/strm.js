import path from 'node:path';
import { badRequest } from './errors.js';

export const DEFAULT_EXTENSIONS = [
  'mp4', 'mkv', 'ts', 'm2ts', 'avi', 'mov', 'wmv', 'flv', 'webm', 'iso', 'rmvb', 'mpg', 'mpeg',
];

export const VIDEO_SIZE_UNITS = ['KB', 'MB'];

export function minVideoSizeBytes(value, unit = 'MB') {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const normalizedUnit = String(unit || 'MB').trim().toUpperCase() === 'KB' ? 'KB' : 'MB';
  const multiplier = normalizedUnit === 'KB' ? 1024 : 1024 * 1024;
  return Math.round(amount * multiplier);
}

export function normalizeMinVideoSize(value, unit = 'MB') {
  const amount = Number(value);
  const safeAmount = Number.isFinite(amount) && amount >= 0 ? amount : 1;
  const safeUnit = String(unit || 'MB').trim().toUpperCase() === 'KB' ? 'KB' : 'MB';
  return {
    value: safeAmount,
    unit: safeUnit,
    bytes: minVideoSizeBytes(safeAmount, safeUnit),
  };
}

const MAX_SEGMENT_BYTES = 200;

function truncateBytes(value, maxBytes) {
  if (Buffer.byteLength(value, 'utf8') <= maxBytes) return value;
  const chars = [...value];
  while (chars.length > 0 && Buffer.byteLength(chars.join(''), 'utf8') > maxBytes) {
    chars.pop();
  }
  return chars.join('') || '_';
}

/**
 * 云端文件名 -> 本地安全文件名。只做必要的替换，尽量保留原名方便 Emby 识别。
 */
export function safeSegment(input) {
  let name = String(input ?? '').normalize('NFC');
  name = name.replace(/[\u0000-\u001f\u007f]/g, '');
  name = name.replace(/\//g, '／').replace(/\\/g, '＼');
  name = name.replace(/\s+/g, ' ').trim();
  name = name.replace(/[. ]+$/g, '');
  if (!name || name === '.' || name === '..') name = '_';

  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)) {
    name = `_${name}`;
  }

  if (Buffer.byteLength(name, 'utf8') > MAX_SEGMENT_BYTES) {
    const ext = path.extname(name);
    const stem = ext ? name.slice(0, -ext.length) : name;
    const trimmedExt = Buffer.byteLength(ext, 'utf8') < 20 ? ext : '';
    name = `${truncateBytes(stem, MAX_SEGMENT_BYTES - Buffer.byteLength(trimmedExt, 'utf8'))}${trimmedExt}`;
  }
  return name;
}

export function normalizeLocalDir(input) {
  const raw = String(input ?? '').replace(/\\/g, '/').trim().replace(/^\/+|\/+$/g, '');
  if (!raw) throw badRequest('请填写本地目录，例如 Movies');
  const parts = raw.split('/').filter(Boolean);
  if (parts.length > 8) throw badRequest('本地目录层级过深');
  const safe = [];
  for (const part of parts) {
    if (part === '.' || part === '..') throw badRequest('本地目录不能包含 . 或 ..');
    const normalized = safeSegment(part);
    if (!normalized || normalized === '_') throw badRequest('本地目录包含无效字符');
    safe.push(normalized);
  }
  return safe.join('/');
}

export function normalizeExtensions(input) {
  const list = Array.isArray(input)
    ? input
    : String(input || '')
      .split(/[,，\s]+/)
      .filter(Boolean);
  const unique = [];
  for (const item of list) {
    const ext = String(item).trim().replace(/^\./, '').toLowerCase();
    if (!ext) continue;
    if (!/^[a-z0-9]{1,10}$/.test(ext)) {
      throw badRequest(`不支持的扩展名：${item}`);
    }
    if (!unique.includes(ext)) unique.push(ext);
  }
  if (unique.length === 0) throw badRequest('至少保留一个视频扩展名');
  if (unique.length > 30) throw badRequest('视频扩展名不能超过 30 个');
  return unique;
}

export function isVideoFile(name, extensions) {
  const ext = path.extname(String(name)).slice(1).toLowerCase();
  return Boolean(ext) && extensions.has(ext);
}

export function ensureWithin(root, target) {
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(target);
  if (resolvedTarget !== resolvedRoot && !resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error('目标路径超出媒体库根目录');
  }
  return resolvedTarget;
}

export function validatePlayMode(mode) {
  if (mode !== 'proxy' && mode !== 'redirect') {
    throw badRequest('播放模式只能是 proxy 或 redirect');
  }
  return mode;
}

export function validateBaseUrl(value) {
  let parsed;
  try {
    parsed = new URL(String(value || '').trim());
  } catch {
    throw badRequest('播放地址格式不正确，请填写完整地址，例如 http://192.168.1.10:8080');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw badRequest('播放地址只支持 http 或 https');
  }
  parsed.hash = '';
  parsed.search = '';
  parsed.pathname = parsed.pathname.replace(/\/+$/g, '');
  return parsed.toString().replace(/\/$/, '');
}

export function buildPlayUrl({ baseUrl, mode, pickCode, fileName, token, accountId = '' }) {
  const base = new URL(validateBaseUrl(baseUrl));
  const prefix = base.pathname === '/' ? '' : base.pathname.replace(/\/+$/g, '');
  const encodedName = encodeURIComponent(fileName).replace(/%2F/gi, '%252F');
  base.pathname = `${prefix}/api/play/${mode}/${encodeURIComponent(pickCode)}/${encodedName}`;
  const params = new URLSearchParams({ token });
  if (accountId) params.set('account', accountId);
  base.search = params.toString();
  base.hash = '';
  return base.toString();
}

export function buildStrmContent(options) {
  return `${buildPlayUrl(options)}\n`;
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const amount = value / 1024 ** index;
  return `${amount >= 100 || index === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[index]}`;
}

export function suggestLocalDir(name, existing = []) {
  const base = safeSegment(name)
    .replace(/[／＼]/g, '-')
    .slice(0, 60) || 'Library';
  let candidate = base;
  let index = 2;
  const used = new Set(existing);
  while (used.has(candidate)) {
    candidate = `${base}-${index}`;
    index += 1;
  }
  return candidate;
}

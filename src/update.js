const GITHUB_REPOSITORY = 'SmartSir-2016/SmartPan';
const LATEST_RELEASE_URL = `https://api.github.com/repos/${GITHUB_REPOSITORY}/releases/latest`;
const DEFAULT_CACHE_MS = 5 * 60 * 1000;
const FAILURE_CACHE_MS = 60 * 1000;

let cached = { at: 0, value: null };

function parseVersion(value) {
  const text = String(value || '').trim().replace(/^v/i, '');
  const match = text.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2] || 0),
    patch: Number(match[3] || 0),
    prerelease: match[4] || '',
  };
}

export function normalizeVersion(value) {
  const parsed = parseVersion(value);
  if (!parsed) return '';
  return `${parsed.major}.${parsed.minor}.${parsed.patch}${parsed.prerelease ? `-${parsed.prerelease}` : ''}`;
}

export function compareVersions(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  if (!a || !b) return 0;
  for (const key of ['major', 'minor', 'patch']) {
    if (a[key] !== b[key]) return a[key] > b[key] ? 1 : -1;
  }
  if (a.prerelease === b.prerelease) return 0;
  if (!a.prerelease) return 1;
  if (!b.prerelease) return -1;
  return a.prerelease.localeCompare(b.prerelease, 'en');
}

function cleanText(value) {
  return String(value || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractReleaseNotes(body, limit = 30) {
  const lines = String(body || '').replace(/\r/g, '').split('\n');
  const bullets = [];
  const paragraphs = [];
  let inCode = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode || !line) continue;
    if (/^#{1,6}\s/.test(line)) continue;
    if (/^(?:[-*+]|\d+[.)])\s+/.test(line)) {
      const text = cleanText(line.replace(/^(?:[-*+]|\d+[.)])\s+/, ''));
      if (text) bullets.push(text);
    } else {
      const text = cleanText(line);
      if (text) paragraphs.push(text);
    }
  }
  const notes = bullets.length > 0 ? bullets : paragraphs;
  return [...new Set(notes)].slice(0, limit);
}

export function buildUpdateInfo({ currentVersion, release, checkedAt = new Date().toISOString() }) {
  const latestVersion = normalizeVersion(release?.tag_name || release?.name || '');
  const normalizedCurrent = normalizeVersion(currentVersion) || String(currentVersion || '');
  return {
    repository: GITHUB_REPOSITORY,
    currentVersion: normalizedCurrent,
    latestVersion,
    updateAvailable: Boolean(latestVersion) && compareVersions(latestVersion, normalizedCurrent) > 0,
    releaseName: String(release?.name || release?.tag_name || ''),
    releaseUrl: String(release?.html_url || ''),
    publishedAt: String(release?.published_at || ''),
    notes: extractReleaseNotes(release?.body),
    checkedAt,
    error: '',
  };
}

function emptyUpdate(currentVersion, checkedAt, error = '') {
  return {
    repository: GITHUB_REPOSITORY,
    currentVersion: normalizeVersion(currentVersion) || String(currentVersion || ''),
    latestVersion: '',
    updateAvailable: false,
    releaseName: '',
    releaseUrl: '',
    publishedAt: '',
    notes: [],
    checkedAt,
    error,
  };
}

export async function checkForUpdate({
  currentVersion,
  fetchImpl = globalThis.fetch,
  now = Date.now,
  cacheMs = DEFAULT_CACHE_MS,
} = {}) {
  const timestamp = now();
  if (cached.value && timestamp - cached.at < cacheMs) return cached.value;
  const previous = cached.value;
  try {
    if (typeof fetchImpl !== 'function') throw new Error('fetch unavailable');
    const response = await fetchImpl(LATEST_RELEASE_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'SmartPan',
      },
      signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(6000) : undefined,
    });
    if (!response.ok) throw new Error(`GitHub release HTTP ${response.status}`);
    const release = await response.json();
    const value = buildUpdateInfo({
      currentVersion,
      release,
      checkedAt: new Date(timestamp).toISOString(),
    });
    cached = { at: timestamp, value };
    return value;
  } catch {
    const checkedAt = new Date(timestamp).toISOString();
    const value = previous
      ? {
          ...previous,
          currentVersion: normalizeVersion(currentVersion) || String(currentVersion || ''),
          checkedAt,
          error: '暂时无法检查更新',
        }
      : emptyUpdate(currentVersion, checkedAt, '暂时无法检查更新');
    const failureCache = Math.min(cacheMs, FAILURE_CACHE_MS);
    cached = { at: timestamp - cacheMs + failureCache, value };
    return value;
  }
}

export function clearUpdateCache() {
  cached = { at: 0, value: null };
}

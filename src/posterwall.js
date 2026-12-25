import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import { ensureWithin } from './strm.js';
import { refreshEmby } from './emby.js';
import {
  parseAvCode,
  parseEpisodeInfo,
  parseMediaName,
  parseSeasonText,
  tmdbRequestJson,
} from './organizer.js';
import {
  checkJavCookie,
  JAV_SOURCES,
  convertJavThumb,
  fetchJavImage,
  normalizeJavSettings,
  scrapeJav,
  transformJavPoster,
} from './jav.js';
import { normalizeAvPrefixes } from './av-prefixes.js';
import {
  downloadSubtitlesForTargets,
  normalizeSubtitleSettings,
  rankSubtitleResults,
  saveSubtitleCandidate,
  searchSubtitleSource,
} from './subtitles.js';

const IMAGE_EXT = /\.(?:jpe?g|png|webp|gif)$/i;
const TMDB_IMAGE_EXT = /\.(?:jpe?g|png|webp)$/i;
const TMDB_LOGO_EXT = /\.(?:jpe?g|png|webp|svg)$/i;
const SUBTITLE_FILE_RE = /\.(?:srt|ass|ssa|vtt)$/i;
const STRONG_TV_RE = /(?:^|[\s._-])(?:S\d{1,2}[\s._-]*E\d{1,3}|E[Pp]?\d{1,3}|第\s*[零〇一二两三四五六七八九十\d]{1,3}\s*[集话]|\d{1,2}x\d{1,3})(?=$|[\s._-])/i;

const IMAGE_KEYS = ['poster', 'logo', 'background', 'detailBackground', 'episodes', 'actors'];
const IMAGE_DEFAULTS = {
  poster: true,
  logo: true,
  background: true,
  detailBackground: false,
  episodes: true,
  actors: true,
};
const THUMB_WIDTH = 480;
const THUMB_HEIGHT = 720;
const LIBRARY_DATA_CACHE_TTL_MS = 5 * 60 * 1000;
const LIBRARY_DATA_CACHE_MAX = 16;

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function normalizePosterSettings(raw = {}) {
  const source = asObject(raw);
  const images = asObject(source.images);
  return {
    nfo: source.nfo !== false,
    writeMode: source.writeMode === 'overwrite' ? 'overwrite' : 'fill',
    missingSkipAfter: Number.isFinite(Number(source.missingSkipAfter))
      ? Math.min(Math.max(Math.trunc(Number(source.missingSkipAfter)), 0), 100)
      : 3,
    remotePreview: source.remotePreview !== false,
    autoDownloadPoster: source.autoDownloadPoster !== false,
    subtitles: normalizeSubtitleSettings(source.subtitles),
    images: Object.fromEntries(IMAGE_KEYS.map((key) => [
      key,
      images[key] === undefined ? IMAGE_DEFAULTS[key] : images[key] !== false,
    ])),
    jav: normalizeJavSettings(source.jav),
  };
}

function toPosix(value) {
  return String(value || '').replace(/\\/g, '/');
}

function stemOf(name) {
  return String(name || '').replace(/\.[^.]+$/, '');
}

function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function xmlDecode(value) {
  return String(value ?? '')
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .trim();
}

function nfoTag(xml, name) {
  const match = String(xml || '').match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  if (!match) return '';
  return xmlDecode(match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
}

function nfoNamedRating(xml, name) {
  const escaped = String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = String(xml || '').match(new RegExp(
    `<rating\\s[^>]*name=["']${escaped}["'][^>]*>([\\s\\S]*?)<\\/rating>`,
    'i',
  ));
  if (!match) return null;
  const value = nfoTag(match[1], 'value')
    || xmlDecode(match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function parseLocalNfo(xml) {
  const content = String(xml || '');  const actors = [...content.matchAll(/<actor(?:\s[^>]*)?>([\s\S]*?)<\/actor>/gi)].map((match) => ({
    name: nfoTag(match[1], 'name'),
    role: nfoTag(match[1], 'role'),
    avatar: nfoTag(match[1], 'thumb'),
  })).filter((actor) => actor.name);
  const genres = [...content.matchAll(/<genre>([\s\S]*?)<\/genre>/gi)]
    .map((match) => xmlDecode(match[1].replace(/<[^>]+>/g, '')))
    .filter(Boolean);
  const premiered = nfoTag(content, 'premiered') || nfoTag(content, 'releasedate');
  const tmdbUnique = content.match(/<uniqueid[^>]*type=["']tmdb["'][^>]*>([\s\S]*?)<\/uniqueid>/i);
  const imdbUnique = content.match(/<uniqueid[^>]*type=["']imdb["'][^>]*>([\s\S]*?)<\/uniqueid>/i);
  const javUnique = content.match(/<uniqueid[^>]*type=["']jav["'][^>]*>([\s\S]*?)<\/uniqueid>/i);
  const simpleRating = content.match(
    /<rating(?![^>]*\bname=)(?:\s[^>]*)?>([\s\S]*?)<\/rating>/i,
  );
  return {
    title: nfoTag(content, 'title') || nfoTag(content, 'showtitle'),
    originalTitle: nfoTag(content, 'originaltitle'),
    year: Number(nfoTag(content, 'year')) || (premiered ? Number(premiered.slice(0, 4)) || null : null),
    overview: nfoTag(content, 'plot'),
    tmdbId: nfoTag(content, 'tmdbid') || (tmdbUnique ? xmlDecode(tmdbUnique[1]) : ''),
    imdbId: nfoTag(content, 'imdbid') || (imdbUnique ? xmlDecode(imdbUnique[1]) : ''),
    javCode: nfoTag(content, 'javcode') || (javUnique ? xmlDecode(javUnique[1]) : ''),
    javSource: nfoTag(content, 'javsource'),
    runtime: Number(nfoTag(content, 'runtime')) || null,
    rating: nfoNamedRating(content, 'themoviedb')
      || nfoNamedRating(content, 'tmdb')
      || (simpleRating ? Number(xmlDecode(simpleRating[1].replace(/<[^>]+>/g, ' ')).trim()) || null : null),
    imdbRating: nfoNamedRating(content, 'imdb') || Number(nfoTag(content, 'imdbrating')) || null,
    genres,
    actors,
  };
}

function tmdbImageUrl(filePath, size = 'w780') {
  return `/t/p/${size}${filePath}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function languageRank(value) {
  const language = String(value || '').toLowerCase();
  if (language === 'zh' || language === 'cn') return 100;
  if (language === 'en') return 60;
  if (!language) return 30;
  return 0;
}

function pickTmdbImage(list, { preferPng = false, allowSvg = false } = {}) {
  const allowed = allowSvg ? TMDB_LOGO_EXT : TMDB_IMAGE_EXT;
  const images = (Array.isArray(list) ? list : []).filter((item) => (
    item && typeof item.file_path === 'string' && allowed.test(item.file_path)
  ));
  if (images.length === 0) return null;
  const usable = preferPng && images.some((item) => /\.png$/i.test(item.file_path))
    ? images.filter((item) => /\.png$/i.test(item.file_path))
    : images;
  return usable.slice().sort((left, right) => {
    const score = (item) => (
      languageRank(item.iso_639_1)
      + (Number.isFinite(Number(item.vote_average)) ? Number(item.vote_average) * 3 : 0)
      + Math.min(20, Number(item.width) / 100)
    );
    return score(right) - score(left);
  })[0];
}

function imageLanguageParam(settings) {
  const language = String(settings.tmdbLanguage || 'zh-CN');
  const base = language.split('-')[0];
  return [...new Set([language, base, 'en', 'null'])].join(',');
}

function movieNfoTargetNames(item) {
  if (item.type !== 'movie') return ['tvshow.nfo'];
  if (item.rootFile) return [`${item.stem}.nfo`];
  if (Array.isArray(item.files) && item.files.length > 1) {
    const names = item.files
      .map((entry) => {
        const base = entry.strmStem || stemOf(path.posix.basename(String(entry.relative || '')));
        return base ? `${base}.nfo` : '';
      })
      .filter(Boolean);
    if (names.length > 0) return [...new Set(names)];
  }
  return [`${item.stem}.nfo`];
}

function movieNfoTargetName(item) {
  return movieNfoTargetNames(item)[0] || '';
}

function javThumbTargetName(item) {
  if (item.rootFile) return `${item.stem}-thumb`;
  return 'thumb';
}

function imageTargets(item) {  const root = item.type === 'movie' && !item.dirRel;
  const prefix = root ? `${item.stem}-` : '';
  return {
    poster: { base: `${prefix}poster`, source: 'poster' },
    logo: { base: `${prefix}logo`, source: 'logo', preferPng: true },
    background: { base: root ? `${item.stem}-fanart` : 'fanart', source: 'backdrop' },
    detailBackground: { base: root ? `${item.stem}-backdrop` : 'backdrop', source: 'backdrop', alternate: true },
  };
}

function nfoHasActors(content) {
  const text = String(content || '');
  if (/<actors(?:\s[^>]*)?>/i.test(text)) return false;
  return /<actor(?:\s[^>]*)?>[\s\S]*?<name>[\s\S]*?<\/actor>/i.test(text);
}

function actorXml(actor, index) {
  const thumb = actor?.profile_path
    ? `<thumb>https://image.tmdb.org/t/p/h632${xmlEscape(actor.profile_path)}</thumb>`
    : '';
  const profile = actor?.id
    ? `<profile>https://www.themoviedb.org/person/${xmlEscape(actor.id)}</profile>`
    : '';
  const tmdb = actor?.id ? `<tmdbid>${xmlEscape(actor.id)}</tmdbid>` : '';
  return `<actor><name>${xmlEscape(actor?.name || '')}</name><role>${xmlEscape(actor?.character || '')}</role>${thumb}${profile}${tmdb}</actor>`;
}

function actorsXml(detail, enabled) {
  if (!enabled) return '';
  const cast = Array.isArray(detail?.credits?.cast) ? detail.credits.cast.slice(0, 30) : [];
  return cast.map(actorXml).join('');
}

function listXml(tag, values, child) {
  if (!Array.isArray(values) || values.length === 0) return '';
  return `<${tag}>${values.map((value) => `<${child}>${xmlEscape(value)}</${child}>`).join('')}</${tag}>`;
}

function movieNfo(detail, settings) {
  const title = detail.title || detail.original_title || '';
  const genres = Array.isArray(detail.genres) ? detail.genres.map((item) => item.name).filter(Boolean) : [];
  const studios = Array.isArray(detail.production_companies) ? detail.production_companies.map((item) => item.name).filter(Boolean) : [];
  const directors = Array.isArray(detail.credits?.crew)
    ? [...new Set(detail.credits.crew.filter((item) => item.job === 'Director').map((item) => item.name).filter(Boolean))]
    : [];
  const lines = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<movie>',
    `<title>${xmlEscape(title)}</title>`,
    `<originaltitle>${xmlEscape(detail.original_title || '')}</originaltitle>`,
    `<sorttitle>${xmlEscape(title)}</sorttitle>`,
    detail.release_date ? `<releasedate>${xmlEscape(detail.release_date)}</releasedate>` : '',
    detail.release_date ? `<premiered>${xmlEscape(detail.release_date)}</premiered>` : '',
    detail.release_date ? `<year>${xmlEscape(String(detail.release_date).slice(0, 4))}</year>` : '',
    detail.overview ? `<plot>${xmlEscape(detail.overview)}</plot>` : '',
    detail.tagline ? `<tagline>${xmlEscape(detail.tagline)}</tagline>` : '',
    detail.runtime ? `<runtime>${xmlEscape(String(detail.runtime))}</runtime>` : '',
    detail.vote_average ? `<rating>${xmlEscape(Number(detail.vote_average).toFixed(1))}</rating>` : '',
    detail.vote_count ? `<votes>${xmlEscape(String(detail.vote_count))}</votes>` : '',
    `<tmdbid>${xmlEscape(String(detail.id))}</tmdbid>`,
    `<uniqueid type="tmdb" default="true">${xmlEscape(String(detail.id))}</uniqueid>`,
    detail.external_ids?.imdb_id ? `<imdbid>${xmlEscape(detail.external_ids.imdb_id)}</imdbid>` : '',
    listXml('genres', genres, 'genre'),
    listXml('studios', studios, 'studio'),
    directors.length ? `<director>${xmlEscape(directors.join(' / '))}</director>` : '',
    actorsXml(detail, settings.images.actors),
    '</movie>',
  ];
  return `${lines.filter(Boolean).join('\n')}\n`;
}

function javNfo(detail, settings) {
  const rawTitle = detail.title || detail.code || '';
  const code = String(detail.code || '');
  const title = code && rawTitle && !rawTitle.toLowerCase().startsWith(code.toLowerCase())
    ? `${code} ${rawTitle}`
    : (rawTitle || code);
  const genres = Array.isArray(detail.genres) ? detail.genres.filter(Boolean) : [];
  const studios = [detail.studio, detail.series].filter(Boolean);
  const actors = Array.isArray(detail.actors)
    ? detail.actors.map((actor) => (typeof actor === 'string' ? { name: actor } : actor)).filter((actor) => actor?.name)
    : [];
  const lines = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<movie>',
    `<title>${xmlEscape(title)}</title>`,
    `<originaltitle>${xmlEscape(rawTitle)}</originaltitle>`,
    `<sorttitle>${xmlEscape(title)}</sorttitle>`,
    detail.date ? `<releasedate>${xmlEscape(detail.date)}</releasedate>` : '',
    detail.date ? `<premiered>${xmlEscape(detail.date)}</premiered>` : '',
    detail.date ? `<year>${xmlEscape(String(detail.date).slice(0, 4))}</year>` : '',
    detail.overview ? `<plot>${xmlEscape(detail.overview)}</plot>` : '',
    detail.runtime ? `<runtime>${xmlEscape(String(detail.runtime))}</runtime>` : '',
    detail.rating ? `<rating>${xmlEscape(Number(detail.rating).toFixed(1))}</rating>` : '',
    `<uniqueid type="jav" default="true">${xmlEscape(String(detail.code || ''))}</uniqueid>`,
    `<javcode>${xmlEscape(String(detail.code || ''))}</javcode>`,
    `<javsource>${xmlEscape(String(detail.source || ''))}</javsource>`,
    listXml('genres', genres, 'genre'),
    listXml('studios', studios, 'studio'),
    detail.director ? `<director>${xmlEscape(detail.director)}</director>` : '',
    settings.images.actors ? actors.map((actor, index) => actorXml(actor, index)).join('') : '',
    '</movie>',
  ];
  return `${lines.filter(Boolean).join('\n')}\n`;
}

function tvShowNfo(detail, settings) {
  const title = detail.name || detail.original_name || '';
  const genres = Array.isArray(detail.genres) ? detail.genres.map((item) => item.name).filter(Boolean) : [];
  const studios = Array.isArray(detail.production_companies) ? detail.production_companies.map((item) => item.name).filter(Boolean) : [];
  const lines = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<tvshow>',
    `<title>${xmlEscape(title)}</title>`,
    `<originaltitle>${xmlEscape(detail.original_name || '')}</originaltitle>`,
    `<sorttitle>${xmlEscape(title)}</sorttitle>`,
    detail.first_air_date ? `<premiered>${xmlEscape(detail.first_air_date)}</premiered>` : '',
    detail.first_air_date ? `<year>${xmlEscape(String(detail.first_air_date).slice(0, 4))}</year>` : '',
    detail.overview ? `<plot>${xmlEscape(detail.overview)}</plot>` : '',
    detail.vote_average ? `<rating>${xmlEscape(Number(detail.vote_average).toFixed(1))}</rating>` : '',
    detail.vote_count ? `<votes>${xmlEscape(String(detail.vote_count))}</votes>` : '',
    `<tmdbid>${xmlEscape(String(detail.id))}</tmdbid>`,
    `<uniqueid type="tmdb" default="true">${xmlEscape(String(detail.id))}</uniqueid>`,
    detail.external_ids?.imdb_id ? `<imdbid>${xmlEscape(detail.external_ids.imdb_id)}</imdbid>` : '',
    listXml('genres', genres, 'genre'),
    listXml('studios', studios, 'studio'),
    actorsXml(detail, settings.images.actors),
    '</tvshow>',
  ];
  return `${lines.filter(Boolean).join('\n')}\n`;
}

function episodeNfo(episode, show) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<episodedetails>',
    `<title>${xmlEscape(episode.name || `第 ${episode.episode_number || ''} 集`)}</title>`,
    `<season>${xmlEscape(String(episode.season_number || ''))}</season>`,
    `<episode>${xmlEscape(String(episode.episode_number || ''))}</episode>`,
    episode.air_date ? `<aired>${xmlEscape(episode.air_date)}</aired>` : '',
    episode.overview ? `<plot>${xmlEscape(episode.overview)}</plot>` : '',
    episode.vote_average ? `<rating>${xmlEscape(Number(episode.vote_average).toFixed(1))}</rating>` : '',
    `<tmdbid>${xmlEscape(String(show.id))}</tmdbid>`,
    `<showtitle>${xmlEscape(show.name || show.original_name || '')}</showtitle>`,
    `</episodedetails>`,
  ];
  return `${lines.filter(Boolean).join('\n')}\n`;
}

export class PosterWall {
  constructor({ store, config, logger = console, organizer, logs = null }) {
    this.store = store;
    this.config = config;
    this.logger = logger;
    this.organizer = organizer;
    this.logs = logs;
    this.job = this.emptyJob();
    this.posterCache = new Map();
    this.posterScanCache = new Map();
    this.libraryDataCache = new Map();
    this.imdbRatingCache = new Map();
    this.thumbPending = new Map();
    this.thumbDir = config?.dataDir ? path.join(config.dataDir, 'posterwall-thumbs') : '';
    this.seasonCache = new Map();
    this.seasonCacheLoaded = false;
    this.seasonCachePath = config?.dataDir ? path.join(config.dataDir, 'posterwall-seasons.json') : '';
    this.attemptCache = new Map();
    this.attemptCacheLoaded = false;
    this.attemptCachePath = config?.dataDir ? path.join(config.dataDir, 'posterwall-attempts.json') : '';
    this.subtitleDownloading = false;
    this.subtitleSearchCache = new Map();
    this.subtitleDurationCache = new Map();
  }

  attemptCacheKey(libraryId, itemId) {
    return `${String(libraryId || '')}\u0000${String(itemId || '')}`;
  }

  async loadAttemptCache() {
    if (this.attemptCacheLoaded) return;
    this.attemptCacheLoaded = true;
    if (!this.attemptCachePath) return;
    try {
      const data = JSON.parse(await fs.readFile(this.attemptCachePath, 'utf8'));
      for (const [key, value] of Object.entries(data || {})) {
        const attempts = Math.trunc(Number(value?.attempts));
        if (Number.isFinite(attempts) && attempts >= 0) {
          this.attemptCache.set(key, {
            libraryId: String(value?.libraryId || ''),
            itemId: String(value?.itemId || ''),
            attempts,
            updatedAt: value?.updatedAt || '',
          });
        }
      }
    } catch {
      // 首次运行或缓存损坏时忽略
    }
  }

  async saveAttemptCache() {
    if (!this.attemptCachePath) return;
    try {
      await fs.mkdir(path.dirname(this.attemptCachePath), { recursive: true });
      await fs.writeFile(
        this.attemptCachePath,
        JSON.stringify(Object.fromEntries(this.attemptCache.entries())),
        'utf8',
      );
    } catch (error) {
      this.logger.warn?.(`保存番号刮削尝试缓存失败: ${error.message}`);
    }
  }

  async loadSeasonCache() {
    if (this.seasonCacheLoaded) return;
    this.seasonCacheLoaded = true;
    if (!this.seasonCachePath) return;
    try {
      const data = JSON.parse(await fs.readFile(this.seasonCachePath, 'utf8'));
      for (const [key, value] of Object.entries(data || {})) {
        if (value && Array.isArray(value.seasons)) this.seasonCache.set(key, value);
      }
    } catch {
      // 首次运行或缓存损坏时忽略
    }
  }

  async saveSeasonCache() {
    if (!this.seasonCachePath) return;
    try {
      await fs.mkdir(path.dirname(this.seasonCachePath), { recursive: true });
      const data = Object.fromEntries(this.seasonCache.entries());
      await fs.writeFile(this.seasonCachePath, JSON.stringify(data), 'utf8');
    } catch (error) {
      this.logger.warn?.(`保存季集缓存失败: ${error.message}`);
    }
  }

  seasonsFromDetail(detail) {
    return (Array.isArray(detail?.seasons) ? detail.seasons : []).map((season) => ({
      season: Number(season.season_number) || 0,
      episodeCount: Number(season.episode_count) || 0,
      name: season.name || '',
    })).filter((season) => season.season > 0 && season.episodeCount > 0);
  }

  seasonCacheKey(libraryId, itemId) {
    return `${String(libraryId || '')}\u0000${String(itemId || '')}`;
  }

  rememberSeasons(item, detail) {
    if (item?.type !== 'tv' || !detail) return;
    this.seasonCache.set(this.seasonCacheKey(item.libraryId, item.id), {
      libraryId: String(item.libraryId || ''),
      itemId: String(item.id || ''),
      tmdbId: String(detail.id || item.parsed?.tmdbId || ''),
      seasons: this.seasonsFromDetail(detail),
      updatedAt: new Date().toISOString(),
    });
  }

  emptyJob() {
    return {
      running: false,
      stopRequested: false,
      stopped: false,
      total: 0,
      processed: 0,
      success: 0,
      failed: 0,
      skipped: 0,
      attemptSkipped: 0,
      imageFailures: 0,
      current: '',
      errors: [],
      logs: [],
      startedAt: null,
      finishedAt: null,
    };
  }

  settings() {
    return normalizePosterSettings(this.store.state.posterWall);
  }

  saveSettings(raw) {
    const settings = normalizePosterSettings(raw);
    this.store.mutate((state) => {
      state.posterWall = settings;
    });
    this.posterCache.clear();
    this.posterScanCache.clear();
    this.libraryDataCache.clear();
    return settings;
  }

  libraries() {
    return this.store.libraries
      .filter((library) => library && library.localDir)
      .map((library) => ({
        id: library.id,
        name: library.name,
        localDir: library.localDir,
        path: path.join(this.config.strmDir, library.localDir),
      }))
      .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
  }

  libraryRoot(library) {
    return ensureWithin(this.config.strmDir, path.join(this.config.strmDir, library.localDir));
  }

  async listStrmFiles(root) {
    const files = [];
    const walk = async (dir, relative = '') => {
      let entries;
      try {
        entries = await fs.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.name.startsWith('.') || entry.name === '@eaDir' || entry.name === '#recycle') continue;
        const nextRelative = relative ? `${relative}/${entry.name}` : entry.name;
        const absolute = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(absolute, nextRelative);
        } else if (entry.isFile() && /\.strm$/i.test(entry.name)) {
          const stat = await fs.stat(absolute).catch(() => null);
          files.push({
            absolute,
            relative: nextRelative,
            mtimeMs: Number(stat?.mtimeMs) || 0,
          });
        }
      }
    };
    await walk(root);
    return files;
  }

  imageUrl(relativePath, mtimeMs) {
    const version = mtimeMs ? Math.round(mtimeMs) : '';
    return `/api/posterwall/image?path=${encodeURIComponent(relativePath)}${version ? `&v=${version}` : ''}`;
  }

  thumbUrl(libraryId, itemId, mtimeMs) {
    const version = mtimeMs ? Math.round(mtimeMs) : '';
    const params = new URLSearchParams({
      libraryId: String(libraryId || ''),
      id: String(itemId || ''),
    });
    if (version) params.set('v', version);
    return `/api/posterwall/thumb?${params}`;
  }

  async libraryData(libraryId = '', { force = false } = {}) {
    const libraries = this.libraries();
    const library = libraries.find((item) => item.id === libraryId) || libraries[0] || null;
    if (!library) return this.scan(libraryId);
    const signature = [
      library.id,
      library.localDir,
      library.lastSyncAt || '',
      Number(library.fileCount) || 0,
      Number(library.totalBytes) || 0,
    ].join('|');
    const cached = this.libraryDataCache.get(library.id);
    if (!force && cached) {
      this.libraryDataCache.delete(library.id);
      this.libraryDataCache.set(library.id, cached);
      const stale = cached.signature !== signature || cached.expiresAt <= Date.now();
      if (stale && !cached.refreshing && !this.job.running) {
        cached.refreshing = true;
        this.refreshLibraryDataCache(library, signature, cached).catch(() => {});
      }
      return {
        libraries,
        libraryId: library.id,
        settings: this.settings(),
        items: cached.items,
        counts: cached.counts,
        job: this.status(),
      };
    }
    const data = await this.scan(libraryId);
    if (data.libraryId) {
      await this.cleanupLibraryCaches(data.libraryId, data.items).catch(() => {});
    }
    this.rememberLibraryData(library.id, signature, data.items, data.counts);
    return data;
  }

  rememberLibraryData(libraryId, signature, items, counts) {
    this.libraryDataCache.delete(libraryId);
    this.libraryDataCache.set(libraryId, {
      signature,
      items,
      counts,
      expiresAt: Date.now() + LIBRARY_DATA_CACHE_TTL_MS,
    });
    while (this.libraryDataCache.size > LIBRARY_DATA_CACHE_MAX) {
      this.libraryDataCache.delete(this.libraryDataCache.keys().next().value);
    }
  }

  async refreshLibraryDataCache(library, signature, entry) {
    try {
      const data = await this.scan(library.id);
      if (data.libraryId) {
        await this.cleanupLibraryCaches(data.libraryId, data.items).catch(() => {});
      }
      if (this.libraryDataCache.get(library.id) === entry) {
        this.rememberLibraryData(library.id, signature, data.items, data.counts);
      }
    } catch (error) {
      if (this.libraryDataCache.get(library.id) === entry) entry.refreshing = false;
      this.logger.warn?.(`海报墙后台刷新失败: ${error.message}`);
    }
  }

  async page(libraryId = '', options = {}) {
    const {
      offset = 0,
      limit = 60,
      status = 'all',
      type = 'all',
      search = '',
      refresh = false,
    } = options;
    const data = await this.libraryData(libraryId, { force: refresh === true });
    const safeOffset = Math.max(0, Math.trunc(Number(offset) || 0));
    const safeLimit = Math.min(Math.max(Math.trunc(Number(limit) || 60), 1), 200);
    const statusValue = ['complete', 'partial', 'missing'].includes(status) ? status : 'all';
    const typeValue = ['movie', 'tv'].includes(type) ? type : 'all';
    const query = String(search || '').trim().toLowerCase();
    const filtered = data.items.filter((item) => {
      if (statusValue !== 'all' && item.status !== statusValue) return false;
      if (typeValue !== 'all' && item.type !== typeValue) return false;
      if (!query) return true;
      const haystack = [
        item.name,
        item.parsed?.title,
        item.javTitle,
        item.javCode,
      ].filter(Boolean).join('\n').toLowerCase();
      return haystack.includes(query);
    });
    const items = filtered.slice(safeOffset, safeOffset + safeLimit);
    await this.enrichImdbRatings(items);
    return {
      ...data,
      items,
      page: {
        offset: safeOffset,
        limit: safeLimit,
        total: filtered.length,
        hasMore: safeOffset + items.length < filtered.length,
      },
    };
  }

  findName(names, bases) {
    const lower = new Map(names.map((name) => [name.toLowerCase(), name]));
    for (const base of bases) {
      for (const ext of ['jpg', 'jpeg', 'png', 'webp', 'svg']) {
        const found = lower.get(`${base}.${ext}`.toLowerCase());
        if (found) return found;
      }
    }
    return '';
  }

  async scan(libraryId = '') {
    await this.loadSeasonCache();
    await this.loadAttemptCache();
    const libraries = this.libraries();
    const library = libraries.find((item) => item.id === libraryId) || libraries[0] || null;
    const settings = this.settings();
    const javLibraries = new Set(settings.jav?.libraries || []);
    if (!library) {
      return { libraries, libraryId: '', settings, items: [], counts: this.countItems([]), job: this.status() };
    }
    const root = this.libraryRoot(library);
    const files = await this.listStrmFiles(root);
    const movies = new Map();
    const shows = new Map();

    for (const file of files) {
      const parts = file.relative.split('/');
      const fileBase = parts.at(-1).replace(/\.strm$/i, '');
      const parentRel = parts.slice(0, -1).join('/');
      let seasonIndex = -1;
      for (let index = 0; index < parts.length - 1; index += 1) {
        if (parseSeasonText(parts[index]) !== null || /^specials$/i.test(parts[index])) {
          seasonIndex = index;
          break;
        }
      }
      const episodeInfo = parseEpisodeInfo(
        fileBase,
        parts.slice(0, -1),
        { loose: seasonIndex >= 0 },
      );
      const isTv = seasonIndex >= 0 || (episodeInfo && STRONG_TV_RE.test(fileBase));
      if (isTv) {
        const seriesRel = seasonIndex >= 0 ? parts.slice(0, seasonIndex).join('/') : parentRel;
        const seriesName = seriesRel ? seriesRel.split('/').at(-1) : library.name;
        const seasonName = seasonIndex >= 0 ? parts[seasonIndex] : '';
        const info = parseEpisodeInfo(
          fileBase,
          [seriesName, seasonName].filter(Boolean),
          { loose: true },
        ) || episodeInfo;
        const key = `tv:${seriesRel}`;
        if (!shows.has(key)) {
          shows.set(key, {
            id: key,
            libraryId: library.id,
            type: 'tv',
            name: seriesName,
            dirRel: seriesRel,
            rootFile: false,
            stem: '',
            episodes: [],
            parsed: parseMediaName(seriesName, { isFolder: true }),
          });
        }
        shows.get(key).episodes.push({
          file,
          fileRel: `${library.localDir}/${file.relative}`,
          relative: file.relative,
          season: Number.isFinite(Number(info?.season)) ? Number(info.season) : 1,
          episode: info?.episode || 0,
          mediaStem: stemOf(stemOf(fileBase)),
        });
        continue;
      }

      const key = parentRel ? `movie:${parentRel}` : `movie-file:${file.relative}`;
      if (!movies.has(key)) {
        movies.set(key, {
          id: key,
          libraryId: library.id,
          type: 'movie',
          name: parentRel ? parentRel.split('/').at(-1) : stemOf(fileBase),
          dirRel: parentRel,
          rootFile: !parentRel,
          stem: stemOf(fileBase),
          files: [],
          parsed: parseMediaName(parentRel ? parentRel.split('/').at(-1) : stemOf(fileBase), { isFolder: true }),
        });
      }
      movies.get(key).files.push({
        file,
        fileRel: `${library.localDir}/${file.relative}`,
        relative: file.relative,
        strmStem: fileBase,
        mediaStem: stemOf(stemOf(fileBase)),
      });
    }

    const items = [];
    for (const item of movies.values()) {
      const dirAbs = item.dirRel ? path.join(root, item.dirRel) : root;
      const dirNames = await this.readNames(dirAbs);
      const nameBases = item.rootFile
        ? [`${item.stem}-poster`, `${item.stem}`]
        : ['poster', 'folder', 'cover', `${item.name}-poster`];
      const posterName = this.findName(dirNames, nameBases);
      const targetNfoNames = movieNfoTargetNames(item);
      const multipleVersions = !item.rootFile && Array.isArray(item.files) && item.files.length > 1;
      const allNfoNames = dirNames.filter((name) => /\.nfo$/i.test(name));
      const lowerNfoNames = new Set(allNfoNames.map((name) => name.toLowerCase()));
      let newNfoName = '';
      let hasNfo = false;
      let duplicateNfo = false;
      if (multipleVersions) {
        const targetLower = new Set(targetNfoNames.map((name) => name.toLowerCase()));
        const found = targetNfoNames.filter((name) => lowerNfoNames.has(name.toLowerCase()));
        newNfoName = found[0] || '';
        hasNfo = targetNfoNames.length > 0 && found.length === targetNfoNames.length;
        duplicateNfo = allNfoNames.some((name) => !targetLower.has(name.toLowerCase()));
      } else {
        newNfoName = this.findNameAny(dirNames, [movieNfoTargetName(item), 'movie.nfo']);
        hasNfo = Boolean(newNfoName);
        duplicateNfo = !item.rootFile && allNfoNames.length > 1;
      }
      const legacyNfoName = item.rootFile ? '' : (allNfoNames[0] || '');
      const nfoName = newNfoName || legacyNfoName;
      const jav = javLibraries.has(item.libraryId);
      const javSettings = settings.jav || {};
      const posterRequired = jav ? javSettings.poster !== false : true;
      const nfoRequired = jav ? javSettings.nfo !== false : settings.nfo;
      const actorsRequired = nfoRequired && settings.images.actors && !jav;
      const nfoText = nfoName
        ? await fs.readFile(path.join(dirAbs, nfoName), 'utf8').catch(() => '')
        : '';
      const localInfo = nfoText ? parseLocalNfo(nfoText) : null;
      const hasActors = nfoHasActors(nfoText);
      const hasJavNfo = jav && /<uniqueid[^>]*type=["']jav["'][^>]*>/i.test(nfoText);
      const javInfo = jav ? localInfo : null;
      const javCode = jav ? (javInfo?.javCode || this.javCodeForItem(item)?.code || '') : '';
      const javTitle = jav ? (javInfo?.title || '') : '';
      const thumbName = jav ? this.findName(dirNames, [javThumbTargetName(item)]) : '';
      const hasJavThumb = Boolean(thumbName);
      const posterRel = posterName ? `${toPosix(path.relative(this.config.strmDir, dirAbs))}/${posterName}` : '';
      const posterStat = posterRel ? await fs.stat(path.join(dirAbs, posterName)).catch(() => null) : null;
      const complete = Boolean(
        (!posterRequired || posterName)
        && (!nfoRequired || hasNfo)
        && (!actorsRequired || hasActors)
        && !duplicateNfo
        && (!jav || !nfoRequired || hasJavNfo)
        && (!jav || javSettings.thumb === false || hasJavThumb)
      );
      items.push({
        ...item,
        dirAbs,
        hasPoster: Boolean(posterName),
        hasNfo,
        hasActors,
        hasJavNfo,
        hasJavThumb,
        jav,
        javCode,
        javTitle,
        javSource: localInfo?.javSource || '',
        rating: localInfo?.rating || null,
        imdbRating: localInfo?.imdbRating || null,
        imdbId: localInfo?.imdbId || '',
        genres: localInfo?.genres || [],
        sortAddedAt: (item.files || []).reduce((max, entry) => (
          Math.max(max, Number(entry.file?.mtimeMs) || 0)
        ), 0),
        duplicateNfo,
        posterFile: posterRel,
        posterUrl: posterRel ? this.imageUrl(posterRel, posterStat?.mtimeMs) : '',
        posterThumbUrl: posterRel ? this.thumbUrl(item.libraryId, item.id, posterStat?.mtimeMs) : '',
        nfoFile: nfoName || '',
        status: complete ? 'complete' : posterName || hasNfo ? 'partial' : 'missing',
        complete,
      });
    }

    for (const item of shows.values()) {
      const dirAbs = item.dirRel ? path.join(root, item.dirRel) : root;
      const dirNames = await this.readNames(dirAbs);
      const posterName = this.findName(dirNames, ['poster', 'folder', 'cover', `${item.name}-poster`, 'tvshow-poster']);
      const nfoName = this.findNameAny(dirNames, ['tvshow.nfo']);
      const actorsRequired = settings.nfo && settings.images.actors;
      const nfoText = nfoName
        ? await fs.readFile(path.join(dirAbs, nfoName), 'utf8').catch(() => '')
        : '';
      const localInfo = nfoText ? parseLocalNfo(nfoText) : null;
      const hasActors = nfoHasActors(nfoText);
      const posterRel = posterName ? `${toPosix(path.relative(this.config.strmDir, dirAbs))}/${posterName}` : '';
      const posterStat = posterRel ? await fs.stat(path.join(dirAbs, posterName)).catch(() => null) : null;
      item.episodes.sort((left, right) => (left.season - right.season) || (left.episode - right.episode));
      const cachedSeasons = this.seasonCache.get(this.seasonCacheKey(item.libraryId, item.id))
        || this.seasonCache.get(item.id);
      const episodeStatus = cachedSeasons ? this.episodeReport(item, cachedSeasons.seasons) : null;
      const metadataMissing = Boolean(settings.tmdbApiKey && !cachedSeasons);
      const complete = Boolean(posterName && nfoName && (!actorsRequired || hasActors) && !metadataMissing);
      items.push({
        ...item,
        sortAddedAt: (item.episodes || []).reduce((max, episode) => (
          Math.max(max, Number(episode.file?.mtimeMs) || 0)
        ), 0),
        dirAbs,
        hasPoster: Boolean(posterName),
        hasNfo: Boolean(nfoName),
        hasActors,
        rating: localInfo?.rating || null,
        imdbRating: localInfo?.imdbRating || null,
        imdbId: localInfo?.imdbId || '',
        genres: localInfo?.genres || [],
        metadataMissing,
        episodeStatus,
        posterFile: posterRel,
        posterUrl: posterRel ? this.imageUrl(posterRel, posterStat?.mtimeMs) : '',
        posterThumbUrl: posterRel ? this.thumbUrl(item.libraryId, item.id, posterStat?.mtimeMs) : '',
        nfoFile: nfoName || '',
        status: complete ? 'complete' : posterName || nfoName ? 'partial' : 'missing',
        complete,
      });
    }

    items.sort((left, right) => {
      const addedDiff = (Number(right.sortAddedAt) || 0) - (Number(left.sortAddedAt) || 0);
      if (addedDiff) return addedDiff;
      return left.name.localeCompare(right.name, 'zh-CN');
    });
    for (let index = 0; index < items.length; index += 6) {
      await Promise.all(items.slice(index, index + 6).map(async (item) => {
        item.subtitleFiles = await this.subtitleFilesForItem(item, root);
        item.hasSubtitle = item.subtitleFiles.length > 0;
      }));
    }
    const skipAfter = Number(settings.missingSkipAfter) || 0;
    let attemptsChanged = false;
    const itemIds = new Set(items.map((item) => String(item.id || '')));
    for (const item of items) {
      const key = this.attemptCacheKey(item.libraryId, item.id);
      const entry = this.attemptCache.get(key);
      if (item.complete) {
        if (entry) {
          this.attemptCache.delete(key);
          attemptsChanged = true;
        }
        item.scrapeAttempts = 0;
        item.scrapeSkipped = false;
        continue;
      }
      if (skipAfter <= 0) {
        if (entry) {
          this.attemptCache.delete(key);
          attemptsChanged = true;
        }
        item.scrapeAttempts = 0;
        item.scrapeSkipped = false;
        continue;
      }
      const attempts = Number(entry?.attempts) || 0;
      item.scrapeAttempts = attempts;
      item.scrapeSkipped = Boolean(attempts >= skipAfter) && !(item.jav && item.status === 'partial');
    }
    for (const [key, value] of [...this.attemptCache.entries()]) {
      if (String(value?.libraryId || '') !== String(library.id)) continue;
      if (!itemIds.has(String(value?.itemId || ''))) {
        this.attemptCache.delete(key);
        attemptsChanged = true;
      }
    }
    if (attemptsChanged) await this.saveAttemptCache();
    return {
      libraries,
      libraryId: library.id,
      settings,
      items,
      counts: this.countItems(items),
      job: this.status(),
    };
  }

  async readNames(dir) {
    return (await fs.readdir(dir).catch(() => [])).map((name) => String(name));
  }

  findNameAny(names, candidates) {
    const lower = new Map(names.map((name) => [name.toLowerCase(), name]));
    for (const candidate of candidates) {
      const found = lower.get(String(candidate).toLowerCase());
      if (found) return found;
    }
    return '';
  }

  countItems(items) {
    return {
      total: items.length,
      complete: items.filter((item) => item.status === 'complete').length,
      partial: items.filter((item) => item.status === 'partial').length,
      missing: items.filter((item) => item.status === 'missing').length,
      movies: items.filter((item) => item.type === 'movie').length,
      tv: items.filter((item) => item.type === 'tv').length,
    };
  }

  publicItems(items) {
    return items.map((item) => {
      const { dirAbs, files, episodes, subtitleFiles, ...rest } = item;
      return {
        ...rest,
        hasSubtitle: item.hasSubtitle === true,
        subtitleCount: subtitleFiles?.length || 0,
        fileCount: item.type === 'tv' ? (episodes?.length || 0) : (files?.length || 1),
        episodes: (episodes || []).map((episode) => ({
          relative: episode.relative,
          season: episode.season,
          episode: episode.episode,
          mediaStem: episode.mediaStem,
        })),
      };
    });
  }

  status() {
    return {
      ...this.job,
      errors: this.job.errors.slice(),
      logs: (this.job.logs || []).slice(-200),
    };
  }

  stop() {
    if (!this.job.running) {
      return { ...this.status(), stopped: false };
    }
    if (!this.job.stopRequested) {
      this.job.stopRequested = true;
      this.logJob('warn', '收到停止请求', '当前动作结束后停止刮削');
    }
    return this.status();
  }

  logJob(level, message, detail = '') {
    if (!Array.isArray(this.job.logs)) this.job.logs = [];
    this.job.logs.push({
      time: new Date().toISOString(),
      level,
      message,
      detail,
    });
    if (this.job.logs.length > 300) this.job.logs.splice(0, this.job.logs.length - 300);
  }

  throwIfStopped() {
    if (!this.job.stopRequested) return;
    const error = new Error('刮削已停止');
    error.code = 'scrape_cancelled';
    throw error;
  }

  async startScrape(libraryId = '', {
    itemId = '',
    tmdbId = '',
    javSource = '',
    javCode = '',
    force = false,
    writeMode = '',
  } = {}) {
    const selectedJavCode = String(javCode || '').trim();
    if (selectedJavCode && (selectedJavCode.length > 60 || /[\r\n]/.test(selectedJavCode))) {
      const error = new Error('JAV 番号格式不正确');
      error.status = 400;
      error.code = 'jav_code_invalid';
      throw error;
    }
    if (selectedJavCode && !itemId) {
      const error = new Error('自定义 JAV 番号只能用于单个条目匹配');
      error.status = 400;
      error.code = 'jav_code_requires_item';
      throw error;
    }
    const selectedJavSource = String(javSource || '').trim().toLowerCase();
    if (selectedJavSource && !JAV_SOURCES.some((source) => source.id === selectedJavSource)) {
      const error = new Error('JAV 刮削源不正确');
      error.status = 400;
      error.code = 'jav_source_invalid';
      throw error;
    }
    this.posterCache.clear();
    this.posterScanCache.clear();
    this.libraryDataCache.clear();
    if (this.job.running) {
      const error = new Error('海报刮削正在运行，请等待完成');
      error.status = 409;
      error.code = 'posterwall_busy';
      throw error;
    }
    const data = await this.scan(libraryId);
    if (data.libraryId) {
      await this.cleanupLibraryCaches(data.libraryId, data.items).catch(() => {});
    }
    const settings = ['fill', 'overwrite'].includes(writeMode)
      ? { ...data.settings, writeMode }
      : data.settings;
    let targets;
    let skippedByAttempts = 0;
    if (itemId) {
      const item = data.items.find((entry) => entry.id === String(itemId));
      if (!item) {
        const error = new Error('海报墙条目不存在，请刷新后重试');
        error.status = 404;
        error.code = 'posterwall_item_missing';
        throw error;
      }
      targets = [item];
    } else {
      const candidates = settings.writeMode === 'overwrite'
        ? data.items
        : data.items.filter((item) => !item.complete);
      targets = candidates.filter((item) => {
        if (item.scrapeSkipped) {
          skippedByAttempts += 1;
          return false;
        }
        return true;
      });
    }
    if (!this.store.settings.tmdbApiKey && targets.some((item) => !item.jav)) {
      const error = new Error('请先在设置中填写 TMDB API Key（未选中的 TMDB 条目需要）');
      error.status = 400;
      error.code = 'tmdb_key_missing';
      throw error;
    }
    if (targets.length === 0) {
      const error = new Error(
        skippedByAttempts > 0
          ? `有 ${skippedByAttempts} 个缺失项已达到跳过次数，请点“匹配”或“重刮”后再试`
          : '没有需要刮削的条目',
      );
      error.status = 400;
      error.code = 'posterwall_empty';
      throw error;
    }
    let attemptsChanged = false;
    if (itemId) {
      const key = this.attemptCacheKey(data.libraryId, itemId);
      if (this.attemptCache.delete(key)) attemptsChanged = true;
    }
    if (attemptsChanged) await this.saveAttemptCache();
    this.job = {
      ...this.emptyJob(),
      running: true,
      total: targets.length,
      attemptSkipped: skippedByAttempts,
      startedAt: new Date().toISOString(),
    };
    this.runJob(targets, settings, {
      tmdbId: String(tmdbId || ''),
      javSource: selectedJavSource,
      javCode: selectedJavCode,
      force: force === true,
    }).catch((error) => {
      this.logger.warn?.(`海报刮削任务异常: ${error.message}`);
    });
    return this.status();
  }

  subtitleTargets(item, root) {
    const title = item.jav
      ? (item.javCode || item.parsed?.title || item.name || '')
      : (item.parsed?.title || item.name || '');
    const year = item.parsed?.year || '';
    if (item.type === 'tv') {
      return (item.episodes || []).map((entry) => {
        const relative = String(entry.file?.relative || entry.relative || '');
        if (!relative) return null;
        const fileBase = path.basename(relative).replace(/\.strm$/i, '');
        const dirAbs = path.dirname(path.join(root, relative));
        const marker = entry.episode
          ? `S${String(entry.season || 0).padStart(2, '0')}E${String(entry.episode).padStart(2, '0')}`
          : '';
        return {
          base: fileBase,
          label: marker ? `${marker} · ${fileBase}` : fileBase,
          dirAbs,
          strmPath: path.join(root, relative),
          query: [title, marker].filter(Boolean).join(' ').trim(),
          season: Number(entry.season) || 0,
          episode: Number(entry.episode) || 0,
          year,
          relative,
        };
      }).filter(Boolean);
    }
    return (item.files || []).map((entry) => {
      const relative = String(entry.relative || entry.file?.relative || '');
      if (!relative) return null;
      const fileBase = entry.strmStem || path.basename(relative).replace(/\.strm$/i, '');
      const dirAbs = path.dirname(path.join(root, relative));
      return {
        base: fileBase,
        label: fileBase,
        dirAbs,
        strmPath: path.join(root, relative),
        query: [title, year].filter(Boolean).join(' ').trim(),
        season: 0,
        episode: 0,
        year,
        relative,
      };
    }).filter(Boolean);
  }

  async subtitleFilesForItem(item, root) {
    const targets = this.subtitleTargets(item, root);
    const dirCache = new Map();
    const files = [];
    for (const target of targets) {
      let names = dirCache.get(target.dirAbs);
      if (!names) {
        names = await fs.readdir(target.dirAbs).catch(() => []);
        dirCache.set(target.dirAbs, names);
      }
      const prefix = `${target.base}.`.toLowerCase();
      for (const name of names) {
        if (!SUBTITLE_FILE_RE.test(name) || !name.toLowerCase().startsWith(prefix)) continue;
        const ext = path.extname(name);
        const stem = name.slice(0, -ext.length);
        const suffix = stem.slice(target.base.length + 1);
        const firstSegment = suffix.split('.')[0];
        const language = /^[A-Za-z]{2,3}(?:[-_][A-Za-z]{2,3})?$/.test(firstSegment)
          ? firstSegment
          : '';
        files.push({
          file: name,
          ext: ext.slice(1).toLowerCase(),
          language,
          base: target.base,
          target: target.relative,
          relative: path.relative(root, path.join(target.dirAbs, name)).replace(/\\/g, '/'),
        });
      }
    }
    files.sort((left, right) => left.relative.localeCompare(right.relative, 'zh-CN'));
    return files;
  }

  async subtitleOptions(libraryId = '', { itemId = '' } = {}) {
    if (!itemId) {
      const error = new Error('请选择需要下载字幕的影片');
      error.status = 400;
      error.code = 'posterwall_subtitle_item_missing';
      throw error;
    }
    const data = await this.scan(libraryId);
    const item = data.items.find((entry) => entry.id === String(itemId));
    if (!item) {
      const error = new Error('海报墙条目不存在，请刷新后重试');
      error.status = 404;
      error.code = 'posterwall_item_missing';
      throw error;
    }
    const library = this.libraries().find((entry) => entry.id === data.libraryId);
    if (!library) {
      const error = new Error('媒体库不存在，无法确定 STRM 目录');
      error.status = 404;
      error.code = 'posterwall_library_missing';
      throw error;
    }
    const settings = this.settings();
    const existingByTarget = new Map();
    for (const file of item.subtitleFiles || []) {
      const list = existingByTarget.get(file.target) || [];
      list.push({
        file: file.file,
        language: file.language,
        ext: file.ext,
        relative: file.relative,
      });
      existingByTarget.set(file.target, list);
    }
    const targets = this.subtitleTargets(item, this.libraryRoot(library)).map((target) => ({
      id: target.relative,
      label: target.label || target.base,
      query: target.query,
      season: target.season,
      episode: target.episode,
      relative: target.relative,
      existing: existingByTarget.get(target.relative) || [],
    }));
    return {
      itemId: item.id,
      itemName: item.name,
      itemType: item.type,
      hasSubtitle: item.hasSubtitle === true,
      targets,
      languages: settings.subtitles.languages,
      sources: settings.subtitles.sources,
      timeMatchThresholdSeconds: settings.subtitles.timeMatchThresholdSeconds,
    };
  }

  async subtitleTargetDuration(item, target) {
    const key = `${item.libraryId || ''}\u0000${item.id}\u0000${target.relative}`;
    const cached = this.subtitleDurationCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    let seconds = null;
    const local = await this.readLocalNfo(item).catch(() => null);
    if (Number(local?.runtime) > 0) {
      if (item.type === 'movie') seconds = Number(local.runtime) * 60;
    }
    if (!seconds && this.store.settings.tmdbApiKey) {
      try {
        const match = await this.findMatch(item);
        const detail = match.detail;
        if (item.type === 'movie') {
          if (Number(detail.runtime) > 0) seconds = Number(detail.runtime) * 60;
        } else {
          const season = Number(target.season) || 0;
          const episode = Number(target.episode) || 0;
          if (season > 0 && episode > 0) {
            try {
              const episodeDetail = await tmdbRequestJson(
                this.store.settings,
                `/3/tv/${encodeURIComponent(match.id)}/season/${encodeURIComponent(season)}/episode/${encodeURIComponent(episode)}`,
                {
                  api_key: this.store.settings.tmdbApiKey,
                  language: this.store.settings.tmdbLanguage || 'zh-CN',
                },
                15000,
              );
              if (Number(episodeDetail?.runtime) > 0) seconds = Number(episodeDetail.runtime) * 60;
            } catch {
              // 集数详情获取失败时使用剧集平均时长
            }
          }
          if (!seconds) {
            const runtime = Number(detail.episode_run_time?.[0] || detail.runtime || 0);
            if (runtime > 0) seconds = runtime * 60;
          }
        }
      } catch {
        // 没有 TMDB 信息时仍允许搜索，只是不显示时间吻合
      }
    }
    if (!seconds && item.type === 'tv' && Number(local?.runtime) > 0) {
      seconds = Number(local.runtime) * 60;
    }
    const value = seconds && seconds > 0 ? Math.round(seconds) : null;
    this.subtitleDurationCache.set(key, {
      value,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });
    if (this.subtitleDurationCache.size > 500) {
      this.subtitleDurationCache.delete(this.subtitleDurationCache.keys().next().value);
    }
    return value;
  }

  async searchSubtitles(libraryId = '', {
    itemId = '',
    source = 'xunlei',
    target = '',
    query = '',
  } = {}) {
    if (this.job.running) {
      const error = new Error('海报刮削正在运行，请等待完成后再搜索字幕');
      error.status = 409;
      error.code = 'posterwall_busy';
      throw error;
    }
    const data = await this.scan(libraryId);
    const item = data.items.find((entry) => entry.id === String(itemId));
    if (!item) {
      const error = new Error('海报墙条目不存在，请刷新后重试');
      error.status = 404;
      error.code = 'posterwall_item_missing';
      throw error;
    }
    const library = this.libraries().find((entry) => entry.id === data.libraryId);
    if (!library) {
      const error = new Error('媒体库不存在，无法确定 STRM 目录');
      error.status = 404;
      error.code = 'posterwall_library_missing';
      throw error;
    }
    const targets = this.subtitleTargets(item, this.libraryRoot(library));
    const selectedTarget = target
      ? targets.find((entry) => entry.relative === String(target))
      : targets[0];
    if (!selectedTarget) {
      const error = new Error(target ? '所选 STRM 文件已经不存在，请刷新后重试' : '该条目没有可用的 STRM 文件');
      error.status = 400;
      error.code = 'posterwall_subtitle_no_files';
      throw error;
    }
    const searchQuery = String(query || '').trim() || selectedTarget.query;
    if (!searchQuery) throw new Error('请输入字幕搜索词');
    const settings = this.settings();
    const sourceId = String(source || '').trim().toLowerCase();
    if (sourceId === 'shooter' && selectedTarget.strmPath) {
      try {
        const strmContent = await fs.readFile(selectedTarget.strmPath, 'utf8');
        selectedTarget.streamUrl = strmContent.match(/https?:\/\/\S+/)?.[0] || '';
      } catch {
        selectedTarget.streamUrl = '';
      }
    }
    let candidates;
    try {
      candidates = await searchSubtitleSource(sourceId, {
        query: searchQuery,
        item,
        target: selectedTarget,
        settings: settings.subtitles,
      });
    } catch (error) {
      error.status = error.status || 502;
      error.code = error.code || 'posterwall_subtitle_search_failed';
      throw error;
    }
    const targetDuration = await this.subtitleTargetDuration(item, selectedTarget);
    const ranked = rankSubtitleResults(candidates, {
      languages: settings.subtitles.languages,
      threshold: settings.subtitles.timeMatchThresholdSeconds,
      targetDuration,
    });
    const now = Date.now();
    for (const [key, entry] of [...this.subtitleSearchCache.entries()]) {
      if (now - entry.createdAt > 10 * 60 * 1000) this.subtitleSearchCache.delete(key);
    }
    if (this.subtitleSearchCache.size > 800) {
      this.subtitleSearchCache.delete(this.subtitleSearchCache.keys().next().value);
    }
    const results = ranked.slice(0, 100).map((candidate) => {
      const token = crypto.randomBytes(12).toString('hex');
      this.subtitleSearchCache.set(token, {
        candidate,
        target: selectedTarget,
        itemId: item.id,
        libraryId: data.libraryId,
        language: candidate.language || settings.subtitles.languages[0] || 'und',
        createdAt: now,
      });
      const {
        downloadUrl,
        detailUrl,
        fileId,
        url,
        ...safeCandidate
      } = candidate;
      return {
        ...safeCandidate,
        token,
        language: candidate.language || settings.subtitles.languages[0] || 'und',
      };
    });
    return {
      itemId: item.id,
      itemName: item.name,
      itemType: item.type,
      source: sourceId,
      target: {
        id: selectedTarget.relative,
        label: selectedTarget.label || selectedTarget.base,
        query: searchQuery,
        season: selectedTarget.season,
        episode: selectedTarget.episode,
      },
      languages: settings.subtitles.languages,
      targetDuration,
      threshold: settings.subtitles.timeMatchThresholdSeconds,
      results,
    };
  }

  async downloadSubtitleResult(libraryId = '', { itemId = '', token = '' } = {}) {
    if (this.job.running) {
      const error = new Error('海报刮削正在运行，请等待完成后再下载字幕');
      error.status = 409;
      error.code = 'posterwall_busy';
      throw error;
    }
    if (this.subtitleDownloading) {
      const error = new Error('字幕正在下载，请稍候');
      error.status = 409;
      error.code = 'posterwall_subtitle_busy';
      throw error;
    }
    const entry = this.subtitleSearchCache.get(String(token || ''));
    if (!entry || Date.now() - entry.createdAt > 10 * 60 * 1000) {
      const error = new Error('字幕搜索结果已过期，请重新搜索');
      error.status = 404;
      error.code = 'posterwall_subtitle_result_expired';
      throw error;
    }
    if (itemId && String(itemId) !== String(entry.itemId)) {
      const error = new Error('字幕搜索结果与影片不匹配');
      error.status = 400;
      error.code = 'posterwall_subtitle_result_mismatch';
      throw error;
    }
    this.subtitleDownloading = true;
    try {
      const data = await this.scan(libraryId || entry.libraryId);
      const item = data.items.find((entryItem) => entryItem.id === entry.itemId);
      if (!item) {
        const error = new Error('海报墙条目不存在，请刷新后重试');
        error.status = 404;
        error.code = 'posterwall_item_missing';
        throw error;
      }
      const library = this.libraries().find((entryLibrary) => entryLibrary.id === data.libraryId);
      if (!library) {
        const error = new Error('媒体库不存在，无法确定 STRM 目录');
        error.status = 404;
        error.code = 'posterwall_library_missing';
        throw error;
      }
      const target = this.subtitleTargets(item, this.libraryRoot(library))
        .find((entryTarget) => entryTarget.relative === entry.target.relative);
      if (!target) {
        const error = new Error('所选 STRM 文件已经不存在，请刷新后重试');
        error.status = 404;
        error.code = 'posterwall_subtitle_no_files';
        throw error;
      }
      const settings = this.settings();
      let saved;
      try {
        saved = await saveSubtitleCandidate({
          candidate: entry.candidate,
          target,
          language: entry.language,
          // 从搜索结果里手动选择字幕时，明确按用户选择重新下载，覆盖同语言已有文件。
          overwrite: true,
          settings: settings.subtitles,
          logger: this.logger,
        });
      } catch (error) {
        error.status = error.status || 502;
        error.code = error.code || 'posterwall_subtitle_download_failed';
        throw error;
      }
      this.subtitleSearchCache.delete(String(token));
      if (saved.downloaded) {
        this.posterCache.clear();
        this.posterScanCache.clear();
        this.libraryDataCache.clear();
      }
      this.logs?.info?.('posterwall', `字幕下载：${item.name}`, {
        detail: saved.downloaded
          ? `已下载 ${saved.downloaded.relative}（${saved.downloaded.source}）`
          : `字幕已存在：${saved.skipped?.file || ''}`,
      });
      return {
        itemId: item.id,
        ...saved,
      };
    } finally {
      this.subtitleDownloading = false;
    }
  }

  async downloadSubtitles(libraryId = '', { itemId = '' } = {}) {
    if (!itemId) {
      const error = new Error('请选择需要下载字幕的影片');
      error.status = 400;
      error.code = 'posterwall_subtitle_item_missing';
      throw error;
    }
    if (this.job.running) {
      const error = new Error('海报刮削正在运行，请等待完成后再下载字幕');
      error.status = 409;
      error.code = 'posterwall_busy';
      throw error;
    }
    if (this.subtitleDownloading) {
      const error = new Error('字幕正在下载，请稍候');
      error.status = 409;
      error.code = 'posterwall_subtitle_busy';
      throw error;
    }
    this.subtitleDownloading = true;
    try {
      const data = await this.scan(libraryId);
      const item = data.items.find((entry) => entry.id === String(itemId));
      if (!item) {
        const error = new Error('海报墙条目不存在，请刷新后重试');
        error.status = 404;
        error.code = 'posterwall_item_missing';
        throw error;
      }
      const library = this.libraries().find((entry) => entry.id === data.libraryId);
      if (!library) {
        const error = new Error('媒体库不存在，无法确定 STRM 目录');
        error.status = 404;
        error.code = 'posterwall_library_missing';
        throw error;
      }
      const targets = this.subtitleTargets(item, this.libraryRoot(library));
      if (targets.length === 0) {
        const error = new Error('该条目没有可用的 STRM 文件');
        error.status = 400;
        error.code = 'posterwall_subtitle_no_files';
        throw error;
      }
      const settings = this.settings();
      const result = await downloadSubtitlesForTargets({
        item,
        targets,
        settings: {
          ...settings.subtitles,
          overwrite: settings.writeMode === 'overwrite',
        },
        logger: this.logger,
      });
      if (result.downloaded.length > 0) {
        this.posterCache.clear();
        this.posterScanCache.clear();
        this.libraryDataCache.clear();
      }
      this.logs?.info?.('posterwall', `字幕下载：${item.name}`, {
        detail: `下载 ${result.downloaded.length}，跳过 ${result.skipped.length}，失败 ${result.failed.length}`,
      });
      return result;
    } finally {
      this.subtitleDownloading = false;
    }
  }

  async recordScrapeAttempt(item, settings) {
    if (!item || item.status === 'complete') return;
    const skipAfter = Number(settings?.missingSkipAfter) || 0;
    if (skipAfter <= 0) return;
    const key = this.attemptCacheKey(item.libraryId, item.id);
    const attempts = (Number(this.attemptCache.get(key)?.attempts) || 0) + 1;
    this.attemptCache.set(key, {
      libraryId: String(item.libraryId || ''),
      itemId: String(item.id || ''),
      attempts,
      updatedAt: new Date().toISOString(),
    });
    item.scrapeAttempts = attempts;
    item.scrapeSkipped = Boolean(attempts >= skipAfter) && !(item.jav && item.status === 'partial');
    await this.saveAttemptCache();
  }

  async runJob(targets, settings, options = {}) {
    this.logJob(
      'info',
      '开始刮削任务',
      `共 ${targets.length} 项${this.job.attemptSkipped ? `，跳过已达次数 ${this.job.attemptSkipped} 项` : ''}`,
    );
    for (const item of targets) {
      if (this.job.stopRequested) break;
      this.job.current = item.name;
      this.logJob('info', `开始处理：${item.name}`, '');
      let result = null;
      try {
        result = await this.scrapeItem(item, settings, options);
        this.job.imageFailures += Number(result.imageFailures || 0);
        if (result.changed > 0) this.job.success += 1;
        else this.job.skipped += 1;
        this.logJob('info', `处理完成：${item.name}`, `成功 ${result.changed} 项，图片失败 ${result.imageFailures || 0}`);
      } catch (error) {
        if (this.job.stopRequested || error?.code === 'jav_cancelled') {
          this.logJob('warn', '已停止当前条目', item.name);
          break;
        }
        this.job.failed += 1;
        this.job.errors.push({ name: item.name, message: error.message || '刮削失败' });
        if (this.job.errors.length > 50) this.job.errors.shift();
        this.logJob('error', `处理失败：${item.name}`, error.message || '刮削失败');
        this.logs?.warn?.('posterwall', `海报刮削失败：${item.name}`, {
          detail: error.message || '刮削失败',
        });
      }
      const retryJavImages = Boolean(
        item.jav
        && result?.detail
        && Number(result.imageFailures) > 0,
      );
      if (!retryJavImages) await this.recordScrapeAttempt(item, settings);
      this.job.processed += 1;
      this.posterCache.clear();
      this.posterScanCache.clear();
      this.libraryDataCache.clear();
    }
    const stopped = Boolean(this.job.stopRequested);
    this.job.running = false;
    this.job.stopRequested = false;
    this.job.stopped = stopped;
    this.job.current = '';
    this.job.finishedAt = new Date().toISOString();
    this.posterCache.clear();
    this.posterScanCache.clear();
    this.libraryDataCache.clear();
    this.logJob(stopped ? 'warn' : 'info', stopped ? '刮削任务已停止' : '刮削任务结束', `成功 ${this.job.success}，失败 ${this.job.failed}，跳过 ${this.job.skipped}，图片失败 ${this.job.imageFailures}${this.job.attemptSkipped ? `，已达次数跳过 ${this.job.attemptSkipped}` : ''}`);
    await this.saveSeasonCache();
    if (this.job.success > 0) {
      this.logs?.info?.('posterwall', `海报刮削完成：${this.job.success} 项`, {
        detail: `成功 ${this.job.success}，跳过 ${this.job.skipped}，失败 ${this.job.failed}`,
      });
      const settings = this.store.settings;
      if (settings.autoRefreshEmby && settings.embyUrl && settings.embyApiKey) {
        refreshEmby({ url: settings.embyUrl, apiKey: settings.embyApiKey }).catch(() => {});
      }
    }
  }

  async writeFileSafe(target, content, { overwrite = false } = {}) {
    if (!overwrite) {
      try {
        await fs.access(target);
        return false;
      } catch {
        // 文件不存在，继续写
      }
    }
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content);
    return true;
  }

  async fetchTmdbImageCached(pathname, cache) {
    if (cache.has(pathname)) return cache.get(pathname);
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const image = await this.organizer.fetchTmdbImage(pathname);
        cache.set(pathname, image);
        return image;
      } catch (error) {
        lastError = error;
        if (attempt < 2) await sleep(300 * (attempt + 1));
      }
    }
    throw lastError || new Error('TMDB 图片下载失败');
  }

  async writeImage({ target, imagePath, cache, size = 'w780', overwrite, allowSvg = false }) {
    if (!imagePath || !(allowSvg ? TMDB_LOGO_EXT : TMDB_IMAGE_EXT).test(imagePath)) return false;
    let image;
    try {
      image = await this.fetchTmdbImageCached(tmdbImageUrl(imagePath, size), cache);
    } catch (error) {
      this.logJob('error', `图片下载失败：${path.basename(target)}`, `${imagePath} · ${error.message || '下载失败'}`);
      return false;
    }
    const ext = path.extname(imagePath).toLowerCase() || '.jpg';
    const targetPath = `${target}${ext}`;
    const written = await this.writeFileSafe(targetPath, image.body, { overwrite });
    if (written) {
      this.logJob('info', `下载图片：${path.basename(target)}${ext}`, `${imagePath} · ${size}`);
    }
    return written;
  }

  imageBaseFor(item, type) {
    const targets = imageTargets(item);
    return targets[type] || null;
  }

  existingImage(item, type) {
    const target = this.imageBaseFor(item, type);
    if (!target) return '';
    return this.findName(item.dirNames || [], [target.base]);
  }

  avPrefixes() {
    return normalizeAvPrefixes([
      ...normalizeAvPrefixes(this.store.settings?.avPrefixes || []),
      ...(this.settings().jav?.prefixes || []),
    ]);
  }

  javCodeForItem(item) {
    const candidates = [];
    const prefixes = this.avPrefixes();
    if (item.javCode) candidates.push([item.javCode, false]);
    if (item.stem) candidates.push([item.stem, false]);
    if (item.name) candidates.push([item.name, true]);
    for (const file of item.files || []) {
      candidates.push([file.relative, false]);
      if (file.mediaStem) candidates.push([file.mediaStem, false]);
    }
    for (const [value, isFolder] of candidates) {
      const parsed = parseAvCode(value, { isFolder, prefixes });
      if (parsed) return parsed;
    }
    return null;
  }

  async mediaFiles() {
    const files = [];
    for (const library of this.libraries()) {
      const root = this.libraryRoot(library);
      const entries = await this.listStrmFiles(root);
      for (const entry of entries) {
        files.push({
          path: `${library.localDir}/${entry.relative}`,
          libraryId: library.id,
          libraryName: library.name,
          name: path.basename(entry.relative),
          relative: entry.relative,
        });
      }
    }
    files.sort((left, right) => (
      String(left.libraryName).localeCompare(String(right.libraryName), 'zh-CN')
      || String(left.relative).localeCompare(String(right.relative), 'zh-CN')
    ));
    return {
      files,
      sources: JAV_SOURCES,
      jav: this.settings().jav,
    };
  }

  async writeJavImage({ target, url, settings, referer = '', overwrite = false, aspect = '', forceJpeg = false }) {
    if (!url) return false;
    try {
      const image = await fetchJavImage(url, this.store.settings, referer, settings.jav || {});
      let body = image.body;
      let ext = image.ext || '.jpg';
      if (aspect) {
        try {
          const processed = await transformJavPoster(body, aspect);
          body = processed.body;
          ext = processed.ext || ext;
        } catch (error) {
          this.logJob('warn', 'JAV 海报比例处理失败，使用原图', error.message || '图片处理失败');
        }
      } else if (forceJpeg) {
        try {
          const processed = await convertJavThumb(body);
          body = processed.body;
          ext = processed.ext || '.jpg';
        } catch (error) {
          this.logJob('warn', 'JAV 缩略图转换失败，使用原图', error.message || '图片处理失败');
        }
      }
      const targetPath = `${target}${ext}`;
      const written = await this.writeFileSafe(targetPath, body, { overwrite });
      if (written) this.logJob('info', `下载 JAV 图片：${path.basename(targetPath)}`, url);
      return written;
    } catch (error) {
      this.logJob('error', `JAV 图片下载失败：${path.basename(target)}`, `${url} · ${error.message || '下载失败'}`);
      return false;
    }
  }

  async testJavCookie({ jav = {} } = {}) {
    return checkJavCookie({
      settings: this.store.settings,
      jav: jav || {},
    });
  }

  async testJavSource({ source = '', code = '', jav = {} } = {}) {
    const sourceIds = JAV_SOURCES.map((item) => item.id);
    if (!sourceIds.includes(source)) {
      const error = new Error('JAV 源不正确');
      error.status = 400;
      throw error;
    }
    const parsed = parseAvCode(String(code || ''), { isFolder: false, prefixes: this.avPrefixes() });
    const searchCode = parsed?.base || String(code || '').trim().toUpperCase();
    if (!searchCode) {
      const error = new Error('请填写测试番号，例如 SSIS-001');
      error.status = 400;
      throw error;
    }
    const result = await scrapeJav({
      settings: this.store.settings,
      code: searchCode,
      sources: [source],
      jav: jav || {},
    });
    return {
      source: result.source,
      code: searchCode,
      title: result.title || '',
      date: result.date || '',
      actors: result.actors || [],
      poster: result.poster || '',
      sourceUrl: result.sourceUrl || '',
    };
  }

  async scrapeJavItem(item, settings, { force = false, javSource = '', javCode = '' } = {}) {
    const customCode = String(javCode || '').trim();
    const parsed = customCode
      ? (parseAvCode(customCode.normalize('NFKC').toUpperCase(), {
          isFolder: false,
          prefixes: this.avPrefixes(),
        }) || {
          base: customCode.toUpperCase(),
          code: customCode.toUpperCase(),
          suffix: '',
        })
      : this.javCodeForItem(item);
    if (!parsed) throw new Error('无法从文件名识别 JAV 番号');
    const configuredSources = settings.jav?.sources || [];
    let sources = configuredSources;
    const selectedSource = String(javSource || '').trim().toLowerCase();
    if (selectedSource) {
      if (!JAV_SOURCES.some((source) => source.id === selectedSource)) {
        throw new Error('JAV 刮削源不正确');
      }
      sources = [selectedSource];
    }
    if (sources.length === 0) throw new Error('请先在刮削设置中至少选择一个 JAV 源');
    const javSettings = settings.jav || {};
    const posterEnabled = javSettings.poster !== false;
    this.logJob(
      'info',
      `${customCode ? '手动指定' : '识别'} JAV 番号：${parsed.code}`,
      `搜索源：${sources.join(' / ')}${selectedSource ? '（手动指定）' : ''}`,
    );
    const detail = await scrapeJav({
      settings: this.store.settings,
      code: parsed.base,
      sources,
      jav: javSettings,
      shouldStop: () => this.job.stopRequested,
      onLog: (level, message, detailText) => this.logJob(level, message, detailText),
      preferPoster: posterEnabled,
    });
    detail.code = parsed.code;
    this.logJob('info', `JAV 元数据：${detail.title}`, `来源 ${detail.source} · ${detail.code}`);
    if (this.job.stopRequested) {
      const error = new Error('刮削已停止');
      error.code = 'jav_cancelled';
      throw error;
    }
    const nfoEnabled = javSettings.nfo !== false;
    const stillsEnabled = javSettings.stills !== false;
    const thumbEnabled = javSettings.thumb !== false;
    const overwrite = force || settings.writeMode === 'overwrite' || (nfoEnabled && !item.hasJavNfo);
    let changed = 0;
    let imageFailures = 0;
    const nfoNames = movieNfoTargetNames(item);
    if (nfoEnabled && (overwrite || !item.hasNfo || (settings.images.actors && !item.hasActors))) {
      const content = javNfo(detail, settings);
      const replaceNfo = overwrite || !item.hasJavNfo || (settings.images.actors && !item.hasActors);
      for (const nfoName of nfoNames) {
        const target = path.join(item.dirAbs, nfoName);
        if (await this.writeFileSafe(target, content, { overwrite: replaceNfo })) {
          changed += 1;
          this.logJob('info', `写入 JAV NFO：${nfoName}`, `${detail.source} · ${detail.code}`);
        }
      }
    }
    if (nfoEnabled && !item.rootFile) {
      const targetNfos = new Set(nfoNames.map((name) => name.toLowerCase()));
      const rootNames = await this.readNames(item.dirAbs);
      if (targetNfos.size > 0 && rootNames.some((name) => targetNfos.has(name.toLowerCase()))) {
        for (const name of rootNames) {
          if (!/\.nfo$/i.test(name) || targetNfos.has(name.toLowerCase())) continue;
          await fs.unlink(path.join(item.dirAbs, name)).catch(() => {});
        }
      }
    }
    const targets = imageTargets(item);
    const selections = {
      poster: detail.poster,
      background: detail.backdrops?.[0] || '',
      detailBackground: detail.backdrops?.[1] || detail.backdrops?.[0] || '',
    };
    const dirNames = await this.readNames(item.dirAbs);
    item.dirNames = dirNames;
    for (const type of ['poster', 'background', 'detailBackground']) {
      if (this.job.stopRequested) {
        const error = new Error('刮削已停止');
        error.code = 'jav_cancelled';
        throw error;
      }
      if (type === 'poster' ? !posterEnabled : !stillsEnabled) continue;
      const target = targets[type];
      const url = selections[type];
      if (!target || !url) continue;
      if (!overwrite && this.findName(dirNames, [target.base])) continue;
      if (await this.writeJavImage({
        target: path.join(item.dirAbs, target.base),
        url,
        settings,
        referer: detail.sourceUrl || '',
        overwrite,
        aspect: type === 'poster' ? (javSettings.posterAspect || 'right') : '',
      })) {
        changed += 1;
      } else {
        imageFailures += 1;
      }
    }
    const thumbBase = javThumbTargetName(item);
    const thumbUrl = detail.backdrops?.[0] || detail.poster || '';
    if (this.job.stopRequested) {
      const error = new Error('刮削已停止');
      error.code = 'jav_cancelled';
      throw error;
    }
    if (thumbEnabled && thumbUrl && (overwrite || !this.findName(dirNames, [thumbBase]))) {
      if (await this.writeJavImage({
        target: path.join(item.dirAbs, thumbBase),
        url: thumbUrl,
        settings,
        referer: detail.sourceUrl || '',
        overwrite,
        forceJpeg: true,
      })) {
        changed += 1;
      } else {
        imageFailures += 1;
      }
    }
    return { changed, detail, imageFailures };
  }

  async scrapeItem(item, settings, { tmdbId = '', force = false, javSource = '', javCode = '' } = {}) {
    if (item.jav) return this.scrapeJavItem(item, settings, { force, javSource, javCode });
    if (!this.store.settings.tmdbApiKey) throw new Error('请先在设置中填写 TMDB API Key');
    this.throwIfStopped();
    const match = await this.findMatch(item, { tmdbId });
    const detail = match.detail;
    this.rememberSeasons(item, detail);
    this.logJob('info', `匹配 TMDB：${item.name}`, `TMDB ${match.id} · ${detail.title || detail.name || ''}`);
    const images = detail.images || {};
    let posters = Array.isArray(images.posters) && images.posters.length
      ? images.posters
      : (detail.poster_path ? [{ file_path: detail.poster_path }] : []);
    let backdrops = Array.isArray(images.backdrops) && images.backdrops.length
      ? images.backdrops
      : (detail.backdrop_path ? [{ file_path: detail.backdrop_path }] : []);
    let logos = Array.isArray(images.logos) ? images.logos : [];
    const needsImageFallback = posters.length === 0
      || (settings.images.logo && logos.length === 0)
      || ((settings.images.background || settings.images.detailBackground) && backdrops.length === 0);
    if (needsImageFallback) {
      try {
        const imageData = await tmdbRequestJson(
          settings,
          `/3/${item.type}/${encodeURIComponent(match.id)}/images`,
          {
            api_key: settings.tmdbApiKey,
            language: settings.tmdbLanguage || 'zh-CN',
            include_image_language: imageLanguageParam(settings),
          },
        );
        if (Array.isArray(imageData?.posters) && imageData.posters.length) posters = imageData.posters;
        if (Array.isArray(imageData?.backdrops) && imageData.backdrops.length) backdrops = imageData.backdrops;
        if (Array.isArray(imageData?.logos) && imageData.logos.length) logos = imageData.logos;
      } catch {
        // 图片列表接口不可用时继续使用详情里的图片
      }
    }
    const poster = pickTmdbImage(posters);
    const backdropsSorted = (Array.isArray(backdrops) ? backdrops : [])
      .filter((entry) => entry?.file_path && TMDB_IMAGE_EXT.test(entry.file_path))
      .slice()
      .sort((left, right) => languageRank(right.iso_639_1) - languageRank(left.iso_639_1) || Number(right.vote_average || 0) - Number(left.vote_average || 0));
    const backdrop = backdropsSorted[0] || null;
    const detailBackdrop = backdropsSorted[1] || backdrop;
    const logo = pickTmdbImage(logos, { preferPng: true, allowSvg: true });
    const sources = {
      poster,
      backdrop,
      detailBackdrop,
      logo,
    };
    const dirNames = await this.readNames(item.dirAbs);
    item.dirNames = dirNames;
    const overwrite = force || settings.writeMode === 'overwrite';
    let changed = 0;
    let imageFailures = 0;

    if (settings.nfo && (overwrite || !item.hasNfo || (settings.images.actors && !item.hasActors))) {
      const nfoNames = item.type === 'tv'
        ? [item.nfoFile || 'tvshow.nfo']
        : movieNfoTargetNames(item);
      const content = item.type === 'tv' ? tvShowNfo(detail, settings) : movieNfo(detail, settings);
      const replaceNfo = overwrite || !item.hasNfo || (settings.images.actors && !item.hasActors);
      for (const nfoName of nfoNames) {
        const target = path.join(item.dirAbs, nfoName);
        if (await this.writeFileSafe(target, content, { overwrite: replaceNfo })) {
          changed += 1;
          this.logJob('info', `写入 NFO：${nfoName}`, `TMDB ${match.id}`);
        }
      }
    }

    if (settings.nfo && item.type === 'movie' && !item.rootFile) {
      const targetNfos = new Set(movieNfoTargetNames(item).map((name) => name.toLowerCase()));
      const rootNames = await this.readNames(item.dirAbs);
      if (targetNfos.size > 0 && rootNames.some((name) => targetNfos.has(name.toLowerCase()))) {
        let removedNfos = 0;
        for (const name of rootNames) {
          if (!/\.nfo$/i.test(name) || targetNfos.has(name.toLowerCase())) continue;
          await fs.unlink(path.join(item.dirAbs, name)).catch(() => {});
          removedNfos += 1;
        }
        if (removedNfos > 0) {
          this.logJob('info', `清理旧 NFO：${item.name}`, `删除 ${removedNfos} 个非版本 NFO`);
        }
      }
    }

    const targets = imageTargets(item);
    if (settings.images.actors) {
      const castCount = Array.isArray(detail?.credits?.cast) ? detail.credits.cast.length : 0;
      this.logJob('info', `演员信息：${castCount} 人`, item.name);
    }
    const selections = {
      poster: sources.poster,
      background: sources.backdrop,
      detailBackground: sources.detailBackdrop,
      logo: sources.logo,
    };
    const cache = new Map();
    for (const [type, target] of Object.entries(targets)) {
      this.throwIfStopped();
      if (!settings.images[type]) continue;
      if (!overwrite && this.findName(dirNames, [target.base])) continue;
      const source = selections[type];
      if (!source?.file_path) continue;
      const size = type === 'logo' ? 'w500' : type === 'background' || type === 'detailBackground' ? 'w1280' : 'w780';
      if (await this.writeImage({
        target: path.join(item.dirAbs, target.base),
        imagePath: source.file_path,
        cache,
        size,
        overwrite,
        allowSvg: type === 'logo',
      })) {
        changed += 1;
      } else {
        imageFailures += 1;
      }
    }

    if (item.type === 'tv' && settings.images.episodes) {
      const seasonCache = new Map();
      const seasonPosterDone = new Set();
      for (const episode of item.episodes) {
        this.throwIfStopped();
        const season = Number.isFinite(Number(episode.season)) ? Number(episode.season) : 1;
        let seasonData = seasonCache.get(season);
        if (!seasonData) {
          try {
            seasonData = await tmdbRequestJson(
              this.store.settings,
              `/3/tv/${encodeURIComponent(match.id)}/season/${encodeURIComponent(season)}`,
              {
                api_key: this.store.settings.tmdbApiKey,
                language: this.store.settings.tmdbLanguage || 'zh-CN',
              },
            );
          } catch {
            seasonData = null;
          }
          seasonCache.set(season, seasonData);
        }
        if (!seasonPosterDone.has(season)) {
          seasonPosterDone.add(season);
          const seasonDir = path.dirname(episode.file.absolute);
          if (settings.images.poster && seasonData?.poster_path) {
            const seasonNames = await this.readNames(seasonDir);
            if (overwrite || !this.findName(seasonNames, ['poster'])) {
              if (await this.writeImage({
                target: path.join(seasonDir, 'poster'),
                imagePath: seasonData.poster_path,
                cache,
                size: 'w780',
                overwrite,
              })) changed += 1;
            }
          }
        }
        const info = (seasonData?.episodes || []).find((entry) => Number(entry.episode_number) === Number(episode.episode));
        if (settings.nfo && info) {
          const target = path.join(path.dirname(episode.file.absolute), `${episode.mediaStem}.nfo`);
          if (await this.writeFileSafe(target, episodeNfo(info, detail), { overwrite })) {
            changed += 1;
            this.logJob('info', `写入分集 NFO：${path.basename(target)}`, item.name);
          }
        }
        if (info?.still_path) {
          const stillTarget = path.join(path.dirname(episode.file.absolute), `${episode.mediaStem}-thumb`);
          const existing = this.findName(await this.readNames(path.dirname(episode.file.absolute)), [`${episode.mediaStem}-thumb`]);
          if (overwrite || !existing) {
            if (await this.writeImage({ target: stillTarget, imagePath: info.still_path, cache, size: 'w780', overwrite })) {
              changed += 1;
            }
          }
        }
      }
    }
    return { changed, detail, imageFailures };
  }

  async findMatch(item, { tmdbId = '' } = {}) {
    const settings = this.store.settings;
    const parsed = item.parsed || parseMediaName(item.name, { isFolder: true });
    const searchType = item.type === 'tv' ? 'tv' : 'movie';
    const detailPath = (id) => `/3/${searchType}/${encodeURIComponent(id)}`;
    const fetchDetail = async (id) => tmdbRequestJson(settings, detailPath(id), {
      api_key: settings.tmdbApiKey,
      language: settings.tmdbLanguage || 'zh-CN',
      append_to_response: 'images,credits,external_ids',
      include_image_language: imageLanguageParam(settings),
    });
    let detail = null;
    if (tmdbId) {
      try {
        detail = await fetchDetail(tmdbId);
      } catch {
        throw new Error('TMDB 未找到指定的匹配条目');
      }
    }
    if (!detail && parsed.tmdbId) {
      try {
        detail = await fetchDetail(parsed.tmdbId);
      } catch {
        detail = null;
      }
    }
    if (!detail) {
      const title = parsed.title || item.name;
      if (!title) throw new Error('无法识别片名');
      const params = {
        api_key: settings.tmdbApiKey,
        language: settings.tmdbLanguage || 'zh-CN',
        query: title,
        include_adult: 'false',
      };
      if (parsed.year) {
        params[searchType === 'tv' ? 'first_air_date_year' : 'year'] = String(parsed.year);
      }
      const data = await tmdbRequestJson(settings, `/3/search/${searchType}`, params, 15000);
      const results = Array.isArray(data?.results) ? data.results : [];
      const dateField = searchType === 'tv' ? 'first_air_date' : 'release_date';
      const result = (parsed.year
        ? results.find((entry) => Number(String(entry[dateField] || '').slice(0, 4)) === Number(parsed.year))
        : results[0]) || results[0];
      if (!result?.id) throw new Error('TMDB 未找到匹配');
      detail = await fetchDetail(result.id);
    }
    if (!detail?.id) throw new Error('TMDB 未返回详情');
    detail.images = detail.images || {};
    return { detail, id: String(detail.id) };
  }

  async readLocalNfo(item) {
    if (!item.nfoFile) return null;
    try {
      const content = await fs.readFile(path.join(item.dirAbs, item.nfoFile), 'utf8');
      return parseLocalNfo(content);
    } catch {
      return null;
    }
  }

  async fetchImdbRating(imdbId) {
    const apiKey = String(this.store.settings.omdbApiKey || '').trim();
    const id = String(imdbId || '').trim();
    if (!apiKey || !/^tt\d+$/i.test(id)) return null;
    const cacheKey = `${id}|${apiKey}`;
    const cached = this.imdbRatingCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.rating;
    let rating = null;
    try {
      const url = `https://www.omdbapi.com/?i=${encodeURIComponent(id)}&apikey=${encodeURIComponent(apiKey)}`;
      const response = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'SmartPan Poster Rating 1.0' },
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) {
        const data = await response.json().catch(() => null);
        const value = Number(data?.imdbRating);
        if (data?.Response !== 'False' && Number.isFinite(value) && value > 0) rating = value;
      }
    } catch {
      rating = null;
    }
    this.imdbRatingCache.set(cacheKey, {
      rating,
      expiresAt: Date.now() + (rating ? 24 * 60 * 60 * 1000 : 10 * 60 * 1000),
    });
    return rating;
  }

  async enrichImdbRatings(items) {
    if (!String(this.store.settings.omdbApiKey || '').trim()) return;
    const targets = (items || []).filter((item) => (
      !item.jav && item.imdbId && !(Number(item.imdbRating) > 0)
    ));
    if (targets.length === 0) return;
    await Promise.allSettled(targets.map(async (item) => {
      const rating = await this.fetchImdbRating(item.imdbId);
      if (rating) item.imdbRating = rating;
    }));
  }

  formatTmdbDetail(detail, item) {
    const date = String(detail.release_date || detail.first_air_date || '');
    const cast = Array.isArray(detail.credits?.cast) ? detail.credits.cast.slice(0, 24) : [];
    const tmdbImage = (filePath, size) => (filePath
      ? `/api/tmdb/image?path=${encodeURIComponent(`/t/p/${size}${filePath}`)}`
      : '');
    return {
      title: detail.title || detail.name || '',
      originalTitle: detail.original_title || detail.original_name || '',
      year: Number(date.slice(0, 4)) || null,
      overview: detail.overview || '',
      tmdbId: String(detail.id || ''),
      poster: item.posterUrl || tmdbImage(detail.poster_path, 'w500'),
      backdrop: tmdbImage(detail.backdrop_path, 'w1280'),
      actors: cast.map((actor) => ({
        name: actor.name || '',
        role: actor.character || '',
        avatar: tmdbImage(actor.profile_path, 'w185'),
      })).filter((actor) => actor.name),
      genres: Array.isArray(detail.genres) ? detail.genres.map((entry) => entry.name).filter(Boolean) : [],
      rating: Number(detail.vote_average) || null,
      runtime: Number(detail.runtime) || null,
      seasons: this.seasonsFromDetail(detail),
    };
  }

  async missingAssets(item, settings) {
    const missing = [];
    const dirNames = await this.readNames(item.dirAbs);
    const targets = imageTargets(item);
    const javSettings = item.jav ? (settings.jav || {}) : null;
    const labels = {
      poster: '封面图',
      logo: '标识（logo）',
      background: '背景图',
      detailBackground: '详情页背景图',
      episodes: '分集信息',
      thumb: '缩略图（thumb.jpg）',
    };
    const posterEnabled = item.jav ? javSettings.poster !== false : settings.images.poster;
    const nfoEnabled = item.jav ? javSettings.nfo !== false : settings.nfo;
    const stillsEnabled = item.jav ? javSettings.stills !== false : true;
    if (posterEnabled && !item.hasPoster) missing.push(labels.poster);
    if (!item.jav && settings.images.logo && !this.findName(dirNames, [targets.logo.base])) missing.push(labels.logo);
    if (stillsEnabled) {
      for (const type of ['background', 'detailBackground']) {
        if (!item.jav && !settings.images[type]) continue;
        const target = targets[type];
        if (!target || !this.findName(dirNames, [target.base])) missing.push(labels[type]);
      }
    }
    if (nfoEnabled && !item.hasNfo) missing.push('NFO 元数据');
    if (item.duplicateNfo) missing.push('重复 NFO');
    if (item.jav && nfoEnabled && item.hasNfo && !item.hasJavNfo) missing.push('JAV 元数据');
    if (item.jav && javSettings.thumb !== false && !item.hasJavThumb) missing.push(labels.thumb);
    if (!item.jav && nfoEnabled && settings.images.actors && !item.hasActors) missing.push('演员信息');
    if (item.type === 'tv' && settings.images.episodes) {
      let episodeMissing = false;
      for (const episode of item.episodes) {
        const names = await this.readNames(path.dirname(episode.file.absolute));
        const hasEpisodeNfo = Boolean(this.findNameAny(names, [`${episode.mediaStem}.nfo`]));
        const hasEpisodeThumb = Boolean(this.findName(names, [`${episode.mediaStem}-thumb`]));
        if ((settings.nfo && !hasEpisodeNfo) || !hasEpisodeThumb) {
          episodeMissing = true;
          break;
        }
      }
      if (episodeMissing) missing.push(labels.episodes);
    }
    return missing;
  }

  episodeReport(item, seasons) {
    if (item?.type !== 'tv') return null;
    const expected = (Array.isArray(seasons) ? seasons : [])
      .filter((season) => Number(season.season) > 0 && Number(season.episodeCount) > 0)
      .map((season) => ({ season: Number(season.season), episodeCount: Number(season.episodeCount) }));
    if (expected.length === 0) return null;
    const local = new Map();
    for (const episode of item.episodes || []) {
      const season = Number(episode.season) || 0;
      const number = Number(episode.episode) || 0;
      if (season <= 0 || number <= 0) continue;
      if (!local.has(season)) local.set(season, new Set());
      local.get(season).add(number);
    }
    const missingSeasons = [];
    const missingEpisodes = [];
    let localCount = 0;
    for (const season of expected) {
      const set = local.get(season.season) || new Set();
      localCount += set.size;
      if (set.size === 0) missingSeasons.push(season.season);
      for (let episode = 1; episode <= season.episodeCount; episode += 1) {
        if (!set.has(episode)) missingEpisodes.push({ season: season.season, episode });
      }
    }
    const expectedEpisodes = expected.reduce((sum, season) => sum + season.episodeCount, 0);
    return {
      expectedSeasons: expected.length,
      localSeasons: [...local.keys()].filter((season) => (local.get(season)?.size || 0) > 0).length,
      expectedEpisodes,
      localEpisodes: localCount,
      missingSeasons,
      missingEpisodes,
      complete: missingEpisodes.length === 0,
    };
  }

  async itemDetail(libraryId = '', itemId = '') {
    const data = await this.libraryData(libraryId);
    const item = data.items.find((entry) => entry.id === String(itemId));
    if (!item) {
      const error = new Error('海报墙条目不存在，请刷新后重试');
      error.status = 404;
      error.code = 'posterwall_item_missing';
      throw error;
    }
    const settings = data.settings;
    const local = await this.readLocalNfo(item);
    let remote = null;
    if (!item.jav && this.store.settings.tmdbApiKey) {
      try {
        const match = await this.findMatch(item);
        remote = this.formatTmdbDetail(match.detail, item);
        if (item.type === 'tv') {
          this.rememberSeasons(item, match.detail);
          await this.saveSeasonCache();
        }
      } catch {
        remote = null;
      }
    }
    if (remote && !settings.remotePreview) remote.poster = '';
    const parsed = item.parsed || {};
    const info = {
      title: parsed.title || item.name,
      originalTitle: '',
      year: parsed.year || null,
      overview: '',
      tmdbId: parsed.tmdbId || '',
      javCode: '',
      poster: item.posterUrl || '',
      backdrop: '',
      actors: [],
      genres: [],
      rating: null,
      runtime: null,
      type: item.type,
    };
    for (const [key, value] of Object.entries(local || {})) {
      if (value !== '' && value !== null && value !== undefined && !(Array.isArray(value) && value.length === 0)) {
        info[key] = value;
      }
    }
    for (const [key, value] of Object.entries(remote || {})) {
      if (value !== '' && value !== null && value !== undefined && !(Array.isArray(value) && value.length === 0)) {
        info[key] = value;
      }
    }
    const missing = await this.missingAssets(item, settings);
    const episodeStatus = this.episodeReport(item, info.seasons);
    let previewCover = false;
    if (remote?.poster && !item.hasPoster) {
      previewCover = true;
      const coverIndex = missing.indexOf('封面图');
      if (coverIndex >= 0) missing[coverIndex] = '封面图（仅在线预览）';
    }
    if (!item.jav && settings.images.actors && settings.nfo && !info.actors?.length) {
      missing.push('演员信息');
    }
    const folderPath = String(item.dirRel || '').trim();
    return {
      item: this.publicItems([item])[0],
      info,
      missing: [...new Set(missing)],
      episodeStatus,
      previewCover,
      folderPath,
    };
  }

  thumbCacheKey(seed) {
    return crypto.createHash('sha1').update(String(seed)).digest('hex');
  }

  thumbSegment(value) {
    return crypto.createHash('sha1').update(String(value ?? '')).digest('hex');
  }

  thumbLibraryDir(libraryId) {
    return this.thumbDir ? path.join(this.thumbDir, this.thumbSegment(libraryId)) : '';
  }

  thumbItemDir(libraryId, itemId) {
    const libraryDir = this.thumbLibraryDir(libraryId);
    return libraryDir ? path.join(libraryDir, this.thumbSegment(itemId)) : '';
  }

  async buildPosterThumb(source, contentType, cacheKey, libraryId = '', itemId = '') {
    const itemDir = this.thumbItemDir(libraryId, itemId);
    const cacheFile = itemDir ? path.join(itemDir, `${cacheKey}.webp`) : '';
    if (cacheFile) {
      try {
        const body = await fs.readFile(cacheFile);
        return { body, contentType: 'image/webp' };
      } catch {
        // 缓存不存在时生成
      }
      const pending = this.thumbPending.get(cacheFile);
      if (pending) return pending;
    }
    const promise = (async () => {
      try {
        const sharp = (await import('sharp')).default;
        const body = await sharp(source)
          .rotate()
          .resize({ width: THUMB_WIDTH, height: THUMB_HEIGHT, fit: 'cover', position: 'centre' })
          .webp({ quality: 80, effort: 4 })
          .toBuffer();
        if (cacheFile) {
          try {
            await fs.mkdir(path.dirname(cacheFile), { recursive: true });
            await fs.writeFile(cacheFile, body);
          } catch {
            // 缓存写失败时仍然返回本次缩略图
          }
        }
        return { body, contentType: 'image/webp' };
      } catch {
        if (typeof source === 'string') {
          try {
            return { body: await fs.readFile(source), contentType };
          } catch {
            return null;
          }
        }
        return { body: source, contentType };
      }
    })().finally(() => {
      if (cacheFile) this.thumbPending.delete(cacheFile);
    });
    if (cacheFile) this.thumbPending.set(cacheFile, promise);
    return promise;
  }

  async thumbForItem(libraryId = '', itemId = '') {
    const data = await this.libraryData(libraryId);
    const item = data.items.find((entry) => entry.id === String(itemId));
    if (!item) return null;
    if (item.posterFile) {
      const local = await this.resolveImage(item.posterFile);
      if (local) {
        const cacheKey = this.thumbCacheKey(`local|${item.posterFile}|${local.stat.mtimeMs}|${local.stat.size}|${THUMB_WIDTH}x${THUMB_HEIGHT}`);
        return this.buildPosterThumb(local.file, local.contentType, cacheKey, data.libraryId, item.id);
      }
    }
    const remote = await this.posterForItem(libraryId, itemId);
    if (!remote?.body) return null;
    const cacheKey = this.thumbCacheKey(`remote|${data.libraryId}|${item.id}|${remote.contentType}|${remote.body.length}`);
    return this.buildPosterThumb(remote.body, remote.contentType, cacheKey, data.libraryId, item.id);
  }

  async countCachedFiles(dir) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return 0;
    }
    let count = 0;
    for (const entry of entries) {
      if (entry.isDirectory()) count += await this.countCachedFiles(path.join(dir, entry.name));
      else if (entry.isFile()) count += 1;
    }
    return count;
  }

  async removeCachedDirectory(dir) {
    const removed = await this.countCachedFiles(dir);
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    return removed;
  }

  async cleanupLegacyThumbFiles() {
    if (!this.thumbDir) return 0;
    let entries;
    try {
      entries = await fs.readdir(this.thumbDir, { withFileTypes: true });
    } catch {
      return 0;
    }
    let removed = 0;
    for (const entry of entries) {
      if (!entry.isFile() || !/\.webp$/i.test(entry.name)) continue;
      await fs.unlink(path.join(this.thumbDir, entry.name)).catch(() => {});
      removed += 1;
    }
    return removed;
  }

  async cleanupLibraryThumbs(libraryId, itemIds = new Set()) {
    const libraryDir = this.thumbLibraryDir(libraryId);
    let removed = await this.cleanupLegacyThumbFiles();
    if (!libraryDir) return removed;
    let entries;
    try {
      entries = await fs.readdir(libraryDir, { withFileTypes: true });
    } catch {
      return removed;
    }
    const currentHashes = new Set([...itemIds].map((itemId) => this.thumbSegment(itemId)));
    for (const entry of entries) {
      if (entry.isDirectory() && !currentHashes.has(entry.name)) {
        removed += await this.removeCachedDirectory(path.join(libraryDir, entry.name));
      } else if (entry.isFile() && /\.webp$/i.test(entry.name)) {
        await fs.unlink(path.join(libraryDir, entry.name)).catch(() => {});
        removed += 1;
      }
    }
    return removed;
  }

  migrateSeasonItems(items = []) {
    let changed = false;
    for (const item of items) {
      if (item.type !== 'tv') continue;
      const key = this.seasonCacheKey(item.libraryId, item.id);
      if (this.seasonCache.has(key)) continue;
      const legacy = this.seasonCache.get(item.id);
      if (!legacy) continue;
      this.seasonCache.set(key, {
        ...legacy,
        libraryId: String(item.libraryId || ''),
        itemId: String(item.id || ''),
      });
      changed = true;
    }
    return changed;
  }

  async cleanupLibraryCaches(libraryId, items = []) {
    if (!libraryId) return { removedThumbs: 0, removedSeasons: 0 };
    await this.loadSeasonCache();
    const itemIds = new Set(items.map((item) => item.id));
    let removedSeasons = 0;
    let changed = this.migrateSeasonItems(items);
    for (const [key, value] of [...this.seasonCache.entries()]) {
      if (!value?.libraryId || value.libraryId !== libraryId) continue;
      const itemId = String(value.itemId || key.split('\u0000').slice(1).join('\u0000'));
      if (!itemId || !itemIds.has(itemId)) {
        this.seasonCache.delete(key);
        removedSeasons += 1;
        changed = true;
      }
    }
    if (changed) await this.saveSeasonCache();
    const removedThumbs = await this.cleanupLibraryThumbs(libraryId, itemIds);
    return { removedThumbs, removedSeasons };
  }

  async cleanupAllCaches() {
    if (this.job?.running) {
      const error = new Error('海报刮削正在运行，请先停止或等待完成');
      error.status = 409;
      error.code = 'posterwall_busy';
      throw error;
    }
    await this.loadSeasonCache();
    const libraries = this.libraries();
    const scanned = new Map();
    for (const library of libraries) {
      const data = await this.scan(library.id);
      scanned.set(library.id, data.items);
      this.migrateSeasonItems(data.items);
    }
    let removedThumbs = 0;
    let removedSeasons = 0;
    for (const [libraryId, items] of scanned.entries()) {
      const result = await this.cleanupLibraryCaches(libraryId, items);
      removedThumbs += result.removedThumbs;
      removedSeasons += result.removedSeasons;
    }
    if (this.thumbDir) {
      const currentLibraryHashes = new Set(libraries.map((library) => this.thumbSegment(library.id)));
      let entries;
      try {
        entries = await fs.readdir(this.thumbDir, { withFileTypes: true });
      } catch {
        entries = [];
      }
      for (const entry of entries) {
        if (entry.isDirectory() && !currentLibraryHashes.has(entry.name)) {
          removedThumbs += await this.removeCachedDirectory(path.join(this.thumbDir, entry.name));
        }
      }
      removedThumbs += await this.cleanupLegacyThumbFiles();
    }
    let changed = false;
    for (const [key, value] of [...this.seasonCache.entries()]) {
      if (!value?.libraryId) {
        this.seasonCache.delete(key);
        removedSeasons += 1;
        changed = true;
        continue;
      }
      const items = scanned.get(value.libraryId);
      const itemId = String(value.itemId || key.split('\u0000').slice(1).join('\u0000'));
      if (!items || !itemId || !items.some((item) => item.id === itemId)) {
        this.seasonCache.delete(key);
        removedSeasons += 1;
        changed = true;
      }
    }
    if (changed) await this.saveSeasonCache();
    this.posterCache.clear();
    this.posterScanCache.clear();
    this.libraryDataCache.clear();
    return {
      removedThumbs,
      removedSeasons,
      scannedLibraries: libraries.length,
    };
  }

  async removeLibraryCaches(libraryId, { scan = false } = {}) {
    if (!libraryId) return { removedThumbs: 0, removedSeasons: 0 };
    await this.loadSeasonCache();
    let scannedTvIds = null;
    if (scan) {
      try {
        const data = await this.scan(libraryId);
        scannedTvIds = new Set(data.items.filter((item) => item.type === 'tv').map((item) => item.id));
        this.migrateSeasonItems(data.items);
      } catch {
        scannedTvIds = null;
      }
    }
    let removedSeasons = 0;
    for (const [key, value] of [...this.seasonCache.entries()]) {
      if (value?.libraryId === libraryId) {
        this.seasonCache.delete(key);
        removedSeasons += 1;
        continue;
      }
      if (scannedTvIds && !value?.libraryId && scannedTvIds.has(key)) {
        this.seasonCache.delete(key);
        removedSeasons += 1;
      }
    }
    await this.saveSeasonCache();
    const removedThumbs = await this.removeCachedDirectory(this.thumbLibraryDir(libraryId));
    this.posterCache.clear();
    this.posterScanCache.clear();
    this.libraryDataCache.clear();
    return { removedThumbs, removedSeasons };
  }

  async posterForItem(libraryId = '', itemId = '') {
    const remoteSettings = this.settings();
    if (!remoteSettings.remotePreview) return null;
    const cacheKey = `${libraryId}\u0000${itemId}`;
    const cached = this.posterCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    let value = null;
    try {
      const data = await this.libraryData(libraryId);
      const item = data.items.find((current) => current.id === String(itemId));
      if (item) {
        if (item.posterUrl && item.posterFile) {
          const local = await this.resolveImage(item.posterFile);
          if (local) {
            value = {
              body: await fs.readFile(local.file),
              contentType: local.contentType,
            };
          }
        } else if (this.store.settings.tmdbApiKey && !item.jav) {
          const match = await this.findMatch(item);
          const detail = match.detail;
          const poster = pickTmdbImage(detail.images?.posters)
            || (detail.poster_path ? { file_path: detail.poster_path } : null);
          if (poster?.file_path) {
            value = await this.organizer.fetchTmdbImage(tmdbImageUrl(poster.file_path, 'w500'));
            const target = imageTargets(item).poster;
            if (remoteSettings.autoDownloadPoster && target && value?.body) {
              try {
                const ext = path.extname(poster.file_path).toLowerCase() || '.jpg';
                await this.writeFileSafe(
                  path.join(item.dirAbs, `${target.base}${ext}`),
                  value.body,
                  { overwrite: false },
                );
                this.posterScanCache.clear();
              } catch {
                // 保存失败时仍返回远程封面预览
              }
            }
          }
        }
      }
    } catch {
      value = null;
    }
    this.posterCache.set(cacheKey, {
      value,
      expiresAt: Date.now() + (value ? 10 * 60_000 : 60_000),
    });
    if (this.posterCache.size > 200) {
      this.posterCache.delete(this.posterCache.keys().next().value);
    }
    return value;
  }

  async resolveImage(relativePath) {
    const relative = toPosix(relativePath || '').replace(/^\/+/, '');
    if (!relative || relative.includes('..') || !IMAGE_EXT.test(relative)) return null;
    const target = ensureWithin(this.config.strmDir, path.join(this.config.strmDir, relative));
    const stat = await fs.stat(target).catch(() => null);
    if (!stat?.isFile()) return null;
    const ext = path.extname(target).toLowerCase();
    const contentType = ext === '.png' ? 'image/png'
      : ext === '.webp' ? 'image/webp'
        : ext === '.gif' ? 'image/gif' : 'image/jpeg';
    return { file: target, stat, contentType };
  }
}

import path from 'node:path';
import { requestViaHttpProxy } from './organizer.js';
import { normalizeAvPrefixes } from './av-prefixes.js';

export const JAV_SOURCES = [
  { id: 'javbus', name: 'JavBus', note: '中文资料，封面、演员、类别、片商' },
  { id: 'javdb', name: 'JavDB', note: '资料较全，支持多语言标签' },
  { id: 'jav321', name: 'JAV321', note: '标题、封面、演员、简介' },
  { id: 'avsox', name: 'AVSOX', note: '标题、封面、演员、片商' },
];
export const JAV_SOURCE_IDS = JAV_SOURCES.map((item) => item.id);
export const JAV_DEFAULT_URLS = {
  javbus: 'https://www.javbus.com',
  javdb: 'https://javdb581.com',
  jav321: 'https://www.jav321.com',
  avsox: 'https://avsox.click',
};

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const REQUEST_TIMEOUT_MS = 18000;
const JAVDB_KNOWN_BASES = ['https://javdb.com', 'https://javdb581.com'];

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function clampNumber(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function normalizeBaseUrl(value, fallback) {
  const text = String(value || '').trim();
  if (!text) return fallback;
  try {
    const url = new URL(text);
    if (!['http:', 'https:'].includes(url.protocol)) return fallback;
    return url.href.replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

export function normalizeJavSettings(raw = {}) {
  const source = asObject(raw);
  const libraries = Array.isArray(source.libraries)
    ? [...new Set(source.libraries.map((value) => String(value || '').trim()).filter(Boolean))]
    : [];
  const inputSources = Array.isArray(source.sources) ? source.sources : JAV_SOURCE_IDS;
  const sources = [...new Set(inputSources.map((value) => String(value || '').trim()).filter((id) => JAV_SOURCE_IDS.includes(id)))];
  for (const id of JAV_SOURCE_IDS) {
    if (!sources.includes(id)) sources.push(id);
  }
  const rawUrls = asObject(source.sourceUrls);
  const sourceUrls = Object.fromEntries(JAV_SOURCE_IDS.map((id) => [
    id,
    normalizeBaseUrl(rawUrls[id], JAV_DEFAULT_URLS[id]),
  ]));
  const rawCookies = asObject(source.cookies || source.sourceCookies);
  const cookies = Object.fromEntries(JAV_SOURCE_IDS.map((id) => [
    id,
    String(rawCookies[id] || '').replace(/[\r\n]+/g, ' ').trim(),
  ]));
  return {
    libraries,
    sources,
    sourceUrls,
    cookies,
    timeoutSeconds: clampNumber(source.timeoutSeconds, 20, 5, 120),
    retries: Math.round(clampNumber(source.retries, 1, 0, 5)),
    intervalMs: Math.round(clampNumber(source.intervalMs, 700, 0, 10000)),
    nfo: source.nfo !== false,
    poster: source.poster !== false,
    stills: source.stills !== false,
    thumb: source.thumb !== false,
    posterAspect: ['right', 'center', 'pad', 'original'].includes(source.posterAspect)
      ? source.posterAspect
      : 'right',
    prefixes: normalizeAvPrefixes(source.prefixes),
  };
}

function decodeEntities(value) {
  return String(value || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function stripHtml(value) {
  return decodeEntities(String(value || '').replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function attrFromTag(tag, name) {
  const match = String(tag || '').match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'));
  return match ? decodeEntities(match[1]) : '';
}

function absoluteUrl(value, base) {
  const text = String(value || '').trim();
  if (!text) return '';
  try {
    return new URL(text.startsWith('//') ? `https:${text}` : text, base).href;
  } catch {
    return '';
  }
}

function firstTagText(html, regex) {
  const match = String(html || '').match(regex);
  return match ? stripHtml(match[1]) : '';
}

function firstTagAttr(html, regex, attr) {
  const match = String(html || '').match(regex);
  return match ? attrFromTag(match[0], attr) : '';
}

function unique(values) {
  return [...new Set((values || []).map((value) => String(value || '').trim()).filter(Boolean))];
}

function isJavdbPlaceholderImage(value) {
  const text = String(value || '');
  if (!text) return true;
  try {
    const url = new URL(text);
    const pathname = url.pathname.toLowerCase();
    return /\/images\/(?:logo|icon|avatar|placeholder)/i.test(pathname)
      || /\/ads\//i.test(pathname)
      || /\/thumbs\//i.test(pathname)
      || /logo_120x120|placeholder|blank\.(?:png|jpe?g|webp)/i.test(pathname);
  } catch {
    return /logo_120x120|placeholder|blank\.(?:png|jpe?g|webp)/i.test(text);
  }
}

function javdbPreviewImages(content, base) {
  const html = String(content || '');
  const urls = [];
  for (const match of html.matchAll(/<a\b([^>]*)>/gi)) {
    const tag = `<a ${match[1]}>`;
    if (!/\btile-item\b/i.test(attrFromTag(tag, 'class'))) continue;
    const href = attrFromTag(tag, 'href');
    if (href && /\/samples?\//i.test(href)) urls.push(href);
  }
  if (urls.length === 0) {
    for (const match of html.matchAll(/href=["']([^"']*\/samples?\/[^"']+\.(?:jpe?g|png|webp))["']/gi)) {
      urls.push(match[1]);
    }
  }
  return unique(urls
    .map((value) => absoluteUrl(value, base))
    .filter((value) => value && !/_s_\d+\.(?:jpe?g|png|webp)(?:[?#]|$)/i.test(value))
    .filter((value) => !isJavdbPlaceholderImage(value)));
}

function safeDate(value) {
  const match = String(value || '').match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  if (!match) return '';
  return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
}

function ratingNumber(value) {
  const number = Number(String(value || '').match(/\d+(?:\.\d+)?/)?.[0]);
  return Number.isFinite(number) ? number : null;
}

function textValue(html, labels) {
  const labelText = Array.isArray(labels) ? labels.join('|') : labels;
  const match = String(html || '').match(new RegExp(
    `<span[^>]*class=["'][^"']*header[^"']*["'][^>]*>\\s*(?:${labelText})\\s*:?\\s*</span>([\\s\\S]*?)</p>`,
    'i',
  ));
  return match ? stripHtml(match[1]) : '';
}

function panelBlocks(html) {
  return [...String(html || '').matchAll(/<div[^>]*class=["'][^"']*panel-block[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi)]
    .map((match) => match[1]);
}

function panelField(blocks, labels) {
  const wanted = (Array.isArray(labels) ? labels : [labels]).map((value) => value.toLowerCase());
  for (const block of blocks) {
    const labelMatch = block.match(/<strong[^>]*>([\s\S]*?)<\/strong>/i);
    const label = stripHtml(labelMatch?.[1] || '').replace(/\s+/g, '');
    if (!wanted.some((value) => label.toLowerCase().includes(value.toLowerCase()))) continue;
    return block;
  }
  return '';
}

function panelValue(block) {
  if (!block) return '';
  const value = block.match(/<span[^>]*class=["'][^"']*value[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
  return stripHtml(value?.[1] || block);
}

function panelLinks(block, hrefPart = '') {
  if (!block) return [];
  const value = block.match(/<span[^>]*class=["'][^"']*value[^"']*["'][^>]*>([\s\S]*?)<\/span>/i)?.[1] || block;
  return [...value.matchAll(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .filter((match) => !hrefPart || match[1].includes(hrefPart))
    .map((match) => stripHtml(match[2]))
    .filter(Boolean);
}

function metaDescription(html) {
  return firstTagAttr(html, /<meta[^>]+name=["']description["'][^>]*>/i, 'content')
    || firstTagAttr(html, /<meta[^>]+property=["']og:description["'][^>]*>/i, 'content');
}

function baseResult(code, title, source, url) {
  return {
    code,
    title: stripHtml(title || '').replace(/^[A-Z0-9-]+\s+/i, '') || code,
    overview: '',
    date: '',
    runtime: null,
    rating: null,
    studio: '',
    director: '',
    series: '',
    genres: [],
    actors: [],
    poster: '',
    backdrops: [],
    source,
    sourceUrl: url,
  };
}

export function parseJavBus(html, code, url = '') {
  const content = String(html || '');
  const origin = url ? new URL(url).origin : 'https://www.javbus.com';
  const title = firstTagText(content, /<h3[^>]*>([\s\S]*?)<\/h3>/i);
  const poster = absoluteUrl(
    firstTagAttr(content, /<a[^>]*class=["'][^"']*bigImage[^"']*["'][^>]*>[\s\S]*?<img[^>]*>/i, 'src'),
    `${origin}/`,
  );
  if (!title) return null;
  const info = baseResult(code, title, 'javbus', url);
  info.date = safeDate(textValue(content, ['發行日期', '发行日期']));
  info.runtime = Number(textValue(content, ['長度', '长度']).match(/\d+/)?.[0]) || null;
  info.director = textValue(content, ['導演', '导演']);
  info.studio = textValue(content, ['製作商', '制作商', '發行商', '发行商']);
  info.series = textValue(content, ['系列']);
  const genreSpans = [...content.matchAll(/<span[^>]*class=["'][^"']*genre[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi)];
  info.genres = unique(genreSpans
    .filter((match) => !/onmouseover/i.test(match[0]))
    .flatMap((match) => [...match[1].matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)].map((link) => stripHtml(link[1]))));
  info.actors = unique(genreSpans
    .filter((match) => /onmouseover/i.test(match[0]))
    .flatMap((match) => [...match[1].matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)].map((link) => stripHtml(link[1]))));
  info.poster = poster;
  info.backdrops = unique([...content.matchAll(/<a[^>]*class=["'][^"']*sample-box[^"']*["'][^>]*href=["']([^"']+)["']/gi)]
    .map((match) => absoluteUrl(match[1], `${origin}/`)));
  info.overview = stripHtml(metaDescription(content));
  return info;
}

export function parseJavDb(html, code, url = '') {
  const content = String(html || '');
  const origin = url ? new URL(url).origin : 'https://javdb.com';
  const title = firstTagText(content, /<strong[^>]*class=["'][^"']*current-title[^"']*["'][^>]*>([\s\S]*?)<\/strong>/i);
  if (!title) return null;
  const posters = content.match(/<div[^>]*class=["'][^"']*column-video-cover[^"']*["'][^>]*>[\s\S]*?<img[^>]*>/i);
  const blocks = panelBlocks(content);
  const info = baseResult(code, title, 'javdb', url);
  const poster = absoluteUrl(posters ? attrFromTag(posters[0], 'src') : '', `${origin}/`);
  info.poster = isJavdbPlaceholderImage(poster) ? '' : poster;
  info.date = safeDate(panelValue(panelField(blocks, ['日期', 'Released Date'])));
  info.runtime = Number(panelValue(panelField(blocks, ['時長', 'Duration'])).match(/\d+/)?.[0]) || null;
  info.studio = panelValue(panelField(blocks, ['片商', 'Maker']));
  info.director = panelLinks(panelField(blocks, ['導演', 'Director']), '/directors/')[0] || panelValue(panelField(blocks, ['導演', 'Director']));
  info.series = panelValue(panelField(blocks, ['系列', 'Series']));
  info.rating = ratingNumber(panelValue(panelField(blocks, ['評分', 'Rating'])));
  info.genres = unique(panelLinks(panelField(blocks, ['類別', 'Tags']), '/tags'));
  const actorBlock = panelField(blocks, ['演員', 'Actor(s)']);
  info.actors = unique(panelLinks(actorBlock, '/actors/'));
  info.overview = stripHtml(metaDescription(content));
  info.backdrops = javdbPreviewImages(content, `${origin}/`);
  return info;
}

export function parseJav321(html, code, url = '') {
  const content = String(html || '');
  const origin = url ? new URL(url).origin : 'https://www.jav321.com';
  const title = firstTagText(content, /<h3[^>]*>([\s\S]*?)<small/i);
  if (!title) return null;
  const info = baseResult(code, title, 'jav321', url);
  info.poster = absoluteUrl(
    firstTagAttr(content, /<img[^>]*class=["'][^"']*img-responsive[^"']*["'][^>]*>/i, 'src'),
    `${origin}/`,
  );
  info.date = safeDate(content.match(/<b>配信開始日<\/b>\s*:\s*([^<]+)/i)?.[1]);
  info.runtime = Number(content.match(/<b>収録時間<\/b>\s*:\s*(\d+)/i)?.[1]) || null;
  info.rating = ratingNumber(content.match(/<b>平均評価<\/b>\s*:\s*(?:<img[^>]*src=["'][^"']*\/img\/(\d+)\.gif["'][^>]*>|([^<]+))/i)?.[1]
    || content.match(/<b>平均評価<\/b>\s*:\s*([^<]+)/i)?.[1]);
  info.studio = stripHtml(content.match(/<a[^>]*href=["'][^"']*\/company\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/i)?.[1] || '');
  info.genres = unique([...content.matchAll(/<a[^>]*href=["'][^"']*\/genre\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)].map((match) => stripHtml(match[1])));
  info.actors = unique([...content.matchAll(/<a[^>]*href=["'][^"']*\/(?:star|heyzo_star)\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)].map((match) => stripHtml(match[1])));
  if (info.actors.length === 0) {
    const raw = content.match(/<b>出演者<\/b>\s*:\s*([^<]+)/i)?.[1] || '';
    info.actors = unique(raw.split(/[,，、]/).map((value) => value.trim()));
  }
  info.overview = stripHtml(metaDescription(content));
  info.backdrops = unique([...content.matchAll(/<img[^>]*class=["'][^"']*img-responsive[^"']*["'][^>]*src=["']([^"']+)["']/gi)]
    .map((match) => absoluteUrl(match[1], `${origin}/`)));
  info.poster = info.poster || info.backdrops[0] || '';
  info.backdrops = info.backdrops.filter((value) => value !== info.poster);
  return info;
}

export function parseAvsox(html, code, url = '') {
  const content = String(html || '');
  const origin = url ? new URL(url).origin : 'https://avsox.website';
  const title = firstTagText(content, /<h3[^>]*>([\s\S]*?)<\/h3>/i);
  if (!title) return null;
  const info = baseResult(code, title, 'avsox', url);
  info.poster = absoluteUrl(
    firstTagAttr(content, /<div[^>]*class=["'][^"']*movie[^"']*["'][^>]*>[\s\S]*?<img[^>]*>/i, 'src'),
    `${origin}/`,
  );
  info.actors = unique([...content.matchAll(/<div[^>]*class=["'][^"']*avatar-box[^"']*["'][^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/gi)].map((match) => stripHtml(match[1])));
  info.genres = unique([...content.matchAll(/<span[^>]*class=["'][^"']*genre[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi)].map((match) => stripHtml(match[1])));
  const plain = stripHtml(content);
  info.date = safeDate(plain.match(/(?:发行时间|發行時間)\s*:\s*([0-9-]+)/i)?.[1]);
  info.runtime = Number(plain.match(/(?:长度|長度)\s*:\s*(\d+)/i)?.[1]) || null;
  info.studio = stripHtml(content.match(/(?:制作商|製作商)\s*:\s*([\s\S]*?)(?:<|$)/i)?.[1] || '');
  info.overview = stripHtml(metaDescription(content));
  return info;
}

async function requestText(url, settings, { method = 'GET', headers = {}, body = '', timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const init = {
    method,
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.6',
      ...headers,
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  };
  if (body) {
    init.body = body;
    init.headers['Content-Type'] = 'application/x-www-form-urlencoded';
  }
  if (settings.tmdbProxyEnabled && settings.tmdbProxyUrl) {
    const response = await requestViaHttpProxy(new URL(url), settings, timeoutMs, false, {
      method,
      headers: init.headers,
      body,
    });
    return response.body.toString('utf8');
  }
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.text();
}

function searchLink(html, pattern, base) {
  const match = String(html || '').match(pattern);
  return match ? absoluteUrl(match[1], base) : '';
}

async function fetchJavBus(code, settings, config) {
  const base = `${config.sourceUrls.javbus}/`;
  const timeoutMs = config.timeoutSeconds * 1000;
  let pageUrl = `${base}${encodeURIComponent(code)}`;
  let html;
  try {
    html = await requestText(pageUrl, settings, {
      timeoutMs,
      headers: { Referer: base, Cookie: 'age=verified; existmag=all' },
    });
  } catch {
    const search = await requestText(`${base}search/${encodeURIComponent(code)}`, settings, {
      timeoutMs,
      headers: { Referer: base },
    });
    pageUrl = searchLink(search, /<a[^>]*class=["'][^"']*movie-box[^"']*["'][^>]*href=["']([^"']+)["']/i, base);
    if (!pageUrl) throw new Error('JavBus 搜索未找到番号');
    html = await requestText(pageUrl, settings, { timeoutMs, headers: { Referer: base } });
  }
  return parseJavBus(html, code, pageUrl);
}

function javdbBaseCandidates(configured) {
  const bases = [];
  const add = (value) => {
    const base = String(value || '').trim().replace(/\/+$/, '');
    if (base && !bases.includes(base)) bases.push(base);
  };
  add(configured);
  try {
    const host = new URL(configured).hostname.toLowerCase();
    if (['javdb.com', 'www.javdb.com', 'javdb581.com', 'www.javdb581.com'].includes(host)) {
      for (const base of JAVDB_KNOWN_BASES) add(base);
    }
  } catch {
    // 自定义地址解析失败时只使用原地址
  }
  return bases;
}

function javdbQueryVariants(code) {
  const variants = [String(code || '').trim()];
  const compact = variants[0].replace(/[-_\s]+/g, '');
  const spaced = variants[0].replace(/[-_]+/g, ' ');
  for (const value of [compact, spaced]) {
    if (value && value !== variants[0] && !variants.includes(value)) variants.push(value);
  }
  return variants;
}

function javdbSearchCards(html, base) {
  const cards = [];
  for (const match of String(html || '').matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const attrs = `<a ${match[1]}>`;
    const href = attrFromTag(attrs, 'href');
    if (!/\/v\//i.test(href)) continue;
    const titleBlock = match[2].match(/<div[^>]*class=["'][^"']*video-title[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    if (!titleBlock) continue;
    const code = titleBlock[1].match(/<strong[^>]*>([\s\S]*?)<\/strong>/i);
    const value = stripHtml(code?.[1] || '');
    if (!value) continue;
    const videoTitle = stripHtml(titleBlock[1]);
    const title = videoTitle.toUpperCase().startsWith(value.toUpperCase())
      ? videoTitle.slice(value.length).trim()
      : videoTitle;
    const imageTag = match[2].match(/<img[^>]*>/i);
    const meta = match[2].match(/<div[^>]*class=["'][^"']*meta[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const score = match[2].match(/<div[^>]*class=["'][^"']*score[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const poster = absoluteUrl(imageTag ? attrFromTag(imageTag[0], 'src') : '', base);
    cards.push({
      url: absoluteUrl(href, base),
      code: value,
      title,
      poster: isJavdbPlaceholderImage(poster) ? '' : poster,
      date: safeDate(stripHtml(meta?.[1] || '')),
      rating: ratingNumber(stripHtml(score?.[1] || '')),
    });
  }
  return cards;
}

function javdbPageIssue(html) {
  const content = String(html || '');
  if (/Due to copyright restrictions|禁止了你的網路所在國家|access to this site is prohibited/i.test(content)) {
    return 'JavDB 当前代理节点被地区限制，请更换代理节点或改用其他源';
  }
  if (/<title>\s*登入\s*\|/i.test(content) && !/movie-list/i.test(content)) {
    return 'JavDB 需要登录或触发了风控验证，请稍后重试或更换代理节点';
  }
  if (/Just a moment|cf-browser-verification|verify you are human|Enable JavaScript and cookies/i.test(content)) {
    return 'JavDB 触发了 Cloudflare 验证，请更换代理节点或稍后重试';
  }
  return '';
}

function pickJavdbResult(cards, code) {
  const wanted = String(code || '').toUpperCase().replace(/\s+/g, '');
  return cards.find((card) => card.code.toUpperCase().replace(/\s+/g, '') === wanted)
    || cards.find((card) => card.code.toUpperCase().replace(/\s+/g, '').includes(wanted))
    || null;
}

function javdbCardResult(card, code) {
  const result = baseResult(code, card.title || card.code, 'javdb', card.url);
  result.poster = card.poster || '';
  result.date = card.date || '';
  result.rating = card.rating;
  return result;
}

async function fetchJavDb(code, settings, config) {
  const timeoutMs = config.timeoutSeconds * 1000;
  const bases = javdbBaseCandidates(config.sourceUrls.javdb);
  const queries = javdbQueryVariants(code);
  const cookie = String(config.cookies?.javdb || '');
  const headersWithCookie = (headers) => (cookie ? { ...headers, Cookie: cookie } : headers);
  const errors = [];
  let blocked = '';
  for (const base of bases) {
    let baseBlocked = '';
    for (const query of queries) {
      for (const filter of ['all', 'code']) {
        let search;
        try {
          search = await requestText(`${base}/search?q=${encodeURIComponent(query)}&f=${filter}`, settings, {
            timeoutMs,
            headers: headersWithCookie({ Referer: `${base}/` }),
          });
        } catch (error) {
          errors.push(error.message);
          continue;
        }
        const issue = javdbPageIssue(search);
        if (issue) {
          baseBlocked = issue;
          break;
        }
        const cards = javdbSearchCards(search, `${base}/`);
        if (cards.length === 0) continue;
        const target = pickJavdbResult(cards, code);
        if (!target?.url) continue;
        const fallback = javdbCardResult(target, code);
        try {
          const html = await requestText(target.url, settings, {
            timeoutMs,
            headers: headersWithCookie({ Referer: `${base}/search?q=${encodeURIComponent(query)}&f=${filter}` }),
          });
          if (javdbPageIssue(html)) return fallback;
          const result = parseJavDb(html, code, target.url);
          if (result?.title) {
            if (!result.poster && fallback.poster) result.poster = fallback.poster;
            return result;
          }
          return fallback;
        } catch (error) {
          errors.push(error.message);
          return fallback;
        }
      }
      if (baseBlocked) break;
    }
    if (baseBlocked) blocked = baseBlocked;
  }
  if (blocked) throw new Error(blocked);
  throw new Error(errors[0] || 'JavDB 搜索未找到番号');
}

async function fetchJav321(code, settings, config) {
  const base = `${config.sourceUrls.jav321}/`;
  const timeoutMs = config.timeoutSeconds * 1000;
  const html = await requestText(`${base}search`, settings, {
    method: 'POST',
    timeoutMs,
    headers: { Referer: base },
    body: `sn=${encodeURIComponent(code)}`,
  });
  return parseJav321(html, code, `${base}search`);
}

async function fetchAvsox(code, settings, config) {
  const base = `${config.sourceUrls.avsox}/`;
  const timeoutMs = config.timeoutSeconds * 1000;
  const search = await requestText(`${base}cn/search/${encodeURIComponent(code)}`, settings, { timeoutMs });
  const detailUrl = searchLink(search, /href=["'](\/cn\/movie\/[^"']+)["']/i, base);
  if (!detailUrl) throw new Error('AVSOX 搜索未找到番号');
  const html = await requestText(detailUrl, settings, { timeoutMs });
  return parseAvsox(html, code, detailUrl);
}

const FETCHERS = {
  javbus: fetchJavBus,
  javdb: fetchJavDb,
  jav321: fetchJav321,
  avsox: fetchAvsox,
};

export async function scrapeJav({
  settings,
  code,
  sources = JAV_SOURCE_IDS,
  jav = {},
  shouldStop = null,
  onLog = null,
  preferPoster = false,
}) {
  const cancelled = () => {
    if (!shouldStop?.()) return false;
    const error = new Error('刮削已停止');
    error.code = 'jav_cancelled';
    throw error;
  };
  const config = normalizeJavSettings(jav);
  const ordered = config.sources.filter((id) => sources.includes(id));
  for (const id of sources) {
    if (!ordered.includes(id) && JAV_SOURCE_IDS.includes(id)) ordered.push(id);
  }
  const errors = [];
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let requested = 0;
  let fallback = null;
  let fallbackSourceName = '';
  for (const sourceId of ordered) {
    const fetcher = FETCHERS[sourceId];
    if (!fetcher) continue;
    const sourceName = JAV_SOURCES.find((item) => item.id === sourceId)?.name || sourceId;
    const attempts = 1 + Math.max(0, Number(config.retries) || 0);
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        cancelled();
        if (requested > 0 && config.intervalMs > 0) await sleep(config.intervalMs);
        cancelled();
        requested += 1;
        onLog?.('info', `JAV 源：${sourceName}`, `搜索番号 ${code}${attempt > 0 ? `（第 ${attempt + 1} 次尝试）` : ''}`);
        const result = await fetcher(code, settings, config);
        if (!result?.title) throw new Error('未解析到标题');
        if (!preferPoster || result.poster) {
          onLog?.('info', `JAV 匹配成功：${sourceName}`, `${code} · ${result.title}`);
          return result;
        }
        if (!fallback) {
          fallback = result;
          fallbackSourceName = sourceName;
          onLog?.('info', `JAV 元数据命中但暂无封面：${sourceName}`, '继续尝试其他源获取封面');
        }
        break;
      } catch (error) {
        if (error?.code === 'jav_cancelled') throw error;
        const message = error.message || '请求失败';
        if (attempt + 1 < attempts) {
          onLog?.('warn', `JAV 源重试：${sourceName}`, `${message} · 第 ${attempt + 1}/${attempts} 次`);
          continue;
        }
        errors.push(`${sourceName}: ${message}`);
        onLog?.('warn', `JAV 源失败：${sourceName}`, message);
      }
    }
  }
  if (fallback) {
    onLog?.('info', `JAV 匹配成功：${fallbackSourceName}`, `${code} · ${fallback.title}`);
    return fallback;
  }
  const error = new Error(`JAV 刮削失败，所有源都没有结果：${errors.join('；')}`);
  error.code = 'jav_no_match';
  throw error;
}

function imageExtension(url, contentType = '') {
  const ext = path.extname(new URL(url).pathname).toLowerCase();
  if (/^\.(?:jpe?g|png|webp|gif)$/i.test(ext)) return ext;
  if (/png/i.test(contentType)) return '.png';
  if (/webp/i.test(contentType)) return '.webp';
  if (/gif/i.test(contentType)) return '.gif';
  return '.jpg';
}

export async function checkJavCookie({ settings = {}, jav = {} } = {}) {
  const config = normalizeJavSettings(jav);
  const cookie = String(config.cookies?.javdb || '').trim();
  const hasCfClearance = /(?:^|;\s*)cf_clearance=/i.test(cookie);
  if (!cookie) {
    return {
      ok: false,
      source: 'javdb',
      cookiePresent: false,
      hasCfClearance: false,
      loggedIn: false,
      reason: '未填写 JavDB Cookie',
    };
  }
  const bases = javdbBaseCandidates(config.sourceUrls.javdb);
  let lastReason = '';
  for (const base of bases) {
    try {
      const html = await requestText(`${base}/`, settings, {
        timeoutMs: Math.max(5, Math.min(120, Number(config.timeoutSeconds) || 20)) * 1000,
        headers: {
          Cookie: cookie,
          Referer: `${base}/`,
        },
      });
      const issue = javdbPageIssue(html);
      if (issue) {
        lastReason = issue;
        continue;
      }
      const loggedIn = /href=["'][^"']*\/users\/profile(?:\?[^"']*)?["']/i.test(html);
      return {
        ok: true,
        source: 'javdb',
        base,
        cookiePresent: true,
        hasCfClearance,
        loggedIn,
        reason: '',
      };
    } catch (error) {
      const message = String(error?.message || '请求失败');
      lastReason = /HTTP\s+403/i.test(message)
        ? 'HTTP 403：可能被 Cloudflare 或网络代理拦截，Cookie 可能已过期或与当前 IP/User-Agent 不一致'
        : message;
    }
  }
  return {
    ok: false,
    source: 'javdb',
    cookiePresent: true,
    hasCfClearance,
    loggedIn: false,
    reason: lastReason || '无法访问 JavDB',
  };
}

export async function fetchJavImage(url, settings, referer = '', jav = {}) {
  const target = new URL(url);
  const timeoutMs = Math.max(5, Math.min(120, Number(jav?.timeoutSeconds) || 20)) * 1000;
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const headers = {
      'User-Agent': USER_AGENT,
      Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      Referer: attempt === 0 ? (referer || `${target.origin}/`) : `${target.origin}/`,
    };
    try {
      if (settings.tmdbProxyEnabled && settings.tmdbProxyUrl && target.protocol === 'https:') {
        const response = await requestViaHttpProxy(target, settings, timeoutMs, false, { headers });
        if (response.status < 200 || response.status >= 300) throw new Error(`HTTP ${response.status}`);
        const contentType = response.headers?.['content-type'] || response.headers?.['Content-Type'] || '';
        if (contentType && !/^image\//i.test(contentType)) throw new Error('返回的不是图片');
        return { body: response.body, contentType, ext: imageExtension(url, contentType) };
      }
      const response = await fetch(target, { headers, signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const contentType = response.headers.get('content-type') || '';
      if (contentType && !/^image\//i.test(contentType)) throw new Error('返回的不是图片');
      return {
        body: Buffer.from(await response.arrayBuffer()),
        contentType,
        ext: imageExtension(url, contentType),
      };
    } catch (error) {
      lastError = error;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      }
    }
  }
  throw lastError || new Error('JAV 图片下载失败');
}

export { stripHtml, decodeEntities };

let sharpPromise = null;
async function loadSharp() {
  if (!sharpPromise) sharpPromise = import('sharp').then((module) => module.default || module);
  return sharpPromise;
}

const POSTER_WIDTH = 600;
const POSTER_HEIGHT = 900;

export async function transformJavPoster(buffer, aspect = 'right') {
  if (aspect === 'original') return { body: buffer, ext: '' };
  const sharp = await loadSharp();
  if (aspect === 'pad') {
    const background = await sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize({ width: POSTER_WIDTH, height: POSTER_HEIGHT, fit: 'cover' })
      .modulate({ brightness: 0.58 })
      .blur(24)
      .jpeg({ quality: 82 })
      .toBuffer();
    const foreground = await sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize({ width: POSTER_WIDTH, height: POSTER_HEIGHT, fit: 'inside' })
      .png()
      .toBuffer();
    const out = await sharp(background)
      .composite([{ input: foreground, gravity: 'centre' }])
      .jpeg({ quality: 90 })
      .toBuffer();
    return { body: out, ext: '.jpg' };
  }
  const position = aspect === 'center' ? 'centre' : 'right';
  const out = await sharp(buffer, { failOn: 'none' })
    .rotate()
    .resize({ width: POSTER_WIDTH, height: POSTER_HEIGHT, fit: 'cover', position })
    .jpeg({ quality: 90 })
    .toBuffer();
  return { body: out, ext: '.jpg' };
}

export async function convertJavThumb(buffer) {
  const sharp = await loadSharp();
  const out = await sharp(buffer, { failOn: 'none' })
    .rotate()
    .jpeg({ quality: 88 })
    .toBuffer();
  return { body: out, ext: '.jpg' };
}

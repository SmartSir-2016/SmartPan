import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PosterWall, parseLocalNfo } from '../src/posterwall.js';

async function createFixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-posterwall-'));
  const libraryRoot = path.join(root, 'strm', 'Movies');
  await fs.mkdir(path.join(libraryRoot, 'Inception (2010) {tmdb-27205}'), { recursive: true });
  await fs.writeFile(
    path.join(libraryRoot, 'Inception (2010) {tmdb-27205}', 'Inception.strm'),
    'http://smartpan/api/play/proxy/pick/Movie.mkv?token=x',
  );
  await fs.mkdir(path.join(libraryRoot, 'Existing Movie'), { recursive: true });
  await fs.writeFile(
    path.join(libraryRoot, 'Existing Movie', 'Existing.nfo'),
    '<movie><actor><name>Test Actor</name></actor><rating>7.4</rating><genre>科幻</genre><imdbid>tt1234567</imdbid></movie>',
  );
  await fs.writeFile(path.join(libraryRoot, 'Existing Movie', 'poster.jpg'), 'poster');
  await fs.writeFile(path.join(libraryRoot, 'Existing Movie', 'Existing.strm'), 'http://smartpan');

  await fs.mkdir(path.join(libraryRoot, 'Show (2001) {tmdb-101}', 'Season 01'), { recursive: true });
  await fs.writeFile(path.join(libraryRoot, 'Show (2001) {tmdb-101}', 'Season 01', 'Show S01E01.strm'), 'http://smartpan');

  const settings = {
    tmdbApiKey: 'test-key',
    tmdbLanguage: 'zh-CN',
    tmdbApiBase: 'https://api.test',
    tmdbImageBase: 'https://image.tmdb.org',
    tmdbRequestIntervalMs: 0,
    tmdbProxyEnabled: false,
  };
  const store = {
    settings,
    libraries: [{ id: 'lib1', name: 'Movies', localDir: 'Movies' }],
    mutate(updater) {
      updater(this.state);
    },
    state: {
      posterWall: {
        nfo: true,
        writeMode: 'fill',
        images: {
          poster: true,
          logo: true,
          thumb: false,
          banner: false,
          disc: false,
          art: false,
          background: true,
          detailBackground: false,
          episodes: true,
          actors: true,
        },
      },
    },
  };
  const organizer = {
    async fetchTmdbImage(pathname) {
      return { body: Buffer.from(`IMAGE:${pathname}`), contentType: pathname.endsWith('.png') ? 'image/png' : 'image/jpeg' };
    },
  };
  const posterwall = new PosterWall({
    store,
    config: { strmDir: path.join(root, 'strm'), dataDir: path.join(root, 'data') },
    organizer,
    logger: { info() {}, warn() {}, error() {} },
  });
  return { root, libraryRoot, posterwall, store };
}

test('海报墙扫描电影/剧集并识别已有海报和 NFO', async () => {
  const fixture = await createFixture();
  try {
    const data = await fixture.posterwall.scan('lib1');
    assert.equal(data.counts.total, 3);
    assert.equal(data.counts.complete, 1);
    assert.equal(data.counts.missing, 2);
    assert.equal(data.counts.tv, 1);
    const movie = data.items.find((item) => item.name === 'Inception (2010) {tmdb-27205}');
    assert.equal(movie.type, 'movie');
    assert.equal(movie.status, 'missing');
    const existingMovie = data.items.find((item) => item.name === 'Existing Movie');
    assert.equal(existingMovie.rating, 7.4);
    assert.deepEqual(existingMovie.genres, ['科幻']);
    assert.equal(existingMovie.imdbId, 'tt1234567');
    const show = data.items.find((item) => item.type === 'tv');
    assert.equal(show.episodes.length, 1);
    const publicShow = fixture.posterwall.publicItems([show])[0];
    assert.equal(publicShow.dirAbs, undefined);
    assert.equal(publicShow.episodes[0].file, undefined);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙分页、筛选、搜索并缓存扫描结果', async () => {
  const fixture = await createFixture();
  try {
    const first = await fixture.posterwall.page('lib1', { limit: 1 });
    assert.equal(first.counts.total, 3);
    assert.equal(first.items.length, 1);
    assert.equal(first.page.total, 3);
    assert.equal(first.page.hasMore, true);

    const filtered = await fixture.posterwall.page('lib1', {
      limit: 60,
      status: 'missing',
      type: 'movie',
      search: 'inception',
    });
    assert.equal(filtered.page.total, 1);
    assert.equal(filtered.items[0].name, 'Inception (2010) {tmdb-27205}');

    await fs.mkdir(path.join(fixture.libraryRoot, 'Cache Movie'), { recursive: true });
    await fs.writeFile(path.join(fixture.libraryRoot, 'Cache Movie', 'Cache.strm'), 'http://smartpan');
    const cached = await fixture.posterwall.page('lib1', { limit: 60 });
    assert.equal(cached.counts.total, 3);
    const refreshed = await fixture.posterwall.page('lib1', { limit: 60, refresh: true });
    assert.equal(refreshed.counts.total, 4);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙生成并缓存卡片缩略图', async () => {
  const fixture = await createFixture();
  const sharp = (await import('sharp')).default;
  try {
    const movieDir = path.join(fixture.libraryRoot, 'Inception (2010) {tmdb-27205}');
    await sharp({
      create: { width: 300, height: 300, channels: 3, background: { r: 120, g: 80, b: 70 } },
    }).jpeg().toFile(path.join(movieDir, 'poster.jpg'));
    const image = await fixture.posterwall.thumbForItem('lib1', 'movie:Inception (2010) {tmdb-27205}');
    assert.equal(image.contentType, 'image/webp');
    const metadata = await sharp(image.body).metadata();
    assert.equal(metadata.width, 480);
    assert.equal(metadata.height, 720);
    const page = await fixture.posterwall.page('lib1', { limit: 60 });
    const item = page.items.find((entry) => entry.name === 'Inception (2010) {tmdb-27205}');
    assert.match(item.posterThumbUrl, /\/api\/posterwall\/thumb\?/);
    const cachedFiles = await fs.readdir(fixture.posterwall.thumbDir, { recursive: true });
    assert.ok(cachedFiles.some((name) => String(name).endsWith('.webp')));
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙缓存过期时先返回旧数据并在后台刷新', async () => {
  const fixture = await createFixture();
  try {
    await fixture.posterwall.page('lib1', { limit: 60 });
    const entry = fixture.posterwall.libraryDataCache.get('lib1');
    assert.ok(entry);
    entry.expiresAt = 0;
    await fs.mkdir(path.join(fixture.libraryRoot, 'Background Movie'), { recursive: true });
    await fs.writeFile(
      path.join(fixture.libraryRoot, 'Background Movie', 'Background.strm'),
      'http://smartpan',
    );
    const stale = await fixture.posterwall.page('lib1', { limit: 60 });
    assert.equal(stale.counts.total, 3);
    let refreshed = 3;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      refreshed = fixture.posterwall.libraryDataCache.get('lib1')?.counts?.total ?? 0;
      if (refreshed === 4) break;
    }
    assert.equal(refreshed, 4);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙扫描后自动清理孤儿缩略图和季集缓存', async () => {
  const fixture = await createFixture();
  try {
    const scanned = await fixture.posterwall.scan('lib1');
    const show = scanned.items.find((item) => item.type === 'tv');
    const currentDir = fixture.posterwall.thumbItemDir('lib1', show.id);
    const orphanDir = fixture.posterwall.thumbItemDir('lib1', 'tv:已删除的剧集');
    await fs.mkdir(currentDir, { recursive: true });
    await fs.mkdir(orphanDir, { recursive: true });
    await fs.writeFile(path.join(currentDir, 'current.webp'), 'current');
    await fs.writeFile(path.join(orphanDir, 'orphan.webp'), 'orphan');
    fixture.posterwall.seasonCache.set(
      fixture.posterwall.seasonCacheKey('lib1', show.id),
      { libraryId: 'lib1', itemId: show.id, seasons: [] },
    );
    fixture.posterwall.seasonCache.set(
      fixture.posterwall.seasonCacheKey('lib1', 'tv:已删除的剧集'),
      { libraryId: 'lib1', itemId: 'tv:已删除的剧集', seasons: [] },
    );
    await fixture.posterwall.page('lib1', { limit: 60 });
    assert.ok(await fs.stat(path.join(currentDir, 'current.webp')));
    await assert.rejects(fs.stat(orphanDir));
    assert.ok(fixture.posterwall.seasonCache.has(fixture.posterwall.seasonCacheKey('lib1', show.id)));
    assert.equal(fixture.posterwall.seasonCache.has(fixture.posterwall.seasonCacheKey('lib1', 'tv:已删除的剧集')), false);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('手动清理会移除所有孤儿缩略图、旧版扁平缩略图和季集缓存', async () => {
  const fixture = await createFixture();
  try {
    const scanned = await fixture.posterwall.scan('lib1');
    const show = scanned.items.find((item) => item.type === 'tv');
    await fs.mkdir(fixture.posterwall.thumbDir, { recursive: true });
    await fs.writeFile(path.join(fixture.posterwall.thumbDir, 'legacy.webp'), 'legacy');
    fixture.posterwall.seasonCache.set('tv:旧版缓存', {
      itemId: 'tv:旧版缓存',
      seasons: [],
    });
    fixture.posterwall.seasonCache.set(
      fixture.posterwall.seasonCacheKey('lib1', show.id),
      { libraryId: 'lib1', itemId: show.id, seasons: [] },
    );
    await fixture.posterwall.cleanupAllCaches();
    assert.equal((await fs.readdir(fixture.posterwall.thumbDir)).includes('legacy.webp'), false);
    assert.equal(fixture.posterwall.seasonCache.has('tv:旧版缓存'), false);
    assert.ok(fixture.posterwall.seasonCache.has(fixture.posterwall.seasonCacheKey('lib1', show.id)));
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('删除媒体库会清理对应缩略图和季集缓存', async () => {
  const fixture = await createFixture();
  try {
    const scanned = await fixture.posterwall.scan('lib1');
    const show = scanned.items.find((item) => item.type === 'tv');
    const itemDir = fixture.posterwall.thumbItemDir('lib1', show.id);
    await fs.mkdir(itemDir, { recursive: true });
    await fs.writeFile(path.join(itemDir, 'poster.webp'), 'thumb');
    fixture.posterwall.seasonCache.set(
      fixture.posterwall.seasonCacheKey('lib1', show.id),
      { libraryId: 'lib1', itemId: show.id, seasons: [] },
    );
    const result = await fixture.posterwall.removeLibraryCaches('lib1', { scan: true });
    assert.equal(result.removedThumbs, 1);
    assert.equal(result.removedSeasons, 1);
    await assert.rejects(fs.stat(fixture.posterwall.thumbLibraryDir('lib1')));
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙解析命名 IMDb/TMDB 评分', () => {
  const info = parseLocalNfo(
    '<movie><ratings><rating name="imdb"><value>8.1</value></rating><rating name="themoviedb"><value>7.2</value></rating></ratings><genre>动作</genre><javsource>javdb</javsource></movie>',
  );
  assert.equal(info.rating, 7.2);
  assert.equal(info.imdbRating, 8.1);
  assert.equal(info.javSource, 'javdb');
  assert.deepEqual(info.genres, ['动作']);
  const imdbOnly = parseLocalNfo(
    '<movie><ratings><rating name="imdb"><value>8.1</value></rating></ratings></movie>',
  );
  assert.equal(imdbOnly.rating, null);
  assert.equal(imdbOnly.imdbRating, 8.1);
});

test('海报墙拒绝无效的 JAV 匹配源', async () => {
  const fixture = await createFixture();
  try {
    await assert.rejects(
      fixture.posterwall.startScrape('lib1', { javSource: 'not-a-jav-source' }),
      /JAV 刮削源不正确/,
    );
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙不会为 JAV 条目请求 OMDb 评分', async () => {
  const fixture = await createFixture();
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ Response: 'True', imdbRating: '8.1' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    fixture.store.settings.omdbApiKey = 'omdb-test-key';
    await fixture.posterwall.enrichImdbRatings([{ jav: true, imdbId: 'tt1234567' }]);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙通过 OMDb 补全 IMDb 评分', async () => {
  const fixture = await createFixture();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /omdbapi\.com/);
    return new Response(JSON.stringify({ Response: 'True', imdbRating: '8.1' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    fixture.store.settings.omdbApiKey = 'omdb-test-key';
    const data = await fixture.posterwall.page('lib1', { search: 'Existing', limit: 60 });
    const item = data.items.find((entry) => entry.name === 'Existing Movie');
    assert.equal(item.imdbRating, 8.1);
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙字幕下载按 STRM 文件名生成语言字幕', async () => {
  const fixture = await createFixture();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/oracle/subtitle')) {
      return new Response(JSON.stringify({
        code: 0,
        data: [{
          gcid: 'sub-1',
          cid: 'sub-1',
          url: 'https://cdn.example.test/inception.srt',
          ext: 'srt',
          name: 'Inception.chs.srt',
          simple_name: '简体[SRT]Inception(2010)',
          languages: ['简体'],
          score: 0,
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('1\r\n00:00:01,000 --> 00:00:02,000\r\n字幕内容\r\n', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  };
  try {
    fixture.store.state.posterWall.subtitles = { languages: ['zh-CN'], sources: ['xunlei'] };
    const data = await fixture.posterwall.scan('lib1');
    const movie = data.items.find((item) => item.name === 'Inception (2010) {tmdb-27205}');
    const result = await fixture.posterwall.downloadSubtitles('lib1', { itemId: movie.id });
    assert.equal(result.downloaded.length, 1);
    const subtitleFile = path.join(fixture.libraryRoot, 'Inception (2010) {tmdb-27205}', 'Inception.zh-CN.srt');
    assert.equal(result.downloaded[0].file, subtitleFile);
    assert.match(await fs.readFile(subtitleFile, 'utf8'), /字幕内容/);
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙字幕搜索弹窗目标、结果 token 和下载', async () => {
  const fixture = await createFixture();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/oracle/subtitle')) {
      return new Response(JSON.stringify({
        code: 0,
        data: [{
          gcid: 'sub-1',
          cid: 'sub-1',
          url: 'https://cdn.example.test/inception.srt',
          ext: 'srt',
          name: 'Inception.chs.srt',
          simple_name: '简体[SRT]Inception(2010)',
          languages: ['简体'],
          duration: 120000,
          score: 10,
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('1\r\n00:00:01,000 --> 00:00:02,000\r\n字幕内容\r\n', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  };
  try {
    fixture.store.settings.tmdbApiKey = '';
    fixture.store.state.posterWall.subtitles = {
      languages: ['zh-CN'],
      sources: ['xunlei'],
      timeMatchThresholdSeconds: 60,
    };
    const subtitleFile = path.join(fixture.libraryRoot, 'Inception (2010) {tmdb-27205}', 'Inception.zh-CN.srt');
    await fs.writeFile(subtitleFile, '旧字幕');
    const data = await fixture.posterwall.scan('lib1');
    const movie = data.items.find((item) => item.name === 'Inception (2010) {tmdb-27205}');
    assert.equal(movie.hasSubtitle, true);
    assert.equal(movie.subtitleFiles.length, 1);
    const publicMovie = fixture.posterwall.publicItems([movie])[0];
    assert.equal(publicMovie.hasSubtitle, true);
    assert.equal(publicMovie.subtitleFiles, undefined);
    const options = await fixture.posterwall.subtitleOptions('lib1', { itemId: movie.id });
    assert.equal(options.targets.length, 1);
    assert.equal(options.targets[0].existing.length, 1);
    assert.equal(options.targets[0].existing[0].language, 'zh-CN');
    const search = await fixture.posterwall.searchSubtitles('lib1', {
      itemId: movie.id,
      source: 'xunlei',
      target: options.targets[0].id,
      query: 'Inception 2010',
    });
    assert.equal(search.results.length, 1);
    assert.equal(search.results[0].language, 'zh-CN');
    assert.ok(search.results[0].token);
    const result = await fixture.posterwall.downloadSubtitleResult('lib1', {
      itemId: movie.id,
      token: search.results[0].token,
    });
    assert.equal(result.downloaded.language, 'zh-CN');
    assert.equal(result.downloaded.file, subtitleFile);
    assert.match(await fs.readFile(subtitleFile, 'utf8'), /字幕内容/);
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙设置会保存字幕语言和字幕源', async () => {
  const fixture = await createFixture();
  try {
    const settings = fixture.posterwall.saveSettings({
      ...fixture.store.state.posterWall,
      subtitles: {
        languages: '简体中文, en-US',
        sources: ['subhd', 'xunlei'],
        subhdCookie: ' tk=1 ',
      },
    });
    assert.deepEqual(settings.subtitles.languages, ['zh-CN', 'en-US']);
    assert.deepEqual(settings.subtitles.sources, ['subhd', 'xunlei']);
    assert.equal(settings.subtitles.subhdCookie, 'tk=1');
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙按最近生成的 STRM 文件排序', async () => {
  const fixture = await createFixture();
  try {
    const newestDir = path.join(fixture.libraryRoot, 'Newest Movie (2026) {tmdb-999}');
    await fs.mkdir(newestDir, { recursive: true });
    await fs.writeFile(path.join(newestDir, 'Newest.strm'), 'http://smartpan');
    await fs.utimes(
      path.join(fixture.libraryRoot, 'Inception (2010) {tmdb-27205}', 'Inception.strm'),
      new Date('2025-01-01T00:00:00Z'),
      new Date('2025-01-01T00:00:00Z'),
    );
    await fs.utimes(
      path.join(newestDir, 'Newest.strm'),
      new Date('2025-02-01T00:00:00Z'),
      new Date('2025-02-01T00:00:00Z'),
    );
    await fs.utimes(
      path.join(fixture.libraryRoot, 'Show (2001) {tmdb-101}', 'Season 01', 'Show S01E01.strm'),
      new Date('2025-03-01T00:00:00Z'),
      new Date('2025-03-01T00:00:00Z'),
    );
    await fs.utimes(
      path.join(fixture.libraryRoot, 'Existing Movie', 'Existing.strm'),
      new Date('2025-04-01T00:00:00Z'),
      new Date('2025-04-01T00:00:00Z'),
    );
    const data = await fixture.posterwall.scan('lib1');
    const names = data.items.map((item) => item.name);
    assert.deepEqual(names, [
      'Existing Movie',
      'Show (2001) {tmdb-101}',
      'Newest Movie (2026) {tmdb-999}',
      'Inception (2010) {tmdb-27205}',
    ]);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('连续缺失达到跳过次数后跳过，单项重刮会重置', async () => {
  const fixture = await createFixture();
  try {
    fixture.store.state.posterWall.missingSkipAfter = 2;
    fixture.posterwall.scrapeItem = async () => ({ changed: 0, imageFailures: 0, detail: {} });
    const waitIdle = async () => {
      const deadline = Date.now() + 3000;
      while (fixture.posterwall.status().running && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    };
    for (let run = 0; run < 2; run += 1) {
      await fixture.posterwall.startScrape('lib1');
      await waitIdle();
    }
    const after = await fixture.posterwall.scan('lib1');
    const incomplete = after.items.filter((item) => !item.complete);
    assert.equal(incomplete.length, 2);
    assert.equal(incomplete.every((item) => item.scrapeAttempts === 2 && item.scrapeSkipped), true);
    await assert.rejects(fixture.posterwall.startScrape('lib1'), /达到跳过次数/);

    const target = incomplete[0];
    await fixture.posterwall.startScrape('lib1', { itemId: target.id });
    await waitIdle();
    const reset = await fixture.posterwall.scan('lib1');
    const item = reset.items.find((entry) => entry.id === target.id);
    assert.equal(item.scrapeAttempts, 1);
    assert.equal(item.scrapeSkipped, false);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('自动联动写入策略会覆盖海报墙全局设置', async () => {
  const overwriteFixture = await createFixture();
  try {
    let captured = null;
    overwriteFixture.posterwall.runJob = async (targets, settings) => {
      captured = { targets, settings };
    };
    await overwriteFixture.posterwall.startScrape('lib1', { writeMode: 'overwrite' });
    assert.equal(captured.settings.writeMode, 'overwrite');
    assert.equal(captured.targets.length, 3);
  } finally {
    await fs.rm(overwriteFixture.root, { recursive: true, force: true });
  }

  const fillFixture = await createFixture();
  try {
    fillFixture.store.state.posterWall.writeMode = 'overwrite';
    let captured = null;
    fillFixture.posterwall.runJob = async (targets, settings) => {
      captured = { targets, settings };
    };
    await fillFixture.posterwall.startScrape('lib1', { writeMode: 'fill' });
    assert.equal(captured.settings.writeMode, 'fill');
    assert.equal(captured.targets.length, 2);
  } finally {
    await fs.rm(fillFixture.root, { recursive: true, force: true });
  }
});

test('多版本电影按每个视频识别同名 NFO', async () => {
  const fixture = await createFixture();
  try {
    const movieDir = path.join(fixture.libraryRoot, 'Multi (2024) {tmdb-999}');
    await fs.mkdir(movieDir, { recursive: true });
    await fs.writeFile(
      path.join(movieDir, 'Multi (2024) {tmdb-999} - 1080p H.264 AAC.strm'),
      'http://smartpan',
    );
    await fs.writeFile(
      path.join(movieDir, 'Multi (2024) {tmdb-999} - 2160p H.265 DDP.strm'),
      'http://smartpan',
    );
    await fs.writeFile(
      path.join(movieDir, 'Multi (2024) {tmdb-999}.nfo'),
      '<movie><title>旧版文件夹 NFO</title></movie>',
    );
    let item = (await fixture.posterwall.scan('lib1')).items
      .find((entry) => entry.name === 'Multi (2024) {tmdb-999}');
    assert.equal(item.hasNfo, false);
    assert.equal(item.duplicateNfo, true);

    await fs.writeFile(
      path.join(movieDir, 'Multi (2024) {tmdb-999} - 1080p H.264 AAC.nfo'),
      '<movie><title>新版</title></movie>',
    );
    await fs.writeFile(
      path.join(movieDir, 'Multi (2024) {tmdb-999} - 2160p H.265 DDP.nfo'),
      '<movie><title>新版</title></movie>',
    );
    item = (await fixture.posterwall.scan('lib1')).items
      .find((entry) => entry.name === 'Multi (2024) {tmdb-999}');
    assert.equal(item.hasNfo, true);
    assert.equal(item.duplicateNfo, true);

    await fs.unlink(path.join(movieDir, 'Multi (2024) {tmdb-999}.nfo'));
    item = (await fixture.posterwall.scan('lib1')).items
      .find((entry) => entry.name === 'Multi (2024) {tmdb-999}');
    assert.equal(item.hasNfo, true);
    assert.equal(item.duplicateNfo, false);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('JAV 测试连接会按当前源和番号返回结果', async () => {
  const fixture = await createFixture();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('javbus.com/DASD-504')) {
      return new Response('<h3>测试影片</h3><a class="bigImage"><img src="https://www.javbus.com/a.jpg"></a>', {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
    throw new Error(`unexpected URL ${url}`);
  };
  try {
    const result = await fixture.posterwall.testJavSource({
      source: 'javbus',
      code: 'DASD-504',
      jav: {},
    });
    assert.equal(result.source, 'javbus');
    assert.equal(result.title, '测试影片');
  } finally {
    globalThis.fetch = originalFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('JAV 条目使用番号源写入 NFO 和本地封面', async () => {
  const fixture = await createFixture();
  fixture.store.settings.tmdbApiKey = '';
  fixture.store.state.posterWall.jav = {
    libraries: ['lib1'],
    sources: ['javbus'],
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('javbus.com/DASD-504')) {
      return new Response(`
        <h3>DASD-504 测试影片</h3>
        <a class="bigImage"><img src="https://www.javbus.com/cover.jpg"></a>
        <p><span class="header">發行日期:</span> 2024-05-24</p>
        <p><span class="header">長度:</span> 120 分鐘</p>
        <p><span class="header">導演:</span> 导演甲</p>
        <p><span class="header">製作商:</span> 片商甲</p>
        <p><span class="header">類別:</span><span class="genre"><label><a href="/genre/1">剧情</a></label></span></p>
        <p><span class="header">演員:</span><span class="genre" onmouseover="x"><a href="/star/1">演员甲</a></span></p>
      `, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (value.includes('javbus.com/cover.jpg')) {
      return new Response(Buffer.from('JAV_POSTER'), { headers: { 'Content-Type': 'image/jpeg' } });
    }
    throw new Error(`unexpected URL ${value}`);
  };
  try {
    const dir = path.join(fixture.libraryRoot, 'DASD-504');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'DASD-504.strm'), 'http://smartpan');
    const started = await fixture.posterwall.startScrape('lib1', { itemId: 'movie:DASD-504' });
    assert.equal(started.running, true);
    const deadline = Date.now() + 5000;
    while (fixture.posterwall.status().running && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(fixture.posterwall.status().failed, 0, JSON.stringify(fixture.posterwall.status().errors));
    const nfo = await fs.readFile(path.join(dir, 'DASD-504.nfo'), 'utf8');
    assert.match(nfo, /<uniqueid type="jav" default="true">DASD-504<\/uniqueid>/);
    assert.match(nfo, /<title>DASD-504 测试影片<\/title>/);
    assert.match(nfo, /演员甲/);
    assert.match(await fs.readFile(path.join(dir, 'poster.jpg'), 'utf8'), /JAV_POSTER/);
    const after = await fixture.posterwall.scan('lib1');
    const item = after.items.find((entry) => entry.name === 'DASD-504');
    assert.equal(item.javCode, 'DASD-504');
    assert.equal(item.javTitle, 'DASD-504 测试影片');
  } finally {
    globalThis.fetch = originalFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('JAV 手动匹配可以使用自定义番号', async () => {
  const fixture = await createFixture();
  fixture.store.settings.tmdbApiKey = '';
  fixture.store.state.posterWall.jav = {
    libraries: ['lib1'],
    sources: ['javbus'],
  };
  const originalFetch = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url) => {
    const value = String(url);
    requested.push(value);
    if (value.includes('javbus.com/SSIS-001')) {
      return new Response(`
        <h3>SSIS-001 自定义标题</h3>
        <a class="bigImage"><img src="https://www.javbus.com/cover.jpg"></a>
        <p><span class="header">發行日期:</span> 2024-05-24</p>
      `, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (value.includes('javbus.com/cover.jpg')) {
      return new Response(Buffer.from('JAV_POSTER'), { headers: { 'Content-Type': 'image/jpeg' } });
    }
    throw new Error(`unexpected URL ${value}`);
  };
  try {
    const dir = path.join(fixture.libraryRoot, 'DASD-504');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'DASD-504.strm'), 'http://smartpan');
    const started = await fixture.posterwall.startScrape('lib1', {
      itemId: 'movie:DASD-504',
      javSource: 'javbus',
      javCode: 'SSIS-001',
    });
    assert.equal(started.running, true);
    const deadline = Date.now() + 5000;
    while (fixture.posterwall.status().running && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(fixture.posterwall.status().failed, 0, JSON.stringify(fixture.posterwall.status().errors));
    assert.ok(requested.some((value) => value.includes('javbus.com/SSIS-001')));
    const nfo = await fs.readFile(path.join(dir, 'DASD-504.nfo'), 'utf8');
    assert.match(nfo, /<uniqueid type="jav" default="true">SSIS-001<\/uniqueid>/);
    assert.match(nfo, /<javcode>SSIS-001<\/javcode>/);
    const after = await fixture.posterwall.scan('lib1');
    const item = after.items.find((entry) => entry.name === 'DASD-504');
    assert.equal(item.javCode, 'SSIS-001');
    assert.equal(fixture.posterwall.javCodeForItem(item)?.code, 'SSIS-001');
  } finally {
    globalThis.fetch = originalFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报刮削收到停止请求后不再处理后续条目', async () => {
  const fixture = await createFixture();
  try {
    fixture.posterwall.job = {
      ...fixture.posterwall.emptyJob(),
      running: true,
      total: 2,
    };
    const stopped = fixture.posterwall.stop();
    assert.equal(stopped.stopRequested, true);
    await fixture.posterwall.runJob(
      [{ name: '第一项' }, { name: '第二项' }],
      fixture.store.state.posterWall,
      {},
    );
    const status = fixture.posterwall.status();
    assert.equal(status.running, false);
    assert.equal(status.stopped, true);
    assert.equal(status.processed, 0);
    assert.ok(status.logs.some((entry) => entry.message.includes('停止')));
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙按选中的媒体库识别 JAV 条目', async () => {
  const fixture = await createFixture();
  fixture.store.state.posterWall.jav = {
    libraries: ['lib1'],
    sources: ['javbus'],
  };
  try {
    const data = await fixture.posterwall.scan('lib1');
    const movie = data.items.find((item) => item.name === 'Inception (2010) {tmdb-27205}');
    assert.equal(movie.jav, true);
    assert.equal(movie.hasJavNfo, false);
    const files = await fixture.posterwall.mediaFiles();
    assert.ok(files.files.some((file) => file.path === 'Movies/Inception (2010) {tmdb-27205}/Inception.strm'));
    assert.deepEqual(files.sources.map((source) => source.id), ['javbus', 'javdb', 'jav321', 'avsox']);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('NFO 没有演员时会标记为部分缺失', async () => {
  const fixture = await createFixture();
  try {
    const dir = path.join(fixture.libraryRoot, 'No Actor Movie');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'No Actor.nfo'), '<movie><title>No Actor Movie</title></movie>');
    await fs.writeFile(path.join(dir, 'poster.jpg'), 'poster');
    await fs.writeFile(path.join(dir, 'No Actor.strm'), 'http://smartpan');
    const data = await fixture.posterwall.scan('lib1');
    const item = data.items.find((entry) => entry.name === 'No Actor Movie');
    assert.equal(item.status, 'partial');
    assert.equal(item.hasActors, false);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙详情在无 TMDB Key 时回退本地 NFO 并列出缺失项', async () => {
  const fixture = await createFixture();
  fixture.store.settings.tmdbApiKey = '';
  try {
    const detail = await fixture.posterwall.itemDetail('lib1', 'movie:Existing Movie');
    assert.equal(detail.info.title, 'Existing Movie');
    assert.equal(detail.info.poster.includes('poster.jpg'), true);
    assert.equal(detail.missing.includes('封面图'), false);
    assert.equal(detail.missing.includes('NFO 元数据'), false);
    assert.equal(detail.missing.includes('背景图'), true);
    assert.equal(detail.folderPath, 'Existing Movie');
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙卡片缺本地海报时返回 TMDB 远程海报', async () => {
  const fixture = await createFixture();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/3/movie/27205')) {
      return new Response(JSON.stringify({
        id: 27205,
        title: '盗梦空间',
        images: { posters: [{ file_path: '/poster.jpg', iso_639_1: 'zh', vote_average: 8 }] },
        credits: { cast: [] },
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error('unexpected URL');
  };
  try {
    const image = await fixture.posterwall.posterForItem('lib1', 'movie:Inception (2010) {tmdb-27205}');
    assert.ok(image);
    assert.match(image.body.toString(), /IMAGE:\/t\/p\/w500\/poster\.jpg/);
    const saved = await fs.readFile(path.join(fixture.libraryRoot, 'Inception (2010) {tmdb-27205}', 'poster.jpg'), 'utf8');
    assert.match(saved, /IMAGE:\/t\/p\/w500\/poster\.jpg/);
  } finally {
    globalThis.fetch = originalFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙可关闭远程预览和自动下载封面', async () => {
  const fixture = await createFixture();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/3/movie/27205')) {
      return new Response(JSON.stringify({
        id: 27205,
        title: '盗梦空间',
        images: { posters: [{ file_path: '/poster.jpg', iso_639_1: 'zh', vote_average: 8 }] },
        credits: { cast: [] },
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error('unexpected URL');
  };
  try {
    const baseSettings = fixture.posterwall.settings();
    fixture.store.state.posterWall = { ...baseSettings, autoDownloadPoster: false, remotePreview: true };
    fixture.posterwall.posterCache.clear();
    fixture.posterwall.posterScanCache.clear();
    const preview = await fixture.posterwall.posterForItem('lib1', 'movie:Inception (2010) {tmdb-27205}');
    assert.ok(preview);
    await assert.rejects(
      fs.stat(path.join(fixture.libraryRoot, 'Inception (2010) {tmdb-27205}', 'poster.jpg')),
    );

    fixture.store.state.posterWall = { ...baseSettings, autoDownloadPoster: true, remotePreview: false };
    fixture.posterwall.posterCache.clear();
    fixture.posterwall.posterScanCache.clear();
    assert.equal(await fixture.posterwall.posterForItem('lib1', 'movie:Inception (2010) {tmdb-27205}'), null);
  } finally {
    globalThis.fetch = originalFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙详情对比 TMDB 季集并列出缺失集数', async () => {
  const fixture = await createFixture();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/3/tv/101')) {
      return new Response(JSON.stringify({
        id: 101,
        name: '剧集',
        overview: '简介',
        seasons: [
          { season_number: 1, episode_count: 2, name: '第 1 季' },
          { season_number: 2, episode_count: 1, name: '第 2 季' },
        ],
        credits: { cast: [] },
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error(`unexpected URL ${url}`);
  };
  try {
    const detail = await fixture.posterwall.itemDetail('lib1', 'tv:Show (2001) {tmdb-101}');
    assert.equal(detail.folderPath, 'Show (2001) {tmdb-101}');
    assert.equal(detail.episodeStatus.expectedSeasons, 2);
    assert.equal(detail.episodeStatus.expectedEpisodes, 3);
    assert.equal(detail.episodeStatus.localEpisodes, 1);
    assert.deepEqual(detail.episodeStatus.missingSeasons, [2]);
    assert.deepEqual(detail.episodeStatus.missingEpisodes, [
      { season: 1, episode: 2 },
      { season: 2, episode: 1 },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('海报墙按补缺策略写入 NFO、海报和背景图', async () => {
  const fixture = await createFixture();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('/3/movie/27205/images')) {
      return new Response(JSON.stringify({
        posters: [{ file_path: '/poster.jpg', iso_639_1: 'zh', vote_average: 8 }],
        backdrops: [{ file_path: '/backdrop.jpg', iso_639_1: null }],
        logos: [{ file_path: '/logo.png' }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (value.includes('/3/movie/27205')) {
      return new Response(JSON.stringify({
        id: 27205,
        title: '盗梦空间',
        original_title: 'Inception',
        release_date: '2010-07-16',
        overview: '梦境盗窃',
        runtime: 148,
        vote_average: 8.4,
        vote_count: 100,
        genres: [{ name: '科幻' }],
        credits: { cast: [{ name: '莱昂纳多', character: 'Cobb', profile_path: '/actor.jpg' }], crew: [{ job: 'Director', name: '诺兰' }] },
        poster_path: '/poster.jpg',
        backdrop_path: '/backdrop.jpg',
        images: {},
        external_ids: { imdb_id: 'tt1375666' },
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (value.includes('/3/movie/999/images')) {
      return new Response(JSON.stringify({
        posters: [{ file_path: '/multi-poster.jpg', iso_639_1: 'zh', vote_average: 8 }],
        backdrops: [{ file_path: '/multi-backdrop.jpg', iso_639_1: null }],
        logos: [{ file_path: '/multi-logo.png' }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (value.includes('/3/movie/999')) {
      return new Response(JSON.stringify({
        id: 999,
        title: '多版本电影',
        original_title: 'Multi Movie',
        release_date: '2024-01-02',
        overview: '多版本简介',
        runtime: 120,
        vote_average: 7.5,
        vote_count: 50,
        genres: [{ name: '剧情' }],
        credits: { cast: [{ name: '多版本演员', character: '主角', profile_path: '/multi-actor.jpg' }], crew: [] },
        poster_path: '/multi-poster.jpg',
        backdrop_path: '/multi-backdrop.jpg',
        images: {},
        external_ids: {},
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (value.includes('/3/tv/101/season/1')) {
      return new Response(JSON.stringify({
        episodes: [{ episode_number: 1, season_number: 1, name: '第一集', overview: '剧情', air_date: '2001-01-01', still_path: '/still.jpg', vote_average: 8 }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (value.includes('/3/tv/101')) {
      return new Response(JSON.stringify({
        id: 101,
        name: '剧集',
        original_name: 'Show',
        first_air_date: '2001-01-01',
        overview: '简介',
        images: {
          posters: [{ file_path: '/show-poster.jpg' }],
          backdrops: [{ file_path: '/show-backdrop.jpg' }],
          logos: [{ file_path: '/show-logo.png' }],
        },
        credits: { cast: [{ name: 'TV Actor', character: 'Hero' }] },
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error(`unexpected URL ${value}`);
  };
  const movieRoot = path.join(fixture.libraryRoot, 'Inception (2010) {tmdb-27205}');
  await fs.writeFile(path.join(movieRoot, 'Inception [old].nfo'), '<movie/>');
  const multiDir = path.join(fixture.libraryRoot, 'Multi (2024) {tmdb-999}');
  await fs.mkdir(multiDir, { recursive: true });
  await fs.writeFile(path.join(multiDir, 'Multi (2024) {tmdb-999} - 1080p H.264 AAC.strm'), 'http://smartpan');
  await fs.writeFile(path.join(multiDir, 'Multi (2024) {tmdb-999} - 2160p H.265 DDP.strm'), 'http://smartpan');
  await fs.writeFile(path.join(multiDir, 'Multi (2024) {tmdb-999}.nfo'), '<movie><title>旧版</title></movie>');
  try {
    const job = await fixture.posterwall.startScrape('lib1');
    assert.equal(job.running, true);
    const deadline = Date.now() + 5000;
    while (fixture.posterwall.status().running && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(fixture.posterwall.status().running, false);
    const jobResult = fixture.posterwall.status();
    assert.equal(jobResult.failed, 0, JSON.stringify(jobResult.errors));
    assert.equal(jobResult.success, 3);
    assert.equal(jobResult.logs.some((entry) => /下载图片/.test(entry.message)), true);

    const movieDir = path.join(fixture.libraryRoot, 'Inception (2010) {tmdb-27205}');
    assert.match(await fs.readFile(path.join(movieDir, 'poster.jpg'), 'utf8'), /IMAGE:\/t\/p\/w780\/poster\.jpg/);
    assert.match(await fs.readFile(path.join(movieDir, 'fanart.jpg'), 'utf8'), /IMAGE:\/t\/p\/w1280\/backdrop\.jpg/);
    assert.match(await fs.readFile(path.join(movieDir, 'logo.png'), 'utf8'), /IMAGE:\/t\/p\/w500\/logo\.png/);
    const nfo = await fs.readFile(path.join(movieDir, 'Inception.nfo'), 'utf8');
    assert.match(nfo, /<title>盗梦空间<\/title>/);
    assert.match(nfo, /<tmdbid>27205<\/tmdbid>/);
    assert.match(nfo, /莱昂纳多/);
    assert.match(nfo, /<actor>/);
    assert.doesNotMatch(nfo, /<actors>/);
    await assert.rejects(() => fs.stat(path.join(movieRoot, 'Inception [old].nfo')), /ENOENT/);

    const multiNfo1080 = await fs.readFile(path.join(multiDir, 'Multi (2024) {tmdb-999} - 1080p H.264 AAC.nfo'), 'utf8');
    const multiNfo2160 = await fs.readFile(path.join(multiDir, 'Multi (2024) {tmdb-999} - 2160p H.265 DDP.nfo'), 'utf8');
    assert.match(multiNfo1080, /<title>多版本电影<\/title>/);
    assert.match(multiNfo1080, /多版本演员/);
    assert.match(multiNfo2160, /多版本简介/);
    assert.match(multiNfo2160, /多版本演员/);
    await assert.rejects(() => fs.stat(path.join(multiDir, 'Multi (2024) {tmdb-999}.nfo')), /ENOENT/);

    const showDir = path.join(fixture.libraryRoot, 'Show (2001) {tmdb-101}');
    assert.match(await fs.readFile(path.join(showDir, 'tvshow.nfo'), 'utf8'), /<tvshow>/);
    const episodeNfo = await fs.readFile(path.join(showDir, 'Season 01', 'Show S01E01.nfo'), 'utf8');
    assert.match(episodeNfo, /<episodedetails>/);
    assert.match(episodeNfo, /第一集/);
    assert.ok(await fs.stat(path.join(showDir, 'Season 01', 'Show S01E01-thumb.jpg')));

    const after = await fixture.posterwall.scan('lib1');
    assert.equal(after.counts.complete, 4);
  } finally {
    globalThis.fetch = originalFetch;
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

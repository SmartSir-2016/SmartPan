import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  chooseSubtitleCandidate,
  downloadSubtitlesForTargets,
  extractSubtitleArchive,
  languageCodesFromLabels,
  normalizeSubtitleSettings,
  parseSubhdSearchResults,
  rankSubtitleResults,
  searchSubtitleSource,
  subtitleFileName,
} from '../src/subtitles.js';

function storedZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const nameBuffer = Buffer.from(name, 'utf8');
    const data = Buffer.from(content, 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuffer, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuffer);
    offset += local.length + nameBuffer.length + data.length;
  }
  const centralOffset = offset;
  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(centralOffset, 16);
  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

test('多语言压缩包按目标语言选择字幕', () => {
  const archive = storedZip([
    ['简体.srt', 'simplified'],
    ['繁體.srt', 'traditional'],
    ['English.srt', 'english'],
    ['Deutsch.srt', 'german'],
  ]);
  assert.equal(extractSubtitleArchive(archive, 'zh-CN').buffer.toString('utf8'), 'simplified');
  assert.equal(extractSubtitleArchive(archive, 'zh-TW').buffer.toString('utf8'), 'traditional');
  assert.equal(extractSubtitleArchive(archive, 'en-US').buffer.toString('utf8'), 'english');
  assert.equal(extractSubtitleArchive(archive, 'de-DE').buffer.toString('utf8'), 'german');
});

test('字幕设置规范化为语言代码和有效字幕源', () => {
  const settings = normalizeSubtitleSettings({
    languages: '简体中文, en-us, zh_TW',
    sources: ['subhd', 'xunlei', 'unknown'],
    timeMatchThresholdSeconds: 45,
    sourceSettings: {
      opensubtitles: { apiKey: ' os-key ', username: ' user ' },
      assrt: { token: ' assrt-token ' },
      subdl: { apiKey: ' subdl-key ' },
      subhd: { cookie: ' subhd-cookie ' },
      zimuku: { cookie: ' zimuku-cookie ' },
    },
  });
  assert.deepEqual(settings.languages, ['zh-CN', 'en-US', 'zh-TW']);
  assert.deepEqual(settings.sources, ['subhd', 'xunlei']);
  assert.equal(settings.timeMatchThresholdSeconds, 45);
  assert.equal(settings.sourceSettings.opensubtitles.apiKey, 'os-key');
  assert.equal(settings.sourceSettings.assrt.token, 'assrt-token');
  assert.equal(settings.sourceSettings.subdl.apiKey, 'subdl-key');
  assert.equal(settings.sourceSettings.subhd.cookie, 'subhd-cookie');
  assert.equal(settings.sourceSettings.zimuku.cookie, 'zimuku-cookie');
  assert.equal(settings.subhdCookie, 'subhd-cookie');
});

test('字幕默认源和旧版 SubHD Cookie 可迁移', () => {
  const defaults = normalizeSubtitleSettings({});
  assert.deepEqual(defaults.sources, ['opensubtitles', 'assrt', 'subdl', 'shooter', 'xunlei', 'subhd', 'zimuku']);
  assert.equal(defaults.timeMatchThresholdSeconds, 60);
  const legacy = normalizeSubtitleSettings({ sources: ['xunlei', 'subhd'], subhdCookie: ' legacy-cookie ' });
  assert.equal(legacy.subhdCookie, 'legacy-cookie');
  assert.equal(legacy.sourceSettings.subhd.cookie, 'legacy-cookie');
  assert.equal(legacy.sources.length, 7);
});

test('字幕文件名与 STRM 文件名保持一致并追加语言', () => {
  assert.equal(
    subtitleFileName('与王生活的男人 (2026) {tmdb-1321179}', 'zh-CN'),
    '与王生活的男人 (2026) {tmdb-1321179}.zh-CN.srt',
  );
  assert.equal(subtitleFileName('Episode S01E01', 'en-US', '.ass'), 'Episode S01E01.en-US.ass');
});

test('迅雷字幕语言标签映射到语言代码', () => {
  assert.deepEqual(languageCodesFromLabels(['简体']), ['zh-CN']);
  assert.deepEqual(languageCodesFromLabels(['繁体']), ['zh-TW']);
  assert.deepEqual(languageCodesFromLabels(['中英双语']), ['zh-CN', 'en-US']);
  assert.deepEqual(languageCodesFromLabels(['英语', '韩语']), ['en-US', 'ko-KR']);
});

test('字幕结果按语言顺序和时间吻合排序', () => {
  const ranked = rankSubtitleResults([
    { title: 'en', languages: ['en-US'], duration: 120 },
    { title: 'zh-tw', languages: ['zh-TW'], duration: 120 },
    { title: 'zh-cn-match', languages: ['zh-CN'], duration: 125 },
    { title: 'zh-cn-exact', languages: ['zh-CN'], duration: 120 },
    { title: 'zh-cn-unknown', languages: ['zh-CN'], duration: null },
    { title: 'zh-cn-miss', languages: ['zh-CN'], duration: 200 },
  ], {
    languages: ['zh-CN', 'zh-TW'],
    threshold: 60,
    targetDuration: 120,
  });
  assert.deepEqual(ranked.map((entry) => entry.title), [
    'zh-cn-exact',
    'zh-cn-match',
    'zh-cn-unknown',
    'zh-cn-miss',
    'zh-tw',
    'en',
  ]);
  assert.equal(ranked[0].timeMatched, true);
  assert.equal(ranked[0].language, 'zh-CN');
  assert.equal(ranked[2].timeMatched, null);
  assert.equal(ranked[3].timeMatched, false);
});

test('字幕候选优先 SRT、按语言和集数匹配', () => {
  const candidates = [
    { title: 'Show.S01E01.hant.ass', ext: 'ass', languages: ['zh-TW'], score: 10 },
    { title: 'Show.S01E01.chs.srt', ext: 'srt', languages: ['zh-CN'], score: 1 },
  ];
  const picked = chooseSubtitleCandidate(candidates, { language: 'zh-CN', season: 1, episode: 1 });
  assert.equal(picked.title, 'Show.S01E01.chs.srt');
  assert.equal(chooseSubtitleCandidate(candidates, { language: 'zh-CN', season: 1, episode: 2 }), null);
});

test('SubHD 搜索结果解析字幕 ID、语言和格式', () => {
  const html = `
    <div class="bg-white shadow-sm rounded-3 mb-4">
      <a href='/d/36978169'><img class="rounded-start" src="poster.webp"></a>
      <div class="float-start f16 fw-bold"><a class="link-dark align-middle" href='/a/Xn6cmb'>与王生活的男人</a></div>
      <div class="view-text text-secondary"><a href='/a/Xn6cmb'>与王生活的男人 왕과 사는 남자 (2026)</a></div>
      <div class="text-truncate py-2 f11"><span>其他来源</span><span>简体</span><span>繁体</span><span>SRT</span></div>
    </div>
  `;
  const results = parseSubhdSearchResults(html);
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'Xn6cmb');
  assert.equal(results[0].title, '与王生活的男人');
  assert.equal(results[0].ext, 'srt');
  assert.deepEqual(results[0].languages, ['zh-CN', 'zh-TW']);
});

test('字幕库使用 POST 搜索和详情，避免 GET 被防火墙拦截', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method || 'GET' });
    if (String(url).includes('/search?')) {
      return new Response('<p class="tt clearfix"><a href="//zimuku.org/subs/1.html"><b>Movie (2026)</b></a></p>', { status: 200 });
    }
    if (String(url).includes('/subs/1.html')) {
      return new Response('<table id="subtb"><tbody><tr><td><a href="/detail/2.html" title="Movie.srt"><b>Movie.srt</b></a><span class="label label-info">SRT</span><img alt="简体中文"></td></tr></tbody></table>', { status: 200 });
    }
    throw new Error(`unexpected URL ${url}`);
  };
  try {
    const settings = normalizeSubtitleSettings({
      languages: ['zh-CN'],
      sourceSettings: { zimuku: { cookie: 'PHPSESSID=test' } },
    });
    const results = await searchSubtitleSource('zimuku', {
      query: 'Movie 2026',
      item: { type: 'movie', name: 'Movie', parsed: { title: 'Movie', year: 2026 } },
      target: { season: 0, episode: 0 },
      settings,
    });
    assert.equal(results.length, 1);
    assert.equal(results[0].title, 'Movie.srt');
    assert.deepEqual(results[0].languages, ['zh-CN']);
    assert.ok(results[0].detailUrl.endsWith('/detail/2.html'));
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[1].method, 'POST');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('OpenSubtitles、Assrt、SubDL 适配器会解析字幕候选', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const target = String(url);
    if (target.includes('api.opensubtitles.com')) {
      return new Response(JSON.stringify({
        data: [{
          id: '1',
          attributes: {
            language: 'zh-cn',
            download_count: 123,
            files: [{ file_id: 99, file_name: 'Movie.chs.srt' }],
            feature_details: { title: 'Movie', year: 2026, runtime: 120 },
          },
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('api.assrt.net')) {
      return new Response(JSON.stringify({
        status: 0,
        sub: {
          subs: [{
            id: 7,
            native_name: 'Movie.chs.srt',
            videoname: 'Movie',
            lang: { desc: '简体' },
            subtype: 'srt',
            vote: 5,
          }],
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('api.subdl.com')) {
      return new Response(JSON.stringify({
        status: true,
        subtitles: [{
          name: 'Movie.chs.srt',
          language: 'ZH',
          url: '/sd/abc',
          releases: ['Movie.2026'],
          season: 0,
          episode: 0,
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error(`unexpected URL ${target}`);
  };
  try {
    const settings = normalizeSubtitleSettings({
      languages: ['zh-CN'],
      timeMatchThresholdSeconds: 60,
      sourceSettings: {
        opensubtitles: { apiKey: 'os-key' },
        assrt: { token: 'assrt-token' },
        subdl: { apiKey: 'subdl-key' },
      },
    });
    const context = {
      query: 'Movie 2026',
      item: { type: 'movie', name: 'Movie', parsed: { title: 'Movie', year: 2026 } },
      target: { season: 0, episode: 0 },
      settings,
    };
    const open = await searchSubtitleSource('opensubtitles', context);
    assert.equal(open.length, 1);
    assert.equal(open[0].source, 'opensubtitles');
    assert.equal(open[0].ext, 'srt');
    assert.deepEqual(open[0].languages, ['zh-CN']);
    assert.equal(open[0].duration, 7200);
    const assrt = await searchSubtitleSource('assrt', context);
    assert.equal(assrt.length, 1);
    assert.equal(assrt[0].source, 'assrt');
    assert.deepEqual(assrt[0].languages, ['zh-CN']);
    const subdl = await searchSubtitleSource('subdl', context);
    assert.equal(subdl.length, 1);
    assert.equal(subdl[0].source, 'subdl');
    assert.equal(subdl[0].downloadUrl, 'https://dl.subdl.com/sd/abc');
    assert.deepEqual(subdl[0].languages, ['zh-CN', 'zh-TW']);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('射手影音会通过 STRM 播放地址分段计算哈希并返回字幕', async () => {
  const realFetch = globalThis.fetch;
  const size = 30000;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target.includes('shooter.cn/api/subapi.php')) {
      assert.match(String(options.body || ''), /filehash=/);
      return new Response(JSON.stringify([{
        Desc: 'Movie.2026.chs.srt',
        Files: [{ Ext: 'srt', Link: 'https://cdn.example.test/movie.srt' }],
      }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    const range = String(options.headers?.Range || options.headers?.range || '');
    const match = range.match(/bytes=(\d+)-(\d+)/);
    assert.ok(match, '射手影音应通过 Range 读取视频片段');
    const start = Number(match[1]);
    const end = Math.min(Number(match[2]), size - 1);
    const length = end - start + 1;
    const body = Buffer.alloc(length);
    for (let index = 0; index < length; index += 1) body[index] = (start + index) % 251;
    return new Response(body, {
      status: 206,
      headers: { 'Content-Range': `bytes ${start}-${end}/${size}` },
    });
  };
  try {
    const settings = normalizeSubtitleSettings({ languages: ['zh-CN'], timeMatchThresholdSeconds: 60 });
    const results = await searchSubtitleSource('shooter', {
      query: 'Movie 2026',
      item: { type: 'movie', name: 'Movie', parsed: { title: 'Movie', year: 2026 } },
      target: { base: 'Movie', streamUrl: 'https://stream.example.test/video', season: 0, episode: 0 },
      settings,
    });
    assert.equal(results.length, 1);
    assert.equal(results[0].source, 'shooter');
    assert.equal(results[0].ext, 'srt');
    assert.deepEqual(results[0].languages, ['zh-CN']);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('迅雷字幕会按 STRM 名称写入对应语言文件', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-subtitles-'));
  const realFetch = globalThis.fetch;
  let detailRequests = 0;
  globalThis.fetch = async (url) => {
    const target = String(url);
    detailRequests += 1;
    if (target.includes('/oracle/subtitle')) {
      return new Response(JSON.stringify({
        code: 0,
        data: [{
          gcid: 'gcid-1',
          cid: 'cid-1',
          url: 'https://cdn.example.test/subtitle.srt',
          ext: 'srt',
          name: '与王生活的男人.chs.srt',
          simple_name: '简体[SRT]与王生活的男人(2026)',
          languages: ['简体'],
          score: 0,
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('1\r\n00:00:01,000 --> 00:00:02,000\r\n你好\r\n', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  };
  try {
    const base = '与王生活的男人 (2026) {tmdb-1321179}';
    const result = await downloadSubtitlesForTargets({
      item: { id: 'movie:test', name: '与王生活的男人' },
      targets: [{ base, dirAbs: root, query: '与王生活的男人 2026', year: 2026 }],
      settings: { languages: ['zh-CN'], sources: ['xunlei'] },
      logger: { info() {} },
    });
    assert.equal(result.downloaded.length, 1);
    assert.equal(result.downloaded[0].source, 'xunlei');
    assert.equal(result.downloaded[0].language, 'zh-CN');
    assert.equal(result.downloaded[0].file, path.join(root, `${base}.zh-CN.srt`));
    const content = await fs.readFile(result.downloaded[0].file, 'utf8');
    assert.match(content, /你好/);
    const beforeSkip = detailRequests;
    const skipped = await downloadSubtitlesForTargets({
      item: { id: 'movie:test', name: '与王生活的男人' },
      targets: [{ base, dirAbs: root, query: '与王生活的男人 2026', year: 2026 }],
      settings: { languages: ['zh-CN'], sources: ['xunlei'] },
      logger: { info() {} },
    });
    assert.equal(skipped.skipped.length, 1);
    assert.equal(detailRequests, beforeSkip);
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(root, { recursive: true, force: true });
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkJavCookie,
  fetchJavImage,
  JAV_SOURCE_IDS,
  normalizeJavSettings,
  parseAvsox,
  parseJav321,
  parseJavBus,
  parseJavDb,
  scrapeJav,
} from '../src/jav.js';

test('JAV 设置保留媒体库、源顺序和源地址', () => {
  const settings = normalizeJavSettings({
    libraries: ['lib1', 'lib1', ' lib2 '],
    sources: ['javdb', 'unknown', 'javbus'],
    sourceUrls: { javdb: 'https://mirror.example.com/', avsox: 'bad-url' },
    cookies: { javdb: 'uid=1; cf_clearance=abc\n' },
    timeoutSeconds: 30,
    retries: 3,
    intervalMs: 1200,
    nfo: false,
    poster: false,
    stills: false,
    thumb: false,
    posterAspect: 'pad',
    prefixes: ['mylabel', 'STARS', 'my label!'],
  });
  assert.deepEqual(settings.libraries, ['lib1', 'lib2']);
  assert.equal(settings.sources[0], 'javdb');
  assert.equal(settings.sources[1], 'javbus');
  assert.equal(settings.sources.length, JAV_SOURCE_IDS.length);
  assert.equal(settings.sourceUrls.javdb, 'https://mirror.example.com');
  assert.equal(settings.sourceUrls.avsox, 'https://avsox.click');
  assert.equal(settings.cookies.javdb, 'uid=1; cf_clearance=abc');
  assert.equal(settings.timeoutSeconds, 30);
  assert.equal(settings.retries, 3);
  assert.equal(settings.intervalMs, 1200);
  assert.equal(settings.nfo, false);
  assert.equal(settings.poster, false);
  assert.equal(settings.stills, false);
  assert.equal(settings.thumb, false);
  assert.equal(settings.posterAspect, 'pad');
  assert.deepEqual(settings.prefixes, ['MYLABEL', 'STARS']);
});

test('JAV 海报比例裁切会生成 2:3 图片', async () => {
  const sharp = (await import('sharp')).default;
  const input = await sharp({
    create: { width: 300, height: 100, channels: 3, background: { r: 180, g: 90, b: 90 } },
  }).jpeg().toBuffer();
  const { transformJavPoster } = await import('../src/jav.js');
  const result = await transformJavPoster(input, 'center');
  const metadata = await sharp(result.body).metadata();
  assert.equal(result.ext, '.jpg');
  assert.equal(metadata.width, 600);
  assert.equal(metadata.height, 900);
});

test('JavBus 详情解析标题、番号信息、演员和封面', () => {
  const html = `
    <div class="container"><h3>DASD-504 测试标题</h3>
      <div class="movie"><a class="bigImage"><img src="https://www.javbus.com/pics/cover/a.jpg"></a>
        <div class="info">
          <p><span class="header">發行日期:</span> 2024-05-24</p>
          <p><span class="header">長度:</span> 120 分鐘</p>
          <p><span class="header">導演:</span> 导演甲</p>
          <p><span class="header">製作商:</span> 片商甲</p>
          <p><span class="header">類別:</span>
            <span class="genre"><label><a href="/genre/1">剧情</a></label></span>
          </p>
          <p><span class="header">演員:</span>
            <span class="genre" onmouseover="x"><a href="/star/1">演员甲</a></span>
            <span class="genre" onmouseover="x"><a href="/star/2">演员乙</a></span>
          </p>
        </div>
      </div>
      <div id="sample-waterfall"><a class="sample-box" href="https://www.javbus.com/pics/sample.jpg"></a></div>
    </div>`;
  const result = parseJavBus(html, 'DASD-504', 'https://www.javbus.com/DASD-504');
  assert.equal(result.title, '测试标题');
  assert.equal(result.date, '2024-05-24');
  assert.equal(result.runtime, 120);
  assert.deepEqual(result.actors, ['演员甲', '演员乙']);
  assert.deepEqual(result.genres, ['剧情']);
  assert.equal(result.studio, '片商甲');
  assert.match(result.poster, /pics\/cover\/a\.jpg$/);
  assert.match(result.backdrops[0], /pics\/sample\.jpg$/);
});

test('JavDB 详情解析标题、演员、类别和封面', () => {
  const html = `
    <strong class="current-title">测试影片</strong>
    <div class="column-video-cover"><img src="https://javdb.com/cover.jpg"></div>
    <div class="panel-block"><strong>日期:</strong><span class="value">2025-01-02</span></div>
    <div class="panel-block"><strong>時長:</strong><span class="value">95</span></div>
    <div class="panel-block"><strong>片商:</strong><span class="value"><a href="/makers/1">片商乙</a></span></div>
    <div class="panel-block"><strong>導演:</strong><span class="value"><a href="/directors/1">导演乙</a></span></div>
    <div class="panel-block"><strong>評分:</strong><span class="value">4.2</span></div>
    <div class="panel-block"><strong>類別:</strong><span class="value"><a href="/tags?c1=1">剧情</a></span></div>
    <div class="panel-block"><strong>演員:</strong><span class="value"><a href="/actors/1">演员丙</a></span></div>`;
  const result = parseJavDb(html, 'ABC-123', 'https://javdb.com/v/abc');
  assert.equal(result.title, '测试影片');
  assert.equal(result.date, '2025-01-02');
  assert.equal(result.runtime, 95);
  assert.equal(result.studio, '片商乙');
  assert.equal(result.director, '导演乙');
  assert.equal(result.rating, 4.2);
  assert.deepEqual(result.genres, ['剧情']);
  assert.deepEqual(result.actors, ['演员丙']);
  assert.match(result.poster, /cover\.jpg$/);
});

test('JAV321 详情解析标题、简介、演员和封面', () => {
  const html = `
    <h3>测试影片 <small>ABC-123</small></h3>
    <meta name="description" content="这是简介">
    <img class="img-responsive" src="https://www.jav321.com/cover.jpg">
    <b>配信開始日</b>: 2024-08-09<br>
    <b>収録時間</b>: 110 分<br>
    <b>平均評価</b>: 4.5<br>
    <a href="/company/1">片商丙</a>
    <a href="/star/1">演员丁</a>
    <a href="/genre/1">剧情</a>
    <a href="/genre/2">爱情</a>`;
  const result = parseJav321(html, 'ABC-123', 'https://www.jav321.com/search');
  assert.equal(result.title, '测试影片');
  assert.equal(result.overview, '这是简介');
  assert.equal(result.date, '2024-08-09');
  assert.equal(result.runtime, 110);
  assert.equal(result.rating, 4.5);
  assert.equal(result.studio, '片商丙');
  assert.deepEqual(result.actors, ['演员丁']);
  assert.deepEqual(result.genres, ['剧情', '爱情']);
  assert.match(result.poster, /cover\.jpg$/);
});

test('JavDB 搜索会匹配番号结果并在被地区限制时切换镜像', async () => {
  const originalFetch = globalThis.fetch;
  const searches = [];
  let cookie = '';
  globalThis.fetch = async (url, options = {}) => {
    const value = String(url);
    if (value.includes('javdb.com/search')) {
      searches.push(value);
      cookie = options.headers?.Cookie || options.headers?.cookie || '';
      return new Response('Due to copyright restrictions, access to this site is prohibited in the country where your internet is located.', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    if (value.includes('javdb581.com/search')) {
      searches.push(value);
      cookie = options.headers?.Cookie || options.headers?.cookie || '';
      return new Response(`
        <div class="movie-list">
          <a href="/v/qAQv09" class="box">
            <div class="video-title"><strong>010725_100</strong> 测试影片</div>
          </a>
        </div>`, { status: 200, headers: { 'Content-Type': 'text/html' } });
    }
    if (value.includes('javdb581.com/v/qAQv09')) {
      return new Response(`
        <strong class="current-title">测试影片</strong>
        <div class="column-video-cover"><img src="https://javdb581.com/cover.jpg"></div>`, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    return new Response('', { status: 503 });
  };
  try {
    const result = await scrapeJav({
      settings: { tmdbProxyEnabled: false },
      code: '010725_100',
      sources: ['javdb'],
      jav: {
        sourceUrls: { javdb: 'https://javdb.com' },
        cookies: { javdb: 'sid=test' },
        retries: 0,
      },
    });
    assert.equal(result.source, 'javdb');
    assert.equal(result.title, '测试影片');
    assert.ok(searches.some((value) => value.includes('javdb581.com/search?q=010725_100')));
    assert.match(cookie, /sid=test/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('JavDB 只把预览图当剧照，不把站点 Logo 和广告图当图片', () => {
  const html = `
    <img class="app-banner-icon" src="https://c0.jdbstatic.com/images/logo_120x120.png">
    <strong class="current-title">测试影片</strong>
    <div class="column-video-cover"><img src="https://c0.jdbstatic.com/covers/zb/Zb5q.jpg"></div>
    <div class="tile-images preview-images">
      <a class="tile-item" href="https://c0.jdbstatic.com/covers/zb/Zb5q.jpg"><img src="https://c0.jdbstatic.com/covers/zb/Zb5q.jpg"></a>
      <a class="tile-item" href="https://c0.jdbstatic.com/samples/zb/Zb5q_l_0.jpg"><img src="https://c0.jdbstatic.com/samples/zb/Zb5q_s_0.jpg"></a>
      <a class="tile-item" href="https://c0.jdbstatic.com/samples/zb/Zb5q_l_1.jpg"><img src="https://c0.jdbstatic.com/samples/zb/Zb5q_s_1.jpg"></a>
    </div>
    <div class="ads"><img src="https://c0.jdbstatic.com/ads/1796895283.jpg"></div>
  `;
  const result = parseJavDb(html, 'ABC-123', 'https://javdb.com/v/abc');
  assert.equal(result.poster, 'https://c0.jdbstatic.com/covers/zb/Zb5q.jpg');
  assert.deepEqual(result.backdrops, [
    'https://c0.jdbstatic.com/samples/zb/Zb5q_l_0.jpg',
    'https://c0.jdbstatic.com/samples/zb/Zb5q_l_1.jpg',
  ]);
});

test('JavDB 站点占位图不会被当作封面', () => {
  const result = parseJavDb(`
    <strong class="current-title">测试影片</strong>
    <div class="column-video-cover"><img src="https://c0.jdbstatic.com/images/logo_120x120.png"></div>
  `, 'ABC-123', 'https://javdb.com/v/abc');
  assert.equal(result.poster, '');
});

test('JavDB 详情页需要登录时回退到搜索结果卡片', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('javdb581.com/search')) {
      return new Response(`
        <div class="movie-list">
          <div class="item">
            <a href="/v/other" class="box">
              <div class="video-title"><strong>HEYZO-3362</strong> 其他影片</div>
            </a>
          </div>
          <div class="item">
            <a href="/v/znxe" class="box" title="セレブ妻">
              <div class="cover"><img src="https://c0.jdbstatic.com/covers/zn/ZNXE1A.jpg" /></div>
              <div class="video-title"><strong>HEYZO-3361</strong> 测试影片</div>
              <div class="score">4.12分, 由96人評價</div>
              <div class="meta">2024-06-28</div>
            </a>
          </div>
        </div>`, { status: 200, headers: { 'Content-Type': 'text/html' } });
    }
    if (value.includes('javdb581.com/v/znxe')) {
      return new Response('<title> 登入 | JavDB </title><div>登录</div>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    return new Response('', { status: 404 });
  };
  try {
    const result = await scrapeJav({
      settings: { tmdbProxyEnabled: false },
      code: 'HEYZO-3361',
      sources: ['javdb'],
      jav: { retries: 0 },
    });
    assert.equal(result.title, '测试影片');
    assert.equal(result.date, '2024-06-28');
    assert.equal(result.rating, 4.12);
    assert.match(result.poster, /ZNXE1A\.jpg$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('JAV 自动刮削会继续尝试带封面的源', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('javbus.com/DASD-504')) {
      return new Response('<h3>测试影片</h3>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
    if (value.includes('javdb581.com/search')) {
      return new Response(`
        <div class="movie-list">
          <a href="/v/cover1" class="box">
            <div class="video-title"><strong>DASD-504</strong> 测试影片</div>
          </a>
        </div>`, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
    if (value.includes('javdb581.com/v/cover1')) {
      return new Response(`
        <strong class="current-title">测试影片</strong>
        <div class="column-video-cover"><img src="https://javdb581.com/cover.jpg"></div>`, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
    return new Response('', { status: 503 });
  };
  try {
    const result = await scrapeJav({
      settings: { tmdbProxyEnabled: false },
      code: 'DASD-504',
      sources: ['javbus', 'javdb'],
      jav: { retries: 0, intervalMs: 0 },
      preferPoster: true,
    });
    assert.equal(result.source, 'javdb');
    assert.match(result.poster, /cover\.jpg$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('JAV 图片下载失败会自动重试', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) return new Response('busy', { status: 503 });
    return new Response(Buffer.from('image-bytes'), {
      status: 200,
      headers: { 'Content-Type': 'image/jpeg' },
    });
  };
  try {
    const result = await fetchJavImage(
      'https://img.example/cover.jpg',
      { tmdbProxyEnabled: false },
      'https://www.example/page',
      { timeoutSeconds: 5 },
    );
    assert.equal(calls, 2);
    assert.equal(result.body.toString(), 'image-bytes');
    assert.equal(result.ext, '.jpg');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('JAV 多源刮削会按顺序选择可用源', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('javbus.com/DASD-504')) {
      return new Response('<h3>测试影片</h3><a class="bigImage"><img src="https://www.javbus.com/a.jpg"></a>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
    return new Response('', { status: 503, headers: { 'Content-Type': 'text/html' } });
  };
  try {
    const result = await scrapeJav({
      settings: { tmdbProxyEnabled: false },
      code: 'DASD-504',
      sources: ['javbus', 'javdb'],
    });
    assert.equal(result.source, 'javbus');
    assert.equal(result.title, '测试影片');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('JAV 刮削收到停止请求时立即取消', async () => {
  await assert.rejects(
    scrapeJav({
      settings: { tmdbProxyEnabled: false },
      code: 'DASD-504',
      sources: ['javbus'],
      shouldStop: () => true,
      onLog: () => {},
    }),
    (error) => error.code === 'jav_cancelled',
  );
});

test('JavDB Cookie 验证会识别登录状态和失效状态', async () => {
  const originalFetch = globalThis.fetch;
  let html = '<html><head><title>JavDB</title></head><body><a href="/users/profile">用户</a></body></html>';
  let status = 200;
  globalThis.fetch = async () => new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html' },
  });
  const jav = {
    sourceUrls: { javdb: 'https://javdb.example' },
    cookies: { javdb: 'cf_clearance=abc; session=xyz' },
    timeoutSeconds: 5,
  };
  try {
    const logged = await checkJavCookie({ settings: { tmdbProxyEnabled: false }, jav });
    assert.equal(logged.ok, true);
    assert.equal(logged.loggedIn, true);
    assert.equal(logged.hasCfClearance, true);

    html = '<html><head><title>JavDB</title></head><body>未登录</body></html>';
    const anonymous = await checkJavCookie({ settings: { tmdbProxyEnabled: false }, jav });
    assert.equal(anonymous.ok, true);
    assert.equal(anonymous.loggedIn, false);

    status = 403;
    const blocked = await checkJavCookie({ settings: { tmdbProxyEnabled: false }, jav });
    assert.equal(blocked.ok, false);
    assert.match(blocked.reason, /HTTP 403/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('AVSOX 详情解析演员、片商和封面', () => {
  const html = `
    <h3>测试影片 AVSOX</h3>
    <div class="movie"><img src="https://avsox.website/cover.jpg">
      <div class="avatar-box"><span>演员戊</span></div>
      <div class="avatar-box"><span>演员己</span></div>
      <span class="genre">剧情</span>
      <p>制作商: 片商丁</p>
      <span>长度: 88 分钟</span>
      <span>发行时间: 2023-03-04</span>
    </div>`;
  const result = parseAvsox(html, 'XYZ-001', 'https://avsox.website/cn/movie/x');
  assert.equal(result.title, '测试影片 AVSOX');
  assert.deepEqual(result.actors, ['演员戊', '演员己']);
  assert.deepEqual(result.genres, ['剧情']);
  assert.equal(result.studio, '片商丁');
  assert.equal(result.runtime, 88);
  assert.equal(result.date, '2023-03-04');
  assert.match(result.poster, /cover\.jpg$/);
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApplication } from '../src/server.js';

const realFetch = globalThis.fetch;

function headerValue(headers, name) {
  const wanted = String(name).toLowerCase();
  const key = Object.keys(headers || {}).find((item) => item.toLowerCase() === wanted);
  return key ? headers[key] : '';
}

function jwt(payload) {
  return `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;
}

function mock115() {
  mock115.userCalls = 0;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target.includes('appversion.115.com')) {
      return new Response(JSON.stringify({ data: { win: { version_code: '36.0.1' }, android: { version_code: '39.1.1' } } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (target.includes('my.115.com')) {
      mock115.userCalls += 1;
      const cookie = String(options.headers?.Cookie || '');
      const second = /UID=2(?:;|$)/.test(cookie);
      return new Response(JSON.stringify({
        state: true,
        data: {
          user_id: second ? '1002' : '1001',
          user_name: second ? '账号二' : '账号一',
          vip: second ? 0 : 1,
          vip_level: second ? 0 : 2,
          expire: second ? 0 : 1893456000,
          forever: 0,
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('webapi.115.com/user/space')) {
      return new Response(JSON.stringify({
        state: true,
        data: {
          all_total: { size: '1000000000' },
          all_use: { size: '250000000' },
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return realFetch(url, options);
  };
}

function mock123() {
  mock123.tokenCalls = 0;
  mock123.userCalls = 0;
  mock123.listCalls = 0;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target.includes('open-api.123pan.com/api/v1/access_token')) {
      mock123.tokenCalls += 1;
      return new Response(JSON.stringify({
        code: 0,
        data: {
          accessToken: 'token-123-test',
          expiredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('open-api.123pan.com/api/v1/user/info')) {
      mock123.userCalls += 1;
      assert.equal(options.headers.Authorization, 'Bearer token-123-test');
      return new Response(JSON.stringify({
        code: 0,
        data: {
          uid: 778899,
          nickname: '123 测试用户',
          spaceUsed: 1000,
          spacePermanent: 4000,
          spaceTemp: 500,
          vip: true,
          vipInfo: [{ vipLevel: 1, vipLabel: 'VIP' }],
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('open-api.123pan.com/api/v1/file/list')) {
      mock123.listCalls += 1;
      assert.equal(options.headers.Authorization, 'Bearer token-123-test');
      return new Response(JSON.stringify({
        code: 0,
        data: {
          total: 2,
          fileList: [
            {
              fileID: 201,
              filename: 'Movies',
              type: 1,
              size: 0,
              parentFileID: 0,
              trashed: 0,
              updateAt: '2024-11-08 16:33:50',
            },
            {
              fileID: 2020,
              filename: 'movie.mkv',
              type: 0,
              size: 2048,
              parentFileID: 0,
              trashed: 0,
              updateAt: '2024-11-09 16:33:50',
            },
          ],
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('open-api.123pan.com/api/v1/file/download_info')) {
      assert.equal(options.headers.Authorization, 'Bearer token-123-test');
      return new Response(JSON.stringify({
        code: 0,
        data: { downloadUrl: 'https://download.123pan.example/video/2020?sign=1' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.startsWith('https://download.123pan.example/video/2020')) {
      if (String(options.headers?.Range || '') === 'bytes=0-3') {
        return new Response('0123', {
          status: 206,
          headers: {
            'Content-Type': 'video/mp4',
            'Content-Range': 'bytes 0-3/10',
            'Content-Length': '4',
          },
        });
      }
      return new Response('0123456789', {
        status: 200,
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': '10',
        },
      });
    }
    return realFetch(url, options);
  };
}

function mockGuangya() {
  mockGuangya.smsCalls = 0;
  mockGuangya.playSmsCalls = 0;
  mockGuangya.listCalls = 0;
  mockGuangya.limitLarge = false;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    const clientId = headerValue(options.headers, 'x-client-id');
    const isPlayClient = clientId === 'atcFkeidp8ndm9yC';
    if (isPlayClient && target.includes('account.guangyapan.com/v1/shield/captcha/init')) {
      assert.ok(headerValue(options.headers, 'x-device-id'));
      return new Response(JSON.stringify({ captcha_token: 'guangya-play-captcha' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (isPlayClient && target.includes('account.guangyapan.com/v1/auth/verification') && !target.endsWith('/verify')) {
      mockGuangya.playSmsCalls += 1;
      assert.equal(headerValue(options.headers, 'x-captcha-token'), 'guangya-play-captcha');
      const body = JSON.parse(String(options.body || '{}'));
      assert.equal(body.usage, 'SIGN_IN');
      assert.equal(body.selected_channel, 'VERIFICATION_PHONE');
      return new Response(JSON.stringify({
        verification_id: 'guangya-play-verification',
        is_user: true,
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (isPlayClient && target.includes('account.guangyapan.com/v1/auth/verification/verify')) {
      return new Response(JSON.stringify({ verification_token: 'guangya-play-verify-token' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (isPlayClient && target.includes('account.guangyapan.com/v1/auth/signin')) {
      return new Response(JSON.stringify({
        access_token: jwt({ sub: 'guangya-user', exp: Math.floor(Date.now() / 1000) + 3600 }),
        refresh_token: 'guangya-play-refresh',
        expires_in: 3600,
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('account.guangyapan.com/v1/shield/captcha/init')) {
      return new Response(JSON.stringify({ data: { captcha_token: 'guangya-captcha' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (target.includes('account.guangyapan.com/v1/auth/verification') && !target.endsWith('/verify')) {
      mockGuangya.smsCalls += 1;
      assert.equal(options.headers['X-Captcha-Token'], 'guangya-captcha');
      assert.equal(JSON.parse(String(options.body || '{}')).phone_number, '+86 13800138000');
      return new Response(JSON.stringify({ data: { verification_id: 'guangya-verification' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (target.includes('account.guangyapan.com/v1/auth/verification/verify')) {
      return new Response(JSON.stringify({ data: { verification_token: 'guangya-verify-token' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (target.includes('account.guangyapan.com/v1/auth/signin')) {
      return new Response(JSON.stringify({
        data: {
          access_token: 'guangya-access',
          refresh_token: 'guangya-refresh',
          expires_in: 3600,
          sub: 'guangya-user',
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('account.guangyapan.com/v1/user/me')) {
      assert.equal(options.headers.Authorization, 'Bearer guangya-access');
      return new Response(JSON.stringify({ sub: 'guangya-user' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (target.includes('api.guangyapan.com/nd.bizassets.s/v1/get_assets')) {
      assert.equal(options.headers.Authorization, 'Bearer guangya-access');
      return new Response(JSON.stringify({
        code: 0,
        msg: 'success',
        data: { totalSpaceSize: 5000, usedSpaceSize: 1100 },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('api.guangyapan.com/userres/v1/file/get_file_list')) {
      mockGuangya.listCalls += 1;
      const body = JSON.parse(String(options.body || '{}'));
      assert.equal(body.parentId, '');
      assert.equal(options.headers.Authorization, 'Bearer guangya-access');
      return new Response(JSON.stringify({
        code: 0,
        msg: 'success',
        data: {
          total: 2,
          list: [
            {
              fileId: 'gyp-folder-1',
              parentId: '',
              fileName: 'Movies',
              fileSize: 0,
              resType: 2,
              utime: 1700000000,
            },
            {
              fileId: 'gyp-file-2020',
              parentId: 'gyp-folder-1',
              fileName: 'movie.mkv',
              fileSize: 2048,
              resType: 1,
              utime: 1700000001,
            },
          ],
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('api.guangyapan.com/nd.bizuserres.s/v1/get_res_download_url')) {
      assert.equal(options.headers.Authorization, 'Bearer guangya-access');
      if (mockGuangya.limitLarge) {
        return new Response(JSON.stringify({
          code: 254,
          msg: '网页端非会员下载文件大小超过限制，请开通会员或使用客户端下载',
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({
        code: 0,
        msg: 'success',
        data: { signedURL: 'https://download.guangya.example/video?sig=1' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.includes('api.guangyapan.com/userres/v1/get_res_download_url')) {
      assert.equal(headerValue(options.headers, 'dt'), '13');
      assert.match(String(options.headers.Authorization || ''), /^Bearer header\./);
      return new Response(JSON.stringify({
        code: 0,
        msg: 'success',
        data: { signedURL: 'https://download.guangya.example/video?sig=client' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (target.startsWith('https://download.guangya.example/video')) {
      if (String(options.headers?.Range || '') === 'bytes=0-3') {
        return new Response('0123', {
          status: 206,
          headers: {
            'Content-Type': 'video/mp4',
            'Content-Range': 'bytes 0-3/10',
            'Content-Length': '4',
          },
        });
      }
      return new Response('0123456789', {
        status: 200,
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': '10',
        },
      });
    }
    return realFetch(url, options);
  };
}

async function makeApp() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-accounts-'));
  const app = createApplication({
    config: {
      version: 'test',
      port: 0,
      host: '127.0.0.1',
      dataDir: path.join(root, 'data'),
      strmDir: path.join(root, 'strm'),
      password: '',
      trustProxy: false,
      nodeEnv: 'test',
      publicDir: path.resolve('public'),
    },
    logger: { info() {}, warn() {}, error() {} },
  });
  const runtime = await app.start();
  return {
    app,
    root,
    base: `http://127.0.0.1:${runtime.server.address().port}`,
    async close() {
      await app.stop();
      await fs.rm(root, { recursive: true, force: true });
    },
  };
}

function json(body) {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

test('账号自动刷新受 5 分钟冷却保护', async () => {
  mock115();
  const ctx = await makeApp();
  try {
    const created = await (await fetch(`${ctx.base}/api/accounts`, json({
      name: '主账号',
      cookie: 'UID=1; CID=2; SEID=3; KID=4',
    }))).json();
    const id = created.account.id;
    const afterCreate = mock115.userCalls;
    await fetch(`${ctx.base}/api/accounts/${id}/refresh?auto=1`, { method: 'POST' });
    assert.equal(mock115.userCalls, afterCreate);
    await fetch(`${ctx.base}/api/accounts/${id}/refresh`, { method: 'POST' });
    assert.equal(mock115.userCalls, afterCreate + 1);
  } finally {
    await ctx.close();
  }
});

test('可以添加多个 115 账号并保存容量、会员信息', async () => {
  mock115();
  const ctx = await makeApp();
  try {
    const empty = await (await fetch(`${ctx.base}/api/accounts`)).json();
    assert.deepEqual(empty.accounts, []);

    const first = await fetch(`${ctx.base}/api/accounts`, json({
      name: '主账号',
      cookie: 'UID=1; CID=2; SEID=3; KID=4',
    }));
    assert.equal(first.status, 201);
    const firstData = await first.json();
    assert.equal(firstData.account.name, '主账号');
    assert.equal(firstData.account.userName, '账号一');
    assert.equal(firstData.account.userId, '1001');
    assert.equal(firstData.account.vip, true);
    assert.equal(firstData.account.vipExpireAt, new Date(1893456000 * 1000).toISOString());
    assert.equal(firstData.account.spaceTotal, 1000000000);
    assert.equal(firstData.account.spaceUsed, 250000000);
    assert.equal(firstData.account.spacePercent, 25);
    assert.equal(firstData.account.active, true);
    assert.equal(firstData.account.cookie, undefined);

    const second = await fetch(`${ctx.base}/api/accounts`, json({
      name: '小号',
      cookie: 'UID=2; CID=5; SEID=6; KID=7',
    }));
    assert.equal(second.status, 201);
    const secondData = await second.json();
    assert.equal(secondData.accounts.length, 2);
    assert.equal(secondData.account.userName, '账号二');
    assert.equal(secondData.account.vip, false);

    const activate = await fetch(`${ctx.base}/api/accounts/${secondData.account.id}/active`, { method: 'POST' });
    assert.equal(activate.status, 200);
    const activated = await activate.json();
    assert.equal(activated.account.active, true);
    const overview = await (await fetch(`${ctx.base}/api/overview`)).json();
    assert.equal(overview.account.userName, '账号二');

    const library = await fetch(`${ctx.base}/api/libraries`, json({
      name: '电影',
      localDir: 'Movies',
      accountId: secondData.account.id,
      remoteCid: '123',
      remotePath: '电影',
    }));
    assert.equal(library.status, 201);
    const libraryData = await library.json();
    assert.equal(libraryData.library.accountId, secondData.account.id);
    assert.equal(libraryData.library.accountName, '小号');

    const blocked = await fetch(`${ctx.base}/api/accounts/${secondData.account.id}`, { method: 'DELETE' });
    assert.equal(blocked.status, 409);
    assert.match((await blocked.json()).error, /媒体库/);

    const renamed = await fetch(`${ctx.base}/api/accounts/${secondData.account.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '小号改名' }),
    });
    assert.equal(renamed.status, 200);
    assert.equal((await renamed.json()).account.name, '小号改名');

    const deleted = await fetch(`${ctx.base}/api/accounts/${firstData.account.id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    const after = await (await fetch(`${ctx.base}/api/accounts`)).json();
    assert.equal(after.accounts.length, 1);
  } finally {
    globalThis.fetch = realFetch;
    await ctx.close();
  }
});

test('可以添加 123 云盘账号并浏览其目录', async () => {
  mock123();
  const ctx = await makeApp();
  try {
    const response = await fetch(`${ctx.base}/api/accounts`, json({
      provider: '123',
      name: '123 主账号',
      clientId: 'client-id-123',
      clientSecret: 'client-secret-123',
    }));
    assert.equal(response.status, 201);
    const data = await response.json();
    assert.equal(data.account.provider, '123');
    assert.equal(data.account.name, '123 主账号');
    assert.equal(data.account.userName, '123 测试用户');
    assert.equal(data.account.userId, '778899');
    assert.equal(data.account.spaceTotal, 4500);
    assert.equal(data.account.spaceUsed, 1000);
    assert.equal(data.account.connected, true);
    assert.equal(data.account.clientId, 'client-id-123');
    assert.equal(data.account.hasClientSecret, true);
    assert.equal(data.account.clientSecret, undefined);
    assert.equal(data.account.accessToken, undefined);
    assert.equal(data.account.active, true);
    assert.equal(mock123.tokenCalls, 1);
    assert.equal(mock123.userCalls, 1);

    const overview = await (await fetch(`${ctx.base}/api/overview`)).json();
    assert.equal(overview.account.provider, '123');
    assert.equal(overview.account.connected, true);

    const page = await fetch(`${ctx.base}/api/115/browse?cid=0&limit=100&sort=name&order=asc`);
    assert.equal(page.status, 200);
    const listed = await page.json();
    assert.equal(mock123.listCalls, 1);
    assert.equal(listed.items.length, 2);
    assert.equal(listed.items[0].name, 'Movies');
    assert.equal(listed.items[0].isDir, true);
    assert.equal(listed.items[1].name, 'movie.mkv');
    assert.equal(listed.items[1].pickCode, '2020');

    const settingsData = await (await fetch(`${ctx.base}/api/settings`)).json();
    const play = await fetch(
      `${ctx.base}/api/play/proxy/2020/movie.mkv?token=${encodeURIComponent(settingsData.settings.streamToken)}&account=${encodeURIComponent(data.account.id)}`,
      { headers: { Range: 'bytes=0-3' } },
    );
    assert.equal(play.status, 206);
    assert.equal(play.headers.get('content-range'), 'bytes 0-3/10');
    assert.equal(await play.text(), '0123');
  } finally {
    globalThis.fetch = realFetch;
    await ctx.close();
  }
});

test('光鸭非会员大文件播放可通过客户端通道启用', async () => {
  mockGuangya();
  mockGuangya.limitLarge = true;
  const ctx = await makeApp();
  try {
    const sent = await (await fetch(`${ctx.base}/api/accounts/guangya/sms/send`, json({
      name: '光鸭大文件测试',
      phoneNumber: '13800138000',
    }))).json();
    const added = await (await fetch(`${ctx.base}/api/accounts/guangya/sms/complete`, json({
      id: sent.id,
      code: '123456',
      name: '光鸭大文件测试',
    }))).json();
    assert.equal(added.account.hasClientAccessToken, false);
    assert.equal(added.account.hasClientRefreshToken, false);
    assert.ok(added.account.checkedAt);

    const settingsData = await (await fetch(`${ctx.base}/api/settings`)).json();
    const playUrl = `${ctx.base}/api/play/proxy/${encodeURIComponent('gyp-file-2020')}/movie.mkv?token=${encodeURIComponent(settingsData.settings.streamToken)}&account=${encodeURIComponent(added.account.id)}`;
    const failed = await fetch(playUrl, { headers: { Range: 'bytes=0-3' } });
    assert.equal(failed.status, 502);
    assert.match(await failed.text(), /启用大文件播放/);

    const playSms = await fetch(`${ctx.base}/api/accounts/guangya/play/sms/send`, json({
      accountId: added.account.id,
    }));
    assert.equal(playSms.status, 200);
    const playSent = await playSms.json();
    assert.ok(playSent.id);
    assert.equal(mockGuangya.playSmsCalls, 1);

    const enabledResponse = await fetch(`${ctx.base}/api/accounts/guangya/play/sms/complete`, json({
      id: playSent.id,
      code: '123456',
    }));
    assert.equal(enabledResponse.status, 200);
    const enabled = await enabledResponse.json();
    assert.equal(enabled.account.hasClientAccessToken, true);
    assert.equal(enabled.account.hasClientRefreshToken, true);
    assert.equal(enabled.account.clientAccessToken, undefined);
    assert.equal(enabled.account.clientRefreshToken, undefined);
    assert.ok(enabled.account.checkedAt);

    const played = await fetch(playUrl, { headers: { Range: 'bytes=0-3' } });
    assert.equal(played.status, 206);
    assert.equal(played.headers.get('content-range'), 'bytes 0-3/10');
    assert.equal(await played.text(), '0123');
  } finally {
    globalThis.fetch = realFetch;
    await ctx.close();
  }
});

test('跨盘传输接口会创建并记录失败任务', async () => {
  mockGuangya();
  const ctx = await makeApp();
  try {
    ctx.app.store.upsertAccount({
      id: 'abcdef123456',
      provider: 'guangya',
      name: '源光鸭',
      accessToken: 'guangya-access',
      refreshToken: 'guangya-refresh',
      phoneNumber: '+86 13800138000',
      userId: 'guangya-user',
      userName: '光鸭用户',
      connected: true,
      checkedAt: new Date().toISOString(),
    });
    ctx.app.store.upsertAccount({
      id: 'abcdef123457',
      provider: '115',
      name: '目标 115',
      cookie: 'UID=1001; CID=abc; SEID=def',
      userId: '1001',
      userName: '115 用户',
      connected: true,
      checkedAt: new Date().toISOString(),
    });
    const created = await fetch(`${ctx.base}/api/transfers`, json({
      sourceAccountId: 'abcdef123456',
      targetAccountId: 'abcdef123457',
      sourceCid: '0',
      targetCid: '0',
      ids: ['missing-file'],
      mode: 'copy',
      sourcePath: '电影',
      targetPath: '归档',
    }));
    assert.equal(created.status, 202);
    const createdData = await created.json();
    assert.ok(createdData.job.id);

    let job = null;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      const response = await fetch(`${ctx.base}/api/transfers/${createdData.job.id}`);
      job = (await response.json()).job;
      if (['done', 'failed'].includes(job.status)) break;
    }
    assert.equal(job.status, 'failed');
    assert.match(job.error, /源文件不存在/);
    const listed = await (await fetch(`${ctx.base}/api/transfers`)).json();
    assert.equal(listed.jobs.length, 1);
    assert.equal(listed.jobs[0].id, job.id);
    assert.equal(listed.activeCount, 0);
  } finally {
    globalThis.fetch = realFetch;
    await ctx.close();
  }
});

test('光鸭云盘短信登录、浏览和播放', async () => {
  mockGuangya();
  const ctx = await makeApp();
  try {
    const sentResponse = await fetch(`${ctx.base}/api/accounts/guangya/sms/send`, json({
      name: '光鸭主账号',
      phoneNumber: '13800138000',
    }));
    assert.equal(sentResponse.status, 200);
    const sent = await sentResponse.json();
    assert.ok(sent.id);
    assert.equal(sent.phoneNumber, '+86 13800138000');
    assert.equal(mockGuangya.smsCalls, 1);

    const completeResponse = await fetch(`${ctx.base}/api/accounts/guangya/sms/complete`, json({
      id: sent.id,
      code: '123456',
      name: '光鸭主账号',
    }));
    assert.equal(completeResponse.status, 201);
    const completed = await completeResponse.json();
    assert.equal(completed.account.provider, 'guangya');
    assert.equal(completed.account.name, '光鸭主账号');
    assert.equal(completed.account.userName, '+86 13800138000');
    assert.equal(completed.account.userId, 'guangya-user');
    assert.equal(completed.account.phoneNumber, '+86 13800138000');
    assert.equal(completed.account.spaceTotal, 5000);
    assert.equal(completed.account.spaceUsed, 1100);
    assert.equal(completed.account.connected, true);
    assert.equal(completed.account.hasAccessToken, true);
    assert.equal(completed.account.hasRefreshToken, true);
    assert.equal(completed.account.accessToken, undefined);
    assert.equal(completed.account.refreshToken, undefined);
    assert.equal(completed.account.active, true);

    const overview = await (await fetch(`${ctx.base}/api/overview`)).json();
    assert.equal(overview.account.provider, 'guangya');
    assert.equal(overview.account.connected, true);

    const page = await (await fetch(`${ctx.base}/api/115/browse?cid=0&limit=100&sort=name&order=asc`)).json();
    assert.equal(mockGuangya.listCalls, 1);
    assert.equal(page.items.length, 2);
    assert.equal(page.items[0].name, 'Movies');
    assert.equal(page.items[0].isDir, true);
    assert.equal(page.items[0].pickCode, 'gyp-folder-1');
    assert.equal(page.items[1].name, 'movie.mkv');
    assert.equal(page.items[1].pickCode, 'gyp-file-2020');

    const settingsData = await (await fetch(`${ctx.base}/api/settings`)).json();
    const play = await fetch(
      `${ctx.base}/api/play/proxy/${encodeURIComponent('gyp-file-2020')}/movie.mkv?token=${encodeURIComponent(settingsData.settings.streamToken)}&account=${encodeURIComponent(completed.account.id)}`,
      { headers: { Range: 'bytes=0-3' } },
    );
    assert.equal(play.status, 206);
    assert.equal(play.headers.get('content-range'), 'bytes 0-3/10');
    assert.equal(await play.text(), '0123');
  } finally {
    globalThis.fetch = realFetch;
    await ctx.close();
  }
});

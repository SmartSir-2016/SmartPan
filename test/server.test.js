import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApplication } from '../src/server.js';

async function makeApp(password = '', overrides = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-server-'));
  const config = {
    version: '0.1.0-test',
    port: 0,
    host: '127.0.0.1',
    dataDir: path.join(root, 'data'),
    strmDir: path.join(root, 'strm'),
    password,
    trustProxy: false,
    nodeEnv: 'test',
    publicDir: path.resolve('public'),
    ...overrides,
  };
  const app = createApplication({ config, logger: { info() {}, error() {}, warn() {} } });
  const runtime = await app.start();
  const address = runtime.server.address();
  return {
    app,
    root,
    base: `http://127.0.0.1:${address.port}`,
    async close() {
      await app.stop();
      await fs.rm(root, { recursive: true, force: true });
    },
  };
}

test('健康检查、静态页面和概览接口可用', async () => {
  const ctx = await makeApp();
  try {
    const health = await fetch(`${ctx.base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).ok, true);

    const page = await fetch(`${ctx.base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /SmartPan/);
    assert.match(page.headers.get('content-security-policy') || '', /img-src[^;]*blob:/);

    const overview = await fetch(`${ctx.base}/api/overview`);
    assert.equal(overview.status, 200);
    const data = await overview.json();
    assert.equal(data.stats.libraries, 0);
    assert.equal(data.account.connected, false);

    const play = await fetch(`${ctx.base}/api/play/proxy/abcd/foo.mkv?token=bad`);
    assert.equal(play.status, 403);
  } finally {
    await ctx.close();
  }
});

test('OMDb API Key 会保存并通过设置接口返回', async () => {
  const ctx = await makeApp();
  try {
    const saved = await fetch(`${ctx.base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ omdbApiKey: '  omdb-test-key  ' }),
    });
    assert.equal(saved.status, 200);
    const savedData = await saved.json();
    assert.equal(savedData.settings.omdbApiKey, 'omdb-test-key');

    const loaded = await fetch(`${ctx.base}/api/settings`);
    assert.equal(loaded.status, 200);
    const loadedData = await loaded.json();
    assert.equal(loadedData.settings.omdbApiKey, 'omdb-test-key');
  } finally {
    await ctx.close();
  }
});

test('默认管理登录为 smartpan / smartpan，并可在设置中修改', async () => {
  const ctx = await makeApp('', { authRequired: true });
  try {
    const session = await (await fetch(`${ctx.base}/api/session`)).json();
    assert.equal(session.authRequired, true);
    assert.equal(session.authenticated, false);
    assert.equal(session.username, 'smartpan');
    assert.equal(session.defaultCredentials, true);

    const login = await fetch(`${ctx.base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'smartpan', password: 'smartpan' }),
    });
    assert.equal(login.status, 200);
    let cookie = login.headers.getSetCookie()[0].split(';')[0];

    const current = await (await fetch(`${ctx.base}/api/settings`, {
      headers: { Cookie: cookie },
    })).json();
    assert.equal(current.settings.authUsername, 'smartpan');
    assert.equal(current.settings.authDefault, true);
    const oldCookie = cookie;

    const changed = await fetch(`${ctx.base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        authUsername: 'admin',
        authPassword: 'new-password',
        authPasswordConfirm: 'new-password',
      }),
    });
    assert.equal(changed.status, 200);
    const changedCookie = changed.headers.getSetCookie?.()[0]?.split(';')[0];
    if (changedCookie) cookie = changedCookie;
    const changedData = await changed.json();
    assert.equal(changedData.settings.authUsername, 'admin');
    assert.equal(changedData.settings.authDefault, false);
    assert.equal(ctx.app.store.state.auth.username, 'admin');
    assert.notEqual(ctx.app.store.state.auth.passwordHash, 'new-password');

    const staleSession = await fetch(`${ctx.base}/api/settings`, {
      headers: { Cookie: oldCookie },
    });
    assert.equal(staleSession.status, 401);

    const oldPassword = await fetch(`${ctx.base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'smartpan', password: 'smartpan' }),
    });
    assert.equal(oldPassword.status, 401);
    const newPassword = await fetch(`${ctx.base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'new-password' }),
    });
    assert.equal(newPassword.status, 200);
  } finally {
    await ctx.close();
  }
});

test('运行日志支持数据刮削分类和清理', async () => {
  const ctx = await makeApp();
  try {
    ctx.app.logs.info('posterwall', '测试数据刮削', { detail: 'TMDB / JAV / 字幕下载' });
    const filtered = await (await fetch(`${ctx.base}/api/logs?types=posterwall&type=posterwall`)).json();
    assert.ok(filtered.logs.some((entry) => entry.message === '测试数据刮削'));

    const cleared = await fetch(`${ctx.base}/api/logs/clear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ types: ['posterwall'] }),
    });
    assert.equal(cleared.status, 200);
    const after = await (await fetch(`${ctx.base}/api/logs?types=posterwall&type=posterwall`)).json();
    assert.equal(after.logs.length, 0);
  } finally {
    await ctx.close();
  }
});

test('删除挂载点会同步删除 mounts 下的对应文件夹', async () => {
  const ctx = await makeApp();
  try {
    const mountRoot = path.join(ctx.root, 'mounts');
    const pointDir = path.join(mountRoot, '光鸭测试');
    await fs.mkdir(pointDir, { recursive: true });
    await fs.writeFile(path.join(pointDir, 'sample.txt'), 'sample');
    ctx.app.store.mutate((state) => {
      state.mounts.root = mountRoot;
      state.mounts.points = [{
        id: 'a1b2c3',
        name: '光鸭测试',
        accountId: '',
        remotePath: '',
        mountPath: pointDir,
        autoStart: false,
        createdAt: new Date().toISOString(),
      }];
    });

    const deleted = await fetch(`${ctx.base}/api/mounts/a1b2c3`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    await assert.rejects(fs.access(pointDir));
    assert.equal(ctx.app.store.state.mounts.points.length, 0);
  } finally {
    await ctx.close();
  }
});

test('未登录时 API 受保护，登录后可访问', async () => {
  const ctx = await makeApp('secret-password');
  try {
    const session = await fetch(`${ctx.base}/api/session`);
    const sessionData = await session.json();
    assert.equal(sessionData.authRequired, true);
    assert.equal(sessionData.authenticated, false);

    const denied = await fetch(`${ctx.base}/api/overview`);
    assert.equal(denied.status, 401);

    const bad = await fetch(`${ctx.base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong' }),
    });
    assert.equal(bad.status, 401);

    const login = await fetch(`${ctx.base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'secret-password' }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.getSetCookie()[0].split(';')[0];

    const allowed = await fetch(`${ctx.base}/api/overview`, {
      headers: { Cookie: cookie },
    });
    assert.equal(allowed.status, 200);

    const stillPublic = await fetch(`${ctx.base}/api/health`);
    assert.equal(stillPublic.status, 200);
  } finally {
    await ctx.close();
  }
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApplication } from '../src/server.js';

async function makeApp() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-targets-'));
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

test('定时整理目录可保存、更新、删除', async () => {
  const ctx = await makeApp();
  try {
    const created = await fetch(`${ctx.base}/api/organize/targets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '电影目录',
        cid: '123',
        path: '电影',
        enabled: true,
        allowAI: true,
        autoApply: true,
        schedule: { mode: 'interval', intervalMinutes: 60 },
      }),
    });
    assert.equal(created.status, 201);
    const data = await created.json();
    assert.ok(data.target.id);
    assert.ok(data.target.nextRunAt);

    const list = await (await fetch(`${ctx.base}/api/organize/targets`)).json();
    assert.equal(list.targets.length, 1);

    const updated = await fetch(`${ctx.base}/api/organize/targets/${data.target.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(updated.status, 200);
    const updatedData = await updated.json();
    assert.equal(updatedData.target.enabled, false);
    assert.equal(updatedData.target.nextRunAt, null);

    const deleted = await fetch(`${ctx.base}/api/organize/targets/${data.target.id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    const after = await (await fetch(`${ctx.base}/api/organize/targets`)).json();
    assert.equal(after.targets.length, 0);
  } finally {
    await ctx.close();
  }
});

test('定时整理目录按添加时间倒序排列', async () => {
  const ctx = await makeApp();
  const create = async (name) => {
    const response = await fetch(`${ctx.base}/api/organize/targets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        cid: '123',
        path: name,
        schedule: { mode: 'interval', intervalMinutes: 60 },
      }),
    });
    assert.equal(response.status, 201);
    return (await response.json()).target;
  };
  try {
    const first = await create('先添加');
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = await create('后添加');
    const list = await (await fetch(`${ctx.base}/api/organize/targets`)).json();
    assert.deepEqual(list.targets.map((item) => item.id), [second.id, first.id]);
  } finally {
    await ctx.close();
  }
});

test('整理目录每次最多数量支持到 120', async () => {
  const ctx = await makeApp();
  try {
    const accepted = await fetch(`${ctx.base}/api/organize/targets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '批量整理',
        cid: '123',
        path: '批量整理',
        batchSize: 120,
        schedule: { mode: 'interval', intervalMinutes: 60 },
      }),
    });
    assert.equal(accepted.status, 201);
    assert.equal((await accepted.json()).target.batchSize, 120);
    const rejected = await fetch(`${ctx.base}/api/organize/targets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '超出批量',
        cid: '123',
        path: '超出批量',
        batchSize: 121,
        schedule: { mode: 'interval', intervalMinutes: 60 },
      }),
    });
    assert.equal(rejected.status, 400);
  } finally {
    await ctx.close();
  }
});

test('运行日志可读取和清空', async () => {
  const ctx = await makeApp();
  try {
    ctx.app.logs.info('system', '测试日志', { detail: 'hello' });
    const data = await (await fetch(`${ctx.base}/api/logs?limit=10`)).json();
    assert.ok(data.logs.some((entry) => entry.message === '测试日志'));

    const cleared = await fetch(`${ctx.base}/api/logs/clear`, { method: 'POST' });
    assert.equal(cleared.status, 200);
    const after = await (await fetch(`${ctx.base}/api/logs?limit=10`)).json();
    assert.equal(after.logs.length, 0);
  } finally {
    await ctx.close();
  }
});

test('日志可以按类型清空和筛选', async () => {
  const ctx = await makeApp();
  try {
    ctx.app.logs.info('sync', '同步日志');
    ctx.app.logs.info('organize', '整理日志');
    const onlySync = await (await fetch(`${ctx.base}/api/logs?types=sync,system`)).json();
    assert.ok(onlySync.logs.some((entry) => entry.message === '同步日志'));
    assert.ok(!onlySync.logs.some((entry) => entry.message === '整理日志'));

    await fetch(`${ctx.base}/api/logs/clear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'organize' }),
    });
    const after = await (await fetch(`${ctx.base}/api/logs?limit=10`)).json();
    assert.ok(!after.logs.some((entry) => entry.message === '整理日志'));
    assert.ok(after.logs.some((entry) => entry.message === '同步日志'));
  } finally {
    await ctx.close();
  }
});

test('TMDB 海报通过服务端图片代理返回', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const imageServer = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'image/png' });
    res.end(png);
  });
  await new Promise((resolve) => imageServer.listen(0, '127.0.0.1', resolve));
  const ctx = await makeApp();
  try {
    ctx.app.store.mutate((state) => {
      state.settings.tmdbImageBase = `http://127.0.0.1:${imageServer.address().port}`;
    });
    const response = await fetch(`${ctx.base}/api/tmdb/image?path=${encodeURIComponent('/t/p/w200/a.png')}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/png');
    const body = Buffer.from(await response.arrayBuffer());
    assert.deepEqual(body, png);
  } finally {
    await ctx.close();
    await new Promise((resolve) => imageServer.close(resolve));
  }
});

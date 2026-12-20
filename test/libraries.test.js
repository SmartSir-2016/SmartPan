import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApplication } from '../src/server.js';

async function makeApp() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-libraries-'));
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

test('新建媒体库默认播放模式为 302 直链', async () => {
  const ctx = await makeApp();
  try {
    const response = await fetch(`${ctx.base}/api/libraries`, json({
      name: '默认302',
      remoteCid: '123',
      remotePath: '电影',
      localDir: 'DefaultRedirect',
    }));
    assert.equal(response.status, 201);
    const library = (await response.json()).library;
    assert.equal(library.playMode, 'redirect');
    assert.equal(library.minVideoSize, 1);
    assert.equal(library.minVideoSizeUnit, 'MB');
  } finally {
    await ctx.close();
  }
});

test('媒体库可保存新增字段并读取独立的生成日志', async () => {
  const ctx = await makeApp();
  try {
    const created = await fetch(`${ctx.base}/api/libraries`, json({
      name: '电影',
      group: '电影',
      remoteCid: '123',
      remotePath: '电影/欧美',
      localDir: 'Movies',
      playMode: 'redirect',
      scanMode: 'rebuild',
      requestIntervalMs: 500,
      minVideoSize: 512,
      minVideoSizeUnit: 'KB',
      extensions: 'mkv, mp4',
      excludeDirKeywords: 'sample，预告',
      excludeFileKeywords: 'trailer, 花絮',
      schedule: { mode: 'daily', time: '03:30', weekdays: [1] },
      deleteOrphans: false,
      includeHidden: true,
    }));
    assert.equal(created.status, 201);
    const library = (await created.json()).library;
    assert.equal(library.group, '电影');
    assert.equal(library.scanMode, 'rebuild');
    assert.equal(library.requestIntervalMs, 500);
    assert.equal(library.minVideoSize, 512);
    assert.equal(library.minVideoSizeUnit, 'KB');
    assert.deepEqual(library.excludeDirKeywords, ['sample', '预告']);
    assert.deepEqual(library.excludeFileKeywords, ['trailer', '花絮']);
    assert.equal(library.schedule.mode, 'daily');
    assert.equal(library.schedule.time, '03:30');
    assert.ok(library.nextRunAt);
    assert.ok(Date.parse(library.nextRunAt) > Date.now());
    assert.equal(library.logCount, 0);
    assert.equal(library.currentLog, undefined);

    const updated = await fetch(`${ctx.base}/api/libraries/${library.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(updated.status, 200);
    const updatedLibrary = (await updated.json()).library;
    assert.equal(updatedLibrary.enabled, false);
    assert.equal(updatedLibrary.group, '电影');
    assert.equal(updatedLibrary.scanMode, 'rebuild');

    const emptyLog = await (await fetch(`${ctx.base}/api/libraries/${library.id}/log`)).json();
    assert.deepEqual(emptyLog.log, []);
    assert.equal(emptyLog.lastLogRunAt, null);

    ctx.app.store.mutate((state) => {
      const target = state.libraries.find((item) => item.id === library.id);
      target.currentLog = [
        { time: new Date().toISOString(), level: 'info', message: '开始生成 STRM', detail: '手动' },
      ];
      target.lastLogRunAt = new Date().toISOString();
    });
    const withLog = await (await fetch(`${ctx.base}/api/libraries/${library.id}/log`)).json();
    assert.equal(withLog.log.length, 1);
    assert.equal(withLog.log[0].message, '开始生成 STRM');

    const overview = await (await fetch(`${ctx.base}/api/overview`)).json();
    const overviewLibrary = overview.libraries.find((item) => item.id === library.id);
    assert.equal(overviewLibrary.logCount, 1);
    assert.equal(overviewLibrary.currentLog, undefined);
  } finally {
    await ctx.close();
  }
});

test('媒体库可以上传、读取和删除自定义封面', async () => {
  const ctx = await makeApp();
  try {
    const created = await fetch(`${ctx.base}/api/libraries`, json({
      name: '封面测试',
      remoteCid: '123',
      remotePath: '电影',
      localDir: 'Covers',
      coverPosition: '20% 80%',
      coverZoom: 150,
    }));
    assert.equal(created.status, 201);
    const library = (await created.json()).library;
    assert.equal(library.coverUrl, '');
    assert.equal(library.coverPosition, '20% 80%');
    assert.equal(library.coverZoom, 150);

    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );
    const uploaded = await fetch(`${ctx.base}/api/libraries/${library.id}/cover`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png' },
      body: png,
    });
    assert.equal(uploaded.status, 200);
    const uploadedLibrary = (await uploaded.json()).library;
    assert.match(uploadedLibrary.coverUrl, /\/cover\?v=/);

    const image = await fetch(`${ctx.base}${uploadedLibrary.coverUrl}`);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);

    const overview = await (await fetch(`${ctx.base}/api/overview`)).json();
    assert.ok(overview.libraries[0].coverUrl);

    const moved = await fetch(`${ctx.base}/api/libraries/${library.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coverPosition: '10% 90%', coverZoom: 180 }),
    });
    assert.equal(moved.status, 200);
    const movedLibrary = (await moved.json()).library;
    assert.equal(movedLibrary.coverPosition, '10% 90%');
    assert.equal(movedLibrary.coverZoom, 180);

    const bad = await fetch(`${ctx.base}/api/libraries/${library.id}/cover`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'x',
    });
    assert.equal(bad.status, 400);

    const removed = await fetch(`${ctx.base}/api/libraries/${library.id}/cover`, { method: 'DELETE' });
    assert.equal(removed.status, 200);
    assert.equal((await removed.json()).library.coverUrl, '');
    const missing = await fetch(`${ctx.base}/api/libraries/${library.id}/cover`);
    assert.equal(missing.status, 404);
  } finally {
    await ctx.close();
  }
});

test('媒体库新增字段会做范围校验', async () => {
  const ctx = await makeApp();
  try {
    const base = {
      name: '电影',
      remoteCid: '123',
      remotePath: '电影',
      localDir: 'Movies',
    };
    for (const payload of [
      { ...base, scanMode: 'unknown' },
      { ...base, requestIntervalMs: 20000 },
      { ...base, requestIntervalMs: -1 },
      { ...base, excludeDirKeywords: 'x'.repeat(61) },
      { ...base, schedule: { mode: 'interval', intervalMinutes: 1 } },
    ]) {
      const response = await fetch(`${ctx.base}/api/libraries`, json(payload));
      assert.equal(response.status, 400, JSON.stringify(payload));
    }
  } finally {
    await ctx.close();
  }
});

test('删除媒体库会同步删除对应的 STRM 目录', async () => {
  const ctx = await makeApp();
  try {
    const created = await fetch(`${ctx.base}/api/libraries`, json({
      name: '待删除媒体库',
      remoteCid: '123',
      remotePath: '电影',
      localDir: 'Movies',
    }));
    const library = (await created.json()).library;
    const libraryDir = path.join(ctx.root, 'strm', 'Movies');
    await fs.mkdir(libraryDir, { recursive: true });
    await fs.writeFile(path.join(libraryDir, 'test.strm'), 'http://example.com', 'utf8');

    const removed = await fetch(`${ctx.base}/api/libraries/${library.id}`, { method: 'DELETE' });
    assert.equal(removed.status, 200);
    const payload = await removed.json();
    assert.equal(payload.removedStrm, 'Movies');
    await assert.rejects(fs.stat(libraryDir), (error) => error.code === 'ENOENT');

    const overview = await (await fetch(`${ctx.base}/api/overview`)).json();
    assert.equal(overview.libraries.some((item) => item.id === library.id), false);
  } finally {
    await ctx.close();
  }
});

test('清理孤立 STRM 目录不会动仍在使用的媒体库目录', async () => {
  const ctx = await makeApp();
  try {
    const created = await fetch(`${ctx.base}/api/libraries`, json({
      name: '保留媒体库',
      remoteCid: '123',
      remotePath: '电影',
      localDir: 'Keep',
    }));
    assert.equal(created.status, 201);
    const keepDir = path.join(ctx.root, 'strm', 'Keep');
    const orphanDir = path.join(ctx.root, 'strm', 'OrphanTest');
    const systemDir = path.join(ctx.root, 'strm', '@eaDir');
    await fs.mkdir(keepDir, { recursive: true });
    await fs.mkdir(orphanDir, { recursive: true });
    await fs.mkdir(systemDir, { recursive: true });
    await fs.writeFile(path.join(orphanDir, 'leftover.strm'), 'x', 'utf8');
    await fs.writeFile(path.join(systemDir, 'meta.db'), 'x', 'utf8');

    const listed = await (await fetch(`${ctx.base}/api/strm/orphans`)).json();
    assert.deepEqual(listed.orphans.map((item) => item.name), ['OrphanTest']);

    const cleaned = await fetch(`${ctx.base}/api/strm/orphans/cleanup`, json({
      names: ['OrphanTest'],
    }));
    assert.equal(cleaned.status, 200);
    const result = await cleaned.json();
    assert.deepEqual(result.removed, ['OrphanTest']);
    await assert.rejects(fs.stat(orphanDir), (error) => error.code === 'ENOENT');
    assert.equal((await fs.stat(keepDir)).isDirectory(), true);
    assert.equal((await fs.stat(systemDir)).isDirectory(), true);
  } finally {
    await ctx.close();
  }
});

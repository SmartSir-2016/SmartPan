import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Store } from '../src/store.js';
import { SyncManager } from '../src/sync.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('SyncManager 完成扫描、写 STRM 与库统计', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-manager-'));
  const store = new Store({ file: path.join(root, 'data', 'config.json') });
  await store.init();
  const library = {
    id: 'abc123',
    name: '电影',
    remoteCid: '10',
    remotePath: '电影',
    localDir: 'Movies',
    playMode: 'proxy',
    scanMode: 'update',
    requestIntervalMs: 4500,
    extensions: ['mkv'],
    deleteOrphans: true,
    includeHidden: false,
    enabled: true,
    fileCount: 0,
    totalBytes: 0,
  };
  store.mutate((state) => {
    state.settings.cookie = 'UID=1; CID=2; SEID=3';
    state.settings.streamBaseUrl = 'http://192.168.1.2:8080';
    state.libraries.push(library);
  });
  const pan = {
    async listAll(cid) {
      if (cid === '10') {
        return [
          { id: '20', name: '子目录', isDir: true },
          { id: '100', name: 'movie.mkv', isDir: false, pickCode: 'pick100', size: 100 },
        ];
      }
      return [{ id: '101', name: 'episode.mkv', isDir: false, pickCode: 'pick101', size: 200 }];
    },
  };
  let panOptions = null;
  const manager = new SyncManager({
    store,
    config: { strmDir: path.join(root, 'strm') },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: (options) => {
      panOptions = options;
      return pan;
    },
  });

  try {
    const created = manager.enqueue('abc123', { trigger: 'test' });
    await manager.waitIdle(5000);
    await store.flush();
    const task = store.findTask(created.id);
    assert.equal(task.status, 'success');
    assert.equal(task.newCount, 2);
    assert.equal(task.removedCount, 0);
    assert.equal(task.progress, 100);

    const content = await fs.readFile(path.join(root, 'strm', 'Movies', '子目录', 'episode.strm'), 'utf8');
    assert.match(content, /api\/play\/proxy\/pick101\/episode\.mkv\?token=/);
    const updated = store.findLibrary('abc123');
    assert.equal(updated.fileCount, 2);
    assert.equal(updated.totalBytes, 300);
    assert.equal(updated.lastStatus, 'success');
    assert.ok(updated.lastSyncAt);
    assert.equal(panOptions.requestIntervalMs, 4500);
    assert.ok(Array.isArray(updated.currentLog));
    assert.equal(updated.currentLog[0].message, '开始生成 STRM');
    assert.equal(updated.currentLog.at(-1).message, '生成完成');
    assert.ok(updated.currentLog.length > 6);
    assert.ok(updated.currentLog.some((entry) => entry.message === '发现视频：movie.mkv'));
    assert.ok(updated.currentLog.some((entry) => entry.message === '发现视频：子目录/episode.mkv'));
    assert.ok(updated.currentLog.some((entry) => entry.message === '生成 STRM：子目录/episode.strm'));
    assert.ok(updated.lastLogRunAt);
  } finally {
    await manager.stop();
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('同一时间到期的媒体库只运行最早创建的一个，其余标记冲突', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-manager-'));
  const store = new Store({ file: path.join(root, 'data', 'config.json') });
  await store.init();
  store.mutate((state) => {
    state.libraries.push(
      {
        id: 'first',
        name: '媒体库1',
        remoteCid: '0',
        localDir: 'One',
        playMode: 'proxy',
        extensions: ['mkv'],
        enabled: true,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'second',
        name: '媒体库2',
        remoteCid: '0',
        localDir: 'Two',
        playMode: 'proxy',
        extensions: ['mkv'],
        enabled: true,
        createdAt: '2026-01-02T00:00:00.000Z',
      },
    );
  });
  const warnings = [];
  const manager = new SyncManager({
    store,
    config: { strmDir: path.join(root, 'strm') },
    logger: { info() {}, warn() {}, error() {} },
    logs: {
      info() {},
      warn(type, message, options = {}) {
        warnings.push({ type, message, ...options });
      },
      error() {},
    },
    panFactory: () => ({ listAll: async () => [] }),
  });
  try {
    assert.equal(manager.maxConcurrent, 1);
    const message = manager.markScheduleConflict(
      store.findLibrary('second'),
      store.findLibrary('first'),
    );
    const library = store.findLibrary('second');
    assert.equal(library.lastStatus, 'conflict');
    assert.match(library.lastError, /媒体库1/);
    assert.match(message, /媒体库1/);
    assert.equal(library.currentLog.length, 1);
    assert.match(library.currentLog[0].message, /同步冲突/);
    assert.match(library.currentLog[0].detail, /按创建时间自动补跑/);
    assert.ok(warnings.some((entry) => entry.message.includes('同步冲突：媒体库2')));
  } finally {
    await manager.stop();
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('生成日志在扫描过程中实时出现', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-manager-'));
  const store = new Store({ file: path.join(root, 'data', 'config.json') });
  await store.init();
  store.mutate((state) => {
    state.settings.cookie = 'UID=1; CID=2; SEID=3';
    state.settings.streamBaseUrl = 'http://192.168.1.2:8080';
    state.libraries.push({
      id: 'live',
      name: '实时媒体库',
      remoteCid: '0',
      remotePath: '实时媒体库',
      localDir: 'Live',
      playMode: 'proxy',
      extensions: ['mkv'],
      enabled: true,
      schedule: { mode: 'manual' },
    });
  });
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const pan = {
    async listAll(cid) {
      if (cid === '0') return [{ id: '1', name: '电影', isDir: true }];
      await gate;
      return [{ id: '2', name: 'movie.mkv', isDir: false, pickCode: 'p2', size: 10 }];
    },
  };
  const manager = new SyncManager({
    store,
    config: { strmDir: path.join(root, 'strm') },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  try {
    const task = manager.enqueue('live', { trigger: 'manual' });
    let log = [];
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      log = store.findLibrary('live').currentLog || [];
      if (log.some((entry) => entry.message === '扫描目录：电影')) break;
      await sleep(50);
    }
    assert.ok(log.some((entry) => entry.message === '扫描目录：/'));
    assert.ok(log.some((entry) => entry.message === '扫描目录：电影'));
    assert.equal(store.findTask(task.id).status, 'running');
    assert.ok(store.findTask(task.id).progress > 0);

    release();
    await manager.waitIdle(5000);
    const finalLog = store.findLibrary('live').currentLog || [];
    assert.ok(finalLog.some((entry) => entry.message === '发现视频：电影/movie.mkv'));
    assert.equal(finalLog.at(-1).message, '生成完成');
  } finally {
    release();
    await manager.stop();
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('媒体库生成日志在下一次生成开始时清空', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-manager-'));
  const store = new Store({ file: path.join(root, 'data', 'config.json') });
  await store.init();
  store.mutate((state) => {
    state.settings.cookie = 'UID=1; CID=2; SEID=3';
    state.settings.streamBaseUrl = 'http://192.168.1.2:8080';
    state.libraries.push({
      id: 'abc123',
      name: '电影',
      remoteCid: '0',
      remotePath: '电影',
      localDir: 'Movies',
      playMode: 'proxy',
      extensions: ['mkv'],
      enabled: true,
      schedule: { mode: 'manual' },
      currentLog: [
        { time: new Date().toISOString(), level: 'info', message: '上一次的旧日志', detail: 'old' },
      ],
      lastLogRunAt: new Date().toISOString(),
    });
  });
  const manager = new SyncManager({
    store,
    config: { strmDir: path.join(root, 'strm') },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => ({ listAll: async () => [] }),
  });
  try {
    manager.enqueue('abc123');
    await manager.waitIdle(5000);
    await store.flush();
    const log = store.findLibrary('abc123').currentLog;
    assert.ok(log.length > 0);
    assert.equal(log[0].message, '开始生成 STRM');
    assert.ok(!log.some((entry) => entry.message === '上一次的旧日志'));
    assert.equal(log.at(-1).message, '生成完成');
  } finally {
    await manager.stop();
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('SyncManager 在缺少 Cookie 时标记任务失败', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-manager-'));
  const store = new Store({ file: path.join(root, 'data', 'config.json') });
  await store.init();
  store.mutate((state) => {
    state.settings.streamBaseUrl = 'http://192.168.1.2:8080';
    state.libraries.push({
      id: 'abc123',
      name: '电影',
      remoteCid: '0',
      remotePath: '电影',
      localDir: 'Movies',
      playMode: 'proxy',
      extensions: ['mkv'],
      enabled: true,
    });
  });
  const manager = new SyncManager({
    store,
    config: { strmDir: path.join(root, 'strm') },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => ({ listAll: async () => [] }),
  });
  try {
    const created = manager.enqueue('abc123');
    await manager.waitIdle(5000);
    const task = store.findTask(created.id);
    assert.equal(task.status, 'failed');
    assert.match(task.error, /连接 115/);
  } finally {
    await manager.stop();
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  }
});

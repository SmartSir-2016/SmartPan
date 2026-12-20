import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Store } from '../src/store.js';
import { MountManager } from '../src/mounts.js';

class FakeChild extends EventEmitter {
  constructor() {
    super();
    this.pid = 4242;
    this.exitCode = null;
    this.stderr = new EventEmitter();
  }

  kill(signal) {
    if (this.exitCode !== null) return;
    this.exitCode = signal === 'SIGKILL' ? 137 : 0;
    this.emit('exit', this.exitCode, signal);
  }
}

test('MountManager 用 rclone 只读挂载 WebDAV 账号目录', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-mounts-'));
  const store = new Store({ file: path.join(root, 'data', 'config.json') });
  await store.init();
  const account = store.upsertAccount({
    id: 'abc123',
    name: '主账号',
    userName: '账号一',
    cookie: 'UID=1; CID=2; SEID=3',
    connected: true,
  });
  store.mutate((state) => {
    state.mounts = {
      enabled: true,
      root: '/app/mounts',
      cache: { enabled: true, maxSizeGb: 10, maxAgeDays: 7, dir: path.join(root, 'cache') },
      points: [],
    };
  });
  const calls = [];
  const children = [];
  const webdav = {
    port: 5212,
    status: () => ({ running: true }),
    accountFolders: () => [{ account, folder: '主账号' }],
  };
  const manager = new MountManager({
    store,
    config: { dataDir: path.join(root, 'data'), strmDir: path.join(root, 'strm') },
    logger: { info() {}, warn() {}, error() {} },
    webdav,
    startupDelayMs: 0,
    isFuseAvailable: () => true,
    unmountImpl: async () => {},
    spawnImpl: (command, args, options) => {
      calls.push({ command, args, options });
      const child = new FakeChild();
      children.push(child);
      return child;
    },
  });
  const point = {
    id: 'point1',
    name: '电影',
    accountId: 'abc123',
    remotePath: '电影/周星驰',
    remoteCid: '9001',
    mountPath: '/app/mounts/电影',
    autoStart: true,
  };
  try {
    const status = await manager.startPoint(point);
    assert.equal(status.running, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].command, 'rclone');
    const args = calls[0].args;
    assert.equal(args[0], 'mount');
    assert.equal(args[1], 'smartpan-abc123:电影/周星驰');
    assert.equal(args[2], '/app/mounts/电影');
    assert.ok(args.includes('--read-only'));
    assert.ok(args.includes('--allow-other'));
    assert.ok(args.includes('--vfs-cache-mode'));
    assert.ok(args.includes('full'));
    assert.ok(args.includes('--vfs-cache-max-size'));
    assert.ok(args.includes('10G'));
    assert.ok(args.includes('--vfs-cache-max-age'));
    assert.ok(args.includes('168h'));

    const config = await fs.readFile(path.join(root, 'data', 'rclone.conf'), 'utf8');
    assert.match(config, /\[smartpan-abc123\]/);
    assert.match(config, /http:\/\/127\.0\.0\.1:5212\/dav\/%E4%B8%BB%E8%B4%A6%E5%8F%B7/);

    await manager.stopPoint(point.id);
    assert.equal(children[0].exitCode, 0);
    assert.equal(manager.statusFor(point).running, false);
  } finally {
    await manager.stop();
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('MountManager 在缺少 /dev/fuse 时给出明确错误', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-mounts-'));
  const store = new Store({ file: path.join(root, 'data', 'config.json') });
  await store.init();
  const account = store.upsertAccount({
    id: 'abc123',
    name: '主账号',
    cookie: 'UID=1; CID=2; SEID=3',
    connected: true,
  });
  store.mutate((state) => {
    state.mounts.enabled = true;
  });
  const manager = new MountManager({
    store,
    config: { dataDir: path.join(root, 'data') },
    logger: { info() {}, warn() {}, error() {} },
    webdav: {
      port: 5211,
      status: () => ({ running: true }),
      accountFolders: () => [{ account, folder: '主账号' }],
    },
    isFuseAvailable: () => false,
    unmountImpl: async () => {},
    spawnImpl: () => {
      throw new Error('不应调用 spawn');
    },
  });
  try {
    await assert.rejects(
      () => manager.startPoint({ id: 'p', accountId: 'abc123', mountPath: '/app/mounts/x', remotePath: '' }),
      /\/dev\/fuse/,
    );
  } finally {
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  }
});

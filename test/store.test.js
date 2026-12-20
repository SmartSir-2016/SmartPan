import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Store, normalizeAccount } from '../src/store.js';

test('Store 初始化默认配置并持久化', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-store-'));
  try {
    const file = path.join(dir, 'config.json');
    const store = new Store({ file });
    await store.init();
    assert.ok(store.settings.streamToken.length >= 20);
    store.mutate((state) => {
      state.settings.streamBaseUrl = 'http://host:8080';
      state.libraries.push({ id: 'abc', name: 'Movies', localDir: 'Movies' });
    });
    await store.saveNow();

    const reloaded = new Store({ file });
    await reloaded.init();
    assert.equal(reloaded.settings.streamBaseUrl, 'http://host:8080');
    assert.equal(reloaded.libraries.length, 1);
    assert.equal(reloaded.libraries[0].name, 'Movies');
    await reloaded.close();
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Store 为旧媒体库补齐新增字段', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-store-'));
  try {
    const file = path.join(dir, 'config.json');
    const store = new Store({ file });
    await store.init();
    store.mutate((state) => {
      state.libraries.push({ id: 'old', name: '旧媒体库', localDir: 'Old', schedule: { mode: 'global' } });
    });
    await store.saveNow();

    const reloaded = new Store({ file });
    await reloaded.init();
    const library = reloaded.findLibrary('old');
    assert.equal(library.group, '');
    assert.equal(library.scanMode, 'update');
    assert.equal(library.requestIntervalMs, 0);
    assert.deepEqual(library.excludeDirKeywords, []);
    assert.deepEqual(library.excludeFileKeywords, []);
    assert.equal(library.schedule.mode, 'manual');
    assert.deepEqual(library.currentLog, []);
    assert.equal(library.lastLogRunAt, null);
    await reloaded.close();
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Store 把旧版 JAV 番号前缀迁移到整理设置', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-store-'));
  try {
    const file = path.join(dir, 'config.json');
    const store = new Store({ file });
    await store.init();
    store.mutate((state) => {
      state.posterWall.jav.prefixes = ['mylabel'];
      state.settings.avPrefixes = [];
    });
    await store.saveNow();

    const reloaded = new Store({ file });
    await reloaded.init();
    assert.deepEqual(reloaded.settings.avPrefixes, ['MYLABEL']);
    assert.deepEqual(reloaded.state.posterWall.jav.prefixes, []);
    await reloaded.close();
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Store 把旧版单账号配置迁移为账号列表并绑定媒体库', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-store-'));
  try {
    const file = path.join(dir, 'config.json');
    const store = new Store({ file });
    await store.init();
    store.mutate((state) => {
      state.settings.cookie = 'UID=1; CID=2; SEID=3';
      state.account = {
        connected: true,
        userName: '旧账号',
        userId: '1001',
        vip: true,
        vipLabel: 'VIP',
        checkedAt: new Date().toISOString(),
      };
      state.libraries.push({ id: 'old', name: '旧媒体库', localDir: 'Old' });
      state.organizeTargets.push({ id: 'target1', name: '旧整理', cid: '1' });
    });
    await store.saveNow();

    const reloaded = new Store({ file });
    await reloaded.init();
    assert.equal(reloaded.accounts.length, 1);
    const account = reloaded.accounts[0];
    assert.equal(account.userName, '旧账号');
    assert.equal(account.cookie, 'UID=1; CID=2; SEID=3');
    assert.equal(reloaded.settings.activeAccountId, account.id);
    assert.equal(reloaded.findLibrary('old').accountId, account.id);
    assert.equal(reloaded.state.organizeTargets[0].accountId, account.id);
    assert.equal(reloaded.settings.cookie, 'UID=1; CID=2; SEID=3');
    await reloaded.close();
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('normalizeAccount 保留 123 云盘 provider 和登录凭证', () => {
  const account = normalizeAccount({
    provider: '123',
    clientId: 'client-id',
    clientSecret: 'client-secret',
    tokenExpiresAt: '2026-12-31T00:00:00.000Z',
  });
  assert.equal(account.provider, '123');
  assert.equal(account.name, '123 账号');
  assert.equal(account.clientId, 'client-id');
  assert.equal(account.clientSecret, 'client-secret');
  assert.equal(account.connected, true);
});

test('normalizeAccount 保留光鸭云盘手机号和 Token 凭证', () => {
  const account = normalizeAccount({
    provider: 'guangya',
    phoneNumber: '+86 13800138000',
    clientId: 'guangya-client',
    deviceId: '0123456789abcdef0123456789abcdef',
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    tokenExpiresAt: '2026-12-31T00:00:00.000Z',
    clientAccessToken: 'client-access',
    clientRefreshToken: 'client-refresh',
    clientDeviceId: 'play-device',
    clientTokenExpiresAt: '2026-12-31T00:00:00.000Z',
  });
  assert.equal(account.provider, 'guangya');
  assert.equal(account.name, '光鸭账号');
  assert.equal(account.phoneNumber, '+86 13800138000');
  assert.equal(account.deviceId, '0123456789abcdef0123456789abcdef');
  assert.equal(account.accessToken, 'access-token');
  assert.equal(account.refreshToken, 'refresh-token');
  assert.equal(account.clientAccessToken, 'client-access');
  assert.equal(account.clientRefreshToken, 'client-refresh');
  assert.equal(account.clientDeviceId, 'play-device');
  assert.equal(account.clientTokenExpiresAt, '2026-12-31T00:00:00.000Z');
  assert.equal(account.connected, true);
});

test('Store 重启后把运行中任务标记为中断', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-store-'));
  try {
    const file = path.join(dir, 'config.json');
    const store = new Store({ file });
    await store.init();
    store.addTask({ id: 'task1', status: 'running', phase: '同步中' });
    await store.saveNow();

    const reloaded = new Store({ file });
    await reloaded.init();
    const task = reloaded.findTask('task1');
    assert.equal(task.status, 'failed');
    assert.match(task.error, /服务重启/);
    await reloaded.close();
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

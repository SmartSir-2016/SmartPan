import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AutomationManager, normalizeAutomation } from '../src/automation.js';
import { createApplication } from '../src/server.js';

test('自动联动规范化触发条件与执行任务', () => {
  const weekly = normalizeAutomation({
    id: 'auto1',
    name: '周计划',
    trigger: { type: 'weekly', weekdays: [1, 3, 3], time: '04:30' },
    actions: [
      { type: 'strm_sync', libraryId: 'lib1' },
      { type: 'delay', seconds: 30 },
      { type: 'emby_refresh', embyMode: 'library', embyLibraryId: 'emby1', embyLibraryName: '电影' },
    ],
  });
  assert.equal(weekly.trigger.type, 'weekly');
  assert.deepEqual(weekly.trigger.weekdays, [1, 3]);
  assert.equal(weekly.trigger.time, '04:30');
  assert.equal(weekly.actions.length, 3);
  assert.equal(weekly.actions[0].type, 'strm_sync');
  assert.equal(weekly.actions[0].scanMode, 'update');
  assert.equal(weekly.actions[0].writeMode, 'fill');
  assert.equal(weekly.actions[1].seconds, 30);
  assert.equal(weekly.actions[2].embyMode, 'library');

  const offline = normalizeAutomation({
    id: 'auto2',
    name: '离线后刷库',
    trigger: { type: 'offline_complete' },
    actions: [{ type: 'emby_refresh' }],
  });
  assert.equal(offline.trigger.type, 'offline_complete');
  assert.equal(offline.nextRunAt, null);
});

test('定时触发到期后会入队并推进下一次执行时间', () => {
  const automation = normalizeAutomation({
    id: 'auto1',
    name: '定时任务',
    trigger: { type: 'daily', time: '03:00' },
    actions: [{ type: 'delay', seconds: 1 }],
  });
  automation.nextRunAt = new Date(Date.now() - 1000).toISOString();
  const store = {
    settings: {},
    state: { automations: [automation] },
    mutate(fn) { fn(this.state); },
    saveSoon() {},
  };
  const manager = new AutomationManager({
    store,
    config: { dataDir: path.join(os.tmpdir(), 'smartpan-automation-schedule') },
    sync: null,
    posterwall: null,
    organizer: null,
  });
  manager.checkScheduleTriggers();
  assert.equal(manager.queue.length, 1);
  assert.equal(manager.queue[0].trigger, 'schedule');
  assert.ok(Date.parse(store.state.automations[0].nextRunAt) > Date.now());
});

test('原本仅手动的媒体库被自动联动引用后也标记为接管', () => {
  const library = { id: 'lib1', schedule: { mode: 'manual' }, nextRunAt: null };
  const target = { id: 'target1', schedule: { mode: 'manual' }, nextRunAt: null };
  const automation = normalizeAutomation({
    id: 'auto1',
    name: '接管手动计划',
    trigger: { type: 'daily', time: '23:00' },
    actions: [
      { type: 'strm_sync', libraryId: 'lib1' },
      { type: 'organize_run', organizeTargetId: 'target1' },
    ],
  });
  const state = { automations: [automation], libraries: [library], organizeTargets: [target] };
  const store = {
    state,
    get libraries() { return this.state.libraries; },
    mutate(fn) { fn(this.state); },
    saveSoon() {},
  };
  const manager = new AutomationManager({
    store,
    config: { dataDir: path.join(os.tmpdir(), 'smartpan-automation-manual-schedule') },
    sync: null,
    posterwall: null,
    organizer: null,
  });
  manager.reconcileSchedules();
  assert.equal(library.automationScheduleBackup.schedule.mode, 'manual');
  assert.equal(target.automationScheduleBackup.schedule.mode, 'manual');

  state.automations = [];
  manager.reconcileSchedules();
  assert.equal(library.schedule.mode, 'manual');
  assert.equal(library.automationScheduleBackup, undefined);
  assert.equal(target.schedule.mode, 'manual');
  assert.equal(target.automationScheduleBackup, undefined);
});

test('有手动任务执行时自动联动不能启动或开始排队任务', () => {
  const automation = normalizeAutomation({
    id: 'auto1',
    name: '等待任务',
    trigger: { type: 'daily', time: '03:00' },
    actions: [{ type: 'delay', seconds: 1 }],
  });
  const store = {
    settings: {},
    state: { automations: [automation], organizeTargets: [], tasks: [] },
    mutate(fn) { fn(this.state); },
    saveSoon() {},
  };
  const manager = new AutomationManager({
    store,
    config: { dataDir: path.join(os.tmpdir(), 'smartpan-automation-runtime') },
    sync: { activeCount: () => 0 },
    posterwall: { status: () => ({ running: true }) },
    organizer: { applying: false, runningTargets: new Set() },
  });
  const status = manager.status();
  assert.deepEqual(status.runtimeBusy, ['海报刮削']);
  assert.equal(status.runtimeOccupied, true);
  assert.throws(() => manager.runNow(automation.id), /海报刮削任务正在执行/);
  manager.enqueue(automation.id, { trigger: 'schedule' });
  manager.pump();
  assert.equal(manager.queue.length, 1);
  assert.equal(manager.active, null);
});

test('启用自动联动会接管相关定时并在删除后恢复', () => {
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const library = {
    id: 'lib1',
    schedule: { mode: 'daily', time: '06:00', weekdays: [1], intervalMinutes: 1440 },
    nextRunAt: future,
  };
  const target = {
    id: 'target1',
    schedule: { mode: 'daily', time: '06:00', weekdays: [1], intervalMinutes: 1440 },
    nextRunAt: future,
  };
  const automation = normalizeAutomation({
    id: 'auto1',
    name: '接管定时',
    trigger: { type: 'daily', time: '23:00' },
    actions: [
      { type: 'strm_sync', libraryId: 'lib1' },
      { type: 'organize_run', organizeTargetId: 'target1' },
    ],
  });
  const state = { automations: [automation], libraries: [library], organizeTargets: [target] };
  const store = {
    state,
    get libraries() { return this.state.libraries; },
    mutate(fn) { fn(this.state); },
    saveSoon() {},
  };
  const manager = new AutomationManager({
    store,
    config: { dataDir: path.join(os.tmpdir(), 'smartpan-automation-schedules') },
    sync: null,
    posterwall: null,
    organizer: null,
  });
  manager.reconcileSchedules();
  assert.equal(library.schedule.mode, 'manual');
  assert.equal(library.nextRunAt, null);
  assert.equal(library.automationScheduleBackup.schedule.mode, 'daily');
  assert.equal(target.schedule.mode, 'manual');
  assert.equal(target.nextRunAt, null);

  automation.enabled = false;
  manager.reconcileSchedules();
  assert.equal(library.schedule.mode, 'daily');
  assert.equal(library.nextRunAt, future);
  assert.equal(library.automationScheduleBackup, undefined);
  assert.equal(target.schedule.mode, 'daily');
  assert.equal(target.nextRunAt, future);

  automation.enabled = true;
  manager.reconcileSchedules();
  assert.equal(library.schedule.mode, 'manual');
  assert.equal(target.schedule.mode, 'manual');

  state.automations = [];
  manager.reconcileSchedules();
  assert.equal(library.schedule.mode, 'daily');
  assert.equal(library.nextRunAt, future);
  assert.equal(library.automationScheduleBackup, undefined);
  assert.equal(target.schedule.mode, 'daily');
  assert.equal(target.nextRunAt, future);
});

test('离线下载完成会在基线之后触发一次自动联动', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-automation-'));
  try {
    const automation = normalizeAutomation({
      id: 'auto1',
      name: '离线后执行',
      trigger: { type: 'offline_complete' },
      actions: [{ type: 'delay', seconds: 1 }],
    });
    const store = {
      settings: { requestIntervalMs: 0, downloadUserAgent: 'test-ua' },
      accounts: [{ id: 'a1', name: '主账号', cookie: 'UID=test' }],
      state: { automations: [automation] },
      mutate(fn) { fn(this.state); },
      saveSoon() {},
    };
    let tasks = [{ status: 2, info_hash: 'old', name: '旧任务' }];
    const manager = new AutomationManager({
      store,
      config: { dataDir: path.join(root, 'data') },
      sync: null,
      posterwall: null,
      organizer: null,
      panFactory: () => ({ offlineTasks: async () => tasks }),
    });
    await manager.loadOfflineState();
    await manager.pollOfflineIfDue();
    assert.equal(manager.queue.length, 0, '第一次轮询只建立基线');
    tasks = [
      { status: 2, info_hash: 'old', name: '旧任务' },
      { status: 2, info_hash: 'new', name: '新任务' },
    ];
    manager.lastOfflinePollAt = 0;
    manager.active = { automationId: 'other-workflow' };
    await manager.pollOfflineIfDue();
    assert.equal(manager.queue.length, 1, '新完成任务应触发联动');
    assert.equal(manager.queue[0].trigger, 'offline_complete');
    manager.lastOfflinePollAt = 0;
    await manager.pollOfflineIfDue();
    assert.equal(manager.queue.length, 1, '同一个已完成任务不应重复触发');
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('离线下载完成触发器会检查 123 和光鸭云盘账号', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-automation-multi-'));
  try {
    const automation = normalizeAutomation({
      id: 'auto-multi',
      name: '多网盘离线后执行',
      trigger: { type: 'offline_complete' },
      actions: [{ type: 'delay', seconds: 1 }],
    });
    const store = {
      settings: { requestIntervalMs: 0, downloadUserAgent: 'test-ua' },
      accounts: [
        {
          id: 'acc-123',
          name: '123 账号',
          provider: '123',
          loginMode: 'web',
          accessToken: '123-token',
          connected: true,
        },
        {
          id: 'acc-gy',
          name: '光鸭账号',
          provider: 'guangya',
          clientId: 'gy-client',
          accessToken: 'gy-token',
          refreshToken: 'gy-refresh',
          connected: true,
        },
      ],
      state: { automations: [automation] },
      mutate(fn) { fn(this.state); },
      saveSoon() {},
    };
    const tasksByProvider = {
      '123': [{ id: 'old-123', name: '旧 123', statusKey: 'done', rawStatus: 2 }],
      guangya: [{ id: 'old-gy', name: '旧光鸭', statusKey: 'done', rawStatus: 2 }],
    };
    let providerCalls = [];
    const manager = new AutomationManager({
      store,
      config: { dataDir: path.join(root, 'data') },
      sync: null,
      posterwall: null,
      organizer: null,
      panFactory: (options) => {
        providerCalls.push(options.provider);
        return {
          offlineTaskList: async () => ({
            source: options.provider,
            tasks: tasksByProvider[options.provider] || [],
          }),
        };
      },
    });
    await manager.loadOfflineState();
    await manager.pollOfflineIfDue();
    assert.equal(manager.queue.length, 0, '第一次轮询只建立基线');
    assert.deepEqual(providerCalls.sort(), ['123', 'guangya']);
    tasksByProvider['123'].push({ id: 'new-123', name: '新 123', statusKey: 'done', rawStatus: 2 });
    tasksByProvider.guangya.push({ id: 'new-gy', name: '新光鸭', statusKey: 'done', rawStatus: 2 });
    manager.lastOfflinePollAt = 0;
    manager.active = { automationId: 'other-workflow' };
    await manager.pollOfflineIfDue();
    assert.equal(manager.queue.length, 1);
    assert.equal(manager.queue[0].context.tasks.length, 2);
    assert.deepEqual(manager.queue[0].context.tasks.map((task) => task.accountId).sort(), ['acc-123', 'acc-gy']);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('自动联动按顺序等待并执行多个任务', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-automation-actions-'));
  try {
    const events = [];
    const captured = {};
    const automation = normalizeAutomation({
      id: 'auto1',
      name: '完整流程',
      trigger: { type: 'daily', time: '03:00' },
      actions: [
        { type: 'strm_sync', scanMode: 'rebuild' },
        { type: 'poster_scrape', writeMode: 'overwrite' },
        { type: 'organize_refresh' },
        { type: 'organize_run' },
        { type: 'delay', seconds: 1 },
      ],
    });
    const store = {
      settings: { streamBaseUrl: 'http://smartpan' },
      libraries: [{ id: 'lib1', name: 'Movies', enabled: true }],
      state: {
        tasks: [],
        automations: [automation],
        organizeTargets: [{
          id: 'target1',
          name: '电影',
          cid: '100',
          enabled: true,
          accountId: 'a1',
          allowAI: false,
          namingMode: 'movie',
          mediaType: 'auto',
        }],
      },
      findLibrary(id) { return this.libraries.find((library) => library.id === id); },
      findTask(id) { return this.state.tasks.find((task) => task.id === id); },
      mutate(fn) { fn(this.state); },
      saveSoon() {},
    };
    const sync = {
      enqueueAll(options) {
        events.push('sync');
        captured.sync = options;
        const task = { id: 'task1', libraryId: 'lib1', status: 'success' };
        store.state.tasks.push(task);
        return [task];
      },
      activeCount() { return 0; },
    };
    const posterwall = {
      job: { running: false, failed: 0, stopped: false },
      libraries() { return [{ id: 'lib1', name: 'Movies', localDir: 'Movies' }]; },
      startScrape(libraryId, options) {
        events.push('scrape');
        captured.scrape = { libraryId, ...options };
        this.job = { running: true, failed: 0, stopped: false };
        setTimeout(() => { this.job.running = false; }, 10);
      },
      status() { return this.job; },
    };
    const organizer = {
      applying: false,
      runningTargets: new Set(),
      async preview() {
        events.push('preview');
        return { operations: [{ id: 1 }, { id: 2 }] };
      },
      async runTarget(target, options) {
        events.push('run');
        captured.organize = options;
        return { success: 1, failed: 0 };
      },
    };
    const manager = new AutomationManager({
      store,
      config: { dataDir: path.join(root, 'data') },
      sync,
      posterwall,
      organizer,
    });
    await manager.runWorkflow({ automationId: 'auto1', trigger: 'manual' });
    assert.deepEqual(events, ['sync', 'scrape', 'preview', 'run']);
    assert.equal(captured.sync.automationName, '完整流程');
    assert.equal(captured.sync.scanMode, 'rebuild');
    assert.equal(captured.scrape.writeMode, 'overwrite');
    assert.equal(captured.organize.automationName, '完整流程');
    assert.equal(store.state.automations[0].lastStatus, 'success');
    assert.match(store.state.automations[0].lastSummary, /延时 1 秒/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('自动联动运行期间禁止手动刮削并提示等待', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-automation-block-'));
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
  try {
    const runtime = await app.start();
    const base = `http://127.0.0.1:${runtime.server.address().port}`;
    const created = await (await fetch(`${base}/api/automations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '阻塞手动操作',
        enabled: true,
        trigger: { type: 'daily', time: '23:00' },
        actions: [{ type: 'delay', seconds: 1 }],
      }),
    })).json();
    await fetch(`${base}/api/automations/${created.automation.id}/run`, { method: 'POST' });
    const blocked = await fetch(`${base}/api/posterwall/scrape`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(blocked.status, 409);
    const blockedBody = await blocked.json();
    assert.match(blockedBody.error, /自动联动正在运行/);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const status = await (await fetch(`${base}/api/automations/status`)).json();
    assert.equal(status.status.running, false);
    await app.stop();
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('删除自动联动后恢复被接管的整理目录定时', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-automation-schedule-api-'));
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
  try {
    const runtime = await app.start();
    const base = `http://127.0.0.1:${runtime.server.address().port}`;
    const createdTarget = await (await fetch(`${base}/api/organize/targets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '欧美电影',
        cid: '0',
        path: '欧美电影',
        enabled: true,
        allowAI: false,
        autoApply: true,
        schedule: { mode: 'daily', time: '06:00', weekdays: [1], intervalMinutes: 1440 },
      }),
    })).json();
    const targetId = createdTarget.target.id;
    assert.equal(createdTarget.target.schedule.mode, 'daily');

    const createdAutomation = await (await fetch(`${base}/api/automations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '欧美电影联动',
        enabled: true,
        trigger: { type: 'daily', time: '23:00' },
        actions: [{ type: 'organize_run', organizeTargetId: targetId }],
      }),
    })).json();
    const automationId = createdAutomation.automation.id;
    const taken = (await (await fetch(`${base}/api/organize/targets`)).json()).targets
      .find((item) => item.id === targetId);
    assert.equal(taken.schedule.mode, 'manual');
    assert.equal(taken.automationScheduleBackup.schedule.mode, 'daily');

    await fetch(`${base}/api/automations/${automationId}`, { method: 'DELETE' });
    const restored = (await (await fetch(`${base}/api/organize/targets`)).json()).targets
      .find((item) => item.id === targetId);
    assert.equal(restored.schedule.mode, 'daily');
    assert.equal(restored.schedule.time, '06:00');
    assert.equal(restored.automationScheduleBackup, undefined);
    assert.ok(restored.nextRunAt);
    await app.stop();
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('自动联动接口支持创建、启用/停用和删除', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-automation-api-'));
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
  try {
    const runtime = await app.start();
    const base = `http://127.0.0.1:${runtime.server.address().port}`;
    const createdResponse = await fetch(`${base}/api/automations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '测试联动',
        enabled: true,
        trigger: { type: 'daily', time: '03:10' },
        actions: [{ type: 'delay', seconds: 5 }],
      }),
    });
    assert.equal(createdResponse.status, 201);
    const created = await createdResponse.json();
    assert.equal(created.automation.name, '测试联动');
    assert.equal(created.automation.trigger.type, 'daily');
    assert.ok(created.automation.nextRunAt);
    assert.equal(created.automation.actions[0].type, 'delay');

    const updatedResponse = await fetch(`${base}/api/automations/${created.automation.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(updatedResponse.status, 200);
    const updated = await updatedResponse.json();
    assert.equal(updated.automation.enabled, false);
    assert.equal(updated.automation.nextRunAt, null);

    const listResponse = await fetch(`${base}/api/automations`);
    const list = await listResponse.json();
    assert.equal(list.automations.length, 1);
    assert.equal(list.automations[0].id, created.automation.id);

    const embyLibraries = await (await fetch(`${base}/api/emby/libraries`)).json();
    assert.equal(embyLibraries.configured, false);
    assert.deepEqual(embyLibraries.libraries, []);

    const deletedResponse = await fetch(`${base}/api/automations/${created.automation.id}`, {
      method: 'DELETE',
    });
    assert.equal(deletedResponse.status, 200);
    const afterDelete = await (await fetch(`${base}/api/automations`)).json();
    assert.equal(afterDelete.automations.length, 0);
    await app.stop();
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

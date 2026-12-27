import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  accountHasCredentials,
  accountPanSignature,
  accountProvider,
  createPanClient,
  panOptionsForAccount,
} from './providers.js';
import { refreshEmby, refreshEmbyLibrary } from './emby.js';
import { computeNextRun, normalizeSchedule } from './schedule.js';
import { conflict, notFound } from './errors.js';

export const AUTOMATION_TRIGGER_TYPES = ['daily', 'weekly', 'interval', 'offline_complete'];
export const AUTOMATION_ACTION_TYPES = [
  'strm_sync',
  'poster_scrape',
  'emby_refresh',
  'organize_refresh',
  'organize_run',
  'delay',
];

const TERMINAL_TASK_STATUSES = new Set(['success', 'failed', 'canceled', 'cancelled', 'conflict']);
const SYNC_TIMEOUT_MS = 6 * 60 * 60 * 1000;
const SCRAPE_TIMEOUT_MS = 6 * 60 * 60 * 1000;
const ORGANIZE_TIMEOUT_MS = 6 * 60 * 60 * 1000;
const OFFLINE_POLL_MS = 60_000;
const MAX_COMPLETED_PER_ACCOUNT = 2000;

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function offlineTaskArray(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.tasks)) return result.tasks;
  return [];
}

async function loadOfflineTasks(pan) {
  if (typeof pan?.offlineTaskList === 'function') {
    return offlineTaskArray(await pan.offlineTaskList(1));
  }
  if (typeof pan?.offlineTasks === 'function') {
    return offlineTaskArray(await pan.offlineTasks(1));
  }
  return [];
}

function offlineTaskCompleted(task) {
  return Number(task?.status) === 2
    || Number(task?.rawStatus) === 2
    || task?.statusKey === 'done';
}

function validDate(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function clampNumber(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(Math.max(number, min), max);
}

function normalizeTrigger(raw) {
  const source = asObject(raw);
  const type = AUTOMATION_TRIGGER_TYPES.includes(source.type) ? source.type : 'daily';
  if (type === 'offline_complete') return { type };
  const schedule = normalizeSchedule({
    mode: type,
    time: source.time,
    weekdays: source.weekdays,
    intervalMinutes: source.intervalMinutes,
  });
  return {
    type: schedule.mode,
    time: schedule.time,
    weekdays: schedule.weekdays,
    intervalMinutes: schedule.intervalMinutes,
  };
}

function scheduleTrigger(trigger) {
  return {
    mode: trigger.type,
    time: trigger.time,
    weekdays: trigger.weekdays,
    intervalMinutes: trigger.intervalMinutes,
  };
}

function triggerText(trigger) {
  if (trigger.type === 'offline_complete') return '离线下载完成';
  if (trigger.type === 'interval') return `每 ${trigger.intervalMinutes} 分钟`;
  if (trigger.type === 'weekly') {
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return `每周 ${(trigger.weekdays || [1]).map((day) => names[day]).filter(Boolean).join('、')} ${trigger.time}`;
  }
  return `每天 ${trigger.time}`;
}

function defaultAction(type = 'strm_sync') {
  return normalizeAction({ type });
}

function normalizeAction(raw) {
  const source = asObject(raw);
  const type = AUTOMATION_ACTION_TYPES.includes(source.type) ? source.type : 'strm_sync';
  return {
    id: String(source.id || crypto.randomBytes(4).toString('hex')),
    type,
    libraryId: String(source.libraryId || '').trim(),
    embyMode: source.embyMode === 'library' ? 'library' : 'global',
    embyLibraryId: String(source.embyLibraryId || '').trim(),
    embyLibraryName: String(source.embyLibraryName || '').trim(),
    organizeTargetId: String(source.organizeTargetId || '').trim(),
    seconds: Math.round(clampNumber(source.seconds, 10, 1, 86400)),
    scanMode: source.scanMode === 'rebuild' ? 'rebuild' : 'update',
    writeMode: source.writeMode === 'overwrite' ? 'overwrite' : 'fill',
  };
}

export function normalizeAutomation(raw = {}) {
  const source = asObject(raw);
  const trigger = normalizeTrigger(source.trigger);
  let actions = Array.isArray(source.actions)
    ? source.actions.map((action) => normalizeAction(action)).filter((action) => action)
    : [];
  if (actions.length === 0) actions = [defaultAction()];
  const enabled = source.enabled !== false;
  const now = new Date().toISOString();
  const rawNext = validDate(source.nextRunAt);
  const nextRunAt = trigger.type === 'offline_complete'
    ? null
    : rawNext || (enabled ? computeNextRun(scheduleTrigger(trigger)) : null);
  let lastStatus = ['idle', 'running', 'success', 'failed', 'skipped'].includes(source.lastStatus)
    ? source.lastStatus
    : 'idle';
  if (lastStatus === 'running') lastStatus = 'failed';
  return {
    id: String(source.id || ''),
    name: String(source.name || '自动联动').trim().slice(0, 80) || '自动联动',
    enabled,
    trigger,
    actions,
    nextRunAt,
    lastRunAt: validDate(source.lastRunAt),
    lastStatus,
    lastError: String(source.lastError || '').slice(0, 500),
    lastSummary: String(source.lastSummary || '').slice(0, 800),
    lastTrigger: String(source.lastTrigger || ''),
    lastDurationMs: Math.max(0, Number(source.lastDurationMs) || 0),
    createdAt: validDate(source.createdAt) || now,
    updatedAt: validDate(source.updatedAt) || now,
  };
}

export class AutomationManager {
  constructor({
    store,
    config,
    sync,
    posterwall,
    organizer,
    logs = null,
    logger = console,
    panFactory = (options) => createPanClient(options),
  }) {
    this.store = store;
    this.config = config;
    this.sync = sync;
    this.posterwall = posterwall;
    this.organizer = organizer;
    this.logs = logs;
    this.logger = logger;
    this.panFactory = panFactory;
    this.timer = null;
    this.queue = [];
    this.active = null;
    this.stopping = false;
    this.offlinePolling = false;
    this.lastOfflinePollAt = 0;
    this.offlineStatePath = config?.dataDir ? path.join(config.dataDir, 'automation-offline.json') : '';
    this.offlineState = { accounts: {} };
    this.offlineClients = new Map();
  }

  async start() {
    if (this.timer) return;
    this.stopping = false;
    await this.loadOfflineState();
    this.reconcileSchedules();
    this.ensureNextRuns();
    this.timer = setInterval(() => {
      this.tick().catch((error) => this.logger.warn?.('自动联动检查失败:', error.message));
    }, 15_000);
    this.timer.unref?.();
    setTimeout(() => {
      this.tick().catch((error) => this.logger.warn?.('自动联动首次检查失败:', error.message));
    }, 2500).unref?.();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stopping = true;
  }

  async loadOfflineState() {
    if (!this.offlineStatePath) return;
    try {
      const data = JSON.parse(await fs.readFile(this.offlineStatePath, 'utf8'));
      const accounts = asObject(data?.accounts);
      this.offlineState = { accounts };
    } catch {
      this.offlineState = { accounts: {} };
    }
  }

  async saveOfflineState() {
    if (!this.offlineStatePath) return;
    try {
      await fs.mkdir(path.dirname(this.offlineStatePath), { recursive: true });
      await fs.writeFile(this.offlineStatePath, `${JSON.stringify(this.offlineState, null, 2)}\n`, 'utf8');
    } catch (error) {
      this.logger.warn?.('保存离线任务联动状态失败:', error.message);
    }
  }

  ensureNextRuns() {
    const now = Date.now();
    let changed = false;
    for (const automation of this.store.state.automations) {
      if (automation.trigger.type === 'offline_complete') {
        if (automation.nextRunAt !== null) {
          automation.nextRunAt = null;
          changed = true;
        }
        continue;
      }
      if (automation.enabled !== false && !automation.nextRunAt) {
        automation.nextRunAt = computeNextRun(scheduleTrigger(automation.trigger), now);
        changed = true;
      }
    }
    if (changed) this.store.saveSoon();
  }

  runtimeBusy() {
    const busy = [];
    if (Number(this.sync?.activeCount?.() || 0) > 0) busy.push('STRM 同步');
    if (this.organizer?.applying || (this.organizer?.runningTargets?.size || 0) > 0) busy.push('目录整理');
    if (this.posterwall?.status?.().running) busy.push('海报刮削');
    return busy;
  }

  status() {
    const runtimeBusy = this.runtimeBusy();
    return {
      running: Boolean(this.active),
      active: this.active ? { ...this.active } : null,
      queue: this.queue.map((job) => ({ ...job })),
      runtimeBusy,
      runtimeOccupied: runtimeBusy.length > 0,
    };
  }

  blocksManual() {
    return Boolean(this.active || this.queue.length > 0);
  }

  setActionProgress(percent, label = '', { indeterminate = false } = {}) {
    if (!this.active) return;
    const value = Number(percent);
    const finite = Number.isFinite(value);
    this.active.actionProgress = {
      percent: finite ? Math.max(0, Math.min(100, Math.round(value))) : null,
      label: String(label || '').slice(0, 160),
      indeterminate: indeterminate || !finite,
      updatedAt: new Date().toISOString(),
    };
  }

  reconcileSchedules() {
    const automations = this.store.state.automations.filter((item) => item.enabled !== false);
    const allLibraries = this.store.libraries;
    const allTargets = this.store.state.organizeTargets || [];
    const libraryIds = new Set();
    const targetIds = new Set();
    for (const automation of automations) {
      for (const action of automation.actions || []) {
        if (action.type === 'strm_sync') {
          if (action.libraryId) libraryIds.add(String(action.libraryId));
          else for (const library of allLibraries) libraryIds.add(String(library.id));
        } else if (action.type === 'organize_refresh' || action.type === 'organize_run') {
          if (action.organizeTargetId) targetIds.add(String(action.organizeTargetId));
          else for (const target of allTargets) targetIds.add(String(target.id));
        }
      }
    }
    const now = Date.now();
    const apply = (item, shouldSuspend) => {
      const schedule = item.schedule && typeof item.schedule === 'object' ? item.schedule : {};
      if (shouldSuspend) {
        if (!item.automationScheduleBackup || schedule.mode !== 'manual') {
          item.automationScheduleBackup = {
            schedule: { ...schedule },
            nextRunAt: item.nextRunAt || null,
            suspendedAt: new Date(now).toISOString(),
          };
        }
        item.schedule = { ...schedule, mode: 'manual' };
        item.nextRunAt = null;
        return;
      }
      if (!item.automationScheduleBackup) return;
      const backup = item.automationScheduleBackup;
      item.schedule = backup.schedule && typeof backup.schedule === 'object'
        ? { ...backup.schedule }
        : { mode: 'manual' };
      if (!['manual', 'interval', 'daily', 'weekly'].includes(item.schedule.mode)) {
        item.schedule = { ...item.schedule, mode: 'manual' };
      }
      if (item.schedule.mode === 'manual') {
        item.nextRunAt = null;
      } else {
        const savedNext = Date.parse(backup.nextRunAt || '');
        item.nextRunAt = Number.isFinite(savedNext) && savedNext > now
          ? new Date(savedNext).toISOString()
          : computeNextRun(item.schedule, now);
      }
      delete item.automationScheduleBackup;
    };
    this.store.mutate((state) => {
      for (const library of state.libraries) apply(library, libraryIds.has(String(library.id)));
      for (const target of state.organizeTargets) apply(target, targetIds.has(String(target.id)));
    });
  }

  isBusy(automationId) {
    return this.active?.automationId === automationId
      || this.queue.some((job) => job.automationId === automationId);
  }

  enqueue(automationId, { trigger = 'manual', context = null } = {}) {
    if (this.stopping) return false;
    if (this.isBusy(automationId)) return false;
    const automation = this.store.state.automations.find((item) => item.id === automationId);
    if (!automation) return false;
    this.queue.push({
      automationId,
      name: automation.name,
      trigger,
      queuedAt: new Date().toISOString(),
      context,
    });
    return true;
  }

  runNow(automationId) {
    const automation = this.store.state.automations.find((item) => item.id === automationId);
    if (!automation) throw notFound('自动联动不存在');
    if (this.isBusy(automationId)) throw conflict('该自动联动正在执行或排队中');
    const busy = this.runtimeBusy();
    if (busy.length > 0) {
      throw conflict(`有${busy.join('、')}任务正在执行，请等待完成后再运行自动联动`);
    }
    this.enqueue(automationId, { trigger: 'manual' });
    this.pump();
    return this.status();
  }

  async tick() {
    if (this.stopping) return;
    this.pollOfflineIfDue().catch((error) => this.logger.warn?.('[自动联动] 检查离线任务失败:', error.message));
    this.checkScheduleTriggers();
    this.pump();
  }

  checkScheduleTriggers() {
    const now = Date.now();
    let changed = false;
    for (const automation of this.store.state.automations) {
      if (automation.enabled === false) continue;
      if (automation.trigger.type === 'offline_complete') continue;
      const next = Date.parse(automation.nextRunAt || '');
      if (!Number.isFinite(next)) {
        automation.nextRunAt = computeNextRun(scheduleTrigger(automation.trigger), now);
        changed = true;
        continue;
      }
      if (next > now) continue;
      const nextRunAt = computeNextRun(scheduleTrigger(automation.trigger), now);
      automation.nextRunAt = nextRunAt;
      changed = true;
      if (this.isBusy(automation.id)) {
        this.logs?.warn?.('system', `自动联动跳过：${automation.name}`, {
          detail: '上一次执行尚未完成，本次定时触发已跳过',
        });
        continue;
      }
      this.enqueue(automation.id, { trigger: 'schedule' });
    }
    if (changed) this.store.saveSoon();
  }

  async pollOfflineIfDue() {
    if (this.offlinePolling) return;
    const now = Date.now();
    if (now - this.lastOfflinePollAt < OFFLINE_POLL_MS) return;
    const allOfflineAutomations = this.store.state.automations.filter(
      (item) => item.trigger.type === 'offline_complete',
    );
    if (allOfflineAutomations.length === 0) return;
    const targetAutomations = allOfflineAutomations.filter((item) => item.enabled !== false);
    const accounts = this.store.accounts.filter((account) => (
      account
      && accountHasCredentials(account)
      && ['115', '123', 'guangya'].includes(accountProvider(account))
    ));
    if (accounts.length === 0) return;
    this.lastOfflinePollAt = now;
    this.offlinePolling = true;
    const completed = [];
    let changed = false;
    try {
      for (const account of accounts) {
        let tasks;
        try {
          const clientKey = [
            account.id,
            accountProvider(account),
            accountPanSignature(account, this.store.settings),
            this.store.settings.downloadUserAgent || '',
            this.store.settings.requestIntervalMs || 0,
          ].join('|');
          let pan = this.offlineClients.get(clientKey);
          if (!pan) {
            pan = this.panFactory(panOptionsForAccount(account, this.store.settings, {
              userAgent: this.store.settings.downloadUserAgent,
              requestIntervalMs: this.store.settings.requestIntervalMs,
              writeIntervalMs: 0,
            }));
            this.offlineClients.set(clientKey, pan);
          }
          tasks = await loadOfflineTasks(pan);
        } catch (error) {
          this.logger.warn?.(`[自动联动] 读取离线任务失败（${account.name || account.id}）:`, error.message);
          continue;
        }
        const completedKeys = [];
        const completedTasks = [];
        for (const task of tasks) {
          if (!offlineTaskCompleted(task)) continue;
          const key = String(task?.info_hash || task?.file_id || task?.id || task?.name || '');
          if (!key) continue;
          completedKeys.push(key);
          completedTasks.push({
            key,
            name: String(task?.name || ''),
            fileId: String(task?.file_id || ''),
            infoHash: String(task?.info_hash || ''),
          });
        }
        const entry = this.offlineState.accounts[account.id];
        if (!entry || !entry.initialized) {
          this.offlineState.accounts[account.id] = {
            initialized: true,
            completed: completedKeys.slice(-MAX_COMPLETED_PER_ACCOUNT),
            updatedAt: new Date().toISOString(),
          };
          changed = true;
          continue;
        }
        const known = new Set(Array.isArray(entry.completed) ? entry.completed : []);
        const fresh = completedTasks.filter((task) => !known.has(task.key));
        if (fresh.length > 0) {
          for (const task of fresh) completed.push({
            ...task,
            accountId: account.id,
            accountName: account.name || account.id,
          });
          entry.completed = [...new Set([...(entry.completed || []), ...fresh.map((task) => task.key)])]
            .slice(-MAX_COMPLETED_PER_ACCOUNT);
          entry.updatedAt = new Date().toISOString();
          changed = true;
        }
      }
      if (changed) await this.saveOfflineState();
      if (completed.length > 0) {
        for (const automation of targetAutomations) {
          const current = this.store.state.automations.find((item) => item.id === automation.id);
          if (!current || current.enabled === false) continue;
          if (!this.enqueue(current.id, { trigger: 'offline_complete', context: { tasks: completed } })) {
            this.logs?.warn?.('system', `自动联动跳过：${current.name}`, {
              detail: '离线下载已完成，但该联动正在执行或排队中',
            });
          }
        }
        this.pump();
      }
    } finally {
      this.offlinePolling = false;
    }
  }

  pump() {
    if (this.active || this.stopping) return;
    if (this.runtimeBusy().length > 0) return;
    const job = this.queue.shift();
    if (!job) return;
    this.active = {
      ...job,
      startedAt: new Date().toISOString(),
      actionIndex: 0,
      totalActions: 0,
      currentAction: '',
      actionType: '',
      actionStartedAt: new Date().toISOString(),
      actionProgress: { percent: null, label: '', indeterminate: true },
    };
    this.runWorkflow(job)
      .catch((error) => this.logger.error?.('[自动联动] 执行异常:', error))
      .finally(() => {
        this.active = null;
        this.pump();
      });
  }

  async runWorkflow(job) {
    const automation = this.store.state.automations.find((item) => item.id === job.automationId);
    if (!automation) return;
    const started = Date.now();
    const actions = automation.actions.slice();
    const summaries = [];
    if (this.active) {
      this.active.totalActions = actions.length;
      this.active.currentAction = '';
    }
    this.store.mutate((state) => {
      const item = state.automations.find((entry) => entry.id === automation.id);
      if (!item) return;
      item.lastRunAt = new Date(started).toISOString();
      item.lastStatus = 'running';
      item.lastError = '';
      item.lastSummary = '';
      item.lastTrigger = job.trigger;
      item.lastDurationMs = 0;
    });
    this.logs?.info?.('system', `自动联动开始：${automation.name}`, {
      detail: `触发方式：${triggerText(automation.trigger)}`,
    });
    let failure = null;
    try {
      for (let index = 0; index < actions.length; index += 1) {
        const action = actions[index];
        if (this.stopping) throw new Error('服务正在停止');
        if (this.active) {
          this.active.actionIndex = index;
          this.active.actionType = action.type;
          this.active.currentAction = this.actionLabel(action);
          this.active.actionStartedAt = new Date().toISOString();
          this.active.actionProgress = { percent: null, label: '', indeterminate: true };
        }
        this.logs?.info?.('system', `自动联动执行：${automation.name}`, {
          detail: `${index + 1}/${actions.length} · ${this.actionLabel(action)}`,
        });
        const summary = await this.executeAction(action, automation);
        summaries.push(summary);
      }
    } catch (error) {
      failure = error;
    }
    const durationMs = Date.now() - started;
    const summary = summaries.filter(Boolean).join('；').slice(0, 800);
    this.store.mutate((state) => {
      const item = state.automations.find((entry) => entry.id === automation.id);
      if (!item) return;
      item.lastStatus = failure ? 'failed' : 'success';
      item.lastError = failure ? String(failure.message || '执行失败').slice(0, 500) : '';
      item.lastSummary = summary;
      item.lastDurationMs = durationMs;
      item.updatedAt = new Date().toISOString();
    });
    if (failure) {
      this.logs?.error?.('system', `自动联动失败：${automation.name}`, {
        detail: String(failure.message || '执行失败').slice(0, 400),
      });
    } else {
      this.logs?.info?.('system', `自动联动完成：${automation.name}`, {
        detail: `${summary || '全部任务完成'}（${Math.round(durationMs / 1000)} 秒）`,
      });
    }
  }

  actionLabel(action) {
    const libraryName = action.libraryId
      ? (this.store.findLibrary(action.libraryId)?.name || '指定媒体库')
      : '全部媒体库';
    const targetName = action.organizeTargetId
      ? (this.store.state.organizeTargets.find((target) => target.id === action.organizeTargetId)?.name || '指定目录')
      : '全部整理目录';
    const labels = {
      strm_sync: `STRM 同步：${libraryName}（${action.scanMode === 'rebuild' ? '重建' : '更新'}）`,
      poster_scrape: `刮削元数据：${libraryName}（${action.writeMode === 'overwrite' ? '覆盖' : '补缺'}）`,
      emby_refresh: action.embyMode === 'library'
        ? `Emby 刷库：${action.embyLibraryName || action.embyLibraryId || '指定媒体库'}`
        : 'Emby 全局刷库',
      organize_refresh: `刷新整理目录：${targetName}`,
      organize_run: `执行整理任务：${targetName}`,
      delay: `延时 ${action.seconds} 秒`,
    };
    return labels[action.type] || action.type;
  }

  async executeAction(action, automation = null) {
    switch (action.type) {
      case 'strm_sync':
        return this.executeStrmSync(action, automation);
      case 'poster_scrape':
        return this.executePosterScrape(action);
      case 'emby_refresh':
        return this.executeEmbyRefresh(action);
      case 'organize_refresh':
        return this.executeOrganizeRefresh(action);
      case 'organize_run':
        return this.executeOrganizeRun(action, automation);
      case 'delay':
        await this.delay(action.seconds * 1000, (ratio) => {
          this.setActionProgress(ratio * 100, `延时 ${action.seconds} 秒`);
        });
        return `延时 ${action.seconds} 秒`;
      default:
        throw new Error(`不支持的执行任务：${action.type}`);
    }
  }

  resolveLibraries(libraryId) {
    if (libraryId) {
      const library = this.store.findLibrary(libraryId);
      if (!library) throw new Error('选择的媒体库不存在');
      if (library.enabled === false) throw new Error(`媒体库「${library.name}」已停用`);
      return [library];
    }
    const libraries = this.store.libraries.filter((library) => library.enabled !== false);
    if (libraries.length === 0) throw new Error('没有可用的媒体库');
    return libraries;
  }

  resolvePosterLibraries(libraryId) {
    const libraries = this.posterwall.libraries();
    if (libraryId) {
      const library = libraries.find((item) => item.id === libraryId);
      if (!library) throw new Error('选择的媒体库不存在或没有本地目录');
      return [library];
    }
    const enabledIds = new Set(
      this.store.libraries.filter((library) => library.enabled !== false).map((library) => library.id),
    );
    const enabled = libraries.filter((library) => enabledIds.has(library.id));
    if (enabled.length === 0) throw new Error('没有可刮削的媒体库');
    return enabled;
  }

  resolveOrganizeTargets(targetId) {
    const targets = this.store.state.organizeTargets || [];
    if (targetId) {
      const target = targets.find((item) => item.id === targetId);
      if (!target) throw new Error('选择的整理目录不存在');
      return [target];
    }
    const enabled = targets.filter((target) => target.enabled !== false);
    if (enabled.length === 0) throw new Error('没有可用的整理目录');
    return enabled;
  }

  async executeStrmSync(action, automation = null) {
    const libraries = this.resolveLibraries(action.libraryId);
    const baseUrl = String(this.store.settings.streamBaseUrl || '').trim();
    if (!baseUrl) throw new Error('请先在设置中填写外部访问地址，STRM 同步需要它');
    await this.waitForSyncIdle();
    let tasks;
    const automationName = automation?.name || '';
    const scanMode = action.scanMode === 'rebuild' ? 'rebuild' : 'update';
    if (action.libraryId) {
      tasks = [this.sync.enqueue(action.libraryId, { trigger: 'automation', baseUrl, automationName, scanMode })];
    } else {
      tasks = this.sync.enqueueAll({ trigger: 'automation', baseUrl, automationName, scanMode });
    }
    if (!tasks || tasks.length === 0) throw new Error('没有可执行的 STRM 同步任务');
    for (const task of tasks) await this.waitForSyncTask(task.id);
    return `STRM 同步 ${libraries.length} 个媒体库（${scanMode === 'rebuild' ? '重建/全部重写' : '更新/增量'}）`;
  }

  async waitForSyncIdle() {
    const deadline = Date.now() + SYNC_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (this.stopping) throw new Error('服务正在停止');
      if (this.sync.activeCount() === 0) return;
      await this.sleep(750);
    }
    throw new Error('等待已有同步任务结束超时');
  }

  async waitForSyncTask(taskId) {
    const deadline = Date.now() + SYNC_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (this.stopping) throw new Error('服务正在停止');
      const task = this.store.findTask(taskId);
      if (!task) throw new Error('同步任务不存在');
      const progress = Number(task.progress);
      if (Number.isFinite(progress)) {
        this.setActionProgress(progress, task.phase || 'STRM 同步');
      }
      if (TERMINAL_TASK_STATUSES.has(String(task.status))) {
        if (task.status !== 'success') {
          throw new Error(task.error || task.phase || `同步任务未成功（${task.status}）`);
        }
        return task;
      }
      await this.sleep(750);
    }
    throw new Error('等待 STRM 同步超时');
  }

  async executePosterScrape(action) {
    const libraries = this.resolvePosterLibraries(action.libraryId);
    const writeMode = action.writeMode === 'overwrite' ? 'overwrite' : 'fill';
    let scraped = 0;
    let skipped = 0;
    let failed = 0;
    for (let index = 0; index < libraries.length; index += 1) {
      const library = libraries[index];
      if (this.stopping) throw new Error('服务正在停止');
      await this.waitForPosterIdle();
      try {
        await this.posterwall.startScrape(library.id, { writeMode });
      } catch (error) {
        if (error.code === 'posterwall_empty') {
          skipped += 1;
          continue;
        }
        throw error;
      }
      scraped += 1;
      const deadline = Date.now() + SCRAPE_TIMEOUT_MS;
      while (Date.now() < deadline) {
        if (this.stopping) throw new Error('服务正在停止');
        const job = this.posterwall.status();
        if (!job.running) {
          if (job.stopped) throw new Error('海报刮削被手动停止');
          failed += Number(job.failed) || 0;
          break;
        }
        const total = Number(job.total) || 0;
        const processed = Number(job.processed) || 0;
        if (total > 0) {
          this.setActionProgress(
            ((index + Math.min(1, processed / total)) / libraries.length) * 100,
            `海报刮削：${library.name}`,
          );
        } else {
          this.setActionProgress(null, `海报刮削：${library.name}`, { indeterminate: true });
        }
        await this.sleep(750);
      }
      if (Date.now() >= deadline) throw new Error('等待海报刮削超时');
    }
    return `刮削 ${scraped} 个媒体库（${writeMode === 'overwrite' ? '覆盖' : '补缺'}）${skipped ? `，跳过 ${skipped} 个` : ''}${failed ? `，${failed} 项失败` : ''}`;
  }

  async waitForPosterIdle() {
    const deadline = Date.now() + SCRAPE_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (this.stopping) throw new Error('服务正在停止');
      if (!this.posterwall.status().running) return;
      await this.sleep(750);
    }
    throw new Error('等待已有海报刮削任务超时');
  }

  async executeEmbyRefresh(action) {
    const settings = this.store.settings;
    if (!settings.embyUrl || !settings.embyApiKey) {
      throw new Error('请先在设置中填写 Emby 地址和 API Key');
    }
    if (action.embyMode === 'library') {
      if (!action.embyLibraryId) throw new Error('请选择要刷新的 Emby 媒体库');
      await refreshEmbyLibrary({
        url: settings.embyUrl,
        apiKey: settings.embyApiKey,
        libraryId: action.embyLibraryId,
      });
      return `Emby 刷库：${action.embyLibraryName || action.embyLibraryId}`;
    }
    await refreshEmby({ url: settings.embyUrl, apiKey: settings.embyApiKey });
    return 'Emby 全局刷库';
  }

  async waitForOrganizeIdle() {
    const deadline = Date.now() + ORGANIZE_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (this.stopping) throw new Error('服务正在停止');
      if (this.sync.activeCount() === 0 && !this.organizer.applying && this.organizer.runningTargets.size === 0) {
        return;
      }
      await this.sleep(750);
    }
    throw new Error('等待同步或整理任务结束超时');
  }

  async executeOrganizeRefresh(action) {
    const targets = this.resolveOrganizeTargets(action.organizeTargetId);
    let operations = 0;
    for (const target of targets) {
      if (this.stopping) throw new Error('服务正在停止');
      await this.waitForOrganizeIdle();
      this.setActionProgress(null, `刷新整理：${target.name}`, { indeterminate: true });
      const plan = await this.organizer.preview({
        cid: target.cid,
        allowAI: target.allowAI !== false,
        accountId: target.accountId || '',
        namingMode: target.namingMode === 'av' ? 'av' : 'movie',
        mediaType: ['auto', 'movie', 'tv'].includes(target.mediaType) ? target.mediaType : 'auto',
      });
      operations += Array.isArray(plan?.operations) ? plan.operations.length : 0;
    }
    return `刷新整理目录 ${targets.length} 个，计划 ${operations} 项`;
  }

  async executeOrganizeRun(action, automation = null) {
    const targets = this.resolveOrganizeTargets(action.organizeTargetId);
    let success = 0;
    let failed = 0;
    for (let index = 0; index < targets.length; index += 1) {
      const target = targets[index];
      if (this.stopping) throw new Error('服务正在停止');
      await this.waitForOrganizeIdle();
      this.setActionProgress(
        (index / targets.length) * 100,
        `执行整理：${target.name}`,
        { indeterminate: true },
      );
      const timer = setInterval(() => {
        const current = this.store.state.organizeTargets.find((item) => item.id === target.id);
        if (!current) return;
        const progress = Math.max(0, Math.min(100, Number(current.progress) || 0));
        this.setActionProgress(
          ((index + progress / 100) / targets.length) * 100,
          current.phase || `执行整理：${target.name}`,
        );
      }, 500);
      timer.unref?.();
      let result;
      try {
        result = await this.organizer.runTarget(target, {
          scheduled: false,
          automationName: automation?.name || '',
        });
      } finally {
        clearInterval(timer);
      }
      success += Number(result?.success) || 0;
      failed += Number(result?.failed) || 0;
    }
    return `执行整理 ${targets.length} 个目录，成功 ${success} 项${failed ? `，失败 ${failed} 项` : ''}`;
  }

  async delay(ms, onProgress = null) {
    const total = Math.max(0, Number(ms) || 0);
    const deadline = Date.now() + total;
    while (Date.now() < deadline) {
      if (this.stopping) throw new Error('服务正在停止');
      if (onProgress && total > 0) {
        onProgress(Math.max(0, Math.min(1, (Date.now() - (deadline - total)) / total)));
      }
      await this.sleep(Math.min(500, deadline - Date.now()));
    }
    if (onProgress) onProgress(1);
  }

  async sleep(ms) {
    if (ms <= 0) return;
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
}

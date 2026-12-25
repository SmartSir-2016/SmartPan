import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError, conflict, isAbortError, notFound } from './errors.js';
import {
  accountHasCredentials,
  accountTokenSaver,
  createPanClient,
  panOptionsForAccount,
} from './providers.js';
import { buildStrmContent, ensureWithin, formatBytes, isVideoFile, minVideoSizeBytes, safeSegment, validateBaseUrl } from './strm.js';
import { refreshEmby } from './emby.js';
import { LIBRARY_LOG_LIMIT } from './store.js';
import { libraryNextRunAt } from './schedule.js';

const HIDDEN_DIRS = new Set(['#recycle', '@eadir', '$recycle.bin', 'system volume information']);

function shouldSkipName(name, includeHidden) {
  if (includeHidden) return false;
  if (name.startsWith('.')) return true;
  return HIDDEN_DIRS.has(name.toLowerCase());
}

function matchKeyword(name, keywords) {
  if (!keywords || keywords.length === 0) return '';
  const lower = String(name).toLowerCase();
  return keywords.find((keyword) => lower.includes(keyword)) || '';
}

export function organizerBlockedSourceIds(store, library) {
  const blocked = new Map();
  const targets = Array.isArray(store?.state?.organizeTargets) ? store.state.organizeTargets : [];
  const libraryAccountId = String(
    library?.accountId
    || store?.settings?.activeAccountId
    || store?.activeAccount?.id
    || '',
  ).trim();
  const fallbackAccountId = String(store?.settings?.activeAccountId || store?.activeAccount?.id || '').trim();
  const add = (item, reason) => {
    if (!item) return;
    for (const value of [item.sourceId, item.sourceVideoId]) {
      const id = String(value || '').trim();
      if (id && !blocked.has(id)) blocked.set(id, reason);
    }
  };
  for (const target of targets) {
    const targetAccountId = String(target?.accountId || fallbackAccountId || '').trim();
    if (libraryAccountId && targetAccountId && libraryAccountId !== targetAccountId) continue;
    for (const item of target?.pendingManual || []) add(item, '待手动识别');
    for (const item of target?.pendingDuplicates || []) add(item, '重复冲突未处理');
    for (const item of target?.pendingUnorganized || []) add(item, '尚未整理');
    for (const item of target?.pendingOperations || []) add(item, '尚未整理');
  }
  return blocked;
}

function uniqueSegment(original, used) {
  const base = safeSegment(original);
  const ext = path.extname(base);
  const stem = ext ? base.slice(0, -ext.length) : base;
  let candidate = base;
  let index = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${stem} (${index})${ext}`;
    index += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function throttle(callback, interval = 500) {
  let last = 0;
  return (value) => {
    const now = Date.now();
    if (now - last < interval) return;
    last = now;
    callback(value);
  };
}

/**
 * 只读取云端目录树，不写本地文件。返回值可安全地用于后续清理判断：
 * 只有完整扫描成功后才进入写入阶段。
 */
export async function scanRemoteFiles({
  pan,
  library,
  signal,
  maxDepth = 12,
  maxFiles = 200000,
  blockedIds = new Map(),
  onProgress = () => {},
  onLog = () => {},
}) {
  const extensions = new Set(library.extensions || []);
  const dirKeywords = (library.excludeDirKeywords || []).map((item) => String(item).toLowerCase()).filter(Boolean);
  const fileKeywords = (library.excludeFileKeywords || []).map((item) => String(item).toLowerCase()).filter(Boolean);
  const minSizeBytes = minVideoSizeBytes(library.minVideoSize, library.minVideoSizeUnit);
  const files = [];
  const visited = new Set();
  let scannedDirs = 0;
  let skippedDirs = 0;
  let skippedFiles = 0;
  let skippedSmallFiles = 0;
  let excludedDirs = 0;
  let excludedFiles = 0;
  let blockedFiles = 0;
  let blockedDirs = 0;

  async function walk(cid, relativeDir, depth) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (depth > maxDepth) {
      skippedDirs += 1;
      onLog('warn', `目录层级超过上限：${relativeDir || '/'}`, `最大扫描深度 ${maxDepth} 层`);
      return;
    }
    const blockedReason = blockedIds.get(String(cid));
    if (blockedReason) {
      blockedDirs += 1;
      skippedDirs += 1;
      onLog('warn', `跳过未整理目录：${relativeDir || '/'}`, blockedReason);
      return;
    }
    if (visited.has(cid)) return;
    visited.add(cid);
    scannedDirs += 1;
    onLog('info', `扫描目录：${relativeDir || '/'}`, `第 ${scannedDirs} 个目录`);
    onProgress({
      phase: '正在扫描云端目录',
      dirs: scannedDirs,
      found: files.length,
      currentPath: relativeDir || '/',
    });

    const entries = await pan.listAll(cid, { signal });
    const used = new Set();
    for (const entry of entries) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      if (shouldSkipName(entry.name, library.includeHidden)) {
        if (entry.isDir) skippedDirs += 1;
        else skippedFiles += 1;
        continue;
      }
      const entryBlockedReason = blockedIds.get(String(entry.id));
      if (entryBlockedReason) {
        if (entry.isDir) {
          blockedDirs += 1;
          skippedDirs += 1;
        } else {
          blockedFiles += 1;
          skippedFiles += 1;
        }
        onLog(
          'warn',
          `${entry.isDir ? '跳过未整理目录' : '跳过未整理视频'}：${entry.name}`,
          entryBlockedReason,
        );
        continue;
      }
      if (entry.isDir) {
        const dirHit = matchKeyword(entry.name, dirKeywords);
        if (dirHit) {
          excludedDirs += 1;
          onLog('warn', `排除目录：${entry.name}`, `命中关键词：${dirHit}`);
          continue;
        }
        const segment = uniqueSegment(entry.name, used);
        await walk(
          entry.id,
          relativeDir ? `${relativeDir}/${segment}` : segment,
          depth + 1,
        );
        continue;
      }
      const fileHit = matchKeyword(entry.name, fileKeywords);
      if (fileHit) {
        excludedFiles += 1;
        onLog('warn', `排除文件：${entry.name}`, `命中关键词：${fileHit}`);
        continue;
      }
      if (!isVideoFile(entry.name, extensions)) {
        skippedFiles += 1;
        continue;
      }
      const fileSize = Number(entry.size) || 0;
      if (minSizeBytes > 0 && fileSize > 0 && fileSize < minSizeBytes) {
        skippedSmallFiles += 1;
        skippedFiles += 1;
        onLog(
          'info',
          `跳过小于容量阈值的视频：${entry.name}`,
          `大小 ${formatBytes(fileSize)}，阈值 ${formatBytes(minSizeBytes)}`,
        );
        continue;
      }
      if (!entry.pickCode) {
        skippedFiles += 1;
        onLog('warn', `跳过无 pickcode 文件：${entry.name}`, `目录：${relativeDir || '根目录'}`);
        continue;
      }
      const name = uniqueSegment(entry.name, used);
      const videoPath = relativeDir ? `${relativeDir}/${name}` : name;
      files.push({
        relativeDir,
        name,
        pickCode: entry.pickCode,
        size: fileSize || 0,
        updatedAt: entry.updatedAt,
      });
      onLog('info', `发现视频：${videoPath}`, `大小：${formatBytes(entry.size || 0)}`);
      if (files.length > maxFiles) {
        throw new AppError(400, `媒体库文件超过 ${maxFiles} 个，已停止扫描`, 'too_many_files');
      }
      onProgress({
        phase: '正在扫描云端目录',
        dirs: scannedDirs,
        found: files.length,
        currentPath: relativeDir ? `${relativeDir}/${name}` : name,
      });
    }
  }

  await walk(String(library.remoteCid || '0'), '', 0);
  return {
    files,
    scannedDirs,
    skippedDirs,
    skippedFiles,
    skippedSmallFiles,
    excludedDirs,
    excludedFiles,
    blockedDirs,
    blockedFiles,
    maxDepth,
  };
}

async function writeAtomic(target, content) {
  const dir = path.dirname(target);
  await fs.mkdir(dir, { recursive: true });
  const temp = path.join(dir, `.${path.basename(target)}.${process.pid}.${crypto.randomBytes(3).toString('hex')}.tmp`);
  await fs.writeFile(temp, content, { encoding: 'utf8', mode: 0o644 });
  await fs.rename(temp, target);
}

export async function writeStrmFiles({
  library,
  files,
  outputRoot,
  baseUrl,
  token,
  signal,
  force = false,
  onProgress = () => {},
  onLog = () => {},
}) {
  const libraryRoot = ensureWithin(outputRoot, path.join(outputRoot, library.localDir));
  await fs.mkdir(libraryRoot, { recursive: true });
  const expected = new Set();
  const failures = [];
  let newCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let totalBytes = 0;

  for (let index = 0; index < files.length; index += 1) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const file = files[index];
    const videoExt = path.extname(file.name);
    const strmName = `${path.basename(file.name, videoExt)}.strm`;
    const relative = file.relativeDir ? `${file.relativeDir}/${strmName}` : strmName;
    const target = ensureWithin(libraryRoot, path.join(libraryRoot, relative));
    const legacyName = `${path.basename(file.name)}.strm`;
    const legacyRelative = file.relativeDir ? `${file.relativeDir}/${legacyName}` : legacyName;
    const legacyTarget = ensureWithin(libraryRoot, path.join(libraryRoot, legacyRelative));
    expected.add(target);
    totalBytes += file.size || 0;
    const content = buildStrmContent({
      baseUrl,
      mode: library.playMode,
      pickCode: file.pickCode,
      fileName: file.name,
      token,
      accountId: library.accountId || '',
    });

    const fileStartedAt = Date.now();
    let written = '';
    let writeSucceeded = false;
    try {
      let previous = null;
      try {
        previous = await fs.readFile(target, 'utf8');
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      if (!force && previous === content) {
        skippedCount += 1;
        writeSucceeded = true;
      } else {
        await writeAtomic(target, content);
        writeSucceeded = true;
        if (previous === null) {
          newCount += 1;
          written = '新增';
        } else {
          updatedCount += 1;
          written = '更新';
        }
      }
    } catch (error) {
      failures.push({ path: relative, error: error.message });
      onLog('error', `写入失败：${relative}`, error.message);
    }
    if (writeSucceeded && legacyTarget !== target) {
      await fs.unlink(legacyTarget).catch(() => {});
    }
    if (written) {
      onLog(
        'info',
        `生成 STRM：${relative}`,
        `${written} · 耗时 ${Date.now() - fileStartedAt} ms · 大小 ${formatBytes(file.size || 0)}`,
      );
    }

    onProgress({
      phase: library.playMode === 'redirect' ? '正在写入 302 直链' : '正在写入中转链接',
      processed: index + 1,
      total: files.length,
      found: files.length,
      newCount,
      updatedCount,
      skippedCount,
      totalBytes,
      currentPath: relative,
    });
  }

  return {
    expected,
    newCount,
    updatedCount,
    skippedCount,
    totalBytes,
    failures,
    processed: files.length,
    libraryRoot,
  };
}

async function listChildDirs(root) {
  const dirs = [];
  async function walk(dir) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const target = path.join(dir, entry.name);
      dirs.push(target);
      await walk(target);
    }
  }
  await walk(root);
  return dirs;
}

export async function cleanupOrphans({ libraryRoot, expected, signal, onLog = () => {} }) {
  let removedCount = 0;
  let removedDirs = 0;
  const dirs = [];
  const neededDirs = new Set();
  for (const target of expected) {
    let dir = path.dirname(target);
    while (dir && dir !== libraryRoot && dir.startsWith(`${libraryRoot}${path.sep}`)) {
      neededDirs.add(dir);
      dir = path.dirname(dir);
    }
  }
  const relativeOf = (target) => path.relative(libraryRoot, target).split(path.sep).join('/');
  async function walk(dir) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith('.') || ['@eaDir', '#recycle', 'lost+found', '@tmp'].includes(entry.name)) {
          continue;
        }
        dirs.push(target);
        await walk(target);
      } else if (entry.isFile() && entry.name.endsWith('.strm') && !expected.has(target)) {
        try {
          await fs.unlink(target);
          removedCount += 1;
          onLog('info', `删除失效 STRM：${relativeOf(target)}`, '云端已不存在该视频');
        } catch {
          // 文件可能被占用或已删除，忽略即可
        }
      }
    }
  }
  await walk(libraryRoot);

  for (const dir of dirs.sort((a, b) => b.length - a.length)) {
    if (dir === libraryRoot || neededDirs.has(dir)) continue;
    try {
      const remaining = await fs.readdir(dir);
      if (remaining.length === 0) {
        await fs.rmdir(dir);
        removedDirs += 1;
        onLog('info', `删除空目录：${relativeOf(dir)}`, '清理后目录已为空');
      } else {
        await fs.rm(dir, { recursive: true, force: true });
        removedDirs += 1;
        onLog('info', `删除孤立目录：${relativeOf(dir)}`, '目录内已没有需要保留的 STRM');
      }
    } catch {
      // 目录可能被其他进程占用，忽略即可
    }
  }
  return { removedCount, removedDirs };
}

export class SyncManager {
  constructor({ store, config, logger = console, logs = null, panFactory = (options) => createPanClient(options) }) {
    this.store = store;
    this.config = config;
    this.logger = logger;
    this.logs = logs;
    this.panFactory = panFactory;
    this.queue = [];
    this.running = new Map();
    this.controllers = new Map();
    this.maxConcurrent = 1;
  }

  createTask(library, trigger, automationName = '', scanMode = '') {
    return {
      id: crypto.randomBytes(8).toString('hex'),
      libraryId: library.id,
      libraryName: library.name,
      trigger,
      automationName,
      scanMode: scanMode === 'rebuild' ? 'rebuild' : (scanMode === 'update' ? 'update' : (library.scanMode === 'rebuild' ? 'rebuild' : 'update')),
      status: 'queued',
      phase: '排队中',
      progress: 0,
      processed: 0,
      total: 0,
      found: 0,
      dirs: 0,
      newCount: 0,
      updatedCount: 0,
      removedCount: 0,
      skippedCount: 0,
      totalBytes: 0,
      currentPath: '',
      error: '',
      warning: '',
      createdAt: new Date().toISOString(),
      startedAt: null,
      finishedAt: null,
      durationMs: null,
      canCancel: true,
    };
  }

  enqueue(libraryId, { trigger = 'manual', baseUrl = '', automationName = '', scanMode = '' } = {}) {
    const library = this.store.findLibrary(libraryId);
    if (!library) throw notFound('媒体库不存在');
    if (!library.enabled) throw conflict('该媒体库已停用');
    const pending = [...this.running.values()].find((item) => item.task.libraryId === libraryId);
    if (pending) throw conflict('该媒体库正在同步中');
    const queued = this.queue.find((item) => item.libraryId === libraryId);
    if (queued) throw conflict('该媒体库已在同步队列中');

    const task = this.createTask(library, trigger, automationName, scanMode);
    const job = { task, baseUrl: baseUrl || '' };
    this.store.addTask(task);
    this.queue.push(job);
    this.logs?.info('sync', `同步任务已创建：${library.name}`, {
      taskId: task.id,
      libraryId: library.id,
      detail: `trigger=${trigger}`,
    });
    this.pump();
    return task;
  }

  enqueueAll({ trigger = 'schedule', baseUrl = '', automationName = '', scanMode = '' } = {}) {
    const tasks = [];
    for (const library of this.store.libraries) {
      if (!library.enabled) continue;
      try {
        tasks.push(this.enqueue(library.id, { trigger, baseUrl, automationName, scanMode }));
      } catch {
        // 已在运行/排队的媒体库直接跳过
      }
    }
    return tasks;
  }

  pump() {
    while (this.running.size < this.maxConcurrent && this.queue.length > 0) {
      const job = this.queue.shift();
      const controller = new AbortController();
      this.controllers.set(job.task.id, controller);
      this.running.set(job.task.id, job);
      this.run(job, controller).catch((error) => {
        this.logger.error('同步任务异常退出:', error);
      });
    }
  }

  updateTask(task, patch) {
    Object.assign(task, patch);
    this.store.saveSoon();
  }

  progressReporter(task) {
    return throttle((info) => {
      const patch = { ...info };
      if (info.phase === '正在扫描云端目录') {
        patch.total = 0;
        // 扫描阶段目录总数未知，用已扫描目录数给出一个持续变化的估算进度，避免进度条一直停在 0%。
        patch.progress = Math.min(24, Math.round(2 + Math.log10(Number(info.dirs || 0) + 1) * 8));
      } else if (info.total > 0) {
        patch.progress = Math.min(90, 25 + Math.round((info.processed / info.total) * 65));
      }
      this.updateTask(task, patch);
    }, 350);
  }

  async run(job, controller) {
    const { task } = job;
    const current = this.store.findLibrary(task.libraryId);
    const library = current ? { ...current } : null;
    const started = Date.now();
    const DETAIL_LOG_LIMIT = 240;
    const runLog = [];
    let publishTimer = null;
    let lastPersistAt = 0;
    const writeThrough = () => {
      const target = this.store.findLibrary(task.libraryId);
      if (!target) return;
      target.currentLog = runLog.slice();
      target.lastLogRunAt = new Date().toISOString();
      target.lastLogTaskId = task.id;
    };
    const persistNow = () => {
      writeThrough();
      this.store.saveSoon();
      lastPersistAt = Date.now();
    };
    const schedulePublish = () => {
      if (publishTimer) return;
      publishTimer = setTimeout(() => {
        publishTimer = null;
        writeThrough();
        if (Date.now() - lastPersistAt >= 5000) {
          this.store.saveSoon();
          lastPersistAt = Date.now();
        }
      }, 400);
      publishTimer.unref?.();
    };
    const appendLog = (level, message, detail = '', { immediate = false } = {}) => {
      runLog.push({
        time: new Date().toISOString(),
        level,
        message: String(message).slice(0, 300),
        detail: String(detail).slice(0, 800),
      });
      if (runLog.length > LIBRARY_LOG_LIMIT) runLog.splice(0, runLog.length - LIBRARY_LOG_LIMIT);
      if (immediate) {
        if (publishTimer) {
          clearTimeout(publishTimer);
          publishTimer = null;
        }
        persistNow();
      } else {
        schedulePublish();
      }
    };
    let detailCount = 0;
    let detailCapped = false;
    const detailLog = (level, message, detail = '') => {
      if (detailCapped) return;
      if (detailCount >= DETAIL_LOG_LIMIT) {
        detailCapped = true;
        appendLog('warn', '逐条明细过多，已省略后续明细', '为避免日志过大，后面只记录进度和汇总；完整结果见汇总行');
        return;
      }
      detailCount += 1;
      appendLog(level, message, detail);
    };
    let lastHeartbeatAt = started;
    const heartbeat = (message, detail) => {
      const now = Date.now();
      if (now - lastHeartbeatAt < 8000) return;
      lastHeartbeatAt = now;
      appendLog('info', message, detail);
    };
    const effectiveScanMode = task.scanMode === 'rebuild'
      ? 'rebuild'
      : (task.scanMode === 'update' ? 'update' : (library?.scanMode === 'rebuild' ? 'rebuild' : 'update'));
    const playModeLabel = library?.playMode === 'redirect' ? '302 直链' : '服务端中转';
    const scanModeLabel = effectiveScanMode === 'rebuild' ? '重建（全部重写）' : '更新（增量）';
    const account = library ? (this.store.getAccount(library.accountId) || this.store.activeAccount) : null;
    const triggerLabel = task.trigger === 'schedule'
      ? '定时'
      : task.trigger === 'automation'
        ? `自动联动${task.automationName ? `：${task.automationName}` : ''}`
        : '手动';

    // 每次开始生成时整体替换上一次日志，日志只保留到下一次生成。
    appendLog(
      'info',
      '开始生成 STRM',
      `触发：${triggerLabel} · 账号：${account?.name || account?.userName || '默认'} · 播放模式：${playModeLabel} · 扫描方式：${scanModeLabel} · 本地目录：${library?.localDir || '—'}`,
      { immediate: true },
    );
    this.store.mutate((state) => {
      const target = state.libraries.find((item) => item.id === task.libraryId);
      if (!target) return;
      target.nextRunAt = libraryNextRunAt(
        { ...target, lastAttemptAt: new Date(started).toISOString() },
        started + 1000,
      );
    });
    this.updateTask(task, {
      status: 'running',
      phase: '准备同步',
      startedAt: new Date(started).toISOString(),
      canCancel: true,
    });
    this.logs?.info('sync', `开始同步：${task.libraryName}`, {
      taskId: task.id,
      libraryId: task.libraryId,
      detail: `触发：${triggerLabel}`,
    });

    try {
      if (!library) throw new Error('媒体库已被删除');
      const settings = { ...this.store.settings };
      if (!accountHasCredentials(account) && !(!account && settings.cookie)) {
        throw new AppError(401, '请先在设置中连接 115、123 或光鸭云盘账号', 'pan_not_connected');
      }
      const baseUrl = validateBaseUrl(job.baseUrl || settings.streamBaseUrl);
      const libraryRoot = ensureWithin(this.config.strmDir, path.join(this.config.strmDir, library.localDir));
      const hasOwnInterval = Number(library.requestIntervalMs) > 0;
      const requestIntervalMs = hasOwnInterval ? Number(library.requestIntervalMs) : 300;
      appendLog(
        'info',
        '网盘请求间隔',
        `${requestIntervalMs} 毫秒（${hasOwnInterval ? '媒体库设置' : '默认值'}）`,
      );
      const pan = this.panFactory(panOptionsForAccount(account, settings, {
        requestIntervalMs,
        onTokens: accountTokenSaver(this.store, account?.id || ''),
      }));
      const progress = this.progressReporter(task);

      this.updateTask(task, { phase: '正在扫描云端目录' });
      const scan = await scanRemoteFiles({
        pan,
        library,
        signal: controller.signal,
        maxDepth: settings.maxScanDepth,
        blockedIds: organizerBlockedSourceIds(this.store, library),
        onProgress: (info) => {
          progress(info);
          heartbeat(
            `扫描进行中：已扫描 ${info.dirs} 个目录`,
            `已发现视频 ${info.found} 个 · 当前：${info.currentPath || '/'}`,
          );
        },
        onLog: detailLog,
      });

      this.updateTask(task, {
        phase: '扫描完成，准备写入',
        dirs: scan.scannedDirs,
        found: scan.files.length,
        total: scan.files.length,
        skippedCount: scan.skippedFiles,
        progress: 25,
      });
      appendLog(
        'info',
        '扫描完成',
        `目录 ${scan.scannedDirs} 个，视频 ${scan.files.length} 个；跳过文件 ${scan.skippedFiles} 个（其中小于容量阈值 ${scan.skippedSmallFiles} 个），未整理跳过目录 ${scan.blockedDirs} 个 / 文件 ${scan.blockedFiles} 个，关键词排除目录 ${scan.excludedDirs} 个 / 文件 ${scan.excludedFiles} 个${detailCapped ? '（逐条明细已截断）' : ''}`,
      );
      this.logs?.info('sync', `扫描完成：${task.libraryName}`, {
        taskId: task.id,
        libraryId: task.libraryId,
        detail: `目录 ${scan.scannedDirs} 个，视频 ${scan.files.length} 个`,
      });

      const write = await writeStrmFiles({
        library,
        files: scan.files,
        outputRoot: this.config.strmDir,
        baseUrl,
        token: settings.streamToken,
        signal: controller.signal,
        force: effectiveScanMode === 'rebuild',
        onProgress: (info) => {
          progress(info);
          heartbeat(
            `写入进行中：${info.processed}/${info.total}`,
            `新增 ${info.newCount}，更新 ${info.updatedCount}，未变化 ${info.skippedCount} · 当前：${info.currentPath || ''}`,
          );
        },
        onLog: detailLog,
      });

      this.updateTask(task, {
        phase: '正在清理孤立 STRM',
        progress: 94,
        newCount: write.newCount,
        updatedCount: write.updatedCount,
        skippedCount: write.skippedCount + scan.skippedFiles,
        totalBytes: write.totalBytes,
      });
      appendLog(
        write.failures.length > 0 ? 'warn' : 'info',
        'STRM 写入完成',
        `新增 ${write.newCount}，更新 ${write.updatedCount}，未变化 ${write.skippedCount}，失败 ${write.failures.length}`,
      );
      this.logs?.info('sync', `STRM 写入完成：${task.libraryName}`, {
        taskId: task.id,
        libraryId: task.libraryId,
        detail: `新增 ${write.newCount}，更新 ${write.updatedCount}，跳过 ${write.skippedCount}，失败 ${write.failures.length}`,
      });

      let removedCount = 0;
      let warning = '';
      const noCleanup = Boolean(library.deleteOrphans)
        && scan.files.length === 0
        && Number(library.fileCount) > 0
        && scan.skippedSmallFiles === 0
        && scan.blockedFiles === 0
        && scan.blockedDirs === 0;
      if (noCleanup) {
        warning = '本次未扫描到视频文件，为避免误删已跳过清理';
        appendLog('warn', '跳过清理', warning);
      } else if (library.deleteOrphans) {
        const cleanup = await cleanupOrphans({
          libraryRoot: write.libraryRoot,
          expected: write.expected,
          signal: controller.signal,
          onLog: detailLog,
        });
        removedCount = cleanup.removedCount;
        appendLog(
          'info',
          '清理失效 STRM',
          `删除失效 STRM ${removedCount} 个，删除空目录 ${cleanup.removedDirs} 个`,
        );
      } else {
        appendLog('info', '未开启清理', '保留本地未匹配的 STRM 文件');
      }

      if (write.failures.length > 0) {
        const extra = `有 ${write.failures.length} 个文件写入失败：${write.failures[0].path}`;
        warning = warning ? `${warning}；${extra}` : extra;
        this.logs?.warn('sync', `STRM 写入失败 ${write.failures.length} 个`, {
          taskId: task.id,
          libraryId: task.libraryId,
          detail: write.failures.slice(0, 8).map((item) => `${item.path}：${item.error}`).join('；'),
        });
      }

      let embyWarning = '';
      let embyRefreshed = false;
      if (
        settings.autoRefreshEmby &&
        settings.embyUrl &&
        settings.embyApiKey &&
        (write.newCount + write.updatedCount + removedCount > 0)
      ) {
        try {
          await refreshEmby({ url: settings.embyUrl, apiKey: settings.embyApiKey });
          embyRefreshed = true;
        } catch (error) {
          embyWarning = `Emby 刷新失败：${error.message}`;
        }
      }
      if (embyRefreshed) appendLog('info', 'Emby 已刷新', '已通知 Emby 扫描媒体库');
      if (embyWarning) appendLog('warn', 'Emby 刷新失败', embyWarning);

      const durationMs = Date.now() - started;
      const finalWarning = [warning, embyWarning].filter(Boolean).join('；');
      appendLog(
        finalWarning ? 'warn' : 'info',
        '生成完成',
        `新增 ${write.newCount}，更新 ${write.updatedCount}，清理 ${removedCount}，耗时 ${(durationMs / 1000).toFixed(1)}s${finalWarning ? `；${finalWarning}` : ''}`,
        { immediate: true },
      );
      this.logs?.[finalWarning ? 'warn' : 'info']('sync', `同步完成：${task.libraryName}`, {
        taskId: task.id,
        libraryId: task.libraryId,
        detail: `新增 ${write.newCount}，更新 ${write.updatedCount}，清理 ${removedCount}，耗时 ${(durationMs / 1000).toFixed(1)}s${finalWarning ? `；${finalWarning}` : ''}`,
      });
      this.updateTask(task, {
        status: 'success',
        phase: '同步完成',
        progress: 100,
        processed: write.processed,
        total: write.processed,
        found: scan.files.length,
        removedCount,
        totalBytes: write.totalBytes,
        warning: finalWarning,
        finishedAt: new Date().toISOString(),
        durationMs,
        canCancel: false,
        currentPath: '',
      });

      this.store.mutate((state) => {
        const target = state.libraries.find((item) => item.id === library.id);
        if (!target) return;
        target.lastSyncAt = new Date().toISOString();
        target.lastAttemptAt = new Date().toISOString();
        target.lastStatus = 'success';
        target.lastError = '';
        target.fileCount = scan.files.length;
        target.totalBytes = write.totalBytes;
        target.lastDurationMs = durationMs;
        target.lastTaskId = task.id;
      });
    } catch (error) {
      const aborted = isAbortError(error) || controller.signal.aborted;
      const message = aborted ? '任务已取消' : error.message || '未知错误';
      const durationMs = Date.now() - started;
      appendLog(
        aborted ? 'warn' : 'error',
        aborted ? '任务已取消' : '生成失败',
        aborted ? '' : message,
        { immediate: true },
      );
      this.updateTask(task, {
        status: aborted ? 'canceled' : 'failed',
        phase: aborted ? '已取消' : '同步失败',
        error: aborted ? '' : message,
        finishedAt: new Date().toISOString(),
        durationMs,
        canCancel: false,
        currentPath: '',
      });
      if (!aborted) {
        this.logger.error(`同步失败 [${library?.name || task.libraryName}]:`, error);
        this.logs?.error('sync', `同步失败：${task.libraryName}`, {
          taskId: task.id,
          libraryId: task.libraryId,
          detail: message,
        });
      } else {
        this.logs?.warn('sync', `同步已取消：${task.libraryName}`, {
          taskId: task.id,
          libraryId: task.libraryId,
        });
      }
      this.store.mutate((state) => {
        const target = state.libraries.find((item) => item.id === task.libraryId);
        if (!target) return;
        target.lastAttemptAt = new Date().toISOString();
        target.lastStatus = aborted ? 'canceled' : 'failed';
        target.lastError = aborted ? '' : message;
        target.lastTaskId = task.id;
      });
    } finally {
      this.running.delete(task.id);
      this.controllers.delete(task.id);
      this.store.saveSoon();
      this.pump();
    }
  }

  cancel(taskId) {
    const task = this.store.findTask(taskId);
    if (!task) throw notFound('任务不存在');
    if (task.status === 'queued') {
      this.queue = this.queue.filter((job) => job.task.id !== taskId);
      task.status = 'canceled';
      task.phase = '已取消';
      task.canCancel = false;
      task.finishedAt = new Date().toISOString();
      this.store.saveSoon();
      return { ok: true };
    }
    if (task.status !== 'running') throw conflict('任务已经结束');
    this.controllers.get(taskId)?.abort();
    return { ok: true };
  }

  /**
   * 同一时间到期的多个媒体库只运行最早创建的那个；其余记录为冲突，
   * 等前一个结束后仍保持到期状态，下一轮会按创建时间补跑。
   */
  markScheduleConflict(library, blocker) {
    const now = new Date().toISOString();
    const message = `同一时间已有「${blocker?.name || '其他媒体库'}」正在运行，本次同步已跳过`;
    this.store.mutate((state) => {
      const target = state.libraries.find((item) => item.id === library.id);
      if (!target) return;
      target.lastStatus = 'conflict';
      target.lastError = message;
      target.lastLogRunAt = now;
      target.lastLogTaskId = '';
      target.currentLog = [
        {
          time: now,
          level: 'warn',
          message: '同步冲突，已跳过本次',
          detail: `${message}；同一时间只允许一个媒体库生成 STRM，前一个完成后会按创建时间自动补跑`,
        },
      ];
    });
    this.logs?.warn('sync', `同步冲突：${library.name}`, {
      libraryId: library.id,
      detail: message,
    });
    return message;
  }

  activeForLibrary(libraryId) {
    for (const job of this.running.values()) {
      if (job.task.libraryId === libraryId) return job.task;
    }
    return this.queue.find((job) => job.libraryId === libraryId)?.task || null;
  }

  activeCount() {
    return this.running.size + this.queue.length;
  }

  async stop() {
    for (const job of this.queue) {
      job.task.status = 'canceled';
      job.task.phase = '服务已停止';
    }
    this.queue = [];
    for (const controller of this.controllers.values()) controller.abort();
    const deadline = Date.now() + 5000;
    while (this.running.size > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  async waitIdle(timeoutMs = 30000) {
    const deadline = Date.now() + timeoutMs;
    while (this.activeCount() > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

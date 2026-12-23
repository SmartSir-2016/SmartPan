import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { AppError, badRequest, notFound } from './errors.js';
import {
  accountHasCredentials,
  accountProvider,
  isPanItemId,
  providerLabel,
} from './providers.js';

const MAX_TRANSFER_BYTES = 5 * 1024 * 1024 * 1024;
const MAX_DEPTH = 30;
const JOB_RETENTION_MS = 60 * 60 * 1000;
const MAX_JOBS = 100;

function text(value) {
  return value === undefined || value === null ? '' : String(value);
}

function safeEntryName(value, fallback = '未命名') {
  const name = text(value).trim();
  const base = path.basename(name);
  if (!base || base === '.' || base === '..' || base !== name || /[\\/]/.test(base) || base.length > 255) {
    throw new Error(`文件名不正确：${fallback}`);
  }
  return base;
}

function summarize(nodes) {
  let files = 0;
  let bytes = 0;
  for (const node of nodes) {
    if (node.type === 'file') {
      files += 1;
      bytes += Math.max(0, Number(node.size) || 0);
    } else {
      const child = summarize(node.children || []);
      files += child.files;
      bytes += child.bytes;
    }
  }
  return { files, bytes };
}

export class TransferManager {
  constructor({ store, config, logger, panForAccount }) {
    this.store = store;
    this.config = config;
    this.logger = logger;
    this.panForAccount = panForAccount;
    this.jobs = new Map();
    this.queue = [];
    this.running = false;
    this.closing = false;
  }

  create(input = {}) {
    if (this.closing) throw new AppError(503, 'SmartPan 正在停止，无法开始新的传输', 'transfer_stopping');
    this.#prune();
    const mode = input.mode === 'move' ? 'move' : input.mode === 'copy' ? 'copy' : '';
    if (!mode) throw badRequest('传输模式只能是移动或复制');
    const sourceAccountId = text(input.sourceAccountId).trim();
    const targetAccountId = text(input.targetAccountId).trim();
    if (!sourceAccountId || !targetAccountId) throw badRequest('请选择源网盘账号和目标网盘账号');
    if (sourceAccountId === targetAccountId) throw badRequest('同账号内移动/复制请使用主文件列表操作');
    const source = this.store.getAccount(sourceAccountId);
    const target = this.store.getAccount(targetAccountId);
    if (!source) throw notFound('源网盘账号不存在');
    if (!target) throw notFound('目标网盘账号不存在');
    if (!accountHasCredentials(source)) throw badRequest('源网盘账号尚未连接');
    if (!accountHasCredentials(target)) throw badRequest('目标网盘账号尚未连接');
    if (!['115', '123', 'guangya'].includes(accountProvider(target))) {
      throw badRequest('跨盘传输暂不支持该目标网盘');
    }
    const sourceCid = text(input.sourceCid ?? '0').trim() || '0';
    const targetCid = text(input.targetCid ?? '0').trim() || '0';
    if (!isPanItemId(sourceCid)) throw badRequest('源文件夹 ID 不正确');
    if (!isPanItemId(targetCid)) throw badRequest('目标文件夹 ID 不正确');
    const ids = [...new Set((Array.isArray(input.ids) ? input.ids : []).map((id) => text(id).trim()).filter(Boolean))];
    if (ids.length === 0) throw badRequest('请选择要传输的文件或文件夹');
    if (ids.some((id) => !isPanItemId(id))) throw badRequest('包含不合法的文件 ID');

    const job = {
      id: crypto.randomBytes(8).toString('hex'),
      status: 'queued',
      mode,
      sourceAccountId,
      targetAccountId,
      sourceAccountName: source.name || source.userName || providerLabel(accountProvider(source)),
      targetAccountName: target.name || target.userName || providerLabel(accountProvider(target)),
      sourceProvider: accountProvider(source),
      targetProvider: accountProvider(target),
      sourceCid,
      targetCid,
      sourcePath: text(input.sourcePath).slice(0, 500),
      targetPath: text(input.targetPath).slice(0, 500),
      ids,
      phase: '排队中',
      current: '',
      totalFiles: 0,
      processedFiles: 0,
      totalBytes: 0,
      processedBytes: 0,
      transferredBytes: 0,
      currentBytes: 0,
      currentSize: 0,
      currentPhase: '',
      speed: 0,
      downloadSpeed: 0,
      uploadSpeed: 0,
      error: '',
      createdAt: new Date().toISOString(),
      startedAt: null,
      finishedAt: null,
    };
    this.jobs.set(job.id, job);
    this.queue.push(job);
    this.#pump();
    return this.view(job);
  }

  list() {
    this.#prune();
    const jobs = [...this.jobs.values()]
      .sort((left, right) => (Date.parse(right.createdAt) || 0) - (Date.parse(left.createdAt) || 0))
      .map((job) => this.view(job));
    return {
      jobs,
      activeCount: jobs.filter((job) => ['queued', 'running'].includes(job.status)).length,
    };
  }

  get(id) {
    this.#prune();
    const job = this.jobs.get(String(id || ''));
    if (!job) throw notFound('传输任务不存在');
    return this.view(job);
  }

  close() {
    this.closing = true;
    const now = new Date().toISOString();
    for (const job of this.queue) {
      job.status = 'failed';
      job.phase = '已停止';
      job.error = 'SmartPan 正在停止，任务未执行';
      job.finishedAt = now;
    }
    this.queue.length = 0;
  }

  view(job) {
    const totalBytes = Math.max(0, Number(job.totalBytes) || 0);
    const transferredBytes = Math.max(0, Math.min(
      totalBytes || Infinity,
      Math.round(Number(job.transferredBytes) || Number(job.processedBytes) || 0),
    ));
    const progress = job.status === 'done'
      ? 100
      : totalBytes > 0
        ? Math.min(100, Math.round((transferredBytes / totalBytes) * 100))
        : job.totalFiles > 0
          ? Math.min(100, Math.round((job.processedFiles / job.totalFiles) * 100))
          : 0;
    return {
      id: job.id,
      status: job.status,
      mode: job.mode,
      sourceAccountId: job.sourceAccountId,
      targetAccountId: job.targetAccountId,
      sourceAccountName: job.sourceAccountName,
      targetAccountName: job.targetAccountName,
      sourceProvider: job.sourceProvider,
      targetProvider: job.targetProvider,
      sourceCid: job.sourceCid,
      targetCid: job.targetCid,
      sourcePath: job.sourcePath,
      targetPath: job.targetPath,
      phase: job.phase,
      current: job.current,
      totalFiles: job.totalFiles,
      processedFiles: job.processedFiles,
      totalBytes: job.totalBytes,
      processedBytes: job.processedBytes,
      transferredBytes,
      currentBytes: job.currentBytes || 0,
      currentSize: job.currentSize || 0,
      currentPhase: job.currentPhase || '',
      speed: job.speed || 0,
      downloadSpeed: job.downloadSpeed || 0,
      uploadSpeed: job.uploadSpeed || 0,
      progress,
      error: job.error,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt,
    };
  }

  #prune() {
    const cutoff = Date.now() - JOB_RETENTION_MS;
    for (const [id, job] of this.jobs) {
      if (!['queued', 'running'].includes(job.status)) {
        const finished = Date.parse(job.finishedAt || job.createdAt) || 0;
        if (finished < cutoff) this.jobs.delete(id);
      }
    }
    if (this.jobs.size <= MAX_JOBS) return;
    const finished = [...this.jobs.values()]
      .filter((job) => ['done', 'failed'].includes(job.status))
      .sort((left, right) => (Date.parse(left.finishedAt || left.createdAt) || 0) - (Date.parse(right.finishedAt || right.createdAt) || 0));
    for (const job of finished) {
      if (this.jobs.size <= MAX_JOBS) break;
      this.jobs.delete(job.id);
    }
  }

  #pump() {
    if (this.running || this.closing) return;
    const job = this.queue.shift();
    if (!job) return;
    this.running = true;
    this.#run(job)
      .catch(() => {})
      .finally(() => {
        this.running = false;
        this.#pump();
      });
  }

  async #run(job) {
    let tempDir = '';
    let failure = null;
    try {
      const source = this.store.getAccount(job.sourceAccountId);
      const target = this.store.getAccount(job.targetAccountId);
      if (!source) throw new Error('源网盘账号已被删除');
      if (!target) throw new Error('目标网盘账号已被删除');
      if (!accountHasCredentials(source)) throw new Error('源网盘账号尚未连接');
      if (!accountHasCredentials(target)) throw new Error('目标网盘账号尚未连接');
      const targetProvider = accountProvider(target);
      if (!['115', '123', 'guangya'].includes(targetProvider)) {
        throw new Error('跨盘传输暂不支持该目标网盘');
      }
      const sourcePan = this.panForAccount(source.id);
      const targetPan = this.panForAccount(target.id);
      let targetUserId = text(target.userId).trim();
      if (targetProvider === '115' && !targetUserId) {
        const detail = await targetPan.getAccountDetail();
        targetUserId = text(detail?.userId).trim();
        if (targetUserId) {
          this.store.upsertAccount({
            ...target,
            ...detail,
            id: target.id,
            provider: '115',
            connected: true,
          });
        }
      }
      if (targetProvider === '115' && !targetUserId) {
        throw new Error('目标 115 账号缺少用户 ID，请先刷新账号后再重试');
      }

      job.status = 'running';
      job.startedAt = new Date().toISOString();
      job.phase = '读取源目录';
      const plan = await this.#buildPlan(sourcePan, job.sourceCid, job.ids);
      const summary = summarize(plan);
      job.totalFiles = summary.files;
      job.totalBytes = summary.bytes;
      tempDir = path.join(this.config.dataDir, 'transfer-tmp', job.id);
      await fs.mkdir(tempDir, { recursive: true, mode: 0o700 });
      const context = {
        job,
        mode: job.mode,
        sourcePan,
        targetPan,
        targetProvider,
        targetUserId,
        tempDir,
      };
      await this.#executeNodes(plan, context, job.targetCid);
    } catch (error) {
      failure = error;
    } finally {
      if (tempDir) await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
    if (failure) {
      job.status = 'failed';
      job.phase = '失败';
      job.error = failure?.message || '传输失败';
      job.finishedAt = new Date().toISOString();
      this.logger?.warn?.(`跨盘传输失败：${job.error}`);
      return;
    }
    job.status = 'done';
    job.phase = '完成';
    job.current = '';
    job.currentBytes = 0;
    job.currentSize = 0;
    job.currentPhase = '';
    job.speed = 0;
    job.downloadSpeed = 0;
    job.uploadSpeed = 0;
    job.transferredBytes = job.totalBytes;
    job.finishedAt = new Date().toISOString();
    this.logger?.info?.(`跨盘${job.mode === 'move' ? '移动' : '复制'}完成：${job.sourceAccountName} → ${job.targetAccountName}，${job.processedFiles}/${job.totalFiles} 个文件`);
  }

  async #buildPlan(pan, sourceCid, ids) {
    const listing = await pan.listAll(sourceCid);
    const byId = new Map(listing.map((item) => [String(item.id), item]));
    const nodes = [];
    for (const id of ids) {
      const item = byId.get(String(id));
      if (!item) throw new Error(`源文件不存在或已被移动：${id}`);
      nodes.push(await this.#planItem(pan, item, 0, ''));
    }
    return nodes;
  }

  async #planItem(pan, item, depth, parentPath) {
    if (depth > MAX_DEPTH) throw new Error(`源目录层级超过 ${MAX_DEPTH} 层，已停止传输`);
    const name = safeEntryName(item.name, text(item.id));
    const relativePath = parentPath ? `${parentPath}/${name}` : name;
    if (!item.isDir) {
      const size = Math.max(0, Number(item.size) || 0);
      if (size > MAX_TRANSFER_BYTES) {
        throw new Error(`文件超过 5GB，暂不支持跨盘传输：${relativePath}`);
      }
      return {
        type: 'file',
        id: text(item.id),
        pickCode: text(item.pickCode || item.id),
        name,
        size,
        relativePath,
      };
    }
    const children = await pan.listAll(item.id);
    const nodes = [];
    for (const child of children) {
      nodes.push(await this.#planItem(pan, child, depth + 1, relativePath));
    }
    return {
      type: 'folder',
      id: text(item.id),
      name,
      relativePath,
      children: nodes,
    };
  }

  async #executeNodes(nodes, context, targetParentCid) {
    for (const node of nodes) {
      if (node.type === 'folder') {
        context.job.phase = '创建目标文件夹';
        context.job.current = node.relativePath;
        const targetCid = await this.#ensureTargetFolder(context.targetPan, targetParentCid, node.name);
        await this.#executeNodes(node.children || [], context, targetCid);
        if (context.mode === 'move') {
          context.job.phase = '删除源文件夹';
          context.job.current = node.relativePath;
          await context.sourcePan.delete([node.id]);
        }
      } else {
        await this.#transferFile(node, context, targetParentCid);
      }
    }
  }

  async #ensureTargetFolder(targetPan, parentCid, name) {
    try {
      return await targetPan.mkdir(parentCid, name);
    } catch (error) {
      const children = await targetPan.listAll(parentCid).catch(() => []);
      const existing = children.find((item) => item.isDir && item.name === name);
      if (existing) return String(existing.id);
      throw error;
    }
  }

  #startProgress(job, phase, size) {
    const tracker = {
      job,
      phase,
      size: Math.max(0, Number(size) || 0),
      bytes: 0,
      lastAt: Date.now(),
      lastBytes: 0,
      lastPublishAt: 0,
      speed: 0,
    };
    job.currentPhase = phase;
    job.currentSize = tracker.size;
    job.currentBytes = 0;
    job.speed = 0;
    job.downloadSpeed = 0;
    job.uploadSpeed = 0;
    job.transferredBytes = this.#transferredBytes(job, tracker);
    return tracker;
  }

  #updateProgress(tracker, bytes, { force = false } = {}) {
    if (!tracker) return;
    const value = Math.max(0, Number(bytes) || 0);
    tracker.bytes = tracker.size > 0 ? Math.min(value, tracker.size) : value;
    const now = Date.now();
    if (!force && now - tracker.lastPublishAt < 200) return;
    const elapsed = (now - tracker.lastAt) / 1000;
    if (elapsed >= 0.2) {
      const delta = Math.max(0, tracker.bytes - tracker.lastBytes);
      const instant = delta / elapsed;
      tracker.speed = tracker.speed > 0
        ? tracker.speed * 0.65 + instant * 0.35
        : instant;
      tracker.lastAt = now;
      tracker.lastBytes = tracker.bytes;
    }
    tracker.lastPublishAt = now;
    const job = tracker.job;
    job.currentPhase = tracker.phase;
    job.currentSize = tracker.size;
    job.currentBytes = tracker.bytes;
    job.speed = Math.max(0, Math.round(tracker.speed));
    if (tracker.phase === 'download') job.downloadSpeed = job.speed;
    else job.uploadSpeed = job.speed;
    job.transferredBytes = this.#transferredBytes(job, tracker);
  }

  #transferredBytes(job, tracker) {
    const total = Math.max(0, Number(job.totalBytes) || 0);
    const base = Math.max(0, Number(job.processedBytes) || 0);
    const size = Math.max(0, Number(tracker?.size ?? job.currentSize) || 0);
    const bytes = Math.max(0, Number(tracker?.bytes ?? job.currentBytes) || 0);
    if (!size) return total > 0 ? Math.min(total, base) : base;
    const ratio = Math.max(0, Math.min(1, bytes / size));
    const phase = tracker?.phase || job.currentPhase;
    const fraction = phase === 'upload' ? 0.5 + ratio * 0.5 : ratio * 0.5;
    const value = base + size * fraction;
    return total > 0 ? Math.min(total, value) : value;
  }

  #completeFileProgress(job, size) {
    job.processedFiles += 1;
    job.processedBytes += Math.max(0, Number(size) || 0);
    job.currentBytes = 0;
    job.currentSize = 0;
    job.currentPhase = '';
    job.speed = 0;
    job.downloadSpeed = 0;
    job.uploadSpeed = 0;
    job.transferredBytes = Math.min(
      Math.max(0, Number(job.totalBytes) || job.processedBytes),
      job.processedBytes,
    );
  }

  async #transferFile(node, context, targetParentCid) {
    const { job } = context;
    job.current = node.relativePath;
    job.phase = '下载源文件';
    const tempPath = path.join(context.tempDir, `${crypto.randomBytes(8).toString('hex')}.part`);
    const downloadTracker = this.#startProgress(job, 'download', node.size);
    try {
      await this.#downloadToFile(node, context, tempPath, downloadTracker);
      const stat = await fs.stat(tempPath);
      if (!stat.size) throw new Error(`源文件为空：${node.relativePath}`);
      if (stat.size > MAX_TRANSFER_BYTES) throw new Error(`文件超过 5GB，暂不支持跨盘传输：${node.relativePath}`);
      if (!downloadTracker.size) downloadTracker.size = stat.size;
      this.#updateProgress(downloadTracker, stat.size, { force: true });
      job.phase = `上传到 ${providerLabel(context.targetProvider)}`;
      const uploadTracker = this.#startProgress(job, 'upload', stat.size);
      await context.targetPan.uploadFile(
        tempPath,
        node.name,
        String(targetParentCid),
        context.targetProvider === '115' ? context.targetUserId : '',
        {
          size: stat.size,
          onProgress: (bytes) => this.#updateProgress(uploadTracker, bytes),
        },
      );
      this.#updateProgress(uploadTracker, stat.size, { force: true });
      if (context.mode === 'move') {
        job.phase = '删除源文件';
        await context.sourcePan.delete([node.id]);
      }
      this.#completeFileProgress(job, stat.size);
    } finally {
      await fs.unlink(tempPath).catch(() => {});
    }
  }

  async #downloadToFile(node, context, tempPath, tracker = null) {
    let download = await context.sourcePan.resolveDownload(node.pickCode);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const headers = {
        ...context.sourcePan.streamHeaders({
          userAgent: download.userAgent || context.sourcePan.userAgent || this.store.settings.downloadUserAgent,
        }),
        Accept: '*/*',
        'Accept-Encoding': 'identity',
      };
      const response = await fetch(download.url, {
        method: 'GET',
        headers,
        redirect: 'follow',
      });
      if ([401, 403, 404].includes(response.status) && attempt === 0) {
        await response.body?.cancel().catch(() => {});
        context.sourcePan.invalidateDownload?.(node.pickCode);
        download = await context.sourcePan.resolveDownload(node.pickCode, { force: true });
        continue;
      }
      if (!response.ok) {
        const status = response.status;
        await response.body?.cancel().catch(() => {});
        throw new Error(`源文件下载失败（HTTP ${status}）：${node.relativePath}`);
      }
      const length = Number(response.headers.get('content-length') || 0);
      if (length > MAX_TRANSFER_BYTES) {
        await response.body?.cancel().catch(() => {});
        throw new Error(`文件超过 5GB，暂不支持跨盘传输：${node.relativePath}`);
      }
      if (!response.body) throw new Error(`源文件下载没有返回内容：${node.relativePath}`);
      if (tracker && !tracker.size && length > 0) {
        tracker.size = length;
        tracker.job.currentSize = length;
      }
      let received = 0;
      const counter = new Transform({
        transform: (chunk, encoding, callback) => {
          received += chunk.length;
          this.#updateProgress(tracker, received);
          callback(null, chunk);
        },
      });
      await pipeline(Readable.fromWeb(response.body), counter, createWriteStream(tempPath));
      return;
    }
    throw new Error(`源文件下载失败：${node.relativePath}`);
  }
}

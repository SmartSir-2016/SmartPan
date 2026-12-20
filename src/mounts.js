import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function safeName(value, fallback = 'mount') {
  return String(value || fallback)
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 60) || fallback;
}

export class MountManager {
  constructor({
    store,
    config,
    logger = console,
    webdav,
    spawnImpl = spawn,
    startupDelayMs = 1200,
    isFuseAvailable = () => existsSync('/dev/fuse'),
    unmountImpl = async (target) => {
      await new Promise((resolve) => {
        execFile('fusermount3', ['-u', '-z', target], () => resolve());
      });
      await new Promise((resolve) => {
        execFile('umount', ['-l', target], () => resolve());
      });
    },
  }) {
    this.store = store;
    this.config = config;
    this.logger = logger;
    this.webdav = webdav;
    this.spawnImpl = spawnImpl;
    this.startupDelayMs = startupDelayMs;
    this.isFuseAvailable = isFuseAvailable;
    this.unmountImpl = unmountImpl;
    this.processes = new Map();
    this.configFile = path.join(config.dataDir, 'rclone.conf');
    this.logDir = path.join(config.dataDir, 'mounts');
  }

  get settings() {
    return this.store.state.mounts;
  }

  get points() {
    return Array.isArray(this.settings?.points) ? this.settings.points : [];
  }

  findPoint(id) {
    return this.points.find((point) => point.id === id) || null;
  }

  statusFor(point) {
    const record = this.processes.get(point.id);
    if (record?.child && record.child.exitCode === null) {
      return { running: true, error: '', pid: record.child.pid || null, startedAt: record.startedAt };
    }
    return {
      running: false,
      error: record?.error || '',
      pid: null,
      startedAt: record?.startedAt || null,
    };
  }

  status() {
    return {
      running: this.points.filter((point) => this.statusFor(point).running).length,
      fuseAvailable: this.isFuseAvailable(),
      root: this.settings.root,
      points: this.points.map((point) => ({
        id: point.id,
        ...this.statusFor(point),
      })),
    };
  }

  rclonePathFor(point) {
    const folder = this.webdav?.accountFolders().find((item) => item.account.id === point.accountId);
    if (!folder) return null;
    return `smartpan-${point.accountId}`;
  }

  async ensureDirectories() {
    await fs.mkdir(this.settings.root, { recursive: true }).catch(() => {});
    await fs.mkdir(this.logDir, { recursive: true }).catch(() => {});
    if (this.settings.cache?.enabled) {
      await fs.mkdir(this.settings.cache.dir, { recursive: true }).catch(() => {});
    }
  }

  async writeConfig() {
    const folders = this.webdav?.accountFolders() || [];
    const port = this.webdav?.port || 5211;
    const lines = [
      '# 由 SmartPan 自动生成；rclone 通过本机 WebDAV 读取网盘',
    ];
    for (const item of folders) {
      const url = `http://127.0.0.1:${port}/dav/${encodeURIComponent(item.folder)}`;
      lines.push(
        '',
        `[smartpan-${item.account.id}]`,
        'type = webdav',
        `url = ${url}`,
        'vendor = other',
      );
    }
    await fs.writeFile(this.configFile, `${lines.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });
  }

  updateRecord(id, patch) {
    const current = this.processes.get(id) || {};
    this.processes.set(id, { ...current, ...patch });
  }

  async startPoint(point, { automatic = false } = {}) {
    if (!point) throw new Error('挂载点不存在');
    if (!this.settings.enabled && !automatic) throw new Error('请先启用本地挂载服务');
    const existing = this.statusFor(point);
    if (existing.running) return existing;
    if (!this.isFuseAvailable()) {
      throw new Error('容器内没有 /dev/fuse，请使用 docker-compose.fuse.yml 启动容器');
    }
    if (!this.webdav?.status().running) {
      throw new Error('WebDAV 服务未运行，请先在「文件共享 → WebDAV」启用');
    }
    const remote = this.rclonePathFor(point);
    if (!remote) throw new Error('账号不存在或未登录');
    await this.ensureDirectories();
    await this.writeConfig();
    const mountPath = String(point.mountPath || '');
    if (!mountPath.startsWith(`${this.settings.root}/`)) {
      throw new Error('挂载点目录必须位于 /app/mounts 下');
    }
    // 容器异常退出后宿主机可能留下 Transport endpoint is not connected 的旧挂载，先尝试清理。
    try {
      await this.unmountImpl(mountPath);
    } catch {
      // 没有旧挂载时忽略
    }
    await fs.mkdir(mountPath, { recursive: true }).catch(() => {});
    const logPath = path.join(this.logDir, `${point.id}.log`);
    const cache = this.settings.cache || {};
    const args = [
      'mount',
      `${remote}:${String(point.remotePath || '').replace(/^\/+|\/+$/g, '')}`,
      mountPath,
      '--config',
      this.configFile,
      '--read-only',
      '--allow-other',
      '--dir-cache-time',
      '1m',
      '--poll-interval',
      '0',
      '--umask',
      '002',
      '--log-level',
      'INFO',
      '--log-file',
      logPath,
    ];
    if (cache.enabled !== false) {
      args.push(
        '--vfs-cache-mode',
        'full',
        '--vfs-cache-max-size',
        `${Math.max(1, Number(cache.maxSizeGb) || 10)}G`,
        '--vfs-cache-max-age',
        `${Math.max(1, Number(cache.maxAgeDays) || 7) * 24}h`,
        '--cache-dir',
        cache.dir || '/data/fuse_read_cache',
      );
    } else {
      args.push('--vfs-cache-mode', 'off');
    }
    const uid = process.getuid?.();
    const gid = process.getgid?.();
    if (Number.isInteger(uid)) args.push('--uid', String(uid));
    if (Number.isInteger(gid)) args.push('--gid', String(gid));

    let child;
    try {
      child = this.spawnImpl('rclone', args, {
        cwd: this.config.dataDir,
        env: process.env,
        stdio: ['ignore', 'ignore', 'pipe'],
      });
    } catch (error) {
      const message = error.code === 'ENOENT'
        ? '容器内没有 rclone，请重新构建镜像'
        : `启动 rclone 失败：${error.message}`;
      this.updateRecord(point.id, { error: message, startedAt: null });
      throw new Error(message);
    }
    const record = {
      child,
      error: '',
      startedAt: new Date().toISOString(),
      logPath,
      stderr: '',
      stopping: false,
    };
    this.processes.set(point.id, record);
    child.stderr?.on('data', (chunk) => {
      record.stderr = `${record.stderr}${chunk}`.slice(-4000);
    });
    child.on('error', (error) => {
      record.error = error.code === 'ENOENT' ? '容器内没有 rclone' : error.message;
    });
    child.on('exit', (code, signal) => {
      if (record.stopping) return;
      const tail = record.stderr.trim().split(/\r?\n/).filter(Boolean).slice(-2).join('；');
      record.error = `rclone 已退出（${signal || code}）${tail ? `：${tail}` : ''}`;
      record.child = null;
    });

    await sleep(this.startupDelayMs);
    if (child.exitCode !== null && child.exitCode !== undefined) {
      const tail = record.stderr.trim().split(/\r?\n/).filter(Boolean).slice(-2).join('；');
      throw new Error(`本地挂载启动失败${tail ? `：${tail}` : ''}`);
    }
    return this.statusFor(point);
  }

  async stopPoint(id) {
    const record = this.processes.get(id);
    if (!record) return;
    record.stopping = true;
    const child = record.child;
    if (child && child.exitCode === null) {
      child.kill('SIGTERM');
      const deadline = Date.now() + 2500;
      while (child.exitCode === null && Date.now() < deadline) {
        await sleep(100);
      }
      if (child.exitCode === null) child.kill('SIGKILL');
    }
    record.child = null;
    record.error = '';
    record.stopping = false;
  }

  async start() {
    if (!this.settings?.enabled) return;
    await this.ensureDirectories();
    for (const point of this.points) {
      if (point.autoStart === false) continue;
      try {
        await this.startPoint(point, { automatic: true });
      } catch (error) {
        this.logger.warn?.(`本地挂载启动失败 [${point.name}]: ${error.message}`);
        this.updateRecord(point.id, { error: error.message, startedAt: null });
      }
    }
  }

  async stop() {
    for (const point of this.points) {
      await this.stopPoint(point.id);
    }
    this.processes.clear();
  }

  async reload() {
    await this.stop();
    await this.start();
  }
}

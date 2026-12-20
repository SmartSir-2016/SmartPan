import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { authRequiredForConfig, loadConfig } from './config.js';
import { Store } from './store.js';
import { SyncManager } from './sync.js';
import { Auth } from './auth.js';
import { createApi, apiError } from './api.js';
import { ensureWithin } from './strm.js';
import { resolve115Versions } from './pan115.js';
import { accountConnected } from './providers.js';
import { EmbyProxyManager } from './emby-proxy.js';
import { Organizer } from './organizer.js';
import { PosterWall } from './posterwall.js';
import { LogStore } from './logs.js';
import { WebDAVManager } from './webdav.js';
import { MountManager } from './mounts.js';
import { libraryNextRunAt, planDueLibraries } from './schedule.js';
import { AutomationManager } from './automation.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const PUBLIC_API = new Set([
  '/api/health',
  '/api/session',
  '/api/login',
  '/api/logout',
]);

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
}

async function serveStatic(req, res, pathname, publicDir) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  let target;
  try {
    target = ensureWithin(publicDir, path.join(publicDir, relative));
  } catch {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let stat;
  try {
    stat = await fs.stat(target);
    if (stat.isDirectory()) target = path.join(target, 'index.html');
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  let content;
  try {
    content = await fs.readFile(target);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': content.length,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  if (req.method === 'HEAD') res.end();
  else res.end(content);
}

function startScheduler({ store, sync, logger }) {
  const timer = setInterval(() => {
    try {
      const settings = { ...store.settings };
      const hasAccount = store.accounts.some((item) => item.cookie) || Boolean(settings.cookie);
      if (!hasAccount || !settings.streamBaseUrl) return;
      if (sync.activeCount() > 0) return;
      const now = Date.now();
      const enabled = store.libraries.filter((library) => library.enabled !== false);
      if (enabled.length === 0) return;
      const { due, first, conflicts } = planDueLibraries({
        libraries: enabled,
        settings,
        now,
      });
      if (!first) return;
      logger.info(`自动同步：${due.length} 个媒体库到期，先运行「${first.name}」`);
      try {
        sync.enqueue(first.id, { trigger: 'schedule', baseUrl: settings.streamBaseUrl });
      } catch (error) {
        logger.warn?.('自动同步入队失败:', error.message);
        return;
      }
      // 同一时间只允许一个媒体库运行；其余到期媒体库标记为冲突，稍后按创建时间补跑。
      for (const library of conflicts) {
        sync.markScheduleConflict(library, first);
      }
      // daily/weekly 的 nextRunAt 由任务启动时更新；这里兜底修正缺失的计划时间。
      store.mutate((state) => {
        for (const library of state.libraries) {
          const mode = library.schedule?.mode;
          if ((mode === 'daily' || mode === 'weekly') && !library.nextRunAt) {
            library.nextRunAt = libraryNextRunAt(library, now);
          }
        }
      });
    } catch (error) {
      logger.warn?.('自动同步检查失败:', error.message);
    }
  }, 60_000);
  timer.unref?.();
  return () => clearInterval(timer);
}

export function createApplication({ config, logger = console }) {
  const store = new Store({
    file: path.join(config.dataDir, 'config.json'),
    logger,
  });
  const logs = new LogStore({
    file: path.join(config.dataDir, 'logs.jsonl'),
    logger,
  });
  const sync = new SyncManager({ store, config, logger, logs });
  const auth = new Auth({
    store,
    enabled: authRequiredForConfig(config),
    envUsername: config.authUsername || '',
    envPassword: config.password || '',
    logger,
  });
  const proxies = new EmbyProxyManager({ store, config, logger });
  const organizer = new Organizer({ store, config, logger, logs, sync });
  const posterwall = new PosterWall({ store, config, logger, organizer, logs });
  const automations = new AutomationManager({
    store,
    config,
    sync,
    posterwall,
    organizer,
    logs,
    logger,
  });
  const webdav = new WebDAVManager({ store, config, logger, port: config.webdavPort });
  const mounts = new MountManager({ store, config, logger, webdav });
  const api = createApi({
    config,
    store,
    sync,
    auth,
    proxies,
    organizer,
    logs,
    logger,
    webdav,
    mounts,
    posterwall,
    automations,
  });
  let server;
  let stopScheduler = () => {};

  async function start() {
    await fs.mkdir(config.dataDir, { recursive: true, mode: 0o700 });
    await fs.mkdir(config.strmDir, { recursive: true });
    await fs.rm(path.join(config.dataDir, 'transfer-tmp'), { recursive: true, force: true }).catch(() => {});
    await store.init();
    await logs.init();
    auth.initialize();
    logs.info('system', 'SmartPan 已启动', { detail: `版本 ${config.version}，数据目录 ${config.dataDir}` });
    if (!store.accounts.some((account) => accountConnected(account))) {
      store.mutate((state) => {
        state.account = {
          connected: false,
          provider: '115',
          userName: '',
          userId: '',
          vip: false,
          vipLabel: '',
          checkedAt: null,
        };
      });
    }
    server = http.createServer(async (req, res) => {
      securityHeaders(res);
      const started = Date.now();
      let url;
      try {
        url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bad Request');
        return;
      }

      res.on('finish', () => {
        if (!url.pathname.startsWith('/api/play/')) {
          logger.info?.(`${req.method} ${url.pathname} ${res.statusCode} ${Date.now() - started}ms`);
        }
      });

      try {
        if (url.pathname.startsWith('/api/play/')) {
          await api.handle(req, res, url);
          return;
        }
        if (url.pathname.startsWith('/api/')) {
          const publicRoute = PUBLIC_API.has(url.pathname);
          if (!publicRoute && !auth.isAuthenticated(req)) {
            res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ error: '请先登录', code: 'unauthorized' }));
            return;
          }
          await api.handle(req, res, url);
          return;
        }
        await serveStatic(req, res, url.pathname, config.publicDir);
      } catch (error) {
        apiError(res, error, logger);
      }
    });
    server.requestTimeout = 2 * 60 * 60 * 1000;
    server.headersTimeout = 60_000;
    server.keepAliveTimeout = 65_000;
    server.timeout = 0;

    await proxies.startAll();

    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(config.port, config.host, () => {
        server.off('error', reject);
        resolve();
      });
    });
    stopScheduler = startScheduler({ store, sync, logger });
    organizer.startScheduler();
    await automations.start();
    await webdav.start();
    await mounts.start();
    logger.info(
      `SmartPan ${config.version} 已启动：http://${config.host === '0.0.0.0' ? '127.0.0.1' : config.host}:${config.port}`,
    );
    logger.info(`数据目录 ${config.dataDir}，STRM 目录 ${config.strmDir}`);
    if (auth.required) logger.info(`管理登录已开启（账号：${auth.username}）`);
    return { store, sync, auth, server };
  }

  async function stop() {
    automations.stop();
    stopScheduler();
    organizer.stopScheduler();
    api.close();
    await mounts.stop();
    await webdav.stop();
    await proxies.stop();
    await sync.stop();
    logs.info('system', 'SmartPan 正在停止');
    await store.close().catch((error) => logger.error('关闭时保存配置失败:', error));
    await logs.close().catch(() => {});
    if (server) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 3000);
        timer.unref?.();
        server.close(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
  }

  return { start, stop, store, sync, auth, proxies, organizer, logs, webdav, mounts, get server() { return server; } };
}

async function main() {
  const config = loadConfig();
  const app = createApplication({ config });
  await app.start();
  // 不阻塞启动：提前取一次 115 客户端版本，减少第一次播放/同步的等待。
  resolve115Versions().catch(() => {});

  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`收到 ${signal}，正在退出...`);
    await app.stop();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (error) => {
    console.error('Unhandled rejection:', error);
  });
}

const direct = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (direct) {
  main().catch((error) => {
    console.error('SmartPan 启动失败:', error);
    process.exit(1);
  });
}

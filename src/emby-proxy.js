import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  accountHasCredentials,
  accountPanSignature,
  accountTokenSaver,
  createPanClient,
  panOptionsForAccount,
} from './providers.js';
import { ensureWithin } from './strm.js';

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

const CURATED_STREAM_RE = /^\/Videos\/([^/]+)\/(stream(?:\.[A-Za-z0-9]+)?|original(?:\.[A-Za-z0-9]+)?)$/i;

function friendlyUpstreamError(message) {
  if (/wrong version number|EPROTO|SSL routines/i.test(String(message))) {
    return 'Emby 地址协议不匹配：8096 通常是 http，HTTPS 通常是 8920；请检查地址是否误用了 https';
  }
  return message;
}

export function parsePlayUrlPickCode(value) {
  let parsed;
  try {
    parsed = new URL(String(value).trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  const match = parsed.pathname.match(/^\/api\/play\/(?:proxy|redirect)\/([A-Za-z0-9._-]{1,2048})\//);
  if (!match) return null;
  return match[1];
}

export function parsePlayUrlAccount(value) {
  let parsed;
  try {
    parsed = new URL(String(value).trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (!/^\/api\/play\/(?:proxy|redirect)\//.test(parsed.pathname)) return null;
  return parsed.searchParams.get('account') || '';
}

export function parseStrmPickCode(content) {
  const text = String(content || '').replace(/^\uFEFF/, '');
  for (const line of text.split(/\r?\n/)) {
    const candidate = line.trim();
    if (!candidate) continue;
    const pickCode = parsePlayUrlPickCode(candidate);
    if (pickCode) return pickCode;
  }
  return null;
}

export function parseStrmAccount(content) {
  const text = String(content || '').replace(/^\uFEFF/, '');
  for (const line of text.split(/\r?\n/)) {
    const candidate = line.trim();
    if (!candidate) continue;
    const accountId = parsePlayUrlAccount(candidate);
    if (accountId !== null) return accountId;
  }
  return '';
}

export async function findLocalStrm({ embyPath, strmDir, strmRoot = '' }) {
  const source = String(embyPath || '').trim();
  if (!source || !/\.strm$/i.test(source)) return null;
  const root = path.resolve(strmDir);
  const candidates = [];

  if (strmRoot) {
    const sourceRoot = path.resolve(strmRoot);
    const relative = path.relative(sourceRoot, path.resolve(source));
    if (relative && !relative.startsWith('..') && !path.isAbsolute(relative)) {
      candidates.push(path.join(root, relative));
    }
  }

  const direct = path.resolve(source);
  if (direct === root || direct.startsWith(`${root}${path.sep}`)) candidates.push(direct);

  const normalized = source.replace(/\\/g, '/');
  const segments = normalized.split('/').filter((part) => part && !/^[A-Za-z]:$/.test(part));
  for (let index = 0; index < segments.length; index += 1) {
    candidates.push(path.join(root, ...segments.slice(index)));
  }

  for (const candidate of candidates) {
    let safe;
    try {
      safe = ensureWithin(root, candidate);
      const stat = await fs.stat(safe);
      if (stat.isFile()) return safe;
    } catch {
      // 继续尝试下一个后缀
    }
  }
  return null;
}

function cleanHeaders(headers) {
  const result = {};
  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined) continue;
    if (HOP_BY_HOP.has(key.toLowerCase())) continue;
    result[key] = value;
  }
  return result;
}

function proxyOrigin(req) {
  const protocol = req.socket?.encrypted ? 'https' : 'http';
  return `${protocol}://${req.headers.host || '127.0.0.1'}`;
}

function withForwardedHeaders(headers, req, target) {
  const forwardedFor = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  forwardedFor.push(req.socket?.remoteAddress || '');
  headers['x-forwarded-host'] = req.headers.host || '';
  headers['x-forwarded-proto'] = req.socket?.encrypted ? 'https' : 'http';
  headers['x-forwarded-for'] = forwardedFor.filter(Boolean).join(', ');
  headers.host = target.host;
  if (headers.origin) headers.origin = target.origin;
  if (headers.referer) {
    try {
      const referer = new URL(headers.referer);
      if (referer.origin !== target.origin) {
        headers.referer = `${target.origin}${referer.pathname}${referer.search}`;
      }
    } catch {
      // 保留原 Referer
    }
  }
  return headers;
}

function requestJson(url, { skipTlsVerify = false, timeout = 8000 } = {}) {  const target = new URL(url);
  const transport = target.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.request(
      target,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        rejectUnauthorized: !skipTlsVerify,
      },
      (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('error', reject);
        response.on('end', () => {
          if ((response.statusCode || 0) < 200 || (response.statusCode || 0) >= 300) {
            reject(new Error(`HTTP ${response.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.setTimeout(timeout, () => request.destroy(new Error('timeout')));
    request.on('error', reject);
    request.end();
  });
}

export class EmbyProxyRuntime {
  constructor({ proxy, appConfig, store, logger = console, panFactory = (options) => createPanClient(options) }) {
    this.proxy = proxy;
    this.appConfig = appConfig;
    this.store = store;
    this.logger = logger;
    this.panFactory = panFactory;
    this.server = null;
    this.sockets = new Set();
    this.upstreamSockets = new Set();
    this.port = Number(proxy.listenPort) || 0;
    this.error = '';
    this.pathCache = new Map();
    this.strmPickCache = new Map();
    this.panCache = new Map();
    this.directCache = new Map();
    this.lastClient = null;
    this.streamMode = ['auto', 'redirect', 'relay'].includes(proxy.streamMode)
      ? proxy.streamMode
      : 'auto';
    this.base = new URL(proxy.embyUrl);
    this.basePath = this.base.pathname.replace(/\/+$/, '');
  }

  status() {
    return {
      running: Boolean(this.server?.listening),
      port: this.port,
      error: this.error,
      lastClient: this.lastClient,
    };
  }

  noteClient(req) {
    const userAgent = String(req.headers['user-agent'] || '').trim();
    if (!userAgent) return;
    this.lastClient = {
      userAgent: userAgent.slice(0, 500),
      ip: req.socket?.remoteAddress || '',
      at: new Date().toISOString(),
      path: String(req.url || '').slice(0, 300),
    };
  }

  async start() {
    if (this.server) return;
    this.error = '';
    this.server = http.createServer((req, res) => {
      this.handleRequest(req, res).catch((error) => {
        this.logger.warn?.(`Emby 反代请求失败 [${this.proxy.name}]: ${error.message}`);
        if (!res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Emby proxy error');
        } else if (!res.writableEnded) {
          res.destroy();
        }
      });
    });
    this.server.on('connection', (socket) => {
      this.sockets.add(socket);
      socket.on('close', () => this.sockets.delete(socket));
    });
    this.server.on('upgrade', (req, socket, head) => this.handleUpgrade(req, socket, head));
    this.server.on('clientError', (error, socket) => {
      if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
      this.logger.warn?.(`Emby 反代客户端错误 [${this.proxy.name}]: ${error.message}`);
    });

    try {
      await new Promise((resolve, reject) => {
        const onError = (error) => {
          this.server?.off('error', onError);
          reject(error);
        };
        this.server.once('error', onError);
        this.server.listen(this.port, '0.0.0.0', () => {
          this.server.off('error', onError);
          resolve();
        });
      });
      this.port = this.server.address().port;
    } catch (error) {
      this.error = error.code === 'EADDRINUSE'
        ? `端口 ${this.port} 已被占用`
        : error.message || '反代启动失败';
      try {
        this.server?.close();
      } catch {
        // ignore
      }
      this.server = null;
      throw error;
    }
  }

  async stop() {
    for (const socket of this.sockets) socket.destroy();
    this.sockets.clear();
    for (const socket of this.upstreamSockets) socket.destroy();
    this.upstreamSockets.clear();
    if (!this.server) return;
    const server = this.server;
    this.server = null;
    server.closeAllConnections?.();
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 1500);
      timer.unref?.();
      server.close(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  targetPath(requestUrl) {
    let raw = String(requestUrl || '/');
    if (!raw.startsWith('/') || raw.startsWith('//')) {
      raw = `/${raw.replace(/^\/+/, '')}`;
    }
    if (this.basePath) {
      const base = this.basePath;
      if (raw === base || raw.startsWith(`${base}/`) || raw.startsWith(`${base}?`)) return raw;
      return `${base}${raw}`;
    }
    return raw;
  }

  upstreamPath(requestUrl) {
    const target = new URL(this.targetPath(requestUrl), this.base.origin);
    return target.pathname + target.search;
  }

  apiBase() {
    const base = this.base;
    const pathname = base.pathname.replace(/\/+$/, '');
    const suffix = pathname.endsWith('/emby') ? pathname : `${pathname}/emby`;
    return `${base.origin}${suffix}`;
  }

  async getPan(accountId = '', userAgent = '') {
    const account = accountId ? this.store.getAccount(accountId) : this.store.activeAccount;
    if (!accountHasCredentials(account) && !(!account && this.store.settings.cookie)) return null;
    const requestedUa = String(userAgent || '').trim().slice(0, 300);
    const userAgentValue = requestedUa || this.proxy.clientUserAgent || this.store.settings.downloadUserAgent;
    const key = `${account?.id || 'default'}\u0000${accountPanSignature(account, this.store.settings)}\u0000${userAgentValue}`;
    if (!this.panCache) this.panCache = new Map();
    const cached = this.panCache.get(key);
    if (cached) return cached;
    const pan = this.panFactory(panOptionsForAccount(account, this.store.settings, {
      userAgent: userAgentValue,
      requestIntervalMs: 0,
      writeIntervalMs: 0,
      onTokens: accountTokenSaver(this.store, account?.id || ''),
    }));
    this.panCache.set(key, pan);
    if (this.panCache.size > 10) this.panCache.delete(this.panCache.keys().next().value);
    return pan;
  }

  async getAccountId(embyPath) {
    const direct = parsePlayUrlAccount(embyPath);
    if (direct !== null) return direct;
    const local = await findLocalStrm({
      embyPath,
      strmDir: this.appConfig.strmDir,
      strmRoot: this.proxy.strmRoot,
    });
    if (!local) return '';
    try {
      const stat = await fs.stat(local);
      if (stat.size <= 64 * 1024) return parseStrmAccount(await fs.readFile(local, 'utf8'));
    } catch {
      // 忽略不可读的 STRM
    }
    return '';
  }

  async getItemPath(itemId) {
    const cached = this.pathCache.get(itemId);
    if (cached && cached.expiresAt > Date.now()) return cached.path;
    const params = new URLSearchParams({
      Ids: itemId,
      Fields: 'Path,MediaSources',
      api_key: this.proxy.apiKey,
    });
    const url = `${this.apiBase()}/Items?${params}`;
    let value = null;
    try {
      const data = await requestJson(url, {
        skipTlsVerify: this.proxy.skipTlsVerify === true,
        timeout: 8000,
      });
      const item = Array.isArray(data?.Items) ? data.Items[0] : data;
      value = item?.Path || item?.MediaSources?.[0]?.Path || null;
    } catch (error) {
      this.logger.warn?.(`Emby 查询媒体路径失败 [${this.proxy.name}]: ${friendlyUpstreamError(error.message)}`);
    }
    this.pathCache.set(itemId, { path: value, expiresAt: Date.now() + (value ? 5 * 60_000 : 30_000) });
    if (this.pathCache.size > 1000) {
      this.pathCache.delete(this.pathCache.keys().next().value);
    }
    return value;
  }

  async getPickCode(embyPath) {
    const direct = parsePlayUrlPickCode(embyPath);
    if (direct) return direct;
    const local = await findLocalStrm({
      embyPath,
      strmDir: this.appConfig.strmDir,
      strmRoot: this.proxy.strmRoot,
    });
    if (!local) return null;
    const cached = this.strmPickCache.get(local);
    if (cached && cached.expiresAt > Date.now()) return cached.pickCode;
    let pickCode = null;
    try {
      const stat = await fs.stat(local);
      if (stat.size <= 64 * 1024) {
        pickCode = parseStrmPickCode(await fs.readFile(local, 'utf8'));
      }
    } catch {
      // 忽略不可读的 STRM
    }
    this.strmPickCache.set(local, {
      pickCode,
      expiresAt: Date.now() + (pickCode ? 10 * 60_000 : 60_000),
    });
    if (this.strmPickCache.size > 2000) {
      this.strmPickCache.delete(this.strmPickCache.keys().next().value);
    }
    return pickCode;
  }

  async relayStream(req, res, { pickCode, accountId, embyPath }) {
    const token = this.store.settings?.streamToken || '';
    if (!token) return false;
    const port = Number(this.appConfig?.port) || 8080;
    const normalized = String(embyPath || '').replace(/\\/g, '/');
    const fileName = path.basename(normalized).replace(/\.strm$/i, '') || `${pickCode}.mkv`;
    const target = new URL(
      `http://127.0.0.1:${port}/api/play/proxy/${encodeURIComponent(pickCode)}/${encodeURIComponent(fileName)}`,
    );
    target.searchParams.set('token', token);
    if (accountId) target.searchParams.set('account', accountId);

    const headers = {};
    if (req.headers.range) headers.Range = req.headers.range;
    if (req.headers['if-range']) headers['If-Range'] = req.headers['if-range'];

    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const upstream = http.request(
        target,
        {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          headers,
        },
        (upstreamResponse) => {
          const status = upstreamResponse.statusCode || 500;
          if (status !== 416 && status >= 400) {
            upstreamResponse.resume();
            finish(false);
            return;
          }
          const responseHeaders = {};
          for (const [key, value] of Object.entries(upstreamResponse.headers)) {
            if (value === undefined) continue;
            if (HOP_BY_HOP.has(key.toLowerCase())) continue;
            responseHeaders[key] = value;
          }
          responseHeaders['Access-Control-Allow-Origin'] = '*';
          responseHeaders['X-SmartPan-Play-Mode'] = 'relay';
          res.writeHead(upstreamResponse.statusCode || 200, responseHeaders);
          upstreamResponse.pipe(res);
          upstreamResponse.on('error', () => res.destroy());
          finish(true);
        },
      );
      upstream.on('error', () => finish(false));
      req.on('aborted', () => upstream.destroy());
      res.on('close', () => {
        if (!res.writableEnded) upstream.destroy();
      });
      upstream.end();
    });
  }

  async canDirect(pickCode, url, userAgent) {
    const ua = String(userAgent || '').trim();
    if (!ua) return false;
    const key = `${pickCode}\u0000${ua}`;
    const cached = this.directCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    let value = false;
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': ua,
          Range: 'bytes=0-0',
        },
        signal: AbortSignal.timeout(4000),
      });
      value = [200, 206, 416].includes(response.status);
      await response.body?.cancel().catch(() => {});
    } catch {
      value = false;
    }
    this.directCache.set(key, { value, expiresAt: Date.now() + 5 * 60_000 });
    if (this.directCache.size > 200) {
      this.directCache.delete(this.directCache.keys().next().value);
    }
    return value;
  }

  async tryRedirect(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;
    let pathname;
    let requestParams;
    try {
      const requestUrl = new URL(req.url || '/', 'http://proxy.local');
      pathname = requestUrl.pathname;
      requestParams = requestUrl.searchParams;
    } catch {
      return false;
    }
    if (this.basePath && pathname.startsWith(`${this.basePath}/`)) {
      pathname = pathname.slice(this.basePath.length);
    }
    pathname = pathname.replace(/^\/emby(?=\/Videos\/)/i, '');
    const match = pathname.match(CURATED_STREAM_RE);
    if (!match) return false;
    // 转码请求必须交给 Emby，不能把原始 115 文件直接回给播放器。
    if (requestParams.get('static') === 'false'
      || requestParams.has('VideoCodec')
      || requestParams.has('AudioCodec')
      || requestParams.has('TranscodeReasons')) {
      return false;
    }

    let itemId;
    try {
      itemId = decodeURIComponent(match[1]);
    } catch {
      itemId = match[1];
    }
    const embyPath = await this.getItemPath(itemId);
    if (!embyPath) return false;
    const pickCode = await this.getPickCode(embyPath);
    if (!pickCode) return false;
    const accountId = await this.getAccountId(embyPath);
    const requestUserAgent = String(req.headers['user-agent'] || '').trim();
    const pan = await this.getPan(
      accountId,
      this.streamMode === 'relay' ? '' : requestUserAgent,
    );
    if (!pan) return false;

    if (this.streamMode === 'relay') {
      const handled = await this.relayStream(req, res, { pickCode, accountId, embyPath });
      if (handled) return true;
      return false;
    }

    let download;
    try {
      download = await pan.resolveDownload(pickCode);
    } catch (error) {
      this.logger.warn?.(`Emby 反代解析地址失败 [${this.proxy.name}]: ${error.message}`);
      if (this.streamMode === 'auto') {
        const handled = await this.relayStream(req, res, { pickCode, accountId, embyPath });
        if (handled) return true;
      }
      return false;
    }
    if (this.streamMode === 'auto' && !(await this.canDirect(pickCode, download.url, requestUserAgent))) {
      this.logger.warn?.(`直连不可用，回退 SmartPan 中转 [${this.proxy.name}]：UA ${String(requestUserAgent || '空').slice(0, 120)}`);
      const handled = await this.relayStream(req, res, { pickCode, accountId, embyPath });
      if (handled) return true;
      return false;
    }
    res.writeHead(302, {
      Location: download.url,
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'X-SmartPan-Play-Mode': 'direct',
    });
    res.end();
    return true;
  }

  requestOptions(req, { upgrade = false } = {}) {
    const headers = withForwardedHeaders({ ...req.headers }, req, this.base);
    if (!upgrade) {
      for (const key of HOP_BY_HOP) delete headers[key];
    }
    const protocol = this.base.protocol;
    const transport = protocol === 'https:' ? https : http;
    return {
      transport,
      options: {
        protocol,
        hostname: this.base.hostname,
        port: this.base.port || (protocol === 'https:' ? 443 : 80),
        method: req.method,
        path: this.upstreamPath(req.url),
        headers,
        rejectUnauthorized: this.proxy.skipTlsVerify !== true,
      },
    };
  }

  rewriteResponseHeaders(headers, req) {
    const origin = this.base.origin;
    const publicOrigin = proxyOrigin(req);
    const location = headers.location;
    if (location) {
      try {
        const parsed = new URL(location, `${origin}${this.basePath || '/'}`);
        if (parsed.origin === origin) {
          headers.location = `${publicOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
        }
      } catch {
        // 保留原 Location
      }
    }
    if (headers['set-cookie']) {
      const cookies = Array.isArray(headers['set-cookie']) ? headers['set-cookie'] : [headers['set-cookie']];
      headers['set-cookie'] = cookies.map((cookie) => {
        let value = String(cookie).replace(/;\s*domain=[^;]+/gi, '');
        if (req.socket?.encrypted !== true) value = value.replace(/;\s*secure/gi, '');
        return value;
      });
    }
  }

  forward(req, res) {
    const { transport, options } = this.requestOptions(req);
    const upstream = transport.request(options, (upRes) => {
      const headers = cleanHeaders(upRes.headers);
      this.rewriteResponseHeaders(headers, req);
      res.writeHead(upRes.statusCode || 502, headers);
      upRes.pipe(res);
    });
    upstream.on('error', (error) => {
      this.logger.warn?.(`Emby 反代上游失败 [${this.proxy.name}]: ${friendlyUpstreamError(error.message)}`);
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bad Gateway');
      } else if (!res.writableEnded) {
        res.destroy();
      }
    });
    req.on('aborted', () => upstream.destroy());
    res.on('close', () => {
      if (!res.writableEnded) upstream.destroy();
    });
    req.pipe(upstream);
  }

  async handleRequest(req, res) {
    this.noteClient(req);
    if (await this.tryRedirect(req, res)) return;
    this.forward(req, res);
  }

  handleUpgrade(req, socket, head) {
    const { transport, options } = this.requestOptions(req, { upgrade: true });
    options.method = 'GET';
    const upstream = transport.request(options);
    upstream.on('upgrade', (upRes, upSocket, upHead) => {
      this.upstreamSockets.add(upSocket);
      upSocket.on('close', () => this.upstreamSockets.delete(upSocket));
      const lines = [`HTTP/1.1 ${upRes.statusCode || 101} ${upRes.statusMessage || 'Switching Protocols'}`];
      for (let index = 0; index < upRes.rawHeaders.length; index += 2) {
        lines.push(`${upRes.rawHeaders[index]}: ${upRes.rawHeaders[index + 1]}`);
      }
      socket.write(`${lines.join('\r\n')}\r\n\r\n`);
      if (upHead?.length) socket.write(upHead);
      upSocket.pipe(socket);
      socket.pipe(upSocket);
      upSocket.on('error', () => socket.destroy());
      socket.on('error', () => upSocket.destroy());
      upSocket.on('close', () => socket.destroy());
      socket.on('close', () => upSocket.destroy());
    });
    upstream.on('response', () => {
      if (socket.writable) socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
    });
    upstream.on('error', () => {
      if (socket.writable) socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
    });
    socket.on('error', () => upstream.destroy());
    socket.on('close', () => upstream.destroy());
    if (head?.length) upstream.write(head);
    upstream.end();
  }
}

export class EmbyProxyManager {
  constructor({ store, config, logger = console }) {
    this.store = store;
    this.config = config;
    this.logger = logger;
    this.runtimes = new Map();
  }

  async startAll() {
    for (const proxy of this.store.state.embyProxies) {
      if (proxy.enabled === false) continue;
      await this.apply(proxy).catch(() => {});
    }
  }

  async apply(proxy) {
    await this.remove(proxy.id);
    if (proxy.enabled === false) return null;
    const runtime = new EmbyProxyRuntime({
      proxy,
      appConfig: this.config,
      store: this.store,
      logger: this.logger,
    });
    this.runtimes.set(proxy.id, runtime);
    try {
      await runtime.start();
      this.logger.info?.(`Emby 反代已启动 [${proxy.name}]：0.0.0.0:${runtime.port}`);
    } catch (error) {
      this.logger.warn?.(`Emby 反代启动失败 [${proxy.name}]: ${runtime.error || error.message}`);
    }
    return runtime;
  }

  async remove(id) {
    const runtime = this.runtimes.get(id);
    if (!runtime) return;
    await runtime.stop();
    this.runtimes.delete(id);
  }

  status(id) {
    const runtime = this.runtimes.get(id);
    return runtime?.status() || { running: false, port: null, error: '' };
  }

  async stop() {
    for (const id of [...this.runtimes.keys()]) {
      await this.remove(id);
    }
  }
}

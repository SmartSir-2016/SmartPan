import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import {
  accountHasCredentials,
  accountPanSignature,
  accountTokenSaver,
  createPanClient,
  panOptionsForAccount,
} from './providers.js';

const DAV_BASE = '/dav';
const ACCOUNT_CACHE_MS = 30_000;
const XML_HEADERS = {
  'Content-Type': 'application/xml; charset=utf-8',
  'Cache-Control': 'no-store',
};

const CONTENT_TYPES = {
  mkv: 'video/x-matroska',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  ts: 'video/mp2t',
  m2ts: 'video/mp2t',
  avi: 'video/x-msvideo',
  mov: 'video/quicktime',
  wmv: 'video/x-ms-wmv',
  flv: 'video/x-flv',
  webm: 'video/webm',
  iso: 'application/x-iso9660-image',
  rmvb: 'application/vnd.rn-realmedia-vbr',
  mpg: 'video/mpeg',
  mpeg: 'video/mpeg',
  srt: 'application/x-subrip',
  ass: 'text/x-ssa',
  nfo: 'text/xml; charset=utf-8',
};

function xml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeFolderName(value, fallback) {
  const name = String(value || fallback || '账号')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 60);
  return name || fallback || '账号';
}

function encodePath(segments) {
  return `${DAV_BASE}/${segments.map((segment) => encodeURIComponent(segment)).join('/')}`;
}

function isDirectory(entry) {
  return Boolean(entry?.isDir);
}

export class WebDAVManager {
  constructor({ store, config, logger = console, port = 5211, panFactory = (options) => createPanClient(options) }) {
    this.store = store;
    this.config = config;
    this.logger = logger;
    this.server = null;
    this.port = Number.isFinite(Number(port)) ? Number(port) : 5211;
    this.panFactory = panFactory;
    this.error = '';
    this.listCache = new Map();
    this.panCache = new Map();
  }

  get settings() {
    return this.store.state.webdav || {};
  }

  status() {
    return {
      running: Boolean(this.server?.listening),
      port: this.port,
      error: this.error,
    };
  }

  folderName(account, index) {
    return safeFolderName(account.name || account.userName, `账号${index + 1}`);
  }

  accountFolders() {
    const used = new Map();
    return this.store.accounts
      .filter((account) => accountHasCredentials(account))
      .map((account, index) => {
        const base = this.folderName(account, index);
        let folder = base;
        let suffix = 2;
        while (used.has(folder.toLowerCase())) {
          folder = `${base}-${suffix}`;
          suffix += 1;
        }
        used.set(folder.toLowerCase(), true);
        return { account, folder };
      });
  }

  findAccountByFolder(folder) {
    return this.accountFolders().find((item) => item.folder === folder) || null;
  }

  pan(account) {
    if (!accountHasCredentials(account)) return null;
    const key = `${account.id}\u0000${accountPanSignature(account, this.store.settings)}`;
    const cached = this.panCache.get(key);
    if (cached) return cached;
    const client = this.panFactory(panOptionsForAccount(account, this.store.settings, {
      onTokens: accountTokenSaver(this.store, account.id),
    }));
    this.panCache.set(key, client);
    if (this.panCache.size > 10) this.panCache.delete(this.panCache.keys().next().value);
    return client;
  }

  async list(account, cid) {
    const key = `${account.id}:${cid}`;
    const cached = this.listCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.entries;
    const pan = this.pan(account);
    if (!pan) throw new Error('账号未配置登录凭证');
    const entries = await pan.listAll(String(cid));
    this.listCache.set(key, { entries, expiresAt: Date.now() + ACCOUNT_CACHE_MS });
    if (this.listCache.size > 300) {
      this.listCache.delete(this.listCache.keys().next().value);
    }
    return entries;
  }

  async resolve(account, segments) {
    if (segments.length === 0) {
      return { isDir: true, id: '0', name: '', size: 0, updatedAt: null, pickCode: '' };
    }
    let cid = '0';
    let current = null;
    for (let index = 0; index < segments.length; index += 1) {
      const entries = await this.list(account, cid);
      const name = segments[index];
      current =
        entries.find((entry) => entry.name === name)
        || entries.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
      if (!current) return null;
      if (index < segments.length - 1) {
        if (!isDirectory(current)) return null;
        cid = current.id;
      }
    }
    return current;
  }

  async start() {
    await this.stop();
    this.error = '';
    if (this.settings.enabled !== true) return false;
    if (!this.settings.username || !this.settings.password) {
      this.error = '请先设置 WebDAV 用户名和密码';
      return false;
    }
    const server = http.createServer((req, res) => {
      this.handle(req, res).catch((error) => {
        this.logger.warn?.('WebDAV 请求失败:', error.message);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('WebDAV 内部错误');
        } else {
          res.destroy();
        }
      });
    });
    server.requestTimeout = 0;
    server.headersTimeout = 60_000;
    this.server = server;
    const ok = await new Promise((resolve) => {
      const onError = (error) => {
        this.error = error.code === 'EADDRINUSE'
          ? `端口 ${this.port} 已被占用`
          : `WebDAV 启动失败：${error.message}`;
        this.server = null;
        resolve(false);
      };
      server.once('error', onError);
      server.listen(this.port, '0.0.0.0', () => {
        server.off('error', onError);
        this.port = server.address()?.port || this.port;
        resolve(true);
      });
    });
    if (!ok) {
      try {
        server.close();
      } catch {
        // ignore
      }
    }
    return ok;
  }

  async stop() {
    this.listCache.clear();
    const server = this.server;
    this.server = null;
    if (!server) return;
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 2000);
      timer.unref?.();
      server.close(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  async restart() {
    return this.start();
  }

  authorized(req) {
    const remote = req.socket?.remoteAddress || '';
    // rclone 本地挂载通过 127.0.0.1 访问；只在本机回环地址放行，外部仍需 Basic 认证。
    if (remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1') return true;
    const header = String(req.headers.authorization || '');
    if (!header.startsWith('Basic ')) return false;
    let decoded;
    try {
      decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
    } catch {
      return false;
    }
    const index = decoded.indexOf(':');
    if (index < 0) return false;
    const username = decoded.slice(0, index);
    const password = decoded.slice(index + 1);
    return username === this.settings.username && password === this.settings.password;
  }

  sendAuth(res) {
    res.writeHead(401, {
      'WWW-Authenticate': 'Basic realm="SmartPan WebDAV", charset="UTF-8"',
      'Content-Type': 'text/plain; charset=utf-8',
    });
    res.end('需要登录');
  }

  async handle(req, res) {
    if (!this.authorized(req)) {
      this.sendAuth(res);
      return;
    }
    const method = String(req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      res.writeHead(200, {
        DAV: '1, 2',
        Allow: 'OPTIONS, PROPFIND, GET, HEAD',
        'Content-Length': '0',
      });
      res.end();
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    if (pathname === DAV_BASE) {
      res.writeHead(301, { Location: `${DAV_BASE}/` });
      res.end();
      return;
    }
    if (!pathname.startsWith(`${DAV_BASE}/`)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const raw = pathname.slice(DAV_BASE.length + 1);
    const segments = raw.split('/').filter(Boolean);

    if (method === 'PROPFIND') {
      await this.propfind(req, res, segments);
      return;
    }
    if (method === 'GET' || method === 'HEAD') {
      await this.get(req, res, segments, method === 'HEAD');
      return;
    }
    res.writeHead(405, {
      Allow: 'OPTIONS, PROPFIND, GET, HEAD',
      'Content-Type': 'text/plain; charset=utf-8',
    });
    res.end('SmartPan WebDAV 目前为只读模式');
  }

  async propfind(req, res, segments) {
    const depth = String(req.headers.depth || '1') === '0' ? 0 : 1;
    if (segments.length === 0) {
      const folders = this.accountFolders();
      const responses = [this.responseXml([], { isDir: true, name: '', updatedAt: null }, depth > 0)];
      if (depth > 0) {
        for (const item of folders) {
          responses.push(this.responseXml([item.folder], {
            isDir: true,
            name: item.folder,
            updatedAt: item.account.createdAt,
          }, false));
        }
      }
      this.sendXml(res, 207, responses.join(''));
      return;
    }

    const found = this.findAccountByFolder(segments[0]);
    if (!found) {
      res.writeHead(404);
      res.end();
      return;
    }
    const accountSegments = segments.slice(1);
    const entry = await this.resolve(found.account, accountSegments);
    if (!entry) {
      res.writeHead(404);
      res.end();
      return;
    }
    if (isDirectory(entry)) {
      const responses = [this.responseXml(segments, entry, depth > 0)];
      if (depth > 0) {
        const entries = await this.list(found.account, entry.id);
        for (const child of entries) {
          responses.push(this.responseXml([...segments, child.name], child, false));
        }
      }
      this.sendXml(res, 207, responses.join(''));
      return;
    }
    this.sendXml(res, 207, this.responseXml(segments, entry, false));
  }

  responseXml(segments, entry, includeChildren) {
    const dir = isDirectory(entry);
    const href = encodePath(segments) + (dir && segments.length > 0 ? '/' : '');
    const updated = entry.updatedAt ? new Date(entry.updatedAt) : new Date(0);
    const size = dir ? 0 : Number(entry.size) || 0;
    const etag = entry.pickCode
      ? `"${entry.pickCode}"`
      : `"${crypto.createHash('sha1').update(`${entry.id}:${size}`).digest('hex')}"`;
    return `
      <d:response>
        <d:href>${xml(href)}</d:href>
        <d:propstat>
          <d:prop>
            <d:displayname>${xml(dir && segments.length === 0 ? '网盘' : entry.name)}</d:displayname>
            <d:resourcetype>${dir ? '<d:collection/>' : ''}</d:resourcetype>
            ${dir ? '' : `<d:getcontentlength>${size}</d:getcontentlength>`}
            ${dir ? '' : `<d:getcontenttype>${xml(CONTENT_TYPES[path.extname(entry.name).slice(1).toLowerCase()] || 'application/octet-stream')}</d:getcontenttype>`}
            <d:getlastmodified>${updated.toUTCString()}</d:getlastmodified>
            <d:getetag>${xml(etag)}</d:getetag>
          </d:prop>
          <d:status>HTTP/1.1 200 OK</d:status>
        </d:propstat>
      </d:response>`;
  }

  sendXml(res, status, body) {
    const payload = `<?xml version="1.0" encoding="utf-8"?>\n<d:multistatus xmlns:d="DAV:">${body}</d:multistatus>`;
    res.writeHead(status, { ...XML_HEADERS, 'Content-Length': Buffer.byteLength(payload) });
    res.end(payload);
  }

  async get(req, res, segments, headOnly) {
    if (segments.length < 2) {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('这是目录，请使用 PROPFIND');
      return;
    }
    const found = this.findAccountByFolder(segments[0]);
    if (!found) {
      res.writeHead(404);
      res.end();
      return;
    }
    const entry = await this.resolve(found.account, segments.slice(1));
    if (!entry) {
      res.writeHead(404);
      res.end();
      return;
    }
    if (isDirectory(entry)) {
      res.writeHead(405);
      res.end();
      return;
    }
    const pan = this.pan(found.account);
    if (!pan || !entry.pickCode) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('该文件没有可用的播放地址');
      return;
    }

    const headers = {
      'Content-Type': CONTENT_TYPES[path.extname(entry.name).slice(1).toLowerCase()] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Content-Length': String(entry.size || 0),
      'Last-Modified': new Date(entry.updatedAt || 0).toUTCString(),
      ETag: `"${entry.pickCode}"`,
      'Cache-Control': 'private, max-age=0',
    };
    if (headOnly) {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    let download;
    try {
      download = await pan.resolveDownload(entry.pickCode);
    } catch (error) {
      this.logger.warn?.(`WebDAV 解析地址失败 [${entry.pickCode}]: ${error.message}`);
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('无法获取下载地址');
      return;
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });
    const upstreamHeaders = {
      ...pan.streamHeaders({ userAgent: download.userAgent || pan.userAgent || this.store.settings.downloadUserAgent }),
      Accept: '*/*',
      'Accept-Encoding': 'identity',
    };
    if (req.headers.range) upstreamHeaders.Range = req.headers.range;
    if (req.headers['if-range']) upstreamHeaders['If-Range'] = req.headers['if-range'];

    let upstream;
    try {
      upstream = await fetch(download.url, {
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: controller.signal,
      });
    } catch (error) {
      if (error.name !== 'AbortError') {
        this.logger.warn?.(`WebDAV 连接 CDN 失败 [${entry.pickCode}]: ${error.message}`);
      }
      res.writeHead(502);
      res.end();
      return;
    }
    if (!upstream.ok && upstream.status !== 206 && upstream.status !== 416) {
      await upstream.body?.cancel().catch(() => {});
      res.writeHead(502);
      res.end();
      return;
    }
    const responseHeaders = { ...headers };
    const contentRange = upstream.headers.get('content-range');
    const contentLength = upstream.headers.get('content-length');
    if (contentRange) responseHeaders['Content-Range'] = contentRange;
    if (contentLength) responseHeaders['Content-Length'] = contentLength;
    const contentType = upstream.headers.get('content-type');
    if (contentType && contentType !== 'application/octet-stream') responseHeaders['Content-Type'] = contentType;
    res.writeHead(upstream.status, responseHeaders);
    if (upstream.status === 416) {
      await upstream.body?.cancel().catch(() => {});
      res.end();
      return;
    }
    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  }
}

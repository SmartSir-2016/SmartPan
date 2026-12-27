import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  EmbyProxyRuntime,
  findLocalStrm,
  parsePlayUrlPickCode,
  parseStrmPickCode,
} from '../src/emby-proxy.js';

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  server.closeAllConnections?.();
  return new Promise((resolve) => server.close(resolve));
}

test('解析 SmartPan STRM 与路径映射', async () => {
  assert.equal(
    parsePlayUrlPickCode('http://nas:8080/api/play/redirect/pick1234/Movie.mkv?token=abc'),
    'pick1234',
  );
  assert.equal(parseStrmPickCode('\uFEFFhttp://nas/api/play/proxy/abcd1234/a.mkv?token=x\n'), 'abcd1234');
  assert.equal(parsePlayUrlPickCode('https://example.com/not-play'), null);
  const longPickCode = `w${'a'.repeat(600)}`;
  assert.equal(
    parsePlayUrlPickCode(`http://nas/api/play/redirect/${longPickCode}/Movie.mkv?token=abc`),
    longPickCode,
  );

  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-proxy-path-'));
  try {
    const target = path.join(root, 'Movies', 'Movie.mkv.strm');
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, 'http://nas/api/play/proxy/pick1234/Movie.mkv?token=x');
    assert.equal(
      await findLocalStrm({
        embyPath: '/volume1/docker/smartpan/strm/Movies/Movie.mkv.strm',
        strmDir: root,
      }),
      target,
    );
    assert.equal(
      await findLocalStrm({
        embyPath: '/volume1/docker/smartpan/strm/Movies/Movie.mkv.strm',
        strmDir: root,
        strmRoot: '/volume1/docker/smartpan/strm',
      }),
      target,
    );
    assert.equal(
      await findLocalStrm({ embyPath: '/volume1/other/Movie.mkv.strm', strmDir: root }),
      null,
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('Emby 反代转发普通请求并拦截 stream 返回 302', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-proxy-'));
  const strmDir = path.join(root, 'strm');
  const strmPath = path.join(strmDir, 'Movies', 'Movie.mkv.strm');
  await fs.mkdir(path.dirname(strmPath), { recursive: true });
  await fs.writeFile(strmPath, 'http://smartpan/api/play/redirect/pick1234/Movie.mkv?token=x');

  const emby = http.createServer((req, res) => {
    if (req.url.startsWith('/emby/Items?Ids=item1')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ Path: strmPath }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain', 'X-Emby-Test': 'ok' });
    res.end('emby-ok');
  });
  const embyPort = await listen(emby);
  const runtime = new EmbyProxyRuntime({
    proxy: {
      id: 'proxy1',
      name: 'Test',
      embyUrl: `http://127.0.0.1:${embyPort}`,
      apiKey: 'test-key',
      listenPort: 0,
      strmRoot: '',
      clientUserAgent: '',
      streamMode: 'redirect',
      enabled: true,
    },
    appConfig: { strmDir },
    store: {
      settings: {
        cookie: 'UID=1; CID=2; SEID=3',
        downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      },
    },
    logger: { info() {}, warn() {}, error() {} },
  });
  runtime.getPan = async () => ({
    resolveDownload: async () => ({ url: 'https://115.example/video.mkv?sig=1' }),
  });

  try {
    await runtime.start();
    const base = `http://127.0.0.1:${runtime.port}`;

    const normal = await fetch(`${base}/emby/System/Info`);
    assert.equal(normal.status, 200);
    assert.equal(await normal.text(), 'emby-ok');
    assert.equal(normal.headers.get('x-emby-test'), 'ok');

    const play = await fetch(`${base}/emby/Videos/item1/stream?static=true`, { redirect: 'manual' });
    assert.equal(play.status, 302);
    assert.equal(play.headers.get('location'), 'https://115.example/video.mkv?sig=1');

    const head = await fetch(`${base}/emby/Videos/item1/stream.mkv`, { method: 'HEAD', redirect: 'manual' });
    assert.equal(head.status, 302);
  } finally {
    await runtime.stop();
    await close(emby);
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('Emby 反代 auto 模式用播放器 UA 解析，可直连时返回 302', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-proxy-auto-'));
  const strmDir = path.join(root, 'strm');
  const strmPath = path.join(strmDir, 'Movies', 'Movie.mkv.strm');
  await fs.mkdir(path.dirname(strmPath), { recursive: true });
  await fs.writeFile(strmPath, 'http://smartpan/api/play/proxy/pick1234/Movie.mkv?token=x');

  const emby = http.createServer((req, res) => {
    if (req.url.startsWith('/emby/Items?Ids=item1')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ Path: strmPath }));
      return;
    }
    res.writeHead(500);
    res.end();
  });
  const embyPort = await listen(emby);
  let resolveUa = '';
  let testUa = '';
  const runtime = new EmbyProxyRuntime({
    proxy: {
      id: 'proxy-auto',
      name: 'Auto',
      embyUrl: `http://127.0.0.1:${embyPort}`,
      apiKey: 'test-key',
      listenPort: 0,
      strmRoot: '',
      clientUserAgent: '',
      streamMode: 'auto',
      enabled: true,
    },
    appConfig: { strmDir },
    store: {
      settings: {
        cookie: 'UID=1; CID=2; SEID=3',
        streamToken: 'stream-token',
      },
    },
    logger: { info() {}, warn() {}, error() {} },
  });
  runtime.getPan = async (accountId, userAgent) => {
    resolveUa = userAgent;
    return { resolveDownload: async () => ({ url: 'https://115.example/video.mkv' }) };
  };
  runtime.canDirect = async (pickCode, url, userAgent) => {
    testUa = userAgent;
    return true;
  };
  try {
    await runtime.start();
    const play = await fetch(`http://127.0.0.1:${runtime.port}/emby/Videos/item1/stream`, {
      headers: { 'User-Agent': 'Nimbus/1.0' },
      redirect: 'manual',
    });
    assert.equal(play.status, 302);
    assert.equal(play.headers.get('location'), 'https://115.example/video.mkv');
    assert.equal(resolveUa, 'Nimbus/1.0');
    assert.equal(testUa, 'Nimbus/1.0');
    assert.equal(runtime.status().lastClient.userAgent, 'Nimbus/1.0');
  } finally {
    await runtime.stop();
    await close(emby);
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('Emby 反代 relay 模式直接把 115 流转发给客户端，不经过 Emby', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-proxy-relay-'));
  const strmDir = path.join(root, 'strm');
  const strmPath = path.join(strmDir, 'Movies', 'Movie.mkv.strm');
  await fs.mkdir(path.dirname(strmPath), { recursive: true });
  await fs.writeFile(strmPath, 'http://smartpan/api/play/proxy/pick1234/Movie.mkv?token=x&account=acct1');

  const emby = http.createServer((req, res) => {
    if (req.url.startsWith('/emby/Items?Ids=item1')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ Path: strmPath }));
      return;
    }
    res.writeHead(500);
    res.end('should not be used for video');
  });
  const embyPort = await listen(emby);

  let localUrl = '';
  const local = http.createServer((req, res) => {
    localUrl = req.url;
    res.writeHead(206, {
      'Content-Type': 'video/x-matroska',
      'Content-Range': 'bytes 0-9/100',
      'Content-Length': '10',
      'Accept-Ranges': 'bytes',
    });
    res.end('0123456789');
  });
  const localPort = await listen(local);

  const runtime = new EmbyProxyRuntime({
    proxy: {
      id: 'proxy-relay',
      name: 'Relay',
      embyUrl: `http://127.0.0.1:${embyPort}`,
      apiKey: 'test-key',
      listenPort: 0,
      strmRoot: '',
      clientUserAgent: '',
      streamMode: 'relay',
      enabled: true,
    },
    appConfig: { strmDir, port: localPort },
    store: {
      settings: {
        cookie: 'UID=1; CID=2; SEID=3',
        streamToken: 'stream-token',
        downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      },
    },
    logger: { info() {}, warn() {}, error() {} },
  });
  runtime.getPan = async () => ({});
  try {
    await runtime.start();
    const play = await fetch(`http://127.0.0.1:${runtime.port}/emby/Videos/item1/stream`, {
      headers: { Range: 'bytes=0-9' },
    });
    assert.equal(play.status, 206);
    assert.equal(await play.text(), '0123456789');
    assert.match(localUrl, /^\/api\/play\/proxy\/pick1234\/Movie\.mkv\?/);
    assert.match(localUrl, /token=stream-token/);
    assert.match(localUrl, /account=acct1/);
  } finally {
    await runtime.stop();
    await close(emby);
    await close(local);
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('Emby 反代透传 WebSocket', async () => {
  const emby = http.createServer();
  const upgradedSockets = new Set();
  emby.on('upgrade', (req, socket) => {
    upgradedSockets.add(socket);
    socket.on('close', () => upgradedSockets.delete(socket));
    const accept = crypto
      .createHash('sha1')
      .update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    socket.on('data', (chunk) => socket.write(chunk));
  });
  const embyPort = await listen(emby);
  const runtime = new EmbyProxyRuntime({
    proxy: {
      id: 'proxy2',
      name: 'WS',
      embyUrl: `http://127.0.0.1:${embyPort}`,
      apiKey: 'test-key',
      listenPort: 0,
      strmRoot: '',
      clientUserAgent: '',
      enabled: true,
    },
    appConfig: { strmDir: path.join(os.tmpdir(), 'unused-strm') },
    store: { settings: { cookie: '', downloadUserAgent: '' } },
    logger: { info() {}, warn() {}, error() {} },
  });

  let client;
  try {
    await runtime.start();
    const key = crypto.randomBytes(16).toString('base64');
    client = net.connect(runtime.port, '127.0.0.1');
    const response = await new Promise((resolve, reject) => {
      let text = '';
      client.setTimeout(5000, () => reject(new Error('WebSocket handshake timeout')));
      client.once('error', reject);
      client.on('data', (chunk) => {
        text += chunk.toString('latin1');
        if (text.includes('\r\n\r\n')) resolve(text);
      });
      client.write(
        [
          'GET /emby/socket HTTP/1.1',
          `Host: 127.0.0.1:${runtime.port}`,
          'Connection: Upgrade',
          'Upgrade: websocket',
          'Sec-WebSocket-Version: 13',
          `Sec-WebSocket-Key: ${key}`,
          '',
          '',
        ].join('\r\n'),
      );
    });
    assert.match(response, /^HTTP\/1\.1 101/);
    assert.match(response, /sec-websocket-accept:/i);
    client.write('proxy-ping');
    const echoed = await new Promise((resolve) => client.once('data', (chunk) => resolve(chunk.toString())));
    assert.equal(echoed, 'proxy-ping');
  } finally {
    client?.destroy();
    await runtime.stop();
    for (const socket of upgradedSockets) socket.destroy();
    upgradedSockets.clear();
    await close(emby);
  }
});


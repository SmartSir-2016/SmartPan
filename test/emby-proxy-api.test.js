import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApplication } from '../src/server.js';

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

async function freePort() {
  const server = http.createServer();
  const port = await listen(server);
  await close(server);
  return port;
}

test('Emby 反代配置 CRUD 与运行状态', async () => {
  const emby = http.createServer((req, res) => {
    if (req.url.includes('/System/Info')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ServerName: 'FakeEmby', Version: '4.9' }));
      return;
    }
    if (req.url.includes('/Library/Refresh')) {
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
  });
  const embyPort = await listen(emby);
  const proxyPort = await freePort();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-proxy-api-'));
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
    const create = await fetch(`${base}/api/emby/proxies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '客厅 Emby',
        embyUrl: `http://127.0.0.1:${embyPort}`,
        apiKey: 'test-key',
        listenPort: proxyPort,
        strmRoot: path.join(root, 'strm'),
      }),
    });
    assert.equal(create.status, 201);
    const created = await create.json();
    assert.equal(created.proxy.name, '客厅 Emby');
    assert.equal(created.proxy.running, true);
    assert.equal(created.proxy.streamMode, 'auto');
    assert.ok(created.proxy.entry.endsWith(`:${proxyPort}`));

    const list = await fetch(`${base}/api/emby/proxies`);
    const listed = await list.json();
    assert.equal(listed.proxies.length, 1);
    assert.equal(listed.proxies[0].running, true);

    const tested = await fetch(`${base}/api/emby/proxies/${created.proxy.id}/test`, { method: 'POST' });
    assert.equal(tested.status, 200);
    assert.equal((await tested.json()).serverName, 'FakeEmby');

    const refreshed = await fetch(`${base}/api/emby/proxies/${created.proxy.id}/refresh`, { method: 'POST' });
    assert.equal(refreshed.status, 200);

    const updated = await fetch(`${base}/api/emby/proxies/${created.proxy.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).proxy.running, false);

    const deleted = await fetch(`${base}/api/emby/proxies/${created.proxy.id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    const after = await (await fetch(`${base}/api/emby/proxies`)).json();
    assert.equal(after.proxies.length, 0);
  } finally {
    await app.stop();
    await close(emby);
    await fs.rm(root, { recursive: true, force: true });
  }
});

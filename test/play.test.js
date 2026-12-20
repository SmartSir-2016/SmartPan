import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApplication } from '../src/server.js';
import { Pan115Client } from '../src/pan115.js';

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

test('播放接口支持中转 Range、HEAD 与 302 直链', async () => {
  const content = Buffer.from('abcdefghij');
  const upstream = http.createServer((req, res) => {
    const range = req.headers.range;
    if (range) {
      const match = /bytes=(\d+)-(\d+)/.exec(range);
      const start = Number(match?.[1] || 0);
      const end = Math.min(Number(match?.[2] || content.length - 1), content.length - 1);
      const body = content.subarray(start, end + 1);
      res.writeHead(206, {
        'Content-Type': 'video/x-matroska',
        'Content-Range': `bytes ${start}-${end}/${content.length}`,
        'Content-Length': body.length,
        'Accept-Ranges': 'bytes',
      });
      res.end(body);
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'video/x-matroska',
      'Content-Length': content.length,
      'Accept-Ranges': 'bytes',
    });
    res.end(content);
  });
  const upstreamPort = await listen(upstream);
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-play-'));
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
  const originalResolve = Pan115Client.prototype.resolveDownload;
  Pan115Client.prototype.resolveDownload = async () => ({
    url: `http://127.0.0.1:${upstreamPort}/video.mkv`,
    fileName: 'video.mkv',
    size: content.length,
  });

  try {
    const runtime = await app.start();
    app.store.mutate((state) => {
      state.settings.cookie = 'UID=1; CID=2; SEID=3';
      state.settings.streamToken = 'test-token';
    });
    const port = runtime.server.address().port;
    const base = `http://127.0.0.1:${port}`;

    const range = await fetch(`${base}/api/play/proxy/pick1/video.mkv?token=test-token`, {
      headers: { Range: 'bytes=2-5' },
    });
    assert.equal(range.status, 206);
    assert.equal(await range.text(), 'cdef');
    assert.equal(range.headers.get('content-range'), 'bytes 2-5/10');
    assert.match(range.headers.get('content-disposition'), /video\.mkv/);

    const head = await fetch(`${base}/api/play/proxy/pick1/video.mkv?token=test-token`, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('content-length'), '10');

    const redirect = await fetch(`${base}/api/play/redirect/pick1/video.mkv?token=test-token`, {
      redirect: 'manual',
    });
    assert.equal(redirect.status, 302);
    assert.match(redirect.headers.get('location'), /video\.mkv/);

    const bad = await fetch(`${base}/api/play/proxy/pick1/video.mkv?token=wrong`);
    assert.equal(bad.status, 403);
  } finally {
    Pan115Client.prototype.resolveDownload = originalResolve;
    await app.stop();
    await close(upstream);
    await fs.rm(root, { recursive: true, force: true });
  }
});

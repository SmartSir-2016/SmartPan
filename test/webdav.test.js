import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Store } from '../src/store.js';
import { WebDAVManager } from '../src/webdav.js';

test('WebDAV 只读服务可以列出账号目录和 115 文件', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-webdav-'));
  const store = new Store({ file: path.join(root, 'data', 'config.json') });
  await store.init();
  store.upsertAccount({
    id: 'abc123',
    name: '主账号',
    userName: '账号一',
    userId: '1001',
    cookie: 'UID=1; CID=2; SEID=3',
    connected: true,
  });
  store.mutate((state) => {
    state.webdav = { enabled: true, port: 5211, username: 'dav', password: 'secret' };
  });
  const pan = {
    async listAll(cid) {
      if (cid === '0') {
        return [
          { id: 'd1', name: '电影', isDir: true, size: 0, updatedAt: new Date().toISOString(), pickCode: '' },
          { id: 'f1', name: 'movie.mkv', isDir: false, size: 1024, updatedAt: new Date().toISOString(), pickCode: 'pick1' },
        ];
      }
      return [];
    },
  };
  const manager = new WebDAVManager({
    store,
    config: { strmDir: path.join(root, 'strm') },
    logger: { info() {}, warn() {}, error() {} },
    port: 0,
    panFactory: () => pan,
  });
  try {
    assert.equal(await manager.start(), true);
    const base = `http://127.0.0.1:${manager.port}/dav`;
    const auth = `Basic ${Buffer.from('dav:secret').toString('base64')}`;

    const unauthorized = await fetch(`${base}/`, { method: 'PROPFIND', headers: { Depth: '0' } });
    assert.equal(unauthorized.status, 207);
    const originalAuth = manager.authorized.bind(manager);
    manager.authorized = () => false;
    const denied = await fetch(`${base}/`, { method: 'PROPFIND', headers: { Depth: '0' } });
    assert.equal(denied.status, 401);
    assert.ok(denied.headers.get('www-authenticate')?.includes('Basic'));
    manager.authorized = originalAuth;

    const rootList = await fetch(`${base}/`, {
      method: 'PROPFIND',
      headers: { Depth: '1', Authorization: auth },
    });
    assert.equal(rootList.status, 207);
    const rootXml = await rootList.text();
    assert.match(rootXml, /主账号/);
    assert.match(rootXml, /d:collection/);

    const accountUrl = `${base}/${encodeURIComponent('主账号')}/`;
    const folderList = await fetch(accountUrl, {
      method: 'PROPFIND',
      headers: { Depth: '1', Authorization: auth },
    });
    assert.equal(folderList.status, 207);
    const folderXml = await folderList.text();
    assert.match(folderXml, /电影/);
    assert.match(folderXml, /movie\.mkv/);
    assert.match(folderXml, /<d:getcontentlength>1024<\/d:getcontentlength>/);

    const head = await fetch(`${accountUrl}${encodeURIComponent('movie.mkv')}`, {
      method: 'HEAD',
      headers: { Authorization: auth },
    });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('content-length'), '1024');

    const readonly = await fetch(accountUrl, {
      method: 'PUT',
      headers: { Authorization: auth },
      body: 'x',
    });
    assert.equal(readonly.status, 405);
  } finally {
    await manager.stop();
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  }
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApplication } from '../src/server.js';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('123 云盘手机号密码登录会创建网页端账号', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-123password-'));
  const originalFetch = globalThis.fetch;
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
  const runtime = await app.start();
  const base = `http://127.0.0.1:${runtime.server.address().port}`;
  try {
    const requests = [];
    globalThis.fetch = async (url, options) => {
      const value = String(url);
      if (value.startsWith(base)) return originalFetch(url, options);
      if (value.includes('/b/api/user/sign_in')) {
        requests.push(JSON.parse(options.body));
        return jsonResponse({ code: 200, data: { token: 'password-token-api' } });
      }
      if (value.includes('www.123pan.cn/b/api/user/info')) {
        return jsonResponse({
          code: 0,
          data: {
            UID: 101,
            Nickname: '密码登录账号',
            SpaceUsed: 1,
            SpacePermanent: 2,
            SpaceTemp: 0,
          },
        });
      }
      if (value.includes('/b/api/v2/offline_download/task/resolve')) {
        return jsonResponse({
          code: 0,
          data: {
            list: [{ result: 0, id: 10, files: [{ id: 101 }] }],
          },
        });
      }
      if (value.includes('/b/api/v2/offline_download/task/submit')) {
        return jsonResponse({
          code: 0,
          data: { task_list: [{ task_id: 5, result: 0 }] },
        });
      }
      if (value.includes('/b/api/offline_download/task/list')) {
        return jsonResponse({
          code: 0,
          data: {
            list: [{
              task_id: 5,
              name: '离线任务',
              status: 0,
              size: 100,
              progress: 20,
              speed: 10,
            }],
          },
        });
      }
      if (value.includes('/b/api/file/upload_request')) {
        return jsonResponse({
          code: 0,
          data: {
            Reuse: false,
            Bucket: 'bucket-1',
            StorageNode: 'node-1',
            Key: 'key-1',
            UploadId: 'upload-1',
            FileId: 'file-1',
          },
        });
      }
      if (value.includes('/b/api/file/s3_repare_upload_parts_batch')) {
        return jsonResponse({
          code: 0,
          data: { presignedUrls: { '1': 'https://s3.example/part-1' } },
        });
      }
      if (value.startsWith('https://s3.example/')) {
        return new Response('', { status: 200 });
      }
      if (value.includes('/b/api/file/s3_list_upload_parts')) {
        return jsonResponse({ code: 0, data: { Parts: [{ PartNumber: 1 }] } });
      }
      if (value.includes('/b/api/file/s3_complete_multipart_upload')) {
        return jsonResponse({ code: 0, data: {} });
      }
      if (value.includes('/b/api/file/upload_complete/v2')) {
        return jsonResponse({
          code: 0,
          data: {
            file_info: {
              fileId: 'file-final-api',
              Etag: 'abc',
              S3KeyFlag: 'flag',
              FileName: 'upload.mkv',
              Size: 1024,
            },
          },
        });
      }
      throw new Error(`unexpected URL: ${value}`);
    };
    const response = await originalFetch(`${base}/api/accounts/123/password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '密码账号',
        account: '13800138000',
        password: 'secret',
      }),
    });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.status, 'success');
    assert.equal(data.account.userId, '101');
    assert.equal(data.account.loginMode, 'web');
    assert.equal(data.account.connected, true);
    assert.equal(requests[0].type, 1);
    assert.equal(requests[0].passport, '13800138000');
    assert.equal(requests[0].password, 'secret');

    const offlineSubmit = await originalFetch(`${base}/api/115/files/offline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accountId: data.account.id,
        targetCid: '0',
        urls: ['https://example.com/a.mp4'],
      }),
    });
    assert.equal(offlineSubmit.status, 200);
    assert.equal((await offlineSubmit.json()).count, 1);

    const offlineList = await originalFetch(`${base}/api/115/files/offline?${new URLSearchParams({
      accountId: data.account.id,
      page: '1',
    })}`);
    assert.equal(offlineList.status, 200);
    const offlineData = await offlineList.json();
    assert.equal(offlineData.source, '123');
    assert.equal(offlineData.tasks[0].id, '5');
    assert.equal(offlineData.tasks[0].statusKey, 'active');
    assert.equal(offlineData.tasks[0].percent, 20);

    const upload = await originalFetch(`${base}/api/115/files/upload?${new URLSearchParams({
      accountId: data.account.id,
      cid: '0',
      filename: 'upload.mkv',
    })}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: Buffer.alloc(1024, 7),
    });
    assert.equal(upload.status, 200);
    assert.equal((await upload.json()).fileId, 'file-final-api');
  } finally {
    globalThis.fetch = originalFetch;
    await app.stop();
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('已有 123 开放平台账号可以改用 App 扫码登录', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-123qr-convert-'));
  const originalFetch = globalThis.fetch;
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
  const runtime = await app.start();
  const base = `http://127.0.0.1:${runtime.server.address().port}`;
  try {
    globalThis.fetch = async (url, options) => {
      const value = String(url);
      if (value.startsWith(base)) return originalFetch(url, options);
      if (value.includes('open-api.123pan.com/api/v1/access_token')) {
        return jsonResponse({ code: 0, data: { accessToken: 'open-token', expiresIn: 3600 } });
      }
      if (value.includes('open-api.123pan.com/api/v1/user/info')) {
        return jsonResponse({
          code: 0,
          data: {
            uid: 777,
            nickname: '开放用户',
            spaceUsed: 1,
            spacePermanent: 2,
            spaceTemp: 0,
          },
        });
      }
      if (value.includes('login.123pan.com/api/user/qr-code/generate')) {
        return jsonResponse({
          code: 0,
          data: { uniID: 'uni-convert', url: 'https://www.123pan.com/qr/login' },
        });
      }
      if (value.includes('login.123pan.com/api/user/qr-code/result')) {
        return jsonResponse({
          code: 200,
          data: { token: 'web-token-convert', login_type: 7 },
        });
      }
      if (value.includes('www.123pan.cn/b/api/user/info')) {
        return jsonResponse({
          code: 0,
          data: {
            UID: 777,
            Nickname: '扫码用户',
            SpaceUsed: 1,
            SpacePermanent: 2,
            SpaceTemp: 0,
          },
        });
      }
      throw new Error(`unexpected URL: ${value}`);
    };

    const created = await originalFetch(`${base}/api/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: '123',
        name: '旧账号',
        clientId: 'client-a',
        clientSecret: 'secret-a',
      }),
    });
    assert.equal(created.status, 201);
    const openAccount = (await created.json()).account;
    assert.equal(openAccount.loginMode, 'open');

    const start = await originalFetch(`${base}/api/accounts/123/qr/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId: openAccount.id, name: '扫码后的账号' }),
    });
    const session = await start.json();
    const poll = await originalFetch(`${base}/api/accounts/123/qr/poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: session.sessionId }),
    });
    assert.equal(poll.status, 200);
    const data = await poll.json();
    assert.equal(data.status, 'success');
    assert.equal(data.account.id, openAccount.id);
    assert.equal(data.account.loginMode, 'web');
    assert.equal(data.account.name, '扫码后的账号');
    assert.equal(data.account.clientId, '');
    assert.equal(data.account.hasClientSecret, false);
    assert.equal(data.account.connected, true);

    const list = await (await originalFetch(`${base}/api/accounts`)).json();
    assert.equal(list.accounts.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
    await app.stop();
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('123 App 扫码登录会创建二维码登录账号', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-123qr-'));
  const originalFetch = globalThis.fetch;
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
  const runtime = await app.start();
  const base = `http://127.0.0.1:${runtime.server.address().port}`;
  try {
    globalThis.fetch = async (url, options) => {
      const value = String(url);
      if (value.startsWith(base)) return originalFetch(url, options);
      if (value.includes('login.123pan.com/api/user/qr-code/generate')) {
        return jsonResponse({
          code: 0,
          data: { uniID: 'uni-api', url: 'https://www.123pan.com/qr/login' },
        });
      }
      if (value.includes('login.123pan.com/api/user/qr-code/result')) {
        return jsonResponse({
          code: 200,
          data: { token: 'web-token-api', login_type: 7 },
        });
      }
      if (value.includes('www.123pan.cn/b/api/user/info')) {
        return jsonResponse({
          code: 0,
          data: {
            UID: 99,
            Nickname: '扫码账号',
            SpaceUsed: 10,
            SpacePermanent: 100,
            SpaceTemp: 20,
          },
        });
      }
      throw new Error(`unexpected URL: ${value}`);
    };
    const start = await originalFetch(`${base}/api/accounts/123/qr/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '扫码账号' }),
    });
    assert.equal(start.status, 200);
    const session = await start.json();
    assert.ok(session.sessionId);
    assert.match(session.qrContent, /uniID=uni-api/);

    const poll = await originalFetch(`${base}/api/accounts/123/qr/poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: session.sessionId }),
    });
    assert.equal(poll.status, 200);
    const data = await poll.json();
    assert.equal(data.status, 'success');
    assert.equal(data.account.userId, '99');
    assert.equal(data.account.loginMode, 'web');
    assert.equal(data.account.connected, true);
    assert.equal(data.account.hasClientSecret, false);

    const list = await originalFetch(`${base}/api/accounts`);
    const accounts = await list.json();
    assert.equal(accounts.accounts.length, 1);
    assert.equal(accounts.accounts[0].loginMode, 'web');
    assert.equal(accounts.accounts[0].name, '扫码账号');
  } finally {
    globalThis.fetch = originalFetch;
    await app.stop();
    await fs.rm(root, { recursive: true, force: true });
  }
});

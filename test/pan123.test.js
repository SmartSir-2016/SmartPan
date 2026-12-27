import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Pan123Client, normalize123Credentials } from '../src/pan123.js';
import { createPanClient, panOptionsForAccount } from '../src/providers.js';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function tokenBody(token) {
  return {
    code: 0,
    message: 'success',
    data: {
      accessToken: token,
      expiredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    },
  };
}

test('123 云盘客户端获取账号信息并复用 access_token', async () => {
  let tokenCalls = 0;
  const authHeaders = [];
  const client = new Pan123Client({
    clientId: 'test-client-userinfo',
    clientSecret: 'test-secret-userinfo',
    userAgent: 'TestAgent/1.0',
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      if (target.endsWith('/api/v1/access_token')) {
        tokenCalls += 1;
        const body = JSON.parse(String(options.body || '{}'));
        assert.equal(body.clientID, 'test-client-userinfo');
        assert.equal(body.clientSecret, 'test-secret-userinfo');
        assert.equal(options.headers.Platform, 'open_platform');
        return jsonResponse(tokenBody('token-userinfo'));
      }
      if (target.endsWith('/api/v1/user/info')) {
        authHeaders.push(options.headers.Authorization);
        assert.equal(options.headers.Platform, 'open_platform');
        assert.equal(options.headers['Content-Type'], 'application/json');
        return jsonResponse({
          code: 0,
          data: {
            uid: 12345,
            nickname: '123 用户',
            spaceUsed: 100,
            spacePermanent: 1000,
            spaceTemp: 50,
            vip: true,
            vipInfo: [{ vipLevel: 1, vipLabel: 'VIP' }],
          },
        });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const first = await client.getAccountDetail();
  assert.equal(first.userName, '123 用户');
  assert.equal(first.userId, '12345');
  assert.equal(first.spaceTotal, 1050);
  assert.equal(first.spaceUsed, 100);
  assert.equal(first.vip, true);
  assert.equal(first.accessToken, 'token-userinfo');
  assert.match(first.tokenExpiresAt, /^\d{4}-\d{2}-\d{2}T/);

  const second = await client.getAccountDetail();
  assert.equal(second.userId, '12345');
  assert.equal(tokenCalls, 1);
  assert.deepEqual(authHeaders, ['Bearer token-userinfo', 'Bearer token-userinfo']);
});

test('123 云盘客户端把 v1 文件列表转换为统一结构', async () => {
  let listUrl = '';
  const client = new Pan123Client({
    clientId: 'test-client-list',
    clientSecret: 'test-secret-list',
    fetchImpl: async (url) => {
      const target = String(url);
      if (target.endsWith('/api/v1/access_token')) return jsonResponse(tokenBody('token-list'));
      if (target.includes('/api/v1/file/list')) {
        listUrl = target;
        return jsonResponse({
          code: 0,
          data: {
            total: 2,
            fileList: [
              {
                fileID: 100,
                filename: 'Movies',
                type: 1,
                size: 0,
                parentFileID: 0,
                trashed: 0,
                updateAt: '2024-11-08 16:33:50',
              },
              {
                fileID: 101,
                filename: 'movie.mkv',
                type: 0,
                size: '1234',
                parentFileID: 0,
                trashed: 0,
                updateAt: '2024-11-09 16:33:50',
              },
            ],
          },
        });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const page = await client.listPage('0', 0, 100, { order: 'file_name', asc: false });
  assert.match(listUrl, /parentFileId=0/);
  assert.match(listUrl, /orderBy=file_name/);
  assert.match(listUrl, /orderDirection=desc/);
  assert.equal(page.total, 2);
  assert.equal(page.items[0].isDir, true);
  assert.equal(page.items[0].name, 'Movies');
  assert.equal(page.items[0].pickCode, '100');
  assert.equal(page.items[1].isDir, false);
  assert.equal(page.items[1].size, 1234);
  assert.equal(page.items[1].pickCode, '101');
});

test('123 云盘客户端写操作使用正确的接口和字段', async () => {
  const calls = [];
  const client = new Pan123Client({
    clientId: 'test-client-write',
    clientSecret: 'test-secret-write',
    writeIntervalMs: 0,
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      if (target.endsWith('/api/v1/access_token')) return jsonResponse(tokenBody('token-write'));
      calls.push({ url: target, method: options.method, body: JSON.parse(String(options.body || '{}')) });
      if (target.endsWith('/upload/v1/file/mkdir')) {
        return jsonResponse({ code: 0, data: { dirID: 55 } });
      }
      return jsonResponse({ code: 0, data: null });
    },
  });

  assert.equal(await client.mkdir('0', 'Movies'), '55');
  await client.rename('100', 'New Name');
  await client.move(['100', '101'], '55');
  await client.copy(['100'], '55');
  await client.delete(['100', '101']);

  assert.equal(calls[0].url.endsWith('/upload/v1/file/mkdir'), true);
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(calls[0].body, { name: 'Movies', parentID: 0 });
  assert.equal(calls[1].url.endsWith('/api/v1/file/name'), true);
  assert.equal(calls[1].method, 'PUT');
  assert.deepEqual(calls[1].body, { fileId: 100, fileName: 'New Name' });
  assert.equal(calls[2].url.endsWith('/api/v1/file/move'), true);
  assert.deepEqual(calls[2].body, { fileIDs: [100, 101], toParentFileID: 55 });
  assert.equal(calls[3].url.endsWith('/api/v1/file/copy'), true);
  assert.deepEqual(calls[3].body, { fileId: 100, targetDirId: 55 });
  assert.equal(calls[4].url.endsWith('/api/v1/file/trash'), true);
  assert.deepEqual(calls[4].body, { fileIDs: [100, 101] });
});

test('123 云盘客户端解析下载地址并缓存', async () => {
  let downloadCalls = 0;
  const client = new Pan123Client({
    clientId: 'test-client-download',
    clientSecret: 'test-secret-download',
    userAgent: '123 Test UA',
    fetchImpl: async (url) => {
      const target = String(url);
      if (target.endsWith('/api/v1/access_token')) return jsonResponse(tokenBody('token-download'));
      if (target.includes('/api/v1/file/download_info')) {
        downloadCalls += 1;
        assert.match(target, /fileId=101/);
        return jsonResponse({
          code: 0,
          data: { downloadUrl: 'https://download.123pan.example/file?sign=1' },
        });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const first = await client.resolveDownload('101');
  const second = await client.resolveDownload('101');
  assert.equal(first.url, 'https://download.123pan.example/file?sign=1');
  assert.equal(first.userAgent, '123 Test UA');
  assert.deepEqual(second, first);
  assert.equal(downloadCalls, 1);
});

test('123 云盘 token 失效时会刷新并重试一次', async () => {
  let tokenCalls = 0;
  let infoCalls = 0;
  const authTokens = [];
  const client = new Pan123Client({
    clientId: 'test-client-retry',
    clientSecret: 'test-secret-retry',
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      if (target.endsWith('/api/v1/access_token')) {
        tokenCalls += 1;
        return jsonResponse(tokenBody(tokenCalls === 1 ? 'token-old' : 'token-new'));
      }
      if (target.endsWith('/api/v1/user/info')) {
        infoCalls += 1;
        authTokens.push(options.headers.Authorization);
        if (infoCalls === 1) return jsonResponse({ code: 401, message: 'token is expired' });
        return jsonResponse({ code: 0, data: { uid: 9, nickname: '重试成功' } });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const detail = await client.getAccountDetail();
  assert.equal(detail.userName, '重试成功');
  assert.equal(tokenCalls, 2);
  assert.equal(infoCalls, 2);
  assert.deepEqual(authTokens, ['Bearer token-old', 'Bearer token-new']);
});

test('网盘客户端工厂按账号类型创建 123 云盘客户端', () => {
  const account = {
    provider: '123',
    clientId: 'factory-client',
    clientSecret: 'factory-secret',
  };
  const options = panOptionsForAccount(account, {
    downloadUserAgent: 'FactoryAgent',
    requestIntervalMs: 10,
    organizeIntervalMs: 20,
  });
  assert.equal(options.provider, '123');
  assert.equal(options.clientId, 'factory-client');
  assert.equal(options.requestIntervalMs, 10);
  assert.equal(options.writeIntervalMs, 20);
  const client = createPanClient(options);
  assert.equal(client.provider, '123');
});

test('normalize123Credentials 规范化开放平台凭证', () => {
  assert.deepEqual(
    normalize123Credentials({ clientID: ' id ', clientSecret: ' secret ', access_token: ' token ' }),
    { clientId: 'id', clientSecret: 'secret', accessToken: 'token' },
  );
});

test('123 云盘开放平台离线下载会提交任务并查询进度', async () => {
  const submitted = [];
  let savedTasks = [];
  const tasks = new Map([
    [1, { process: 40, status: 0 }],
    [2, { process: 100, status: 2 }],
  ]);
  const client = new Pan123Client({
    accessToken: 'offline-token',
    tokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    onOfflineTasks: (tasks) => {
      savedTasks = tasks;
    },
    fetchImpl: async (url, options = {}) => {
      const target = new URL(String(url));
      if (target.pathname === '/api/v1/offline/download') {
        const body = JSON.parse(String(options.body));
        submitted.push(body);
        return jsonResponse({ code: 0, data: { taskID: submitted.length } });
      }
      if (target.pathname === '/api/v1/offline/download/process') {
        return jsonResponse({ code: 0, data: tasks.get(Number(target.searchParams.get('taskID'))) });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });
  await client.offlineAdd(['https://example.com/a.mp4', 'https://example.com/b.mp4'], '200');
  assert.deepEqual(submitted, [
    { url: 'https://example.com/a.mp4', dirID: 200 },
    { url: 'https://example.com/b.mp4', dirID: 200 },
  ]);
  const list = await client.offlineTaskList(1);
  assert.equal(list.source, '123');
  assert.equal(list.tasks.length, 2);
  assert.equal(list.tasks[0].statusKey, 'active');
  assert.equal(list.tasks[0].percent, 40);
  assert.equal(list.tasks[1].statusKey, 'done');
  assert.equal(list.tasks[1].percent, 100);
  assert.equal(savedTasks.length, 2);
  assert.equal(savedTasks[0].targetCid, '200');
  assert.equal((await client.offlineTasks()).length, 2);
});

test('123 云盘开放平台离线下载只接受 HTTP/HTTPS', async () => {
  const client = new Pan123Client({ accessToken: 'offline-token' });
  await assert.rejects(
    client.offlineAdd(['magnet:?xt=urn:btih:abc'], '0'),
    (error) => error.code === 'pan123_offline_url_invalid',
  );
});

test('123 云盘跨盘上传会分片上传并返回文件 ID', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-123-upload-'));
  const filePath = path.join(root, 'upload.txt');
  await fs.writeFile(filePath, '0123456789');
  const slices = [];
  const progress = [];
  try {
    const client = new Pan123Client({
      accessToken: 'upload-token',
      userAgent: 'TestAgent/1.0',
      fetchImpl: async (url, options = {}) => {
        const target = String(url);
        if (target.endsWith('/upload/v2/file/create')) {
          const body = JSON.parse(String(options.body || '{}'));
          assert.equal(body.filename, '测试.txt');
          assert.equal(body.size, 10);
          assert.equal(body.parentFileID, 123);
          assert.match(body.etag, /^[a-f0-9]{32}$/);
          return jsonResponse({
            code: 0,
            message: 'success',
            data: {
              preuploadID: 'pre-1',
              reuse: false,
              sliceSize: 4,
              servers: ['https://upload.123.example'],
            },
          });
        }
        if (target.endsWith('/upload/v2/file/slice')) {
          const form = options.body;
          assert.ok(form instanceof FormData);
          assert.equal(form.get('preuploadID'), 'pre-1');
          const slice = form.get('slice');
          const content = Buffer.from(await slice.arrayBuffer()).toString();
          slices.push({ no: Number(form.get('sliceNo')), content, md5: form.get('sliceMD5') });
          return jsonResponse({ code: 0, message: 'success', data: {} });
        }
        if (target.endsWith('/upload/v2/file/upload_complete')) {
          const body = JSON.parse(String(options.body || '{}'));
          assert.equal(body.preuploadID, 'pre-1');
          return jsonResponse({
            code: 0,
            message: 'success',
            data: { completed: true, fileID: 98765 },
          });
        }
        throw new Error(`unexpected request ${target}`);
      },
    });
    const result = await client.uploadFile(filePath, '测试.txt', '123', '', {
      size: 10,
      onProgress: (bytes) => progress.push(bytes),
    });
    assert.deepEqual(result, { fileId: '98765', pickCode: '98765' });
    assert.deepEqual(slices.map((item) => item.content), ['0123', '4567', '89']);
    assert.ok(slices.every((item) => /^[a-f0-9]{32}$/.test(item.md5)));
    assert.deepEqual(slices.map((item) => item.no), [1, 2, 3]);
    assert.deepEqual(progress.slice(0, 3), [4, 8, 10]);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  GUANGYA_PLAY_CLIENT_ID,
  PanGuangyaClient,
  generateGuangyaDeviceId,
  guangyaTokenSubject,
  normalizeGuangyaPhone,
} from '../src/guangya.js';
import { accountTokenSaver, createPanClient, panOptionsForAccount } from '../src/providers.js';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function accountHeaders(options = {}) {
  return options.headers || {};
}

function headerCaseInsensitive(headers, name) {
  const wanted = name.toLowerCase();
  const key = Object.keys(headers || {}).find((item) => item.toLowerCase() === wanted);
  return key ? headers[key] : '';
}

function jwt(payload) {
  return `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;
}

test('光鸭云盘短信登录、用户信息和容量解析', async () => {
  const calls = [];
  const client = new PanGuangyaClient({
    clientId: 'guangya-unit-client',
    phoneNumber: '13800138000',
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      calls.push({ target, options });
      if (target.endsWith('/v1/shield/captcha/init')) {
        const body = JSON.parse(String(options.body || '{}'));
        assert.equal(body.client_id, 'guangya-unit-client');
        assert.equal(body.meta.phone_number, '+86 13800138000');
        assert.match(accountHeaders(options)['X-Device-Sign'], /^wdi10\.[a-f0-9]{32}$/);
        return jsonResponse({ data: { captcha_token: 'captcha-1' } });
      }
      if (target.endsWith('/v1/auth/verification')) {
        assert.equal(accountHeaders(options)['X-Captcha-Token'], 'captcha-1');
        assert.equal(JSON.parse(String(options.body || '{}')).phone_number, '+86 13800138000');
        return jsonResponse({ data: { verification_id: 'verification-1' } });
      }
      if (target.endsWith('/v1/auth/verification/verify')) {
        assert.equal(JSON.parse(String(options.body || '{}')).verification_id, 'verification-1');
        return jsonResponse({ data: { verification_token: 'verify-token-1' } });
      }
      if (target.endsWith('/v1/auth/signin')) {
        assert.equal(accountHeaders(options)['X-Captcha-Token'], 'captcha-1');
        const body = JSON.parse(String(options.body || '{}'));
        assert.equal(body.verification_token, 'verify-token-1');
        assert.equal(body.username, '+86 13800138000');
        return jsonResponse({
          data: {
            access_token: 'access-1',
            refresh_token: 'refresh-1',
            expires_in: 3600,
            sub: 'guangya-user-1',
          },
        });
      }
      if (target.endsWith('/v1/user/me')) {
        assert.equal(accountHeaders(options).Authorization, 'Bearer access-1');
        return jsonResponse({ sub: 'guangya-user-1' });
      }
      if (target.includes('/nd.bizassets.s/v1/get_assets')) {
        assert.equal(accountHeaders(options).Authorization, 'Bearer access-1');
        assert.equal(accountHeaders(options).Did, client.deviceId);
        return jsonResponse({
          code: 0,
          msg: 'success',
          data: { totalSpaceSize: 5000, usedSpaceSize: 1200 },
        });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const sms = await client.sendSmsCode('13800138000');
  assert.equal(sms.verificationId, 'verification-1');
  assert.equal(sms.captchaToken, 'captcha-1');
  const tokens = await client.completeSmsLogin({
    verificationId: sms.verificationId,
    code: '123456',
    captchaToken: sms.captchaToken,
  });
  assert.equal(tokens.accessToken, 'access-1');
  assert.equal(tokens.refreshToken, 'refresh-1');
  assert.equal(tokens.userId, 'guangya-user-1');

  const detail = await client.getAccountDetail();
  assert.equal(detail.userId, 'guangya-user-1');
  assert.equal(detail.userName, '+86 13800138000');
  assert.equal(detail.spaceTotal, 5000);
  assert.equal(detail.spaceUsed, 1200);
  assert.equal(detail.connected, true);
  assert.ok(detail.checkedAt);
  assert.ok(calls.some((call) => call.target.endsWith('/v1/user/me')));
});

test('光鸭云盘文件列表支持字符串 ID 和空根目录', async () => {
  let listBody = null;
  const client = new PanGuangyaClient({
    accessToken: 'access-list',
    clientId: 'guangya-list-client',
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      if (target.endsWith('/userres/v1/file/get_file_list')) {
        listBody = JSON.parse(String(options.body || '{}'));
        assert.equal(accountHeaders(options).Authorization, 'Bearer access-list');
        return jsonResponse({
          code: 0,
          msg: 'success',
          data: {
            total: 2,
            list: [
              {
                fileId: 'gyp-folder-1',
                parentId: '',
                fileName: 'Movies',
                fileSize: 0,
                resType: 2,
                utime: 1700000000,
              },
              {
                fileId: 'gyp-file-2020',
                parentId: 'gyp-folder-1',
                fileName: 'movie.mkv',
                fileSize: 2048,
                resType: 1,
                utime: 1700000001,
              },
            ],
          },
        });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const page = await client.listPage('0', 0, 100, { order: 'name', asc: true });
  assert.equal(listBody.parentId, '');
  assert.equal(listBody.page, 0);
  assert.equal(listBody.pageSize, 100);
  assert.equal(listBody.orderBy, 0);
  assert.equal(listBody.sortType, 1);
  assert.equal(page.items[0].id, 'gyp-folder-1');
  assert.equal(page.items[0].isDir, true);
  assert.equal(page.items[1].id, 'gyp-file-2020');
  assert.equal(page.items[1].isDir, false);
  assert.equal(page.items[1].size, 2048);
  assert.equal(page.items[1].pickCode, 'gyp-file-2020');
});

test('光鸭云盘写操作和异步任务状态', async () => {
  const calls = [];
  const client = new PanGuangyaClient({
    accessToken: 'access-write',
    clientId: 'guangya-write-client',
    writeIntervalMs: 0,
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      if (target.endsWith('/v1/file/create_dir')) {
        calls.push({ path: '/file/create_dir', body: JSON.parse(String(options.body || '{}')) });
        return jsonResponse({ code: 0, msg: 'success', data: { fileId: 'new-dir-1' } });
      }
      if (target.endsWith('/v1/file/rename')) {
        calls.push({ path: '/file/rename', body: JSON.parse(String(options.body || '{}')) });
        return jsonResponse({ code: 0, msg: 'success', data: null });
      }
      if (target.endsWith('/v1/file/move_file')) {
        calls.push({ path: '/file/move_file', body: JSON.parse(String(options.body || '{}')) });
        return jsonResponse({ code: 0, msg: 'success', data: { taskId: 'task-move' } });
      }
      if (target.endsWith('/v1/file/copy_file')) {
        calls.push({ path: '/file/copy_file', body: JSON.parse(String(options.body || '{}')) });
        return jsonResponse({ code: 0, msg: 'success', data: { taskId: 'task-copy' } });
      }
      if (target.endsWith('/v1/file/delete_file')) {
        calls.push({ path: '/file/delete_file', body: JSON.parse(String(options.body || '{}')) });
        return jsonResponse({ code: 0, msg: 'success', data: { taskId: 'task-delete' } });
      }
      if (target.endsWith('/v1/get_task_status')) {
        return jsonResponse({ code: 0, msg: 'success', data: { status: 2 } });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  assert.equal(await client.mkdir('0', 'New Folder'), 'new-dir-1');
  await client.rename('gyp-file-2020', 'Renamed.mkv');
  await client.move(['gyp-file-2020'], 'gyp-folder-1');
  await client.copy(['gyp-file-2020'], 'gyp-folder-1');
  await client.delete(['gyp-file-2020']);

  assert.equal(calls[0].path, '/file/create_dir');
  assert.deepEqual(calls[0].body, { parentId: '', dirName: 'New Folder' });
  assert.equal(calls[1].path, '/file/rename');
  assert.deepEqual(calls[1].body, { fileId: 'gyp-file-2020', newName: 'Renamed.mkv' });
  assert.equal(calls[2].path, '/file/move_file');
  assert.deepEqual(calls[2].body, { fileIds: ['gyp-file-2020'], parentId: 'gyp-folder-1' });
  assert.equal(calls[3].path, '/file/copy_file');
  assert.equal(calls[4].path, '/file/delete_file');
});

test('光鸭云盘解析下载地址并缓存', async () => {
  let downloadCalls = 0;
  const client = new PanGuangyaClient({
    accessToken: 'access-download',
    clientId: 'guangya-download-client',
    fetchImpl: async (url) => {
      const target = String(url);
      if (target.endsWith('/v1/get_res_download_url')) {
        downloadCalls += 1;
        return jsonResponse({
          code: 0,
          msg: 'success',
          data: { signedURL: 'https://download.guangyapan.example/file?sign=1' },
        });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const first = await client.resolveDownload('gyp-file-2020');
  const second = await client.resolveDownload('gyp-file-2020');
  assert.equal(first.url, 'https://download.guangyapan.example/file?sign=1');
  assert.deepEqual(second, first);
  assert.equal(downloadCalls, 1);
});

test('光鸭云盘 refresh_token 自动刷新', async () => {
  let refreshCalls = 0;
  const client = new PanGuangyaClient({
    accessToken: 'old-access',
    refreshToken: 'old-refresh',
    clientId: 'guangya-refresh-client',
    tokenExpiresAt: new Date(Date.now() - 1000).toISOString(),
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      if (target.endsWith('/v1/auth/token')) {
        refreshCalls += 1;
        const body = JSON.parse(String(options.body || '{}'));
        assert.equal(body.grant_type, 'refresh_token');
        assert.equal(body.refresh_token, 'old-refresh');
        assert.equal(accountHeaders(options)['X-Action'], '401');
        return jsonResponse({
          data: {
            access_token: 'new-access',
            refresh_token: 'new-refresh',
            expires_in: 3600,
          },
        });
      }
      if (target.endsWith('/v1/user/me')) {
        assert.equal(accountHeaders(options).Authorization, 'Bearer new-access');
        return jsonResponse({ sub: 'guangya-user-refresh' });
      }
      if (target.includes('/nd.bizassets.s/v1/get_assets')) {
        return jsonResponse({ code: 0, msg: 'success', data: { totalSpaceSize: 10, usedSpaceSize: 1 } });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const detail = await client.getAccountDetail();
  assert.equal(detail.userId, 'guangya-user-refresh');
  assert.equal(refreshCalls, 1);
  assert.equal(client.accessToken, 'new-access');
  assert.equal(client.refreshToken, 'new-refresh');
});

test('光鸭客户端通道使用独立凭据登录', async () => {
  const deviceId = '11111111-2222-4333-8444-555555555555';
  const accessToken = jwt({ sub: 'guangya-user', exp: Math.floor(Date.now() / 1000) + 3600 });
  const client = new PanGuangyaClient({
    clientId: 'guangya-web-client',
    clientDeviceId: deviceId,
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      const headers = options.headers || {};
      const body = JSON.parse(String(options.body || '{}'));
      assert.equal(headerCaseInsensitive(headers, 'x-client-id'), GUANGYA_PLAY_CLIENT_ID);
      assert.equal(headerCaseInsensitive(headers, 'x-device-id'), deviceId);
      assert.equal(body.client_id, GUANGYA_PLAY_CLIENT_ID);
      if (target.endsWith('/v1/shield/captcha/init')) {
        return jsonResponse({ captcha_token: 'play-captcha' });
      }
      if (target.endsWith('/v1/auth/verification') && !target.endsWith('/verify')) {
        assert.equal(headerCaseInsensitive(headers, 'x-captcha-token'), 'play-captcha');
        assert.equal(body.usage, 'SIGN_IN');
        assert.equal(body.selected_channel, 'VERIFICATION_PHONE');
        return jsonResponse({ verification_id: 'play-verification', is_user: true });
      }
      if (target.endsWith('/v1/auth/verification/verify')) {
        return jsonResponse({ verification_token: 'play-verify-token' });
      }
      if (target.endsWith('/v1/auth/signin')) {
        return jsonResponse({
          access_token: accessToken,
          refresh_token: 'play-refresh',
          expires_in: 3600,
        });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const sms = await client.sendClientSmsCode('13800138000');
  assert.equal(sms.verificationId, 'play-verification');
  assert.equal(sms.deviceId, deviceId);
  const tokens = await client.completeClientSmsLogin({
    verificationId: 'play-verification',
    code: '123456',
    phoneNumber: '13800138000',
  });
  assert.equal(tokens.clientAccessToken, accessToken);
  assert.equal(tokens.clientRefreshToken, 'play-refresh');
  assert.equal(tokens.clientDeviceId, deviceId);
  assert.equal(client.clientAccessToken, accessToken);
  assert.equal(client.clientRefreshToken, 'play-refresh');
  assert.equal(guangyaTokenSubject(accessToken), 'guangya-user');
});

test('光鸭网页取链受限时自动切换客户端通道', async () => {
  const calls = [];
  const client = new PanGuangyaClient({
    clientId: 'guangya-fallback-web',
    clientDeviceId: '66666666-7777-4888-8999-000000000000',
    accessToken: 'web-access',
    clientAccessToken: 'client-access',
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      if (target.includes('/nd.bizuserres.s/v1/get_res_download_url')) {
        calls.push('web');
        return jsonResponse({
          code: 254,
          msg: '网页端非会员下载文件大小超过限制，请开通会员或使用客户端下载',
        });
      }
      if (target.includes('/userres/v1/get_res_download_url')) {
        calls.push('client');
        assert.equal(accountHeaders(options).Authorization, 'Bearer client-access');
        assert.equal(headerCaseInsensitive(options.headers, 'dt'), '13');
        return jsonResponse({
          code: 0,
          msg: 'success',
          data: { signedURL: 'https://download.guangyapan.example/large-file' },
        });
      }
      throw new Error(`unexpected request ${target}`);
    },
  });

  const first = await client.resolveDownload('large-file-1');
  const second = await client.resolveDownload('large-file-2');
  assert.equal(first.url, 'https://download.guangyapan.example/large-file');
  assert.equal(second.url, first.url);
  assert.deepEqual(calls, ['web', 'client', 'client']);
});

test('光鸭未启用客户端通道时返回可操作的大小限制提示', async () => {
  const client = new PanGuangyaClient({
    clientId: 'guangya-limit-web',
    accessToken: 'web-access',
    fetchImpl: async (url) => {
      if (String(url).includes('/nd.bizuserres.s/v1/get_res_download_url')) {
        return jsonResponse({
          code: 254,
          msg: '网页端非会员下载文件大小超过限制，请开通会员或使用客户端下载',
        });
      }
      throw new Error(`unexpected request ${url}`);
    },
  });
  await assert.rejects(
    () => client.resolveDownload('large-file'),
    (error) => /启用大文件播放/.test(error.message) && /10MB/.test(error.message),
  );
});

test('光鸭云盘手机号标准化和设备 ID', () => {
  assert.equal(normalizeGuangyaPhone('13800138000'), '+86 13800138000');
  assert.equal(normalizeGuangyaPhone('+8613800138000'), '+86 13800138000');
  assert.match(generateGuangyaDeviceId(), /^[a-f0-9]{32}$/);
});

test('网盘工厂和凭证保存支持光鸭云盘', () => {
  const account = {
    id: 'acc-gy',
    provider: 'guangya',
    clientId: 'factory-gy',
    phoneNumber: '+86 13800138000',
    deviceId: '0123456789abcdef0123456789abcdef',
    accessToken: 'factory-access',
    refreshToken: 'factory-refresh',
  };
  const options = panOptionsForAccount(account, {
    downloadUserAgent: 'FactoryAgent',
    requestIntervalMs: 10,
    organizeIntervalMs: 20,
  });
  assert.equal(options.provider, 'guangya');
  assert.equal(options.accountId, 'acc-gy');
  assert.equal(options.clientId, 'factory-gy');
  assert.equal(options.refreshToken, 'factory-refresh');
  const client = createPanClient(options);
  assert.equal(client.provider, 'guangya');

  const saved = [];
  const store = {
    getAccount: (id) => (id === 'acc-gy' ? { ...account } : null),
    upsertAccount: (value) => saved.push(value),
  };
  accountTokenSaver(store, 'acc-gy')({
    accessToken: 'new-access',
    refreshToken: 'new-refresh',
    tokenExpiresAt: '2027-01-01T00:00:00.000Z',
  });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].accessToken, 'new-access');
  assert.equal(saved[0].refreshToken, 'new-refresh');
  assert.equal(saved[0].connected, true);
});

test('光鸭云盘离线下载会解析、提交并读取任务列表', async () => {
  const submitted = [];
  const client = new PanGuangyaClient({
    clientId: 'guangya-offline-client',
    accessToken: 'offline-access',
    tokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    fetchImpl: async (url, options = {}) => {
      const target = String(url);
      if (target.endsWith('/cloudcollection/v1/resolve_res')) {
        assert.deepEqual(JSON.parse(options.body), { url: 'magnet:?xt=urn:btih:abc' });
        return jsonResponse({
          code: 0,
          msg: 'success',
          data: {
            url: 'https://pan.example/offline-task',
            btResInfo: {
              fileName: '测试合集',
              subfiles: [{ fileIndex: 0 }, { fileIndex: 2 }],
            },
          },
        });
      }
      if (target.endsWith('/cloudcollection/v1/create_task')) {
        submitted.push(JSON.parse(options.body));
        return jsonResponse({ code: 0, msg: 'success', data: { taskId: 'gy-task-1' } });
      }
      if (target.endsWith('/cloudcollection/v1/list_task')) {
        return jsonResponse({
          code: 0,
          msg: 'success',
          data: {
            list: [
              { taskId: 'gy-task-1', fileName: '下载中', status: 1, totalSize: 100, progress: 60 },
              { taskId: 'gy-task-2', fileName: '已完成', status: 2, totalSize: 200, progress: 100 },
              { taskId: 'gy-task-3', fileName: '失败', status: 3, totalSize: 300, progress: 0 },
            ],
          },
        });
      }
      throw new Error(`unexpected URL: ${target}`);
    },
  });
  assert.equal(await client.offlineAdd(['magnet:?xt=urn:btih:abc'], 'gyp-folder-1'), true);
  assert.deepEqual(submitted[0], {
    url: 'https://pan.example/offline-task',
    parentId: 'gyp-folder-1',
    newName: '测试合集',
    fileIndexes: [0, 2],
  });
  const list = await client.offlineTaskList(1);
  assert.equal(list.source, 'guangya');
  assert.equal(list.tasks[0].statusKey, 'active');
  assert.equal(list.tasks[0].percent, 60);
  assert.equal(list.tasks[1].statusKey, 'done');
  assert.equal(list.tasks[2].statusKey, 'failed');
});

test('光鸭云盘跨盘上传会走对象存储并返回文件 ID', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-guangya-upload-'));
  const filePath = path.join(root, 'demo.txt');
  await fs.writeFile(filePath, 'hello');
  let put = null;
  let taskCalls = 0;
  const progress = [];
  try {
    const client = new PanGuangyaClient({
      accessToken: 'web-token',
      fetchImpl: async (url, options = {}) => {
        const target = String(url);
        if (target.endsWith('/nd.bizuserres.s/v1/get_res_center_token')) {
          const body = JSON.parse(String(options.body || '{}'));
          assert.equal(body.capacity, 2);
          assert.equal(body.parentId, 'parent-1');
          assert.equal(body.name, 'demo.txt');
          assert.equal(body.res.fileSize, 5);
          assert.match(body.res.md5, /^[a-f0-9]{32}$/);
          return jsonResponse({
            code: 0,
            msg: 'success',
            data: {
              taskId: 'task-1',
              creds: {
                accessKeyID: 'ak-1',
                secretAccessKey: 'sk-1',
                sessionToken: 'sts-1',
              },
              endPoint: 'oss-cn.example.com',
              bucketName: 'gy-bucket',
              objectPath: 'users/1/demo.txt',
            },
          });
        }
        if (target === 'https://gy-bucket.oss-cn.example.com/users/1/demo.txt') {
          put = { url: target, method: options.method, headers: options.headers };
          assert.equal(options.method, 'PUT');
          assert.equal(options.headers.Authorization.startsWith('OSS ak-1:'), true);
          assert.equal(options.headers['x-oss-security-token'], 'sts-1');
          assert.equal(options.headers['Content-MD5'], 'XUFAKrxLKna5cZ2REBfFkg==');
          assert.ok(options.body instanceof ReadableStream);
          const reader = options.body.getReader();
          const chunks = [];
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            chunks.push(Buffer.from(part.value));
          }
          assert.equal(Buffer.concat(chunks).toString(), 'hello');
          return new Response('', { status: 200 });
        }
        if (target.endsWith('/nd.bizuserres.s/v1/file/get_info_by_task_id')) {
          taskCalls += 1;
          assert.equal(JSON.parse(String(options.body || '{}')).taskId, 'task-1');
          return jsonResponse({ code: 0, msg: 'success', data: { fileId: 'gy-file-1' } });
        }
        throw new Error(`unexpected request ${target}`);
      },
    });
    const result = await client.uploadFile(filePath, 'demo.txt', 'parent-1', '', {
      size: 5,
      onProgress: (bytes) => progress.push(bytes),
    });
    assert.deepEqual(result, { fileId: 'gy-file-1', pickCode: 'gy-file-1' });
    assert.ok(put);
    assert.equal(taskCalls, 1);
    assert.equal(progress.at(-1), 5);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

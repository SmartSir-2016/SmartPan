import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  createQrLoginSession,
  decodeWebPickCode,
  login123WithPassword,
  Pan123WebClient,
  pollQrLogin,
} from '../src/pan123web.js';
import { createPanClient, panOptionsForAccount } from '../src/providers.js';
import { normalizeAccount } from '../src/store.js';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('123 扫码登录会生成可扫描的二维码内容', async () => {
  const calls = [];
  const session = await createQrLoginSession({
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return jsonResponse({
        code: 0,
        data: { uniID: 'uni-1', url: 'https://www.123pan.com/qr/login' },
      });
    },
  });
  assert.match(calls[0].url, /login\.123pan\.com\/api\/user\/qr-code\/generate/);
  assert.equal(calls[0].options.headers.platform, 'web');
  assert.equal(calls[0].options.headers['app-version'], '3');
  assert.equal(session.uniID, 'uni-1');
  assert.match(session.qrContent, /env=production/);
  assert.match(session.qrContent, /uniID=uni-1/);
  assert.match(session.qrContent, /source=123pan/);
  assert.match(session.qrContent, /type=login/);
  assert.ok(session.loginUuid);
});

test('123 手机号密码登录会提交账号信息和密码', async () => {
  let request;
  const result = await login123WithPassword({
    account: '13800138000',
    password: 'secret-password',
    fetchImpl: async (url, options) => {
      request = { url: String(url), options, body: JSON.parse(options.body) };
      return jsonResponse({ code: 200, data: { token: 'password-token' } });
    },
  });
  assert.match(request.url, /\/b\/api\/user\/sign_in/);
  assert.equal(request.options.headers.platform, 'android');
  assert.equal(request.body.type, 1);
  assert.equal(request.body.passport, '13800138000');
  assert.equal(request.body.password, 'secret-password');
  assert.equal(result.token, 'password-token');
  assert.ok(result.loginUuid);
});

test('123 扫码轮询会区分等待、已扫码、拒绝和确认', async () => {
  const responses = [
    { code: 0, data: { loginStatus: 0 } },
    { code: 0, data: { loginStatus: 1 } },
    { code: 0, data: { loginStatus: 2 } },
    { code: 200, data: { token: 'web-token', login_type: 7 } },
  ];
  let index = 0;
  const fetchImpl = async (url) => {
    assert.match(String(url), /qr-code\/result/);
    return jsonResponse(responses[index++]);
  };
  assert.equal((await pollQrLogin({ uniID: 'uni-1', fetchImpl })).status, 'waiting');
  assert.equal((await pollQrLogin({ uniID: 'uni-1', fetchImpl })).status, 'scanned');
  assert.equal((await pollQrLogin({ uniID: 'uni-1', fetchImpl })).status, 'rejected');
  const confirmed = await pollQrLogin({ uniID: 'uni-1', fetchImpl });
  assert.equal(confirmed.status, 'confirmed');
  assert.equal(confirmed.token, 'web-token');
  assert.equal(confirmed.scanPlatform, 7);
});

test('123 扫码账号会使用网页端客户端', () => {
  const account = normalizeAccount({
    provider: '123',
    name: '扫码账号',
    loginMode: 'web',
    accessToken: 'web-token',
    loginUuid: 'login-uuid',
    deviceType: 'M2007J3SY',
    osVersion: 'Android_13',
    offlineTasks: [{ id: 'task-1', name: '任务', targetCid: '0' }],
    connected: true,
  });
  assert.equal(account.loginMode, 'web');
  assert.equal(account.loginUuid, 'login-uuid');
  assert.equal(account.clientId, '');
  assert.equal(account.offlineTasks[0].id, 'task-1');
  const pan = createPanClient(panOptionsForAccount(account, {}));
  assert.equal(pan.loginMode, 'web');
  assert.equal(pan.accessToken, 'web-token');
});

test('123 网页端目录会保留下载所需信息', async () => {
  const pan = new Pan123WebClient({
    accessToken: 'web-token',
    loginUuid: 'login-uuid',
    fetchImpl: async (url, options) => {
      assert.match(String(url), /\/api\/file\/list\/new/);
      assert.equal(options.headers.authorization, 'Bearer web-token');
      return jsonResponse({
        code: 0,
        data: {
          Total: 1,
          InfoList: [{
            FileId: 1001,
            FileName: '测试影片.mkv',
            Type: 0,
            Size: 123456,
            Etag: 'abc123',
            S3KeyFlag: 'flag-1',
            ParentFileId: 0,
            UpdateAt: 1700000000,
          }],
        },
      });
    },
  });
  const page = await pan.listPage('0', 0, 100);
  assert.equal(page.total, 1);
  assert.equal(page.items[0].id, '1001');
  assert.equal(page.items[0].name, '测试影片.mkv');
  assert.equal(page.items[0].isDir, false);
  assert.ok(page.items[0].pickCode.startsWith('w'));
  const decoded = decodeWebPickCode(page.items[0].pickCode);
  assert.equal(decoded.id, '1001');
  assert.equal(decoded.etag, 'abc123');
  assert.equal(decoded.s3keyFlag, 'flag-1');
  assert.equal(decoded.name, '测试影片.mkv');
});

test('123 网页端复制会构造文件信息并等待任务完成', async () => {
  const copyBodies = [];
  const pan = new Pan123WebClient({
    accessToken: 'web-token',
    fetchImpl: async (url, options) => {
      const value = String(url);
      if (value.includes('/api/file/list/new')) {
        return jsonResponse({
          code: 0,
          data: {
            Total: 1,
            InfoList: [{
              FileId: 1001,
              FileName: '测试影片.mkv',
              Type: 0,
              Size: 123456,
              ParentFileId: 0,
            }],
          },
        });
      }
      if (value.includes('/copy/async')) {
        copyBodies.push(JSON.parse(options.body));
        return jsonResponse({ code: 0, data: { taskId: 'task-1' } });
      }
      if (value.includes('/copy/task')) {
        return jsonResponse({ code: 0, data: { status: 2 } });
      }
      throw new Error(`unexpected URL: ${value}`);
    },
  });
  await pan.listPage('0', 0, 100);
  assert.equal(await pan.copy(['1001'], '200'), true);
  assert.deepEqual(copyBodies[0].fileList, [{
    FileId: 1001,
    FileName: '测试影片.mkv',
    Type: 0,
    Size: 123456,
    DriveId: 0,
  }]);
  assert.equal(copyBodies[0].targetFileId, 200);
});

test('123 网页端账号信息会映射容量和用户信息', async () => {
  const pan = new Pan123WebClient({
    accessToken: 'web-token',
    fetchImpl: async () => jsonResponse({
      code: 0,
      data: {
        UID: 7788,
        Nickname: '扫码用户',
        SpaceUsed: 1024,
        SpacePermanent: 2048,
        SpaceTemp: 512,
        Vip: true,
        VipLevel: 2,
      },
    }),
  });
  const detail = await pan.getAccountDetail();
  assert.equal(detail.userId, '7788');
  assert.equal(detail.userName, '扫码用户');
  assert.equal(detail.spaceTotal, 2560);
  assert.equal(detail.spaceUsed, 1024);
  assert.equal(detail.vip, true);
  assert.equal(detail.loginMode, 'web');
});

test('123 网页端上传会走 S3 分片流程', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-123web-upload-'));
  const filePath = path.join(dir, 'upload.mkv');
  await fs.writeFile(filePath, Buffer.alloc(1024, 7));
  let putCount = 0;
  const progress = [];
  try {
    const pan = new Pan123WebClient({
      accessToken: 'web-token',
      fetchImpl: async (url, options) => {
        const value = String(url);
        if (value.includes('/b/api/file/upload_request')) {
          const body = JSON.parse(options.body);
          assert.equal(body.fileName, 'upload.mkv');
          assert.equal(body.size, 1024);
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
        if (value.includes('/s3_repare_upload_parts_batch')) {
          return jsonResponse({
            code: 0,
            data: { presignedUrls: { '1': 'https://s3.example/part-1' } },
          });
        }
        if (value.startsWith('https://s3.example/')) {
          putCount += 1;
          assert.equal(options.method, 'PUT');
          return new Response('', { status: 200 });
        }
        if (value.includes('/s3_list_upload_parts')) {
          return jsonResponse({ code: 0, data: { Parts: [{ PartNumber: 1 }] } });
        }
        if (value.includes('/s3_complete_multipart_upload')) {
          return jsonResponse({ code: 0, data: {} });
        }
        if (value.includes('/upload_complete/v2')) {
          const body = JSON.parse(options.body);
          assert.equal(body.isMultipart, true);
          return jsonResponse({
            code: 0,
            data: {
              file_info: {
                fileId: 'file-final',
                Etag: 'abc',
                S3KeyFlag: 'flag-final',
                FileName: 'upload.mkv',
                Size: 1024,
              },
            },
          });
        }
        throw new Error(`unexpected URL: ${value}`);
      },
    });
    const result = await pan.uploadFile(filePath, 'upload.mkv', '0', '', {
      size: 1024,
      onProgress: (value) => progress.push(value),
    });
    assert.equal(putCount, 1);
    assert.equal(result.fileId, 'file-final');
    assert.equal(decodeWebPickCode(result.pickCode).id, 'file-final');
    assert.equal(decodeWebPickCode(result.pickCode).s3keyFlag, 'flag-final');
    assert.equal(progress.at(-1), 1024);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('123 网页端登录被其他设备挤下线时会标记为失效', async () => {
  let unauthorized = 0;
  const pan = new Pan123WebClient({
    accessToken: 'web-token',
    onUnauthorized: () => {
      unauthorized += 1;
    },
    fetchImpl: async () => jsonResponse({ code: 20101, message: '未登录' }),
  });
  await assert.rejects(
    pan.listPage('0', 0, 100),
    (error) => error.code === 'pan123_web_unauthorized' && /挤下线/.test(error.message),
  );
  assert.equal(unauthorized, 1);
});

test('123 网页端离线下载会解析、提交并读取任务列表', async () => {
  const calls = [];
  const pan = new Pan123WebClient({
    accessToken: 'web-token',
    fetchImpl: async (url, options) => {
      const value = String(url);
      calls.push({ url: value, options });
      if (value.includes('/v2/offline_download/task/resolve')) {
        assert.match(value, /api\.123278\.com/);
        assert.equal(JSON.parse(options.body).urls, 'https://example.com/a.mp4\nmagnet:?xt=urn:btih:abc');
        return jsonResponse({
          code: 0,
          data: {
            list: [
              {
                result: 0,
                id: 10,
                files: [{ id: 101 }, { id: 102 }],
              },
              {
                result: 0,
                id: 11,
                files: [],
              },
            ],
          },
        });
      }
      if (value.includes('/v2/offline_download/task/submit')) {
        const body = JSON.parse(options.body);
        assert.deepEqual(body.resource_list, [
          { resource_id: 10, select_file_id: [101, 102] },
          { resource_id: 11, select_file_id: [] },
        ]);
        assert.equal(body.upload_dir, 200);
        return jsonResponse({ code: 0, data: { task_list: [{ task_id: 1, result: 0 }] } });
      }
      if (value.includes('/b/api/offline_download/task/list')) {
        return jsonResponse({
          code: 0,
          data: {
            list: [
              { task_id: 1, name: '下载中任务', status: 0, size: 100, progress: 40, speed: 12 },
              { task_id: 2, name: '完成任务', status: 2, size: 200, progress: 100 },
              { task_id: 3, name: '失败任务', status: 1, size: 300, progress: 0 },
            ],
          },
        });
      }
      throw new Error(`unexpected URL: ${value}`);
    },
  });
  assert.equal(await pan.offlineAdd(
    ['https://example.com/a.mp4', 'magnet:?xt=urn:btih:abc'],
    '200',
  ), true);
  const result = await pan.offlineTaskList(1);
  assert.equal(result.source, '123');
  assert.equal(result.tasks[0].statusKey, 'active');
  assert.equal(result.tasks[0].percent, 40);
  assert.equal(result.tasks[1].statusKey, 'done');
  assert.equal(result.tasks[1].percent, 100);
  assert.equal(result.tasks[2].statusKey, 'failed');
  assert.equal(calls.length, 3);
});

test('123 网页端下载地址解析会使用文件元数据', async () => {
  const pan = new Pan123WebClient({
    accessToken: 'web-token',
    fetchImpl: async (url, options) => {
      assert.match(String(url), /\/a\/api\/file\/download_info/);
      const body = JSON.parse(options.body);
      assert.equal(body.fileId, 1001);
      assert.equal(body.etag, 'abc123');
      assert.equal(body.s3keyFlag, 'flag-1');
      assert.equal(body.fileName, '测试影片.mkv');
      return jsonResponse({ code: 0, data: { RedirectUrl: 'https://cdn.example/video.mkv' } });
    },
  });
  const pickCode = 'w' + Buffer.from(JSON.stringify({
    i: '1001',
    e: 'abc123',
    k: 'flag-1',
    t: 0,
    n: '测试影片.mkv',
    s: 123456,
  })).toString('base64url');
  const download = await pan.resolveDownload(pickCode);
  assert.equal(download.url, 'https://cdn.example/video.mkv');
});

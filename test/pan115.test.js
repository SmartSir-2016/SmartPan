import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Pan115Client, normalizeCookie, normalizeOfflineTask, sortFileEntries } from '../src/pan115.js';

const UA = 'Mozilla/5.0 115Browser/36.0.1';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify(body),
  };
}

test('normalizeCookie 校验必要字段并规范化', () => {
  const cookie = normalizeCookie('uid=1; CID=2; seid=3; KID=4');
  assert.equal(cookie, 'UID=1; CID=2; SEID=3; KID=4');
  assert.throws(() => normalizeCookie('UID=1; CID=2'), /SEID/);
  assert.throws(() => normalizeCookie(''), /请填写/);
});

test('listPage 把 115 的目录和文件转换为统一结构', async () => {
  let requested = '';
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    fetchImpl: async (url) => {
      requested = String(url);
      return jsonResponse({
        state: true,
        count: 2,
        data: [
          { fid: '100', cid: '0', n: 'Movie.mkv', s: '1024', pc: 'pick1', t: '2024-01-01 12:00' },
          { cid: '200', pid: '0', n: 'TV Shows', t: '1700000000' },
        ],
      });
    },
  });

  const page = await client.listPage('0', 0, 100);
  assert.match(requested, /cid=0/);
  assert.match(requested, /show_dir=1/);
  assert.equal(page.items.length, 2);
  assert.equal(page.items[0].isDir, false);
  assert.equal(page.items[0].pickCode, 'pick1');
  assert.equal(page.items[1].isDir, true);
  assert.equal(page.items[1].id, '200');
});

test('normalizeOfflineTask 识别状态文字和完成进度', () => {
  const task = normalizeOfflineTask({
    info_hash: 'abc',
    name: 'Ramayana',
    status: 1,
    statusText: '下载成功',
    percentDone: 0,
    size: 1024,
    save_path: '/云下载',
  }, 'clouddownload');
  assert.equal(task.statusKey, 'done');
  assert.equal(task.percent, 100);
  assert.equal(task.name, 'Ramayana');
  assert.equal(task.savePath, '/云下载');
});

test('offlineTaskList 优先读取新版云下载任务并在空列表时回退旧接口', async () => {
  let cloudMode = 'tasks';
  const urls = [];
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    requestIntervalMs: 0,
    fetchImpl: async (url) => {
      const target = String(url);
      urls.push(target);
      if (target.includes('clouddownload.115.com')) {
        return jsonResponse({
          state: true,
          tasks: cloudMode === 'tasks'
            ? [{
              info_hash: 'new-hash',
              name: '新版任务',
              status: 12,
              status_text: '下载中',
              percentDone: 42,
              size: 1024,
              rateDownload: 10,
            }]
            : [],
        });
      }
      return jsonResponse({
        state: true,
        tasks: [{
          info_hash: 'old-hash',
          name: '旧版任务',
          status: 2,
          percentDone: 100,
          size: 2048,
        }],
      });
    },
  });

  const fresh = await client.offlineTaskList(1);
  assert.match(urls[0], /clouddownload\.115\.com\/web\//);
  assert.match(urls[0], /ac=task_lists/);
  assert.equal(fresh.source, 'clouddownload');
  assert.equal(fresh.tasks[0].statusKey, 'active');
  assert.equal(fresh.tasks[0].percent, 42);

  urls.length = 0;
  cloudMode = 'empty';
  const legacy = await client.offlineTaskList(1);
  assert.ok(urls.some((url) => url.includes('clouddownload.115.com')));
  assert.ok(urls.some((url) => url.includes('115.com/web/lixian/')));
  assert.equal(legacy.source, 'lixian');
  assert.equal(legacy.tasks[0].statusKey, 'done');
  assert.equal(legacy.tasks[0].name, '旧版任务');
});

test('getUser 解析账号信息', async () => {
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    fetchImpl: async () => jsonResponse({
      state: true,
      data: { user_id: 42, user_name: 'tester', vip: 1 },
    }),
  });
  const account = await client.getUser();
  assert.equal(account.connected, true);
  assert.equal(account.userName, 'tester');
  assert.equal(account.vip, true);
});

test('115 返回 state=false 时抛出可读错误', async () => {
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    fetchImpl: async () => jsonResponse({ state: false, error: '登录已失效' }),
  });
  await assert.rejects(() => client.listPage('0'), /登录状态已失效/);
});

test('listPage 识别已删除目录但 115 返回根目录的情况', async () => {
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    fetchImpl: async () => jsonResponse({
      state: true,
      count: 1,
      data: [{ cid: '200', pid: '0', n: '其他目录', t: '1700000000' }],
    }),
  });
  await assert.rejects(() => client.listPage('123'), /目录不存在或已被删除/);
});

test('115 返回 HTML 风控页时给出明确提示', async () => {
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/html' }),
      text: async () => '<!DOCTYPE html><html><body>访问过于频繁，请稍后再试</body></html>',
    }),
  });
  await assert.rejects(() => client.listPage('0'), /风控验证页面/);
});

test('listPage 支持按名称、大小和修改时间排序', async () => {
  const urls = [];
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    fetchImpl: async (url) => {
      urls.push(String(url));
      return jsonResponse({ state: true, count: 0, data: [] });
    },
  });
  await client.listPage('0', 0, 50, { order: 'file_name', asc: true });
  await client.listPage('0', 0, 50, { order: 'file_size', asc: false });
  await client.listPage('0', 0, 50, { order: 'user_utime', asc: false });
  assert.match(urls[0], /o=file_name/);
  assert.match(urls[0], /asc=1/);
  assert.match(urls[0], /custom_order=1/);
  assert.match(urls[1], /o=file_size/);
  assert.match(urls[1], /asc=0/);
  assert.match(urls[2], /o=user_utime/);
});

test('sortFileEntries 在目录置顶的前提下按名称、大小和时间排序', () => {
  const items = [
    { id: '1', name: 'b.mkv', isDir: false, size: 20, updatedAt: '2024-01-02T00:00:00.000Z' },
    { id: '2', name: 'a.mkv', isDir: false, size: 30, updatedAt: '2024-01-01T00:00:00.000Z' },
    { id: '3', name: 'z-dir', isDir: true, size: 0, updatedAt: '2023-01-01T00:00:00.000Z' },
    { id: '4', name: 'a-dir', isDir: true, size: 0, updatedAt: '2025-01-01T00:00:00.000Z' },
  ];
  assert.deepEqual(sortFileEntries(items, 'name', 'asc').map((item) => item.name), ['a-dir', 'z-dir', 'a.mkv', 'b.mkv']);
  assert.deepEqual(sortFileEntries(items, 'size', 'desc').map((item) => item.name), ['a-dir', 'z-dir', 'a.mkv', 'b.mkv']);
  assert.deepEqual(sortFileEntries(items, 'updatedAt', 'desc').map((item) => item.name), ['a-dir', 'z-dir', 'b.mkv', 'a.mkv']);
});

test('目录请求间隔对连续分页生效', async () => {
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    requestIntervalMs: 60,
    fetchImpl: async () => jsonResponse({ state: true, count: 0, data: [] }),
  });
  const started = Date.now();
  await client.listPage('0');
  await client.listPage('0', 10);
  assert.ok(Date.now() - started >= 45, '两次目录请求之间应该等待 requestIntervalMs');
});

test('115 写操作使用正确的表单字段', async () => {
  const calls = [];
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    writeIntervalMs: 0,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), body: String(options.body || '') });
      return jsonResponse({ state: true, cid: '123' });
    },
  });
  assert.equal(await client.mkdir('0', '乐高大电影 (2014) {tmdb-137106}'), '123');
  await client.rename('123', 'New Name');
  await client.move('456', '123');
  assert.match(calls[0].body, /pid=0/);
  assert.match(calls[0].body, /cname=/);
  assert.match(decodeURIComponent(calls[1].body), /files_new_name\[123\]=New\+Name/);
  assert.match(calls[2].body, /fid=456/);
  assert.match(calls[2].body, /pid=123/);
});

test('115 复制和批量移动使用正确的表单字段', async () => {
  const calls = [];
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    writeIntervalMs: 0,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), body: String(options.body || '') });
      return jsonResponse({ state: true });
    },
  });
  await client.copy(['123', '456'], '789');
  await client.move(['123', '456'], '789');
  assert.match(calls[0].url, /\/files\/copy$/);
  assert.match(calls[0].body, /fid%5B0%5D=123/);
  assert.match(calls[0].body, /fid%5B1%5D=456/);
  assert.match(calls[0].body, /pid=789/);
  assert.match(calls[1].url, /\/files\/move$/);
  assert.match(calls[1].body, /fid%5B0%5D=123/);
  assert.match(calls[1].body, /pid=789/);
});

test('115 离线下载提交链接和保存目录', async () => {
  const calls = [];
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    writeIntervalMs: 0,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), body: String(options.body || '') });
      return jsonResponse({ state: true });
    },
  });
  await client.offlineAdd(['magnet:?xt=urn:btih:abc', 'https://example.com/a.mp4'], '123');
  assert.match(calls[0].url, /115\.com\/web\/lixian\//);
  assert.match(calls[0].url, /ac=add_task_urls/);
  assert.match(decodeURIComponent(calls[0].body), /url\[0\]=magnet:\?xt=urn:btih:abc/);
  assert.match(decodeURIComponent(calls[0].body), /url\[1\]=https:\/\/example\.com\/a\.mp4/);
  assert.match(calls[0].body, /wp_path_id=123/);
});

test('115 上传先初始化再上传到 OSS', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-upload-test-'));
  const filePath = path.join(root, 'hello.txt');
  await fs.writeFile(filePath, 'hello');
  const calls = [];
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    writeIntervalMs: 0,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      if (String(url).includes('sampleinitupload.php')) {
        return jsonResponse({
          state: true,
          host: 'https://oss.example.com',
          object: 'obj-key',
          accessid: 'access-id',
          policy: 'policy-data',
          signature: 'signature-data',
          callback: 'callback-data',
        });
      }
      return jsonResponse({ state: true, data: { file_id: '123', pick_code: 'pc' } });
    },
  });
  try {
    const result = await client.uploadFile(filePath, 'hello.txt', '789', '10001', { size: 5 });
    assert.deepEqual(result, { fileId: '123', pickCode: 'pc' });
    assert.match(calls[0].url, /uplb\.115\.com\/3\.0\/sampleinitupload\.php/);
    assert.match(calls[0].options.body, /userid=10001/);
    assert.match(calls[0].options.body, /target=U_1_789/);
    assert.equal(calls[1].url, 'https://oss.example.com');
    assert.equal(calls[1].options.body.get('key'), 'obj-key');
    assert.equal(calls[1].options.body.get('OSSAccessKeyId'), 'access-id');
    assert.ok(calls[1].options.body.get('file'));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('115 上传进度模式会流式发送 multipart 并报告进度', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-upload-stream-test-'));
  const filePath = path.join(root, 'hello.txt');
  await fs.writeFile(filePath, 'hello');
  const calls = [];
  const progress = [];
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    writeIntervalMs: 0,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      if (String(url).includes('sampleinitupload.php')) {
        return jsonResponse({
          state: true,
          host: 'https://oss.example.com',
          object: 'obj-key',
          accessid: 'access-id',
          policy: 'policy-data',
          signature: 'signature-data',
          callback: 'callback-data',
        });
      }
      const reader = options.body.getReader();
      const chunks = [];
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        chunks.push(Buffer.from(part.value));
      }
      calls[calls.length - 1].sent = Buffer.concat(chunks);
      return jsonResponse({ state: true, data: { file_id: '123', pick_code: 'pc' } });
    },
  });
  try {
    const result = await client.uploadFile(filePath, 'hello.txt', '789', '10001', {
      size: 5,
      onProgress: (bytes) => progress.push(bytes),
    });
    assert.deepEqual(result, { fileId: '123', pickCode: 'pc' });
    const upload = calls[1];
    assert.equal(upload.url, 'https://oss.example.com');
    assert.match(upload.options.headers['Content-Type'], /^multipart\/form-data; boundary=----SmartPan/);
    assert.equal(Number(upload.options.headers['Content-Length']), upload.sent.length);
    assert.match(upload.sent.toString(), /name="key"\r\n\r\nobj-key\r\n/);
    assert.match(upload.sent.toString(), /name="callback"\r\n\r\ncallback-data\r\n/);
    assert.match(upload.sent.toString(), /hello\r\n--/);
    assert.equal(progress.at(-1), 5);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('115 删除使用 rb/delete 和 fid 表单', async () => {
  const calls = [];
  const client = new Pan115Client({
    cookie: 'UID=1; CID=2; SEID=3',
    userAgent: UA,
    writeIntervalMs: 0,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), body: String(options.body || '') });
      return jsonResponse({ state: true });
    },
  });
  await client.delete(['123']);
  await client.delete(['456', '789']);
  assert.match(calls[0].url, /\/rb\/delete$/);
  assert.match(calls[0].body, /fid=123/);
  assert.match(calls[1].body, /fid%5B0%5D=456/);
  assert.match(calls[1].body, /fid%5B1%5D=789/);
});

test('未指定 UA 时从 115 版本接口动态获取', async () => {
  const client = new Pan115Client({
    fetchImpl: async (url) => {
      assert.match(String(url), /appversion\.115\.com/);
      return {
        ok: true,
        json: async () => ({
          state: true,
          data: { win: { version_code: '36.0.1' }, android: { version_code: '39.1.1' } },
        }),
      };
    },
  });
  await client.ensureUserAgent();
  assert.equal(client.userAgent, 'Mozilla/5.0 115Browser/36.0.1');
  assert.equal(client.androidUA, 'Mozilla/5.0; Darwin/10.0; UDown/39.1.1');
});

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { TransferManager } from '../src/transfer.js';

const realFetch = globalThis.fetch;

function waitForJob(manager, id) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      const job = manager.get(id);
      if (['done', 'failed'].includes(job.status)) {
        resolve(job);
        return;
      }
      if (Date.now() - started > 5000) {
        reject(new Error(`transfer job timeout: ${id}`));
        return;
      }
      setTimeout(check, 10);
    };
    check();
  });
}

function createHarness(root, { targetUploadFile = null } = {}) {
  const sourceCalls = { deleted: [], resolved: [] };
  const targetCalls = { mkdir: [], uploads: [] };
  const sourcePan = {
    provider: 'guangya',
    userAgent: 'SourceUA/1.0',
    async listAll(cid) {
      if (String(cid) === 'src-root') {
        return [
          {
            id: 'folder-1',
            name: 'Movies',
            isDir: true,
            size: 0,
            pickCode: 'folder-1',
          },
          {
            id: 'file-1',
            name: 'single.txt',
            isDir: false,
            size: 5,
            pickCode: 'file-1',
          },
        ];
      }
      if (String(cid) === 'folder-1') {
        return [{
          id: 'file-2',
          name: 'inside.txt',
          isDir: false,
          size: 10,
          pickCode: 'file-2',
        }];
      }
      return [];
    },
    async resolveDownload(id, options = {}) {
      sourceCalls.resolved.push({ id, force: options.force === true });
      return { url: `https://source.example/${id}`, userAgent: 'SourceUA/1.0' };
    },
    streamHeaders({ userAgent = '' } = {}) {
      return { 'User-Agent': userAgent || this.userAgent, Referer: 'https://source.example/' };
    },
    invalidateDownload() {},
    async delete(ids) {
      sourceCalls.deleted.push(...ids);
    },
  };
  const targetPan = {
    provider: '115',
    async mkdir(parentCid, name) {
      targetCalls.mkdir.push({ parentCid, name });
      return 'target-folder-1';
    },
    async listAll() {
      return [];
    },
    async uploadFile(tempPath, name, parentCid, userId, options = {}) {
      if (typeof targetUploadFile === 'function') {
        return targetUploadFile(tempPath, name, parentCid, userId, options);
      }
      const content = await fs.readFile(tempPath, 'utf8');
      targetCalls.uploads.push({ name, parentCid, userId, size: options.size, content });
      return { fileId: `target-${name}`, pickCode: `pc-${name}` };
    },
  };
  const accounts = new Map([
    ['src', { id: 'src', provider: 'guangya', name: '光鸭', accessToken: 'web-token', connected: true }],
    ['dst', { id: 'dst', provider: '115', name: '115 主盘', cookie: 'UID=1', userId: '115-user', connected: true }],
    ['other', { id: 'other', provider: 'guangya', name: '另一个光鸭', accessToken: 'token', connected: true }],
    ['target123', { id: 'target123', provider: '123', name: '123 目标盘', clientId: 'id', clientSecret: 'secret', connected: true }],
  ]);
  const store = {
    accounts: [...accounts.values()],
    settings: { downloadUserAgent: '' },
    getAccount(id) {
      return accounts.get(id) || null;
    },
    upsertAccount(value) {
      accounts.set(value.id, value);
      return value;
    },
  };
  const manager = new TransferManager({
    store,
    config: { dataDir: root },
    logger: { info() {}, warn() {} },
    panForAccount: (id) => (id === 'src' ? sourcePan : targetPan),
  });
  return { manager, sourceCalls, targetCalls };
}

test('跨盘移动会递归复制文件夹、上传目标并删除源文件', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-transfer-'));
  globalThis.fetch = async (url) => {
    const id = String(url).split('/').pop();
    const body = id === 'file-1' ? 'hello' : '0123456789';
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain',
        'Content-Length': String(body.length),
      },
    });
  };
  try {
    const { manager, sourceCalls, targetCalls } = createHarness(root);
    const job = await waitForJob(manager, manager.create({
      sourceAccountId: 'src',
      targetAccountId: 'dst',
      sourceCid: 'src-root',
      targetCid: '0',
      ids: ['folder-1', 'file-1'],
      mode: 'move',
      sourcePath: '电影',
      targetPath: '电影归档',
    }).id);

    assert.equal(job.status, 'done');
    assert.equal(job.mode, 'move');
    assert.equal(job.totalFiles, 2);
    assert.equal(job.processedFiles, 2);
    assert.equal(job.totalBytes, 15);
    assert.equal(job.processedBytes, 15);
    assert.equal(job.progress, 100);
    assert.deepEqual(targetCalls.mkdir, [{ parentCid: '0', name: 'Movies' }]);
    assert.deepEqual(
      targetCalls.uploads.map((item) => ({ name: item.name, parentCid: item.parentCid, userId: item.userId, content: item.content })),
      [
        { name: 'inside.txt', parentCid: 'target-folder-1', userId: '115-user', content: '0123456789' },
        { name: 'single.txt', parentCid: '0', userId: '115-user', content: 'hello' },
      ],
    );
    assert.deepEqual(new Set(sourceCalls.deleted), new Set(['file-2', 'folder-1', 'file-1']));
    await assert.rejects(() => fs.access(path.join(root, 'transfer-tmp', job.id)));
    assert.ok(manager.list().jobs.some((item) => item.id === job.id));
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('跨盘复制不会删除源文件', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-transfer-copy-'));
  globalThis.fetch = async () => new Response('hello', {
    status: 200,
    headers: { 'Content-Length': '5' },
  });
  try {
    const { manager, sourceCalls, targetCalls } = createHarness(root);
    const job = await waitForJob(manager, manager.create({
      sourceAccountId: 'src',
      targetAccountId: 'dst',
      sourceCid: 'src-root',
      targetCid: 'target-root',
      ids: ['file-1'],
      mode: 'copy',
    }).id);
    assert.equal(job.status, 'done');
    assert.equal(job.processedFiles, 1);
    assert.equal(sourceCalls.deleted.length, 0);
    assert.equal(targetCalls.uploads.length, 1);
    assert.equal(targetCalls.uploads[0].parentCid, 'target-root');
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('跨盘任务会实时更新下载进度和下载速度', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-transfer-download-progress-'));
  const encoder = new TextEncoder();
  globalThis.fetch = async () => new Response(new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode('he'));
      await new Promise((resolve) => setTimeout(resolve, 250));
      controller.enqueue(encoder.encode('llo'));
      await new Promise((resolve) => setTimeout(resolve, 300));
      controller.close();
    },
  }), {
    status: 200,
    headers: { 'Content-Length': '5' },
  });
  try {
    const { manager } = createHarness(root);
    const created = manager.create({
      sourceAccountId: 'src',
      targetAccountId: 'dst',
      sourceCid: 'src-root',
      targetCid: '0',
      ids: ['file-1'],
      mode: 'copy',
    });
    const seen = [];
    for (let attempt = 0; attempt < 40; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      const job = manager.get(created.id);
      seen.push(job);
      if (['done', 'failed'].includes(job.status)) break;
    }
    assert.equal(seen[seen.length - 1].status, 'done');
    assert.ok(seen.some((job) => (
      job.status === 'running'
      && job.currentPhase === 'download'
      && job.progress > 0
      && job.progress < 50
    )));
    assert.ok(seen.some((job) => job.status === 'running' && job.downloadSpeed > 0));
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('跨盘任务会实时更新大文件进度和上传速度', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-transfer-progress-'));
  globalThis.fetch = async () => new Response('hello', {
    status: 200,
    headers: { 'Content-Length': '5' },
  });
  try {
    const { manager } = createHarness(root, {
      targetUploadFile: async (tempPath, name, parentCid, userId, options = {}) => {
        options.onProgress?.(2);
        await new Promise((resolve) => setTimeout(resolve, 250));
        options.onProgress?.(4);
        await new Promise((resolve) => setTimeout(resolve, 250));
        options.onProgress?.(5);
        await new Promise((resolve) => setTimeout(resolve, 250));
        return { fileId: 'slow-file', pickCode: 'slow-file' };
      },
    });
    const created = manager.create({
      sourceAccountId: 'src',
      targetAccountId: 'dst',
      sourceCid: 'src-root',
      targetCid: '0',
      ids: ['file-1'],
      mode: 'copy',
    });
    const seen = [];
    for (let attempt = 0; attempt < 40; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      const job = manager.get(created.id);
      seen.push(job);
      if (['done', 'failed'].includes(job.status)) break;
    }
    const finalJob = seen[seen.length - 1];
    assert.equal(finalJob.status, 'done');
    assert.ok(seen.some((job) => (
      job.status === 'running'
      && job.currentPhase === 'upload'
      && job.progress > 0
      && job.progress < 100
    )));
    assert.ok(seen.some((job) => job.uploadSpeed > 0));
    assert.equal(finalJob.progress, 100);
    assert.equal(finalJob.transferredBytes, 5);
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('跨盘传输支持 123 目标账号且不要求用户 ID', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-transfer-123-'));
  globalThis.fetch = async () => new Response('hello', {
    status: 200,
    headers: { 'Content-Length': '5' },
  });
  try {
    const { manager, targetCalls } = createHarness(root);
    const created = manager.create({
      sourceAccountId: 'src',
      targetAccountId: 'target123',
      sourceCid: 'src-root',
      targetCid: '0',
      ids: ['file-1'],
      mode: 'copy',
    });
    assert.equal(created.targetProvider, '123');
    const job = await waitForJob(manager, created.id);
    assert.equal(job.status, 'done');
    assert.equal(targetCalls.uploads.length, 1);
    assert.equal(targetCalls.uploads[0].userId, '');
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('跨盘传输支持 123/光鸭目标并拒绝同账号任务', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-transfer-validate-'));
  globalThis.fetch = async () => new Response('hello', {
    status: 200,
    headers: { 'Content-Length': '5' },
  });
  try {
    const { manager, targetCalls } = createHarness(root);
    const created = manager.create({
      sourceAccountId: 'src',
      targetAccountId: 'other',
      sourceCid: 'src-root',
      targetCid: '0',
      ids: ['file-1'],
      mode: 'copy',
    });
    assert.equal(created.targetProvider, 'guangya');
    const job = await waitForJob(manager, created.id);
    assert.equal(job.status, 'done');
    assert.equal(targetCalls.uploads.length, 1);
    assert.equal(targetCalls.uploads[0].userId, '');
    assert.throws(
      () => manager.create({
        sourceAccountId: 'src',
        targetAccountId: 'src',
        sourceCid: 'src-root',
        targetCid: '0',
        ids: ['file-1'],
        mode: 'copy',
      }),
      /同账号/,
    );
  } finally {
    globalThis.fetch = realFetch;
    await fs.rm(root, { recursive: true, force: true });
  }
});

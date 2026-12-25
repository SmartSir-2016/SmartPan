import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { SyncManager, cleanupOrphans, organizerBlockedSourceIds, scanRemoteFiles, writeStrmFiles } from '../src/sync.js';

function fakePan(tree) {
  return {
    async listAll(cid) {
      return tree[cid] || [];
    },
  };
}

const library = {
  id: 'lib1',
  name: 'Movies',
  remoteCid: '0',
  remotePath: 'Movies',
  localDir: 'Movies',
  playMode: 'proxy',
  extensions: ['mkv', 'mp4'],
  includeHidden: false,
};

test('自动联动可以覆盖媒体的扫描方式', () => {
  const manager = new SyncManager({
    store: {},
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
  });
  const base = { id: 'lib1', name: 'Movies', scanMode: 'update' };
  assert.equal(manager.createTask(base, 'automation', '联动', 'rebuild').scanMode, 'rebuild');
  assert.equal(manager.createTask(base, 'automation', '联动', 'update').scanMode, 'update');
  assert.equal(manager.createTask(base, 'manual', '').scanMode, 'update');
  assert.equal(manager.createTask({ ...base, scanMode: 'rebuild' }, 'manual', '').scanMode, 'rebuild');
});

test('scanRemoteFiles 递归扫描并过滤非视频与隐藏目录', async () => {
  const pan = fakePan({
    0: [
      { id: '10', name: '电影', isDir: true },
      { id: '11', name: '.hidden', isDir: true },
      { id: '101', name: 'readme.txt', isDir: false, pickCode: 'x' },
    ],
    10: [
      { id: '102', name: '流浪地球.mkv', isDir: false, pickCode: 'p102', size: 100 },
      { id: '103', name: 'ignore.nfo', isDir: false, pickCode: 'p103', size: 3 },
      { id: '12', name: '合集', isDir: true },
    ],
    12: [{ id: '104', name: '第二部.MP4', isDir: false, pickCode: 'p104', size: 200 }],
  });

  const result = await scanRemoteFiles({ pan, library, maxDepth: 10 });
  assert.equal(result.files.length, 2);
  assert.deepEqual(result.files.map((file) => file.name), ['流浪地球.mkv', '第二部.MP4']);
  assert.equal(result.files[0].relativeDir, '电影');
  assert.equal(result.files[1].relativeDir, '电影/合集');
  assert.equal(result.scannedDirs, 3);
});

test('scanRemoteFiles 会跳过小于容量阈值的视频', async () => {
  const pan = fakePan({
    0: [
      { id: '1', name: 'small.mp4', isDir: false, pickCode: 'p1', size: 100 },
      { id: '2', name: 'exact.mp4', isDir: false, pickCode: 'p2', size: 1024 },
      { id: '3', name: 'big.mp4', isDir: false, pickCode: 'p3', size: 2048 },
      { id: '4', name: 'unknown.mp4', isDir: false, pickCode: 'p4' },
    ],
  });
  const result = await scanRemoteFiles({
    pan,
    library: { ...library, minVideoSize: 1, minVideoSizeUnit: 'KB' },
    maxDepth: 10,
  });
  assert.deepEqual(result.files.map((file) => file.name), ['exact.mp4', 'big.mp4', 'unknown.mp4']);
  assert.equal(result.skippedSmallFiles, 1);
  assert.equal(result.skippedFiles, 1);
});

test('scanRemoteFiles 在超过深度时停止', async () => {
  const pan = fakePan({
    0: [{ id: '1', name: 'deep', isDir: true }],
    1: [{ id: '2', name: 'a.mkv', isDir: false, pickCode: 'p1' }],
  });
  const result = await scanRemoteFiles({ pan, library, maxDepth: 0 });
  assert.equal(result.files.length, 0);
  assert.equal(result.skippedDirs, 1);
});

test('同步会跳过整理目录中的待识别、重复冲突和未整理项目', async () => {
  const store = {
    settings: { activeAccountId: 'acc1' },
    state: {
      organizeTargets: [
        {
          accountId: 'acc1',
          pendingManual: [{ sourceId: '20' }],
          pendingDuplicates: [{ sourceId: '30', sourceVideoId: '31' }],
          pendingUnorganized: [{ sourceId: '40' }],
          pendingOperations: [{ sourceId: '50' }],
        },
        {
          accountId: 'acc2',
          pendingManual: [{ sourceId: '60' }],
        },
      ],
    },
  };
  const blocked = organizerBlockedSourceIds(store, { accountId: 'acc1' });
  assert.deepEqual([...blocked.keys()].sort(), ['20', '30', '31', '40', '50']);
  const pan = fakePan({
    0: [
      { id: '20', name: '未识别目录', isDir: true },
      { id: '30', name: '重复文件.mkv', isDir: false, pickCode: 'p30', size: 100 },
      { id: '31', name: '重复视频.mkv', isDir: false, pickCode: 'p31', size: 100 },
      { id: '40', name: '未整理.mkv', isDir: false, pickCode: 'p40', size: 100 },
      { id: '50', name: '等待整理.mkv', isDir: false, pickCode: 'p50', size: 100 },
      { id: '60', name: '其它账号.mkv', isDir: false, pickCode: 'p60', size: 100 },
      { id: '70', name: '正常.mkv', isDir: false, pickCode: 'p70', size: 100 },
    ],
    20: [{ id: '21', name: 'inside.mkv', isDir: false, pickCode: 'p21', size: 100 }],
  });
  const result = await scanRemoteFiles({
    pan,
    library: { ...library, accountId: 'acc1' },
    blockedIds: blocked,
    maxDepth: 10,
  });
  assert.deepEqual(result.files.map((file) => file.name), ['其它账号.mkv', '正常.mkv']);
  assert.equal(result.blockedDirs, 1);
  assert.equal(result.blockedFiles, 4);
});

test('scanRemoteFiles 按关键词排除目录和文件', async () => {
  const pan = fakePan({
    0: [
      { id: '10', name: 'Sample 花絮', isDir: true },
      { id: '11', name: '电影', isDir: true },
      { id: '100', name: 'Movie.trailer.mkv', isDir: false, pickCode: 'p1' },
      { id: '101', name: '正片.mkv', isDir: false, pickCode: 'p2' },
    ],
    10: [{ id: '102', name: 'inside.mkv', isDir: false, pickCode: 'p3' }],
    11: [{ id: '103', name: '正片2.mkv', isDir: false, pickCode: 'p4' }],
  });
  const logs = [];
  const result = await scanRemoteFiles({
    pan,
    library: {
      ...library,
      excludeDirKeywords: ['sample'],
      excludeFileKeywords: ['TRAILER'],
    },
    maxDepth: 10,
    onLog: (level, message, detail) => logs.push({ level, message, detail }),
  });
  assert.equal(result.files.length, 2);
  assert.equal(result.excludedDirs, 1);
  assert.equal(result.excludedFiles, 1);
  assert.ok(logs.some((entry) => entry.message === '扫描目录：/'));
  assert.ok(logs.some((entry) => entry.message === '扫描目录：电影'));
  assert.ok(logs.some((entry) => entry.message === '发现视频：电影/正片2.mkv'));
  assert.ok(logs.some((entry) => entry.message === '发现视频：正片.mkv'));
  assert.ok(logs.some((entry) => entry.message === '排除目录：Sample 花絮' && entry.detail === '命中关键词：sample'));
  assert.ok(logs.some((entry) => entry.message === '排除文件：Movie.trailer.mkv' && entry.detail === '命中关键词：trailer'));
});

test('writeStrmFiles 生成 STRM、支持增量并防止越界', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-write-'));
  try {
    const files = [
      { relativeDir: '电影', name: '流浪地球.mkv', pickCode: 'p102', size: 100 },
      { relativeDir: '', name: 'root.mp4', pickCode: 'p200', size: 50 },
    ];
    const writeLogs = [];
    const first = await writeStrmFiles({
      library,
      files,
      outputRoot: root,
      baseUrl: 'http://host:8080',
      token: 'token',
      onLog: (level, message, detail) => writeLogs.push({ level, message, detail }),
    });
    assert.equal(first.newCount, 2);
    assert.equal(first.updatedCount, 0);
    assert.equal(first.totalBytes, 150);
    assert.ok(writeLogs.some((entry) => entry.message === '生成 STRM：电影/流浪地球.strm'));
    assert.ok(writeLogs.some((entry) => entry.message === '生成 STRM：root.strm'));
    const content = await fs.readFile(path.join(root, 'Movies', '电影', '流浪地球.strm'), 'utf8');
    assert.match(content, /api\/play\/proxy\/p102\/%E6%B5%81%E6%B5%AA%E5%9C%B0%E7%90%83\.mkv\?token=token/);

    const second = await writeStrmFiles({
      library,
      files,
      outputRoot: root,
      baseUrl: 'http://host:8080',
      token: 'token',
    });
    assert.equal(second.skippedCount, 2);

    const updateLogs = [];
    const third = await writeStrmFiles({
      library,
      files: [files[0]],
      outputRoot: root,
      baseUrl: 'http://new-host:8080',
      token: 'token2',
      onLog: (level, message, detail) => updateLogs.push({ level, message, detail }),
    });
    assert.equal(third.updatedCount, 1);
    assert.ok(updateLogs.some((entry) => entry.message === '生成 STRM：电影/流浪地球.strm'));

    const forced = await writeStrmFiles({
      library: { ...library, scanMode: 'rebuild' },
      files,
      outputRoot: root,
      baseUrl: 'http://new-host:8080',
      token: 'token2',
      force: true,
    });
    assert.equal(forced.updatedCount, 2);
    assert.equal(forced.skippedCount, 0);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('cleanupOrphans 删除失效 STRM、空目录和无 STRM 的孤立目录', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smartpan-clean-'));
  try {
    await fs.mkdir(path.join(root, 'Movies', 'old'), { recursive: true });
    await fs.mkdir(path.join(root, 'Movies', 'orphan'), { recursive: true });
    await fs.writeFile(path.join(root, 'Movies', 'keep.strm'), 'x');
    await fs.writeFile(path.join(root, 'Movies', 'old', 'gone.strm'), 'x');
    await fs.writeFile(path.join(root, 'Movies', 'orphan', 'poster.jpg'), 'x');
    await fs.writeFile(path.join(root, 'Movies', 'orphan', 'movie.nfo'), 'x');
    await fs.writeFile(path.join(root, 'Movies', 'note.txt'), 'keep me');
    const expected = new Set([path.join(root, 'Movies', 'keep.strm')]);
    const cleanupLogs = [];
    const result = await cleanupOrphans({
      libraryRoot: path.join(root, 'Movies'),
      expected,
      onLog: (level, message, detail) => cleanupLogs.push({ level, message, detail }),
    });
    assert.equal(result.removedCount, 1);
    assert.ok(cleanupLogs.some((entry) => entry.message === '删除失效 STRM：old/gone.strm'));
    assert.ok(cleanupLogs.some((entry) => entry.message === '删除空目录：old'));
    assert.ok(cleanupLogs.some((entry) => entry.message === '删除孤立目录：orphan'));
    await assert.rejects(() => fs.stat(path.join(root, 'Movies', 'old')), /ENOENT/);
    await assert.rejects(() => fs.stat(path.join(root, 'Movies', 'orphan')), /ENOENT/);
    const note = await fs.readFile(path.join(root, 'Movies', 'note.txt'), 'utf8');
    assert.equal(note, 'keep me');
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

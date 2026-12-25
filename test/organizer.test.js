import assert from 'node:assert/strict';
import test from 'node:test';
import { Organizer, buildTargetName, parseAvCode, parseEpisodeInfo, parseMediaName, parseSeasonText, seasonFolderName, episodeFileName, planMovieVersionFiles, tmdbRequestJson } from '../src/organizer.js';

function createTreePan(tree) {
  let nextId = 900;
  return {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename(id, name) {
      for (const items of Object.values(tree)) {
        const item = items.find((entry) => entry.id === String(id));
        if (item) {
          item.name = name;
          return;
        }
      }
    },
    async mkdir(pid, name) {
      const id = String(nextId);
      nextId += 1;
      tree[String(pid)].push({ id, name, isDir: true });
      tree[id] = [];
      return id;
    },
    async move(id, pid) {
      for (const items of Object.values(tree)) {
        const index = items.findIndex((entry) => entry.id === String(id));
        if (index >= 0) {
          const [item] = items.splice(index, 1);
          tree[String(pid)].push(item);
          return;
        }
      }
    },
  };
}

test('下载站前缀不会覆盖内置番号前缀，并支持自定义前缀', () => {
  assert.equal(parseAvCode('avfan09.com@1JUR-858_restored.mp4').code, 'JUR-858');
  assert.equal(parseAvCode('avfan08.com@STARS-927_restored.mp4').code, 'STARS-927');
  assert.equal(parseAvCode('AVGP09@1STARS-927.mp4').code, 'STARS-927');
  assert.equal(
    parseAvCode('AVGP09@1MYLABEL-123.mp4', { prefixes: ['mylabel'] }).code,
    'MYLABEL-123',
  );
  assert.equal(
    parseAvCode('AVFAN09MYLABEL-123.mp4', { prefixes: ['mylabel'] }).code,
    'MYLABEL-123',
  );
});

test('日本番号模式提取并保留版本后缀', () => {
  assert.equal(parseAvCode('[22sht.me]DASD-504-C-------DASD-504-C------DASD-504.mp4').code, 'DASD-504-C');
  assert.equal(parseAvCode('SSIS-461-UC-------SSIS-461-UC-------SSIS-461-UC.mp4').code, 'SSIS-461-UC');
  assert.equal(parseAvCode('SSIS-538-C_X1080X-----SSIS-538-C-----SSIS-538-C.mp4').code, 'SSIS-538-C');
  assert.equal(parseAvCode('HND914C-------HND-914-C--------HND-914-C.mp4').code, 'HND-914-C');
  assert.equal(parseAvCode('326FCT-146').code, 'FCT-146');
  assert.equal(parseAvCode('050726_100-PACO').code, '050726_100-PACO');
  assert.equal(parseAvCode('040420-001-carib').code, '040420-001-CARIB');
  assert.equal(parseAvCode('081025_001-1pon').code, '081025_001-1PON');
  assert.equal(parseAvCode('010325_01-10MU').code, '010325_01-10MU');
  assert.equal(parseAvCode('dxxdom.com@092725-001-carib-1080p').code, '092725-001-CARIB');
  assert.equal(parseAvCode('1pon-113024_001-FHD').code, '113024_001-1PON');
  assert.equal(parseAvCode('SSIS-181-LTX-----SSIS-181-LTX-----SSIS-181-LTX.mp4').code, 'SSIS-181-LTX');
  assert.equal(parseAvCode('FSDSS-274-U-----FSDSS-274-U-----FSDSS-274-U.mp4').code, 'FSDSS-274-U');
});

test('番号整理会读取整理设置的自定义前缀', async () => {
  const tree = {
    7: [{ id: '10', name: 'AVFAN09MYLABEL-123', isDir: true }],
    10: [{ id: '100', name: 'AVFAN09MYLABEL-123.mp4', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      avPrefixes: ['MYLABEL'],
    },
    state: {
      organizeTargets: [],
      posterWall: { jav: { prefixes: [] } },
    },
    mutate(fn) {
      fn(this.state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false, namingMode: 'av' });
  assert.equal(plan.operations[0].targetFolder, 'MYLABEL-123');
});

test('番号模式可以预览根目录视频', async () => {
  const calls = [];
  const tree = {
    7: [{ id: '70', name: '[22sht.me]DASD-504-C-------DASD-504-C------DASD-504.mp4', isDir: false }],
    999: [],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async mkdir(pid, name) {
      calls.push(['mkdir', String(pid), name]);
      return '999';
    },
    async move(fid, pid) {
      calls.push(['move', String(fid), String(pid)]);
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const state = { organizeTargets: [] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false, namingMode: 'av' });
  assert.equal(plan.namingMode, 'av');
  assert.equal(plan.operations.length, 1);
  assert.equal(plan.operations[0].targetFolder, 'DASD-504-C');
  assert.equal(plan.operations[0].targetFile, 'DASD-504-C.mp4');
  assert.equal(plan.operations[0].source, 'av');
  assert.equal(plan.stats.pending, 1);
  assert.equal(plan.stats.unorganized, 1);
  assert.equal(plan.stats.organized, 0);
  const result = await organizer.apply({ planId: plan.id, ids: [plan.operations[0].id] });
  assert.equal(result.success, 1);
  assert.deepEqual(calls, [
    ['mkdir', '7', 'DASD-504-C'],
    ['move', '70', '999'],
    ['rename', '70', 'DASD-504-C.mp4'],
  ]);
  assert.equal(result.results[0].message, '已新建文件夹 DASD-504-C，已移动到 DASD-504-C/DASD-504-C.mp4');
});

test('番号模式超过单次上限时按批次执行', async () => {
  const tree = {
    7: [
      { id: '70', name: 'siss-001.mp4', isDir: false },
      { id: '71', name: 'siss-002.mp4', isDir: false },
    ],
  };
  let nextFolder = 900;
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async mkdir(pid, name) {
      const id = String(nextFolder++);
      tree[id] = [];
      tree[String(pid)] = tree[String(pid)] || [];
      tree[String(pid)].push({ id, name, isDir: true });
      return id;
    },
    async move(fid, pid) {
      const source = tree['7'];
      const index = source.findIndex((item) => item.id === String(fid));
      const item = index >= 0 ? source.splice(index, 1)[0] : { id: String(fid), name: '' };
      tree[String(pid)] = tree[String(pid)] || [];
      tree[String(pid)].push({ ...item, isDir: false });
    },
    async rename(id, name) {
      for (const items of Object.values(tree)) {
        const item = items.find((entry) => entry.id === String(id));
        if (item) item.name = name;
      }
    },
  };
  const state = {
    organizeTargets: [{
      id: 't1',
      name: 'pron',
      cid: '7',
      accountId: '',
      path: 'pron',
      enabled: true,
      allowAI: false,
      autoApply: true,
      namingMode: 'av',
      batchSize: 1,
      schedule: { mode: 'interval', time: '03:00', weekdays: [1], intervalMinutes: 1440 },
    }],
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    get organizeTargets() {
      return state.organizeTargets;
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const first = await organizer.runTarget(state.organizeTargets[0]);
  assert.equal(first.success, 1);
  assert.equal(first.remaining, 1);
  assert.match(state.organizeTargets[0].lastSummary, /本轮计划还有 1 项/);
  assert.equal(state.organizeTargets[0].pendingOperations.length, 1);
  const second = await organizer.runTarget(state.organizeTargets[0]);
  assert.equal(second.success, 1);
  assert.equal(second.remaining, 0);
  assert.equal(state.organizeTargets[0].pendingOperations.length, 0);
});

test('番号模式已规范的多版本文件夹不会计入未整理', async () => {
  const tree = {
    7: [{ id: '10', name: 'DASD-504', isDir: true }],
    10: [
      { id: '100', name: 'DASD-504 [1080p].mp4', isDir: false },
      { id: '101', name: 'DASD-504 [2160p].mp4', isDir: false },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
    },
    state: { organizeTargets: [] },
    mutate() {},
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false, namingMode: 'av' });
  assert.equal(plan.operations.length, 0);
  assert.equal(plan.stats.unorganized, 0);
  assert.ok(plan.skipped.some((item) => item.reason.includes('多版本番号文件夹')));
});

test('番号模式多视频目标文件夹会进入重复冲突', async () => {
  const tree = {
    7: [
      { id: '10', name: 'DASD-504', isDir: true },
      { id: '11', name: 'DASD-504-C [old]', isDir: true },
    ],
    10: [{ id: '100', name: 'DASD-504.mp4', isDir: false }],
    11: [
      { id: '110', name: 'DASD-504-C.mp4', isDir: false },
      { id: '111', name: 'DASD-504-C [2160p].mp4', isDir: false },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
    },
    state: { organizeTargets: [] },
    mutate() {},
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false, namingMode: 'av' });
  assert.equal(plan.duplicates.length, 1);
  assert.equal(plan.duplicates[0].kind, 'multi-folder');
  assert.equal(plan.duplicates[0].sourceVideos.length, 2);
});

test('多版本番号冲突可以一键合并并删除源文件夹', async () => {
  const calls = [];
  const tree = {
    7: [
      { id: '10', name: 'DASD-504', isDir: true },
      { id: '11', name: 'DASD-504-C [old]', isDir: true },
    ],
    10: [{ id: '100', name: 'DASD-504.mp4', isDir: false }],
    11: [
      { id: '110', name: 'DASD-504-C.mp4', isDir: false },
      { id: '111', name: 'DASD-504-C [2160p].mp4', isDir: false },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async move(fid, pid) {
      calls.push(['move', String(fid), String(pid)]);
      for (const key of Object.keys(tree)) {
        const found = tree[key].find((item) => item.id === String(fid));
        if (found) {
          tree[key] = tree[key].filter((item) => item.id !== String(fid));
          tree[String(pid)].push(found);
          break;
        }
      }
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
      for (const items of Object.values(tree)) {
        const item = items.find((entry) => entry.id === String(id));
        if (item) item.name = name;
      }
    },
    async delete(ids) {
      calls.push(['delete', ...ids.map(String)]);
      const wanted = new Set(ids.map(String));
      for (const key of Object.keys(tree)) {
        tree[key] = tree[key].filter((item) => !wanted.has(String(item.id)));
      }
    },
  };
  const target = {
    id: 'target-multi',
    name: '排版测试',
    cid: '7',
    path: '排版测试',
    pendingDuplicates: [{
      kind: 'multi-folder',
      sourceId: '11',
      sourceName: 'DASD-504-C [old]',
      targetId: '10',
      targetName: 'DASD-504',
      targetFolder: 'DASD-504',
      sourceSha1: '',
      targetSha1: '',
    }],
    currentLog: [],
  };
  const state = { organizeTargets: [target] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const result = await organizer.mergeDuplicate({
    targetId: 'target-multi',
    sourceId: '11',
    mode: 'merge',
  });
  assert.equal(result.ok, true);
  assert.deepEqual(
    calls.filter((call) => call[0] === 'move'),
    [['move', '110', '10'], ['move', '111', '10']],
  );
  assert.equal(calls.some((call) => call[0] === 'delete' && call[1] === '11'), true);
  assert.equal(target.pendingDuplicates.length, 0);
});

test('番号模式可以把同番号目录标记为重复冲突', async () => {
  const tree = {
    7: [
      { id: '10', name: 'DASD-504', isDir: true },
      { id: '11', name: 'DASD-504-C-------DASD-504-C', isDir: true },
    ],
    10: [{ id: '100', name: 'DASD-504.mp4', isDir: false, size: 100, sha1: 'AAA' }],
    11: [{ id: '110', name: 'DASD-504-C.mp4', isDir: false, size: 101, sha1: 'BBB' }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
    },
    state: { organizeTargets: [] },
    mutate(fn) {
      fn(this.state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false, namingMode: 'av' });
  assert.equal(plan.duplicates.length, 1);
  assert.equal(plan.duplicates[0].targetName, 'DASD-504');
  assert.equal(plan.duplicates[0].namingMode, 'av');
  assert.equal(plan.operations.length, 0);
});

test('番号模式支持手动填写番号', async () => {
  const tree = { 7: [{ id: '70', name: 'unknown.mp4', isDir: false }], 900: [] };
  const calls = [];
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async mkdir(pid, name) {
      calls.push(['mkdir', name]);
      return '900';
    },
    async move(fid, pid) {
      calls.push(['move', String(fid), String(pid)]);
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const state = {
    organizeTargets: [{
      id: 't1',
      name: 'pron',
      cid: '7',
      accountId: '',
      namingMode: 'av',
      pendingManual: [{
        id: 'm1',
        name: 'unknown.mp4',
        kind: 'video',
        sourceId: '70',
        namingMode: 'av',
      }],
    }],
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
    },
    state,
    get organizeTargets() {
      return state.organizeTargets;
    },
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const result = await organizer.manualApply({
    targetId: 't1',
    sourceId: '70',
    kind: 'video',
    code: 'siss-001',
  });
  assert.match(result.message, /SISS-001/);
  assert.deepEqual(calls, [
    ['mkdir', 'SISS-001'],
    ['move', '70', '900'],
    ['rename', '70', 'SISS-001.mp4'],
  ]);
  assert.equal(state.organizeTargets[0].pendingManual.length, 0);
});

test('重复冲突支持批量保留', async () => {
  const tree = {
    7: [
      { id: '10', name: 'DASD-504', isDir: true },
      { id: '11', name: 'DASD-504-C', isDir: true },
    ],
    10: [{ id: '100', name: 'DASD-504.mp4', isDir: false }],
    11: [{ id: '110', name: 'DASD-504-C.mp4', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename(id, name) {
      for (const items of Object.values(tree)) {
        const item = items.find((entry) => entry.id === String(id));
        if (item) item.name = name;
      }
    },
    async delete() {},
  };
  const state = {
    organizeTargets: [{
      id: 't1',
      name: 'pron',
      cid: '7',
      accountId: '',
      namingMode: 'av',
      pendingDuplicates: [{
        sourceId: '11',
        sourceName: 'DASD-504-C',
        targetId: '10',
        targetName: 'DASD-504',
        targetFolder: 'DASD-504',
        exactDuplicate: false,
      }],
    }],
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const result = await organizer.mergeDuplicates({
    targetId: 't1',
    sourceIds: ['11'],
    mode: 'keep',
  });
  assert.equal(result.success, 1);
  assert.equal(result.failed, 0);
  assert.equal(state.organizeTargets[0].pendingDuplicates.length, 0);
  assert.equal(tree['7'].find((item) => item.id === '11').name, 'DASD-504 - 版本2');
});

test('已保留的番号版本文件夹不会被再次识别为重复', async () => {
  const tree = {
    7: [
      { id: '10', name: 'DASD-504', isDir: true },
      { id: '12', name: 'DASD-504 - 版本2', isDir: true },
    ],
    10: [{ id: '100', name: 'DASD-504.mp4', isDir: false }],
    12: [{ id: '120', name: 'DASD-504 - 版本2.mp4', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
    },
    state: { organizeTargets: [] },
    mutate(fn) {
      fn(this.state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false, namingMode: 'av' });
  assert.equal(plan.duplicates.length, 0);
  assert.equal(plan.operations.length, 0);
  assert.equal(plan.stats.unorganized, 0);
  assert.equal(plan.stats.organized, 2);
  assert.equal(plan.skipped.some((item) => item.reason.includes('已保留的版本文件夹')), true);
});

test('电视剧手动识别可以扫描 Season 子目录', async () => {
  const tree = {
    7: [{ id: '80', name: '白夜破晓 (2026) {tmdb-254498}', isDir: true }],
    80: [{ id: '81', name: 'Season 01', isDir: true }],
    81: [{ id: '810', name: '白夜破晓 - S01E01.mkv', isDir: false }],
  };
  const calls = [];
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
      for (const items of Object.values(tree)) {
        const item = items.find((entry) => entry.id === String(id));
        if (item) item.name = name;
      }
    },
    async mkdir(pid, name) {
      calls.push(['mkdir', String(pid), name]);
      return '900';
    },
    async move() {},
  };
  const state = {
    organizeTargets: [{
      id: 't1',
      name: '国剧',
      cid: '7',
      accountId: '',
      mediaType: 'tv',
      pendingManual: [{
        id: 'm1',
        name: '白夜破晓 (2026) {tmdb-254498}',
        kind: 'folder',
        sourceId: '80',
        mediaType: 'tv',
      }],
    }],
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeScanDepth: 3,
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const result = await organizer.manualApply({
    targetId: 't1',
    sourceId: '80',
    kind: 'folder',
    title: '白夜破晓',
    year: 2026,
    tmdbId: '337458',
    mediaType: 'tv',
  });
  assert.match(result.message, /已重命名 1 集/);
  assert.equal(tree['7'][0].name, '白夜破晓 (2026) {tmdb-337458}');
  assert.equal(tree['81'][0].name, '白夜破晓 (2026) {tmdb-337458} S01E01.mkv');
  assert.equal(state.organizeTargets[0].pendingManual.length, 0);
});

test('番号模式优先识别文件夹名并重命名里面视频', async () => {
  const tree = {
    7: [{ id: '10', name: '326FCT-146', isDir: true }],
    10: [{ id: '100', name: '326FCT-146.mp4', isDir: false }],
  };
  const calls = [];
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
      for (const items of Object.values(tree)) {
        const item = items.find((entry) => entry.id === String(id));
        if (item) item.name = name;
      }
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
    },
    state: { organizeTargets: [] },
    mutate(fn) {
      fn(this.state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false, namingMode: 'av' });
  assert.equal(plan.operations.length, 1);
  assert.equal(plan.operations[0].targetFolder, 'FCT-146');
  const result = await organizer.apply({ planId: plan.id, ids: [plan.operations[0].id] });
  assert.equal(result.success, 1);
  assert.deepEqual(calls, [
    ['rename', '10', 'FCT-146'],
    ['rename', '100', 'FCT-146.mp4'],
  ]);
});

test('重复冲突支持批量删除非完全重复', async () => {
  const tree = {
    7: [
      { id: '10', name: 'DASD-504', isDir: true },
      { id: '11', name: 'DASD-504-C', isDir: true },
    ],
    10: [{ id: '100', name: 'DASD-504.mp4', isDir: false, sha1: 'AAA' }],
    11: [{ id: '110', name: 'DASD-504-C.mp4', isDir: false, sha1: 'BBB' }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async delete(ids) {
      tree['7'] = tree['7'].filter((item) => !ids.map(String).includes(item.id));
    },
  };
  const state = {
    organizeTargets: [{
      id: 't1',
      name: 'pron',
      cid: '7',
      accountId: '',
      mediaType: 'av',
      pendingDuplicates: [{
        sourceId: '11',
        sourceName: 'DASD-504-C',
        targetId: '10',
        targetName: 'DASD-504',
        exactDuplicate: false,
      }],
    }],
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const result = await organizer.mergeDuplicates({
    targetId: 't1',
    sourceIds: ['11'],
    mode: 'delete',
    allowNonExact: true,
  });
  assert.equal(result.success, 1);
  assert.equal(result.failed, 0);
  assert.equal(tree['7'].some((item) => item.id === '11'), false);
  assert.equal(state.organizeTargets[0].pendingDuplicates.length, 0);
});

test('识别影片名、年份与 TMDB ID', () => {
  assert.deepEqual(parseMediaName('乐高大电影 (2014) {tmdb-137106}', { isFolder: true }), {
    title: '乐高大电影',
    year: 2014,
    tmdbId: '137106',
    tv: false,
  });
  assert.deepEqual(parseMediaName('加勒比海盗2：聚魂棺 (2006) {tmdb-58}', { isFolder: true }), {
    title: '加勒比海盗2：聚魂棺',
    year: 2006,
    tmdbId: '58',
    tv: false,
  });
  assert.deepEqual(parseMediaName('The.Lego.Movie.2014.2160p.UHD.BluRay.x265.mkv'), {
    title: 'The Lego Movie',
    year: 2014,
    tmdbId: null,
    tv: false,
  });
  assert.equal(parseMediaName('Show.S01E02.mkv').tv, true);
  assert.equal(parseMediaName('www.baidu.com 如何干一票大的 中文字幕').title, '如何干一票大的');
  assert.equal(parseMediaName('www.google.com.hk西游伏妖篇', { isFolder: true }).title, '西游伏妖篇');
  assert.equal(parseMediaName('hk西游伏妖篇 (2017) {tmdb-420809}', { isFolder: true }).title, '西游伏妖篇');
  assert.equal(
    buildTargetName({ title: '乐高大电影', year: 2014, tmdbId: '137106' }),
    '乐高大电影 (2014) {tmdb-137106}',
  );
});

test('预览并执行 115 目录整理', async () => {  const calls = [];
  const tree = {
    0: [
      { id: '10', name: '乐高大电影 (2014) {tmdb-137106}', isDir: true },
      { id: '11', name: 'Another Movie (2020) {tmdb-22222}', isDir: true },
      { id: '12', name: 'Show.S01E01', isDir: true },
      { id: '13', name: 'Old Name 2020 1080p {tmdb-33333}', isDir: true },
      { id: '100', name: '乐高大电影 (2014) {tmdb-137106}.mp4', isDir: false },
    ],
    10: [{ id: '101', name: 'old.mkv', isDir: false }],
    11: [{ id: '111', name: 'another.mkv', isDir: false }],
    12: [{ id: '121', name: 'Show.S01E01.mkv', isDir: false }],
    13: [{ id: '131', name: 'old-name.mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      calls.push(['list', String(cid)]);
      return tree[String(cid)] || [];
    },
    async mkdir(pid, name) {
      calls.push(['mkdir', String(pid), name]);
      return '200';
    },
    async move(fid, pid) {
      calls.push(['move', String(fid), String(pid)]);
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const settings = {
    cookie: 'UID=1; CID=2; SEID=3',
    downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
    requestIntervalMs: 0,
    organizeIntervalMs: 300,
    tmdbApiKey: '',
    aiBaseUrl: '',
    aiApiKey: '',
    aiModel: '',
    autoRefreshEmby: false,
    embyUrl: '',
    embyApiKey: '',
  };
  const organizer = new Organizer({
    store: { settings },
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });

  const plan = await organizer.preview({ cid: '0', allowAI: false });
  assert.equal(plan.operations.length, 4);
  assert.equal(plan.skipped.length, 1);
  assert.equal(plan.skipped[0].reason.includes('剧集'), true);

  const result = await organizer.apply({
    planId: plan.id,
    ids: plan.operations.map((operation) => operation.id),
  });
  assert.equal(result.success, 4);
  assert.equal(result.failed, 0);
  assert.deepEqual(
    calls.filter((call) => call[0] === 'rename'),
    [
      ['rename', '101', '乐高大电影 (2014) {tmdb-137106}.mkv'],
      ['rename', '111', 'Another Movie (2020) {tmdb-22222}.mkv'],
      ['rename', '13', 'Old Name (2020) {tmdb-33333}'],
      ['rename', '131', 'Old Name (2020) {tmdb-33333}.mkv'],
    ],
  );
  assert.deepEqual(calls.find((call) => call[0] === 'move'), ['move', '100', '10']);
});

test('识别季集编号和规范文件名', () => {
  assert.deepEqual(parseEpisodeInfo('Show.S01E02.mkv'), { season: 1, episode: 2, explicitSeason: true });
  assert.deepEqual(parseEpisodeInfo('第03集.mkv', ['Show', 'Season 02']), { season: 2, episode: 3, explicitSeason: true });
  assert.deepEqual(parseEpisodeInfo('04.mkv', ['Show', 'Season 01'], { loose: true }), { season: 1, episode: 4, explicitSeason: true });
  assert.equal(parseEpisodeInfo('Movie.2019.1080p.mkv'), null);
  assert.equal(seasonFolderName(2), 'Season 02');
  assert.equal(episodeFileName('Show (2001) {tmdb-1}', 1, 3, '.mkv'), 'Show (2001) {tmdb-1} S01E03.mkv');
  assert.deepEqual(parseEpisodeInfo('Show.S00E01.mkv'), { season: 0, episode: 1, explicitSeason: true });
  assert.equal(parseSeasonText('Specials'), 0);
  assert.equal(seasonFolderName(0), 'Season 00');
  assert.equal(episodeFileName('Show (2001) {tmdb-1}', 0, 1, '.mkv'), 'Show (2001) {tmdb-1} S00E01.mkv');
});

test('剧集目录会创建季文件夹、重命名并移动单集', async () => {
  const calls = [];
  const tree = {
    0: [{ id: '20', name: '高斯奥特曼 (2001) {tmdb-2434}', isDir: true }],
    20: [
      { id: 's1', name: 'Season 01', isDir: true },
      { id: 'e0', name: '高斯奥特曼 第02集.mkv', isDir: false },
    ],
    s1: [
      { id: 'e1', name: '高斯奥特曼.S01E01.mkv', isDir: false },
      { id: 'sub1', name: '高斯奥特曼.S01E01.zh.srt', isDir: false },
    ],
  };
  const pan = {
    async listAll(cid) {
      calls.push(['list', String(cid)]);
      return tree[String(cid)] || [];
    },
    async mkdir(pid, name) {
      calls.push(['mkdir', String(pid), name]);
      return '200';
    },
    async move(fid, pid) {
      calls.push(['move', String(fid), String(pid)]);
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const settings = {
    cookie: 'UID=1; CID=2; SEID=3',
    downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
    requestIntervalMs: 0,
    organizeIntervalMs: 300,
    tmdbApiKey: '',
    aiBaseUrl: '',
    aiApiKey: '',
    aiModel: '',
    autoRefreshEmby: false,
    embyUrl: '',
    embyApiKey: '',
  };
  const organizer = new Organizer({
    store: { settings },
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '0', allowAI: false });
  const series = plan.operations.find((operation) => operation.kind === 'series');
  assert.ok(series);
  assert.equal(series.episodes.length, 2);
  assert.equal(series.targetFolder, '高斯奥特曼 (2001) {tmdb-2434}');
  const result = await organizer.apply({ planId: plan.id, ids: [series.id] });
  assert.equal(result.success, 2);
  assert.equal(result.failed, 0);
  assert.deepEqual(calls.filter((call) => call[0] === 'move'), [['move', 'e0', 's1']]);
  assert.deepEqual(
    calls.filter((call) => call[0] === 'rename'),
    [
      ['rename', 'e1', '高斯奥特曼 (2001) {tmdb-2434} S01E01.mkv'],
      ['rename', 'sub1', '高斯奥特曼 (2001) {tmdb-2434} S01E01.zh.srt'],
      ['rename', 'e0', '高斯奥特曼 (2001) {tmdb-2434} S01E02.mkv'],
    ],
  );
});

test('已规范的单集不会被当作目标文件已存在而反复跳过', async () => {
  const calls = [];
  const tree = {
    0: [{ id: '20', name: '高斯奥特曼 (2001) {tmdb-2434}', isDir: true }],
    20: [
      { id: 's1', name: 'Season 01', isDir: true },
      { id: 'e0', name: '高斯奥特曼 第02集.mkv', isDir: false },
    ],
    s1: [
      { id: 'e1', name: '高斯奥特曼 (2001) {tmdb-2434} S01E01.mkv', isDir: false },
    ],
  };
  const pan = {
    async listAll(cid) {
      calls.push(['list', String(cid)]);
      return tree[String(cid)] || [];
    },
    async move(fid, pid) {
      calls.push(['move', String(fid), String(pid)]);
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const settings = {
    cookie: 'UID=1; CID=2; SEID=3',
    downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
    requestIntervalMs: 0,
    organizeIntervalMs: 0,
    tmdbApiKey: '',
    aiBaseUrl: '',
    aiApiKey: '',
    aiModel: '',
    autoRefreshEmby: false,
    embyUrl: '',
    embyApiKey: '',
  };
  const organizer = new Organizer({
    store: { settings },
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '0', allowAI: false });
  const series = plan.operations.find((operation) => operation.kind === 'series');
  assert.ok(series);
  assert.equal(series.episodes.length, 1);
  assert.equal(series.episodes[0].sourceId, 'e0');
  const result = await organizer.apply({ planId: plan.id, ids: [series.id] });
  assert.equal(result.success, 1);
  assert.equal(result.skipped, 0);
  assert.equal(calls.some((call) => call[0] === 'rename' && call[1] === 'e1'), false);
});

test('剧集缺少季文件夹时会自动创建 Season 01', async () => {
  const calls = [];
  const tree = {
    0: [{ id: '30', name: 'Old Show (2002) {tmdb-55555}', isDir: true }],
    30: [{ id: 'e30', name: 'Old Show S01E05.mkv', isDir: false }],
    300: [],
  };
  const pan = {
    async listAll(cid) {
      calls.push(['list', String(cid)]);
      return tree[String(cid)] || [];
    },
    async mkdir(pid, name) {
      calls.push(['mkdir', String(pid), name]);
      return '300';
    },
    async move(fid, pid) {
      calls.push(['move', String(fid), String(pid)]);
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const organizer = new Organizer({
    store: { settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
    } },
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '0', allowAI: false });
  const series = plan.operations.find((operation) => operation.kind === 'series');
  assert.ok(series);
  assert.equal(series.folderNeedsRename, false);
  const result = await organizer.apply({ planId: plan.id, ids: [series.id] });
  assert.equal(result.success, 1);
  assert.deepEqual(calls.find((call) => call[0] === 'mkdir'), ['mkdir', '30', 'Season 01']);
  assert.deepEqual(calls.find((call) => call[0] === 'move'), ['move', 'e30', '300']);
  assert.ok(calls.some((call) => call[0] === 'rename' && call[1] === 'e30' && call[2].endsWith('S01E05.mkv')));
});

test('定时目录可以独立执行并记录结果', async () => {
  const calls = [];
  const tree = {
    7: [
      { id: '70', name: 'Old Movie 2020 1080p {tmdb-70707}', isDir: true },
    ],
    70: [{ id: '700', name: 'movie.mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      calls.push(['list', String(cid)]);
      return tree[String(cid)] || [];
    },
    async mkdir() {
      return '999';
    },
    async move() {},
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const state = {
    organizeTargets: [{
      id: 'target1',
      name: '测试目录',
      cid: '7',
      path: '测试目录',
      enabled: true,
      allowAI: false,
      autoApply: true,
      schedule: { mode: 'interval', intervalMinutes: 60 },
      nextRunAt: new Date(Date.now() - 1000).toISOString(),
    }],
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const events = [];
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    logs: {
      info(type, message, options) { events.push(['info', type, message, options]); },
      warn(type, message, options) { events.push(['warn', type, message, options]); },
      error(type, message, options) { events.push(['error', type, message, options]); },
    },
    panFactory: () => pan,
  });
  const result = await organizer.runTarget(state.organizeTargets[0]);
  assert.equal(result.success, 1);
  assert.equal(state.organizeTargets[0].lastStatus, 'success');
  assert.equal(state.organizeTargets[0].progress, 100);
  assert.equal(state.organizeTargets[0].phase, '完成');
  assert.ok(state.organizeTargets[0].currentLog.some((entry) => entry.progress === 55));
  assert.ok(state.organizeTargets[0].currentLog.at(-1).progress === 100);
  assert.ok(state.organizeTargets[0].nextRunAt);
  assert.ok(events.some((event) => event[1] === 'organize' && event[0] === 'info'));
  assert.deepEqual(calls.filter((call) => call[0] === 'rename'), [
    ['rename', '70', 'Old Movie (2020) {tmdb-70707}'],
    ['rename', '700', 'Old Movie (2020) {tmdb-70707}.mkv'],
  ]);
});

test('待识别条目可以手动填写后整理', async () => {
  const calls = [];
  const tree = {
    7: [{ id: '80', name: 'Unknown Folder', isDir: true }],
    80: [{ id: '800', name: 'movie.mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      calls.push(['list', String(cid)]);
      return tree[String(cid)] || [];
    },
    async mkdir() {
      return '900';
    },
    async move() {},
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const target = {
    id: 'target2',
    name: '测试目录',
    cid: '7',
    path: '测试目录',
    enabled: true,
    allowAI: true,
    autoApply: true,
    schedule: { mode: 'interval', intervalMinutes: 60 },
    pendingManual: [{ id: 'm1', name: 'Unknown Folder', kind: 'folder', sourceId: '80', reason: '无法识别' }],
    currentLog: [],
  };
  const state = { organizeTargets: [target] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const result = await organizer.manualApply({
    targetId: 'target2',
    sourceId: '80',
    kind: 'folder',
    title: 'New Movie',
    year: 2021,
    tmdbId: '80808',
  });
  assert.equal(result.ok, true);
  assert.equal(target.pendingManual.length, 0);
  assert.equal(target.currentLog.length, 2);
  assert.deepEqual(calls.filter((call) => call[0] === 'rename'), [
    ['rename', '80', 'New Movie (2021) {tmdb-80808}'],
    ['rename', '800', 'New Movie (2021) {tmdb-80808}.mkv'],
  ]);

  target.pendingManual.push({ id: 'm2', name: 'No Match', kind: 'video', sourceId: '81', reason: '无法识别' });
  const ignored = await organizer.manualApply({
    targetId: 'target2',
    sourceId: '81',
    kind: 'video',
    ignore: true,
  });
  assert.equal(ignored.ignored, true);
  assert.equal(target.pendingManual.length, 0);
});

test('重复目标可以合并为多版本并删除空源目录', async () => {
  const calls = [];
  const tree = {
    7: [
      { id: '90', name: 'Movie (2020) {tmdb-123}', isDir: true },
      { id: '91', name: 'Movie 2020 1080p {tmdb-123}', isDir: true },
    ],
    90: [{ id: '901', name: 'Movie (2020) {tmdb-123}.mkv', isDir: false }],
    91: [
      { id: '911', name: 'Movie 2020 1080p.mkv', isDir: false },
      { id: '912', name: 'Movie 2020 1080p.zh.srt', isDir: false },
      { id: '913', name: 'Subs', isDir: true },
    ],
    913: [],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async move(fid, pid) {
      calls.push(['move', String(fid), String(pid)]);
      for (const key of Object.keys(tree)) {
        const found = tree[key].find((item) => item.id === String(fid));
        if (found) {
          tree[key] = tree[key].filter((item) => item.id !== String(fid));
          tree[String(pid)].push(found);
          break;
        }
      }
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
    async delete(ids) {
      calls.push(['delete', ...ids.map(String)]);
      tree[7] = tree[7].filter((item) => !ids.map(String).includes(item.id));
    },
  };
  const target = {
    id: 'target3',
    name: '测试目录',
    cid: '7',
    path: '测试目录',
    pendingDuplicates: [],
    currentLog: [],
  };
  const state = { organizeTargets: [target] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false });
  assert.equal(plan.duplicates.length, 1);
  assert.equal(plan.duplicates[0].suggestedFile, 'Movie (2020) {tmdb-123} - 1080P.mkv');
  target.pendingDuplicates = plan.duplicates;
  const result = await organizer.mergeDuplicate({
    targetId: 'target3',
    sourceId: '91',
    mode: 'merge',
    deleteEmpty: true,
  });
  assert.equal(result.ok, true);
  assert.deepEqual(calls, [
    ['move', '911', '90'],
    ['rename', '911', 'Movie (2020) {tmdb-123} - 1080P.mkv'],
    ['move', '912', '90'],
    ['rename', '912', 'Movie (2020) {tmdb-123} - 1080P.zh.srt'],
    ['move', '913', '90'],
    ['delete', '91'],
  ]);
  assert.equal(target.pendingDuplicates.length, 0);
});

test('SHA1 完全相同的重复文件夹会自动删除源目录', async () => {
  const calls = [];
  const tree = {
    7: [
      { id: '90', name: 'Movie (2020) {tmdb-123}', isDir: true },
      { id: '91', name: 'Movie 2020 1080p {tmdb-123}', isDir: true },
    ],
    90: [{ id: '901', name: 'Movie (2020) {tmdb-123}.mkv', isDir: false, sha1: 'SAME', size: 100 }],
    91: [
      { id: '911', name: 'Movie (2020) {tmdb-123}.mkv', isDir: false, sha1: 'SAME', size: 100 },
      { id: '912', name: 'Subs', isDir: true },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async delete(ids) {
      calls.push(['delete', ...ids.map(String)]);
    },
  };
  const target = {
    id: 'target4',
    name: '测试目录',
    cid: '7',
    path: '测试目录',
    pendingDuplicates: [],
    currentLog: [],
  };
  const state = { organizeTargets: [target] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false });
  assert.equal(plan.duplicates.length, 0);
  assert.equal(plan.operations.length, 1);
  assert.equal(plan.operations[0].kind, 'auto-delete-folder');
  const result = await organizer.apply({ planId: plan.id });
  assert.equal(result.success, 1);
  assert.deepEqual(calls, [['delete', '91']]);
});

test('无法识别的文件夹会计入未整理，而不是只统计待执行操作', async () => {
  const tree = {
    0: [{ id: '70', name: 'Street Fighter (2026)', isDir: true }],
    70: [{ id: '701', name: 'Street Fighter (2026).mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 0,
      tmdbApiKey: '',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '0', allowAI: false });
  assert.equal(plan.operations.length, 0);
  assert.equal(plan.stats.unorganized, 1);
  assert.equal(plan.stats.organized, 0);
});

test('没有视频的文件夹会生成删除操作并直接删除', async () => {
  const calls = [];
  const tree = {
    0: [{ id: 'f1', name: 'Empty (2026) {tmdb-123456}', isDir: true }],
    f1: [{ id: 's1', name: 'Subs', isDir: true }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async delete(ids) {
      calls.push(['delete', ...ids.map(String)]);
    },
    async rename() {},
  };
  const target = {
    id: 't1',
    name: 'movies',
    cid: '0',
    accountId: '',
    path: 'movies',
    enabled: true,
    allowAI: false,
    autoApply: true,
    namingMode: 'movie',
    mediaType: 'movie',
    batchSize: 60,
    schedule: { mode: 'interval', time: '03:00', weekdays: [1], intervalMinutes: 1440 },
  };
  const state = { organizeTargets: [target] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  await organizer.runTarget(state.organizeTargets[0]);
  assert.deepEqual(calls, [['delete', 'f1']]);
  assert.equal(state.organizeTargets[0].pendingUnorganized.length, 0);
});

test('S00 特别季不会被误判为 S01 重复剧集', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('/3/search/tv')) {
      return new Response(JSON.stringify({
        results: [{ id: 40663, name: '相棒', first_air_date: '2002-10-09' }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error(`unexpected URL ${value}`);
  };
  const tree = {
    0: [
      { id: '1', name: '相棒 (2002)', isDir: true },
      { id: '2', name: '相棒 (2002) {tmdb-40663}', isDir: true },
    ],
    1: [{ id: '10', name: '相棒 (2002) S00E01.mkv', isDir: false, size: 100, sha1: 'special' }],
    2: [{ id: '20', name: 'Season 01', isDir: true }],
    20: [{ id: '21', name: '相棒 (2002) {tmdb-40663} S01E01.mkv', isDir: false, size: 200, sha1: 'regular' }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 8,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '0', allowAI: false });
    assert.equal(plan.duplicates.length, 0);
    const seriesOp = plan.operations.find((operation) => operation.kind === 'series');
    assert.ok(seriesOp);
    assert.equal(seriesOp.episodes[0].season, 0);
    assert.equal(seriesOp.episodes[0].episode, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('同一季同一集的重复剧集文件会进入重复冲突而不是未整理', async () => {
  const tree = {
    0: [{ id: '1', name: 'Parasite (2024) {tmdb-208825}', isDir: true }],
    1: [{ id: '2', name: 'Season 01', isDir: true }],
    2: [
      { id: '3', name: 'Parasite.The.Grey.S01E01.2160p.mkv', isDir: false, size: 100, sha1: 'a' },
      { id: '4', name: 'Parasite.The.Grey.S01E01.1080p.mkv', isDir: false, size: 200, sha1: 'b' },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '0', allowAI: false });
  assert.equal(plan.duplicates.length, 1);
  assert.equal(plan.duplicates[0].kind, 'episode');
  assert.equal(plan.duplicates[0].suggestedFile, 'Parasite (2024) {tmdb-208825} S01E01 - 1080P.mkv');
  assert.equal(plan.stats.total, plan.stats.organized + plan.stats.unorganized);
  assert.equal(plan.skipped.some((item) => item.duplicate), true);
});

test('带版本后缀的剧集文件不会被再次标记为重复', async () => {
  const tree = {
    0: [{ id: '1', name: '相棒 (2002) {tmdb-40663}', isDir: true }],
    1: [{ id: '2', name: 'Season 01', isDir: true }],
    2: [
      { id: '3', name: '相棒 (2002) {tmdb-40663} S01E01.mkv', isDir: false, size: 100, sha1: 'canonical' },
      { id: '4', name: '相棒 (2002) {tmdb-40663} S01E01 - 2160p.mkv', isDir: false, size: 200, sha1: 'version' },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 8,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '0', allowAI: false });
  assert.equal(plan.duplicates.length, 0);
  assert.equal(plan.operations.length, 0);
  assert.ok(plan.skipped.some((item) => item.reason.includes('已符合规范')));
});

test('剧集目标文件已存在时会标记为剧集重复冲突', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('/3/search/tv')) {
      return new Response(JSON.stringify({
        results: [{ id: 233971, name: '我是刑警', first_air_date: '2024-01-01' }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error(`unexpected URL ${value}`);
  };
  const tree = {
    0: [
      { id: '1', name: '我是刑警 (2024)', isDir: true },
      { id: '2', name: '我是刑警 (2024) {tmdb-233971}', isDir: true },
    ],
    1: [{
      id: '10',
      name: '我是刑警 (2024) (tmdb-233971) S01E18 [2160p H.265].mkv',
      isDir: false,
      size: 200,
      sha1: 'source-sha1',
    }],
    2: [{ id: '20', name: 'Season 01', isDir: true }],
    20: [{
      id: '21',
      name: '我是刑警 (2024) {tmdb-233971} S01E18.mkv',
      isDir: false,
      size: 100,
      sha1: 'target-sha1',
    }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 8,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '0', allowAI: false });
    assert.equal(plan.duplicates.length, 1);
    assert.equal(plan.duplicates[0].kind, 'episode');
    assert.equal(plan.duplicates[0].sourceId, '10');
    assert.equal(plan.duplicates[0].exactDuplicate, false);
    assert.match(plan.duplicates[0].suggestedFile, /S01E18 - 2160P\.mkv$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('SHA1 完全相同的重复剧集文件会自动生成删除操作而非冲突', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/3/search/tv')) {
      return new Response(JSON.stringify({
        results: [{ id: 233971, name: '我是刑警', first_air_date: '2024-01-01' }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error(`unexpected URL ${url}`);
  };
  const tree = {
    0: [
      { id: '90', name: '我是刑警 (2024) {tmdb-233971}', isDir: true },
      { id: '91', name: '我是刑警 (2024)', isDir: true },
    ],
    90: [{ id: '900', name: 'Season 01', isDir: true }],
    900: [{
      id: '901',
      name: '我是刑警 (2024) {tmdb-233971} S01E01.mkv',
      isDir: false,
      size: 100,
      sha1: 'SAME',
    }],
    91: [{
      id: '911',
      name: '我是刑警 (2024) S01E01.mkv',
      isDir: false,
      size: 100,
      sha1: 'SAME',
    }],
  };
  const calls = [];
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async delete(ids) {
      calls.push(['delete', ...ids.map(String)]);
      const wanted = new Set(ids.map(String));
      for (const key of Object.keys(tree)) {
        tree[key] = tree[key].filter((item) => !wanted.has(String(item.id)));
      }
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 8,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '0', allowAI: false });
    assert.equal(plan.duplicates.length, 0);
    const autoDelete = plan.operations.find((operation) => operation.kind === 'auto-delete-episode');
    assert.ok(autoDelete);
    assert.equal(autoDelete.sourceId, '911');
    const result = await organizer.apply({ planId: plan.id });
    assert.equal(result.success, 1);
    assert.deepEqual(calls, [['delete', '911'], ['delete', '91']]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('已规范的多版本电影文件夹不会一直算未整理', async () => {
  const tree = {
    0: [{ id: '1', name: 'Inception (2010) {tmdb-27205}', isDir: true }],
    1: [
      { id: '10', name: 'Inception (2010) {tmdb-27205} - 1080p.mkv', isDir: false },
      { id: '11', name: 'Inception (2010) {tmdb-27205} - 2160p.mkv', isDir: false },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 8,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '0', allowAI: false });
  assert.equal(plan.operations.length, 0);
  assert.equal(plan.stats.unorganized, 0);
  assert.ok(plan.skipped.some((item) => item.reason.includes('多版本文件夹')));
});

test('未规范的多版本电影文件夹会同时规范文件夹和版本文件名', async () => {
  const calls = [];
  const tree = {
    0: [{ id: '1', name: 'Street Fighter (2026) [1080p]', isDir: true }],
    1: [
      { id: '10', name: 'Street Fighter [1080p].mkv', isDir: false },
      { id: '11', name: 'Street Fighter [2160p].mkv', isDir: false },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename(id, name) {
      calls.push(['rename', String(id), name]);
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 0,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    results: [{ id: 1153576, title: '街头霸王', original_title: 'Street Fighter', release_date: '2026-10-16' }],
  }), { headers: { 'Content-Type': 'application/json' } });
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '0', allowAI: false });
    assert.equal(plan.operations.length, 1);
    assert.equal(plan.operations[0].targetFolder, '街头霸王 (2026) {tmdb-1153576}');
    await organizer.apply({ planId: plan.id });
    assert.deepEqual(calls, [
      ['rename', '1', '街头霸王 (2026) {tmdb-1153576}'],
      ['rename', '10', '街头霸王 (2026) {tmdb-1153576} - 1080p.mkv'],
      ['rename', '11', '街头霸王 (2026) {tmdb-1153576} - 2160p.mkv'],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('剧集重复可以直接合并为多版本', async () => {
  const calls = [];
  const target = {
    id: 'target-episode-dup',
    accountId: '',
    cid: '0',
    pendingDuplicates: [{
      id: 'dup1',
      kind: 'episode',
      sourceId: '10',
      sourceName: '源剧集 / S01E18',
      sourceVideoName: 'src.mkv',
      sourceSha1: 'source-sha1',
      sourceParentCid: '1',
      sourceParentId: '1',
      targetId: '21',
      targetName: '目标剧集 / Season 01',
      targetVideoName: 'dst.mkv',
      targetSeasonId: '20',
      targetSeriesId: '2',
      targetSha1: 'target-sha1',
      suggestedFile: '目标剧集 S01E18 - 2160P.mkv',
      exactDuplicate: false,
    }],
    currentLog: [],
  };
  const pan = {
    async listAll(cid) {
      if (String(cid) === '20') {
        return [{ id: '21', name: '目标剧集 S01E18.mkv', isDir: false }];
      }
      return [];
    },
    async move(fileId, parentId) {
      calls.push(['move', String(fileId), String(parentId)]);
    },
    async rename(fileId, name) {
      calls.push(['rename', String(fileId), name]);
    },
    async delete(ids) {
      calls.push(['delete', ...ids.map(String)]);
    },
  };
  const state = { organizeTargets: [target] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const result = await organizer.mergeDuplicate({
    targetId: target.id,
    sourceId: '10',
    mode: 'merge',
  });
  assert.match(result.message, /合并剧集多版本/);
  assert.deepEqual(calls, [
    ['move', '10', '20'],
    ['rename', '10', '目标剧集 S01E18 - 2160P.mkv'],
    ['delete', '1'],
  ]);
  assert.equal(state.organizeTargets[0].pendingDuplicates.length, 0);
});

test('已规范的影视目录直接跳过，不再请求 TMDB 和 AI', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    throw new Error('不应请求外部接口');
  };
  const tree = {
    0: [
      { id: '1', name: '九品芝麻官 (1994) {tmdb-11867}', isDir: true },
      { id: '2', name: '高斯奥特曼 (2001) {tmdb-2434}', isDir: true },
    ],
    1: [{ id: '11', name: '九品芝麻官 (1994) {tmdb-11867}.mkv', isDir: false }],
    2: [{ id: '21', name: 'Season 01', isDir: true }],
    21: [{ id: '211', name: '高斯奥特曼 (2001) {tmdb-2434} S01E01.mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 8,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: 'https://ai.test/v1',
      aiApiKey: '',
      aiModel: 'test-model',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '0', allowAI: true });
    assert.equal(plan.operations.length, 0);
    assert.equal(plan.skipped.length, 2);
    assert.equal(plan.stats.unorganized, 0);
    assert.equal(plan.stats.organized, 2);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('AI 兜底可以使用原始片名和别名重新搜索 TMDB', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const aiBodies = [];
  globalThis.fetch = async (url, init = {}) => {
    const value = String(url);
    requests.push(value);
    if (value.includes('/chat/completions')) {
      aiBodies.push(JSON.parse(init.body));
      return new Response(JSON.stringify({
        choices: [{
          message: {
            content: JSON.stringify({
              title: '太空实习生',
              original_title: 'Space Cadet',
              aliases: ['太空训练生'],
              year: 2024,
              tmdb_id: 1019411,
            }),
          },
        }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (value.includes('/3/search/movie')) {
      const query = new URL(value).searchParams.get('query');
      const results = query === 'Space Cadet'
        ? [{ id: 1019411, title: '太空训练生', original_title: 'Space Cadet', release_date: '2024-07-04' }]
        : [];
      return new Response(JSON.stringify({ results }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
    throw new Error(`unexpected URL ${value}`);
  };
  const tree = {
    0: [{ id: '70', name: '太空实习生 (2024)', isDir: true }],
    70: [{ id: '71', name: '太空实习生.mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 8,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: 'https://ai.test/v1',
      aiApiKey: '',
      aiModel: 'test-model',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '0', allowAI: true });
    assert.equal(plan.operations.length, 1);
    assert.equal(plan.operations[0].targetFolder, '太空训练生 (2024) {tmdb-1019411}');
    assert.equal(plan.stats.aiUsed, 1);
    assert.equal(aiBodies.length, 1);
    assert.equal(aiBodies[0].messages[1].content.includes('original_title'), true);
    assert.equal(requests.some((url) => url.includes('query=Space+Cadet')), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('TMDB 标题不一致时会用 alternative_titles 二次匹配', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url) => {
    const value = String(url);
    requests.push(value);
    if (value.includes('/3/search/movie')) {
      return new Response(JSON.stringify({
        results: [{
          id: 656908,
          title: '罗摩衍那：王子传奇',
          original_title: 'रामायणम्',
          release_date: '2026-11-05',
        }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (value.includes('/3/movie/656908/alternative_titles')) {
      return new Response(JSON.stringify({
        titles: [{ title: "Namit Malhotra's Ramayana: Rise of a Legend" }],
      }), { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error(`unexpected URL ${value}`);
  };
  const tree = {
    7: [{ id: '70', name: 'Ramayana Rise Of A Legend (2026)', isDir: true }],
    70: [{ id: '701', name: 'movie.mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 8,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
    },
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '7', allowAI: true });
    assert.equal(plan.operations.length, 1);
    assert.equal(plan.operations[0].targetFolder, '罗摩衍那：王子传奇 (2026) {tmdb-656908}');
    assert.equal(plan.operations[0].source, 'tmdb');
    assert.equal(requests.some((url) => url.includes('/3/movie/656908/alternative_titles')), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('使用 TMDB 返回的中文规范标题，而不是原始文件夹名', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    results: [{ id: 11867, title: '九品芝麻官', release_date: '1994-03-24' }],
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  const tree = {
    7: [{ id: '70', name: '九品芝麻官 周星驰', isDir: true }],
    70: [{ id: '701', name: '九品芝麻官.mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const state = { organizeTargets: [] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.themoviedb.org',
      tmdbImageBase: 'https://image.tmdb.org',
      tmdbRequestIntervalMs: 0,
      tmdbProxyEnabled: false,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '7', allowAI: false });
    assert.equal(plan.operations.length, 1);
    assert.equal(plan.operations[0].targetFolder, '九品芝麻官 (1994) {tmdb-11867}');
    assert.equal(plan.operations[0].source, 'tmdb');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('剧集使用 TMDB TV 接口识别规范和季文件夹', async () => {
  const originalFetch = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    return new Response(JSON.stringify({
      results: [{ id: 2434, name: '高斯奥特曼', first_air_date: '2001-07-07' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const tree = {
    7: [{ id: '70', name: '高斯奥特曼', isDir: true }],
    70: [
      { id: '71', name: 'Season 01', isDir: true },
      { id: '72', name: '高斯奥特曼.S01E01.mkv', isDir: false },
    ],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.themoviedb.org',
      tmdbRequestIntervalMs: 0,
      tmdbProxyEnabled: false,
      aiBaseUrl: '',
      aiModel: '',
      autoRefreshEmby: false,
    },
    state: { organizeTargets: [] },
    mutate(fn) { fn(this.state); },
    saveSoon() {},
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '7', allowAI: false });
    assert.equal(plan.operations.length, 1);
    assert.equal(plan.operations[0].kind, 'series');
    assert.equal(plan.operations[0].targetFolder, '高斯奥特曼 (2001) {tmdb-2434}');
    assert.equal(plan.operations[0].episodes.length, 1);
    assert.ok(urls.some((url) => url.includes('/3/search/tv')));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('TMDB 请求遇到临时失败会自动重试', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response('{"status_message":"rate limited"}', {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ results: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    const result = await tmdbRequestJson({
      tmdbApiBase: 'https://api.themoviedb.org',
      tmdbRequestIntervalMs: 0,
      tmdbProxyEnabled: false,
    }, '/3/search/tv', { query: '走马上任' }, 5000);
    assert.equal(calls, 2);
    assert.deepEqual(result, { results: [] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('指定电视剧时，01/02 集号前缀会整理成 Season 文件夹', async () => {
  const originalFetch = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    return new Response(JSON.stringify({
      results: [{ id: 275297, name: '走马上任', first_air_date: '2026-01-01' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const tree = {
    7: [{ id: '70', name: '走马上任', isDir: true }],
    70: [
      { id: '701', name: '01.1080p.HD国语中字无水印[最新电影www.dyg7.com].mkv', isDir: false },
      { id: '702', name: '02.1080p.HD国语中字无水印[最新电影www.dyg7.com].mkv', isDir: false },
      { id: '703', name: '03.1080p.HD国语中字无水印[最新电影www.dyg7.com].mkv', isDir: false },
    ],
  };
  const pan = createTreePan(tree);
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.themoviedb.org',
      tmdbRequestIntervalMs: 0,
      tmdbProxyEnabled: false,
      aiBaseUrl: '',
      aiModel: '',
    },
    state: { organizeTargets: [] },
    mutate(fn) {
      fn(this.state);
    },
    saveSoon() {},
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '7', allowAI: false, mediaType: 'tv' });
    assert.equal(plan.operations.length, 1);
    const operation = plan.operations[0];
    assert.equal(operation.kind, 'series');
    assert.equal(operation.targetFolder, '走马上任 (2026) {tmdb-275297}');
    assert.deepEqual(operation.episodes.map((episode) => episode.episode), [1, 2, 3]);
    assert.ok(urls.some((url) => url.includes('/3/search/tv')));

    const result = await organizer.apply({ planId: plan.id, ids: [operation.id] });
    assert.equal(result.failed, 0);
    assert.equal(result.success, 3);
    assert.equal(tree['7'][0].name, '走马上任 (2026) {tmdb-275297}');
    const season = tree['70'].find((entry) => entry.name === 'Season 01');
    assert.ok(season);
    assert.deepEqual(
      tree[season.id].map((entry) => entry.name).sort(),
      [
        '走马上任 (2026) {tmdb-275297} S01E01.mkv',
        '走马上任 (2026) {tmdb-275297} S01E02.mkv',
        '走马上任 (2026) {tmdb-275297} S01E03.mkv',
      ],
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('已误整理成多版本电影的剧集文件夹会恢复为 Season 结构', async () => {
  const tree = {
    7: [{ id: '70', name: '走马上任 (2026) {tmdb-275297}', isDir: true }],
    70: [
      { id: '701', name: '走马上任 (2026) {tmdb-275297} - 1080P.mkv', isDir: false },
      { id: '702', name: '走马上任 (2026) {tmdb-275297} - 1080P (2).mkv', isDir: false },
      { id: '703', name: '走马上任 (2026) {tmdb-275297} - 1080P (3).mkv', isDir: false },
    ],
  };
  const pan = createTreePan(tree);
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      tmdbApiKey: '',
      aiBaseUrl: '',
      aiModel: '',
    },
    state: { organizeTargets: [] },
    mutate(fn) {
      fn(this.state);
    },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '7', allowAI: false, mediaType: 'tv' });
  assert.equal(plan.operations.length, 1);
  const operation = plan.operations[0];
  assert.equal(operation.kind, 'series');
  assert.equal(operation.episodes.length, 3);
  assert.deepEqual(operation.episodes.map((episode) => episode.episode), [1, 2, 3]);

  const result = await organizer.apply({ planId: plan.id, ids: [operation.id] });
  assert.equal(result.failed, 0);
  const season = tree['70'].find((entry) => entry.name === 'Season 01');
  assert.ok(season);
  assert.equal(season.id, '900');
  assert.deepEqual(
    tree['900'].map((entry) => entry.name).sort(),
    [
      '走马上任 (2026) {tmdb-275297} S01E01.mkv',
      '走马上任 (2026) {tmdb-275297} S01E02.mkv',
      '走马上任 (2026) {tmdb-275297} S01E03.mkv',
    ],
  );
});

test('文件夹里的错误 TMDB ID 不会被盲目信任', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/3/movie/420809')) {
      return new Response(JSON.stringify({
        id: 420809,
        title: '沉睡魔咒2：恶魔夫人',
        original_title: 'Maleficent: Mistress of Evil',
        release_date: '2019-10-18',
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      results: [{ id: 555555, title: '西游伏妖篇', original_title: 'Journey to the West: The Demons Strike Back', release_date: '2017-01-28' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const tree = {
    7: [{ id: '70', name: 'hk西游伏妖篇 (2017) {tmdb-420809}', isDir: true }],
    70: [{ id: '701', name: '西游伏妖篇.mkv', isDir: false }],
  };
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename() {},
  };
  const state = { organizeTargets: [] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 300,
      tmdbApiKey: 'test-key',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.themoviedb.org',
      tmdbImageBase: 'https://image.tmdb.org',
      tmdbRequestIntervalMs: 0,
      tmdbProxyEnabled: false,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    mutate(fn) {
      fn(state);
    },
    saveSoon() {},
  };
  try {
    const organizer = new Organizer({
      store,
      config: { strmDir: '/tmp' },
      logger: { info() {}, warn() {}, error() {} },
      panFactory: () => pan,
    });
    const plan = await organizer.preview({ cid: '7', allowAI: false });
    assert.equal(plan.operations.length, 1);
    assert.equal(plan.operations[0].targetFolder, '西游伏妖篇 (2017) {tmdb-555555}');
    assert.equal(plan.operations[0].source, 'tmdb');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('电影多版本描述重复时会自动区分', () => {
  const target = 'Movie (2024) {tmdb-123}';
  const plan = planMovieVersionFiles([
    { id: '1', name: `${target} [1080p].mkv`, isDir: false },
    { id: '2', name: `${target} [1080p].mp4`, isDir: false },
  ], target, (name) => /\.(?:mkv|mp4)$/i.test(name));
  assert.equal(plan.videoRenames.length, 2);
  assert.deepEqual(
    plan.videoRenames.map((item) => item.targetName).sort(),
    [`${target} - 1080p (2).mp4`, `${target} - 1080p.mkv`].sort(),
  );
});

test('电影多版本文件夹会规范化文件夹内版本文件名', async () => {
  const targetFolder = '阿诺拉 (2024) {tmdb-1064213}';
  const tree = {
    0: [{ id: 'f1', name: targetFolder, isDir: true }],
    f1: [
      { id: 'v1', name: `${targetFolder} [2160p H.265 DDP 5.1].mkv`, isDir: false },
      { id: 'v2', name: `${targetFolder}.mkv`, isDir: false },
      { id: 'n1', name: `${targetFolder} [2160p H.265 DDP 5.1].nfo`, isDir: false },
      { id: 'e1', name: 'AOC.nfo', isDir: false },
    ],
  };
  const calls = [];
  const pan = {
    async listAll(cid) {
      return tree[String(cid)] || [];
    },
    async rename(id, name) {
      calls.push([String(id), name]);
      for (const key of Object.keys(tree)) {
        const found = tree[key].find((item) => item.id === String(id));
        if (found) {
          found.name = name;
          break;
        }
      }
    },
  };
  const target = {
    id: 'target-multi',
    name: '欧美电影',
    cid: '0',
    accountId: '',
    path: '欧美电影',
    enabled: true,
    allowAI: false,
    autoApply: true,
    namingMode: 'movie',
    mediaType: 'movie',
    batchSize: 60,
    schedule: { mode: 'interval', time: '03:00', weekdays: [1], intervalMinutes: 1440 },
  };
  const state = { organizeTargets: [target] };
  const store = {
    settings: {
      cookie: 'UID=1; CID=2; SEID=3',
      downloadUserAgent: 'Mozilla/5.0 115Browser/36.0.1',
      requestIntervalMs: 0,
      organizeIntervalMs: 0,
      organizeAiMaxCalls: 0,
      tmdbApiKey: '',
      tmdbLanguage: 'zh-CN',
      tmdbApiBase: 'https://api.test',
      tmdbRequestIntervalMs: 0,
      aiBaseUrl: '',
      aiApiKey: '',
      aiModel: '',
      autoRefreshEmby: false,
      embyUrl: '',
      embyApiKey: '',
    },
    state,
    activeAccount: { id: 'a1', cookie: 'UID=1; CID=2; SEID=3', name: 'test' },
    getAccount() { return this.activeAccount; },
    mutate(fn) { fn(state); },
    saveSoon() {},
  };
  const organizer = new Organizer({
    store,
    config: { strmDir: '/tmp' },
    logger: { info() {}, warn() {}, error() {} },
    panFactory: () => pan,
  });
  const plan = await organizer.preview({ cid: '0', allowAI: false });
  const operation = plan.operations.find((item) => item.kind === 'folder' && item.multiVersion);
  assert.ok(operation, '应生成多版本规范化操作');
  assert.equal(plan.stats.unorganized, 1);
  assert.equal(plan.stats.organized, 0);
  assert.match(operation.videoRenames.map((item) => item.targetName).join('|'), /阿诺拉 \(2024\) \{tmdb-1064213\} - 版本2\.mkv/);
  assert.match(operation.videoRenames.map((item) => item.targetName).join('|'), /2160p H\.265 DDP 5\.1\.mkv/);
  assert.ok(operation.sidecarRenames.some((item) => item.targetName.endsWith(' - 2160p H.265 DDP 5.1.nfo')));

  const result = await organizer.apply({ planId: plan.id, ids: [operation.id] });
  assert.equal(result.success, 1);
  assert.deepEqual(
    tree.f1.map((item) => item.name).sort(),
    [
      'AOC.nfo',
      `${targetFolder} - 2160p H.265 DDP 5.1.mkv`,
      `${targetFolder} - 2160p H.265 DDP 5.1.nfo`,
      `${targetFolder} - 版本2.mkv`,
    ].sort(),
  );
});

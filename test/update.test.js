import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUpdateInfo,
  checkForUpdate,
  clearUpdateCache,
  compareVersions,
  extractReleaseNotes,
  normalizeVersion,
} from '../src/update.js';

test('版本号比较支持 v 前缀和预发布版本', () => {
  assert.equal(normalizeVersion('v1.2.3'), '1.2.3');
  assert.equal(compareVersions('1.0.1', '1.0.0'), 1);
  assert.equal(compareVersions('1.0.1', 'v1.0.1'), 0);
  assert.equal(compareVersions('1.0.0', '1.0.1'), -1);
  assert.equal(compareVersions('1.0.0-beta', '1.0.0'), -1);
});

test('从 GitHub Release 内容提取简洁更新项', () => {
  const notes = extractReleaseNotes(`
    ## SmartPan 1.0.2

    新版本说明。

    ### 更新内容

    - **新增** 自动检查更新
    - 修复示例问题
    - [查看详情](https://example.com)
    - 新增 自动检查更新
  `);
  assert.deepEqual(notes, [
    '新增 自动检查更新',
    '修复示例问题',
    '查看详情',
  ]);
});

test('检查 GitHub Release 时识别新版本和更新内容', async () => {
  clearUpdateCache();
  const result = await checkForUpdate({
    currentVersion: '1.0.1',
    cacheMs: 0,
    now: () => 1000,
    fetchImpl: async () => new Response(JSON.stringify({
      tag_name: 'v1.0.2',
      name: 'SmartPan 1.0.2',
      html_url: 'https://github.com/SmartSir-2016/SmartPan/releases/tag/v1.0.2',
      published_at: '2026-12-21T00:00:00Z',
      body: '## SmartPan 1.0.2\n\n- 新功能 A\n- 修复问题 B',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  });
  assert.equal(result.currentVersion, '1.0.1');
  assert.equal(result.latestVersion, '1.0.2');
  assert.equal(result.updateAvailable, true);
  assert.deepEqual(result.notes, ['新功能 A', '修复问题 B']);
  assert.equal(result.releaseUrl, 'https://github.com/SmartSir-2016/SmartPan/releases/tag/v1.0.2');
});

test('当前版本等于最新版本时不提示更新', async () => {
  clearUpdateCache();
  const result = await checkForUpdate({
    currentVersion: '1.0.1',
    cacheMs: 0,
    now: () => 1000,
    fetchImpl: async () => new Response(JSON.stringify({
      tag_name: 'v1.0.1',
      body: '- 内容不变',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  });
  assert.equal(result.latestVersion, '1.0.1');
  assert.equal(result.updateAvailable, false);
});

test('检查更新失败时返回错误但不抛出', async () => {
  clearUpdateCache();
  const result = await checkForUpdate({
    currentVersion: '1.0.1',
    cacheMs: 0,
    now: () => 1000,
    fetchImpl: async () => { throw new Error('network down'); },
  });
  assert.equal(result.updateAvailable, false);
  assert.equal(result.latestVersion, '');
  assert.equal(result.error, '暂时无法检查更新');
});

test('构建更新信息时保留 release 地址和更新时间', () => {
  const result = buildUpdateInfo({
    currentVersion: '1.0.1',
    checkedAt: '2026-12-21T00:00:00.000Z',
    release: {
      tag_name: '1.0.1',
      name: 'SmartPan 1.0.1',
      html_url: 'https://github.com/SmartSir-2016/SmartPan/releases/tag/v1.0.1',
      published_at: '2026-12-20T00:00:00Z',
      body: '- 更新内容',
    },
  });
  assert.equal(result.updateAvailable, false);
  assert.equal(result.checkedAt, '2026-12-21T00:00:00.000Z');
  assert.deepEqual(result.notes, ['更新内容']);
});

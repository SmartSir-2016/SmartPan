import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import {
  buildPlayUrl,
  buildStrmContent,
  ensureWithin,
  minVideoSizeBytes,
  normalizeExtensions,
  normalizeLocalDir,
  normalizeMinVideoSize,
  safeSegment,
  suggestLocalDir,
  validateBaseUrl,
  validatePlayMode,
} from '../src/strm.js';

test('safeSegment 保留常见文件名并替换路径分隔符', () => {
  assert.equal(safeSegment('Movie.2024.2160p.mkv'), 'Movie.2024.2160p.mkv');
  assert.equal(safeSegment('A/B\\C'), 'A／B＼C');
  assert.equal(safeSegment('  name.  '), 'name');
  assert.equal(safeSegment('..'), '_');
  assert.equal(safeSegment('CON'), '_CON');
});

test('safeSegment 限制 UTF-8 字节长度并保留扩展名', () => {
  const name = `${'长'.repeat(120)}.mkv`;
  const result = safeSegment(name);
  assert.ok(Buffer.byteLength(result, 'utf8') <= 200);
  assert.ok(result.endsWith('.mkv'));
});

test('normalizeLocalDir 拒绝路径穿越和空目录', () => {
  assert.equal(normalizeLocalDir('/Movies/4K/'), 'Movies/4K');
  assert.throws(() => normalizeLocalDir('../etc'), /不能包含/);
  assert.throws(() => normalizeLocalDir(''), /请填写/);
  assert.throws(() => normalizeLocalDir('a/../../b'), /不能包含/);
});

test('最小视频容量支持 KB 和 MB 换算', () => {
  assert.equal(minVideoSizeBytes(1, 'MB'), 1024 * 1024);
  assert.equal(minVideoSizeBytes(512, 'KB'), 512 * 1024);
  assert.equal(minVideoSizeBytes(0, 'MB'), 0);
  assert.equal(minVideoSizeBytes(undefined, 'MB'), 0);
  assert.deepEqual(normalizeMinVideoSize(undefined, undefined), {
    value: 1,
    unit: 'MB',
    bytes: 1024 * 1024,
  });
  assert.deepEqual(normalizeMinVideoSize(512, 'kb'), {
    value: 512,
    unit: 'KB',
    bytes: 512 * 1024,
  });
});

test('normalizeExtensions 去重、去点并校验', () => {
  assert.deepEqual(normalizeExtensions('MKV, .mp4, mkv'), ['mkv', 'mp4']);
  assert.throws(() => normalizeExtensions(''), /至少/);
  assert.throws(() => normalizeExtensions('mp4, bad/ext'), /不支持/);
});

test('buildPlayUrl 生成带令牌的绝对播放地址', () => {
  const url = buildPlayUrl({
    baseUrl: 'http://192.168.1.10:8080/',
    mode: 'proxy',
    pickCode: 'abc123',
    fileName: '流浪地球 2.mkv',
    token: 'token-value',
  });
  assert.match(url, /^http:\/\/192\.168\.1\.10:8080\/api\/play\/proxy\/abc123\//);
  assert.ok(url.includes(encodeURIComponent('流浪地球 2.mkv')));
  assert.ok(url.endsWith('?token=token-value'));
  assert.equal(buildStrmContent({
    baseUrl: 'http://host:8080',
    mode: 'redirect',
    pickCode: 'p1',
    fileName: 'a.mp4',
    token: 't',
  }), 'http://host:8080/api/play/redirect/p1/a.mp4?token=t\n');
});

test('播放地址支持反向代理路径前缀', () => {
  const url = buildPlayUrl({
    baseUrl: 'https://example.com/smartpan',
    mode: 'proxy',
    pickCode: 'abc',
    fileName: 'x.mkv',
    token: 't',
  });
  assert.equal(url, 'https://example.com/smartpan/api/play/proxy/abc/x.mkv?token=t');
});

test('validateBaseUrl 和 validatePlayMode 拒绝非法输入', () => {
  assert.equal(validateBaseUrl('http://host:8080/'), 'http://host:8080');
  assert.throws(() => validateBaseUrl('host:8080'), /http/);
  assert.throws(() => validateBaseUrl('ftp://host'), /http/);
  assert.equal(validatePlayMode('redirect'), 'redirect');
  assert.throws(() => validatePlayMode('download'), /播放模式/);
});

test('ensureWithin 阻止目录穿越', () => {
  const root = path.resolve('/strm');
  assert.equal(ensureWithin(root, path.join(root, 'Movies/a.strm')), path.join(root, 'Movies/a.strm'));
  assert.throws(() => ensureWithin(root, path.join(root, '..', 'etc', 'passwd')), /超出/);
});

test('suggestLocalDir 避免重名', () => {
  assert.equal(suggestLocalDir('Movies'), 'Movies');
  assert.equal(suggestLocalDir('Movies', ['Movies']), 'Movies-2');
  assert.equal(suggestLocalDir('A/B'), 'A-B');
});

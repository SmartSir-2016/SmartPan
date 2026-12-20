import assert from 'node:assert/strict';
import test from 'node:test';
import { decode, encode, generateKey } from '../src/m115.js';

test('m115 加密输出为 128 字节 RSA 块的 Base64', () => {
  const key = generateKey();
  const short = encode('{"pickcode":"abc"}', key);
  assert.equal(key.length, 16);
  assert.equal(Buffer.from(short.data, 'base64').length, 128);

  const long = encode('x'.repeat(600), key);
  assert.equal(Buffer.from(long.data, 'base64').length, 128 * 6);
});

test('m115 解密拒绝空数据', () => {
  assert.throws(() => decode('', generateKey()), /解密失败/);
});

test('m115 生成的 key 长度固定且随机', () => {
  const a = generateKey();
  const b = generateKey();
  assert.equal(a.length, 16);
  assert.notDeepEqual(a, b);
});

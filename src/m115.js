import crypto from 'node:crypto';

/*
 * 115 的 Chrome 下载接口使用了一套非标准 RSA + XOR 混淆。
 * 这里用 Node 自带的 RSA 实现完成等价运算：
 *   - 加密使用 PKCS#1 v1.5 padding（115 的实现只要求 padding 字节非零）
 *   - 解密使用 RSA_NO_PADDING，再按 115 的规则去除 padding
 * 整个过程只使用公钥，和参考实现一致。
 */

const MODULUS_HEX =
  '8686980c0f5a24c4b9d43020cd2c22703ff3f450756529058b1cf88f09b86021' +
  '36477198a6e2683149659bd122c33592fdb5ad47944ad1ea4d36c6b172aad633' +
  '8c3bb6ac6227502d010993ac967d1aef00f0c8e038de2e4d3bc2ec368af2e9f1' +
  '0a6f1eda4f7262f136420c07c331b871bf139f74f3010e3c4fe57df3afb71683';

const XOR_KEY_SEED = Buffer.from([
  0xf0, 0xe5, 0x69, 0xae, 0xbf, 0xdc, 0xbf, 0x8a,
  0x1a, 0x45, 0xe8, 0xbe, 0x7d, 0xa6, 0x73, 0xb8,
  0xde, 0x8f, 0xe7, 0xc4, 0x45, 0xda, 0x86, 0xc4,
  0x9b, 0x64, 0x8b, 0x14, 0x6a, 0xb4, 0xf1, 0xaa,
  0x38, 0x01, 0x35, 0x9e, 0x26, 0x69, 0x2c, 0x86,
  0x00, 0x6b, 0x4f, 0xa5, 0x36, 0x34, 0x62, 0xa6,
  0x2a, 0x96, 0x68, 0x18, 0xf2, 0x4a, 0xfd, 0xbd,
  0x6b, 0x97, 0x8f, 0x4d, 0x8f, 0x89, 0x13, 0xb7,
  0x6c, 0x8e, 0x93, 0xed, 0x0e, 0x0d, 0x48, 0x3e,
  0xd7, 0x2f, 0x88, 0xd8, 0xfe, 0xfe, 0x7e, 0x86,
  0x50, 0x95, 0x4f, 0xd1, 0xeb, 0x83, 0x26, 0x34,
  0xdb, 0x66, 0x7b, 0x9c, 0x7e, 0x9d, 0x7a, 0x81,
  0x32, 0xea, 0xb6, 0x33, 0xde, 0x3a, 0xa9, 0x59,
  0x34, 0x66, 0x3b, 0xaa, 0xba, 0x81, 0x60, 0x48,
  0xb9, 0xd5, 0x81, 0x9c, 0xf8, 0x6c, 0x84, 0x77,
  0xff, 0x54, 0x78, 0x26, 0x5f, 0xbe, 0xe8, 0x1e,
  0x36, 0x9f, 0x34, 0x80, 0x5c, 0x45, 0x2c, 0x9b,
  0x76, 0xd5, 0x1b, 0x8f, 0xcc, 0xc3, 0xb8, 0xf5,
]);

const XOR_CLIENT_KEY = Buffer.from([
  0x78, 0x06, 0xad, 0x4c, 0x33, 0x86, 0x5d, 0x18,
  0x4c, 0x01, 0x3f, 0x46,
]);

const KEY_BYTES = 128;
const MAX_PLAIN_CHUNK = KEY_BYTES - 11;
const PUBLIC_KEY = crypto.createPublicKey({
  key: {
    kty: 'RSA',
    n: Buffer.from(MODULUS_HEX, 'hex').toString('base64url'),
    e: Buffer.from('010001', 'hex').toString('base64url'),
  },
  format: 'jwk',
});

export function generateKey() {
  return crypto.randomBytes(16);
}

function xorDeriveKey(seed, size) {
  const key = Buffer.alloc(size);
  for (let i = 0; i < size; i += 1) {
    key[i] = (seed[i] + XOR_KEY_SEED[size * i]) & 0xff;
    key[i] ^= XOR_KEY_SEED[size * (size - i - 1)];
  }
  return key;
}

function xorTransform(data, key) {
  const dataSize = data.length;
  const keySize = key.length;
  const mod = dataSize % 4;
  if (mod > 0) {
    for (let i = 0; i < mod; i += 1) {
      data[i] ^= key[i % keySize];
    }
  }
  for (let i = mod; i < dataSize; i += 1) {
    data[i] ^= key[(i - mod) % keySize];
  }
}

function reverseBytes(data) {
  data.reverse();
}

function rsaEncrypt(input) {
  const blocks = [];
  for (let offset = 0; offset < input.length; offset += MAX_PLAIN_CHUNK) {
    const chunk = input.subarray(offset, offset + MAX_PLAIN_CHUNK);
    blocks.push(
      crypto.publicEncrypt(
        { key: PUBLIC_KEY, padding: crypto.constants.RSA_PKCS1_PADDING },
        chunk,
      ),
    );
  }
  return Buffer.concat(blocks);
}

function rsaDecrypt(input) {
  const parts = [];
  for (let offset = 0; offset < input.length; offset += KEY_BYTES) {
    const block = input.subarray(offset, offset + KEY_BYTES);
    if (block.length !== KEY_BYTES) break;
    const raw = crypto.publicDecrypt(
      { key: PUBLIC_KEY, padding: crypto.constants.RSA_NO_PADDING },
      block,
    );
    let marker = -1;
    for (let i = 1; i < raw.length; i += 1) {
      if (raw[i] === 0) {
        marker = i;
        break;
      }
    }
    if (marker !== -1) parts.push(raw.subarray(marker + 1));
  }
  return Buffer.concat(parts);
}

export function encode(input, key = generateKey()) {
  const payload = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  const buf = Buffer.alloc(16 + payload.length);
  Buffer.from(key).copy(buf, 0, 0, 16);
  payload.copy(buf, 16);

  const body = buf.subarray(16);
  xorTransform(body, xorDeriveKey(Buffer.from(key).subarray(0, 16), 4));
  reverseBytes(body);
  xorTransform(body, XOR_CLIENT_KEY);
  return { data: rsaEncrypt(buf).toString('base64'), key: Buffer.from(key) };
}

export function decode(encoded, key) {
  const raw = Buffer.from(String(encoded), 'base64');
  const decrypted = rsaDecrypt(raw);
  if (decrypted.length < 16) throw new Error('115 下载信息解密失败');
  const seed = decrypted.subarray(0, 16);
  const body = Buffer.from(decrypted.subarray(16));
  xorTransform(body, xorDeriveKey(seed, 12));
  reverseBytes(body);
  xorTransform(body, xorDeriveKey(Buffer.from(key).subarray(0, 16), 4));
  return body;
}

/** 兼容参考实现：只传 key 时直接返回加密后的 data 字符串。 */
export function encodeString(input, key = generateKey()) {
  return encode(input, key).data;
}

/** 兼容参考实现：把 decode 的结果转成 UTF-8 文本。 */
export function decodeString(encoded, key) {
  return decode(encoded, key).toString('utf8');
}

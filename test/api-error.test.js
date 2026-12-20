import assert from 'node:assert/strict';
import test from 'node:test';
import { apiError } from '../src/api.js';

test('带 HTTP status 的业务错误会返回原始错误信息', () => {
  let status = 0;
  let body = '';
  const res = {
    headersSent: false,
    writableEnded: false,
    destroyed: false,
    writeHead(code) {
      status = code;
    },
    end(payload) {
      body = Buffer.from(payload).toString('utf8');
    },
  };
  const error = new Error('请先在刮削设置填写 OpenSubtitles API Key');
  error.status = 502;
  error.code = 'posterwall_subtitle_search_failed';
  apiError(res, error, { error() { assert.fail('不应写入服务器内部错误日志'); } });
  assert.equal(status, 502);
  assert.deepEqual(JSON.parse(body), {
    error: '请先在刮削设置填写 OpenSubtitles API Key',
    code: 'posterwall_subtitle_search_failed',
  });
});

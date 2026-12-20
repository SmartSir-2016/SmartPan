import assert from 'node:assert/strict';
import test from 'node:test';
import { publicSettings } from '../src/api.js';

test('设置接口返回自定义番号前缀和内置番号前缀列表', () => {
  const settings = publicSettings({
    accounts: [],
    settings: {
      avPrefixes: ['MYLABEL'],
      streamToken: 'token',
    },
  });
  assert.deepEqual(settings.avPrefixes, ['MYLABEL']);
  assert.ok(settings.builtinAvPrefixes.includes('JUR'));
  assert.ok(settings.builtinAvPrefixes.includes('STARS'));
});

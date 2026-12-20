import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeNextRun,
  isLibraryDue,
  libraryNextRunAt,
  normalizeSchedule,
  planDueLibraries,
  sortLibrariesByCreatedAt,
} from '../src/schedule.js';

test('normalizeSchedule 容错并补齐默认值', () => {
  assert.deepEqual(normalizeSchedule(), {
    mode: 'manual',
    time: '03:00',
    weekdays: [1],
    intervalMinutes: 1440,
  });
  const weekly = normalizeSchedule({ mode: 'weekly', weekdays: [6, 6, 9, -1], time: '23:30' });
  assert.deepEqual(weekly.weekdays, [6]);
  assert.equal(weekly.time, '23:30');
  assert.equal(normalizeSchedule({ mode: 'interval', intervalMinutes: 1 }).intervalMinutes, 5);
  assert.equal(normalizeSchedule({ mode: 'interval', intervalMinutes: 999999 }).intervalMinutes, 10080);
  assert.equal(normalizeSchedule({ mode: 'bad' }).mode, 'manual');
  assert.equal(normalizeSchedule({ mode: 'global' }).mode, 'manual');
});

test('computeNextRun 支持每天、每周、间隔，手动返回 null', () => {
  const base = Date.parse('2026-01-05T10:00:00+08:00');
  assert.equal(computeNextRun({ mode: 'manual' }, base), null);

  const daily = Date.parse(computeNextRun({ mode: 'daily', time: '03:00' }, base));
  assert.ok(daily > base);
  assert.ok(daily <= base + 25 * 3_600_000);

  const weekly = Date.parse(computeNextRun({ mode: 'weekly', weekdays: [1], time: '03:00' }, base));
  assert.ok(weekly > base);
  assert.ok(weekly <= base + 7 * 86_400_000 + 3_600_000);

  const interval = computeNextRun({ mode: 'interval', intervalMinutes: 30 }, base);
  assert.equal(Date.parse(interval), base + 30 * 60_000);
});

test('isLibraryDue 遵守独立执行计划', () => {
  const now = Date.parse('2026-01-05T10:00:00+08:00');
  assert.equal(
    isLibraryDue({ library: { schedule: { mode: 'manual' } }, settings: { autoSync: true }, now }),
    false,
  );
  assert.equal(
    isLibraryDue({ library: { schedule: { mode: 'interval', intervalMinutes: 30 }, lastAttemptAt: new Date(now - 31 * 60_000).toISOString() }, settings: {}, now }),
    true,
  );
  assert.equal(
    isLibraryDue({
      library: { schedule: { mode: 'daily', time: '03:00' }, nextRunAt: new Date(now - 1000).toISOString() },
      settings: {},
      now,
    }),
    true,
  );
  assert.equal(
    isLibraryDue({
      library: { schedule: { mode: 'daily', time: '03:00' }, nextRunAt: new Date(now + 1000).toISOString() },
      settings: {},
      now,
    }),
    false,
  );
});

test('sortLibrariesByCreatedAt 按创建时间排序，旧配置保持原顺序', () => {
  const libraries = [
    { id: 'b', createdAt: '2026-01-02T00:00:00.000Z' },
    { id: 'a', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'c' },
    { id: 'd' },
  ];
  assert.deepEqual(
    sortLibrariesByCreatedAt(libraries).map((library) => library.id),
    ['c', 'd', 'a', 'b'],
  );
  assert.deepEqual(
    libraries.map((library) => library.id),
    ['b', 'a', 'c', 'd'],
  );
});

test('planDueLibraries 同一时间只选最早创建的一个', () => {
  const now = Date.parse('2026-01-05T03:00:30+08:00');
  const past = new Date(now - 60_000).toISOString();
  const libraries = [
    { id: 'c', name: '媒体库3', enabled: true, createdAt: '2026-01-03T00:00:00.000Z', schedule: { mode: 'daily', time: '03:00' }, nextRunAt: past },
    { id: 'a', name: '媒体库1', enabled: true, createdAt: '2026-01-01T00:00:00.000Z', schedule: { mode: 'daily', time: '03:00' }, nextRunAt: past },
    { id: 'b', name: '媒体库2', enabled: true, createdAt: '2026-01-02T00:00:00.000Z', schedule: { mode: 'daily', time: '03:00' }, nextRunAt: past },
    { id: 'off', name: '停用库', enabled: false, createdAt: '2025-01-01T00:00:00.000Z', schedule: { mode: 'daily', time: '03:00' }, nextRunAt: past },
  ];
  const plan = planDueLibraries({ libraries, settings: {}, now });
  assert.equal(plan.first.id, 'a');
  assert.deepEqual(plan.conflicts.map((library) => library.id), ['b', 'c']);
  assert.deepEqual(plan.due.map((library) => library.id), ['a', 'b', 'c']);
  assert.equal(planDueLibraries({ libraries: [], settings: {}, now }).first, null);
});

test('libraryNextRunAt 为独立计划给出下次执行时间', () => {
  const from = Date.parse('2026-01-05T10:00:00+08:00');
  assert.equal(libraryNextRunAt({ schedule: { mode: 'global' } }, from), null);
  assert.equal(libraryNextRunAt({ schedule: { mode: 'manual' } }, from), null);
  const interval = libraryNextRunAt(
    {
      schedule: { mode: 'interval', intervalMinutes: 60 },
      lastAttemptAt: new Date(from - 10 * 60_000).toISOString(),
    },
    from,
  );
  assert.equal(Date.parse(interval), from + 60 * 60_000);

  const daily = Date.parse(libraryNextRunAt({ schedule: { mode: 'daily', time: '03:00' } }, from));
  assert.ok(daily > from);
});

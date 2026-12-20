const SCHEDULE_MODES = new Set(['manual', 'interval', 'daily', 'weekly']);
const MIN_INTERVAL_MINUTES = 5;
const MAX_INTERVAL_MINUTES = 7 * 24 * 60;

export function parseClock(value, fallback = '03:00') {
  const match = /^(\d{2}):(\d{2})$/.exec(String(value || fallback));
  if (!match) return { hour: 3, minute: 0 };
  return {
    hour: Math.min(Math.max(Number(match[1]), 0), 23),
    minute: Math.min(Math.max(Number(match[2]), 0), 59),
  };
}

export function clampIntervalMinutes(value, fallback = 1440) {
  const number = Math.trunc(Number(value));
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return Math.min(Math.max(number, MIN_INTERVAL_MINUTES), MAX_INTERVAL_MINUTES);
}

/**
 * 统一整理目录和媒体库的定时结构。
 * - manual：只手动/联动触发
 * - interval / daily / weekly：独立计划
 */
export function normalizeSchedule(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const mode = SCHEDULE_MODES.has(source.mode) ? source.mode : 'manual';
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(source.time || ''))
    ? String(source.time)
    : '03:00';
  const weekdays = Array.isArray(source.weekdays)
    ? [...new Set(
        source.weekdays
          .map(Number)
          .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6),
      )]
    : [1];
  return {
    mode,
    time,
    weekdays: weekdays.length > 0 ? weekdays : [1],
    intervalMinutes: clampIntervalMinutes(source.intervalMinutes),
  };
}

export function computeNextRun(schedule, from = Date.now()) {
  const normalized = normalizeSchedule(schedule);
  const fromMs = Number(from) || Date.now();
  if (normalized.mode === 'manual') return null;
  if (normalized.mode === 'interval') {
    return new Date(fromMs + normalized.intervalMinutes * 60_000).toISOString();
  }

  const { hour, minute } = parseClock(normalized.time);
  const now = new Date(fromMs);
  if (normalized.mode === 'weekly') {
    for (let offset = 0; offset <= 14; offset += 1) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offset);
      candidate.setHours(hour, minute, 0, 0);
      if (candidate.getTime() > fromMs && normalized.weekdays.includes(candidate.getDay())) {
        return candidate.toISOString();
      }
    }
    return new Date(fromMs + 7 * 86_400_000).toISOString();
  }
  const candidate = new Date(now);
  candidate.setHours(hour, minute, 0, 0);
  if (candidate.getTime() <= fromMs) candidate.setDate(candidate.getDate() + 1);
  return candidate.toISOString();
}

function lastAttemptMs(library) {
  const value = Date.parse(library?.lastAttemptAt || library?.lastSyncAt || '');
  return Number.isFinite(value) ? value : 0;
}

/** 媒体库的「下次执行」时间，只用于展示和 daily/weekly 判断。 */
export function libraryNextRunAt(library, from = Date.now()) {
  const schedule = normalizeSchedule(library?.schedule);
  if (schedule.mode === 'manual') return null;
  if (schedule.mode === 'interval') {
    const base = Math.max(lastAttemptMs(library), Number(from) || Date.now());
    return new Date(base + schedule.intervalMinutes * 60_000).toISOString();
  }
  return computeNextRun(schedule, from);
}

/** 媒体库这一轮是否到期。 */
export function isLibraryDue({ library, settings = {}, now = Date.now() } = {}) {
  const schedule = normalizeSchedule(library?.schedule);
  if (schedule.mode === 'manual') return false;
  if (schedule.mode === 'interval') {
    const last = lastAttemptMs(library);
    return !last || now - last >= schedule.intervalMinutes * 60_000;
  }
  const next = Date.parse(library?.nextRunAt || '');
  if (!Number.isFinite(next)) return true;
  return next <= now;
}

/**
 * 按媒体库创建时间排序；没有 createdAt 的旧配置保持原有顺序。
 * 同一时间到期的多个媒体库用它决定谁先运行。
 */
export function sortLibrariesByCreatedAt(libraries = []) {
  return libraries
    .map((library, index) => ({ library, index }))
    .sort((left, right) => {
      const leftTime = Date.parse(left.library?.createdAt || '');
      const rightTime = Date.parse(right.library?.createdAt || '');
      const leftValue = Number.isFinite(leftTime) ? leftTime : 0;
      const rightValue = Number.isFinite(rightTime) ? rightTime : 0;
      if (leftValue !== rightValue) return leftValue - rightValue;
      return left.index - right.index;
    })
    .map((item) => item.library);
}

export function planDueLibraries({ libraries = [], settings = {}, now = Date.now() } = {}) {
  const due = sortLibrariesByCreatedAt(
    libraries.filter(
      (library) => library.enabled !== false && isLibraryDue({ library, settings, now }),
    ),
  );
  return { due, first: due[0] || null, conflicts: due.slice(1) };
}

export const SCHEDULE_MODE_LABELS = {
  manual: '仅手动 / 联动',
  interval: '固定间隔',
  daily: '每天',
  weekly: '每周',
};

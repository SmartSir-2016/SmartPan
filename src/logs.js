import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const MAX_ENTRIES = 1000;
const MAX_FILE_BYTES = 4 * 1024 * 1024;

function normalizeDetail(detail) {
  if (detail === undefined || detail === null) return '';
  if (typeof detail === 'string') return detail.slice(0, 3000);
  try {
    return JSON.stringify(detail).slice(0, 3000);
  } catch {
    return String(detail).slice(0, 3000);
  }
}

export class LogStore {
  constructor({ file, logger = console, maxEntries = MAX_ENTRIES }) {
    this.file = file;
    this.logger = logger;
    this.maxEntries = maxEntries;
    this.entries = [];
    this.writeChain = Promise.resolve();
    this.ready = false;
  }

  async init() {
    await fs.mkdir(path.dirname(this.file), { recursive: true, mode: 0o700 });
    try {
      const stat = await fs.stat(this.file);
      let content = '';
      if (stat.size > MAX_FILE_BYTES) {
        const handle = await fs.open(this.file, 'r');
        try {
          const buffer = Buffer.alloc(MAX_FILE_BYTES);
          await handle.read(buffer, 0, buffer.length, stat.size - buffer.length);
          content = buffer.toString('utf8');
          content = content.slice(content.indexOf('\n') + 1);
        } finally {
          await handle.close();
        }
      } else {
        content = await fs.readFile(this.file, 'utf8');
      }
      const lines = content.split(/\r?\n/).filter(Boolean);
      this.entries = lines
        .slice(-this.maxEntries)
        .map((line) => {
          try {
            return JSON.parse(line);
          } catch {
            return null;
          }
        })
        .filter(Boolean);
      if (stat.size > MAX_FILE_BYTES) await this.#rewrite();
    } catch (error) {
      if (error.code !== 'ENOENT') this.logger.warn?.('读取日志失败:', error.message);
    }
    this.ready = true;
    return this;
  }

  add({ type = 'system', level = 'info', message = '', detail = '', taskId = '', libraryId = '', targetId = '' }) {
    const entry = {
      id: crypto.randomBytes(6).toString('hex'),
      time: new Date().toISOString(),
      type,
      level,
      message: String(message).slice(0, 1000),
      detail: normalizeDetail(detail),
      taskId: taskId ? String(taskId) : '',
      libraryId: libraryId ? String(libraryId) : '',
      targetId: targetId ? String(targetId) : '',
    };
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.splice(0, this.entries.length - this.maxEntries);
    }
    this.writeChain = this.writeChain
      .catch(() => {})
      .then(() => fs.appendFile(this.file, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', mode: 0o600 }))
      .catch((error) => this.logger.warn?.('写入日志失败:', error.message));
    return entry;
  }

  info(type, message, options = {}) {
    return this.add({ type, level: 'info', message, ...options });
  }

  warn(type, message, options = {}) {
    return this.add({ type, level: 'warn', message, ...options });
  }

  error(type, message, options = {}) {
    return this.add({ type, level: 'error', message, ...options });
  }

  list({ limit = 200, type = '', level = '', types = [] } = {}) {
    const size = Math.min(Math.max(Number(limit) || 200, 1), 1000);
    const allowedTypes = Array.isArray(types) && types.length > 0 ? new Set(types) : null;
    return this.entries
      .filter((entry) => {
        if (type && entry.type !== type) return false;
        if (allowedTypes && !allowedTypes.has(entry.type)) return false;
        if (level && entry.level !== level) return false;
        return true;
      })
      .slice(-size)
      .reverse();
  }

  async clear(type = '') {
    if (type) {
      this.entries = this.entries.filter((entry) => entry.type !== type);
    } else {
      this.entries = [];
    }
    this.writeChain = this.writeChain
      .catch(() => {})
      .then(() => this.#rewrite());
    await this.writeChain;
  }

  async #rewrite() {
    const content = this.entries.map((entry) => JSON.stringify(entry)).join('\n');
    const temp = `${this.file}.${process.pid}.tmp`;
    await fs.writeFile(temp, content ? `${content}\n` : '', { encoding: 'utf8', mode: 0o600 });
    await fs.rename(temp, this.file);
  }

  async close() {
    await this.writeChain.catch(() => {});
  }
}

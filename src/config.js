import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const VERSION = '1.0.3';
export const STARTED_AT = Date.now();

function resolveDir(value, fallback) {
  const target = String(value || fallback).trim();
  return path.resolve(target);
}

export function authRequiredForConfig(config = {}) {
  if (typeof config.authRequired === 'boolean') return config.authRequired;
  return config.nodeEnv !== 'test' || Boolean(config.password);
}

export function loadConfig(env = process.env) {
  const port = Number.parseInt(env.PORT || '8080', 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT 必须是 1-65535 之间的整数');
  }
  const webdavPort = Number.parseInt(env.WEBDAV_PORT || '5211', 10);
  if (!Number.isInteger(webdavPort) || webdavPort < 1 || webdavPort > 65535) {
    throw new Error('WEBDAV_PORT 必须是 1-65535 之间的整数');
  }
  const nodeEnv = env.NODE_ENV || 'development';
  const password = String(env.SMARTPAN_PASSWORD || '');
  const authRequired = nodeEnv !== 'test' || Boolean(password);

  return {
    version: VERSION,
    port,
    webdavPort,
    host: env.HOST || '0.0.0.0',
    dataDir: resolveDir(env.DATA_DIR, '/data'),
    strmDir: resolveDir(env.STRM_DIR, '/strm'),
    password,
    authUsername: String(env.SMARTPAN_USERNAME || '').trim(),
    authRequired,
    trustProxy: String(env.TRUST_PROXY || 'true').toLowerCase() !== 'false',
    nodeEnv,
    publicDir: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public'),
  };
}

export function runtimeInfo(config) {
  return {
    version: VERSION,
    node: process.version,
    platform: `${process.platform}/${process.arch}`,
    dataDir: config.dataDir,
    strmDir: config.strmDir,
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    authRequired: authRequiredForConfig(config),
  };
}

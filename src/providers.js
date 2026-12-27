import { Pan115Client } from './pan115.js';
import { Pan123Client } from './pan123.js';
import { Pan123WebClient } from './pan123web.js';
import { GUANGYA_DEFAULT_CLIENT_ID, PanGuangyaClient } from './guangya.js';

export const PAN_PROVIDERS = ['115', '123', 'guangya'];

export function accountProvider(account) {
  const provider = String(account?.provider || '').toLowerCase();
  if (provider === '123') return '123';
  if (provider === 'guangya') return 'guangya';
  return '115';
}

export function providerLabel(provider) {
  if (provider === '123') return '123 云盘';
  if (provider === 'guangya') return '光鸭云盘';
  return '115 网盘';
}

export function isPanItemId(value) {
  return /^[A-Za-z0-9._-]{1,128}$/.test(String(value || '').trim());
}

export function accountHasCredentials(account) {
  if (!account) return false;
  const provider = accountProvider(account);
  if (provider === '123') {
    if (account.loginMode === 'web') return Boolean(String(account.accessToken || '').trim());
    return Boolean(
      (String(account.clientId || '').trim() && String(account.clientSecret || '').trim())
      || String(account.accessToken || '').trim(),
    );
  }
  if (provider === 'guangya') {
    return Boolean(
      String(account.accessToken || '').trim()
      || String(account.refreshToken || '').trim(),
    );
  }
  return Boolean(String(account.cookie || '').trim());
}

export function accountConnected(account) {
  return Boolean(account?.connected && accountHasCredentials(account));
}

export function accountPanSignature(account, settings = {}) {
  const provider = accountProvider(account);
  if (provider === '123') {
    return [
      '123',
      String(account?.loginMode || 'open'),
      String(account?.clientId || ''),
      String(account?.clientSecret || ''),
      String(account?.accessToken || ''),
      String(account?.tokenExpiresAt || ''),
      String(account?.loginUuid || ''),
      String(account?.deviceType || ''),
      String(account?.osVersion || ''),
      String(settings?.downloadUserAgent || ''),
    ].join('\u0000');
  }
  if (provider === 'guangya') {
    return [
      'guangya',
      String(account?.clientId || ''),
      String(account?.phoneNumber || ''),
      String(account?.deviceId || ''),
      String(account?.accessToken || ''),
      String(account?.refreshToken || ''),
      String(account?.tokenExpiresAt || ''),
      String(account?.clientDeviceId || ''),
      String(account?.clientAccessToken || ''),
      String(account?.clientRefreshToken || ''),
      String(account?.clientTokenExpiresAt || ''),
      String(settings?.downloadUserAgent || ''),
    ].join('\u0000');
  }
  return [
    '115',
    String(account?.cookie || settings?.cookie || ''),
    String(settings?.downloadUserAgent || ''),
  ].join('\u0000');
}

export function accountTokenSaver(store, accountId = '') {
  if (!store || !accountId) return null;
  return (tokens = {}) => {
    const current = store.getAccount(accountId);
    if (!current) return;
    store.upsertAccount({
      ...current,
      ...tokens,
      id: current.id,
      connected: true,
    });
  };
}

export function panOptionsForAccount(account, settings = {}, overrides = {}) {
  const provider = accountProvider(account);
  if (provider === '123') {
    return {
      provider,
      accountId: account?.id || '',
      loginMode: account?.loginMode === 'web' ? 'web' : 'open',
      clientId: account?.clientId || '',
      clientSecret: account?.clientSecret || '',
      accessToken: account?.accessToken || '',
      tokenExpiresAt: account?.tokenExpiresAt || '',
      loginUuid: account?.loginUuid || '',
      deviceType: account?.deviceType || '',
      osVersion: account?.osVersion || '',
      offlineTasks: account?.offlineTasks || [],
      userAgent: overrides.userAgent ?? settings.downloadUserAgent ?? '',
      requestIntervalMs: overrides.requestIntervalMs ?? settings.requestIntervalMs ?? 0,
      writeIntervalMs: overrides.writeIntervalMs ?? settings.organizeIntervalMs ?? 0,
      ...overrides,
    };
  }
  if (provider === 'guangya') {
    return {
      provider,
      accountId: account?.id || '',
      clientId: account?.clientId || GUANGYA_DEFAULT_CLIENT_ID,
      phoneNumber: account?.phoneNumber || '',
      deviceId: account?.deviceId || '',
      accessToken: account?.accessToken || '',
      refreshToken: account?.refreshToken || '',
      tokenExpiresAt: account?.tokenExpiresAt || '',
      clientDeviceId: account?.clientDeviceId || '',
      clientAccessToken: account?.clientAccessToken || '',
      clientRefreshToken: account?.clientRefreshToken || '',
      clientTokenExpiresAt: account?.clientTokenExpiresAt || '',
      userId: account?.userId || '',
      userAgent: overrides.userAgent ?? settings.downloadUserAgent ?? '',
      requestIntervalMs: overrides.requestIntervalMs ?? settings.requestIntervalMs ?? 0,
      writeIntervalMs: overrides.writeIntervalMs ?? settings.organizeIntervalMs ?? 0,
      ...overrides,
    };
  }
  return {
    provider,
    accountId: account?.id || '',
    cookie: overrides.cookie ?? account?.cookie ?? settings.cookie ?? '',
    userAgent: overrides.userAgent ?? settings.downloadUserAgent ?? '',
    requestIntervalMs: overrides.requestIntervalMs ?? settings.requestIntervalMs ?? 0,
    writeIntervalMs: overrides.writeIntervalMs ?? settings.organizeIntervalMs ?? 0,
    ...overrides,
  };
}

export function createPanClient(options = {}) {
  if (options.provider === '123') {
    return options.loginMode === 'web'
      ? new Pan123WebClient(options)
      : new Pan123Client(options);
  }
  if (options.provider === 'guangya') return new PanGuangyaClient(options);
  return new Pan115Client(options);
}

import crypto from 'node:crypto';

const COOKIE_NAME = 'smartpan_session';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const DEFAULT_USERNAME = 'smartpan';
const DEFAULT_PASSWORD = 'smartpan';

function parseCookies(header = '') {
  const result = new Map();
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      result.set(key, decodeURIComponent(value));
    } catch {
      result.set(key, value);
    }
  }
  return result;
}

function safeEqual(a, b) {
  const left = crypto.createHash('sha256').update(String(a)).digest();
  const right = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

function createPasswordRecord(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return { passwordSalt: salt, passwordHash: hash };
}

export class Auth {
  constructor({
    store = null,
    enabled = true,
    envUsername = '',
    envPassword = '',
    password = '',
    logger = console,
  } = {}) {
    this.store = store;
    this.enabled = enabled !== false;
    this.envUsername = String(envUsername || '').trim();
    this.envPassword = String(envPassword || password || '');
    this.logger = logger;
    this.secret = crypto.randomBytes(32);
    this.attempts = new Map();
  }

  credentials() {
    const stored = this.store?.state?.auth || {};
    return {
      username: String(stored.username || DEFAULT_USERNAME).trim() || DEFAULT_USERNAME,
      passwordHash: typeof stored.passwordHash === 'string' ? stored.passwordHash : '',
      passwordSalt: typeof stored.passwordSalt === 'string' ? stored.passwordSalt : '',
      isDefault: stored.isDefault === true,
    };
  }

  initialize() {
    if (!this.store || !this.enabled) return;
    const current = this.credentials();
    if (current.passwordHash && current.passwordSalt) return;
    const username = this.envUsername || current.username || DEFAULT_USERNAME;
    const password = this.envPassword || DEFAULT_PASSWORD;
    this.writeCredentials(username, password, {
      isDefault: !this.envPassword && !this.envUsername,
    });
  }

  writeCredentials(username, password, { isDefault = false } = {}) {
    const record = createPasswordRecord(password);
    const auth = {
      ...this.credentials(),
      username,
      passwordHash: record.passwordHash,
      passwordSalt: record.passwordSalt,
      isDefault,
      updatedAt: new Date().toISOString(),
    };
    if (this.store) {
      this.store.mutate((state) => {
        state.auth = auth;
      });
    }
    return auth;
  }

  updateCredentials({ username, password } = {}) {
    const current = this.credentials();
    const nextUsername = username === undefined ? current.username : String(username).trim();
    let nextHash = current.passwordHash;
    let nextSalt = current.passwordSalt;
    if (password !== undefined && password !== null && String(password) !== '') {
      const record = createPasswordRecord(password);
      nextHash = record.passwordHash;
      nextSalt = record.passwordSalt;
    }
    const auth = {
      ...current,
      username: nextUsername,
      passwordHash: nextHash,
      passwordSalt: nextSalt,
      isDefault: false,
      updatedAt: new Date().toISOString(),
    };
    if (this.store) {
      this.store.mutate((state) => {
        state.auth = auth;
      });
    }
    this.secret = crypto.randomBytes(32);
    return auth;
  }

  get required() {
    return this.enabled;
  }

  get username() {
    return this.credentials().username;
  }

  get defaultCredentials() {
    return this.enabled && this.credentials().isDefault === true;
  }

  isSecure(req) {
    const forwarded = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    return Boolean(req.socket?.encrypted) || forwarded === 'https';
  }

  sign(expiry) {
    const payload = String(expiry);
    const signature = crypto.createHmac('sha256', this.secret).update(payload).digest('base64url');
    return `${payload}.${signature}`;
  }

  verify(token) {
    if (!token || typeof token !== 'string') return false;
    const index = token.lastIndexOf('.');
    if (index <= 0) return false;
    const payload = token.slice(0, index);
    const signature = token.slice(index + 1);
    const expected = crypto.createHmac('sha256', this.secret).update(payload).digest('base64url');
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return false;
    const expiry = Number(payload);
    return Number.isFinite(expiry) && expiry > Date.now();
  }

  isAuthenticated(req) {
    if (!this.required) return true;
    const cookies = parseCookies(req.headers.cookie);
    return this.verify(cookies.get(COOKIE_NAME));
  }

  authenticate(username, password) {
    if (!this.required) return true;
    const auth = this.credentials();
    if (!auth.passwordHash || !auth.passwordSalt) {
      const expectedUsername = this.envUsername || DEFAULT_USERNAME;
      const expectedPassword = this.envPassword || DEFAULT_PASSWORD;
      const suppliedUsername = String(username || expectedUsername).trim() || expectedUsername;
      return safeEqual(suppliedUsername, expectedUsername) && safeEqual(password || '', expectedPassword);
    }
    const suppliedUsername = String(username || auth.username).trim() || auth.username;
    const usernameOk = safeEqual(suppliedUsername, auth.username);
    let passwordOk = false;
    try {
      const actual = crypto.scryptSync(String(password || ''), auth.passwordSalt, 32);
      const expected = Buffer.from(auth.passwordHash, 'hex');
      passwordOk = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    } catch {
      passwordOk = false;
    }
    return usernameOk && passwordOk;
  }

  rateLimited(ip) {
    const now = Date.now();
    const windowStart = now - 60_000;
    const list = (this.attempts.get(ip) || []).filter((time) => time > windowStart);
    this.attempts.set(ip, list);
    return list.length >= 12;
  }

  recordFailure(ip) {
    const list = this.attempts.get(ip) || [];
    list.push(Date.now());
    this.attempts.set(ip, list);
    if (this.attempts.size > 2000) {
      for (const [key, value] of this.attempts) {
        if (value.every((time) => time < Date.now() - 120_000)) this.attempts.delete(key);
      }
    }
  }

  clearFailures(ip) {
    this.attempts.delete(ip);
  }

  setCookieHeader(req) {
    const expiry = Date.now() + SESSION_TTL_SECONDS * 1000;
    const parts = [
      `${COOKIE_NAME}=${encodeURIComponent(this.sign(expiry))}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${SESSION_TTL_SECONDS}`,
    ];
    if (this.isSecure(req)) parts.push('Secure');
    return parts.join('; ');
  }

  clearCookieHeader() {
    return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
  }
}

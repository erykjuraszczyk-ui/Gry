'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');

const scrypt = promisify(crypto.scrypt);
const PASSWORD_KEY_LENGTH = 64;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 12;

function digest(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function safeEqual(left, right) {
  const a = Buffer.isBuffer(left) ? left : Buffer.from(left);
  const b = Buffer.isBuffer(right) ? right : Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function authError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

function validEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

async function derivePassword(password, salt) {
  return scrypt(password, salt, PASSWORD_KEY_LENGTH, {
    N: 1 << 14,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024
  });
}

function createAuthService(options = {}) {
  const storePath = options.storePath === null
    ? null
    : (options.storePath || process.env.GAME_AUTH_FILE || path.join(process.cwd(), '.data', 'kroniki-polki-auth.json'));
  const accounts = new Map();
  const emailIndex = new Map();
  const sessions = new Map();
  const attempts = new Map();
  let storeError = null;

  function persist() {
    if (!storePath) return true;
    try {
      const snapshot = {
        version: 1,
        savedAt: Date.now(),
        accounts: [...accounts.values()],
        sessions: [...sessions.entries()].map(([tokenHash, session]) => ({ tokenHash, ...session }))
      };
      const serialized = JSON.stringify(snapshot);
      if (Buffer.byteLength(serialized, 'utf8') > 2 * 1024 * 1024) {
        throw new Error('Magazyn kont przekroczył limit 2 MB.');
      }
      fs.mkdirSync(path.dirname(storePath), { recursive: true });
      const temporaryPath = storePath + '.' + process.pid + '.tmp';
      fs.writeFileSync(temporaryPath, serialized, { mode: 0o600 });
      fs.renameSync(temporaryPath, storePath);
      try { fs.chmodSync(storePath, 0o600); } catch {}
      storeError = null;
      return true;
    } catch (error) {
      storeError = error.message;
      process.stderr.write('Account store write failed: ' + error.message + '\n');
      return false;
    }
  }

  function restore() {
    if (!storePath || !fs.existsSync(storePath)) return;
    const stat = fs.statSync(storePath);
    if (!stat.isFile() || stat.size > 2 * 1024 * 1024) {
      throw new Error('Plik kont ma nieprawidłowy rozmiar.');
    }
    let parsed;
    try { parsed = JSON.parse(fs.readFileSync(storePath, 'utf8')); }
    catch { throw new Error('Nie można odczytać magazynu kont; plik nie został nadpisany.'); }
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.accounts) ||
        !Array.isArray(parsed.sessions) || parsed.accounts.length > 10_000 ||
        parsed.sessions.length > 50_000) {
      throw new Error('Nieobsługiwana lub nieprawidłowa struktura magazynu kont.');
    }

    for (const item of parsed.accounts) {
      if (!item || typeof item.id !== 'string' || typeof item.email !== 'string' ||
          !validEmail(item.email) || typeof item.name !== 'string' ||
          typeof item.passwordSalt !== 'string' || !/^[a-f0-9]{32}$/i.test(item.passwordSalt) ||
          typeof item.passwordHash !== 'string' || !/^[a-f0-9]{128}$/i.test(item.passwordHash) ||
          !Number.isFinite(item.createdAt) || emailIndex.has(item.email)) continue;
      const account = {
        id: item.id,
        email: item.email,
        name: cleanName(item.name) || 'Gracz',
        passwordSalt: item.passwordSalt,
        passwordHash: item.passwordHash,
        createdAt: item.createdAt
      };
      accounts.set(account.id, account);
      emailIndex.set(account.email, account.id);
    }

    const now = Date.now();
    for (const item of parsed.sessions) {
      if (!item || typeof item.tokenHash !== 'string' || !/^[a-f0-9]{64}$/i.test(item.tokenHash) ||
          typeof item.accountId !== 'string' || !accounts.has(item.accountId) ||
          !Number.isFinite(item.createdAt) || !Number.isFinite(item.expiresAt) ||
          item.expiresAt <= now) continue;
      sessions.set(item.tokenHash, {
        accountId: item.accountId,
        createdAt: item.createdAt,
        expiresAt: item.expiresAt
      });
    }
  }

  function checkRateLimit(ipAddress) {
    const key = String(ipAddress || 'unknown');
    const now = Date.now();
    if (attempts.size > 2000) {
      for (const [address, record] of attempts) {
        if (now - record.start >= RATE_WINDOW_MS) attempts.delete(address);
      }
    }
    const previous = attempts.get(key);
    if (!previous || now - previous.start >= RATE_WINDOW_MS) {
      attempts.set(key, { start: now, count: 1 });
      return;
    }
    previous.count += 1;
    if (previous.count > MAX_ATTEMPTS) {
      throw authError(429, 'rate_limited', 'Zbyt wiele prób. Spróbuj ponownie później.');
    }
  }

  function publicAccount(account) {
    return {
      id: account.id,
      email: account.email,
      name: account.name,
      createdAt: account.createdAt
    };
  }

  function persistOrThrow() {
    if (!persist()) throw authError(503, 'storage_unavailable', 'Nie można bezpiecznie zapisać danych konta.');
  }

  function createSession(account, saveImmediately = true) {
    const token = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    for (const [hash, session] of sessions) {
      if (session.expiresAt <= now) sessions.delete(hash);
    }
    sessions.set(digest(token), {
      accountId: account.id,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS
    });
    if (saveImmediately) {
      try { persistOrThrow(); }
      catch (error) {
        sessions.delete(digest(token));
        throw error;
      }
    }
    return { token, user: publicAccount(account), expiresAt: now + SESSION_TTL_MS };
  }

  restore();

  async function register(input = {}, ipAddress) {
    checkRateLimit(ipAddress);
    const email = normalizeEmail(input.email);
    const password = input.password;
    const name = cleanName(input.displayName || input.name);
    if (!validEmail(email)) throw authError(400, 'invalid_email', 'Podaj poprawny adres e-mail.');
    if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
      throw authError(400, 'invalid_password', 'Hasło musi mieć od 10 do 128 znaków.');
    }
    if (!name) throw authError(400, 'invalid_name', 'Nazwa gracza musi mieć od 1 do 24 znaków.');
    if (emailIndex.has(email)) throw authError(409, 'email_taken', 'Konto z tym adresem e-mail już istnieje.');

    const salt = crypto.randomBytes(16);
    const passwordHash = await derivePassword(password, salt);
    if (emailIndex.has(email)) throw authError(409, 'email_taken', 'Konto z tym adresem e-mail już istnieje.');
    const account = {
      id: crypto.randomUUID(),
      email,
      name,
      passwordSalt: salt.toString('hex'),
      passwordHash: passwordHash.toString('hex'),
      createdAt: Date.now()
    };
    accounts.set(account.id, account);
    emailIndex.set(email, account.id);
    let session;
    try {
      session = createSession(account, false);
      persistOrThrow();
      return session;
    } catch (error) {
      if (session) sessions.delete(digest(session.token));
      accounts.delete(account.id);
      emailIndex.delete(email);
      throw error;
    }
  }

  async function login(input = {}, ipAddress) {
    checkRateLimit(ipAddress);
    const email = normalizeEmail(input.email);
    const password = input.password;
    if (typeof password !== 'string' || password.length < 1 || password.length > 128) {
      throw authError(401, 'invalid_credentials', 'Nieprawidłowy e-mail lub hasło.');
    }
    const accountId = emailIndex.get(email);
    const account = accountId ? accounts.get(accountId) : null;
    const salt = account ? Buffer.from(account.passwordSalt, 'hex') : Buffer.alloc(16, 0x5a);
    const candidate = await derivePassword(password, salt);
    const expected = account ? Buffer.from(account.passwordHash, 'hex') : Buffer.alloc(PASSWORD_KEY_LENGTH);
    if (!account || !safeEqual(candidate, expected)) {
      throw authError(401, 'invalid_credentials', 'Nieprawidłowy e-mail lub hasło.');
    }
    return createSession(account);
  }

  function authenticate(token) {
    if (typeof token !== 'string' || token.length < 32 || token.length > 128) return null;
    const tokenHash = digest(token);
    const session = sessions.get(tokenHash);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      sessions.delete(tokenHash);
      persist();
      return null;
    }
    const account = accounts.get(session.accountId);
    return account ? publicAccount(account) : null;
  }

  function logout(token) {
    if (typeof token !== 'string' || token.length < 32 || token.length > 128) return false;
    const tokenHash = digest(token);
    const existing = sessions.get(tokenHash);
    if (!existing) return false;
    sessions.delete(tokenHash);
    if (!persist()) {
      sessions.set(tokenHash, existing);
      throw authError(503, 'storage_unavailable', 'Nie można bezpiecznie zapisać wylogowania.');
    }
    return true;
  }

  return {
    register,
    login,
    authenticate,
    logout,
    get accountCount() { return accounts.size; },
    get storageStatus() { return storePath ? (storeError ? 'degraded' : 'enabled') : 'disabled'; }
  };
}

module.exports = { createAuthService };

// 角匠后端：Pages Functions + D1。供应商 Key 永不上传，服务器只存账号/角色/生成记录/生成图。
const IMAGE_CAP = 4 * 1024 * 1024;        // 单图上限 4MB（前端先压缩）
const USER_QUOTA = 50 * 1024 * 1024;      // 每账号图片配额 50MB（D1 免费整库 500MB）
const CHUNK = 512 * 1024;
const SESSION_DAYS = 30;
const AUTH_BODY_CAP = 16 * 1024;          // auth 类请求体上限 16KB
const BODY_CAP = 12 * 1024 * 1024;        // 其它接口上限 12MB（图片 base64 需要大 body）
const DUMMY_SALT = '0'.repeat(32);        // 防枚举：用户不存在时也跑同等 pbkdf2
const DUMMY_HASH = '0'.repeat(64);
const CLEAR_COOKIE = 'actor_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
};
let schemaReady = false;

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SECURITY_HEADERS, ...extra } });
const err = (msg, status = 400) => json({ error: msg }, status);
// 可安全透传给客户端的已知错误（其余异常统一 500，不泄露 e.message）
const httpError = (status, msg) => Object.assign(new Error(msg), { status, expose: true });
const uid = () => crypto.randomUUID();
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const hex = (buf) => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
async function sha256(s) { return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); }
async function pbkdf2(password, saltHex) {
  const salt = Uint8Array.from(saltHex.match(/../g).map(h => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 60000, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ---------- 邮箱 / 密码策略 ----------
function normalizeEmail(v) { return typeof v === 'string' ? v.trim().toLowerCase() : ''; }
function validEmail(em) {
  if (!em || em.length > 254) return false;
  const parts = em.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64) return false;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!domain || domain.length > 253 || !domain.includes('.')) return false;
  const labels = domain.split('.');
  for (const label of labels) {
    if (!label || label.length > 63) return false;
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)) return false;
  }
  const tld = labels[labels.length - 1];
  return /^[a-z]{2,}$/.test(tld) || /^xn--[a-z0-9-]+$/.test(tld);
}
const WEAK_PASSWORDS = new Set([
  '1234567890', '12345678901', '0123456789', '9876543210', '1231231231',
  '1111111111', '0000000000', 'password123', 'password1234', 'passw0rd123',
  'qwerty123', 'qwerty1234', 'qwerty12345', 'qwertyuiop', 'abc123456',
  'abcd123456', 'abcdefghij', 'a123456789', '123456789a', '1q2w3e4r5t',
  'qazwsxedc1', 'asdfghjkl1', 'zxcvbnm123', 'iloveyou123', 'letmein1234',
  'admin12345', 'welcome123', 'monkey1234', 'dragon1234', 'football123',
  'baseball123', 'sunshine123', 'princess123', 'changeme123', 'secret12345',
  'woaini1234', '5201314520',
]);
// 仅注册/改密/重置适用；返回错误文案或 null。登录不走这里（存量 8 位密码可登）。
function newPasswordError(password, email) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128)
    return '密码需为 10-128 位';
  const chars = [...password];
  if (chars.every(c => c === chars[0])) return '密码不能全部是同一个字符';
  if (WEAK_PASSWORDS.has(password.toLowerCase())) return '密码太常见，请换一个更难猜的密码';
  const local = String(email || '').split('@')[0];
  if (local.length >= 3 && password.toLowerCase().includes(local))
    return '密码不能包含邮箱名称';
  return null;
}
// 校验已有密码（登录/改密/删号等）：只要求非空且 <=128；不合法也跑 dummy 保持时序一致
async function verifyPassword(userRow, password) {
  const okShape = typeof password === 'string' && password.length >= 1 && password.length <= 128;
  const hash = await pbkdf2(okShape ? password : 'dummy-password', userRow?.salt || DUMMY_SALT);
  return !!(okShape && userRow && timingSafeEqual(hash, userRow.pass_hash));
}

// ---------- 恢复码 ----------
function newRecoveryCode() {
  const h = hex(crypto.getRandomValues(new Uint8Array(8)).buffer).toUpperCase();
  return `JJ-${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}`;
}
// 规范化：去分隔符/空格、转大写、去掉 JJ 前缀，得到 16 位 hex；不合法返回 ''
function normalizeRecoveryCode(v) {
  if (typeof v !== 'string') return '';
  let s = v.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.startsWith('JJ') && s.length === 18) s = s.slice(2);
  return /^[0-9A-F]{16}$/.test(s) ? s : '';
}
// 只存 sha256(userId + 规范化恢复码)，明文仅在生成时返回一次
const recoveryHash = (userId, normalizedCode) => sha256(userId + normalizedCode);

// ---------- 限流（auth_attempts） ----------
const clientIp = (req) => (req.headers.get('cf-connecting-ip') || '').trim().slice(0, 128) || 'unknown';
const attemptKey = (ip, email, action) => sha256(`${ip}\n${email}\n${action}`);
const remainingMinutes = (until, now) => Math.max(1, Math.ceil((until - now) / 60000));
function tooMany(until, now) {
  const mins = remainingMinutes(until, now);
  return json({ error: `尝试次数过多，请 ${mins} 分钟后再试`, retryAfterMinutes: mins },
    429, { 'retry-after': String(Math.max(1, Math.ceil((until - now) / 1000))) });
}
async function getAttempt(db, key) {
  return db.prepare('SELECT * FROM auth_attempts WHERE key=?').bind(key).first();
}
// 原子计数：窗口过期则重置为 1，否则 +1；达到阈值时 locked_until=now+lockMs
async function incrementAttempt(db, key, action, windowMs, threshold, lockMs) {
  const now = Date.now();
  await db.prepare(`INSERT INTO auth_attempts (key,action,count,window_start,locked_until,updated_at) VALUES (?,?,1,?,?,?)
    ON CONFLICT(key) DO UPDATE SET
      count=CASE WHEN ?-window_start>=? THEN 1 ELSE count+1 END,
      locked_until=CASE WHEN (CASE WHEN ?-window_start>=? THEN 1 ELSE count+1 END)>=? THEN ? ELSE 0 END,
      window_start=CASE WHEN ?-window_start>=? THEN ? ELSE window_start END,
      updated_at=?`)
    .bind(key, action, now, threshold <= 1 ? now + lockMs : 0, now,
      now, windowMs,
      now, windowMs, threshold, now + lockMs,
      now, windowMs, now,
      now).run();
  return getAttempt(db, key);
}
const clearAttempts = (db, key) => db.prepare('DELETE FROM auth_attempts WHERE key=?').bind(key).run();

// ---------- Schema ----------
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch([
    'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL, salt TEXT NOT NULL, recovery_hash TEXT, created_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS characters (user_id TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, share_token TEXT UNIQUE, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, id))',
    'CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, char_id TEXT, mime TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS image_chunks (image_id TEXT NOT NULL, idx INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (image_id, idx))',
    'CREATE TABLE IF NOT EXISTS generations (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, char_id TEXT, kind TEXT NOT NULL, model TEXT, prompt TEXT, image_id TEXT, created_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS auth_attempts (key TEXT PRIMARY KEY, action TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, window_start INTEGER NOT NULL, locked_until INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)',
    'CREATE INDEX IF NOT EXISTS idx_attempts_updated ON auth_attempts(updated_at)',
  ].map(s => db.prepare(s)));
  // 存量库补 recovery_hash 列（新库建表已含此列，PRAGMA 检查后跳过）
  const cols = await db.prepare('PRAGMA table_info(users)').all();
  if (!cols.results.some(r => r.name === 'recovery_hash')) {
    try { await db.prepare('ALTER TABLE users ADD COLUMN recovery_hash TEXT').run(); }
    catch (e) { if (!/duplicate column/i.test(e.message || '')) throw e; }
  }
  schemaReady = true;
}

// ---------- 会话 ----------
function cookieToken(req) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)actor_session=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}
async function currentUser(db, req) {
  const token = cookieToken(req);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await db.prepare(
    'SELECT s.token_hash, s.expires_at, u.id, u.email FROM sessions s LEFT JOIN users u ON u.id=s.user_id WHERE s.token_hash=?')
    .bind(tokenHash).first();
  if (!row) return null;
  if (!row.id || row.expires_at <= Date.now()) {   // 过期/孤儿会话顺手清理
    await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(tokenHash).run();
    return null;
  }
  return { id: row.id, email: row.email, sessionExpiresAt: row.expires_at };
}
async function startSession(db, userId) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
  const tokenHash = await sha256(token);
  const expiresAt = Date.now() + SESSION_DAYS * 864e5;
  await db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)')
    .bind(tokenHash, userId, expiresAt).run();
  return {
    tokenHash, expiresAt,
    cookie: `actor_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`,
  };
}
const revokeAllSessions = (db, userId) =>
  db.prepare('DELETE FROM sessions WHERE user_id=?').bind(userId).run();

// ---------- 请求守卫 ----------
function checkOrigin(req, url) {
  if (req.method === 'GET') return;
  if ((req.headers.get('sec-fetch-site') || '').toLowerCase() === 'cross-site')
    throw httpError(403, '请求来源不合法');
  const origin = req.headers.get('origin');
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch { /* 非法 Origin 按不符处理 */ }
    if (!host || host !== url.host) throw httpError(403, '请求来源不合法');
  }
}
async function readJsonBody(req, cap) {
  if (req.method === 'GET' || req.method === 'HEAD') return {};
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > cap) throw httpError(413, '请求体过大');
  const text = await req.text();
  if (new TextEncoder().encode(text).length > cap) throw httpError(413, '请求体过大');
  if (!text.trim()) return {};
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw httpError(400, '请求体不是合法 JSON'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw httpError(400, '请求体不合法');
  return parsed;
}

// 角色 JSON 清洗：绝不存供应商 Key / 大图 data URL
function cleanCharacter(c) {
  if (!c || typeof c !== 'object' || !c.id || !c.name) return null;
  const s = JSON.stringify(c, (k, v) => {
    if (/api_?key|password|secret|token/i.test(k)) return undefined;
    if (typeof v === 'string' && v.startsWith('data:image/') && v.length > 4096) return undefined;
    if (typeof v === 'string' && v.startsWith('idb://')) return undefined;
    return v;
  });
  if (s.length > 200 * 1024) return null;
  return s;
}
async function upsertCharacter(db, userId, c) {
  const data = cleanCharacter(c);
  if (!data) return false;
  await db.prepare(`INSERT INTO characters (user_id,id,data,updated_at) VALUES (?,?,?,?)
    ON CONFLICT(user_id,id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at`)
    .bind(userId, String(c.id), data, Number(c.updatedAt) || Date.now()).run();
  return true;
}
async function storeImage(db, userId, charId, dataUrl) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) throw httpError(413, '只支持 PNG/JPEG/WebP 图片数据');
  const bin = atob(m[2]);
  if (bin.length > IMAGE_CAP) throw httpError(413, `图片 ${(bin.length/1048576).toFixed(1)}MB 超过单图上限 4MB，请压缩后重试`);
  const used = await db.prepare('SELECT COALESCE(SUM(size),0) AS n FROM images WHERE user_id=?').bind(userId).first();
  if ((used?.n || 0) + bin.length > USER_QUOTA) throw httpError(413, '云端图片配额已满（每账号 50MB），删除旧图或下载备份后重试');
  const id = uid();
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stmts = [db.prepare('INSERT INTO images (id,user_id,char_id,mime,size,created_at) VALUES (?,?,?,?,?,?)')
    .bind(id, userId, charId || null, m[1], bin.length, Date.now())];
  for (let i = 0, idx = 0; i < bytes.length; i += CHUNK, idx++)
    stmts.push(db.prepare('INSERT INTO image_chunks (image_id,idx,data) VALUES (?,?,?)')
      .bind(id, idx, bytes.slice(i, i + CHUNK)));
  await db.batch(stmts);
  return { id, url: `/api/images/${id}`, size: bin.length };
}

export async function onRequest(ctx) {
  const { request, env } = ctx;
  const db = env.DB;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '');
  const seg = path.split('/').filter(Boolean);
  const method = request.method;

  try {
    checkOrigin(request, url);
    const body = await readJsonBody(request, seg[0] === 'auth' ? AUTH_BODY_CAP : BODY_CAP);
    if (!db) return err('后端数据库未绑定', 503);
    await ensureSchema(db);
    const ip = clientIp(request);

    // ---- 公开分享（只读）----
    if (method === 'GET' && seg[0] === 'share' && seg[1]) {
      const row = await db.prepare('SELECT data FROM characters WHERE share_token=?').bind(seg[1]).first();
      if (!row) return err('分享链接不存在或已取消', 404);
      return json({ character: JSON.parse(row.data) });
    }
    // ---- 图片回显：本人，或所属角色已公开分享 ----
    if (method === 'GET' && seg[0] === 'images' && seg[1]) {
      const img = await db.prepare('SELECT * FROM images WHERE id=?').bind(seg[1]).first();
      if (!img) return err('图片不存在', 404);
      const user = await currentUser(db, request);
      let allowed = user && user.id === img.user_id;
      if (!allowed && img.char_id) {
        const shared = await db.prepare('SELECT 1 AS x FROM characters WHERE user_id=? AND id=? AND share_token IS NOT NULL')
          .bind(img.user_id, img.char_id).first();
        allowed = !!shared;
      }
      if (!allowed) return err('无权查看这张图片', 403);
      const chunks = await db.prepare('SELECT data FROM image_chunks WHERE image_id=? ORDER BY idx').bind(seg[1]).all();
      const out = new Uint8Array(img.size);
      let off = 0;
      for (const c of chunks.results) { const b = new Uint8Array(c.data); out.set(b, off); off += b.length; }
      return new Response(out, { headers: { 'content-type': img.mime, 'cache-control': 'private, max-age=86400', ...SECURITY_HEADERS } });
    }
    // ---- 账号：注册 ----
    if (method === 'POST' && seg[0] === 'auth' && seg[1] === 'register') {
      // 同 IP 每小时最多 10 次注册尝试（只计尝试次数，成功不清除，避免刷号）
      const key = await attemptKey(ip, '', 'register');
      const attempt = await incrementAttempt(db, key, 'register', 3600e3, 1e9, 0);
      if (attempt.count > 10) return tooMany(attempt.window_start + 3600e3, Date.now());
      const em = normalizeEmail(body.email);
      if (!validEmail(em)) return err('邮箱格式不对');
      const pwErr = newPasswordError(body.password, em);
      if (pwErr) return err(pwErr);
      const exist = await db.prepare('SELECT id FROM users WHERE email=?').bind(em).first();
      if (exist) return err('这个邮箱已注册，请直接登录', 409);
      const id = uid();
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
      const recoveryCode = newRecoveryCode();
      try {
        await db.prepare('INSERT INTO users (id,email,pass_hash,salt,recovery_hash,created_at) VALUES (?,?,?,?,?,?)')
          .bind(id, em, await pbkdf2(body.password, salt), salt,
            await recoveryHash(id, normalizeRecoveryCode(recoveryCode)), Date.now()).run();
      } catch (e) {
        if (/unique/i.test(e.message || '')) return err('这个邮箱已注册，请直接登录', 409); // 并发竞态
        throw e;
      }
      const session = await startSession(db, id);
      return json({ user: { id, email: em }, recoveryCode }, 201, { 'set-cookie': session.cookie });
    }
    // ---- 账号：登录 ----
    if (method === 'POST' && seg[0] === 'auth' && seg[1] === 'login') {
      const em = normalizeEmail(body.email);
      if (!validEmail(em)) return err('邮箱格式不对');
      if (typeof body.password !== 'string' || !body.password || body.password.length > 128)
        return err('密码不能为空且不超过 128 位');
      const key = await attemptKey(ip, em, 'login');
      const attempt = await getAttempt(db, key);
      if (attempt && attempt.locked_until > Date.now()) return tooMany(attempt.locked_until, Date.now());
      const u = await db.prepare('SELECT * FROM users WHERE email=?').bind(em).first();
      if (!(await verifyPassword(u, body.password))) {   // 不存在也跑 dummy pbkdf2，文案统一
        await incrementAttempt(db, key, 'login', 15 * 60e3, 8, 15 * 60e3);
        return err('邮箱或密码不对', 401);
      }
      await clearAttempts(db, key);
      const session = await startSession(db, u.id);
      return json({ user: { id: u.id, email: u.email } }, 200, { 'set-cookie': session.cookie });
    }
    // ---- 账号：恢复码重置密码 ----
    if (method === 'POST' && seg[0] === 'auth' && seg[1] === 'reset') {
      const em = normalizeEmail(body.email);
      const pwErr = newPasswordError(body.newPassword, em);
      if (pwErr) return err(pwErr);
      const key = await attemptKey(ip, em, 'reset');
      const attempt = await getAttempt(db, key);
      if (attempt && attempt.locked_until > Date.now()) return tooMany(attempt.locked_until, Date.now());
      const u = validEmail(em)
        ? await db.prepare('SELECT * FROM users WHERE email=?').bind(em).first() : null;
      const code = normalizeRecoveryCode(body.recoveryCode);
      const computed = await recoveryHash(u?.id || 'dummy', code);
      const ok = !!(u && u.recovery_hash && code && timingSafeEqual(computed, u.recovery_hash));
      if (!ok) {   // 失败统一文案防枚举，并跑 dummy pbkdf2 对齐时序
        await pbkdf2(body.newPassword, DUMMY_SALT);
        await incrementAttempt(db, key, 'reset', 30 * 60e3, 5, 30 * 60e3);
        return err('邮箱或恢复码不正确', 401);
      }
      await clearAttempts(db, key);
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
      const recoveryCode = newRecoveryCode();   // 轮换恢复码，旧码作废
      const upd = await db.prepare('UPDATE users SET pass_hash=?, salt=?, recovery_hash=? WHERE id=? AND recovery_hash=?')
        .bind(await pbkdf2(body.newPassword, salt), salt,
          await recoveryHash(u.id, normalizeRecoveryCode(recoveryCode)), u.id, u.recovery_hash).run();
      if (upd?.meta && upd.meta.changes === 0) return err('邮箱或恢复码不正确', 401); // 并发已轮换
      await revokeAllSessions(db, u.id);        // 吊销全部旧会话
      const session = await startSession(db, u.id);
      return json({ user: { id: u.id, email: u.email }, recoveryCode }, 200, { 'set-cookie': session.cookie });
    }
    if (method === 'POST' && seg[0] === 'auth' && seg[1] === 'logout') {
      const token = cookieToken(request);
      if (token) await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(token)).run();
      return json({ ok: true }, 200, { 'set-cookie': CLEAR_COOKIE });
    }
    const user = await currentUser(db, request);
    if (method === 'GET' && seg[0] === 'auth' && seg[1] === 'me') {
      // 低频清理：过期会话与陈旧限流计数（各上限 100 行）
      const now = Date.now();
      await db.prepare('DELETE FROM sessions WHERE token_hash IN (SELECT token_hash FROM sessions WHERE expires_at<=? LIMIT 100)').bind(now).run();
      await db.prepare('DELETE FROM auth_attempts WHERE key IN (SELECT key FROM auth_attempts WHERE locked_until<=? AND updated_at<? LIMIT 100)').bind(now, now - 2 * 3600e3).run();
      return json({ user: user ? { id: user.id, email: user.email } : null,
        sessionExpiresAt: user ? user.sessionExpiresAt : null,
        limits: { imageCapMB: 4, userQuotaMB: 50 } });
    }
    if (!user) return err('请先登录', 401);

    // ---- 登录后账号操作 ----
    if (method === 'POST' && seg[0] === 'auth' &&
        ['change-password', 'recovery-code', 'logout-all', 'delete-account'].includes(seg[1])) {
      if (seg[1] === 'logout-all') {
        await revokeAllSessions(db, user.id);
        return json({ ok: true }, 200, { 'set-cookie': CLEAR_COOKIE });
      }
      const u = await db.prepare('SELECT * FROM users WHERE id=?').bind(user.id).first();
      if (seg[1] === 'change-password') {
        const pwErr = newPasswordError(body.newPassword, user.email);
        if (pwErr) return err(pwErr);
        if (!(await verifyPassword(u, body.currentPassword))) return err('当前密码不正确', 401);
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
        await db.prepare('UPDATE users SET pass_hash=?, salt=? WHERE id=?')
          .bind(await pbkdf2(body.newPassword, salt), salt, user.id).run();
        const session = await startSession(db, user.id);   // 轮换当前会话
        await db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?')
          .bind(user.id, session.tokenHash).run();          // 吊销其他会话
        return json({ ok: true, user: { id: user.id, email: user.email } }, 200, { 'set-cookie': session.cookie });
      }
      if (!(await verifyPassword(u, body.password))) return err('密码不正确', 401);
      if (seg[1] === 'recovery-code') {
        const recoveryCode = newRecoveryCode();
        await db.prepare('UPDATE users SET recovery_hash=? WHERE id=?')
          .bind(await recoveryHash(user.id, normalizeRecoveryCode(recoveryCode)), user.id).run();
        return json({ recoveryCode });
      }
      // delete-account：连同全部云端数据一起删除
      await db.batch([
        db.prepare('DELETE FROM image_chunks WHERE image_id IN (SELECT id FROM images WHERE user_id=?)').bind(user.id),
        db.prepare('DELETE FROM images WHERE user_id=?').bind(user.id),
        db.prepare('DELETE FROM generations WHERE user_id=?').bind(user.id),
        db.prepare('DELETE FROM characters WHERE user_id=?').bind(user.id),
        db.prepare('DELETE FROM sessions WHERE user_id=?').bind(user.id),
        db.prepare('DELETE FROM users WHERE id=?').bind(user.id),
      ]);
      return json({ ok: true }, 200, { 'set-cookie': CLEAR_COOKIE });
    }

    // ---- 云端角色 ----
    if (method === 'GET' && seg[0] === 'characters' && !seg[1]) {
      const rows = await db.prepare('SELECT data, share_token FROM characters WHERE user_id=? ORDER BY updated_at DESC').bind(user.id).all();
      return json({ characters: rows.results.map(r => ({ ...JSON.parse(r.data), _shared: !!r.share_token })) });
    }
    if (method === 'POST' && seg[0] === 'characters' && seg[1] === 'sync') {
      const { characters } = body;
      if (!Array.isArray(characters) || characters.length > 200) return err('角色列表不合法（最多 200 个）');
      let saved = 0;
      for (const c of characters) if (await upsertCharacter(db, user.id, c)) saved++;
      return json({ saved });
    }
    if (seg[0] === 'characters' && seg[1]) {
      const charId = decodeURIComponent(seg[1]);
      if (method === 'PUT') {
        const { character } = body;
        if (!character || String(character.id) !== charId) return err('角色数据不合法');
        if (!(await upsertCharacter(db, user.id, character))) return err('角色数据过大或不合法');
        return json({ ok: true });
      }
      if (method === 'DELETE' && !seg[2]) {
        await db.prepare('DELETE FROM characters WHERE user_id=? AND id=?').bind(user.id, charId).run();
        return json({ ok: true });
      }
      if (method === 'POST' && seg[2] === 'share') {
        const row = await db.prepare('SELECT share_token FROM characters WHERE user_id=? AND id=?').bind(user.id, charId).first();
        if (!row) return err('角色还没同步到云端，先同步再分享', 404);
        let token = row.share_token;
        if (!token) {
          token = hex(crypto.getRandomValues(new Uint8Array(18)).buffer);
          await db.prepare('UPDATE characters SET share_token=? WHERE user_id=? AND id=?').bind(token, user.id, charId).run();
        }
        return json({ shareToken: token, url: `/?share=${token}` });
      }
      if (method === 'DELETE' && seg[2] === 'share') {
        await db.prepare('UPDATE characters SET share_token=NULL WHERE user_id=? AND id=?').bind(user.id, charId).run();
        return json({ ok: true });
      }
    }
    // ---- 图片上传 / 生成记录 ----
    if (method === 'POST' && seg[0] === 'images') {
      const { charId, dataUrl } = body;
      try { return json(await storeImage(db, user.id, charId, dataUrl), 201); }
      catch (e) { if (e.expose) return err(e.message, e.status); throw e; }
    }
    if (method === 'POST' && seg[0] === 'generations') {
      const { charId, kind, model, prompt, dataUrl } = body;
      let image = null;
      if (dataUrl) {
        try { image = await storeImage(db, user.id, charId, dataUrl); }
        catch (e) { if (e.expose) return err(e.message, e.status); throw e; }
      }
      const id = uid();
      await db.prepare('INSERT INTO generations (id,user_id,char_id,kind,model,prompt,image_id,created_at) VALUES (?,?,?,?,?,?,?,?)')
        .bind(id, user.id, charId || null, String(kind || 'image').slice(0, 32),
          String(model || '').slice(0, 128), String(prompt || '').slice(0, 4000), image?.id || null, Date.now()).run();
      return json({ id, image }, 201);
    }
    if (method === 'GET' && seg[0] === 'generations') {
      const rows = await db.prepare('SELECT id,char_id,kind,model,prompt,image_id,created_at FROM generations WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
      const used = await db.prepare('SELECT COALESCE(SUM(size),0) AS n FROM images WHERE user_id=?').bind(user.id).first();
      return json({ generations: rows.results, imageUsedBytes: used?.n || 0, imageQuotaBytes: USER_QUOTA });
    }
    return err('接口不存在', 404);
  } catch (e) {
    if (e && e.expose && e.status) return err(e.message, e.status);
    console.error('api error', e);
    return err('服务器错误，请稍后重试', 500);
  }
}

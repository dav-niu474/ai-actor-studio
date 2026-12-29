// 角匠后端：Pages Functions + D1。供应商 Key 永不上传，服务器只存账号/角色/生成记录/生成图。
const IMAGE_CAP = 4 * 1024 * 1024;        // 单图上限 4MB（前端先压缩）
const USER_QUOTA = 50 * 1024 * 1024;      // 每账号图片配额 50MB（D1 免费整库 500MB）
const CHUNK = 512 * 1024;
const SESSION_DAYS = 30;
let schemaReady = false;

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
const err = (msg, status = 400) => json({ error: msg }, status);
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
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch([
    'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS characters (user_id TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, share_token TEXT UNIQUE, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, id))',
    'CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, char_id TEXT, mime TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS image_chunks (image_id TEXT NOT NULL, idx INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (image_id, idx))',
    'CREATE TABLE IF NOT EXISTS generations (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, char_id TEXT, kind TEXT NOT NULL, model TEXT, prompt TEXT, image_id TEXT, created_at INTEGER NOT NULL)',
  ].map(s => db.prepare(s)));
  schemaReady = true;
}
function cookieToken(req) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)actor_session=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}
async function currentUser(db, req) {
  const token = cookieToken(req);
  if (!token) return null;
  const row = await db.prepare(
    'SELECT u.id, u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?')
    .bind(await sha256(token), Date.now()).first();
  return row || null;
}
async function startSession(db, userId) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
  await db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)')
    .bind(await sha256(token), userId, Date.now() + SESSION_DAYS * 864e5).run();
  return `actor_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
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
  if (!m) throw new Error('只支持 PNG/JPEG/WebP 图片数据');
  const bin = atob(m[2]);
  if (bin.length > IMAGE_CAP) throw new Error(`图片 ${(bin.length/1048576).toFixed(1)}MB 超过单图上限 4MB，请压缩后重试`);
  const used = await db.prepare('SELECT COALESCE(SUM(size),0) AS n FROM images WHERE user_id=?').bind(userId).first();
  if ((used?.n || 0) + bin.length > USER_QUOTA) throw new Error('云端图片配额已满（每账号 50MB），删除旧图或下载备份后重试');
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
  if (!db) return err('后端数据库未绑定', 503);
  await ensureSchema(db);
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '');
  const seg = path.split('/').filter(Boolean);
  const method = request.method;
  const body = async () => { try { return await request.json(); } catch { return {}; } };

  try {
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
      return new Response(out, { headers: { 'content-type': img.mime, 'cache-control': 'private, max-age=86400' } });
    }
    // ---- 账号 ----
    if (method === 'POST' && seg[0] === 'auth' && (seg[1] === 'register' || seg[1] === 'login')) {
      const { email, password } = await body();
      const em = String(email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return err('邮箱格式不对');
      if (!password || String(password).length < 8) return err('密码至少 8 位');
      if (seg[1] === 'register') {
        const exist = await db.prepare('SELECT id FROM users WHERE email=?').bind(em).first();
        if (exist) return err('这个邮箱已注册，请直接登录', 409);
        const id = uid();
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
        await db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)')
          .bind(id, em, await pbkdf2(String(password), salt), salt, Date.now()).run();
        return json({ user: { id, email: em } }, 201, { 'set-cookie': await startSession(db, id) });
      }
      const u = await db.prepare('SELECT * FROM users WHERE email=?').bind(em).first();
      if (!u || !timingSafeEqual(await pbkdf2(String(password), u.salt), u.pass_hash))
        return err('邮箱或密码不对', 401);
      return json({ user: { id: u.id, email: u.email } }, 200, { 'set-cookie': await startSession(db, u.id) });
    }
    if (method === 'POST' && seg[0] === 'auth' && seg[1] === 'logout') {
      const token = cookieToken(request);
      if (token) await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(token)).run();
      return json({ ok: true }, 200, { 'set-cookie': 'actor_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
    }
    const user = await currentUser(db, request);
    if (method === 'GET' && seg[0] === 'auth' && seg[1] === 'me')
      return json({ user: user ? { id: user.id, email: user.email } : null,
        limits: { imageCapMB: 4, userQuotaMB: 50 } });
    if (!user) return err('请先登录', 401);

    // ---- 云端角色 ----
    if (method === 'GET' && seg[0] === 'characters' && !seg[1]) {
      const rows = await db.prepare('SELECT data, share_token FROM characters WHERE user_id=? ORDER BY updated_at DESC').bind(user.id).all();
      return json({ characters: rows.results.map(r => ({ ...JSON.parse(r.data), _shared: !!r.share_token })) });
    }
    if (method === 'POST' && seg[0] === 'characters' && seg[1] === 'sync') {
      const { characters } = await body();
      if (!Array.isArray(characters) || characters.length > 200) return err('角色列表不合法（最多 200 个）');
      let saved = 0;
      for (const c of characters) if (await upsertCharacter(db, user.id, c)) saved++;
      return json({ saved });
    }
    if (seg[0] === 'characters' && seg[1]) {
      const charId = decodeURIComponent(seg[1]);
      if (method === 'PUT') {
        const { character } = await body();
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
      const { charId, dataUrl } = await body();
      try { return json(await storeImage(db, user.id, charId, dataUrl), 201); }
      catch (e) { return err(e.message, 413); }
    }
    if (method === 'POST' && seg[0] === 'generations') {
      const { charId, kind, model, prompt, dataUrl } = await body();
      let image = null;
      if (dataUrl) {
        try { image = await storeImage(db, user.id, charId, dataUrl); }
        catch (e) { return err(e.message, 413); }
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
    return err(`服务器错误：${e.message || e}`, 500);
  }
}

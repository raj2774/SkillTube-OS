// A stand-in for AI Studio Cloud (Supabase Storage and Supabase Auth REST APIs), kept in memory.
//   node tests/mock-storage.js 8791
// Point the app at it with SUPABASE_URL=http://127.0.0.1:8791 SUPABASE_SERVICE_ROLE_KEY=test-service-key
// It answers the way Supabase does, including storage duplicates as HTTP 400 with statusCode "409" and auth
// errors as { code, error_code, msg }, and adds a little random delay so two servers saving at once collide.
// Sign-up answers the way Cloud does with email confirmation off (the new user is signed in straight away);
// /_auth_mode?confirm=on makes it ask for the email to be confirmed first.
// Test helpers: /_files, /_users, /_log, /_reset, /_auth_mode?email=off&minlen=10&legacy=1&confirm=on
import http from 'node:http';
import { randomUUID, randomBytes } from 'node:crypto';

const PORT = Number(process.argv[2]) || 8791;
const KEY = process.env.MOCK_STORAGE_KEY || 'test-service-key';
const DELAY = Number(process.env.MOCK_STORAGE_DELAY ?? 15);
const buckets = new Map(); // id -> Map(path -> { body: Buffer, type, at })
const log = [];
const users = new Map(); // id -> { id, email, password, confirmed, at }
const sessions = new Map(); // access token -> user id
const mode = { email: true, minlen: 6, legacy: false, confirm: false };
const resetAuth = () => { users.clear(); sessions.clear(); Object.assign(mode, { email: true, minlen: 6, legacy: false, confirm: false }); };

const send = (res, status, obj, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(obj)); };
const fail = (res, code, error, message, status = 400) => send(res, status, { statusCode: String(code), error, message });
const wait = () => new Promise((r) => setTimeout(r, DELAY ? Math.random() * DELAY : 0));

function entries(bucket, prefix) {
  const files = buckets.get(bucket);
  const dir = prefix ? prefix.replace(/\/+$/, '') + '/' : '';
  const seen = new Map();
  for (const [p, f] of files) {
    if (!p.startsWith(dir)) continue;
    const rest = p.slice(dir.length);
    const i = rest.indexOf('/');
    if (i >= 0) { const name = rest.slice(0, i); if (!seen.has(name)) seen.set(name, { name, id: null, updated_at: null, created_at: null, last_accessed_at: null, metadata: null }); continue; }
    seen.set(rest, { name: rest, id: 'id-' + Buffer.from(p).toString('hex').slice(0, 24), updated_at: f.at, created_at: f.at, last_accessed_at: f.at, metadata: { size: f.body.length, mimetype: f.type } });
  }
  return [...seen.values()];
}

/* ---------- Supabase Auth (GoTrue) ---------- */
const pub = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.confirmed ? u.at : null, confirmed_at: u.confirmed ? u.at : null, created_at: u.at, updated_at: u.at, app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, identities: [{ identity_id: 'idn-' + u.id, id: u.id, user_id: u.id, provider: 'email' }] });
const byEmail = (email) => [...users.values()].find((u) => u.email === String(email || '').trim().toLowerCase());
function authFail(res, status, code, msg) {
  if (mode.legacy && status === 400 && (code === 'invalid_credentials' || code === 'email_not_confirmed')) return send(res, 400, { error: 'invalid_grant', error_description: msg });
  return send(res, status, { code: status, error_code: code, msg });
}
const weak = (pw) => (String(pw || '').length < mode.minlen ? `Password should be at least ${mode.minlen} characters.` : '');

async function authRoute(req, res, rest, url, body) {
  if (req.headers.apikey !== KEY) return send(res, 401, { message: 'Invalid API key', hint: 'Double check your Supabase `anon` or `service_role` API key.' });
  await wait();
  let b = {}; try { b = JSON.parse(body.toString('utf8') || '{}'); } catch { /* empty */ }
  const route = rest.split('?')[0];
  const admin = route === 'admin/users' || route.startsWith('admin/users/');
  if (admin && !KEY.startsWith('sb_') && req.headers.authorization !== 'Bearer ' + KEY) return authFail(res, 403, 'not_admin', 'User not allowed');

  if (route === 'admin/users' && req.method === 'POST') {
    const email = String(b.email || '').trim().toLowerCase();
    if (!email) return authFail(res, 400, 'validation_failed', 'Unable to validate email address: invalid format');
    if (byEmail(email)) return authFail(res, 422, 'email_exists', 'A user with this email address has already been registered');
    const w = weak(b.password); if (w) return authFail(res, 422, 'weak_password', w);
    const u = { id: randomUUID(), email, password: String(b.password || ''), confirmed: !!b.email_confirm, at: new Date().toISOString() };
    users.set(u.id, u);
    return send(res, 200, pub(u));
  }
  if (route === 'admin/users' && req.method === 'GET') {
    const page = Number(url.searchParams.get('page')) || 1; const per = Number(url.searchParams.get('per_page')) || 50;
    const all = [...users.values()];
    return send(res, 200, { users: all.slice((page - 1) * per, page * per).map(pub), aud: 'authenticated' });
  }
  if (route.startsWith('admin/users/')) {
    const u = users.get(decodeURIComponent(route.slice('admin/users/'.length)));
    if (!u) return authFail(res, 404, 'user_not_found', 'User not found');
    if (req.method === 'PUT') {
      if (b.password !== undefined) { const w = weak(b.password); if (w) return authFail(res, 422, 'weak_password', w); u.password = String(b.password); }
      if (b.email_confirm) u.confirmed = true;
      return send(res, 200, pub(u));
    }
    if (req.method === 'DELETE') { users.delete(u.id); for (const [t, id] of sessions) if (id === u.id) sessions.delete(t); return send(res, 200, {}); }
  }
  if (route === 'signup' && req.method === 'POST') {
    if (!mode.email) return authFail(res, 400, 'email_provider_disabled', 'Email signups are disabled');
    const email = String(b.email || '').trim().toLowerCase();
    if (!email) return authFail(res, 400, 'validation_failed', 'Unable to validate email address: invalid format');
    const w = weak(b.password); if (w) return authFail(res, 422, 'weak_password', w);
    const have = byEmail(email);
    if (have && !mode.confirm) return authFail(res, 422, 'user_already_exists', 'User already registered');
    // With confirmation on, Supabase hides a confirmed user behind a made up one with no identities, and
    // sends an unconfirmed one its email again.
    if (have && have.confirmed) return send(res, 200, { ...pub({ ...have, id: randomUUID(), confirmed: false }), identities: [] });
    if (have) return send(res, 200, pub(have));
    const u = { id: randomUUID(), email, password: String(b.password || ''), confirmed: !mode.confirm, at: new Date().toISOString() };
    users.set(u.id, u);
    if (mode.confirm) return send(res, 200, pub(u));
    const t = 'at-' + randomBytes(12).toString('hex');
    sessions.set(t, u.id);
    return send(res, 200, { access_token: t, token_type: 'bearer', expires_in: 3600, refresh_token: 'rt-' + randomBytes(8).toString('hex'), user: pub(u) });
  }
  if (route === 'token' && req.method === 'POST' && url.searchParams.get('grant_type') === 'password') {
    if (!mode.email) return authFail(res, 400, 'email_provider_disabled', 'Email logins are disabled');
    const u = byEmail(b.email);
    if (!u || u.password !== String(b.password || '')) return authFail(res, 400, 'invalid_credentials', 'Invalid login credentials');
    if (!u.confirmed) return authFail(res, 400, 'email_not_confirmed', 'Email not confirmed');
    const t = 'at-' + randomBytes(12).toString('hex');
    sessions.set(t, u.id);
    return send(res, 200, { access_token: t, token_type: 'bearer', expires_in: 3600, refresh_token: 'rt-' + randomBytes(8).toString('hex'), user: pub(u) });
  }
  if (route === 'logout' && req.method === 'POST') {
    const t = String(req.headers.authorization || '').replace(/^Bearer /, '');
    if (!sessions.has(t)) return authFail(res, 401, 'bad_jwt', 'invalid JWT');
    sessions.delete(t);
    res.writeHead(204); return res.end();
  }
  return send(res, 404, { code: 404, error_code: 'not_found', msg: 'Unknown auth route ' + req.method + ' ' + route });
}

const server = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', async () => {
    const body = Buffer.concat(chunks);
    const url = new URL(req.url, 'http://x');
    const p = decodeURIComponent(url.pathname);
    log.push(req.method + ' ' + p);
    if (p === '/_log') return send(res, 200, log);
    if (p === '/_files') { const out = {}; for (const [b, files] of buckets) out[b] = [...files.keys()].sort(); return send(res, 200, out); }
    if (p === '/_reset') { buckets.clear(); log.length = 0; resetAuth(); return send(res, 200, { ok: true }); }
    if (p === '/_users') return send(res, 200, { users: [...users.values()].map(pub), sessions: sessions.size });
    if (p === '/_auth_mode') {
      const q = url.searchParams;
      if (q.has('email')) mode.email = q.get('email') !== 'off';
      if (q.has('minlen')) mode.minlen = Number(q.get('minlen')) || 6;
      if (q.has('legacy')) mode.legacy = q.get('legacy') === '1';
      if (q.has('confirm')) mode.confirm = q.get('confirm') === 'on';
      return send(res, 200, mode);
    }
    if (p.startsWith('/auth/v1/')) return authRoute(req, res, p.slice('/auth/v1/'.length), url, body);
    if (!p.startsWith('/storage/v1/')) return send(res, 404, {});
    if (req.headers.apikey !== KEY) return fail(res, 403, 'Unauthorized', 'signature verification failed');
    if (!KEY.startsWith('sb_') && req.headers.authorization !== 'Bearer ' + KEY) return fail(res, 403, 'Unauthorized', 'Invalid JWT');
    await wait();
    const rest = p.slice('/storage/v1/'.length);
    const json = () => { try { return JSON.parse(body.toString('utf8') || '{}'); } catch { return {}; } };

    if (req.method === 'POST' && rest === 'bucket') {
      const b = json();
      if (buckets.has(b.id)) return fail(res, 409, 'Duplicate', 'The resource already exists');
      buckets.set(b.id, new Map());
      return send(res, 200, { name: b.id });
    }
    if (req.method === 'POST' && rest.startsWith('object/list/')) {
      const bucket = rest.slice('object/list/'.length);
      if (!buckets.has(bucket)) return fail(res, 404, 'Bucket not found', 'Bucket not found');
      const b = json();
      const list = entries(bucket, b.prefix || '');
      const desc = b.sortBy && b.sortBy.order === 'desc';
      list.sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0) * (desc ? -1 : 1));
      return send(res, 200, list.slice(b.offset || 0, (b.offset || 0) + (b.limit || 100)));
    }
    if (req.method === 'POST' && rest === 'object/copy') {
      const b = json();
      const files = buckets.get(b.bucketId);
      if (!files) return fail(res, 404, 'Bucket not found', 'Bucket not found');
      if (!files.has(b.sourceKey)) return fail(res, 404, 'not_found', 'Object not found');
      if (files.has(b.destinationKey)) return fail(res, 409, 'Duplicate', 'The resource already exists');
      files.set(b.destinationKey, { ...files.get(b.sourceKey), at: new Date().toISOString() });
      return send(res, 200, { Key: b.bucketId + '/' + b.destinationKey });
    }
    if (rest.startsWith('object/')) {
      const tail = rest.slice('object/'.length);
      const i = tail.indexOf('/');
      const bucket = i < 0 ? tail : tail.slice(0, i);
      const path = i < 0 ? '' : tail.slice(i + 1);
      const files = buckets.get(bucket);
      if (req.method === 'DELETE' && !path) {
        if (!files) return fail(res, 404, 'Bucket not found', 'Bucket not found');
        const gone = [];
        for (const k of json().prefixes || []) if (files.delete(k)) gone.push({ name: k });
        return send(res, 200, gone);
      }
      if (!files) return fail(res, 404, 'Bucket not found', 'Bucket not found');
      if (req.method === 'GET') {
        const f = files.get(path);
        if (!f) return fail(res, 404, 'not_found', 'Object not found');
        res.writeHead(200, { 'Content-Type': f.type, 'Content-Length': f.body.length });
        return res.end(f.body);
      }
      if (req.method === 'POST' || req.method === 'PUT') {
        if (body.length > 50 * 1024 * 1024) return fail(res, 413, 'Payload too large', 'The object exceeded the maximum allowed size', 413);
        const upsert = req.method === 'PUT' || req.headers['x-upsert'] === 'true';
        if (files.has(path) && !upsert) return fail(res, 409, 'Duplicate', 'The resource already exists');
        files.set(path, { body, type: req.headers['content-type'] || 'application/octet-stream', at: new Date().toISOString() });
        return send(res, 200, { Key: bucket + '/' + path, Id: 'x' });
      }
    }
    return fail(res, 400, 'Bad request', 'Unknown storage route ' + req.method + ' ' + rest);
  });
});
server.listen(PORT, '127.0.0.1', () => console.log('storage mock on ' + PORT));

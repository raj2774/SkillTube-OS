// YouTube OS accounts: anyone can sign up with an email and password, kept by AI Studio Cloud's sign-in
// service (Supabase Auth, reached from the server with the server key). Each account's work lives in its own
// folder in Cloud storage, so people never see each other's data or keys.
// The session cookie names the user and is signed with a random key kept in auth.json. Each account has a
// record in accounts/<id>.json with a generation number; changing the password bumps it, which signs out
// every other device.
// The person who owned the app when it was single-user keeps their work where it always was (the top of the
// bucket), and the CHANNEL_OS_PASSWORD secret still signs them in if they forget their password.
import { APP_NAME } from './brand.js';
import * as cloud from './cloud.js';
import * as who from './ctx.js';
import { env } from './env.js';
import { bad, safeEqual } from './util.js';

const FILE = 'auth.json';
const SECRET = 'CHANNEL_OS_PASSWORD';
const MAX_AGE = 2592000; // 30 days, in seconds
const te = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

const GUIDE = { label: 'Open the Cloud guide', href: cloud.HELP };
const RETRY = { label: 'Try again', href: null };
const secret = () => env(SECRET) || env('CHANNEL_OS_PASSCODE') || env('YTOS_PASSCODE');
// The sign-in screen offers a one-click demo unless a CHANNEL_OS_DEMO secret says off.
const demoOn = () => !/^(0|off|false|no)$/i.test(env('CHANNEL_OS_DEMO').trim());

/* ---------- the app record: signing key and the original owner ---------- */
let rec = null; let recAt = 0;
async function record() {
  if (rec && Date.now() - recAt < 60000) return rec;
  let r = await cloud.root.readJSON(FILE);
  if (!r || !r.key) {
    const next = { ...(r || {}), v: 3, key: hex(rand(32)), at: new Date().toISOString() };
    if (!(await cloud.root.write(FILE, JSON.stringify(next), { create: !r }))) r = await cloud.root.readJSON(FILE);
    else r = next;
  }
  rec = r; recAt = Date.now();
  return rec;
}
const legacyOwner = (r) => (r && r.owner && r.owner.id ? r.owner : null);
// Where a person's files live. The original owner keeps the top of the bucket.
const prefixFor = (r, id) => (legacyOwner(r) && legacyOwner(r).id === id ? '' : `u/${id}/`);

/* ---------- per-account records ---------- */
const accts = new Map(); // id -> { a, at }
const acctPath = (id) => `accounts/${id}.json`;
async function account_(id, force) {
  const c = accts.get(id);
  if (!force && c && Date.now() - c.at < 5000) return c.a;
  const a = await cloud.root.readJSON(acctPath(id));
  accts.set(id, { a, at: Date.now() });
  return a;
}
async function saveAccount(id, a) {
  await cloud.root.write(acctPath(id), JSON.stringify(a));
  accts.set(id, { a, at: Date.now() });
}
async function ensureAccount(id, email) {
  let a = await account_(id, true);
  if (!a) { a = { email, gen: 1, createdAt: new Date().toISOString() }; await saveAccount(id, a); }
  else if (a.email !== email) { a = { ...a, email }; await saveAccount(id, a); }
  return a;
}

/* ---------- session cookie ---------- */
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', te.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, te.encode(msg)));
}
async function issue(id, gen) {
  const r = await record();
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const body = `${id}.${gen}.${exp}`;
  return `${body}.${await hmac(r.key, 'channel-os-session-v3:' + body)}`;
}
// The signed-in user for a cookie: { id, email, prefix }, or null.
async function authed(cookie) {
  const parts = String(cookie || '').split('.');
  if (parts.length !== 4) return null;
  const [id, gen, exp, sig] = parts;
  if (!/^[\w-]{8,64}$/.test(id) || !(Number(exp) > Date.now() / 1000)) return null;
  const r = await record();
  if (!safeEqual(sig, await hmac(r.key, `channel-os-session-v3:${id}.${gen}.${exp}`))) return null;
  let a = await account_(id);
  if (!a || String(a.gen) !== gen) a = await account_(id, true);
  if (!a || String(a.gen) !== gen) return null;
  return { id, email: a.email, prefix: prefixFor(r, id) };
}

async function status(cookie) {
  const u = await authed(cookie);
  return { locked: true, signup: true, ok: !!u, email: u ? u.email : null, demo: demoOn() };
}
// For the app's state: who is signed in.
function account() {
  const u = who.user();
  return u ? { email: u.email, recovery: false } : null;
}

/* ---------- checks ---------- */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function cleanEmail(v) {
  const e = String(v || '').trim().toLowerCase();
  if (!e) throw bad('Enter your email.', 400, null, 'email');
  if (e.length > 254 || !EMAIL.test(e)) throw bad('That email does not look right. Check it for a missing @ or dot.', 400, null, 'email');
  return e;
}
function cleanPassword(v) {
  const p = String(v || '');
  if (p.length < 8) throw bad('Use at least 8 characters for your password.', 400, null, 'short');
  if (te.encode(p).length > 72) throw bad('That password is too long. Use up to 72 characters.', 400, null, 'long');
  return p;
}

/* ---------- Cloud sign-in (Supabase Auth) ---------- */
async function gotrue(method, path, body, bearer) {
  const { url, key } = cloud.conf();
  const h = { apikey: key };
  if (bearer) h.Authorization = 'Bearer ' + bearer;
  else if (!key.startsWith('sb_')) h.Authorization = 'Bearer ' + key;
  if (body) h['Content-Type'] = 'application/json';
  let r;
  try {
    r = await fetch(url + '/auth/v1/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  } catch {
    throw bad(`${APP_NAME} could not reach Cloud sign-in. Check your internet connection, then try again in a minute.`, 503, RETRY, 'auth_down');
  }
  const t = await r.text().catch(() => '');
  let j = {}; try { j = t ? JSON.parse(t) || {} : {}; } catch { /* plain text */ }
  if (r.ok) return { ok: true, status: r.status, data: j };
  const code = String((typeof j.error_code === 'string' && j.error_code) || (typeof j.code === 'string' && j.code) || (typeof j.error === 'string' && j.error) || '');
  const msg = String(j.msg || j.message || j.error_description || (typeof j.error === 'string' ? j.error : '') || t || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  return { ok: false, status: r.status, code, msg };
}
const said = (e, re) => re.test(e.code + ' ' + e.msg);
const unconfirmed = (e) => e.code === 'email_not_confirmed' || said(e, /email not confirmed/i);
const wrongPass = (e) => !unconfirmed(e) && (e.code === 'invalid_credentials' || said(e, /invalid login credentials|invalid_grant/i));
const taken = (e) => e.code === 'email_exists' || e.code === 'user_already_exists' || said(e, /already been registered|already registered|already exists/i);
const noDot = (s) => String(s || '').replace(/[.\s]+$/, '');

function authError(e, what, signup) {
  if (e.code === 'weak_password' || said(e, /password should|password is known|weak password|pwned/i)) {
    return bad(`That password was not accepted: ${noDot(e.msg) || 'it is too weak'}. Pick a different one.`, 400, null, 'weak');
  }
  if (said(e, /provider_disabled|signup_disabled|logins are disabled|signups are disabled|signups not allowed/i)) {
    return bad(signup ? 'New sign-ups are turned off for this app right now.' : 'Signing in with email is turned off for this app right now.', 409, null, 'auth_off');
  }
  if (e.status === 429 || said(e, /rate.?limit|too many/i)) {
    return bad('Too many requests right now. Wait a minute, then try again.', 429, RETRY, 'slow_down');
  }
  if (e.status === 401 || e.status === 403 || e.status === 404 || said(e, /api key|apikey|jwt|signature|not_admin|no_authorization/i)) {
    return bad('Sign-in is not set up correctly for this app. In AI Studio, open More, then Cloud, and check that Cloud shows as connected.', 409, GUIDE, 'cloud_auth');
  }
  return bad(`Sign-in could not ${what}${e.msg ? ` (${noDot(e.msg)})` : ''}. Try again in a minute.`, 502, RETRY, 'auth');
}

// Returns { user }, { unconfirmed: true }, or null when the email and password do not match.
// The Cloud session is closed straight away: YouTube OS keeps its own cookie.
async function cloudSignIn(email, password) {
  const t = await gotrue('POST', 'token?grant_type=password', { email, password });
  if (t.ok) {
    if (t.data.access_token) await gotrue('POST', 'logout?scope=local', null, t.data.access_token).catch(() => {});
    return { user: t.data.user || null };
  }
  if (unconfirmed(t)) return { unconfirmed: true };
  if (wrongPass(t)) return null;
  throw authError(t, 'check your password');
}

const confirmErr = () => bad('Confirm your email first: open the email we sent you and press the link, then sign in here.', 409, null, 'confirm');

/* ---------- actions ---------- */
// Sign up. Returns { token } when the account can be used straight away, or { confirm: true } when Cloud
// asks for the email to be confirmed first.
async function create(b, lim, origin) {
  const email = cleanEmail(b.email);
  const password = cleanPassword(b.password);
  const q = origin ? '?redirect_to=' + encodeURIComponent(origin + '/') : '';
  const s = await gotrue('POST', 'signup' + q, { email, password });
  if (!s.ok) {
    if (taken(s)) { lim.fail(); throw bad('That email already has an account. Sign in instead.', 409, null, 'taken'); }
    throw authError(s, 'create your account', true);
  }
  const user = s.data.user || (s.data.id ? s.data : null);
  if (s.data.access_token) await gotrue('POST', 'logout?scope=local', null, s.data.access_token).catch(() => {});
  // With email confirmation on, Cloud answers an already-used email with a user that has no identities.
  if (user && Array.isArray(user.identities) && user.identities.length === 0) { lim.fail(); throw bad('That email already has an account. Sign in instead.', 409, null, 'taken'); }
  if (!s.data.access_token) return { confirm: true };
  if (!user || !user.id) throw bad('Cloud sign-in did not send back the new account. Try again in a minute.', 502, RETRY, 'auth');
  const a = await ensureAccount(user.id, email);
  return { token: await issue(user.id, a.gen) };
}

function wrong() {
  return bad('That email and password do not match. Check them and try again.', 401, null, 'wrong');
}

async function signIn(b, lim) {
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  if (!email || !password) throw bad('Enter your email and password.', 400, null, 'empty');
  const r = await record();
  const o = legacyOwner(r);
  // The original owner can still use the recovery secret.
  const s = secret();
  if (o && email === o.email && s && safeEqual(password, s)) {
    const a = await ensureAccount(o.id, email);
    return issue(o.id, a.gen);
  }
  const v = await cloudSignIn(email, password);
  if (!v) { lim.fail(); throw wrong(); }
  if (v.unconfirmed) throw confirmErr();
  if (!v.user || !v.user.id) throw bad('Cloud sign-in did not send back your account. Try again in a minute.', 502, RETRY, 'auth');
  const a = await ensureAccount(v.user.id, email);
  return issue(v.user.id, a.gen);
}

// Sets a new password and bumps the generation, so every other device signs out.
async function change(b) {
  const u = who.user();
  if (!u) throw bad('Sign in first.', 401, null, 'locked');
  const current = String(b.current || '');
  if (!current) throw bad('Type your current password first.', 400, null, 'wrong');
  const next = cleanPassword(b.next);
  const r = await record();
  const o = legacyOwner(r);
  const s = secret();
  const viaSecret = o && o.id === u.id && s && safeEqual(current, s);
  if (!viaSecret) {
    const v = await cloudSignIn(u.email, current);
    if (!v || !v.user) throw bad('Your current password is not right.', 400, null, 'wrong');
  }
  const p = await gotrue('PUT', 'admin/users/' + encodeURIComponent(u.id), { password: next });
  if (!p.ok) throw authError(p, 'save your new password');
  const a = (await account_(u.id, true)) || { email: u.email, gen: 1 };
  const gen = (Number(a.gen) || 1) + 1;
  await saveAccount(u.id, { ...a, gen });
  return issue(u.id, gen);
}

export { authed, status, account, create, signIn, change, SECRET };

// AI Studio Cloud file storage (Supabase Storage), reached over HTTPS with the server key.
// YouTube OS keeps everything in one private bucket, one folder per person. The key never reaches the browser.
import { APP_NAME } from './brand.js';
import { env } from './env.js';
import { bad } from './util.js';
import * as who from './ctx.js';

const BUCKET = 'channel-os';
const HELP = 'https://help.gohighlevel.com/support/solutions/articles/155000009113-managed-cloud-backend-in-ai-studio';
const CLOUD_FIX = { label: 'How to turn on Cloud', href: HELP };

function conf() {
  let url = env('SUPABASE_URL');
  if (!url) { try { url = import.meta.env.VITE_SUPABASE_URL || ''; } catch { url = ''; } }
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) {
    throw bad(`${APP_NAME} saves your work in AI Studio Cloud, and Cloud is not on for this app yet. In AI Studio, open this app, go to More, then Cloud, and press Enable Cloud. When it says connected, reload this page.`, 409, CLOUD_FIX, 'no_cloud');
  }
  return { url: String(url).replace(/\/+$/, ''), key };
}

const enc = (p) => String(p).split('/').map(encodeURIComponent).join('/');

async function call(method, path, { body, type, headers = {} } = {}) {
  const { url, key } = conf();
  const h = { apikey: key, ...headers };
  // New Supabase keys (sb_...) are not JWTs, so they only go in apikey.
  if (!key.startsWith('sb_')) h.Authorization = 'Bearer ' + key;
  if (type) h['Content-Type'] = type;
  try {
    return await fetch(url + '/storage/v1/' + path, { method, headers: h, body, signal: AbortSignal.timeout(30000) });
  } catch {
    throw bad(`${APP_NAME} could not reach its Cloud storage. Try again in a minute.`, 503, { label: 'Try again', href: null }, 'cloud_down');
  }
}

async function info(r) {
  const t = await r.text().catch(() => '');
  let j = {}; try { j = JSON.parse(t); } catch { /* plain text */ }
  return { status: r.status, code: String(j.statusCode || r.status), error: String(j.error || ''), message: String(j.message || t || '').slice(0, 240) };
}
const said = (e, re) => re.test(e.error + ' ' + e.message);
const isDup = (e) => e.code === '409' || e.status === 409 || said(e, /duplicate|already exists/i);
const noBucket = (e) => said(e, /bucket not found/i);
const missing = (e) => e.code === '404' || e.status === 404 || said(e, /not.?found/i);

function storageError(e, what) {
  if (['401', '403'].includes(e.code) || [401, 403].includes(e.status) || said(e, /unauthori[sz]ed|jwt|signature|invalid.*key|permission/i)) {
    return bad('Cloud storage turned down this app\'s server key. In AI Studio, open More, then Cloud, and check that Cloud shows as connected. Then reload this page.', 409, CLOUD_FIX, 'cloud_auth');
  }
  if (e.code === '413' || e.status === 413 || said(e, /too large|maximum allowed size|payload/i)) {
    return bad('That is too big for Cloud storage. Use a smaller image, or export your data and remove old chats before trying again.', 413, null, 'too_big');
  }
  return bad(`Cloud storage could not ${what} (${e.message || 'HTTP ' + e.status}). Try again in a minute.`, 409, { label: 'Try again', href: null }, 'cloud');
}

let bucketReady = false;
async function ensureBucket() {
  if (bucketReady) return;
  const r = await call('POST', 'bucket', { type: 'application/json', body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
  if (!r.ok) { const e = await info(r); if (!isDup(e)) throw storageError(e, 'set up its storage'); }
  bucketReady = true;
}

// Each person's files live in their own folder (u/<id>/). Paths below are relative to the signed-in person's
// folder; root.* reaches the bucket's top level (account records).
const P = (p) => { const u = who.user(); return (u ? u.prefix : '') + p; };

// Returns the fetch Response for a file, or null when it does not exist.
async function readAt(path) {
  const r = await call('GET', 'object/' + BUCKET + '/' + enc(path));
  if (r.ok) return r;
  const e = await info(r);
  if (noBucket(e) || missing(e)) return null;
  throw storageError(e, 'read your data');
}
async function readJSONAt(path) {
  const r = await readAt(path);
  if (!r) return null;
  const t = await r.text();
  try { return JSON.parse(t); } catch { throw bad(`A saved ${APP_NAME} file could not be read. Reload the page; if it keeps happening, restore an export in Settings.`, 409, { label: 'Open Settings', href: '#settings' }, 'unreadable'); }
}

// Saves a file. With create set it never overwrites: it returns false when the name is taken, which is how
// two servers saving at the same moment find out about each other.
async function writeAt(path, body, { type = 'application/json', create = false } = {}) {
  for (let i = 0; i < 2; i++) {
    const r = await call('POST', 'object/' + BUCKET + '/' + enc(path), { body, type, headers: { 'x-upsert': create ? 'false' : 'true', 'cache-control': 'max-age=0' } });
    if (r.ok) { bucketReady = true; return true; }
    const e = await info(r);
    if (create && isDup(e)) return false;
    if (noBucket(e) && i === 0) { bucketReady = false; await ensureBucket(); continue; }
    throw storageError(e, 'save your work');
  }
  return false;
}

const read = (path) => readAt(P(path));
const readJSON = (path) => readJSONAt(P(path));
const write = (path, body, opts) => writeAt(P(path), body, opts);

// Files in a folder: [{ name, ... }], sorted by name.
async function list(prefix, { limit = 100, desc = false } = {}) {
  const r = await call('POST', 'object/list/' + BUCKET, { type: 'application/json', body: JSON.stringify({ prefix: P(prefix), limit, offset: 0, sortBy: { column: 'name', order: desc ? 'desc' : 'asc' } }) });
  if (r.ok) { const j = await r.json().catch(() => []); return Array.isArray(j) ? j.filter((x) => x && x.id && x.name) : []; }
  const e = await info(r);
  if (noBucket(e) || missing(e)) return [];
  throw storageError(e, 'read your data');
}

async function remove(paths) {
  if (!paths.length) return;
  const r = await call('DELETE', 'object/' + BUCKET, { type: 'application/json', body: JSON.stringify({ prefixes: paths.map(P) }) });
  if (!r.ok) { const e = await info(r); if (!noBucket(e)) throw storageError(e, 'clean up old copies'); }
}

// Copies a file. Returns false when the target already exists.
async function copy(from, to) {
  const r = await call('POST', 'object/copy', { type: 'application/json', body: JSON.stringify({ bucketId: BUCKET, sourceKey: P(from), destinationKey: P(to) }) });
  if (r.ok) return true;
  const e = await info(r);
  if (isDup(e)) return false;
  if (missing(e)) return false;
  throw storageError(e, 'make a backup');
}

const root = { readJSON: readJSONAt, write: writeAt };

const configured = () => { try { conf(); return true; } catch { return false; } };
// Throws the "turn on Cloud" error with its fix link when the app has no Cloud yet.
const ensure = () => { conf(); };

export { BUCKET, HELP, conf, read, readJSON, write, list, remove, copy, root, configured, ensure };

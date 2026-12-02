// Small helpers shared by every route: ids, errors that say what to do next, JSON in and out.
// Only web standard APIs, so the same code runs on Cloudflare Workers and in Node.
const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
// While a saved change is repeated on a newer copy of the data (see store.js), ids come from a tape so the
// change creates the same ids as the first time.
let tape = null;
const setTape = (t) => { tape = t; };
const uid = (p = '') => {
  if (tape && tape.play && tape.i < tape.list.length) return tape.list[tape.i++];
  const b = crypto.getRandomValues(new Uint8Array(8)); let s = ''; for (const x of b) s += ID_CHARS[x % 36];
  if (tape && !tape.play) tape.list.push(p + s);
  return p + s;
};
const clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const now = () => new Date().toISOString();
const clip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '\u2026' : s; };
const str = (v, n = 4000) => clip(typeof v === 'string' ? v : v == null ? '' : String(v), n).trim();
const arr = (v, n = 50, each = 400) => (Array.isArray(v) ? v : []).map((x) => (typeof x === 'string' ? str(x, each) : x)).filter((x) => x !== '' && x != null).slice(0, n);
const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };

// Every error carries the next step: a short label and where to fix it.
// href is an in-app route (#connections) or an https link.
class AppError extends Error {
  constructor(message, status = 400, fix = null, code = null) { super(message); this.status = status; this.fix = fix; this.code = code; }
}
const bad = (message, status = 400, fix = null, code = null) => new AppError(message, status, fix, code);
const FIX = {
  connections: { label: 'Open Connections', href: '#connections' },
  ai: { label: 'Connect an AI in Connections', href: '#connections' },
  youtube: { label: 'Add a YouTube key in Connections', href: '#connections/youtube' },
  dna: { label: 'Start the Channel DNA interview', href: '#dna' },
  settings: { label: 'Open Settings', href: '#settings' },
  retry: { label: 'Try again', href: null },
};

function json(status, body, headers = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return new Response(text, { status, headers: { 'Content-Type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
}
// The preview proxy turns 5xx into 422, so upstream failures use 4xx codes with a clear message.
function failure(e, headers = {}) {
  const status = e && e.status && e.status >= 400 && e.status < 500 ? e.status : 422;
  if (!(e instanceof AppError)) console.error('[error]', e && e.stack ? e.stack : e);
  return json(status, { error: e instanceof AppError ? e.message : 'Something broke on the server. Try again, and if it keeps happening reload the page.', fix: (e && e.fix) || FIX.retry, code: (e && e.code) || null }, headers);
}

// A date key (YYYY-MM-DD) in the creator's own timezone, so "today" flips at their midnight.
function dayKey(tz, d = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
  catch { return d.toISOString().slice(0, 10); }
}
const validTz = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

// House style for anything the AI writes: no em or en dashes, no exclamation points, no emojis.
function tidy(t, rules = {}) {
  let s = String(t == null ? '' : t);
  if (rules.dashes !== false) s = s.replace(/\s*\u2014\s*/g, ', ').replace(/(\d)\s*\u2013\s*(\d)/g, '$1 to $2').replace(/\s\u2013\s/g, ', ').replace(/\u2013/g, '-');
  if (rules.exclaim !== false) s = s.replace(/!+(?=\s|$|["'\u201d)\]])/g, '.').replace(/(?<!\.)\.\.(?!\.)/g, '.');
  if (rules.emoji !== false) s = s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}\u{FE0F}]/gu, '');
  return s;
}
function tidyDeep(v, rules) {
  if (typeof v === 'string') return tidy(v, rules);
  if (Array.isArray(v)) return v.map((x) => tidyDeep(x, rules));
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = tidyDeep(v[k], rules); return o; }
  return v;
}

// Pull the first JSON object or array out of a model reply, even with code fences or a preface around it.
function parseJSON(text) {
  const t = String(text || '').replace(/^\uFEFF/, '');
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const tries = [];
  if (fence) tries.push(fence[1]);
  tries.push(t);
  for (const cand of tries) {
    const s = cand.trim();
    try { return JSON.parse(s); } catch { /* keep looking */ }
    const start = s.search(/[[{]/); if (start < 0) continue;
    const open = s[start]; const close = open === '{' ? '}' : ']';
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < s.length; i++) {
      const c = s[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === open) depth++;
      else if (c === close) { depth--; if (depth === 0) { try { return JSON.parse(s.slice(start, i + 1)); } catch { break; } } }
    }
  }
  return null;
}

const median = (xs) => { const a = xs.filter((x) => Number.isFinite(x)).sort((p, q) => p - q); if (!a.length) return 0; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
// Compares two strings in constant time for equal lengths, so a secret check does not leak how much matched.
const safeEqual = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const fromBase64 = (b64) => { const s = atob(String(b64 || '')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
const toBase64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function localHour(tz) { try { return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', hourCycle: 'h23' }).format(new Date())); } catch { return new Date().getUTCHours(); } }

export { uid, setTape, clone, now, clip, str, arr, num, AppError, bad, FIX, json, failure, dayKey, validTz, tidy, tidyDeep, parseJSON, median, safeEqual, fromBase64, toBase64, sleep, localHour };

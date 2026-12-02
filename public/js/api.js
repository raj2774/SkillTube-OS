import { brand } from './brand.js';
// Talks to the YouTube OS server. Every change goes out as a simple POST with the real method in ?_method=,
// so it works the same on localhost, behind a proxy and inside a sandboxed preview.
const RAW = String(window.__API_BASE__ || '');
const LOCAL = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'];
export const UNRESOLVED = RAW.startsWith('__PORT_') && !LOCAL.includes(location.hostname);
export const BASE = RAW.startsWith('__PORT_') ? '' : RAW.replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, fix = null, code = null } = {}) {
    super(message);
    this.status = status; this.fix = fix; this.code = code;
  }
}

const OFFLINE = () => new ApiError(`${brand.name} could not reach its server. Check your internet connection, then try again.`, { code: 'offline', fix: { label: 'Try again', href: null } });

let onLocked = null;
export const setLockedHandler = (fn) => { onLocked = fn; };

// The demo answers every call in this browser instead of the server (see demo.js).
let demo = null;
export const useDemo = (d) => { demo = d || null; };
export const inDemo = () => !!demo;

function urlFor(method, path) {
  const m = method.toUpperCase();
  if (m === 'GET' || m === 'POST') return BASE + path;
  return BASE + path + (path.includes('?') ? '&' : '?') + '_method=' + m;
}

function init(method, body) {
  const m = method.toUpperCase();
  if (m === 'GET') return { method: 'GET', credentials: 'same-origin', cache: 'no-store' };
  return { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body || {}) };
}

async function failure(r) {
  let j = null;
  try { j = await r.json(); } catch { /* not JSON */ }
  const err = new ApiError((j && j.error) || `The server answered with an error (${r.status}). Try again in a moment.`, { status: r.status, fix: (j && j.fix) || { label: 'Try again', href: null }, code: (j && j.code) || null });
  if (err.code === 'locked' && onLocked) onLocked();
  return err;
}

export async function api(method, path, body) {
  if (demo) return demo.call(method.toUpperCase(), path, body);
  if (UNRESOLVED) throw new ApiError(`This copy of ${brand.name} is not linked to its server yet. Open the app from the address it was published at.`, { code: 'config' });
  let r;
  try { r = await fetch(urlFor(method, path), init(method, body)); } catch { throw OFFLINE(); }
  if (!r.ok) throw await failure(r);
  try { return await r.json(); } catch { throw new ApiError('The server sent an answer the app could not read. Reload the page and try again.', { code: 'parse', fix: { label: 'Reload', href: null } }); }
}

// Long AI work streams one JSON event per line. Resolves with the final result, or throws ApiError.
// If the connection drops while the work is still running, it reattaches to the same job on the server.
export async function stream(path, body, on = {}, method = 'POST') {
  if (demo) return demo.stream(method.toUpperCase(), path, body, on);
  if (UNRESOLVED) throw new ApiError(`This copy of ${brand.name} is not linked to its server yet. Open the app from the address it was published at.`, { code: 'config' });
  let jobId = null; let tries = 0; let first = true;
  for (;;) {
    let r;
    try {
      r = first ? await fetch(urlFor(method, path), init(method, body)) : await fetch(urlFor('GET', '/api/jobs/' + encodeURIComponent(jobId)), init('GET'));
    } catch {
      if (jobId && tries < 3) { tries++; first = false; await wait(1500 * tries); continue; }
      throw OFFLINE();
    }
    if (!r.ok) {
      const err = await failure(r);
      if (!first && err.code === 'gone') throw new ApiError('The work finished while the connection was down. Reload to see the result.', { code: 'gone', fix: { label: 'Reload', href: null } });
      throw err;
    }
    const type = r.headers.get('content-type') || '';
    if (!type.includes('ndjson')) return r.json();
    let result; let error;
    try {
      ({ result, error } = await readEvents(r, (ev) => {
        if (ev.type === 'start') { jobId = ev.job; on.start && on.start(ev); }
        else if (ev.type === 'status') on.status && on.status(ev.text);
        else if (ev.type === 'progress') on.progress && on.progress(ev.chars);
        else if (ev.type === 'delta') on.delta && on.delta(ev.text);
        else if (ev.type === 'chat') on.chat && on.chat(ev);
      }));
    } catch {
      result = undefined; error = undefined;
    }
    if (error) throw new ApiError(error.error || 'The AI stopped with an error. Try again.', { status: 422, fix: error.fix || { label: 'Try again', href: null }, code: error.code || null });
    if (result) { const { type: _t, ...rest } = result; return rest; }
    // The stream ended without a result: reattach if the job is known.
    if (jobId && tries < 3) { tries++; first = false; on.status && on.status('Reconnecting to the work in progress'); await wait(1000 * tries); continue; }
    throw new ApiError('The connection dropped before the work finished. Reload in a minute to see if it was saved, or run it again.', { code: 'dropped', fix: { label: 'Reload', href: null } });
  }
}

async function readEvents(r, each) {
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = ''; let result = null; let error = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.type === 'done') result = ev;
      else if (ev.type === 'error') error = ev;
      else each(ev);
    }
  }
  return { result, error };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Images drawn or uploaded in the app live in its Cloud storage and load through the server.
export function media(file) {
  if (!file) return '';
  if (demo) return demo.media(file);
  return `${BASE}/api/media/${encodeURIComponent(file)}`;
}

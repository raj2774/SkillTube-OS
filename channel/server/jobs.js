// Long AI work runs as a job: it streams progress, saves its result and can be stopped. A second request for
// the same named job (for example today's ideas) follows the running one instead of starting another.
// On Workers a job belongs to the request that started it and keeps going for about 30 seconds after that
// tab closes, so other requests never touch its I/O: they read its event list and set a stop flag.
import { uid } from './util.js';
import * as store from './store.js';
import * as who from './ctx.js';

// Jobs belong to the person who started them; nobody else can see, follow or stop them.
const me = () => { const u = who.user(); return u ? u.id : ''; };
const mine = (j) => j && j.owner === me();

const jobs = new Map();
const KEEP_MS = 120000;

function create(name, label) {
  const j = { id: uid('job_'), name: name || null, label: label || '', events: [], subs: new Set(), ctl: new AbortController(), stopAsked: false, done: false, endedAt: 0, result: null, error: null, owner: me(), startedAt: Date.now(), beat: Date.now(), last: '', fresh: true, promise: null };
  j.push = (ev) => {
    if (ev.type !== 'delta') { j.events.push(ev); if (j.events.length > 200) j.events.splice(1, 50); if (ev.type === 'status') j.last = ev.text; }
    for (const s of j.subs) s.buf.push(ev);
  };
  jobs.set(j.id, j);
  return j;
}

// A job whose request was shut down (its tab closed more than about 30 seconds ago) stops beating.
// It is closed with a message so nobody waits on it.
const LOST_MS = 8000;
function reap(j) {
  if (j.done || Date.now() - j.beat < LOST_MS) return false;
  j.done = true; j.endedAt = Date.now();
  j.push({ type: 'error', error: 'This work stopped because the tab that started it was closed. Anything it finished is saved. Run it again to continue.', fix: { label: 'Try again', href: null }, code: 'lost' });
  return true;
}

function sweep() { const t = Date.now(); for (const [id, j] of jobs) if (j.done && t - j.endedAt > KEEP_MS) jobs.delete(id); }

// Runs fn(job) once per name at a time. Returns the job (new or already running).
function run(name, label, fn) {
  sweep();
  if (name) { const cur = running(name); if (cur) return cur; }
  const j = create(name, label);
  // Both timers live in the request that started the job: one notices a stop asked for from another
  // request, the other saves progress during long work.
  const watch = setInterval(() => { j.beat = Date.now(); if (j.stopAsked && !j.ctl.signal.aborted) j.ctl.abort(); }, 200);
  const keep = setInterval(() => { store.settle().catch((e) => console.error('[jobs] save during work failed:', e.message)); }, 4000);
  const fail = (e) => { j.error = e; j.push({ type: 'error', error: (e && e.message) || 'Something went wrong.', fix: (e && e.fix) || { label: 'Try again', href: null }, code: (e && e.code) || null }); };
  j.promise = Promise.resolve()
    .then(() => fn(j))
    .then(async (r) => { await store.settle(); j.result = r; j.push({ type: 'done', ...(r || {}) }); },
      async (e) => { await store.settle().catch(() => {}); fail(e); })
    .catch(fail)
    .finally(() => { clearInterval(watch); clearInterval(keep); j.done = true; j.endedAt = Date.now(); });
  return j;
}
function running(name) { for (const j of jobs.values()) if (mine(j) && j.name === name && !j.done && !reap(j)) return j; return null; }
function stop(id) { const j = jobs.get(id); if (mine(j) && !j.done) { j.stopAsked = true; return true; } return false; }
const get = (id) => { const j = jobs.get(id); return mine(j) ? j : null; };
function list() { sweep(); return [...jobs.values()].filter((j) => mine(j) && !j.done && !reap(j)).map((j) => ({ id: j.id, name: j.name, label: j.label, status: j.last, startedAt: j.startedAt })); }

export { run, running, stop, list, get, reap };

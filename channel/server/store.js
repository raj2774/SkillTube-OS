// Everything YouTube OS knows about one person is one JSON document in their own folder in AI Studio Cloud
// storage (u/<user id>/, see cloud.js and ctx.js). Each save writes the next numbered copy
// (state/000000000042.json) and never overwrites one, so two servers saving at the same moment cannot undo
// each other: the slower one loads the newer copy, repeats its own changes on top and saves again. The newest
// copies are kept, plus one per day for 14 days in backups/. API keys live in secrets.json, which the browser
// never sees. Images live in media/.
import { APP_NAME } from './brand.js';
import * as starter from './starter.js';
import * as cloud from './cloud.js';
import * as who from './ctx.js';
import { now, bad, sleep, setTape, clone } from './util.js';

const VERSION = 1;
const KEEP = 12;       // newest copies kept in state/
const DAYS = 14;       // daily copies kept in backups/
const FRESH_MS = 400;  // a save skips its own check for newer copies when one ran this recently

const STAGES = ['idea', 'outline', 'script', 'filming', 'editing', 'packaging', 'scheduled', 'published'];

function defaults() {
  return {
    version: VERSION,
    createdAt: now(),
    settings: {
      name: '',
      channel: '',
      theme: 'light',
      tz: 'UTC',
      ideasPerDay: 5,
      autoIdeas: true,
      ideasHour: 6,
      wpm: 150,
      defaultLength: 10,
      thumbText: 'none',
      provider: 'auto',
      rules: { dashes: true, exclaim: true, emoji: true, hype: true, contrast: true, oneCta: true },
      prompter: null,
      onboarded: false,
      alertMultiple: 3,
    },
    profile: null,
    interview: { status: 'idle', cards: {}, formats: [], drafted: {}, turns: [], coverage: {}, startedAt: null, finishedAt: null, seed: '' },
    ideas: [],
    batches: [],
    videos: [],
    chats: [],
    creators: [],
    channel: null,
    saved: [],
    learnings: null,
    study: null,
    watch: { dismissed: [] },
    research: { searches: [] },
    optimize: { reports: [] },
    breakdowns: [],
    usage: [],
  };
}

// Older documents get the fields newer versions added, without touching anything already there.
function migrate(d) {
  const base = defaults();
  for (const k of Object.keys(base)) if (d[k] === undefined) d[k] = base[k];
  d.settings = { ...base.settings, ...(d.settings || {}), rules: { ...base.settings.rules, ...((d.settings || {}).rules || {}) } };
  if (!d.settings.prompter || typeof d.settings.prompter !== 'object') d.settings.prompter = null;
  d.interview = { ...base.interview, ...(d.interview || {}) };
  for (const v of d.videos) { if (!STAGES.includes(v.stage)) v.stage = 'idea'; v.versions = v.versions || {}; v.checklist = v.checklist || {}; v.titles = Array.isArray(v.titles) ? v.titles : []; v.thumbs = Array.isArray(v.thumbs) ? v.thumbs : []; v.tags = Array.isArray(v.tags) ? v.tags : []; v.shots = Array.isArray(v.shots) ? v.shots : []; }
  if (!d.watch || typeof d.watch !== 'object' || !Array.isArray(d.watch.dismissed)) d.watch = { dismissed: [] };
  if (!d.research || typeof d.research !== 'object' || !Array.isArray(d.research.searches)) d.research = { searches: [] };
  if (!d.optimize || typeof d.optimize !== 'object' || !Array.isArray(d.optimize.reports)) d.optimize = { reports: [] };
  if (!Array.isArray(d.breakdowns)) d.breakdowns = [];
  d.version = VERSION;
  return d;
}

// One state per person, found through the request's user (ctx.js).
//   db: the document in memory; ver: its copy number in Cloud (0: nothing saved yet); seq: changes made in
//   memory; savedSeq: changes known to be in Cloud; pending: changes not saved yet, kept so they can be
//   repeated on a newer copy; saving: when the running save started; checkedAt: when Cloud was last asked
//   for its newest copy; drops: media files to delete once the change that stopped using them is saved.
const states = new Map();
function st() {
  const u = who.user();
  const k = u ? u.id : '';
  let s = states.get(k);
  if (!s) { s = { db: null, ver: 0, seq: 0, savedSeq: 0, pending: [], saving: 0, checkedAt: 0, drops: [], backupDay: '', secrets: null, starter: null }; states.set(k, s); }
  return s;
}

const name = (n) => 'state/' + String(n).padStart(12, '0') + '.json';
const numOf = (file) => Number(String(file).replace(/\.json$/, '')) || 0;

async function newest() {
  const s = st();
  const l = await cloud.list('state', { limit: 1, desc: true });
  s.checkedAt = Date.now();
  return l.length ? numOf(l[0].name) : 0;
}
async function fetchCopy(n) {
  for (let i = 0; i < 3; i++) {
    if (!n) return { d: defaults(), n: 0 };
    const d = await cloud.readJSON(name(n));
    if (d) return { d: migrate(d), n };
    n = await newest(); // that copy was just cleaned up; take the newest instead
  }
  throw bad(`${APP_NAME} could not load your saved work from Cloud storage. Reload the page in a minute.`, 409, { label: 'Reload', href: null }, 'cloud_load');
}

// Takes a copy loaded from Cloud and repeats every change not saved yet on top of it.
function adopt(d, n) {
  const s = st();
  if (n < s.ver) s.backupDay = ''; // the storage was emptied: write today's backup again
  s.db = d; s.ver = n;
  for (const p of s.pending) {
    setTape({ play: true, list: p.ids, i: 0 });
    try { p.fn(d); } catch { /* that change no longer applies */ } finally { setTape(null); }
  }
}

async function loadSecrets() {
  const s = st();
  // The starter record is only read when the owner has an allowance on, so other apps pay nothing for it.
  const [x, r] = await Promise.all([cloud.readJSON('secrets.json'), starter.on() ? cloud.readJSON('starter.json') : null]);
  s.secrets = x && typeof x === 'object' ? x : {};
  // A count never goes backwards because a slower read came in after a write.
  if (r && typeof r === 'object') { const cur = s.starter || {}; s.starter = { ...r, tokens: Math.max(r.tokens || 0, cur.joinedAt === r.joinedAt ? cur.tokens || 0 : 0), videos: Math.max(r.videos || 0, cur.joinedAt === r.joinedAt ? cur.videos || 0 : 0) }; }
  else if (!starter.on()) s.starter = null;
  return s.secrets;
}

// Loads the newest copy when another server saved since, plus the keys. Every request waits for this.
async function ready() {
  const s = st();
  const [n] = await Promise.all([newest(), loadSecrets()]);
  if (s.db && (n === s.ver || s.saving)) return;
  const base = s.ver;
  const c = await fetchCopy(n);
  if (s.db && (s.ver !== base || s.saving)) return; // a save or another request moved on meanwhile
  adopt(c.d, c.n);
}

const get = () => { const s = st(); if (!s.db) throw bad(`${APP_NAME} is still loading your work. Reload the page.`, 409, { label: 'Reload', href: null }, 'not_loaded'); return s.db; };

// Change data through here so every change is saved. fn may run again on a newer copy if another
// server saved first, so it should only change the document it is given.
function mutate(fn) {
  const s = st();
  const doc = get();
  const tape = { play: false, list: [] };
  setTape(tape);
  let out;
  try { out = fn(doc); } finally { setTape(null); }
  s.pending.push({ n: ++s.seq, fn, ids: tape.list });
  return out;
}
function replaceAll(next) {
  const doc = migrate(clone(next));
  return mutate((d) => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, clone(doc)); });
}
function reset() {
  const doc = defaults();
  return mutate((d) => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, clone(doc)); });
}

// Saves every change made so far. Requests wait for this before they answer.
async function settle() {
  const s = st();
  const want = s.seq;
  while (s.savedSeq < want) {
    if (s.saving && Date.now() - s.saving < 35000) { await sleep(50); continue; }
    await saveOnce();
  }
}

async function saveOnce() {
  const s = st();
  s.saving = Date.now();
  try {
    if (Date.now() - s.checkedAt > FRESH_MS) {
      const n = await newest();
      if (n !== s.ver) { const c = await fetchCopy(n); adopt(c.d, c.n); }
    }
    for (let attempt = 0; attempt < 8; attempt++) {
      const upto = s.seq; const prev = s.ver; const next = s.ver + 1;
      const ok = await cloud.write(name(next), JSON.stringify(s.db), { create: true });
      if (ok) {
        s.ver = next;
        s.savedSeq = Math.max(s.savedSeq, upto);
        s.pending = s.pending.filter((p) => p.n > upto);
        s.checkedAt = Date.now();
        await afterSave(prev, next);
        return;
      }
      // Another server saved this number first: load its copy and repeat our changes on top.
      const c = await fetchCopy(Math.max(await newest(), next));
      adopt(c.d, c.n);
    }
    throw bad(`${APP_NAME} could not save because another open copy kept saving at the same moment. Reload the page and try again.`, 409, { label: 'Reload', href: null }, 'save_busy');
  } finally { s.saving = 0; }
}

// Housekeeping after a save. It never fails the save itself.
async function afterSave(prev, next) {
  const s = st();
  try {
    if (s.drops.length) { const files = s.drops.splice(0); await cloud.remove(files.map((f) => 'media/' + f)); }
  } catch (e) { console.error('[store] could not delete unused images:', e.message); }
  try {
    const day = new Date().toISOString().slice(0, 10);
    if (prev > 0 && day !== s.backupDay) {
      s.backupDay = day;
      await cloud.copy(name(prev), 'backups/youtube-os-' + day + '.json');
      const all = (await cloud.list('backups', { limit: 100 })).map((x) => x.name).filter((f) => /^youtube-os-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
      if (all.length > DAYS) await cloud.remove(all.slice(0, all.length - DAYS).map((f) => 'backups/' + f));
    }
  } catch (e) { console.error('[store] daily backup skipped:', e.message); }
  try {
    if (next % 10 === 0) {
      const old = [];
      for (let n = Math.max(1, next - KEEP - 30); n <= next - KEEP; n++) old.push(name(n));
      if (old.length) await cloud.remove(old);
    }
  } catch (e) { console.error('[store] could not clean up old copies:', e.message); }
}

/* ---------- secrets: API keys, never sent to the browser ---------- */
// getSecrets is what the app works with: a person's own keys, plus the owner's shared ones where they have
// joined the starter allowance and have none of their own. ownSecrets is only what they saved themselves.
const ownSecrets = () => st().secrets || {};
const getSecrets = () => starter.overlay(ownSecrets(), st().starter);
const getStarter = () => st().starter || null;
async function setStarter(rec) { st().starter = rec; await cloud.write('starter.json', JSON.stringify(rec)); }
async function setSecret(provider, value) {
  const x = { ...(await loadSecrets()) };
  if (value == null) delete x[provider]; else x[provider] = value;
  await cloud.write('secrets.json', JSON.stringify(x));
  st().secrets = x;
}
async function clearSecrets() { await cloud.write('secrets.json', '{}'); st().secrets = {}; }

/* ---------- images ---------- */
const putMedia = (file, bytes, type) => cloud.write('media/' + file, bytes, { type });
const getMedia = (file) => cloud.read('media/' + file);
// Deletes the files after the next save, so a failed save never leaves the document pointing at nothing.
function dropMedia(files) { const s = st(); for (const f of files || []) if (f && !s.drops.includes(f)) s.drops.push(f); }

export { get, mutate, replaceAll, reset, ready, settle, getSecrets, ownSecrets, getStarter, setStarter, setSecret, clearSecrets, putMedia, getMedia, dropMedia, STAGES, defaults };

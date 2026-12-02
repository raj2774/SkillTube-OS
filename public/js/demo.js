// The one-click demo. Every call the app makes is answered here, in this browser, instead of by the server,
// so the demo never sees the account, its keys or its work. The sample channel lives in localStorage and
// AI results are written ahead of time (demo-play.js), then played back at a believable pace.
import { brand, isAppBackup } from './brand.js';
import { ApiError } from './api.js';
import { buildDoc, dayKey, DAY, SHOWCASE, SHOWCASE_TITLE, POOL } from './demo-data.js';
import * as play from './demo-play.js';

export const FLAG = 'channel-os-demo-on';
const DOC = 'channel-os-demo';
const FILES = 'channel-os-demo-files';

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* private mode */ } },
};
export const flagged = () => ls.get(FLAG) === '1';

/* ---------- small helpers, the same rules the server uses ---------- */
const ID = 'abcdefghijklmnopqrstuvwxyz0123456789';
const uid = (p = '') => { const b = crypto.getRandomValues(new Uint8Array(8)); let s = ''; for (const x of b) s += ID[x % 36]; return p + s; };
const now = () => new Date().toISOString();
const clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const clip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '\u2026' : s; };
const str = (v, n = 4000) => clip(typeof v === 'string' ? v : v == null ? '' : String(v), n).trim();
const arr = (v, n = 50, each = 400) => (Array.isArray(v) ? v : []).map((x) => (typeof x === 'string' ? str(x, each) : x)).filter((x) => x !== '' && x != null).slice(0, n);
const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const words = (s) => (String(s || '').replace(/\[[^\]]*\]/g, ' ').replace(/^#+.*$/gm, ' ').match(/[\w'\u2019]+/g) || []).length;
const browserTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
const validTz = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

class DemoError extends Error { constructor(message, fix = null, code = null, status = 400) { super(message); this.fix = fix; this.code = code; this.status = status; } }
const bad = (message, fix = null, code = null, status = 400) => new DemoError(message, fix, code, status);
const LEAVE = { label: 'Leave the demo and sign in', href: '#lock' };
const OVER = { label: 'Start the demo over', href: '#demo/over' };
const BOARD = { label: 'Open the board', href: '#videos' };
const toApi = (e) => (e instanceof ApiError ? e : new ApiError((e && e.message) || 'Something went wrong in the demo. Start it over to reset the sample channel.', { status: (e && e.status) || 400, fix: (e && e.fix) || OVER, code: (e && e.code) || null }));

const STAGES = ['idea', 'outline', 'script', 'filming', 'editing', 'packaging', 'scheduled', 'published'];
const CHECKLIST = {
  idea: [['idea_angle', 'Angle is clear'], ['idea_offer', 'Knows what it leads to']],
  outline: [['out_hook', 'Hook written'], ['out_chapters', 'Chapters set'], ['out_cta', 'Call to action placed']],
  script: [['scr_draft', 'Full draft'], ['scr_stories', 'Placeholders filled with real stories'], ['scr_read', 'Read out loud once']],
  filming: [['film_script', 'Script final'], ['film_broll', 'B-roll list ready'], ['film_recorded', 'Recorded']],
  editing: [['edit_rough', 'Rough cut'], ['edit_captions', 'Captions'], ['edit_final', 'Final cut exported']],
  packaging: [['pack_title', 'Title picked'], ['pack_thumb', 'Thumbnail done'], ['pack_desc', 'Description and tags'], ['pack_end', 'End screen and cards']],
  scheduled: [['sched_uploaded', 'Uploaded'], ['sched_time', 'Publish time set'], ['sched_pinned', 'Pinned comment ready']],
  published: [['pub_pinned', 'Pinned comment posted'], ['pub_shared', 'Shared with the list'], ['pub_review', 'Checked the numbers after 48 hours']],
};
// The Channel DNA cards, the same list the server sends.
const CARDS = [
  ['market', 'Market category', 'Your positioning', 'Which big market are you in, and where do you stand in it?'],
  ['bucket', 'YouTube bucket', 'Your sub niche', 'The narrow corner of that market you want to own.'],
  ['idea', 'Big idea', 'Your world view of the subject', 'The one belief every video comes back to.'],
  ['reference', 'Creator reference', 'Your bucket in the algorithm', 'Two or three channels your viewer already watches.'],
  ['format', 'Format', 'How you show up', 'Notes on your mix: what you film, how long, how often.'],
  ['topics', 'Topics', 'Your main pillars', 'Three to five themes you can make 20 videos about.'],
  ['transformation', 'Transformation', 'From this to that', 'Where your viewer starts, and where you take them.'],
  ['offers', 'Offers', 'Your freebies and paid offers', 'What viewers can get free, and what they can buy. Names, prices and links.'],
  ['master', 'Master video', 'Your ultimate long form video', 'The one video that covers your whole method.'],
  ['viewer', 'Your viewer', 'The one person you make this for', 'Who they are, what they do now, and what they have already tried.'],
  ['proof', 'Proof and stories', 'Why they should listen to you', 'Results, numbers and stories you are happy to say on camera.'],
  ['voice', 'Voice', 'How you sound', 'Your tone, phrases you use a lot, and words you never use.'],
];
const CARD_KEYS = CARDS.map((c) => c[0]);
const CARD_FORMATS = ['Tutorials', 'How to', 'Case studies', 'Reviews', 'News', 'Vlogs', 'Shorts'];
const CARD_MIN = 3;
const PROVIDERS = {
  claude: { name: 'Claude', keyUrl: 'https://platform.claude.com/settings/keys', billingUrl: 'https://platform.claude.com/settings/billing', hint: 'Starts with sk-ant-' },
  openai: { name: 'OpenAI', keyUrl: 'https://platform.openai.com/api-keys', billingUrl: 'https://platform.openai.com/settings/organization/billing/overview', hint: 'Starts with sk-' },
  perplexity: { name: 'Perplexity', keyUrl: 'https://console.perplexity.ai/project/keys', billingUrl: 'https://console.perplexity.ai', hint: 'Starts with pplx-' },
  openrouter: { name: 'OpenRouter', keyUrl: 'https://openrouter.ai/settings/keys', billingUrl: 'https://openrouter.ai/settings/credits', hint: 'Starts with sk-or-' },
};

/* ---------- the sample channel, kept in this browser ---------- */
let db = null;
let files = {};
let LIB = null;
const today = () => dayKey(db.settings.tz);
const library = async () => {
  if (!LIB) LIB = await fetch('data/outliers.json', { cache: 'force-cache' }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  return Array.isArray(LIB) ? LIB : [];
};
function persist() { if (db) ls.set(DOC, JSON.stringify({ v: 1, today: today(), doc: db })); }
function saveFiles() { ls.set(FILES, JSON.stringify(files)); /* too big for this browser: the image still shows until a reload */ }

// Moves every date in the sample by whole days, so the demo always reads as this week.
function shift(days) {
  if (!days) return;
  const ms = days * DAY;
  const iso = (s) => { const t = typeof s === 'string' ? Date.parse(s) : NaN; return Number.isNaN(t) ? s : new Date(t + ms).toISOString(); };
  const dk = (s) => { if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(s)) return s; const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10) + s.slice(10); };
  const at = (o, keys, f = iso) => { if (o) for (const k of keys) if (o[k]) o[k] = f(o[k]); };
  at(db.profile, ['updatedAt']);
  at(db.interview, ['startedAt', 'finishedAt']); (db.interview.turns || []).forEach((t) => at(t, ['at']));
  db.ideas.forEach((i) => { at(i, ['createdAt', 'addedAt', 'updatedAt']); at(i, ['day'], dk); });
  db.batches.forEach((b) => { at(b, ['at']); at(b, ['day'], dk); });
  db.videos.forEach((v) => {
    at(v, ['createdAt', 'updatedAt', 'publishedAt']); at(v, ['due', 'publishAt'], dk);
    (v.titles || []).forEach((t) => at(t, ['at'])); (v.thumbs || []).forEach((t) => at(t, ['at']));
    Object.values(v.versions || {}).forEach((list) => (list || []).forEach((x) => at(x, ['at'])));
  });
  db.chats.forEach((c) => { at(c, ['createdAt', 'updatedAt']); (c.messages || []).forEach((m) => at(m, ['at'])); });
  db.creators.forEach((c) => at(c, ['refreshedAt', 'addedAt']));
  if (db.channel) { at(db.channel, ['refreshedAt', 'addedAt']); (db.channel.videos || []).forEach((v) => at(v, ['published'])); }
  db.saved.forEach((s) => at(s, ['at']));
}
const dayNum = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };

function load() {
  let saved = null;
  try { saved = JSON.parse(ls.get(DOC) || 'null'); } catch { saved = null; }
  if (!saved || saved.v !== 1 || !saved.doc || !saved.doc.settings || !Array.isArray(saved.doc.videos)) return false;
  db = saved.doc;
  if (/^\d{4}-\d{2}-\d{2}$/.test(saved.today || '')) shift(dayNum(today()) - dayNum(saved.today));
  // Work that was cut off when the tab closed: an unanswered question comes back out, empty chats go.
  for (const c of db.chats) while (c.messages.length && c.messages[c.messages.length - 1].role === 'user') c.messages.pop();
  db.chats = db.chats.filter((c) => c.messages.length);
  return true;
}

function theme() {
  const t = document.documentElement.dataset.theme || ls.get('channel-os-theme');
  return t === 'dark' ? 'dark' : 'light';
}

export async function turnOn() {
  ls.set(FLAG, '1');
  try { files = JSON.parse(ls.get(FILES) || '{}') || {}; } catch { files = {}; }
  if (!load()) {
    const lib = await library();
    db = buildDoc(lib, browserTz(), theme(), play);
    const src = new Map(lib.map((x) => [x.id, x]));
    db.pool = POOL.map(([id, x]) => { const s = src.get(id); return { ...clone(x), sources: s ? [{ kind: 'library', id: s.id, title: s.title, channel: s.channel, outlier: s.outlier, views: s.views, thumb: 'media/' + String(s.thumb || '').replace(/^\.?\//, ''), url: 'https://www.youtube.com/watch?v=' + s.id }] : [] }; });
  }
  persist();
}
// Leaving wipes the sample channel from this browser, so the next demo starts fresh.
export function turnOff() {
  stopAll();
  ls.del(FLAG); ls.del(DOC); ls.del(FILES);
  db = null; files = {};
}
export async function startOver() {
  stopAll();
  ls.del(DOC); ls.del(FILES);
  db = null; files = {};
  await turnOn();
}

/* ---------- what GET /api/state returns ---------- */
function connections() {
  const out = {};
  for (const [p, P] of Object.entries(PROVIDERS)) out[p] = { name: P.name, connected: false, masked: '', model: '', models: [], keyUrl: P.keyUrl, billingUrl: P.billingUrl, hint: P.hint, checkedAt: null };
  out.youtube = { name: 'YouTube Data API', connected: false, masked: '', keyUrl: 'https://console.cloud.google.com/apis/credentials', enableUrl: 'https://console.cloud.google.com/apis/library/youtube.googleapis.com', checkedAt: null };
  return out;
}
const metas = () => db.chats.map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt, count: c.messages.length, videoId: c.videoId || null })).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
const hasToday = () => db.batches.some((b) => b.day === today() && b.kind === 'daily');
function state() {
  return {
    settings: db.settings, profile: db.profile, interview: db.interview, ideas: db.ideas, batches: db.batches.slice(0, 60), videos: db.videos,
    chats: metas(), creators: db.creators, channel: db.channel, study: db.study === undefined ? (db.study = buildStudy()) : db.study, saved: db.saved, optimize: db.optimize || { reports: [] },
    connections: connections(), ai: { connected: true, canDraw: true, providers: [] },
    today: today(), hasToday: hasToday(), jobs: [...JOBS.values()].filter((j) => !j.done).map((j) => ({ id: j.id, name: j.name, label: j.label, status: j.last, startedAt: j.startedAt })),
    checklists: CHECKLIST, stages: STAGES, interviewCards: CARDS, interviewFormats: CARD_FORMATS, interviewMin: CARD_MIN,
    account: { email: '', recovery: false }, storage: 'demo', version: 1, demo: true,
  };
}

/* ---------- jobs: AI work played back over a few seconds ---------- */
const JOBS = new Map();
class Job {
  constructor(name, label) { this.id = uid('job_'); this.name = name; this.label = label; this.events = []; this.subs = new Set(); this.done = false; this.stop = false; this.last = ''; this.startedAt = Date.now(); this.partial = ''; JOBS.set(this.id, this); }
  push(ev) { if (ev.type !== 'delta') { this.events.push(ev); if (ev.type === 'status') this.last = ev.text; } for (const s of [...this.subs]) { try { s(ev); } catch (e) { console.error(e); } } }
  end(ev) { if (this.done) return; this.done = true; this.push(ev); this.subs.clear(); setTimeout(() => { if (JOBS.get(this.id) === this) JOBS.delete(this.id); }, 120000); }
}
const running = (name) => [...JOBS.values()].find((j) => j.name === name && !j.done);
function stopAll() { for (const j of JOBS.values()) j.stop = true; }
const STOPPED = () => bad('Stopped.', null, 'stopped', 499);

function startJob(name, label, fn) {
  const cur = running(name); if (cur) return cur;
  const job = new Job(name, label);
  setTimeout(() => {
    Promise.resolve().then(() => fn(job)).then(
      (r) => { persist(); job.end({ type: 'done', ...clone(r || {}) }); },
      (e) => { persist(); job.end({ type: 'error', error: e.message || 'Something went wrong in the demo.', fix: e.code === 'stopped' ? null : e.fix || OVER, code: e.code || null }); },
    );
  }, 0);
  return job;
}
const pause = (job, ms) => new Promise((res, rej) => {
  const end = Date.now() + ms;
  const tick = () => { if (job.stop) return rej(STOPPED()); if (Date.now() >= end) return res(); setTimeout(tick, Math.min(80, end - Date.now())); };
  tick();
});
const say = (job, text) => job.push({ type: 'status', text });
// Streams text in small pieces over about ms milliseconds. JSON style work only reports progress.
async function typeOut(job, text, ms, { delta = true } = {}) {
  const parts = String(text).match(/\S+\s*/g) || [];
  const ticks = Math.max(1, Math.round(ms / 60));
  const per = Math.max(1, Math.ceil(parts.length / ticks));
  job.partial = '';
  for (let i = 0; i < parts.length; i += per) {
    await pause(job, 60);
    const piece = parts.slice(i, i + per).join('');
    job.partial += piece;
    if (delta) job.push({ type: 'delta', text: piece });
    else if (i % (per * 25) === 0) job.push({ type: 'progress', chars: job.partial.length });
  }
  if (!delta) job.push({ type: 'progress', chars: job.partial.length });
  return job.partial;
}

/* ---------- routes ---------- */
const R = [];
const route = (m, p, fn) => { const keys = []; const re = new RegExp('^' + p.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$'); R.push({ m, re, keys, fn }); };
function dispatch(m, path, body) {
  const p = String(path || '').split('?')[0];
  for (const r of R) {
    if (r.m !== m) continue;
    const x = r.re.exec(p); if (!x) continue;
    const params = {}; r.keys.forEach((k, i) => { try { params[k] = decodeURIComponent(x[i + 1]); } catch { params[k] = x[i + 1]; } });
    return r.fn(body && typeof body === 'object' ? body : {}, params);
  }
  throw bad('That part of ' + brand.name + ' needs your own account. Leave the demo and sign in to use it.', LEAVE, 'demo');
}
const needsAccount = (what) => () => { throw bad(`${what} needs your own account. The demo plays back sample AI work, so it has no keys to check.`, LEAVE, 'demo'); };

/* sign in and account */
route('GET', '/api/health', () => ({ ok: true, at: now(), demo: true }));
route('GET', '/api/auth', () => ({ locked: false, setup: false, ok: true, demo: true, email: null }));
route('POST', '/api/auth/logout', () => ({ ok: true }));
route('POST', '/api/auth', needsAccount('Signing in'));
route('POST', '/api/auth/setup', needsAccount('Creating an account'));
route('POST', '/api/auth/change', needsAccount('Changing the password'));

/* state and settings */
route('GET', '/api/state', () => state());
route('PATCH', '/api/settings', (b) => {
  const s = db.settings;
  if (b.name !== undefined) s.name = str(b.name, 80);
  if (b.channel !== undefined) s.channel = str(b.channel, 300);
  if (['light', 'dark'].includes(b.theme)) s.theme = b.theme;
  if (b.tz !== undefined) { if (!validTz(b.tz)) throw bad('That timezone is not recognised. Pick one from the list.'); const before = today(); s.tz = b.tz; shift(dayNum(today()) - dayNum(before)); }
  if (b.ideasPerDay !== undefined) s.ideasPerDay = num(b.ideasPerDay, 1, 10, 5);
  if (b.autoIdeas !== undefined) s.autoIdeas = !!b.autoIdeas;
  if (b.ideasHour !== undefined) s.ideasHour = num(b.ideasHour, 0, 23, 6);
  if (b.wpm !== undefined) s.wpm = num(b.wpm, 90, 220, 150);
  if (b.defaultLength !== undefined) s.defaultLength = num(b.defaultLength, 1, 180, 10);
  if (['none', 'short'].includes(b.thumbText)) s.thumbText = b.thumbText;
  if (b.provider !== undefined) s.provider = ['auto', ...Object.keys(PROVIDERS)].includes(b.provider) ? b.provider : 'auto';
  if (b.rules && typeof b.rules === 'object') for (const k of Object.keys(s.rules)) if (b.rules[k] !== undefined) s.rules[k] = !!b.rules[k];
  if (b.prompter && typeof b.prompter === 'object') s.prompter = { wpm: Math.round(num(b.prompter.wpm, 60, 260, 150)), size: Math.round(num(b.prompter.size, 28, 96, 44)), mirror: !!b.prompter.mirror };
  if (b.onboarded !== undefined) s.onboarded = !!b.onboarded;
  return { settings: s };
});

/* Channel DNA */
function normalizeDNA(x) {
  x = x && typeof x === 'object' ? x : {};
  const a = x.audience || {}; const v = x.voice || {}; const t = x.titles || {}; const th = x.thumbnails || {};
  const list = (k, n = 12, each = 300) => arr(k, n, each).map((s) => (typeof s === 'string' ? s : str(s && (s.name || s.text), each))).filter(Boolean);
  return {
    channel_name: str(x.channel_name, 120), one_liner: str(x.one_liner, 300), niche: str(x.niche, 300), promise: str(x.promise, 400),
    audience: { who: str(a.who, 600), stage: str(a.stage, 400), pains: list(a.pains), desires: list(a.desires), objections: list(a.objections) },
    offers: (Array.isArray(x.offers) ? x.offers : []).slice(0, 8).map((o) => ({ name: str(o && o.name, 140), type: str(o && o.type, 60), price: str(o && o.price, 60), url: str(o && o.url, 400), cta: str(o && o.cta, 300) })).filter((o) => o.name || o.url),
    pillars: (Array.isArray(x.pillars) ? x.pillars : []).slice(0, 8).map((p) => (typeof p === 'string' ? { name: str(p, 80), why: '' } : { name: str(p && p.name, 80), why: str(p && p.why, 300) })).filter((p) => p.name),
    formats: list(x.formats, 10, 120), proof: list(x.proof, 12, 400), stories: list(x.stories, 12, 400),
    voice: { tone: str(v.tone, 300), do: list(v.do, 10, 200), dont: list(v.dont, 10, 200), phrases: list(v.phrases, 12, 120) },
    titles: { style: str(t.style, 300), avoid: list(t.avoid, 10, 160) },
    thumbnails: { style: str(th.style, 400), faces: str(th.faces, 200), colors: str(th.colors, 200) },
    goals: list(x.goals, 8, 300), cadence: str(x.cadence, 120), constraints: list(x.constraints, 10, 300), off_limits: list(x.off_limits, 12, 200),
    inspiration: list(x.inspiration, 12, 160), keywords: list(x.keywords, 30, 60), gaps: list(x.gaps, 10, 300),
  };
}
route('GET', '/api/profile', () => ({ profile: db.profile }));
route('PUT', '/api/profile', (b) => {
  const prev = db.profile;
  db.profile = { ...normalizeDNA(b.profile || b), updatedAt: now(), source: prev ? prev.source || 'manual' : 'manual', by: prev ? prev.by || '' : '', edited: true };
  return { profile: db.profile };
});
route('DELETE', '/api/profile', () => { db.profile = null; return { profile: null }; });

/* the Channel DNA cards */
const blankCards = () => ({ status: 'active', cards: {}, formats: [], drafted: {}, turns: [], coverage: {}, cardsAt: now(), startedAt: now(), finishedAt: null });
const cardsDoc = () => { if (!db.interview || !db.interview.cardsAt) db.interview = blankCards(); const iv = db.interview; iv.cards = iv.cards || {}; iv.formats = iv.formats || []; iv.drafted = iv.drafted || {}; if (iv.status === 'idle') iv.status = 'active'; return iv; };
const cardsFilled = (iv) => CARD_KEYS.filter((k) => String(iv.cards[k] || '').trim() || (k === 'format' && iv.formats.length)).length;
route('POST', '/api/interview/start', (b) => { if (b.fresh) db.interview = blankCards(); return { interview: cardsDoc() }; });
route('PUT', '/api/interview/cards', (b) => {
  const iv = cardsDoc(); const cards = b.cards && typeof b.cards === 'object' ? b.cards : {};
  for (const k of CARD_KEYS) {
    if (cards[k] === undefined) continue;
    const v = str(cards[k], 1200);
    if (v !== (iv.cards[k] || '')) delete iv.drafted[k];
    if (v) iv.cards[k] = v; else delete iv.cards[k];
  }
  if (Array.isArray(b.formats)) { iv.formats = CARD_FORMATS.filter((f) => b.formats.includes(f)); delete iv.drafted.formats; }
  iv.status = 'active'; iv.finishedAt = null; iv.savedAt = now();
  return { interview: iv };
});
route('POST', '/api/interview/analyze', () => {
  const c = db.channel;
  if (!c || !(c.videos || []).length) throw bad('Connect your own channel first, so there are videos to read.', { label: 'Connect your channel', href: '#outliers/mine' }, 'no_channel', 409);
  return startJob('ivdraft', 'Reading your channel', async (job) => {
    say(job, `Reading the ${Math.min(30, c.videos.length)} latest videos from ${c.title}`);
    await pause(job, 700);
    await typeOut(job, Object.values(play.DRAFTS).join(' '), 2200, { delta: false });
    const iv = cardsDoc(); const drafts = { ...play.DRAFTS }; const used = [];
    const tracked = (db.creators || []).map((x) => x.title).filter(Boolean).slice(0, 6);
    if (tracked.length) drafts.reference = `My viewer already watches ${tracked.join(', ')}.`;
    for (const k of Object.keys(drafts)) { if (String(iv.cards[k] || '').trim() && !iv.drafted[k]) continue; iv.cards[k] = drafts[k]; iv.drafted[k] = true; used.push(k); }
    if (!iv.formats.length) { iv.formats = [...play.DRAFT_FORMATS]; iv.drafted.formats = true; }
    Object.assign(iv, { status: 'active', finishedAt: null, draftedFrom: c.channelId || '', draftedAt: now() });
    say(job, `Drafted ${used.length} card${used.length === 1 ? '' : 's'}`);
    return { interview: iv, drafted: used };
  });
});
route('POST', '/api/interview/finish', () => {
  if (cardsFilled(cardsDoc()) < CARD_MIN) throw bad(`Fill in at least ${CARD_MIN} cards first, so the DNA has something to work from.`, { label: 'Back to the cards', href: '#dna/interview' }, 'too_few', 409);
  return startJob('dna', 'Building your Channel DNA', async (job) => {
    say(job, 'Reading your cards');
    await pause(job, 1200);
    if (db.profile) throw bad('In the demo, the Channel DNA is built ahead of time for the sample channel, Solo Stack. Sign in with your own account to build one from your own cards.', { label: 'See the sample DNA', href: '#dna/profile' }, 'demo');
    throw bad('In the demo, the Channel DNA is built ahead of time for the sample channel. Start the demo over to bring it back, or sign in with your own account to build one from your own cards.', OVER, 'demo');
  });
});
route('POST', '/api/interview/reset', () => { db.interview = { ...blankCards(), status: 'idle' }; return { interview: db.interview }; });

/* ideas */
const IDEA_STATUS = ['new', 'saved', 'dismissed'];
const findIdea = (id) => { const i = db.ideas.find((x) => x.id === id); if (!i) throw bad('That idea is gone. Reload the page to see the current list.', { label: 'Reload', href: null }, null, 404); return i; };
route('POST', '/api/ideas', (b) => {
  const title = str(b.title, 140); if (!title) throw bad('Give the idea a title first.');
  const idea = { id: uid('i_'), title, alt_titles: arr(b.alt_titles, 4, 140), hook: str(b.hook, 900), points: arr(b.points, 10, 200), angle: str(b.angle, 1200), why: str(b.why, 900), framework: str(b.framework, 160), pillar: str(b.pillar, 60), format: str(b.format, 80), thumbnail: str(b.thumbnail, 900), cta: str(b.cta, 400), score: null, note: '', sources: [], chars: title.length, status: 'saved', reason: '', batch: null, day: today(), createdAt: now(), videoId: null, manual: true, from: str(b.from, 20) || 'manual' };
  db.ideas.unshift(idea);
  return { idea };
});
route('PATCH', '/api/ideas/:id', (b, p) => {
  const i = findIdea(p.id);
  if (b.status !== undefined) { if (!IDEA_STATUS.includes(b.status)) throw bad('Unknown idea status.'); if (i.status !== 'added') i.status = b.status; }
  if (b.reason !== undefined) i.reason = str(b.reason, 60);
  if (b.note !== undefined) i.note = str(b.note, 300);
  if (b.title !== undefined && str(b.title, 140)) { i.title = str(b.title, 140); i.chars = i.title.length; }
  i.updatedAt = now();
  return { idea: i };
});
route('DELETE', '/api/ideas/:id', (b, p) => { db.ideas = db.ideas.filter((x) => x.id !== p.id); return { deleted: p.id }; });
route('POST', '/api/ideas/:id/add', (b, p) => {
  const i = findIdea(p.id);
  if (i.videoId && db.videos.some((v) => v.id === i.videoId)) return { video: db.videos.find((v) => v.id === i.videoId), idea: i, existed: true };
  const pts = Array.isArray(i.points) ? i.points.filter(Boolean) : [];
  const v = blank({ title: i.title, angle: i.angle, hook: i.hook, why: i.why, pillar: i.pillar, format: i.format, cta: i.cta, sources: i.sources, sourceIdea: i.id, notes: pts.length ? 'Points to cover:\n' + pts.map((p) => '- ' + p).join('\n') : '' });
  v.titles = cleanTitles([{ text: i.title, framework: i.framework, why: 'From the idea', picked: true }, ...(i.alt_titles || []).map((t) => ({ text: t, framework: '', why: 'Alternative from the idea' }))]);
  if (i.thumbnail) v.thumbs = cleanThumbs([{ concept: i.thumbnail }]);
  if (i.hook) v.hooks = cleanHooks([{ text: i.hook, type: 'From the idea', picked: true }]);
  v.order = Math.max(0, ...db.videos.filter((x) => x.stage === 'idea').map((x) => x.order || 0)) + 1;
  db.videos.push(v);
  i.status = 'added'; i.videoId = v.id; i.addedAt = now();
  return { video: v, idea: i };
});

route('POST', '/api/ai/ideas', (b) => {
  if (b.auto) {
    if (!db.settings.autoIdeas || !db.profile) return { skipped: true, reason: 'not ready' };
    if (hasToday() && !running('ideas')) return { skipped: true, reason: 'done today' };
  }
  return startJob('ideas', b.auto ? "Writing today's ideas" : 'Writing new ideas', async (job) => {
    const n = Math.round(num(b.count, 1, 10, db.settings.ideasPerDay || 5));
    say(job, db.profile ? 'Reading your Channel DNA' : 'No Channel DNA yet, so these ideas will be broad');
    await pause(job, 1100);
    say(job, 'Picked 24 winning outliers that fit');
    await pause(job, 1300);
    const pool = db.pool || [];
    if (!pool.length) throw bad('That is every sample idea in the demo. Start the demo over to see them again, or sign in with your own account for fresh ideas every day.', OVER, 'demo');
    const take = pool.slice(0, Math.min(n, pool.length));
    say(job, `Writing ${take.length + 3} ideas. Good ideas take a minute or two`);
    await typeOut(job, take.map((x) => [x.title, x.hook, x.angle, x.why].join(' ')).join(' '), 3200, { delta: false });
    say(job, `Checking each idea against your DNA and keeping the best ${take.length}`);
    await pause(job, 1500);
    const day = today();
    const batch = { id: uid('b_'), day, at: now(), count: take.length, focus: clip(str(b.focus, 600), 300), auto: !!b.auto, by: 'Demo playback', kind: 'daily' };
    const saved = take.map((x) => ({ id: uid('i_'), ...clone(x), chars: x.title.length, status: 'new', reason: '', batch: batch.id, day, createdAt: now(), videoId: null }));
    db.pool = pool.slice(take.length);
    db.batches.unshift(batch); db.ideas.unshift(...saved);
    say(job, `Saved ${saved.length} ideas`);
    return { batch, ideas: saved };
  });
});

route('POST', '/api/ai/remix', (b) => startJob('remix:' + str(b.id, 40), 'Remixing an outlier', async (job) => {
  const lib = await library();
  const rec = lib.find((x) => x.id === b.id);
  const mine = db.channel && (db.channel.videos || []).find((v) => v.id === b.id);
  const title = str(b.title, 200) || (rec && rec.title) || 'this video';
  const src = { kind: str(b.kind, 20) || 'library', id: str(b.id, 40) || uid('x'), title, channel: str(b.channel, 100) || (rec && rec.channel) || '', outlier: Number(b.outlier) || (rec && rec.outlier) || null, views: Number(b.views) || (rec && rec.views) || 0, thumb: /^(https:\/\/|media\/)/.test(String(b.thumb || '')) ? str(b.thumb, 400) : '', url: (mine && mine.url) || 'https://www.youtube.com/watch?v=' + encodeURIComponent(str(b.id, 40)) };
  say(job, `Studying why "${clip(src.title, 70)}" beat its channel`);
  await pause(job, 1400);
  say(job, 'Writing three versions for your channel');
  const kind = play.remixKind(src.title, rec && rec.format);
  const list = play.REMIX[kind];
  await typeOut(job, list.map((x) => [x.title, x.hook, x.angle].join(' ')).join(' '), 2600, { delta: false });
  const day = today();
  const batch = { id: uid('b_'), day, at: now(), count: list.length, focus: clip(str(b.focus, 500), 300), auto: false, by: 'Demo playback', kind: 'remix', source: { kind: src.kind, id: src.id, title: src.title } };
  const saved = list.map((x) => ({ id: uid('i_'), ...clone(x), why: play.remixWhy(kind, src), score: null, note: '', sources: [clone(src)], chars: x.title.length, status: 'new', reason: '', batch: batch.id, day, createdAt: now(), videoId: null }));
  db.batches.unshift(batch); db.ideas.unshift(...saved);
  say(job, `Saved ${saved.length} ideas`);
  return { batch, ideas: saved };
}));

/* videos */
const TEXT = { title: 200, angle: 2000, hook: 1500, pillar: 80, format: 80, cta: 500, why: 1500, notes: 20000, outline: 40000, script: 120000, description: 5000, pinned: 800, chapters: 3000 };
const LONG = ['outline', 'script', 'description', 'notes'];
const FILE_RE = /^[a-z0-9_]+\.(png|jpg|webp)$/;
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isUrl = (s) => /^https?:\/\/[^\s]+$/i.test(s);
const bool = (v) => v === true;
function cleanTitles(list) { return (Array.isArray(list) ? list : []).slice(0, 40).map((t) => ({ id: str(t && t.id, 20) || uid('t_'), text: str(t && t.text, 160), framework: str(t && t.framework, 120), why: str(t && t.why, 300), picked: bool(t && t.picked), at: str(t && t.at, 40) || now() })).filter((t) => t.text); }
function cleanHooks(list) { return (Array.isArray(list) ? list : []).slice(0, 12).map((h) => ({ id: str(h && h.id, 20) || uid('h_'), text: str(h && h.text, 900), type: str(h && h.type, 60), why: str(h && h.why, 300), picked: bool(h && h.picked) })).filter((h) => h.text); }
function cleanThumbs(list) {
  return (Array.isArray(list) ? list : []).slice(0, 16).map((t) => {
    const images = (Array.isArray(t && t.images) ? t.images : []).filter((f) => FILE_RE.test(f)).slice(0, 6);
    const image = t && FILE_RE.test(t.image || '') ? t.image : images[0] || null;
    return { id: str(t && t.id, 20) || uid('th_'), concept: str(t && t.concept, 900), focal: str(t && t.focal, 200), emotion: str(t && t.emotion, 160), composition: str(t && t.composition, 400), colors: str(t && t.colors, 200), pairs: str(t && t.pairs, 200), image, images: image && !images.includes(image) ? [image, ...images].slice(0, 6) : images, picked: bool(t && t.picked), uploaded: bool(t && t.uploaded), at: str(t && t.at, 40) || now() };
  }).filter((t) => t.concept || t.image);
}
function cleanSources(list) { return (Array.isArray(list) ? list : []).slice(0, 6).map((s) => ({ kind: str(s && s.kind, 20), id: str(s && s.id, 40), title: str(s && s.title, 200), channel: str(s && s.channel, 120), outlier: Number(s && s.outlier) || null, views: Number(s && s.views) || 0, thumb: str(s && s.thumb, 400), url: str(s && s.url, 400) })).filter((s) => s.title); }
function blank(fields = {}) {
  const stage = STAGES.includes(fields.stage) ? fields.stage : 'idea';
  const v = { id: uid('v_'), title: '', stage, angle: '', hook: '', pillar: '', format: '', cta: '', why: '', notes: '', outline: '', script: '', length: db.settings.defaultLength || 10, titles: [], thumbs: [], hooks: [], description: '', tags: [], pinned: '', chapters: '', due: '', publishAt: '', publishedUrl: '', publishedAt: null, sourceIdea: null, sources: [], checklist: {}, versions: {}, order: 0, createdAt: now(), updatedAt: now() };
  apply(v, fields, { initial: true });
  return v;
}
function apply(v, b, { initial = false } = {}) {
  for (const [k, n] of Object.entries(TEXT)) {
    if (b[k] === undefined) continue;
    const next = str(b[k], n);
    if (!initial && LONG.includes(k) && next !== v[k] && String(v[k] || '').trim()) {
      const list = (v.versions[k] = v.versions[k] || []);
      const last = list[0] && Date.parse(list[0].at);
      if (!last || Date.now() - last > 20 * 60000) { list.unshift({ at: now(), by: 'Autosave', text: v[k] }); v.versions[k] = list.slice(0, 10); }
    }
    v[k] = k === 'title' ? next.replace(/\s+/g, ' ') : next;
  }
  if (b.stage !== undefined && STAGES.includes(b.stage) && b.stage !== v.stage) {
    v.stage = b.stage;
    if (!initial) v.order = Math.max(0, ...db.videos.filter((x) => x.stage === b.stage && x.id !== v.id).map((x) => x.order || 0)) + 1;
    if (b.stage === 'published' && !v.publishedAt) v.publishedAt = now();
  }
  if (b.length !== undefined) v.length = num(b.length, 1, 180, v.length || 10);
  if (b.due !== undefined) v.due = isDay(str(b.due, 10)) ? str(b.due, 10) : '';
  if (b.publishAt !== undefined) { const s = str(b.publishAt, 30); v.publishAt = s && !Number.isNaN(Date.parse(s)) ? s : ''; }
  if (b.publishedUrl !== undefined) { const s = str(b.publishedUrl, 400); v.publishedUrl = isUrl(s) ? s : ''; }
  if (b.tags !== undefined) v.tags = (Array.isArray(b.tags) ? b.tags : String(b.tags).split(',')).map((t) => str(t, 80).replace(/^#/, '')).filter(Boolean).slice(0, 30);
  if (b.titles !== undefined) v.titles = cleanTitles(b.titles);
  if (b.hooks !== undefined) v.hooks = cleanHooks(b.hooks);
  if (b.thumbs !== undefined) {
    const prev = new Map((v.thumbs || []).map((t) => [t.id, t]));
    v.thumbs = cleanThumbs(b.thumbs).map((t) => {
      const p = prev.get(t.id); if (!p) return t;
      const fresh = (p.images || []).filter((f) => !t.images.includes(f));
      if (!fresh.length) return t;
      const images = [...fresh, ...t.images].slice(0, 6);
      return { ...t, images, image: p.image && images.includes(p.image) ? p.image : images[0] };
    });
  }
  if (b.sources !== undefined) v.sources = cleanSources(b.sources);
  if (b.checklist && typeof b.checklist === 'object') { const all = Object.values(CHECKLIST).flat().map((x) => x[0]); v.checklist = {}; for (const k of all) if (b.checklist[k] === true) v.checklist[k] = true; }
  if (b.sourceIdea !== undefined) v.sourceIdea = str(b.sourceIdea, 20) || null;
  if (b.order !== undefined) v.order = num(b.order, 0, 1e6, v.order || 0);
  v.updatedAt = now();
  return v;
}
const findVideo = (id) => { const v = db.videos.find((x) => x.id === id); if (!v) throw bad('That video is no longer on your board. It may have been deleted in another tab.', BOARD, null, 404); return v; };
const gone = (id) => { const v = db.videos.find((x) => x.id === id); if (!v) throw bad('That video was deleted while the AI was working on it.', BOARD, null, 404); return v; };
function pushVersion(v, field, by) {
  const cur = v[field];
  if (!cur || !String(cur).trim()) return;
  v.versions = v.versions || {};
  const list = (v.versions[field] = v.versions[field] || []);
  if (list[0] && list[0].text === cur) return;
  list.unshift({ at: now(), by: by || 'You', text: cur });
  v.versions[field] = list.slice(0, 10);
}
// Chapter timestamps from the script's ## headings at the creator's speaking pace (same as the server).
function chapters(script, wpm = 150) {
  const secs = []; let cur = null;
  for (const l of String(script || '').split('\n')) {
    const m = l.match(/^#{2,3}\s+(.+)/);
    if (m) { cur = { name: m[1].replace(/\(.*?\)/g, '').replace(/^(chapter|part|section)\s*\d+[:.]\s*/i, '').replace(/[*_`#]/g, '').trim(), words: 0 }; secs.push(cur); continue; }
    if (cur) cur.words += words(l);
  }
  if (secs.length < 3) return '';
  let t = 0; const out = [];
  const fmt = (s) => { s = Math.round(s); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0'); };
  for (const s of secs) { if (!out.length || t - out[out.length - 1].t >= 10) out.push({ t, name: s.name }); t += (s.words / wpm) * 60; }
  if (out.length < 3) return '';
  out[0].t = 0;
  return out.map((c) => fmt(c.t) + ' ' + clip(c.name, 60)).join('\n');
}

route('POST', '/api/videos', (b) => {
  if (!str(b.title, 200)) throw bad('Give the video a working title first.');
  const v = blank(b);
  v.order = Math.max(0, ...db.videos.filter((x) => x.stage === v.stage).map((x) => x.order || 0)) + 1;
  db.videos.push(v);
  return { video: v };
});
route('GET', '/api/videos/:id', (b, p) => { const v = db.videos.find((x) => x.id === p.id); if (!v) throw bad('That video is no longer on your board.', BOARD, null, 404); return { video: v }; });
route('PATCH', '/api/videos/:id', (b, p) => ({ video: apply(findVideo(p.id), b) }));
route('DELETE', '/api/videos/:id', (b, p) => {
  const v = findVideo(p.id);
  db.videos = db.videos.filter((x) => x.id !== p.id);
  for (const i of db.ideas) if (i.videoId === p.id) { i.videoId = null; i.status = 'saved'; }
  for (const c of db.chats) if (c.videoId === p.id) c.videoId = null;
  const used = new Set(db.videos.flatMap((x) => (x.thumbs || []).flatMap((t) => t.images || (t.image ? [t.image] : []))));
  let dropped = false;
  for (const f of (v.thumbs || []).flatMap((t) => t.images || [])) if (!used.has(f) && files[f]) { delete files[f]; dropped = true; }
  if (dropped) saveFiles();
  return { deleted: p.id };
});
route('POST', '/api/videos/reorder', (b) => {
  if (!STAGES.includes(b.stage)) throw bad('Unknown stage.');
  (Array.isArray(b.ids) ? b.ids : []).slice(0, 500).forEach((id, i) => {
    const v = db.videos.find((x) => x.id === id); if (!v) return;
    if (v.stage !== b.stage) { v.stage = b.stage; if (b.stage === 'published' && !v.publishedAt) v.publishedAt = now(); }
    v.order = i + 1; v.updatedAt = now();
  });
  return { ok: true };
});
route('POST', '/api/videos/:id/restore', (b, p) => {
  if (!LONG.includes(b.field)) throw bad('Only outlines, scripts, descriptions and notes have versions.');
  const v = findVideo(p.id); const list = (v.versions[b.field] = v.versions[b.field] || []);
  const pick = list[Number(b.index)]; if (!pick) throw bad('That version is gone. Reload the page to see the current list.', { label: 'Reload', href: null }, null, 404);
  const cur = v[b.field];
  list.splice(Number(b.index), 1);
  if (String(cur || '').trim()) list.unshift({ at: now(), by: 'Before restore', text: cur });
  v.versions[b.field] = list.slice(0, 10);
  v[b.field] = pick.text; v.updatedAt = now();
  return { video: v };
});
route('POST', '/api/videos/:id/thumbs/upload', (b, p) => {
  const m = String(b.dataUrl || '').match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw bad('Upload a PNG, JPG or WebP image.');
  if (m[2].length * 0.75 > 6 * 1024 * 1024) throw bad('That image is over 6 MB. Export it smaller (1280 by 720 is plenty) and upload again.', null, null, 413);
  const v = findVideo(p.id);
  const file = uid('up_') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  files[file] = b.dataUrl; saveFiles();
  v.thumbs = [{ id: uid('th_'), concept: str(b.name, 120) || 'Uploaded thumbnail', focal: '', emotion: '', composition: '', colors: '', pairs: '', image: file, images: [file], picked: !(v.thumbs || []).some((t) => t.picked), uploaded: true, at: now() }, ...(v.thumbs || [])].slice(0, 16);
  v.updatedAt = now();
  return { video: v };
});

/* AI work on a video. Every step plays back on the sample video. */
const LABELS = { outline: 'Writing the outline', script: 'Writing the script', hooks: 'Writing hooks', titles: 'Writing titles', thumbs: 'Writing thumbnail concepts', description: 'Writing the description', score: 'Scoring this video' };
const TABS = { outline: 'outline', script: 'script', improve: 'script', hooks: 'overview', titles: 'titles', thumbs: 'thumbs', description: 'publish', score: 'overview' };
const onlySample = (task) => bad(`In the demo, AI playback runs on one sample video, ${SHOWCASE_TITLE}. Open it to watch this step.`, { label: 'Open the sample video', href: `#video/${SHOWCASE}/${TABS[task] || 'outline'}` }, 'demo');
const alt = (v, field, a, b) => (String(v[field] || '').trim() === a.trim() ? b : a);
route('POST', '/api/ai/video', (b) => {
  findVideo(b.videoId);
  const field = LONG.includes(b.field) ? b.field : 'script';
  const cont = b.task === 'improve' && /^continue/i.test(String(b.instruction || '')) && field === 'script';
  const label = b.task === 'improve' ? (cont ? 'Continuing the script' : 'Rewriting the ' + field) : LABELS[b.task] || 'Working';
  if (!['outline', 'script', 'improve', 'hooks', 'titles', 'thumbs', 'description', 'score'].includes(b.task)) throw bad('Unknown video task.');
  if (b.videoId !== SHOWCASE) throw onlySample(b.task);
  if (cont) throw bad('The sample script is already complete, so there is nothing to continue. Try Rewrite instead.', { label: 'Open the script', href: `#video/${SHOWCASE}/script` }, 'demo');
  return startJob(`video:${b.videoId}:${b.task}`, label, async (job) => {
    const id = b.videoId; const task = b.task;
    const set = db.settings;
    const saveField = (f, text, by) => { const x = gone(id); pushVersion(x, f, 'Before ' + by); x[f] = text; x.updatedAt = now(); if (f === 'outline' && x.stage === 'idea') x.stage = 'outline'; if (f === 'script' && (x.stage === 'idea' || x.stage === 'outline')) x.stage = 'script'; return x; };
    let v = gone(id);
    if (task === 'outline' || (task === 'script' && !String(v.outline || '').trim())) {
      if (task === 'script') say(job, 'No outline yet, so writing one first');
      say(job, 'Writing the outline');
      const text = alt(v, 'outline', play.OUTLINE, play.OUTLINE_2);
      await pause(job, 700);
      await typeOut(job, text, 3800, { delta: false });
      v = saveField('outline', text, 'AI outline');
      if (task === 'outline') { say(job, 'Saved the outline'); return { video: v, field: 'outline', by: 'Demo playback' }; }
      persist();
    }
    if (task === 'script') {
      const target = Math.round((v.length || 6) * (set.wpm || 150));
      say(job, `Writing the full script, about ${target.toLocaleString('en-US')} words`);
      const text = alt(v, 'script', play.SCRIPT, play.SCRIPT_2);
      await pause(job, 900);
      await typeOut(job, text, 9000);
      v = saveField('script', text, 'AI script');
      say(job, `Saved the script, ${words(text).toLocaleString('en-US')} words`);
      return { video: v, field: 'script', by: 'Demo playback' };
    }
    if (task === 'improve') {
      if (!String(v[field] || '').trim()) throw bad(`There is no ${field} to rewrite yet. Write one first or press Write ${field}.`, null, null, 409);
      if (field !== 'script' && field !== 'outline') throw bad(`In the demo, rewrites play back on the outline and the script. Edit the ${field} by hand, or sign in with your own account to rewrite it with AI.`, { label: 'Open the script', href: `#video/${SHOWCASE}/script` }, 'demo');
      say(job, `Rewriting the ${field}`);
      const text = field === 'outline' ? alt(v, 'outline', play.OUTLINE_2, play.OUTLINE) : alt(v, 'script', play.SCRIPT_2, play.SCRIPT);
      await pause(job, 900);
      await typeOut(job, text, field === 'script' ? 7000 : 3500);
      v = saveField(field, text, 'AI rewrite');
      say(job, `Saved the new ${field}. The old one is in Versions`);
      return { video: v, field, by: 'Demo playback' };
    }
    if (task === 'score') {
      if (v.stage === 'published') throw bad('This video is already published, so there is nothing left to predict. Optimize reviews published videos against their real numbers.', { label: 'Open Optimize', href: '#optimize' }, 'published');
      const mine = ((db.channel && db.channel.videos) || []).filter((y) => !y.short).sort((a, c) => c.outlier - a.outlier);
      const tracked = (db.creators || []).reduce((n, c) => n + (c.videos || []).filter((y) => y.outlier >= 3).length, 0);
      say(job, `Scoring "${String(v.title).slice(0, 60)}" against videos that beat their channel`);
      await pause(job, 700);
      await typeOut(job, play.SCORE.verdict + ' ' + play.SCORE.fixes.map((f) => f.change).join(' '), 2400, { delta: false });
      const x = gone(id);
      const th = (x.thumbs || []).filter((t) => t.concept && !(t.uploaded && !t.focal && !t.composition)); const thumb = th.find((t) => t.picked) || th[0];
      const title = ((x.titles || []).find((t) => t.picked) || {}).text || x.title;
      const hook = x.hook || ((x.hooks || []).find((h) => h.picked) || {}).text || '';
      const missing = [!thumb && 'thumbnail', !hook && 'hook'].filter(Boolean);
      const W = { topic: 30, title: 25, thumbnail: 20, hook: 15, fit: 10 };
      const parts = Object.keys(W).filter((k) => !missing.includes(k)).map((k) => ({ key: k, weight: W[k], score: play.SCORE.parts[k][0], note: play.SCORE.parts[k][1] }));
      const total = Math.round((parts.reduce((a, p) => a + p.score * p.weight, 0) / parts.reduce((a, p) => a + p.weight, 0)) * 10);
      const src = (x.sources || [])[0];
      const closest = [src && { title: src.title, channel: src.channel, outlier: src.outlier, mine: false, why: play.SCORE.close[0] }, mine[0] && { title: mine[0].title, channel: db.channel.title, outlier: mine[0].outlier, mine: true, why: play.SCORE.close[1] }].filter(Boolean);
      const prev = x.potential ? { score: x.potential.score, at: x.potential.at } : null;
      x.potential = { score: total, band: total >= 80 ? 'strong' : total >= 65 ? 'promising' : total >= 50 ? 'average' : 'weak', parts, missing, verdict: play.SCORE.verdict, strengths: play.SCORE.strengths, fixes: play.SCORE.fixes.filter((f) => !missing.includes(f.part)),
        closest, inputs: { title, hook, thumb: thumb ? thumb.concept : '', angle: x.angle || '', why: x.why || '' }, basis: { mine: Math.min(13, mine.length), tracked: Math.min(12, tracked), saved: Math.min(8, (db.saved || []).length), typical: (db.channel && db.channel.median) || 0 }, prev, at: now(), by: 'Demo playback' };
      x.updatedAt = now();
      say(job, `Saved the score: ${total} out of 100`);
      return { video: x, score: total, by: 'Demo playback' };
    }
    if (task === 'hooks') {
      say(job, 'Writing five hooks');
      await pause(job, 600);
      await typeOut(job, play.HOOKS.map((h) => h.text).join(' '), 2600, { delta: false });
      const x = gone(id);
      x.hooks = [...play.HOOKS.map((h) => ({ id: uid('h_'), ...h, picked: false })), ...(x.hooks || []).filter((h) => h.picked)].slice(0, 12); x.updatedAt = now();
      say(job, 'Saved five hooks');
      return { video: x, by: 'Demo playback' };
    }
    if (task === 'titles') {
      say(job, 'Writing ten titles');
      await pause(job, 600);
      const have = new Set((v.titles || []).map((t) => t.text.toLowerCase()));
      const fresh = play.TITLES.filter((t) => !have.has(t.text.toLowerCase())).map((t) => ({ id: uid('t_'), ...t, picked: false, at: now() }));
      if (!fresh.length) throw bad('The demo has written every sample title for this video. Pick one of them, or sign in with your own account for more.', null, 'demo');
      await typeOut(job, fresh.map((t) => t.text + ' ' + t.why).join(' '), 2600, { delta: false });
      const x = gone(id);
      x.titles = [...(x.titles || []).filter((t) => t.picked), ...fresh, ...(x.titles || []).filter((t) => !t.picked)].slice(0, 40); x.updatedAt = now();
      say(job, `Saved ${fresh.length} titles`);
      return { video: x, by: 'Demo playback' };
    }
    if (task === 'thumbs') {
      say(job, 'Writing four thumbnail concepts');
      await pause(job, 600);
      await typeOut(job, play.THUMBS.map((c) => c.concept).join(' '), 2600, { delta: false });
      const x = gone(id);
      const list = play.THUMBS.map(({ draw, ...c }) => ({ id: uid('th_'), ...c, image: null, images: [], picked: false, uploaded: false, at: now() }));
      x.thumbs = [...list, ...(x.thumbs || [])].slice(0, 16); x.updatedAt = now();
      say(job, `Saved ${list.length} thumbnail concepts`);
      return { video: x, by: 'Demo playback' };
    }
    if (task === 'description') {
      const ch = chapters(v.script, set.wpm || 150);
      say(job, 'Writing the description, tags and pinned comment');
      await pause(job, 600);
      const desc = play.DESCRIPTION(ch);
      await typeOut(job, desc + ' ' + play.TAGS.join(' ') + ' ' + play.PINNED, 3000, { delta: false });
      const x = gone(id);
      pushVersion(x, 'description', 'Before AI description');
      x.description = desc; x.tags = [...play.TAGS]; x.pinned = play.PINNED; if (ch) x.chapters = ch; x.updatedAt = now();
      say(job, 'Saved the description, tags and pinned comment');
      return { video: x, by: 'Demo playback' };
    }
    throw bad('Unknown video task.');
  });
});

route('POST', '/api/ai/thumbnail', (b) => {
  const v = findVideo(b.videoId);
  if (b.videoId !== SHOWCASE) throw bad(`In the demo, thumbnails are drawn for the sample video, ${SHOWCASE_TITLE}. Open it to watch a drawing, or upload your own image here.`, { label: 'Open the sample video', href: `#video/${SHOWCASE}/thumbs` }, 'demo');
  const c = (v.thumbs || []).find((t) => t.id === b.thumbId);
  if (!c) throw bad('That thumbnail concept is gone. Write new concepts and try again.', null, null, 404);
  return startJob('thumb:' + b.thumbId, 'Drawing a thumbnail', async (job) => {
    say(job, 'Drawing the thumbnail');
    await pause(job, 4200);
    const x = gone(b.videoId);
    const t = (x.thumbs || []).find((y) => y.id === b.thumbId);
    const match = play.THUMBS.find((p) => p.concept === (t && t.concept));
    const have = (t && (t.images || [])) || [];
    let file = match ? match.draw : 'demo_onboard_a.webp';
    if (have[0] === file) file = file === 'demo_onboard_a.webp' ? 'demo_onboard_b.webp' : 'demo_onboard_a.webp';
    if (t) { t.images = [file, ...have.filter((f) => f !== file)].slice(0, 6); t.image = file; }
    x.updatedAt = now();
    say(job, 'Saved the thumbnail');
    return { video: x, file, model: 'Demo playback' };
  });
});

/* AI Chat */
const findChat = (id) => db.chats.find((x) => x.id === id);
route('POST', '/api/chats', (b) => {
  const c = { id: uid('c_'), title: clip(str(b.title, 200) || 'New chat', 70), createdAt: now(), updatedAt: now(), videoId: b.videoId || null, messages: [] };
  db.chats.unshift(c);
  return { chat: c };
});
route('GET', '/api/chats/:id', (b, p) => { const c = findChat(p.id); if (!c) throw bad('That chat is gone. It may have been deleted in another tab.', { label: 'Start a new chat', href: '#chat' }, null, 404); return { chat: c }; });
route('PATCH', '/api/chats/:id', (b, p) => { const c = findChat(p.id); if (!c) throw bad('That chat is gone.', { label: 'Start a new chat', href: '#chat' }, null, 404); if (str(b.title, 70)) c.title = str(b.title, 70); return { chat: c }; });
route('DELETE', '/api/chats/:id', (b, p) => { db.chats = db.chats.filter((x) => x.id !== p.id); return { deleted: p.id }; });
route('POST', '/api/ai/chat', (b) => {
  const q = str(b.text, 20000); if (!q) throw bad('Type a message first.');
  const ctx = b.ctx && typeof b.ctx === 'object' ? b.ctx : {};
  const known = b.chatId && findChat(b.chatId);
  if (known && running('chat:' + b.chatId)) throw bad('The AI is still answering in this chat. Wait for it to finish, or press Stop first.', null, null, 409);
  const video = str(ctx.video, 40) || (known && known.videoId) || null;
  let reply = play.answer(q, video, SHOWCASE);
  // Continue after Stop: the rest of the answer that was cut off.
  if (!reply && known && /^(please )?(continue|keep going|go on|carry on|finish( the answer| it)?)\b/i.test(q.trim())) {
    const msgs = known.messages; const last = msgs[msgs.length - 1];
    const asked = [...msgs].reverse().find((m) => m.role === 'user');
    const full = last && last.stopped && asked ? play.answer(asked.text, video, SHOWCASE) : '';
    const done = last ? String(last.text).replace(/\n\n\(Stopped\.\)$/, '') : '';
    if (full) reply = full.startsWith(done) && full.length > done.length ? full.slice(done.length).trimStart() : full;
  }
  if (!reply) {
    if (play.isVideoQuestion(q)) throw bad(`In the demo, AI Chat answers questions about one sample video, ${SHOWCASE_TITLE}. Open it and press Ask AI to try them.`, { label: 'Open the sample video', href: `#video/${SHOWCASE}` }, 'demo');
    throw bad('The demo plays back answers to the suggested questions. Pick one of them, or sign in with your own account to ask anything.', { label: 'See the suggestions', href: '#chat/new' }, 'demo');
  }
  const id = known ? b.chatId : dispatch('POST', '/api/chats', { title: q.split('\n')[0], videoId: str(ctx.video, 40) || null }).chat.id;
  return startJob('chat:' + id, 'Answering in chat', async (job) => {
    const user = { id: uid('m_'), role: 'user', text: q, at: now(), ctx: { dna: ctx.dna !== false, board: ctx.board !== false, outliers: !!ctx.outliers, video: ctx.video || null } };
    const c = findChat(id);
    if (!c) throw bad('That chat was deleted while the AI was answering.', { label: 'Start a new chat', href: '#chat' }, null, 404);
    c.messages.push(user); if (c.messages.length === 1 || c.title === 'New chat') c.title = clip(q.split('\n')[0], 70); c.updatedAt = now();
    persist();
    job.push({ type: 'chat', chatId: id, message: clone(user) });
    say(job, 'Thinking');
    const save = (text, extra = {}) => {
      const x = findChat(id); if (!x) throw bad('That chat was deleted while the AI was answering.', { label: 'Start a new chat', href: '#chat' }, null, 404);
      const m = { id: uid('m_'), role: 'assistant', text, at: now(), by: 'Demo playback', ...extra };
      x.messages.push(m); x.updatedAt = now();
      return { m, meta: { id: x.id, title: x.title, updatedAt: x.updatedAt, count: x.messages.length, videoId: x.videoId || null } };
    };
    try {
      await pause(job, 1300);
      say(job, 'Writing');
      const text = await typeOut(job, reply, Math.min(9000, 2500 + reply.length * 4));
      const { m, meta } = save(text);
      return { chatId: id, message: m, chat: meta };
    } catch (e) {
      if (e.code === 'stopped' && job.partial.trim()) { const { m } = save(job.partial.trim() + '\n\n(Stopped.)', { stopped: true }); return { chatId: id, message: m, stopped: true }; }
      const x = findChat(id);
      if (x) { const i = x.messages.lastIndexOf(x.messages.find((y) => y.id === user.id)); if (i >= 0) x.messages.splice(i, 1); if (!x.messages.length) db.chats = db.chats.filter((y) => y.id !== id); }
      throw e;
    }
  });
});

/* jobs */
route('POST', '/api/ai/stop', (b) => { const j = JOBS.get(b.job); if (!j || j.done) return { stopped: false }; j.stop = true; return { stopped: true }; });

/* connections: nothing to connect in the demo */
const keysNeedAccount = () => { throw bad('The demo plays back sample AI work, so it never needs a key. Sign in with your own account to connect an AI or YouTube.', LEAVE, 'demo'); };
route('PUT', '/api/connections/:p', keysNeedAccount);
route('PATCH', '/api/connections/:p', keysNeedAccount);
route('DELETE', '/api/connections/:p', keysNeedAccount);
route('POST', '/api/connections/:p/test', keysNeedAccount);

/* tracked channels and your channel */
const ytNeedsAccount = () => { throw bad('Adding channels reads live numbers from YouTube, which needs your own account and key. The demo comes with five tracked channels and a sample channel of its own.', LEAVE, 'demo'); };
route('POST', '/api/youtube/channel', (b) => {
  if (db.channel && String(b.input || '').includes(db.channel.channelId)) { db.channel.refreshedAt = now(); return { channel: db.channel }; }
  return ytNeedsAccount();
});
/* optimize: a scripted review of one of the sample channel's videos */
route('POST', '/api/ai/optimize', (b) => {
  const v = db.channel && (db.channel.videos || []).find((x) => x.id === b.id);
  if (!v) throw bad('That video is not in the sample channel any more.', { label: 'Open Optimize', href: '#optimize' }, 'not_found', 404);
  return startJob('optimize:' + v.id, 'Reviewing a published video', async (job) => {
    const others = db.channel.videos.filter((x) => x.id !== v.id).sort((a, c) => c.outlier - a.outlier);
    say(job, `Reading "${clip(v.title, 60)}" next to ${others.length} of your videos`);
    await pause(job, 1500);
    say(job, 'Comparing it with outliers on the channels you track');
    await pause(job, 1300);
    say(job, 'Writing new titles and thumbnail concepts');
    const r = play.optimize(v, others);
    await typeOut(job, r.verdict + ' ' + r.titles.map((t) => t.text + ' ' + t.why).join(' '), 2400, { delta: false });
    const report = { id: v.id, title: v.title, thumb: v.thumb || '', views: v.views, outlier: v.outlier, published: v.published, short: false, typical: db.channel.median, ...clone(r), basis: { mine: others.length, tracked: 8 }, at: now(), by: 'Demo playback' };
    db.optimize = db.optimize || { reports: [] };
    db.optimize.reports = [report, ...db.optimize.reports.filter((x) => x.id !== v.id)].slice(0, 40);
    say(job, 'Saved the review');
    return { report: v.id };
  });
});
route('DELETE', '/api/optimize/:id', (b, p) => { db.optimize = { reports: ((db.optimize || {}).reports || []).filter((x) => x.id !== p.id) }; return { optimize: db.optimize }; });

route('DELETE', '/api/youtube/channel', () => { db.channel = null; db.study = null; return { channel: null }; });
// The study of the sample channel: scripted topics, with every number counted from the sample videos.
function buildStudy() {
  const c = db.channel; if (!c || !(c.videos || []).length) return null;
  const med = (xs) => { const a = xs.slice().sort((p, q) => p - q); const m = Math.floor(a.length / 2); return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : 0; };
  const long = c.videos.filter((v) => !v.short); const byOut = long.slice().sort((a, b) => b.outlier - a.outlier);
  const slim = (v) => ({ id: v.id, title: v.title, views: v.views, outlier: v.outlier, thumb: v.thumb || '' });
  const topics = play.STUDY.topics.map(([name, ids, note]) => {
    const vs = long.filter((v) => ids.includes(v.id)); if (!vs.length) return null;
    const top = vs.slice().sort((a, b) => b.outlier - a.outlier)[0];
    return { name, note, count: vs.length, share: Math.round((vs.length / long.length) * 100), multiple: Math.round(med(vs.map((v) => v.outlier)) * 10) / 10, views: Math.round(med(vs.map((v) => v.views))), best: { id: top.id, title: top.title, outlier: top.outlier, views: top.views } };
  }).filter(Boolean).sort((a, b) => b.multiple - a.multiple);
  const perf = { videos: c.videos.length, long: long.length, shorts: c.videos.length - long.length, typical: c.median || 0, typicalShort: 0, uploads90: c.videos.length, length: 0, hits: long.filter((v) => v.outlier >= 2).length, misses: 0, trend: null, best: byOut.slice(0, 3).map(slim), worst: byOut.slice(-3).reverse().map(slim) };
  return { channelId: c.channelId, title: c.title, niche: play.STUDY.niche, audience: play.STUDY.audience, summary: play.STUDY.summary, topics, sorted: topics.reduce((n, t) => n + t.count, 0), perf, working: play.STUDY.working, notWorking: play.STUDY.notWorking, next: play.STUDY.next, basis: long.length, refreshedAt: c.refreshedAt || null, at: now(), by: 'Demo playback' };
}
route('POST', '/api/ai/study', () => {
  if (!db.channel) throw bad('Connect your own channel first, so there are videos to study.', { label: 'Connect your channel', href: '#outliers/mine' }, 'no_channel', 409);
  return startJob('study', 'Studying your channel', async (job) => {
    say(job, `Studying ${db.channel.videos.length} videos from ${db.channel.title}`);
    await pause(job, 1200);
    say(job, 'Sorting the videos into topics');
    await typeOut(job, play.STUDY.summary + ' ' + play.STUDY.working.join(' '), 2400, { delta: false });
    db.study = buildStudy();
    say(job, `Saved the study: ${db.study.topics.length} topics`);
    return { study: db.study };
  });
});
route('DELETE', '/api/study', () => { db.study = null; return { study: null }; });
route('POST', '/api/creators', ytNeedsAccount);
route('POST', '/api/creators/:id/refresh', (b, p) => {
  const c = db.creators.find((x) => x.id === p.id); if (!c) throw bad('That channel is not on your list any more.', { label: 'Reload', href: null }, null, 404);
  c.refreshedAt = now();
  return { creator: c };
});
route('DELETE', '/api/creators/:id', (b, p) => { db.creators = db.creators.filter((c) => c.id !== p.id); return { deleted: p.id }; });
route('POST', '/api/creators/refresh-all', () => startJob('creators', 'Refreshing tracked channels', async (job) => {
  const list = db.creators.map((c) => ({ id: c.id, title: c.title }));
  for (const [i, c] of list.entries()) { say(job, `Reading ${c.title} (${i + 1} of ${list.length})`); await pause(job, 700); const x = db.creators.find((y) => y.id === c.id); if (x) x.refreshedAt = now(); }
  return { refreshed: list.length, failed: [] };
}));

/* saved outliers */
route('POST', '/api/saved', (b) => {
  const item = { key: str(b.kind, 20) + ':' + str(b.id, 40), kind: str(b.kind, 20), id: str(b.id, 40), title: str(b.title, 200), channel: str(b.channel, 120), thumb: str(b.thumb, 400), url: str(b.url, 400), outlier: Number(b.outlier) || null, views: Number(b.views) || 0, at: now() };
  if (!item.id || !item.title) throw bad('Nothing to save.');
  db.saved = [item, ...db.saved.filter((s) => s.key !== item.key)].slice(0, 500);
  return { saved: db.saved };
});
route('DELETE', '/api/saved/:key', (b, p) => { db.saved = db.saved.filter((s) => s.key !== p.key); return { saved: db.saved }; });

/* export, import, reset */
const KEEP = ['settings', 'profile', 'interview', 'ideas', 'batches', 'videos', 'chats', 'creators', 'channel', 'saved', 'optimize'];
route('GET', '/api/export', () => ({ app: brand.name, exportedAt: now(), ...Object.fromEntries(KEEP.map((k) => [k, db[k]])) }));
route('POST', '/api/import', (b) => {
  const x = b.data || b;
  if (!x || !isAppBackup(x.app) || typeof x.settings !== 'object' || !Array.isArray(x.videos)) throw bad('That file is not a ' + brand.name + ' export. Use a file made with Export in Settings.');
  const base = empty(); const next = empty();
  for (const k of KEEP) if (x[k] !== undefined) next[k] = clone(x[k]);
  // Like the server's migrate(): older files get the fields newer versions added.
  next.settings = { ...base.settings, ...(next.settings || {}), rules: { ...base.settings.rules, ...((next.settings || {}).rules || {}) }, theme: db.settings.theme };
  next.interview = { ...base.interview, ...(next.interview || {}) };
  for (const k of ['ideas', 'batches', 'videos', 'chats', 'creators', 'saved']) if (!Array.isArray(next[k])) next[k] = [];
  for (const v of next.videos) { if (!STAGES.includes(v.stage)) v.stage = 'idea'; v.versions = v.versions || {}; v.checklist = v.checklist || {}; for (const k of ['titles', 'thumbs', 'hooks', 'tags', 'sources']) if (!Array.isArray(v[k])) v[k] = []; }
  for (const c of next.chats) if (!Array.isArray(c.messages)) c.messages = [];
  db = { ...next, pool: db.pool || [] };
  return { ok: true };
});
route('POST', '/api/reset', (b) => {
  if (b.confirm !== 'RESET') throw bad('Type RESET to confirm.');
  db = { ...empty(), pool: db.pool || [] };
  return { ok: true };
});
function empty() {
  return {
    settings: { name: '', channel: '', theme: db.settings.theme, tz: db.settings.tz, ideasPerDay: 5, autoIdeas: true, ideasHour: 6, wpm: 150, defaultLength: 10, thumbText: 'none', provider: 'auto', rules: { dashes: true, exclaim: true, emoji: true, hype: true, contrast: true, oneCta: true }, prompter: null, onboarded: true },
    profile: null, interview: { status: 'idle', turns: [], coverage: {}, startedAt: null, finishedAt: null }, ideas: [], batches: [], videos: [], chats: [], creators: [], channel: null, saved: [],
  };
}

/* ---------- what api.js calls ---------- */
export function call(method, path, body) {
  if (!db) return Promise.reject(new ApiError('The demo is not running any more. Reload the page to start it again.', { fix: { label: 'Reload', href: null }, code: 'demo' }));
  try {
    let out = dispatch(method, path, body);
    if (out instanceof Job) out = { job: out.id };
    if (method !== 'GET') persist();
    return Promise.resolve(clone(out));
  } catch (e) { return Promise.reject(toApi(e)); }
}

export async function stream(method, path, body, on = {}) {
  if (!db) throw new ApiError('The demo is not running any more. Reload the page to start it again.', { fix: { label: 'Reload', href: null }, code: 'demo' });
  const p = String(path || '').split('?')[0];
  let job;
  const m = /^\/api\/jobs\/([^/]+)$/.exec(p);
  if (method === 'GET' && m) {
    job = JOBS.get(decodeURIComponent(m[1]));
    if (!job) throw new ApiError('That work already finished. Reload to see the result.', { status: 404, fix: { label: 'Reload', href: null }, code: 'gone' });
  } else {
    let out;
    try { out = dispatch(method, p, body); } catch (e) { throw toApi(e); }
    persist();
    if (!(out instanceof Job)) return clone(out);
    job = out;
  }
  return new Promise((resolve, reject) => {
    const each = (ev) => {
      if (ev.type === 'status') on.status && on.status(ev.text);
      else if (ev.type === 'progress') on.progress && on.progress(ev.chars);
      else if (ev.type === 'delta') on.delta && on.delta(ev.text);
      else if (ev.type === 'chat') on.chat && on.chat(clone(ev));
      else if (ev.type === 'done') { const { type: _t, ...rest } = ev; resolve(clone(rest)); }
      else if (ev.type === 'error') reject(new ApiError(ev.error || 'The AI stopped with an error. Try again.', { status: 422, fix: ev.fix || null, code: ev.code || null }));
    };
    // Like the server: a start event, then everything so far, then live events.
    setTimeout(() => {
      const backlog = job.events.slice();
      try { on.start && on.start({ type: 'start', job: job.id, name: job.name, label: job.label }); } catch (e) { console.error(e); }
      for (const ev of backlog) each(ev);
      if (!job.done) job.subs.add(each);
    }, 0);
  });
}

// Pictures in the demo: the sample thumbnails ship with the app, uploads stay in this browser.
export function media(file) {
  if (/^demo_[a-z0-9_]+\.webp$/.test(file)) return 'media/demo/' + file;
  return files[file] || '';
}

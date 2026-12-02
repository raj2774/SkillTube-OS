// YouTube OS API, as one Fetch handler: handle(request) -> Response. AI Studio runs it on Workers for every
// /api request (see src/routes/api/$.ts); the same code runs in Node for tests.
// Data, keys and images live in AI Studio Cloud storage (store.js). Every request loads the newest copy
// first and saves its changes before it answers.
import * as store from './store.js';
import * as ai from './ai.js';
import * as yt from './youtube.js';
import * as jobs from './jobs.js';
import * as ideas from './ideas.js';
import * as interview from './interview.js';
import * as videoAI from './video-ai.js';
import * as videos from './videos.js';
import * as chat from './chat.js';
import * as auth from './auth.js';
import * as cloud from './cloud.js';
import * as who from './ctx.js';
import * as perf from './performance.js';
import * as apify from './apify.js';
import * as research from './research.js';
import * as optimize from './optimize.js';
import * as channels from './channels.js';
import * as breakdown from './breakdown.js';
import * as potential from './potential.js';
import * as study from './study.js';
import * as allowance from './allowance.js';
import { uid, now, str, arr, num, bad, json, failure, dayKey, validTz, localHour, clone, sleep } from './util.js';
import { APP_NAME, APP_NAMES } from './brand.js';

const PROVIDERS = [...ai.ORDER];
const LIMIT = 9.5e6;

/* ---------- state sent to the browser (never any keys) ---------- */
const mask = (k) => (k ? k.slice(0, Math.min(7, k.length - 4)) + '\u2026' + k.slice(-4) : '');
function connections() {
  // Only a person's own keys are described here. A shared starter key shows as connected and nothing more:
  // no part of it, no account name, no model list beyond the one it runs on.
  const s = store.ownSecrets(); const eff = store.getSecrets(); const out = {};
  for (const p of PROVIDERS) {
    const c = s[p] || {}; const P = ai.PROVIDERS[p];
    if (p === 'openrouter' && !c.key && eff.openrouter && eff.openrouter.starter) { out[p] = { name: P.name, connected: true, starter: true, masked: '', model: eff.openrouter.model, models: eff.openrouter.models, keyUrl: P.keyUrl, billingUrl: P.billingUrl, hint: P.hint, checkedAt: null }; continue; }
    out[p] = { name: P.name, connected: !!c.key, masked: mask(c.key), model: c.key ? (c.model || ai.pickModel(p, ai.modelsFor(p), P.prefer)) : '', models: ai.modelsFor(p).slice(0, 80), keyUrl: P.keyUrl, billingUrl: P.billingUrl, hint: P.hint, checkedAt: c.checkedAt || null };
  }
  const y = s.youtube || {};
  out.youtube = { name: 'YouTube Data API', connected: !!y.key, masked: mask(y.key), keyUrl: yt.KEYS_URL, enableUrl: yt.ENABLE_URL, checkedAt: y.checkedAt || null };
  const a = s.apify || {};
  if (!a.key && eff.apify && eff.apify.starter) { out.apify = { name: 'Apify', connected: true, starter: true, masked: '', keyUrl: apify.KEYS_URL, billingUrl: apify.BILLING_URL, username: '', checkedAt: null }; return out; }
  out.apify = { name: 'Apify', connected: !!a.key, masked: mask(a.key), keyUrl: apify.KEYS_URL, billingUrl: apify.BILLING_URL, username: a.username || '', checkedAt: a.checkedAt || null };
  return out;
}
function state() {
  const d = store.get();
  return {
    settings: d.settings, profile: d.profile, interview: interview.upgrade(clone({ interview: d.interview, profile: d.profile })), ideas: d.ideas, batches: d.batches.slice(0, 60), videos: d.videos,
    chats: chat.metas(d), creators: d.creators.map((c) => ({ ...c, videos: (c.videos || []).slice(0, 60) })), channel: d.channel, saved: d.saved,
    learnings: d.learnings || null, study: d.study || null, watch: d.watch || { dismissed: [] }, research: d.research || { searches: [] }, channelSource: channels.source(), breakdowns: d.breakdowns || [], optimize: d.optimize || { reports: [] },
    starter: allowance.status(), connections: connections(), ai: { connected: ai.connected().length > 0, canDraw: ai.canDraw(), providers: ai.connected() },
    today: dayKey(d.settings.tz), hasToday: ideas.hasToday(d), jobs: jobs.list(), checklists: videos.CHECKLIST, stages: store.STAGES,
    interviewCards: interview.CARDS, interviewFormats: interview.FORMATS, interviewMin: interview.MIN, account: auth.account(), storage: 'cloud', version: 1,
  };
}

/* ---------- streaming: one JSON object per line, heartbeat every 10 seconds ---------- */
// Each stream drains its own copy of the job's events in its own request, so a stream never touches another
// request's I/O. The request that started the job keeps it alive with waitUntil after the tab closes.
const enc = new TextEncoder();
const line = (ev) => JSON.stringify(ev) + '\n';
function stream(job, { owner, waitUntil, head }) {
  const sub = { buf: [] };
  const backlog = job.events.slice();
  if (!job.done) job.subs.add(sub);
  if (owner && waitUntil && job.promise) waitUntil(job.promise.catch(() => {}));
  let first = true; let closed = false; let lastWrite = Date.now();
  const end = (ctrl) => { job.subs.delete(sub); if (!closed) { closed = true; try { ctrl.close(); } catch { /* already closed */ } } };
  const body = new ReadableStream({
    async pull(ctrl) {
      if (first) {
        first = false; lastWrite = Date.now();
        ctrl.enqueue(enc.encode([{ type: 'start', job: job.id, name: job.name, label: job.label }, ...backlog].map(line).join('')));
        if (job.done && !sub.buf.length) end(ctrl);
        return;
      }
      for (;;) {
        if (closed) return;
        if (sub.buf.length) { const evs = sub.buf.splice(0); ctrl.enqueue(enc.encode(evs.map(line).join(''))); lastWrite = Date.now(); return; }
        if (job.done || jobs.reap(job)) { if (sub.buf.length) continue; end(ctrl); return; }
        if (Date.now() - lastWrite > 10000) { ctrl.enqueue(enc.encode(line({ type: 'ping', t: Date.now() }))); lastWrite = Date.now(); return; }
        await sleep(120);
      }
    },
    cancel() { closed = true; job.subs.delete(sub); },
  });
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', ...head } });
}

/* ---------- router ---------- */
const routes = [];
const route = (method, pattern, handler, opts = {}) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler, ...opts });
};

/* ---------- auth: one account per person ---------- */
const tries = new Map();
function cookies(request) { const o = {}; for (const part of String(request.headers.get('cookie') || '').split(';')) { const i = part.indexOf('='); if (i > 0) { try { o[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* bad cookie */ } } } return o; }
const sessionOf = (request) => { const c = cookies(request); return c['__Host-ytos'] || c.ytos || ''; };
const secureReq = (request) => new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
const ipOf = (request) => request.headers.get('cf-connecting-ip') || (request.ip) || 'local';
// Over https the cookie works inside the AI Studio preview frame too (SameSite=None, Partitioned).
function sessionCookies(request, value) {
  const age = value ? 2592000 : 0;
  if (secureReq(request)) return [`__Host-ytos=${value}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${age}`, ...(value ? [] : ['ytos=; HttpOnly; Path=/; Max-Age=0'])];
  return [`ytos=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}`];
}
function limited(request) {
  const ip = ipOf(request); const t = (tries.get(ip) || []).filter((x) => Date.now() - x < 600000);
  if (t.length >= 10) throw bad('Too many tries. Wait ten minutes, then try again.', 429, null, 'slow_down');
  return { fail() { t.push(Date.now()); tries.set(ip, t); }, ok() { tries.delete(ip); } };
}

route('GET', '/api/health', () => ({ ok: true, at: now() }), { open: true });
route('GET', '/api/auth', (request) => auth.status(sessionOf(request)), { open: true });
route('POST', '/api/auth/setup', async (request, b, p, ctx) => {
  const lim = limited(request);
  const o = new URL(request.url).origin;
  const r = await auth.create(b, lim, request.headers.get('origin') || o);
  lim.ok();
  if (r.confirm) return { ok: true, confirm: true };
  ctx.cookies.push(...sessionCookies(request, r.token));
  return { ok: true };
}, { open: true });
route('POST', '/api/auth', async (request, b, p, ctx) => {
  const lim = limited(request);
  const t = await auth.signIn(b, lim);
  lim.ok(); ctx.cookies.push(...sessionCookies(request, t));
  return { ok: true };
}, { open: true });
route('POST', '/api/auth/change', async (request, b, p, ctx) => {
  const lim = limited(request);
  try { const t = await auth.change(b); lim.ok(); ctx.cookies.push(...sessionCookies(request, t)); return { ok: true }; }
  catch (e) { if (e.code === 'wrong') lim.fail(); throw e; }
}, { data: false });
route('POST', '/api/auth/logout', (request, b, p, ctx) => { ctx.cookies.push(...sessionCookies(request, '')); return { ok: true }; }, { open: true });

/* ---------- state and settings ---------- */
route('GET', '/api/state', () => state());
route('PATCH', '/api/settings', (req, b) => store.mutate((d) => {
  const s = d.settings;
  if (b.name !== undefined) s.name = str(b.name, 80);
  if (b.channel !== undefined) s.channel = str(b.channel, 300);
  if (['light', 'dark'].includes(b.theme)) s.theme = b.theme;
  if (b.tz !== undefined) { if (!validTz(b.tz)) throw bad('That timezone is not recognised. Pick one from the list.', 400); s.tz = b.tz; }
  if (b.ideasPerDay !== undefined) s.ideasPerDay = num(b.ideasPerDay, 1, 10, 5);
  if (b.autoIdeas !== undefined) s.autoIdeas = !!b.autoIdeas;
  if (b.ideasHour !== undefined) s.ideasHour = num(b.ideasHour, 0, 23, 6);
  if (b.wpm !== undefined) s.wpm = num(b.wpm, 90, 220, 150);
  if (b.defaultLength !== undefined) s.defaultLength = num(b.defaultLength, 1, 180, 10);
  if (['none', 'short'].includes(b.thumbText)) s.thumbText = b.thumbText;
  if (b.provider !== undefined) s.provider = ['auto', ...PROVIDERS].includes(b.provider) ? b.provider : 'auto';
  if (b.rules && typeof b.rules === 'object') for (const k of Object.keys(s.rules)) if (b.rules[k] !== undefined) s.rules[k] = !!b.rules[k];
  if (b.prompter && typeof b.prompter === 'object') s.prompter = { wpm: Math.round(num(b.prompter.wpm, 60, 260, 150)), size: Math.round(num(b.prompter.size, 28, 96, 44)), mirror: !!b.prompter.mirror };
  if (b.onboarded !== undefined) s.onboarded = !!b.onboarded;
  if (b.alertMultiple !== undefined) s.alertMultiple = num(b.alertMultiple, 1.5, 50, 3);
  return { settings: s };
}));

/* ---------- Channel DNA ---------- */
route('GET', '/api/profile', () => ({ profile: store.get().profile }));
route('PUT', '/api/profile', (req, b) => {
  const dna = interview.normalizeDNA(b.profile || b, store.get().settings.rules);
  return { profile: store.mutate((d) => (d.profile = { ...clone(dna), updatedAt: now(), source: d.profile ? d.profile.source || 'manual' : 'manual', by: d.profile ? d.profile.by || '' : '', edited: true })) };
});
route('DELETE', '/api/profile', () => { store.mutate((d) => { d.profile = null; }); return { profile: null }; });
/* ---------- starter allowance: the owner's shared keys, with a free limit per person ---------- */
route('POST', '/api/starter/join', async (req, b) => { const starter = await allowance.join(str(b.code, 80)); return { starter, connections: connections(), ai: { connected: ai.connected().length > 0, canDraw: ai.canDraw(), providers: ai.connected() }, channelSource: channels.source() }; });

route('POST', '/api/interview/start', (req, b) => ({ interview: interview.start(!!b.fresh) }));
route('PUT', '/api/interview/cards', (req, b) => ({ interview: interview.save(b) }));
route('POST', '/api/interview/analyze', () => {
  const c = store.get().channel;
  if (!c || !Array.isArray(c.videos) || !c.videos.length) throw bad('Connect your own channel first, so there are videos to read.', 409, { label: 'Connect your channel', href: '#outliers/mine' }, 'no_channel');
  ai.resolve({});
  return { job: jobs.run('ivdraft', 'Reading your channel', (job) => interview.analyze(job)) };
});
route('POST', '/api/interview/finish', () => {
  if (interview.filled(interview.upgrade(clone({ interview: store.get().interview, profile: store.get().profile }))) < interview.MIN) throw bad(`Fill in at least ${interview.MIN} cards first, so the DNA has something to work from.`, 409, { label: 'Back to the cards', href: '#dna/interview' }, 'too_few');
  ai.resolve({});
  return { job: jobs.run('dna', 'Building your Channel DNA', (job) => interview.finish(job)) };
});
route('POST', '/api/interview/reset', () => ({ interview: interview.reset() }));

/* ---------- ideas ---------- */
const IDEA_STATUS = ['new', 'saved', 'dismissed'];
route('POST', '/api/ideas', (req, b) => {
  const title = str(b.title, 140); if (!title) throw bad('Give the idea a title first.', 400);
  const day = dayKey(store.get().settings.tz);
  const idea = { id: uid('i_'), title, alt_titles: arr(b.alt_titles, 4, 140), hook: str(b.hook, 900), points: arr(b.points, 10, 200), angle: str(b.angle, 1200), why: str(b.why, 900), framework: str(b.framework, 160), pillar: str(b.pillar, 60), format: str(b.format, 80), thumbnail: str(b.thumbnail, 900), cta: str(b.cta, 400), score: null, note: '', sources: [], chars: title.length, status: 'saved', reason: '', batch: null, day, createdAt: now(), videoId: null, manual: true, from: str(b.from, 40) };
  store.mutate((d) => { d.ideas.unshift(clone(idea)); ideas.trimIdeas(d); });
  return { idea };
});
route('PATCH', '/api/ideas/:id', (req, b, p) => ({ idea: store.mutate((d) => {
  const i = d.ideas.find((x) => x.id === p.id); if (!i) throw bad('That idea is gone. Reload the page to see the current list.', 404);
  if (b.status !== undefined) { if (!IDEA_STATUS.includes(b.status)) throw bad('Unknown idea status.', 400); if (i.status !== 'added') i.status = b.status; }
  if (b.reason !== undefined) i.reason = str(b.reason, 60);
  if (b.note !== undefined) i.note = str(b.note, 300);
  if (b.title !== undefined && str(b.title, 140)) { i.title = str(b.title, 140); i.chars = i.title.length; }
  i.updatedAt = now();
  return i;
}) }));
route('POST', '/api/ideas/:id/add', (req, b, p) => videos.fromIdea(p.id));
route('DELETE', '/api/ideas/:id', (req, b, p) => { store.mutate((d) => { d.ideas = d.ideas.filter((x) => x.id !== p.id); }); return { deleted: p.id }; });

// Today's ideas are written the first time the app is opened after the "Ready from" hour.
// AI Studio apps have no background clock, so nothing runs while every tab is closed.
route('POST', '/api/ai/ideas', (req, b) => {
  const d = store.get();
  if (b.auto) {
    if (!d.settings.autoIdeas || !d.profile || !ai.connected().length) return { skipped: true, reason: 'not ready' };
    // The free allowance is only spent when the person asks for something, never by itself each morning.
    if (ai.resolve({})[0].starter) return { skipped: true, reason: 'starter' };
    if (ideas.hasToday(d) && !jobs.running('ideas')) return { skipped: true, reason: 'done today' };
    if (!jobs.running('ideas') && localHour(d.settings.tz) < (d.settings.ideasHour == null ? 6 : d.settings.ideasHour)) return { skipped: true, reason: 'too early' };
  }
  ai.resolve({});
  return { job: jobs.run('ideas', b.auto ? "Writing today's ideas" : 'Writing new ideas', (job) => ideas.generate(job, { count: b.count, focus: str(b.focus, 600), auto: !!b.auto })) };
});
route('POST', '/api/ai/remix', (req, b) => { ai.resolve({}); return { job: jobs.run('remix:' + str(b.id, 40), 'Remixing an outlier', (job) => ideas.remix(job, b)) }; });

/* ---------- videos ---------- */
route('POST', '/api/videos', (req, b) => ({ video: videos.create(b) }));
route('GET', '/api/videos/:id', (req, b, p) => { const v = store.get().videos.find((x) => x.id === p.id); if (!v) throw bad('That video is no longer on your board.', 404, { label: 'Open the board', href: '#videos' }); return { video: v }; });
route('PATCH', '/api/videos/:id', (req, b, p) => ({ video: videos.patch(p.id, b) }));
route('DELETE', '/api/videos/:id', (req, b, p) => videos.remove(p.id));
route('POST', '/api/videos/reorder', (req, b) => { videos.reorder(b.stage, b.ids); return { ok: true }; });
route('POST', '/api/videos/:id/restore', (req, b, p) => ({ video: videos.restore(p.id, b.field, b.index) }));
route('POST', '/api/videos/:id/thumbs/upload', async (req, b, p) => ({ video: await videos.upload(p.id, b.dataUrl, b.name) }));
route('POST', '/api/ai/video', (req, b) => {
  if (!store.get().videos.some((v) => v.id === b.videoId)) throw bad('That video is no longer on your board.', 404, { label: 'Open the board', href: '#videos' });
  ai.resolve({});
  const field = ['outline', 'script', 'description', 'notes'].includes(b.field) ? b.field : 'script';
  const label = b.task === 'improve' ? (/^continue/i.test(String(b.instruction || '')) && field === 'script' ? 'Continuing the script' : 'Rewriting the ' + field)
    : { outline: 'Writing the outline', script: 'Writing the script', hooks: 'Writing hooks', titles: 'Writing titles', thumbs: 'Writing thumbnail concepts', description: 'Writing the description', shots: 'Writing the shot list', score: 'Scoring this video' }[b.task] || 'Working';
  return { job: jobs.run(`video:${b.videoId}:${b.task}`, label, (job) => (b.task === 'score' ? potential.score(job, { videoId: b.videoId }) : videoAI.run(job, b))) };
});
route('POST', '/api/ai/thumbnail', (req, b) => {
  if (!ai.canDraw()) throw bad('Drawing thumbnails needs an OpenAI or OpenRouter key. Add one in Connections, or upload your own image.', 409, { label: 'Open Connections', href: '#connections' }, 'no_image');
  return { job: jobs.run(`thumb:${b.thumbId}`, 'Drawing a thumbnail', (job) => videoAI.drawThumb(job, b)) };
});

/* ---------- chat ---------- */
route('POST', '/api/chats', (req, b) => ({ chat: chat.create(b.title, b.videoId || null) }));
route('GET', '/api/chats/:id', (req, b, p) => { const c = store.get().chats.find((x) => x.id === p.id); if (!c) throw bad('That chat is gone. It may have been deleted in another tab.', 404, { label: 'Start a new chat', href: '#chat' }); return { chat: c }; });
route('PATCH', '/api/chats/:id', (req, b, p) => ({ chat: store.mutate((d) => { const c = d.chats.find((x) => x.id === p.id); if (!c) throw bad('That chat is gone.', 404); if (str(b.title, 70)) c.title = str(b.title, 70); return c; }) }));
route('DELETE', '/api/chats/:id', (req, b, p) => { store.mutate((d) => { d.chats = d.chats.filter((x) => x.id !== p.id); }); return { deleted: p.id }; });
route('POST', '/api/ai/chat', (req, b) => {
  ai.resolve({});
  const q = str(b.text, 20000); if (!q) throw bad('Type a message first.', 400);
  const ctx = b.ctx && typeof b.ctx === 'object' ? b.ctx : {};
  const known = b.chatId && store.get().chats.some((c) => c.id === b.chatId);
  if (known && jobs.running('chat:' + b.chatId)) throw bad('The AI is still answering in this chat. Wait for it to finish, or press Stop first.', 409);
  // A new chat is created up front, so the work can be found again after a reload.
  const id = known ? b.chatId : chat.create(q.split('\n')[0], str(ctx.video, 40) || null).id;
  return { job: jobs.run('chat:' + id, 'Answering in chat', (job) => chat.send(job, { ...b, ctx, chatId: id })) };
});

/* ---------- jobs ---------- */
route('POST', '/api/ai/stop', (req, b) => ({ stopped: jobs.stop(b.job) }), { data: false });
// Follow work already running, for example after a reload.
route('GET', '/api/jobs/:id', (req, b, p) => {
  const j = jobs.get(p.id);
  if (!j) throw bad('That work already finished. Reload to see the result.', 404, { label: 'Reload', href: null }, 'gone');
  return { job: j };
}, { data: false });

/* ---------- connections ---------- */
route('PUT', '/api/connections/:p', async (req, b, p) => {
  const key = str(b.key, 400);
  if (p.p === 'youtube') {
    if (!/^AIza[\w-]{30,}$/.test(key)) throw bad('That does not look like a YouTube Data API key. They start with AIza and come from Google Cloud.', 400, { label: 'Open Google Cloud credentials', href: yt.KEYS_URL });
    await yt.test(key);
    await store.setSecret('youtube', { key, checkedAt: now() });
    return { connections: connections() };
  }
  if (p.p === 'apify') {
    if (key.length < 20 || /\s/.test(key)) throw bad('That does not look like an Apify API token. Copy it from Apify, under Settings, then API & Integrations.', 400, { label: 'Open Apify tokens', href: apify.KEYS_URL });
    const who = await apify.test(key);
    await store.setSecret('apify', { key, username: who.username, checkedAt: now() });
    return { connections: connections() };
  }
  if (!PROVIDERS.includes(p.p)) throw bad('Unknown connection.', 404);
  const t = await ai.test(p.p, key);
  const models = t.models.slice(0, 120);
  const want = str(b.model, 120);
  const model = want && models.some((m) => m.id === want) ? want : ai.pickModel(p.p, models, ai.PROVIDERS[p.p].prefer);
  await store.setSecret(p.p, { key, model, models, checkedAt: now() });
  return { connections: connections() };
});
route('PATCH', '/api/connections/:p', async (req, b, p) => {
  const s = store.ownSecrets()[p.p];
  if (!s || !s.key) throw bad('Connect this first, then pick a model.', 409, { label: 'Open Connections', href: '#connections' });
  const model = str(b.model, 120);
  if (model && !(s.models || ai.PROVIDERS[p.p].models).some((m) => m.id === model)) throw bad('That model is not on the list for this key. Press Test to refresh the list.', 400);
  if (model) await store.setSecret(p.p, { ...s, model });
  return { connections: connections() };
});
route('DELETE', '/api/connections/:p', async (req, b, p) => { if (![...PROVIDERS, 'youtube', 'apify'].includes(p.p)) throw bad('Unknown connection.', 404); await store.setSecret(p.p, null); return { connections: connections() }; });
route('POST', '/api/connections/:p/test', async (req, b, p) => {
  // Only a key the person saved themselves is tested and saved again. A shared starter key is never
  // written into anyone's own keys.
  const s = store.ownSecrets()[p.p];
  if (!s || !s.key) throw bad('Nothing to test yet. Paste a key first.', 409);
  if (p.p === 'youtube') { await yt.test(s.key); await store.setSecret('youtube', { ...s, checkedAt: now() }); return { ok: true, connections: connections() }; }
  if (p.p === 'apify') { const who = await apify.test(s.key); await store.setSecret('apify', { ...s, username: who.username, checkedAt: now() }); return { ok: true, connections: connections() }; }
  const t = await ai.test(p.p, s.key);
  const models = t.models.slice(0, 120);
  const model = models.some((m) => m.id === s.model) ? s.model : ai.pickModel(p.p, models, ai.PROVIDERS[p.p].prefer);
  await store.setSecret(p.p, { ...s, models, model, checkedAt: now() });
  return { ok: true, connections: connections() };
});

/* ---------- YouTube: my channel and tracked creators ---------- */
const slimVideos = (vs, n) => vs.slice(0, n).map((v) => ({ id: v.id, title: v.title, published: v.published, duration: v.duration, short: v.short, views: v.views, likes: v.likes, comments: v.comments, thumb: v.thumb, outlier: v.outlier }));
route('POST', '/api/youtube/channel', async (req, b) => {
  const r = await channels.report(str(b.input, 400), 100);
  const channel = { ...r, videos: slimVideos(r.videos, 100) };
  store.mutate((d) => {
    // One snapshot of the totals per day, so Today can show how far subscribers and views moved.
    const was = d.channel && d.channel.channelId === r.channelId && Array.isArray(d.channel.history) ? d.channel.history : [];
    const day = now().slice(0, 10);
    channel.history = [...was.filter((h) => String(h.at).slice(0, 10) !== day), { at: now(), subs: r.subs == null ? null : r.subs, totalViews: r.totalViews || 0, videoCount: r.videoCount || 0 }].slice(-90);
    d.channel = clone(channel);
    if (!d.settings.channel) d.settings.channel = 'https://www.youtube.com/' + (r.handle || 'channel/' + r.channelId);
    // A study of another channel says nothing about this one.
    if (d.study && d.study.channelId !== r.channelId) d.study = null;
  });
  // The browser starts the study right after connecting, when an AI is there to run it.
  return { channel, study: store.get().study || null, studyNeeded: study.needed(store.get()) && ai.connected().length > 0 };
});
route('DELETE', '/api/youtube/channel', () => { store.mutate((d) => { d.channel = null; d.study = null; }); return { channel: null }; });
route('POST', '/api/ai/study', () => {
  study.mine(store.get());
  ai.resolve({});
  return { job: jobs.run('study', 'Studying your channel', (job) => study.run(job)) };
});
route('DELETE', '/api/study', () => { store.mutate((d) => { d.study = null; }); return { study: null }; });
async function addCreator(input) {
  const r = await channels.report(input, 60);
  const c = { id: r.channelId, ...r, videos: slimVideos(r.videos, 60), addedAt: now() };
  store.mutate((d) => {
    const i = d.creators.findIndex((x) => x.id === c.id);
    if (i >= 0) d.creators[i] = { ...d.creators[i], ...clone(c), addedAt: d.creators[i].addedAt };
    else { if (d.creators.length >= 40) throw bad(`You are tracking 40 channels, the most ${APP_NAME} keeps. Remove one first.`, 409); d.creators.unshift(clone(c)); }
  });
  return c;
}
route('POST', '/api/creators', async (req, b) => ({ creator: await addCreator(str(b.input, 400)) }));
// Refreshes go by the saved channel id, never by a guess from its name.
// Channels read through Apify may only be known by their link, so that is kept and used first.
const byId = (id) => { const c = store.get().creators.find((x) => x.id === id); return (c && c.url) || (/^UC[\w-]{22}$/.test(id) ? 'https://www.youtube.com/channel/' + id : id.startsWith('@') ? 'https://www.youtube.com/' + id : id); };
route('POST', '/api/creators/:id/refresh', async (req, b, p) => { if (!store.get().creators.some((c) => c.id === p.id)) throw bad('That channel is not on your list any more.', 404); return { creator: await addCreator(byId(p.id)) }; });
route('DELETE', '/api/creators/:id', (req, b, p) => { store.mutate((d) => { d.creators = d.creators.filter((c) => c.id !== p.id); }); return { deleted: p.id }; });
route('POST', '/api/creators/refresh-all', () => ({ job: jobs.run('creators', 'Refreshing tracked channels', async (job) => {
  const list = store.get().creators.map((c) => ({ id: c.id, title: c.title }));
  let ok = 0; const failed = [];
  for (const [i, c] of list.entries()) {
    job.push({ type: 'status', text: `Reading ${c.title} (${i + 1} of ${list.length})` });
    try { await addCreator(byId(c.id)); ok++; } catch (e) { if (['quota', 'auth', 'no_youtube', 'no_apify', 'disabled'].includes(e.code)) throw e; failed.push(c.title); }
  }
  return { refreshed: ok, failed };
}) }));

/* ---------- watchlist alerts: outliers on tracked channels, shown on Today ---------- */
route('POST', '/api/watch/dismiss', (req, b) => {
  const keys = arr(b.keys, 200, 80);
  if (!keys.length) throw bad('Nothing to dismiss.', 400);
  store.mutate((d) => { d.watch = d.watch || { dismissed: [] }; d.watch.dismissed = [...new Set([...keys, ...(d.watch.dismissed || [])])].slice(0, 1000); });
  return { watch: store.get().watch };
});

/* ---------- performance loop: real numbers for published videos ---------- */
route('POST', '/api/performance/refresh', async (req, b) => {
  const one = str(b.videoId, 40);
  const r = await perf.refresh(one ? [one] : null);
  const d = store.get();
  return { ...r, videos: d.videos.filter((v) => v.stats).map((v) => ({ id: v.id, stats: v.stats })) };
});
route('POST', '/api/ai/learn', () => { ai.resolve({}); return { job: jobs.run('learn', 'Learning from your published videos', (job) => perf.learn(job)) }; });
route('DELETE', '/api/learnings', () => { store.mutate((d) => { d.learnings = null; }); return { learnings: null }; });

/* ---------- optimize: an AI review of one video already on the creator's channel ---------- */
route('POST', '/api/ai/optimize', (req, b) => {
  const id = str(b.id, 40);
  optimize.find(store.get(), id);
  ai.resolve({});
  return { job: jobs.run('optimize:' + id, 'Reviewing a published video', (job) => optimize.review(job, { id })) };
});
route('DELETE', '/api/optimize/:id', (req, b, p) => optimize.remove(p.id));

/* ---------- breakdown: what an outlier video actually says, read from its subtitles through Apify ---------- */
route('POST', '/api/ai/breakdown', (req, b) => {
  if (!apify.connected()) throw bad('Connect Apify in Connections to read what a video says. It reads the subtitles YouTube already has.', 409, { label: 'Open Connections', href: '#connections/apify' }, 'no_apify');
  ai.resolve({});
  return { job: jobs.run('breakdown:' + str(b.id, 20), 'Breaking down a video', (job) => breakdown.run(job, b)) };
});
route('DELETE', '/api/breakdowns/:id', (req, b, p) => breakdown.remove(p.id));

/* ---------- live research: search YouTube through Apify, scored against each channel ---------- */
route('POST', '/api/research/search', (req, b) => {
  if (!apify.connected()) throw bad('Connect Apify in Connections to search YouTube live. The free plan covers about 1,250 videos a month.', 409, { label: 'Open Connections', href: '#connections/apify' }, 'no_apify');
  return { job: jobs.run('research', 'Searching YouTube', (job) => research.search(job, b)) };
});
route('PATCH', '/api/research/:id', (req, b, p) => { research.pin(p.id, !!b.pinned); return { research: store.get().research }; });
route('DELETE', '/api/research/:id', (req, b, p) => { research.remove(p.id); return { research: store.get().research }; });

/* ---------- saved outliers ---------- */
route('POST', '/api/saved', (req, b) => {
  const item = { key: str(b.kind, 20) + ':' + str(b.id, 40), kind: str(b.kind, 20), id: str(b.id, 40), title: str(b.title, 200), channel: str(b.channel, 120), thumb: str(b.thumb, 400), url: str(b.url, 400), outlier: Number(b.outlier) || null, views: Number(b.views) || 0, at: now() };
  if (!item.id || !item.title) throw bad('Nothing to save.', 400);
  store.mutate((d) => { d.saved = [clone(item), ...d.saved.filter((s) => s.key !== item.key)].slice(0, 500); });
  return { saved: store.get().saved };
});
route('DELETE', '/api/saved/:key', (req, b, p) => { store.mutate((d) => { d.saved = d.saved.filter((s) => s.key !== p.key); }); return { saved: store.get().saved }; });

/* ---------- export, import, reset ---------- */
// Backups made under the earlier names, Video OS and Channel OS, still import.
route('GET', '/api/export', () => { const d = store.get(); return { app: APP_NAME, exportedAt: now(), ...d, usage: undefined }; });
route('POST', '/api/import', (req, b) => {
  const x = b.data || b;
  if (!x || !APP_NAMES.includes(x.app) || typeof x.settings !== 'object' || !Array.isArray(x.videos)) throw bad(`That file is not a ${APP_NAME} export. Use a file made with Export in Settings.`, 400);
  const keep = ['settings', 'profile', 'interview', 'ideas', 'batches', 'videos', 'chats', 'creators', 'channel', 'saved', 'learnings', 'study', 'watch', 'research', 'optimize', 'breakdowns'];
  const next = store.defaults(); for (const k of keep) if (x[k] !== undefined) next[k] = x[k];
  store.replaceAll(next);
  return { ok: true };
});
route('POST', '/api/reset', async (req, b) => {
  if (b.confirm !== 'RESET') throw bad('Type RESET to confirm.', 400);
  store.reset(); if (b.keys) await store.clearSecrets();
  return { ok: true };
});

/* ---------- request handling ---------- */
const FILE_RE = videos.FILE_RE;
function sameHost(request, origin) {
  try {
    const h = new URL(origin).host;
    return h === new URL(request.url).host || h === request.headers.get('host') || h === request.headers.get('x-forwarded-host');
  } catch { return false; }
}
function corsHeaders(request) {
  const o = request.headers.get('origin');
  if (!o) return {};
  return o !== 'null' && sameHost(request, o) ? { 'Access-Control-Allow-Origin': o, Vary: 'Origin', 'Access-Control-Allow-Credentials': 'true' } : { Vary: 'Origin' };
}
// Blocks other websites from changing data with this browser's cookie.
function originOk(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';
  const o = request.headers.get('origin');
  if (!o) return true;
  return o !== 'null' && sameHost(request, o);
}
async function readBody(request) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > LIMIT) throw bad('That is too big to send in one go (over 9 MB). Split it up and try again.', 413);
  const raw = await request.text();
  if (raw.length > LIMIT) throw bad('That is too big to send in one go (over 9 MB). Split it up and try again.', 413);
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch { throw bad('The app sent data the server could not read. Reload the page and try again.', 400); }
}

async function media(request, url, head) {
  let f = ''; try { f = decodeURIComponent(url.pathname.split('/').pop()); } catch { /* bad name */ }
  if (!FILE_RE.test(f)) throw bad('Not found.', 404);
  const r = await store.getMedia(f);
  if (!r) throw bad('That image is gone. It may have been deleted with its video.', 404, { label: 'Open the board', href: '#videos' }, 'gone');
  const type = /\.png$/.test(f) ? 'image/png' : /\.webp$/.test(f) ? 'image/webp' : 'image/jpeg';
  return new Response(r.body, { status: 200, headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=604800', 'X-Content-Type-Options': 'nosniff', ...head } });
}

function withHeaders(res, extra) { for (const [k, v] of Object.entries(extra)) res.headers.set(k, v); return res; }

// Every request runs as its signed-in person (ctx.js), so storage, keys and jobs stay theirs.
function handle(request, opts) { return who.run(null, () => handleAs(request, opts || {})); }
async function handleAs(request, { waitUntil } = {}) {
  const url = new URL(request.url);
  const head = { ...corsHeaders(request), 'X-Robots-Tag': 'noindex' };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...head, 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' } });
  const method = request.method === 'POST' && url.searchParams.get('_method') ? url.searchParams.get('_method').toUpperCase() : request.method;
  const ctx = { cookies: [] };
  try {
    if (method !== 'GET' && method !== 'HEAD' && !originOk(request)) throw bad(`This request came from another website, so it was blocked. Open ${APP_NAME} from its own address.`, 403, null, 'origin');
    if (url.pathname !== '/api/health') cloud.ensure();
    const isMedia = url.pathname.startsWith('/api/media/') && (method === 'GET' || method === 'HEAD');
    const m = isMedia ? null : routes.map((r) => ({ r, x: r.method === method && url.pathname.match(r.re) })).find((z) => z.x);
    if (!isMedia && !m) throw bad('Unknown API route. Reload the page; the app may have been updated.', 404, { label: 'Reload', href: null });
    const user = isMedia || !m.r.open ? await auth.authed(sessionOf(request)) : null;
    if ((isMedia || !m.r.open) && !user) throw bad(`Sign in to open ${APP_NAME}.`, 401, { label: 'Sign in', href: '#lock' }, 'locked');
    if (isMedia) return await who.run(user, () => media(request, url, head));
    const params = {}; m.r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m.x[i + 1]); });
    const body = method === 'GET' || method === 'HEAD' ? {} : await readBody(request);
    return await who.run(user, async () => {
      let changed = false;
      // Everything here, the save after an error included, has to run as this person: storage finds its
      // owner through the request's user, so a save made outside would look at nobody's work.
      try {
        if (!m.r.open && m.r.data !== false) { await store.ready(); changed = true; }
        const out = await m.r.handler(request, body, params, ctx);
        if (out && out.job && typeof out.job.push === 'function') {
          const owner = out.job.fresh; out.job.fresh = false;
          // Changes made before the job started (a new chat, the answer just typed) are saved first.
          if (changed) await store.settle();
          return stream(out.job, { owner, waitUntil, head });
        }
        if (changed) await store.settle();
        const res = json(200, out == null ? { ok: true } : out, head);
        for (const c of ctx.cookies) res.headers.append('Set-Cookie', c);
        return res;
      } catch (e) {
        // Changes made before an error are still saved.
        if (changed) { try { await store.settle(); } catch (e2) { console.error('[store] save after error failed:', e2.message); } }
        throw e;
      }
    });
  } catch (e) {
    return failure(e, head);
  }
}

export { handle, withHeaders };

// Daily ideas: pick the outliers that fit this channel, write more ideas than needed, then a second pass
// keeps the best ones. What the creator adds or passes on (and why) feeds the next batch.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as ai from './ai.js';
import * as P from './prompts.js';
import { uid, now, clip, str, arr, bad, dayKey, parseJSON, tidyDeep, clone } from './util.js';
import OUTLIERS from '../../public/data/outliers.json';

// The outlier library ships with the app (public/data/outliers.json), so it is part of the server bundle too.
let LIB = null;
function library() {
  if (!LIB) {
    LIB = (Array.isArray(OUTLIERS) ? OUTLIERS : []).map((x) => ({ ...x, url: 'https://www.youtube.com/watch?v=' + x.id, thumbUrl: 'media/' + String(x.thumb || '').replace(/^\.?\/?/, '') }));
  }
  return LIB;
}

const STOP = new Set('a an and are as at be but by can do for from get got has have how i if in into is it its just like make me more my new no not now of on one or our out so than that the their them then there these they this to too up us vs was we what when which who why will with without you your yours youre ive im dont cant 2025 2026 video videos youtube channel'.split(' '));
const words = (s) => (String(s || '').toLowerCase().replace(/['\u2019]/g, '').match(/[a-z0-9][a-z0-9+#.]*[a-z0-9+#]|[a-z0-9]/g) || []).filter((w) => w.length > 1 && !STOP.has(w));
const flat = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : x && (x.name || x.text || '') + ' ' + (x.why || x.type || ''))).join(' ') : typeof v === 'string' ? v : '');

// Weighted terms from the DNA: keywords and pillars count most.
function dnaTerms(p) {
  const t = new Map();
  const add = (s, w) => { for (const x of words(s)) t.set(x, Math.max(t.get(x) || 0, w)); };
  if (!p) return t;
  add(flat(p.keywords), 3); add(flat(p.pillars), 2.5); add(p.niche, 2.5); add(p.one_liner, 1.5); add(p.promise, 1.2);
  const a = p.audience || {}; add(a.who, 1); add(flat(a.pains), 1.2); add(flat(a.desires), 1.2);
  add(flat(p.offers), 1); add(flat(p.formats), 0.8);
  return t;
}

// Every video the ideas can learn from: the library, tracked creators and the creator's own channel.
function pool(db) {
  const out = [];
  library().filter((x) => !x.flag).forEach((x, i) => out.push({ key: 'L' + (i + 1), kind: 'library', id: x.id, title: x.title, channel: x.channel, subs: x.subs, views: x.views, outlier: x.outlier, date: x.date, category: x.category, format: x.format, thumb: x.thumbUrl, url: x.url }));
  let c = 0;
  for (const cr of db.creators || []) for (const v of (cr.videos || [])) {
    if (v.short || !(v.outlier >= 1.5)) continue;
    out.push({ key: 'C' + (++c), kind: 'creator', id: v.id, title: v.title, channel: cr.title, subs: cr.subs, views: v.views, outlier: v.outlier, date: String(v.published || '').slice(0, 10), category: 'Tracked channel', format: '', thumb: v.thumb, url: 'https://www.youtube.com/watch?v=' + v.id });
  }
  let m = 0;
  for (const v of ((db.channel && db.channel.videos) || [])) {
    if (v.short || !(v.outlier >= 1.3)) continue;
    out.push({ key: 'M' + (++m), kind: 'mine', id: v.id, title: v.title, channel: db.channel.title, subs: db.channel.subs, views: v.views, outlier: v.outlier, date: String(v.published || '').slice(0, 10), category: 'Your channel', format: '', thumb: v.thumb, url: 'https://www.youtube.com/watch?v=' + v.id });
  }
  return out;
}

function recentlyUsed(db, days = 14) {
  const cut = Date.now() - days * 86400000; const used = new Map();
  for (const i of db.ideas) if (Date.parse(i.createdAt) > cut) for (const s of i.sources || []) used.set(s.kind + ':' + s.id, (used.get(s.kind + ':' + s.id) || 0) + 1);
  return used;
}

// Ranks the pool for this channel: fit with the DNA, how big the outlier is, how recent, and not used lately.
function pickEvidence(db, { n = 24, focus = '', seed = Math.random } = {}) {
  const items = pool(db);
  const terms = dnaTerms(db.profile);
  for (const x of words(focus)) terms.set(x, Math.max(terms.get(x) || 0, 4));
  const used = recentlyUsed(db);
  const age = (d) => (d ? (Date.now() - Date.parse(d)) / 86400000 : 400);
  for (const it of items) {
    const ws = new Set(words(it.title + ' ' + it.category + ' ' + it.format));
    let fit = 0; for (const w of ws) fit += terms.get(w) || 0;
    const big = Math.log2(1 + Math.min(it.outlier || 0, 200));
    const fresh = age(it.date) < 35 ? 1 : age(it.date) < 75 ? 0.5 : 0;
    const kind = it.kind === 'mine' ? 2 : it.kind === 'creator' ? 1.2 : 0;
    const reuse = (used.get(it.kind + ':' + it.id) || 0) * 2.5;
    it.score = fit * 1.4 + big * 1.1 + fresh + kind - reuse + seed() * 0.8;
  }
  items.sort((a, b) => b.score - a.score);
  const pick = []; const perChannel = new Map();
  for (const it of items) {
    if (pick.length >= n - 4) break;
    const k = perChannel.get(it.channel) || 0; if (k >= 3) continue;
    perChannel.set(it.channel, k + 1); pick.push(it);
  }
  // A few wildcards from further down keep the batch from getting samey.
  const rest = items.slice(n, n + 80).filter((x) => !pick.includes(x));
  for (let i = 0; i < 4 && rest.length; i++) pick.push(rest.splice(Math.floor(seed() * rest.length), 1)[0]);
  return pick;
}

const fmtN = (v) => (v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v || 0));
const evidenceText = (list) => list.map((x) => `[${x.key}] ${x.outlier ? x.outlier + 'x' : ''} | "${x.title}" | ${x.channel}${x.subs ? ' (' + fmtN(x.subs) + ' subs)' : ''} | ${fmtN(x.views)} views | ${[x.category, x.format].filter(Boolean).join(', ')} | ${x.date || ''}`).join('\n');

const norm = (s) => words(s).join(' ');
function similar(a, b) { const A = new Set(words(a)); const B = new Set(words(b)); if (!A.size || !B.size) return 0; let k = 0; for (const x of A) if (B.has(x)) k++; return k / Math.min(A.size, B.size); }

function memoryText(db) {
  const added = db.ideas.filter((i) => i.status === 'added' || i.status === 'saved').slice(0, 20);
  const passed = db.ideas.filter((i) => i.status === 'dismissed').slice(0, 30);
  const reasons = {}; for (const i of passed) if (i.reason) reasons[i.reason] = (reasons[i.reason] || 0) + 1;
  let s = '';
  if (added.length) s += 'Ideas the creator kept (more in this direction):\n' + added.map((i) => `- ${i.title}${i.pillar ? ' (' + i.pillar + ')' : ''}`).join('\n') + '\n';
  if (passed.length) s += 'Ideas the creator passed on (learn from why, never repeat them):\n' + passed.map((i) => `- ${i.title}${i.reason ? ' | ' + i.reason : ''}${i.note ? ': ' + i.note : ''}`).join('\n') + '\n';
  const tips = { 'Off niche': 'stay closer to the pillars and audience in the DNA', 'Done before': 'check the board and past ideas harder for overlap', 'Weak hook': 'make the hooks and curiosity gaps sharper', 'Not my style': 'match the voice and formats in the DNA more closely', 'Too broad': 'make ideas more specific', 'Too hard to film': 'favour ideas the creator can film with what they have' };
  const top = Object.entries(reasons).sort((a, b) => b[1] - a[1]);
  if (top.length) s += 'Pattern in the passes: ' + top.map(([r, k]) => `${r} (${k})${tips[r] ? ', so ' + tips[r] : ''}`).join('; ') + '.\n';
  return s.trim();
}
function takenText(db) {
  const t = [...db.videos.map((v) => v.title), ...db.ideas.slice(0, 150).map((i) => i.title)].filter(Boolean);
  return t.length ? 'Already on the board or suggested before, do not repeat or lightly reword these:\n' + [...new Set(t)].slice(0, 160).map((x) => '- ' + x).join('\n') : '';
}

const IDEA_SHAPE = '{"ideas":[{"title":"","alt_titles":["",""],"hook":"","points":["",""],"angle":"","why":"","sources":["L12"],"framework":"","pillar":"","format":"","thumbnail":"","cta":""}]}';
const thumbRule = (set) => (set.thumbText === 'short' ? 'a thumbnail concept with one focal point (subject, expression, props, composition, colors) and at most three words of text' : 'a text free thumbnail concept with one focal point: subject, expression, props, composition and colors, with no words in the image');

// The beats of the video as short bullets: five to ten, one line each. Numbering and bullet marks are dropped.
const points = (xs) => arr(xs, 10, 200).map((p) => String(p).replace(/^\s*(?:[-*\u2022]|\d+[.)])\s*/, '').trim()).filter(Boolean);

function cleanIdea(x, byKey, set) {
  if (!x || typeof x !== 'object') return null;
  const title = str(x.title, 140); if (!title) return null;
  const sources = arr(x.sources, 4, 12).map((k) => byKey.get(String(k).replace(/[^\w]/g, ''))).filter(Boolean)
    .map((s) => ({ kind: s.kind, id: s.id, title: s.title, channel: s.channel, outlier: s.outlier, views: s.views, thumb: s.thumb, url: s.url }));
  return tidyDeep({
    title, alt_titles: arr(x.alt_titles, 4, 140), hook: str(x.hook, 400), points: points(x.points), angle: str(x.angle, 400), why: str(x.why, 900),
    framework: str(x.framework, 160), pillar: str(x.pillar, 60), format: str(x.format, 80), thumbnail: str(x.thumbnail, 900), cta: str(x.cta, 400),
    score: Number.isFinite(Number(x.score)) ? Math.round(Number(x.score) * 10) / 10 : null, note: str(x.note, 300), sources,
  }, set.rules);
}

async function askJSON(opts, shapeHint, onStatus) {
  let out = await ai.run(opts);
  let j = parseJSON(out.text);
  if (!j || !Array.isArray(j.ideas)) {
    onStatus && onStatus('Tidying the answer into ideas');
    out = await ai.run({ ...opts, messages: [...(opts.messages || [{ role: 'user', content: opts.prompt }]), { role: 'assistant', content: out.text.slice(0, 12000) }, { role: 'user', content: 'Return that again as valid JSON only, in exactly this shape: ' + shapeHint }] });
    j = parseJSON(out.text);
  }
  if (!j || !Array.isArray(j.ideas)) throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again; it usually works the second time.`, 422, { label: 'Try again', href: null }, 'parse');
  return { j, out };
}

// Generates and saves a batch. job: { push, ctl } from jobs.run.
async function generate(job, { count, focus = '', auto = false } = {}) {
  const db = store.get(); const set = db.settings;
  const status = (text) => job.push({ type: 'status', text });
  const n = Math.max(1, Math.min(10, Number(count) || set.ideasPerDay || 5));
  const extra = n <= 3 ? 2 : 3;
  status(db.profile ? 'Reading your Channel DNA' : 'No Channel DNA yet, so these ideas will be broad');
  const ev = pickEvidence(db, { n: 24, focus });
  const byKey = new Map(ev.map((x) => [x.key, x]));
  const mine = ev.filter((x) => x.kind === 'mine').length; const tracked = ev.filter((x) => x.kind === 'creator').length;
  status(`Picked ${ev.length} winning outliers that fit${mine ? `, ${mine} from your channel` : ''}${tracked ? `, ${tracked} from channels you track` : ''}`);
  const today = new Date().toLocaleDateString('en-US', { timeZone: set.tz || 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const sys = P.system(db, P.frameworksBlock());
  const prompt = [
    `Today is ${today}. Write ${n + extra} YouTube video ideas for this channel.`,
    focus ? 'Focus for this batch, from the creator: ' + clip(focus, 600) : '',
    '# Winning outliers to learn from (key, multiple, title, channel, views, type, date)\n' + evidenceText(ev),
    memoryText(db), takenText(db),
    `# How to write each idea
- Transfer the mechanism behind one or two specific outliers (the promise, the tension, the format) to this channel's niche, audience and offers. Never copy a title.
- title: under 60 characters, with a curiosity gap the video pays off. alt_titles: two other strong options.
- hook: the intro hook, word for word, as the creator would say it on camera. One or two sentences, 35 words at most. It confirms the title and opens a loop. It is not a script.
- points: the content of the video as five to ten bullet points, in the order they would be covered. Each is one short line of 14 words at most that names one beat: a step, an example, a result or a story placeholder such as [YOUR STORY: ...]. No sentences of explanation, no sub bullets, no script lines.
- angle: the take that makes this video different, in one sentence of 25 words at most.
- why: why it should work, naming the source outliers by key and multiple.
- sources: the keys of the outliers it builds on.
- framework: the outlier concept or title framework it uses.
- pillar: one of Customer results, Offer differentiation, New discoveries, Thought leadership, Education and entertainment, Narrative framing, Trends and news. Spread the batch across at least three.
- format: tutorial, story, list, experiment, comparison, reaction, case study or similar. Vary them.
- thumbnail: ${thumbRule(set)}.
- cta: the one offer or next step from the DNA it points to, and how the video earns it.
Return only JSON in this shape: ${IDEA_SHAPE}`,
  ].filter(Boolean).join('\n\n');

  const plan = ai.resolve({})[0];
  status(`Writing ${n + extra} ideas with ${ai.modelName(plan.p, plan.model)}. Good ideas take a minute or two`);
  let chars = 0; let lastTick = 0;
  const onDelta = (t) => { chars += t.length; if (Date.now() - lastTick > 4000) { lastTick = Date.now(); job.push({ type: 'progress', chars }); } };
  const first = await askJSON({ system: sys, prompt, max: 6000, task: 'ideas', signal: job.ctl.signal, onDelta, onStatus: status }, IDEA_SHAPE, status);
  let cands = first.j.ideas.map((x) => cleanIdea(x, byKey, set)).filter(Boolean);
  if (!cands.length) throw bad('The AI sent back no usable ideas. Press Try again.', 422, { label: 'Try again', href: null }, 'empty');

  status(`Checking each idea against your DNA and keeping the best ${n}`);
  let final = cands;
  try {
    const review = await askJSON({
      system: sys, task: 'ideas-review', signal: job.ctl.signal, max: 6000, onDelta,
      prompt: `You are reviewing ${cands.length} candidate video ideas for this channel. Keep the best ${n}.
Score each from 1 to 10 on fit with the Channel DNA, the strength of the curiosity gap, how well the source outlier pattern transfers, and the path to an offer. Drop anything off niche, repeated from the board or past ideas, or weaker than the rest. Improve the ones you keep: titles under 60 characters, sharper hooks of one or two sentences, more specific thumbnails. Keep points as five to ten bullet points of one short line each, and never turn them into script lines or paragraphs. Keep the sources as given.
${takenText(db)}
Return only JSON in this shape, best first: {"ideas":[{"title":"","alt_titles":[],"hook":"","points":[],"angle":"","why":"","sources":[],"framework":"","pillar":"","format":"","thumbnail":"","cta":"","score":8.5,"note":"one line on why it made the cut"}]}

Candidates:
${JSON.stringify(cands.map((c) => ({ ...c, sources: c.sources.map((s) => (ev.find((e) => e.kind === s.kind && e.id === s.id) || {}).key).filter(Boolean) })))}`,
    }, IDEA_SHAPE, status);
    const kept = review.j.ideas.map((x) => cleanIdea(x, byKey, set)).filter(Boolean);
    if (kept.length) final = kept;
  } catch (e) {
    if (e.code === 'stopped') throw e;
    status('The review step failed, so keeping the first draft of ideas');
  }

  // Drop near repeats of anything already planned or suggested.
  const taken = [...store.get().videos.map((v) => v.title), ...store.get().ideas.map((i) => i.title)];
  final = final.filter((x, i) => !taken.some((t) => similar(t, x.title) >= 0.85) && !final.slice(0, i).some((y) => norm(y.title) === norm(x.title))).slice(0, n);
  if (!final.length) throw bad('Every idea the AI wrote was too close to one you already have on the board or in Ideas. Add a focus, such as a topic you have not covered yet, and try again.', 422, { label: 'Try again', href: null }, 'dupes');

  const day = dayKey(set.tz);
  const batch = { id: uid('b_'), day, at: now(), count: final.length, focus: clip(focus, 300), auto: !!auto, by: ai.modelName(first.out.provider, first.out.model), kind: 'daily' };
  const saved = final.map((x) => ({ id: uid('i_'), ...x, chars: x.title.length, status: 'new', reason: '', note: '', batch: batch.id, day, createdAt: now(), videoId: null }));
  store.mutate((d) => { d.batches.unshift(clone(batch)); d.batches = d.batches.slice(0, 120); d.ideas.unshift(...clone(saved)); trimIdeas(d); });
  status(`Saved ${saved.length} ideas`);
  return { batch, ideas: saved };
}

function trimIdeas(d) {
  // Keep every idea that was kept or added; cap the rest so the file stays small.
  const keep = d.ideas.filter((i) => i.status === 'saved' || i.status === 'added');
  const other = d.ideas.filter((i) => !(i.status === 'saved' || i.status === 'added')).slice(0, 600);
  const ids = new Set([...keep, ...other].map((i) => i.id));
  d.ideas = d.ideas.filter((i) => ids.has(i.id));
}

// Three ideas from one outlier the creator picked.
async function remix(job, { kind, id, title, channel, outlier, views, thumb, focus = '' }) {
  const db = store.get(); const set = db.settings;
  const status = (text) => job.push({ type: 'status', text });
  const src = pool(db).find((x) => x.kind === kind && x.id === id) || (title ? { key: 'S1', kind: kind || 'library', id: id || uid('x'), title: str(title, 200), channel: str(channel, 100), outlier: Number(outlier) || null, views: Number(views) || 0, thumb: /^(https:\/\/|media\/)/.test(String(thumb || '')) ? str(thumb, 400) : '', url: id ? 'https://www.youtube.com/watch?v=' + id : '' } : null);
  if (!src) throw bad('That video is not in the outlier library any more. Refresh the page and pick another.', 404);
  const ev = [{ ...src, key: 'S1' }]; const byKey = new Map([['S1', ev[0]]]);
  status(`Studying why "${clip(src.title, 70)}" beat its channel`);
  const plan = ai.resolve({})[0];
  status(`Writing three versions for your channel with ${ai.modelName(plan.p, plan.model)}`);
  const sys = P.system(db, P.frameworksBlock());
  const { j, out } = await askJSON({
    system: sys, task: 'remix', signal: job.ctl.signal, max: 3500,
    prompt: `Remix this outlier into three video ideas for this channel.
[S1] ${src.outlier ? src.outlier + 'x its channel\'s typical views' : ''} | "${src.title}" | ${src.channel || ''} | ${fmtN(src.views)} views
${focus ? 'Creator\'s note: ' + clip(focus, 500) : ''}
First work out the mechanism that made it win (the promise, the tension, the format, the packaging). Then write three different ideas that use that mechanism for this channel's audience and offers: one close adaptation, one bolder angle, one that ties straight to an offer. Never copy the title.
Each idea: title under 60 characters, alt_titles (two), hook (the intro hook word for word, one or two sentences, 35 words at most), points (the content as five to ten bullet points of one short line each, in order, never script lines), angle (the take in one sentence), why (name S1 and what transfers), sources ["S1"], framework, pillar (one of the CONTENT mix), format, thumbnail (${thumbRule(set)}), cta.
${takenText(db)}
Return only JSON in this shape: ${IDEA_SHAPE}`,
  }, IDEA_SHAPE, status);
  const ideas = j.ideas.map((x) => cleanIdea(x, byKey, set)).filter(Boolean).slice(0, 3);
  if (!ideas.length) throw bad('The AI sent back no usable ideas. Press Try again.', 422, { label: 'Try again', href: null }, 'empty');
  const day = dayKey(set.tz);
  const batch = { id: uid('b_'), day, at: now(), count: ideas.length, focus: clip(focus, 300), auto: false, by: ai.modelName(out.provider, out.model), kind: 'remix', source: { kind: src.kind, id: src.id, title: src.title } };
  const saved = ideas.map((x) => ({ id: uid('i_'), ...x, chars: x.title.length, status: 'new', reason: '', note: '', batch: batch.id, day, createdAt: now(), videoId: null }));
  store.mutate((d) => { d.batches.unshift(clone(batch)); d.batches = d.batches.slice(0, 120); d.ideas.unshift(...clone(saved)); trimIdeas(d); });
  status(`Saved ${saved.length} ideas`);
  return { batch, ideas: saved };
}

// Has today's daily batch already been written?
function hasToday(db) { const day = dayKey(db.settings.tz); return db.batches.some((b) => b.day === day && b.kind === 'daily'); }

export { generate, remix, pickEvidence, pool, library, hasToday, evidenceText, fmtN, trimIdeas, similar };

// Channel DNA cards: twelve short answers about the channel and the business behind it, in the shape of
// the 1 Page YouTube Planner. The creator fills the cards in (or has them drafted from their channel), each
// card saves by itself, and the AI turns the set into the profile every idea, title and script is built from.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as ai from './ai.js';
import * as P from './prompts.js';
import { now, clip, str, arr, bad, parseJSON, tidy, tidyDeep, clone } from './util.js';

// [key, title, what it is, the question]. The first nine are the planner's strategy cards.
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
const KEYS = CARDS.map((c) => c[0]);
const FORMATS = ['Tutorials', 'How to', 'Case studies', 'Reviews', 'News', 'Vlogs', 'Shorts'];
const MIN = 3;
// How many of the channel's latest uploads the drafted answers are read from.
const RECENT = 30;
// The channel cannot show these, so they are never drafted.
const NEVER = ['proof', 'idea'];
// Where the answers of the earlier question and answer interview belong on the cards.
const OLD = { channel: 'market', audience: 'viewer', pains: 'transformation', offers: 'offers', proof: 'proof', content: 'topics', style: 'voice', goals: 'format', inspiration: 'reference' };

const blank = () => ({ status: 'idle', cards: {}, formats: [], drafted: {}, turns: [], coverage: {}, startedAt: null, finishedAt: null });
const filled = (iv) => KEYS.filter((k) => String((iv.cards || {})[k] || '').trim() || (k === 'format' && (iv.formats || []).length)).length;

// Brings an interview saved by an earlier version onto the cards, once. Answers given in the chat interview
// are kept under the card they belong to, and a profile built before the cards existed fills the rest.
function upgrade(d) {
  const iv = d.interview = { ...blank(), ...(d.interview || {}) };
  if (iv.cardsAt) return iv;
  iv.cards = iv.cards && typeof iv.cards === 'object' ? iv.cards : {}; iv.formats = Array.isArray(iv.formats) ? iv.formats : []; iv.drafted = {};
  const turns = Array.isArray(iv.turns) ? iv.turns : [];
  turns.forEach((t, i) => {
    const a = turns[i + 1];
    if (t.role !== 'ai' || !a || a.role !== 'me' || /^skip this one\.?$/i.test(a.text || '')) return;
    const k = OLD[t.topic]; if (!k) return;
    iv.cards[k] = str([iv.cards[k], a.text].filter(Boolean).join('\n'), 1200);
  });
  const p = d.profile;
  if (p) {
    const put = (k, v) => { v = Array.isArray(v) ? v.filter(Boolean).join('\n') : v; if (v && !iv.cards[k]) iv.cards[k] = str(v, 1200); };
    put('market', p.niche); put('bucket', p.one_liner); put('idea', p.promise); put('reference', (p.inspiration || []).join(', '));
    put('topics', (p.pillars || []).map((x, i) => `${i + 1}. ${x.name}${x.why ? ': ' + x.why : ''}`));
    put('transformation', [(p.audience || {}).stage && 'From: ' + p.audience.stage, ((p.audience || {}).desires || []).length && 'To: ' + p.audience.desires.join(', ')].filter(Boolean));
    put('offers', (p.offers || []).map((o) => [o.name, o.type, o.price, o.url].filter(Boolean).join(', ')));
    put('viewer', (p.audience || {}).who); put('proof', [...(p.proof || []), ...(p.stories || [])]);
    put('voice', [(p.voice || {}).tone, ((p.voice || {}).phrases || []).length && 'Phrases: ' + p.voice.phrases.join(', '), ((p.voice || {}).dont || []).length && 'Never: ' + p.voice.dont.join(', ')].filter(Boolean));
    put('format', [p.cadence, ...(p.constraints || [])]);
    for (const f of p.formats || []) { const m = FORMATS.find((x) => x.toLowerCase() === String(f).toLowerCase() || x.toLowerCase().startsWith(String(f).toLowerCase())); if (m && !iv.formats.includes(m)) iv.formats.push(m); }
  }
  iv.turns = []; iv.coverage = {}; iv.cardsAt = now();
  if (filled(iv) && iv.status !== 'done') iv.status = 'active';
  if (iv.status === 'ready') iv.status = 'active';
  return iv;
}

function channelFacts(db) {
  const c = db.channel; if (!c) return '';
  const top = (c.videos || []).filter((v) => !v.short).sort((a, b) => b.outlier - a.outlier).slice(0, 8);
  return `Their channel on YouTube: ${c.title}${c.subs != null ? ', ' + c.subs.toLocaleString('en-US') + ' subscribers' : ''}, median ${c.median.toLocaleString('en-US')} views on recent long videos.\nTheir best recent videos by outlier multiple:\n` + top.map((v) => `- ${v.outlier}x "${v.title}" (${v.views.toLocaleString('en-US')} views)`).join('\n');
}

// Opens the cards. Starting fresh clears every answer.
function start(fresh) {
  return store.mutate((d) => {
    if (fresh) d.interview = { ...blank(), cardsAt: now() };
    const iv = upgrade(d);
    if (iv.status === 'idle') { iv.status = 'active'; iv.startedAt = iv.startedAt || now(); }
    return iv;
  });
}

// Saves the cards the creator changed. A card they typed in is theirs from then on, not a draft.
function save(b) {
  return store.mutate((d) => {
    const iv = upgrade(d);
    const cards = b && b.cards && typeof b.cards === 'object' ? b.cards : {};
    for (const k of KEYS) {
      if (cards[k] === undefined) continue;
      const v = str(cards[k], 1200);
      if (v !== (iv.cards[k] || '')) delete iv.drafted[k];
      if (v) iv.cards[k] = v; else delete iv.cards[k];
    }
    if (Array.isArray(b && b.formats)) { iv.formats = FORMATS.filter((f) => b.formats.includes(f)); delete iv.drafted.formats; }
    if (iv.status !== 'active') { iv.status = 'active'; iv.finishedAt = null; }
    iv.startedAt = iv.startedAt || now(); iv.savedAt = now();
    return iv;
  });
}

// Reads the connected channel and drafts every empty card its videos can speak to. Cards the creator
// already filled in are never touched.
async function analyze(job) {
  const db = store.get(); const c = db.channel;
  if (!c || !Array.isArray(c.videos) || !c.videos.length) throw bad('Connect your own channel first, so there are videos to read.', 409, { label: 'Connect your channel', href: '#outliers/mine' }, 'no_channel');
  const plan = ai.resolve({})[0];
  // The latest uploads say what the channel is now. Older ones cost more to read and add little.
  const vids = c.videos.slice().sort((a, b) => Date.parse(b.published) - Date.parse(a.published)).slice(0, RECENT);
  const long = vids.filter((v) => !v.short); const shorts = vids.length - long.length;
  const byOut = long.slice().sort((a, b) => b.outlier - a.outlier);
  const recent = vids.filter((v) => Date.now() - Date.parse(v.published) < 90 * 86400000).length;
  const mins = long.map((v) => v.duration).filter(Boolean).sort((a, b) => a - b);
  const typical = mins.length ? Math.round(mins[Math.floor(mins.length / 2)] / 60) : 0;
  const row = (v) => `- ${v.outlier}x "${clip(v.title, 110)}" (${v.views.toLocaleString('en-US')} views${v.duration ? ', ' + Math.max(1, Math.round(v.duration / 60)) + ' min' : ''})`;
  const tracked = (db.creators || []).map((x) => x.title).filter(Boolean).slice(0, 12);
  job.push({ type: 'status', text: `Reading the ${vids.length} latest videos from ${c.title} with ${ai.modelName(plan.p, plan.model)}` });
  const DRAFT = KEYS.filter((k) => !NEVER.includes(k));
  const shape = '{' + DRAFT.map((k) => `"${k}":""`).join(',') + ',"formats":[]}';
  const out = await ai.run({
    system: P.BASE + '\n\n# House rules\n' + P.rulesText(db.settings.rules, db.settings), task: 'interview-draft', max: 2000, signal: job.ctl.signal, onStatus: (t) => job.push({ type: 'status', text: t }),
    prompt: `A YouTube creator is filling in a one page plan for their channel and business. Draft their answers from what their channel shows, so they can check each one and correct it instead of typing from nothing.

# The channel
Name: ${c.title}${c.handle ? ' (' + c.handle + ')' : ''}
${c.subs != null ? c.subs.toLocaleString('en-US') + ' subscribers, ' : ''}${(c.videoCount || c.videos.length).toLocaleString('en-US')} videos, median ${c.median.toLocaleString('en-US')} views on recent long videos
${recent}${vids.length < c.videos.length && recent === vids.length ? ' or more' : ''} uploads in the last 90 days${shorts ? ', ' + shorts + ' of the last ' + vids.length + ' are Shorts' : ''}${typical ? ', a typical long video runs ' + typical + ' minutes' : ''}
Description on YouTube: ${c.description ? clip(c.description, 600) : '(empty)'}

# Best recent videos against the channel's typical views
${byOut.slice(0, 10).map(row).join('\n') || '(none)'}

# Weakest recent videos
${byOut.slice(-5).reverse().map(row).join('\n') || '(none)'}

# Most recent titles
${vids.slice(0, 12).map((v) => '- ' + clip(v.title, 110)).join('\n')}
${tracked.length ? '\n# Channels the creator tracks\n' + tracked.join(', ') + '\n' : ''}
Write each answer in the first person, as the creator would say it, in one to three plain sentences. These are about the channel and the business as a whole, never about one video. Use only what is shown above. When the data does not show an answer, return an empty string for it. Never invent prices, results, names or links.
market: the big market the channel is in, and where it stands in it.
bucket: the narrow sub niche the titles keep returning to.
reference: the tracked channels, when there are any.
format: the usual length and the upload rhythm the dates show.
formats: which of these the titles show, as a list: ${FORMATS.join(', ')}.
topics: three to five recurring themes, numbered, one per line.
transformation: where the viewer starts and where the videos take them, judged from the titles.
offers: only what the description names (a link, a product, a newsletter). Empty when it names nothing.
master: the one long video that covers the most of the method, by title, when one clearly does.
viewer: who the titles are written for and where they are now.
voice: how the titles are written (length, numbers, tone). Say nothing about tone of voice on camera, which the data does not show.

Return only JSON in exactly this shape: ${shape}`,
  });
  const j = parseJSON(out.text);
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again.`, 422, { label: 'Try again', href: null }, 'parse');
  const drafts = {};
  for (const k of DRAFT) { const t = tidy(str(j[k], 900), db.settings.rules); if (t) drafts[k] = t; }
  const formats = FORMATS.filter((f) => arr(j.formats, 10, 40).some((x) => String(x).toLowerCase() === f.toLowerCase()));
  if (!Object.keys(drafts).length) throw bad('The AI could not tell anything from the channel yet. Refresh your channel, then try again, or answer in your own words.', 422, { label: 'Open your channel', href: '#outliers/mine' }, 'empty');
  const used = [];
  const it = store.mutate((d) => {
    const iv = upgrade(d);
    for (const k of Object.keys(drafts)) { if (String(iv.cards[k] || '').trim() && !iv.drafted[k]) continue; iv.cards[k] = drafts[k]; iv.drafted[k] = true; used.push(k); }
    if (formats.length && !iv.formats.length) { iv.formats = formats; iv.drafted.formats = true; }
    Object.assign(iv, { draftedFrom: d.channel ? d.channel.channelId : '', draftedAt: now() });
    if (iv.status !== 'active') { iv.status = 'active'; iv.finishedAt = null; }
    iv.startedAt = iv.startedAt || now();
    return iv;
  });
  job.push({ type: 'status', text: `Drafted ${used.length} card${used.length === 1 ? '' : 's'}` });
  return { interview: it, drafted: used };
}

const DNA_SHAPE = `{"channel_name":"","one_liner":"","niche":"","promise":"","audience":{"who":"","stage":"","pains":[],"desires":[],"objections":[]},"offers":[{"name":"","type":"","price":"","url":"","cta":""}],"pillars":[{"name":"","why":""}],"formats":[],"proof":[],"stories":[],"voice":{"tone":"","do":[],"dont":[],"phrases":[]},"titles":{"style":"","avoid":[]},"thumbnails":{"style":"","faces":"","colors":""},"goals":[],"cadence":"","constraints":[],"off_limits":[],"inspiration":[],"keywords":[],"gaps":[]}`;

function normalizeDNA(x, rules) {
  x = x && typeof x === 'object' ? x : {};
  const a = x.audience || {}; const v = x.voice || {}; const t = x.titles || {}; const th = x.thumbnails || {};
  const list = (k, n = 12, each = 300) => arr(k, n, each).map((s) => (typeof s === 'string' ? s : str(s && (s.name || s.text), each))).filter(Boolean);
  const dna = {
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
  return tidyDeep(dna, rules);
}

async function finish(job) {
  const db = store.get(); const iv = upgrade(clone({ interview: db.interview, profile: db.profile }));
  if (filled(iv) < MIN) throw bad(`Fill in at least ${MIN} cards first, so the DNA has something to work from.`, 409, { label: 'Back to the cards', href: '#dna/interview' }, 'too_few');
  const plan = ai.resolve({})[0];
  job.push({ type: 'status', text: `Building your Channel DNA with ${ai.modelName(plan.p, plan.model)}` });
  const answers = CARDS.map(([k, t, sub]) => { const v = String(iv.cards[k] || '').trim(); const f = k === 'format' && iv.formats.length ? 'Formats picked: ' + iv.formats.join(', ') + '\n' : ''; return v || f ? `## ${t} (${sub})\n${f}${v}` : ''; }).filter(Boolean).join('\n\n');
  const out = await ai.run({
    system: P.BASE + '\n\n# House rules\n' + P.rulesText(db.settings.rules, db.settings), task: 'dna', max: 4000, signal: job.ctl.signal, onStatus: (t) => job.push({ type: 'status', text: t }),
    prompt: `Turn this interview into the creator's Channel DNA. The interview is a one page plan the creator filled in, one card per subject.
Use only what the creator wrote and what the channel data shows. Keep their own words where they are vivid. Leave a field empty rather than guess, and list what is still unknown in gaps. Offers keep the names, prices and links exactly as given. keywords: 10 to 25 search terms and topics that define the niche. pillars: three to six recurring content themes with a short reason each, taken from the Topics card. niche comes from Market category and YouTube bucket, promise from Big idea and Transformation, inspiration from Creator reference.
${channelFacts(db)}
${db.profile ? 'Current DNA, to update rather than lose details the cards do not cover:\n' + JSON.stringify(db.profile) : ''}

Interview:
${answers}

Return only JSON in exactly this shape: ${DNA_SHAPE}`,
  });
  let j = parseJSON(out.text);
  if (!j || typeof j !== 'object' || Array.isArray(j)) {
    job.push({ type: 'status', text: 'Tidying the profile' });
    const again = await ai.run({ system: 'You convert text to valid JSON.', prompt: 'Return this as valid JSON only, in exactly this shape: ' + DNA_SHAPE + '\n\n' + out.text.slice(0, 14000), max: 4000, task: 'dna-fix', signal: job.ctl.signal });
    j = parseJSON(again.text);
  }
  if (!j || typeof j !== 'object') throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again; your answers are saved.`, 422, { label: 'Try again', href: null }, 'parse');
  const dna = normalizeDNA(j, db.settings.rules);
  const profile = store.mutate((d) => {
    d.profile = { ...clone(dna), updatedAt: now(), source: 'interview', by: ai.modelName(out.provider, out.model) };
    const x = upgrade(d); x.status = 'done'; x.finishedAt = now();
    return d.profile;
  });
  job.push({ type: 'status', text: 'Saved your Channel DNA' });
  return { profile, interview: store.get().interview };
}

function reset() { return store.mutate((d) => { d.interview = { ...blank(), cardsAt: now() }; return d.interview; }); }

export { start, save, finish, reset, analyze, upgrade, filled, normalizeDNA, CARDS, FORMATS, MIN };

// Channel study: what a creator's own channel shows about its niche, its topics and how they perform.
// It runs by itself the first time a channel is connected. The AI names the niche and sorts the recent
// videos into topics; every number shown (views, multiples, rhythm, trend) is worked out here from the
// channel data, so the study never reports a figure the AI made up.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as ai from './ai.js';
import * as P from './prompts.js';
import { now, bad, str, arr, clip, parseJSON, tidyDeep, median, clone } from './util.js';

const CONNECT = { label: 'Connect your channel', href: '#outliers/mine' };
const DAY = 86400000;
const r1 = (n) => Math.round(n * 10) / 10;
const age = (v) => (Date.now() - Date.parse(v.published)) / DAY;

function mine(d) {
  const c = d.channel;
  if (!c || !Array.isArray(c.videos) || !c.videos.length) throw bad('Connect your own channel first, so there are videos to study.', 409, CONNECT, 'no_channel');
  return c;
}

// Whether a study is still owed for the connected channel.
const needed = (d) => !!(d.channel && (d.channel.videos || []).length && (!d.study || d.study.channelId !== d.channel.channelId));

// The numbers, straight from the channel's recent uploads.
function performance(c) {
  const long = c.videos.filter((v) => !v.short);
  const settled = long.filter((v) => age(v) > 7).sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
  const recent = settled.slice(0, 10); const before = settled.slice(10, 20);
  const mr = median(recent.map((v) => v.views)); const mb = median(before.map((v) => v.views));
  const mins = long.map((v) => v.duration).filter(Boolean);
  const slim = (v) => ({ id: v.id, title: v.title, views: v.views, outlier: v.outlier, thumb: v.thumb || '' });
  const byOut = long.slice().sort((a, b) => b.outlier - a.outlier);
  return {
    videos: c.videos.length, long: long.length, shorts: c.videos.length - long.length, typical: c.median || 0, typicalShort: c.medianShort || 0,
    uploads90: c.videos.filter((v) => age(v) < 90).length,
    length: mins.length ? Math.max(1, Math.round(median(mins) / 60)) : 0,
    hits: long.filter((v) => v.outlier >= 2).length, misses: long.filter((v) => v.outlier > 0 && v.outlier < 0.5 && age(v) > 7).length,
    // Newest ten settled videos against the ten before them. Null when there are too few to compare.
    trend: recent.length >= 5 && before.length >= 5 && mb ? Math.round(((mr - mb) / mb) * 100) : null,
    best: byOut.slice(0, 3).map(slim), worst: byOut.filter((v) => age(v) > 7).slice(-3).reverse().map(slim),
  };
}

async function run(job) {
  const d = store.get(); const c = mine(d);
  const status = (text) => job.push({ type: 'status', text });
  const plan = ai.resolve({})[0];
  const perf = performance(c);
  const list = c.videos.filter((v) => !v.short).slice(0, 60);
  if (list.length < 3) throw bad('The channel has fewer than three long videos, which is too few to study. Upload a few more, refresh the channel, then try again.', 409, { label: 'Open your channel', href: '#outliers/mine' }, 'too_few');
  status(`Studying ${list.length} videos from ${c.title} with ${ai.modelName(plan.p, plan.model)}`);
  const shape = '{"niche":"","audience":"","summary":"","topics":[{"name":"","videos":[1],"note":""}],"working":[""],"not_working":[""],"next":[""]}';
  const prompt = `Study this YouTube channel from its recent videos and say what it is about and what works on it.

# The channel
Name: ${c.title}${c.handle ? ' (' + c.handle + ')' : ''}
${c.subs != null ? c.subs.toLocaleString('en-US') + ' subscribers, ' : ''}typical long video ${perf.typical.toLocaleString('en-US')} views, ${perf.uploads90} uploads in the last 90 days${perf.length ? ', typical length ' + perf.length + ' minutes' : ''}
Description on YouTube: ${c.description ? clip(c.description, 600) : '(empty)'}

# Recent long videos, newest first, with views against the channel's typical video
${list.map((v, i) => `${i + 1}. "${clip(v.title, 110)}" | ${v.outlier}x | ${v.views.toLocaleString('en-US')} views${v.duration ? ' | ' + Math.max(1, Math.round(v.duration / 60)) + ' min' : ''}${age(v) <= 7 ? ' | under a week old' : ''}`).join('\n')}

You can read titles and numbers. You cannot see thumbnails or the videos, so judge neither.
niche: one sentence naming the niche as a viewer would search for it.
audience: one sentence on who these titles are written for.
topics: sort the videos into three to seven topics this channel keeps returning to. Each video goes in at most one topic, by its number in the list. Leave out videos that fit none. name is two to four words. note is one sentence on how the topic is doing, naming a video.
summary: two or three sentences on what the numbers say. Ignore videos under a week old when judging what failed.
working: up to four patterns the best videos share (subject, promise, title style, length). Name the videos.
not_working: up to four patterns the weakest share. Say plainly when there is too little data to be sure.
next: up to four things to make more of, each tied to a topic or pattern above.

Return only JSON in this shape: ${shape}`;
  const base = { system: P.BASE + '\n\n# House rules\n' + P.rulesText(d.settings.rules, d.settings), signal: job.ctl.signal, task: 'study', max: 2600, onStatus: status };
  let out = await ai.run({ ...base, prompt });
  let j = parseJSON(out.text);
  const good = (x) => x && typeof x === 'object' && Array.isArray(x.topics);
  if (!good(j)) { status('Tidying the answer'); out = await ai.run({ ...base, prompt: 'Return this as valid JSON only, in this shape: ' + shape + '\n\n' + out.text.slice(0, 8000) }); j = parseJSON(out.text); }
  if (!good(j)) throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again.`, 422, { label: 'Try again', href: null }, 'parse');
  j = tidyDeep(j, d.settings.rules);

  const used = new Set(); const topics = [];
  for (const t of j.topics.slice(0, 10)) {
    const name = str(t && t.name, 60); if (!name) continue;
    const vs = [];
    for (const n of Array.isArray(t.videos) ? t.videos : []) { const v = list[Number(n) - 1]; if (v && !used.has(v.id)) { used.add(v.id); vs.push(v); } }
    if (!vs.length) continue;
    const top = vs.slice().sort((a, b) => b.outlier - a.outlier)[0];
    topics.push({ name, note: str(t.note, 300), count: vs.length, share: Math.round((vs.length / list.length) * 100), multiple: r1(median(vs.map((v) => v.outlier))), views: Math.round(median(vs.map((v) => v.views))), best: { id: top.id, title: top.title, outlier: top.outlier, views: top.views } });
  }
  if (!topics.length) throw bad('The AI could not sort the videos into topics. Press Try again.', 422, { label: 'Try again', href: null }, 'parse');
  topics.sort((a, b) => b.multiple - a.multiple || b.count - a.count);
  const study = {
    channelId: c.channelId, title: c.title, niche: str(j.niche, 300), audience: str(j.audience, 300), summary: str(j.summary, 900),
    topics: topics.slice(0, 7), sorted: used.size, perf, working: arr(j.working, 4, 300), notWorking: arr(j.not_working, 4, 300), next: arr(j.next, 4, 300),
    basis: list.length, refreshedAt: c.refreshedAt || null, at: now(), by: ai.modelName(out.provider, out.model),
  };
  store.mutate((doc) => { if (doc.channel && doc.channel.channelId === study.channelId) doc.study = clone(study); });
  status(`Saved the study: ${topics.length} topics`);
  return { study };
}

export { run, needed, performance, mine };

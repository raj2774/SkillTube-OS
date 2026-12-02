// Optimize: a review of one video already on the creator's channel. The AI reads the title and the real
// numbers next to the channel's own winners and the outliers on tracked channels, then writes new titles,
// thumbnail concepts and a first step. It cannot see the thumbnail image, and the review says so.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as ai from './ai.js';
import * as P from './prompts.js';
import { now, bad, str, arr, num, clip, parseJSON, tidyDeep, clone } from './util.js';

const KEEP = 40;
const CAUSES = ['title', 'thumbnail', 'topic', 'timing', 'unclear'];
const CHANNEL = { label: 'Connect your channel', href: '#outliers/mine' };

const days = (iso) => Math.max(1, Math.round((Date.now() - Date.parse(iso || now())) / 86400000));
const row = (v) => `- "${clip(v.title, 110)}" | ${v.views} views | ${v.outlier}x typical | ${days(v.published)} days old`;

function find(d, id) {
  if (!d.channel || !Array.isArray(d.channel.videos) || !d.channel.videos.length) throw bad('Connect your own channel first, so there are videos to review.', 409, CHANNEL, 'no_channel');
  const v = d.channel.videos.find((x) => x.id === id);
  if (!v) throw bad('That video is not in your channel\'s recent uploads any more. Refresh your channel, then pick it again.', 404, { label: 'Open Optimize', href: '#optimize' }, 'not_found');
  return v;
}

async function review(job, b) {
  const d = store.get();
  const v = find(d, str(b.id, 40));
  const status = (text) => job.push({ type: 'status', text });
  const plan = ai.resolve({})[0];
  const ch = d.channel;
  const same = ch.videos.filter((x) => !!x.short === !!v.short && x.id !== v.id);
  const best = same.slice().sort((a, c) => c.outlier - a.outlier).slice(0, 8);
  const weak = same.filter((x) => days(x.published) > 7).sort((a, c) => a.outlier - c.outlier).slice(0, 5);
  const theirs = [];
  for (const c of d.creators || []) for (const x of c.videos || []) if (x.outlier >= 3 && !x.short === !v.short) theirs.push({ ...x, channel: c.title });
  theirs.sort((a, c) => c.outlier - a.outlier);
  const saved = (d.saved || []).filter((s) => s.title && s.outlier).slice(0, 8);
  const typical = v.short ? ch.medianShort : ch.median;
  status(`Reading "${clip(v.title, 60)}" next to ${best.length + weak.length} of your videos with ${ai.modelName(plan.p, plan.model)}`);

  const shape = '{"verdict":"","likely_cause":"title","title_score":0,"title_notes":[""],"titles":[{"text":"","framework":"","why":""}],"thumbnails":[{"concept":"","pairs_with":"","why":""}],"description_opening":"","first_step":"","remake":{"worth_it":false,"angle":""}}';
  const prompt = `Review this video, which is already published on the creator's channel, and say how to get it more views.

# The video
Title: "${v.title}"
${v.short ? 'A Short' : 'Length: ' + (v.duration ? Math.round(v.duration / 60) + ' minutes' : 'unknown')}
Published ${days(v.published)} days ago
${v.views} views, ${v.outlier}x the channel's typical ${typical || 'unknown'} views${v.likes != null ? `, ${v.likes} likes, ${v.comments} comments` : ''}

# This channel's best ${v.short ? 'Shorts' : 'videos'} against its own typical views
${best.map(row).join('\n') || '(none)'}

# This channel's weakest
${weak.map(row).join('\n') || '(none)'}
${theirs.length ? '\n# Outliers on channels the creator tracks\n' + theirs.slice(0, 12).map((x) => `- "${clip(x.title, 110)}" (${x.channel}, ${x.outlier}x)`).join('\n') + '\n' : ''}${saved.length ? '\n# Outliers the creator saved\n' + saved.map((s) => `- "${clip(s.title, 110)}" (${s.channel || ''}, ${s.outlier}x)`).join('\n') + '\n' : ''}
You can read the title and the numbers. You cannot see the thumbnail image or the video itself, so never judge the current thumbnail and never claim to know what happens in the video.

verdict: two or three sentences on why this video landed where it did, compared with this channel's winners. Name the videos you compare it with.
likely_cause: one of ${CAUSES.join(', ')}. Use topic when no title would rescue it. Use timing when it is under 7 days old and still settling. Use unclear when the numbers do not say.
title_score: 1 to 10 for the current title, judged on its own.
title_notes: up to three specific problems or strengths of the current title.
titles: six replacement titles, each under 60 characters, each a different approach, none a small edit of the current one. Every title must still be true of a video with this topic. framework names the pattern. why says what it borrows from a winner above.
thumbnails: three thumbnail concepts that pair with those titles. pairs_with is the title it goes with.
description_opening: the first two lines of the description, rewritten to confirm the click.
first_step: the single change to make first, in one sentence.
remake: worth_it is true only when the topic deserves a new video instead of new packaging. angle is that new video in one or two sentences.

Return only JSON in this shape: ${shape}`;
  const base = { system: P.system(d, P.frameworksBlock()), signal: job.ctl.signal, task: 'optimize', max: 2600, onStatus: status };
  let out = await ai.run({ ...base, prompt });
  let j = parseJSON(out.text);
  if (!j || !Array.isArray(j.titles)) { status('Tidying the answer'); out = await ai.run({ ...base, prompt: 'Return this as valid JSON only, in this shape: ' + shape + '\n\n' + out.text.slice(0, 8000) }); j = parseJSON(out.text); }
  if (!j || !Array.isArray(j.titles)) throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again.`, 422, { label: 'Try again', href: null }, 'parse');
  j = tidyDeep(j, d.settings.rules);

  const seen = new Set([v.title.toLowerCase()]);
  const titles = [];
  for (const t of j.titles) {
    const text = str(t && (t.text || t.title), 100).replace(/^["'“]+|["'”]+$/g, '');
    if (!text || text.length > 70 || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    titles.push({ text, framework: str(t.framework, 60), why: str(t.why, 300) });
  }
  if (!titles.length) throw bad('The AI did not write any usable titles. Press Try again.', 422, { label: 'Try again', href: null }, 'parse');
  const rm = j.remake && typeof j.remake === 'object' ? j.remake : {};
  const report = {
    id: v.id, title: v.title, thumb: v.thumb || '', views: v.views, outlier: v.outlier, published: v.published, short: !!v.short, typical: typical || 0,
    verdict: str(j.verdict, 900), cause: CAUSES.includes(j.likely_cause) ? j.likely_cause : 'unclear',
    titleScore: num(j.title_score, 1, 10, 5), titleNotes: arr(j.title_notes, 3, 260), titles: titles.slice(0, 6),
    thumbs: (Array.isArray(j.thumbnails) ? j.thumbnails : []).map((t) => ({ concept: str(t && t.concept, 500), pairs: str(t && t.pairs_with, 100), why: str(t && t.why, 300) })).filter((t) => t.concept).slice(0, 3),
    opening: str(j.description_opening, 500), first: str(j.first_step, 300),
    remake: { worth: rm.worth_it === true, angle: str(rm.angle, 500) },
    basis: { mine: best.length + weak.length, tracked: Math.min(12, theirs.length) }, at: now(), by: ai.modelName(out.provider, out.model),
  };
  store.mutate((doc) => {
    doc.optimize = doc.optimize && Array.isArray(doc.optimize.reports) ? doc.optimize : { reports: [] };
    doc.optimize.reports = [clone(report), ...doc.optimize.reports.filter((r) => r.id !== report.id)].slice(0, KEEP);
  });
  status('Saved the review');
  return { report: report.id };
}

function remove(id) {
  store.mutate((d) => { if (d.optimize) d.optimize.reports = d.optimize.reports.filter((r) => r.id !== id); });
  return { optimize: store.get().optimize };
}

export { review, remove, find };

// Potential score: an estimate of how a video on the board will do, made before it is published.
// The AI scores the topic, title, thumbnail concept, hook and channel fit from 1 to 10 against the creator's
// own winners and the outliers they track. The total is worked out here from those parts, so the number
// always matches what is shown. A part with nothing to read is left out and listed as missing.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as ai from './ai.js';
import * as P from './prompts.js';
import { videoContext } from './video-ai.js';
import { now, bad, str, arr, num, clip, parseJSON, tidyDeep, clone } from './util.js';

const PARTS = [['topic', 30], ['title', 25], ['thumbnail', 20], ['hook', 15], ['fit', 10]];
const KEYS = PARTS.map((p) => p[0]);
const BANDS = [[80, 'strong'], [65, 'promising'], [50, 'average'], [0, 'weak']];
const band = (n) => BANDS.find((b) => n >= b[0])[1];
const low = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

// What there is to score. The AI reads words, so an uploaded image with no concept counts as missing.
function inputs(v) {
  const title = str(((v.titles || []).find((t) => t.picked) || {}).text || v.title, 200);
  const th = (v.thumbs || []).filter((t) => t.concept && !(t.uploaded && !t.focal && !t.composition));
  const thumb = th.find((t) => t.picked) || th[0] || null;
  const hook = str(v.hook || ((v.hooks || []).find((h) => h.picked) || {}).text, 1500) || clip(String(v.script || '').replace(/^#+.*$/gm, '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim(), 500);
  return { title, hook, thumb: thumb ? [thumb.concept, thumb.focal && 'Focal point: ' + thumb.focal, thumb.emotion && 'Emotion: ' + thumb.emotion, thumb.composition && 'Composition: ' + thumb.composition].filter(Boolean).join(' ') : '' };
}

async function score(job, { videoId }) {
  const d = store.get();
  const v = d.videos.find((x) => x.id === videoId);
  if (!v) throw bad('That video is no longer on your board. It may have been deleted in another tab.', 404, { label: 'Open the board', href: '#videos' });
  if (v.stage === 'published') throw bad('This video is already published, so there is nothing left to predict. Optimize reviews published videos against their real numbers.', 409, { label: 'Open Optimize', href: '#optimize' }, 'published');
  const inp = inputs(v);
  if (!inp.title) throw bad('Give the video a title first. The score starts from the title.', 409, { label: 'Open titles', href: `#video/${videoId}/titles` }, 'no_title');
  const status = (text) => job.push({ type: 'status', text });
  const plan = ai.resolve({})[0];

  const ch = d.channel && Array.isArray(d.channel.videos) ? d.channel : null;
  const mine = ch ? ch.videos.filter((x) => !x.short) : [];
  const best = mine.slice().sort((a, c) => c.outlier - a.outlier).slice(0, 8);
  const weak = mine.slice().sort((a, c) => a.outlier - c.outlier).slice(0, 5).filter((x) => !best.includes(x));
  const theirs = [];
  for (const c of d.creators || []) for (const x of c.videos || []) if (x.outlier >= 3 && !x.short) theirs.push({ ...x, channel: c.title });
  theirs.sort((a, c) => c.outlier - a.outlier);
  const saved = (d.saved || []).filter((s) => s.title && s.outlier).slice(0, 8);
  const refs = [...best.map((x) => ({ title: x.title, channel: ch.title || 'Your channel', outlier: x.outlier, mine: true })), ...theirs.slice(0, 12).map((x) => ({ title: x.title, channel: x.channel, outlier: x.outlier })), ...saved.map((s) => ({ title: s.title, channel: s.channel || '', outlier: s.outlier })), ...(v.sources || []).filter((s) => s.title).map((s) => ({ title: s.title, channel: s.channel || '', outlier: s.outlier || 0 }))];
  const missing = [];
  if (!inp.thumb) missing.push('thumbnail');
  if (!inp.hook) missing.push('hook');
  if (!d.profile && !ch) missing.push('fit');
  const scored = KEYS.filter((k) => !missing.includes(k));
  status(`Scoring "${clip(inp.title, 60)}" against ${refs.length} video${refs.length === 1 ? '' : 's'} that beat their channel, with ${ai.modelName(plan.p, plan.model)}`);

  const row = (x) => `- "${clip(x.title, 110)}" | ${x.views} views | ${x.outlier}x typical`;
  const shape = `{"parts":{${scored.map((k) => `"${k}":{"score":0,"note":""}`).join(',')}},"verdict":"","strengths":[""],"fixes":[{"part":"${scored[0]}","change":"","why":""}],"closest":[{"title":"","why":""}]}`;
  const prompt = `Estimate how this video will do before it is published, and say what would raise its chances.

${videoContext(v, d, { withScript: false, withOutline: false })}
# What will be on YouTube
Title: "${inp.title}"
Thumbnail concept: ${inp.thumb || '(none written yet, do not score it)'}
Opening: ${inp.hook || '(none written yet, do not score it)'}
${ch ? `\n# This channel's best videos against its own typical ${ch.median || 'unknown'} views\n${best.map(row).join('\n') || '(none)'}\n\n# This channel's weakest\n${weak.map(row).join('\n') || '(none)'}\n` : '\nThe creator has not connected their channel, so there are no numbers of their own to compare with.\n'}${theirs.length ? '\n# Outliers on channels the creator tracks\n' + theirs.slice(0, 12).map((x) => `- "${clip(x.title, 110)}" (${x.channel}, ${x.outlier}x)`).join('\n') + '\n' : ''}${saved.length ? '\n# Outliers the creator saved\n' + saved.map((s) => `- "${clip(s.title, 110)}" (${s.channel || ''}, ${s.outlier}x)`).join('\n') + '\n' : ''}
You can read the title, the thumbnail concept as words, the opening and the plan. You cannot see a thumbnail image or the finished video, so never judge either.

Score each part from 1 to 10. Be strict: 5 means a typical video for this channel, most parts land between 4 and 7, and 9 or 10 is rare and needs a clear reason from the lists above. Score only these parts: ${scored.join(', ')}.
topic: how much demand the lists above show for this subject and angle. Proven formats and subjects score high. A subject nobody above has made work scores low, however well it is packaged.
title: curiosity, clarity and a specific outcome, judged against the winners above. Over 60 characters loses a point.
thumbnail: one focal point, readable at phone size, and adding to the title instead of repeating it.
hook: whether the first seconds confirm the title, show the payoff and open a loop.
fit: whether this audience expects this from this channel, and whether it leads to what the creator sells.
note: one sentence per part that names the reason, and a video from the lists when one applies.

verdict: two or three sentences on where this video is likely to land compared with a typical one on this channel, and why.
strengths: up to three things already working.
fixes: the three changes that would raise the score most, biggest first. part is the part it lifts. change is the exact change, written so the creator can do it now (a new title in full, the thumbnail change, the new first line). why names what it borrows from a winner above.
closest: up to three videos from the lists above that are most like this one, with titles copied exactly. why says what they share.

Return only JSON in this shape: ${shape}`;
  const base = { system: P.system(d, P.frameworksBlock()), signal: job.ctl.signal, task: 'video-score', max: 2200, onStatus: status };
  let out = await ai.run({ ...base, prompt });
  let j = parseJSON(out.text);
  const good = (x) => x && x.parts && typeof x.parts === 'object';
  if (!good(j)) { status('Tidying the answer'); out = await ai.run({ ...base, prompt: 'Return this as valid JSON only, in this shape: ' + shape + '\n\n' + out.text.slice(0, 8000) }); j = parseJSON(out.text); }
  if (!good(j)) throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again.`, 422, { label: 'Try again', href: null }, 'parse');
  j = tidyDeep(j, d.settings.rules);

  const parts = [];
  for (const [k, w] of PARTS) {
    const p = j.parts[k];
    const n = p && Number(p.score);
    if (missing.includes(k) || !Number.isFinite(n) || n < 1) { if (!missing.includes(k)) missing.push(k); continue; }
    parts.push({ key: k, weight: w, score: num(n, 1, 10, 5), note: str(p.note, 400) });
  }
  if (!parts.some((p) => p.key === 'title' || p.key === 'topic')) throw bad('The AI did not score the title or the topic. Press Try again.', 422, { label: 'Try again', href: null }, 'parse');
  const total = Math.round((parts.reduce((a, p) => a + p.score * p.weight, 0) / parts.reduce((a, p) => a + p.weight, 0)) * 10);
  const byTitle = new Map(refs.map((r) => [low(r.title), r]));
  const closest = (Array.isArray(j.closest) ? j.closest : []).map((c) => { const r = byTitle.get(low(c && c.title)); return r ? { title: r.title, channel: r.channel, outlier: r.outlier, mine: !!r.mine, why: str(c.why, 300) } : null; }).filter(Boolean).slice(0, 3);
  const report = {
    score: total, band: band(total), parts, missing: KEYS.filter((k) => missing.includes(k)),
    verdict: str(j.verdict, 900), strengths: arr(j.strengths, 3, 260),
    fixes: (Array.isArray(j.fixes) ? j.fixes : []).map((f) => ({ part: KEYS.includes(f && f.part) ? f.part : '', change: str(f && f.change, 500), why: str(f && f.why, 300) })).filter((f) => f.change).slice(0, 3),
    closest, inputs: { title: inp.title, hook: inp.hook, thumb: inp.thumb, angle: str(v.angle, 2000), why: str(v.why, 1500) },
    basis: { mine: best.length + weak.length, tracked: Math.min(12, theirs.length), saved: saved.length, typical: ch ? ch.median || 0 : 0 },
    prev: null, at: now(), by: ai.modelName(out.provider, out.model),
  };
  const saved2 = store.mutate((doc) => {
    const x = doc.videos.find((y) => y.id === videoId);
    if (!x) throw bad('That video was deleted while the AI was working on it.', 404, { label: 'Open the board', href: '#videos' });
    if (x.potential && Number.isFinite(x.potential.score)) report.prev = { score: x.potential.score, at: x.potential.at };
    x.potential = clone(report); x.updatedAt = now();
    return x;
  });
  status(`Saved the score: ${total} out of 100`);
  return { video: saved2, score: total, by: report.by };
}

export { score, inputs, PARTS };

// Per-video AI work: outline, script, rewrites, hooks, titles, thumbnail concepts, description and tags.
// Anything the AI overwrites is kept as a version first, so nothing the creator wrote is ever lost.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as ai from './ai.js';
import * as P from './prompts.js';
import { uid, now, clip, str, arr, bad, parseJSON, tidy, tidyDeep, fromBase64, clone } from './util.js';

const FIELDS = ['outline', 'script', 'description', 'notes'];
const findVideo = (id) => { const v = store.get().videos.find((x) => x.id === id); if (!v) throw bad('That video is no longer on your board. It may have been deleted in another tab.', 404, { label: 'Open the board', href: '#videos' }); return v; };
const wordCount = (s) => (String(s || '').replace(/\[[^\]]*\]/g, ' ').replace(/^#+.*$/gm, ' ').match(/[\w'\u2019]+/g) || []).length;

// Stops cleanly when the video was deleted while the AI was still working.
const gone = (x) => { if (!x) throw bad('That video was deleted while the AI was working on it.', 404, { label: 'Open the board', href: '#videos' }); return x; };

function pushVersion(v, field, by) {
  const cur = v[field];
  if (!cur || !String(cur).trim()) return;
  v.versions = v.versions || {};
  const list = v.versions[field] = v.versions[field] || [];
  if (list[0] && list[0].text === cur) return;
  list.unshift({ at: now(), by: by || 'You', text: cur });
  v.versions[field] = list.slice(0, 10);
}

// Chapter timestamps from the script's ## headings at the creator's speaking pace.
function chapters(script, wpm = 150) {
  const lines = String(script || '').split('\n');
  const secs = []; let cur = null;
  for (const l of lines) {
    const m = l.match(/^#{2,3}\s+(.+)/);
    if (m) { cur = { name: m[1].replace(/\(.*?\)/g, '').replace(/^(chapter|part|section)\s*\d+[:.]\s*/i, '').replace(/[*_`#]/g, '').trim(), words: 0 }; secs.push(cur); continue; }
    if (cur) cur.words += wordCount(l);
  }
  if (secs.length < 3) return '';
  let t = 0; const out = [];
  const fmt = (s) => { s = Math.round(s); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0'); };
  secs.forEach((s, i) => {
    const name = i === 0 && /^hook|^intro|^cold open/i.test(s.name) ? 'Intro' : s.name;
    if (!out.length || t - out[out.length - 1].t >= 10) out.push({ t, name });
    t += (s.words / (wpm || 150)) * 60;
  });
  if (out.length < 3) return '';
  return out.map((c) => fmt(c.t) + ' ' + clip(c.name, 60)).join('\n');
}

function videoContext(v, db, { withScript = true, withOutline = true } = {}) {
  const set = db.settings; const wpm = set.wpm || 150; const mins = Number(v.length) || 10;
  const src = (v.sources || []).map((s) => `"${s.title}" (${s.channel || ''}${s.outlier ? ', ' + s.outlier + 'x' : ''})`).join('; ');
  let s = `# This video
Working title: ${v.title || '(none yet)'}
Stage: ${v.stage}
${v.angle ? 'Idea: ' + v.angle + '\n' : ''}${v.hook ? 'Hook so far: ' + v.hook + '\n' : ''}${v.pillar ? 'Pillar: ' + v.pillar + '\n' : ''}${v.format ? 'Format: ' + v.format + '\n' : ''}${v.cta ? 'Points to: ' + v.cta + '\n' : ''}${v.why ? 'Why it should work: ' + v.why + '\n' : ''}${src ? 'Built on these outliers: ' + src + '\n' : ''}Target length: ${mins} minutes, about ${Math.round(mins * wpm)} spoken words at ${wpm} words per minute.
${v.notes ? 'Creator notes:\n' + clip(v.notes, 4000) + '\n' : ''}`;
  const picked = (v.titles || []).find((t) => t.picked); if (picked) s += 'Chosen title: ' + picked.text + '\n';
  if (withOutline && v.outline) s += '\n# Current outline\n' + clip(v.outline, 9000) + '\n';
  if (withScript && v.script) s += '\n# Current script\n' + clip(v.script, 30000) + '\n';
  return s;
}

const OUTLINE_FMT = `Format the outline in Markdown:
## Hook (0:00 to 0:10)
The opening lines, word for word.
## Setup
The promise and why to watch to the end, in two or three bullets.
## Chapter headings, one per section (usually three to six, sized to the target length)
For each: the point, the example or story (a placeholder when it needs the creator's own), a visual idea, and the open loop into the next chapter.
## Call to action
Where it sits, what it points to and the words to say. One call to action.
## Close
How it ends, and what to watch next.
Bullets, not paragraphs. No preamble before the first heading.`;

const TASKS = {
  outline: { label: 'outline', field: 'outline', max: 3000 },
  script: { label: 'script', field: 'script', max: 9000 },
  improve: { label: 'rewrite', max: 9000 },
  hooks: { label: 'hooks', max: 2000, json: true },
  titles: { label: 'titles', max: 2500, json: true },
  thumbs: { label: 'thumbnail concepts', max: 2500, json: true },
  description: { label: 'description and tags', max: 3000, json: true },
  shots: { label: 'shot list', max: 6000, json: true },
};

async function run(job, { videoId, task, instruction = '', field = '' }) {
  const T = TASKS[task]; if (!T) throw bad('Unknown video task.', 400);
  const db = store.get(); const set = db.settings; let v = findVideo(videoId);
  const status = (text) => job.push({ type: 'status', text });
  const plan = ai.resolve({})[0]; const model = ai.modelName(plan.p, plan.model);
  const sys = P.system(db, task === 'titles' || task === 'hooks' ? P.frameworksBlock() : '');
  const wpm = set.wpm || 150; const mins = Number(v.length) || 10; const words = Math.round(mins * wpm);
  let chars = 0; let tick = 0;
  const onDelta = (t) => { chars += t.length; if (T.json || task === 'outline') { if (Date.now() - tick > 3000) { tick = Date.now(); job.push({ type: 'progress', chars }); } } else job.push({ type: 'delta', text: t }); };
  const base = { system: sys, signal: job.ctl.signal, task: 'video-' + task, max: T.max, onStatus: status };

  const saveField = (f, text, by) => store.mutate((d) => {
    const x = d.videos.find((y) => y.id === videoId); if (!x) throw bad('That video was deleted while the AI was writing.', 404);
    pushVersion(x, f, 'Before ' + by); x[f] = text; x.updatedAt = now();
    if (f === 'outline' && x.stage === 'idea') x.stage = 'outline';
    if (f === 'script' && (x.stage === 'idea' || x.stage === 'outline')) x.stage = 'script';
    return x;
  });

  if (task === 'outline' || (task === 'script' && !String(v.outline || '').trim())) {
    if (task === 'script') status('No outline yet, so writing one first');
    status(`Writing the outline with ${model}`);
    const out = await ai.run({ ...base, max: TASKS.outline.max, onDelta: task === 'outline' ? onDelta : undefined, prompt: `${videoContext(v, db, { withScript: false, withOutline: false })}\n${instruction ? 'Creator\'s direction: ' + clip(instruction, 1500) + '\n' : ''}\nWrite the outline for this video.\n${OUTLINE_FMT}` });
    v = saveField('outline', tidy(out.text, set.rules).trim(), 'AI outline');
    if (task === 'outline') { status('Saved the outline'); return { video: v, field: 'outline', by: ai.modelName(out.provider, out.model) }; }
  }

  if (task === 'script') {
    status(`Writing the full script with ${model}, about ${words.toLocaleString('en-US')} words. Long scripts take a few minutes`);
    const out = await ai.run({ ...base, onDelta, prompt: `${videoContext(v, db, { withScript: false })}\n${instruction ? 'Creator\'s direction: ' + clip(instruction, 1500) + '\n' : ''}
Write the full script, word for word, for about ${words} spoken words (${mins} minutes at ${wpm} words per minute). Follow the outline. Use a ## heading for each section, matching the outline (Hook, Setup, each chapter, Call to action, Close), and write the spoken lines under it. Put visual cues on their own line in square brackets, such as [B-ROLL: ...] or [ON SCREEN: ...], and use them sparingly. Where a personal story, result or number is needed and not in the DNA, write a placeholder like [YOUR STORY: ...]. Write for the ear, in the creator's voice. No preamble before the first heading.` });
    let text = tidy(out.text, set.rules).trim();
    if (out.truncated) text += '\n\n[The AI hit its length limit here. Press Continue to finish the script.]';
    v = saveField('script', text, 'AI script');
    status(`Saved the script, ${wordCount(text).toLocaleString('en-US')} words`);
    return { video: v, field: 'script', by: ai.modelName(out.provider, out.model) };
  }

  if (task === 'improve') {
    const f = FIELDS.includes(field) ? field : 'script';
    if (!String(v[f] || '').trim()) throw bad(`There is no ${f} to rewrite yet. Write one first or press Write ${f}.`, 409);
    const ins = str(instruction, 2000) || 'Make it tighter and stronger without changing the structure.';
    const cont = /^continue/i.test(ins) && f === 'script';
    status(cont ? `Continuing the script with ${model}` : `Rewriting the ${f} with ${model}`);
    const out = await ai.run({ ...base, onDelta, prompt: cont
      ? `${videoContext(v, db)}\nThe script above was cut off. Continue it from exactly where it stops, in the same format, until the end of the outline. Return only the continuation.`
      : `${videoContext(v, db, { withScript: f !== 'script', withOutline: f !== 'outline' })}\n# The ${f} to rewrite\n${clip(v[f], 30000)}\n\nRewrite the ${f} following this direction from the creator: ${ins}\nKeep what already works. Same Markdown structure unless the direction changes it. Return only the new ${f}, with no preamble.` });
    let text = tidy(out.text, set.rules).trim();
    if (cont) text = String(v.script).replace(/\n*\[The AI hit its length limit here\.[^\]]*\]\s*$/, '') + '\n\n' + text;
    v = saveField(f, text, cont ? 'continue' : 'AI rewrite');
    status(`Saved the new ${f}. The old one is in Versions`);
    return { video: v, field: f, by: ai.modelName(out.provider, out.model) };
  }

  const ask = async (prompt, shape) => {
    let out = await ai.run({ ...base, onDelta, prompt: prompt + '\nReturn only JSON in this shape: ' + shape });
    let j = parseJSON(out.text);
    if (!j) { status('Tidying the answer'); out = await ai.run({ ...base, prompt: 'Return this as valid JSON only, in this shape: ' + shape + '\n\n' + out.text.slice(0, 12000) }); j = parseJSON(out.text); }
    if (!j) throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again.`, 422, { label: 'Try again', href: null }, 'parse');
    return { j: tidyDeep(j, set.rules), out };
  };

  if (task === 'hooks') {
    status(`Writing five hooks with ${model}`);
    const { j, out } = await ask(`${videoContext(v, db, { withScript: false })}\n${instruction ? 'Creator\'s direction: ' + clip(instruction, 1000) + '\n' : ''}Write five different hooks for the first 5 to 10 seconds, word for word. Use different openings: a bold claim, a result first, a question, a story mid action, a pattern interrupt. Each confirms the title and opens a loop.`, '{"hooks":[{"text":"","type":"","why":""}]}');
    const hooks = (Array.isArray(j.hooks) ? j.hooks : []).map((h) => ({ id: uid('h_'), text: str(h.text, 900), type: str(h.type, 60), why: str(h.why, 300) })).filter((h) => h.text).slice(0, 6);
    if (!hooks.length) throw bad('The AI sent no hooks back. Press Try again.', 422);
    v = store.mutate((d) => { const x = gone(d.videos.find((y) => y.id === videoId)); x.hooks = [...clone(hooks), ...(x.hooks || []).filter((h) => h.picked)].slice(0, 12); x.updatedAt = now(); return x; });
    status('Saved five hooks');
    return { video: v, by: ai.modelName(out.provider, out.model) };
  }

  if (task === 'titles') {
    status(`Writing ten titles with ${model}`);
    const { j, out } = await ask(`${videoContext(v, db, { withScript: false })}\n${(v.titles || []).length ? 'Titles already written, do not repeat:\n' + v.titles.map((t) => '- ' + t.text).join('\n') + '\n' : ''}${instruction ? 'Creator\'s direction: ' + clip(instruction, 1000) + '\n' : ''}Write ten title options for this video, each under 60 characters, using different frameworks from the lists above. Each must be true to the video and open a curiosity gap the video pays off. Order them best first.`, '{"titles":[{"text":"","framework":"","why":""}]}');
    const fresh = (Array.isArray(j.titles) ? j.titles : []).map((t) => ({ id: uid('t_'), text: str(t.text, 160), framework: str(t.framework, 120), why: str(t.why, 300), picked: false, at: now() })).filter((t) => t.text).slice(0, 12);
    if (!fresh.length) throw bad('The AI sent no titles back. Press Try again.', 422);
    v = store.mutate((d) => { const x = gone(d.videos.find((y) => y.id === videoId)); x.titles = [...(x.titles || []).filter((t) => t.picked), ...clone(fresh), ...(x.titles || []).filter((t) => !t.picked)].slice(0, 40); x.updatedAt = now(); return x; });
    status(`Saved ${fresh.length} titles`);
    return { video: v, by: ai.modelName(out.provider, out.model) };
  }

  if (task === 'thumbs') {
    const th = (db.profile && db.profile.thumbnails) || {};
    status(`Writing four thumbnail concepts with ${model}`);
    const { j, out } = await ask(`${videoContext(v, db, { withScript: false })}\n${th.style ? 'Their thumbnail style: ' + th.style + '\n' : ''}${instruction ? 'Creator\'s direction: ' + clip(instruction, 1000) + '\n' : ''}Write four thumbnail concepts for this video. Each has one focal point, works at phone size, and adds to the title instead of repeating it. ${set.thumbText === 'short' ? 'Text is optional, three words at most.' : 'No text at all in the image.'} Describe the subject, the expression or emotion, props, the composition and the colors, specific enough for a designer or an image model.`, '{"concepts":[{"concept":"","focal":"","emotion":"","composition":"","colors":"","pairs_with":""}]}');
    const list = (Array.isArray(j.concepts) ? j.concepts : []).map((c) => ({ id: uid('th_'), concept: str(c.concept, 900), focal: str(c.focal, 200), emotion: str(c.emotion, 160), composition: str(c.composition, 400), colors: str(c.colors, 200), pairs: str(c.pairs_with, 200), image: null, picked: false, at: now() })).filter((c) => c.concept).slice(0, 6);
    if (!list.length) throw bad('The AI sent no concepts back. Press Try again.', 422);
    v = store.mutate((d) => { const x = gone(d.videos.find((y) => y.id === videoId)); x.thumbs = [...clone(list), ...(x.thumbs || [])].slice(0, 16); x.updatedAt = now(); return x; });
    status(`Saved ${list.length} thumbnail concepts`);
    return { video: v, by: ai.modelName(out.provider, out.model) };
  }

  if (task === 'description') {
    const ch = chapters(v.script, wpm);
    const offers = ((db.profile && db.profile.offers) || []).filter((o) => o.url).map((o) => `${o.name}: ${o.url}`).join('\n');
    status(`Writing the description, tags and pinned comment with ${model}`);
    const { j, out } = await ask(`${videoContext(v, db, { withOutline: !v.script })}\n${ch ? 'Chapters, already timed from the script (use them exactly as written):\n' + ch + '\n' : ''}${offers ? 'Offer links:\n' + offers + '\n' : ''}${instruction ? 'Creator\'s direction: ' + clip(instruction, 1000) + '\n' : ''}Write the YouTube description, tags and a pinned comment.
description: the first two lines hook the reader and carry the main search phrase; then two to four short lines on what they will learn; then the one call to action with its link (use [LINK] when there is none); ${ch ? 'then the chapters exactly as given' : 'no chapters'}; then a short line about the channel. Plain text, no Markdown headings, no hashtag lists.
tags: 12 to 20 search phrases people type, most specific first.
pinned: a pinned comment that asks one easy question and repeats the call to action in one line.`, '{"description":"","tags":[],"pinned":""}');
    const desc = str(j.description, 5000); const tags = arr(j.tags, 25, 80).map((t) => String(t).replace(/^#/, ''));
    v = store.mutate((d) => { const x = gone(d.videos.find((y) => y.id === videoId)); pushVersion(x, 'description', 'Before AI description'); x.description = desc; x.tags = clone(tags); x.pinned = str(j.pinned, 800); if (ch) x.chapters = ch; x.updatedAt = now(); return x; });
    status('Saved the description, tags and pinned comment');
    return { video: v, by: ai.modelName(out.provider, out.model) };
  }
  if (task === 'shots') {
    if (!String(v.script || '').trim() && !String(v.outline || '').trim()) throw bad('The shot list is built from the script. Write the outline or script first.', 409, { label: 'Open the script', href: `#video/${videoId}/script` }, 'no_script');
    status(`Reading the ${v.script ? 'script' : 'outline'} and planning shots with ${model}`);
    const { j, out } = await ask(`${videoContext(v, db, { withOutline: !v.script })}\n${instruction ? 'Creator\'s direction: ' + clip(instruction, 1000) + '\n' : ''}Plan the filming for this video as a shot list, in script order. Cover every section.
Each shot has:
section: the script heading or beat it belongs to.
kind: one of "a-roll" (talking to camera), "b-roll" (cutaway footage), "screen" (screen recording), "graphic" (text, chart or overlay to make in the edit), "insert" (close up of hands, product or detail).
shot: what to film, specific enough to shoot without the script open: subject, framing (wide, medium, close), angle and any movement.
line: the script line or idea this shot covers, a few words.
props: what to have ready, or "".
Plan roughly one shot per 15 to 30 seconds of runtime, with B-roll, screen recordings or inserts for every claim, list or example. Put A-roll setups first in each section.`, '{"shots":[{"section":"","kind":"","shot":"","line":"","props":""}]}');
    const KINDS = ['a-roll', 'b-roll', 'screen', 'graphic', 'insert'];
    const fresh = (Array.isArray(j.shots) ? j.shots : []).map((s) => ({ id: uid('s_'), section: str(s.section, 120), kind: KINDS.includes(String(s.kind || '').toLowerCase()) ? String(s.kind).toLowerCase() : 'b-roll', shot: str(s.shot, 500), line: str(s.line, 200), props: str(s.props, 200), done: false })).filter((s) => s.shot).slice(0, 80);
    if (!fresh.length) throw bad('The AI sent no shots back. Press Try again.', 422);
    v = store.mutate((d) => { const x = gone(d.videos.find((y) => y.id === videoId)); x.shots = [...(x.shots || []).filter((s) => s.mine), ...clone(fresh)].slice(0, 120); x.updatedAt = now(); return x; });
    status(`Saved ${fresh.length} shots`);
    return { video: v, by: ai.modelName(out.provider, out.model) };
  }
  throw bad('Unknown video task.', 400);
}

// Draws a thumbnail from a concept. The image is saved in Cloud storage under media/.
async function drawThumb(job, { videoId, thumbId }) {
  const db = store.get(); const v = findVideo(videoId);
  const c = (v.thumbs || []).find((t) => t.id === thumbId);
  if (!c) throw bad('That thumbnail concept is gone. Write new concepts and try again.', 404);
  const th = (db.profile && db.profile.thumbnails) || {};
  const noText = db.settings.thumbText !== 'short';
  const prompt = [
    'A YouTube thumbnail, 16:9, photographic and high contrast, with one clear focal point that reads at phone size.',
    c.concept, c.focal && 'Focal point: ' + c.focal + '.', c.emotion && 'Emotion: ' + c.emotion + '.', c.composition && 'Composition: ' + c.composition + '.', c.colors && 'Colors: ' + c.colors + '.',
    th.style && 'Channel style: ' + th.style + '.',
    'Bright, well lit subject, simple uncluttered background, shallow depth of field, crisp detail.',
    noText ? 'No text, letters, numbers, captions, logos or watermarks anywhere in the image.' : 'No logos or watermarks.',
  ].filter(Boolean).join(' ');
  job.push({ type: 'status', text: 'Drawing the thumbnail. This takes 20 to 60 seconds' });
  const img = await ai.image(prompt, { signal: job.ctl.signal });
  const ext = /webp/.test(img.mime) ? 'webp' : /jpe?g/.test(img.mime) ? 'jpg' : 'png';
  const file = uid('img_') + '.' + ext;
  await store.putMedia(file, fromBase64(img.b64), img.mime || 'image/' + (ext === 'jpg' ? 'jpeg' : ext));
  let out;
  try { out = store.mutate((d) => { const x = gone(d.videos.find((y) => y.id === videoId)); const t = (x.thumbs || []).find((y) => y.id === thumbId); if (t) { t.images = [file, ...(t.images || (t.image ? [t.image] : []))].slice(0, 6); t.image = file; } x.updatedAt = now(); return x; }); }
  catch (e) { store.dropMedia([file]); throw e; }
  job.push({ type: 'status', text: 'Saved the thumbnail' });
  return { video: out, file, model: img.model };
}

export { run, drawThumb, chapters, wordCount, pushVersion, videoContext, FIELDS };

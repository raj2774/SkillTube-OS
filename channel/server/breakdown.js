// Breakdown: reads what is actually said in an outlier video, from its YouTube subtitles through Apify,
// and has the AI map the hook, the structure and what to borrow. Only the analysis is kept, never the transcript.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as ai from './ai.js';
import * as apify from './apify.js';
import * as P from './prompts.js';
import { now, bad, str, arr, clip, parseJSON, tidyDeep, clone } from './util.js';

const KEEP = 30;
const words = (s) => (String(s).match(/[\w'’]+/g) || []).length;

async function run(job, b) {
  const id = str(b.id, 20);
  if (!/^[\w-]{11}$/.test(id)) throw bad('That video has no YouTube id, so its subtitles cannot be read.', 400, null, 'bad_id');
  const d = store.get();
  const status = (text) => job.push({ type: 'status', text });
  const plan = ai.resolve({})[0];
  status('Reading the subtitles from YouTube');
  const t = await apify.transcript(id, { signal: job.ctl.signal, onStatus: status });
  const title = str(b.title, 200) || (t.video && t.video.title) || 'this video';
  const channel = str(b.channel, 120) || (t.video && t.video.channel) || '';
  const outlier = Number(b.outlier) || null;
  const n = words(t.text);
  status(`Studying ${n.toLocaleString('en-US')} spoken words with ${ai.modelName(plan.p, plan.model)}`);

  const shape = '{"summary":"","hook":{"quote":"","why":""},"structure":[{"at":"0:00","beat":"","what":""}],"retention":[""],"cta":{"at":"","what":""},"borrow":[""],"avoid":[""]}';
  const prompt = `Break down this YouTube video from its transcript, so the creator can learn from how it is built.

Title: "${title}"
Channel: ${channel || 'unknown'}${outlier ? `\nIt pulled ${outlier}x its channel's typical views.` : ''}

# Transcript${t.auto ? ' (auto-generated subtitles, so expect small errors)' : ''}
Time marks in [m:ss] appear about every 30 seconds.
${clip(t.text, 60000)}

summary: two sentences on what the video delivers and why viewers stayed.
hook: quote is the opening line or two, word for word, 40 words at most. why says what it does in the first 10 seconds.
structure: the video in five to eight beats, in order. at is the time mark where the beat starts. beat is a short name. what is one sentence on what happens and why it is placed there.
retention: up to five specific devices used to hold attention, each with the time mark where it appears.
cta: where the call to action lands and what it asks for. Leave both empty when there is none.
borrow: up to five things this creator can adapt for their own channel, each tied to their Channel DNA. Adapt the structure and the devices. Never copy the wording, the title or the story.
avoid: up to three things in this video that would not fit this creator.

Work only from the transcript. You cannot see the video, so say nothing about visuals, editing or the thumbnail.
Return only JSON in this shape: ${shape}`;
  const base = { system: P.system(d), signal: job.ctl.signal, task: 'breakdown', max: 2600, onStatus: status };
  let out = await ai.run({ ...base, prompt });
  let j = parseJSON(out.text);
  if (!j || !Array.isArray(j.structure)) { status('Tidying the answer'); out = await ai.run({ ...base, prompt: 'Return this as valid JSON only, in this shape: ' + shape + '\n\n' + out.text.slice(0, 9000) }); j = parseJSON(out.text); }
  if (!j || !Array.isArray(j.structure)) throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again.`, 422, { label: 'Try again', href: null }, 'parse');
  j = tidyDeep(j, d.settings.rules);
  const hook = j.hook && typeof j.hook === 'object' ? j.hook : {}; const cta = j.cta && typeof j.cta === 'object' ? j.cta : {};
  const rec = {
    id, title, channel, outlier, views: Number(b.views) || (t.video && t.video.views) || 0, kind: str(b.kind, 20) || 'library',
    thumb: /^(https:\/\/|media\/)/.test(String(b.thumb || '')) ? str(b.thumb, 400) : (t.video && t.video.thumb) || '', url: 'https://www.youtube.com/watch?v=' + id,
    words: n, language: t.language, auto: !!t.auto,
    summary: str(j.summary, 700), hook: { quote: str(hook.quote, 320), why: str(hook.why, 400) },
    structure: j.structure.map((s) => ({ at: str(s && s.at, 10), beat: str(s && s.beat, 80), what: str(s && s.what, 400) })).filter((s) => s.beat).slice(0, 8),
    retention: arr(j.retention, 5, 320), cta: { at: str(cta.at, 10), what: str(cta.what, 320) }, borrow: arr(j.borrow, 5, 360), avoid: arr(j.avoid, 3, 320),
    at: now(), by: ai.modelName(out.provider, out.model),
  };
  store.mutate((doc) => { doc.breakdowns = [clone(rec), ...(Array.isArray(doc.breakdowns) ? doc.breakdowns : []).filter((x) => x.id !== id)].slice(0, KEEP); });
  status('Saved the breakdown');
  return { breakdown: id };
}

function remove(id) {
  store.mutate((d) => { d.breakdowns = (d.breakdowns || []).filter((x) => x.id !== id); });
  return { breakdowns: store.get().breakdowns };
}

export { run, remove };

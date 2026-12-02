// The performance loop: live YouTube numbers for published videos, and an AI read of what worked that
// every later idea, title and script sees (prompts.js adds it next to the Channel DNA).
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as yt from './youtube.js';
import * as channels from './channels.js';
import * as ai from './ai.js';
import * as P from './prompts.js';
import { now, bad, str, arr, clip, parseJSON, tidyDeep, median, clone } from './util.js';

const BOARD = { label: 'Open published videos', href: '#videos/list?stage=published' };
const linked = (d) => d.videos.filter((v) => v.stage === 'published' && yt.videoId(v.publishedUrl));

// The channel's typical views: from the connected channel when there is one, otherwise from the board.
function baseline(d) {
  if (d.channel && d.channel.median) return { long: d.channel.median, short: d.channel.medianShort || 0 };
  const s = linked(d).map((v) => v.stats).filter((x) => x && x.views);
  return { long: median(s.filter((x) => !x.short).map((x) => x.views)) || 0, short: median(s.filter((x) => x.short).map((x) => x.views)) || 0 };
}

// Pulls fresh numbers for every linked published video, or only the ids given.
async function refresh(ids = null) {
  const d = store.get();
  const list = linked(d).filter((v) => !ids || ids.includes(v.id));
  const missing = d.videos.filter((v) => v.stage === 'published' && !yt.videoId(v.publishedUrl)).length;
  if (!list.length) {
    if (ids) throw bad('This video has no YouTube link yet. Paste it on the Publish tab, then try again.', 409, { label: 'Open Publish', href: `#video/${ids[0]}/publish` }, 'no_link');
    throw bad('No published video has a YouTube link yet. Paste the link on a video\'s Publish tab, then refresh.', 409, BOARD, 'no_links');
  }
  const ytIds = [...new Set(list.map((v) => yt.videoId(v.publishedUrl)))];
  const found = await channels.stats(ytIds);
  const at = now(); const day = at.slice(0, 10);
  store.mutate((doc) => {
    const base = baseline(doc);
    for (const v of doc.videos) {
      if (v.stage !== 'published' || (ids && !ids.includes(v.id))) continue;
      const yid = yt.videoId(v.publishedUrl); const s = yid && found[yid];
      if (!s) continue;
      const short = s.duration > 0 && s.duration <= 180;
      const b = short ? base.short : base.long;
      const prev = v.stats && v.stats.ytId === yid && Array.isArray(v.stats.history) ? v.stats.history : [];
      const history = [...prev.filter((h) => String(h.at).slice(0, 10) !== day), { at, views: s.views }].slice(-30);
      v.stats = { ytId: yid, ...s, short, vsMedian: b ? Math.round((s.views / b) * 10) / 10 : null, checkedAt: at, history };
    }
  });
  return { updated: list.filter((v) => found[yt.videoId(v.publishedUrl)]).length, notFound: list.filter((v) => !found[yt.videoId(v.publishedUrl)]).map((v) => v.title || 'Untitled video'), missing };
}

const pickedTitle = (v) => ((v.titles || []).find((t) => t.picked) || {}).text || v.title || 'Untitled video';

async function learn(job) {
  const d = store.get();
  const rows = d.videos.filter((v) => v.stats && v.stats.views != null).sort((a, b) => (b.stats.vsMedian || 0) - (a.stats.vsMedian || 0) || b.stats.views - a.stats.views);
  if (rows.length < 2) throw bad('Learning needs numbers for at least two published videos. Add their YouTube links, then press Refresh numbers on Today.', 409, BOARD, 'too_few');
  const status = (text) => job.push({ type: 'status', text });
  const plan = ai.resolve({})[0];
  status(`Reading ${rows.length} published videos with ${ai.modelName(plan.p, plan.model)}`);
  const table = rows.slice(0, 40).map((v) => {
    const s = v.stats; const age = Math.max(1, Math.round((Date.now() - Date.parse(s.published || v.publishedAt || now())) / 86400000));
    return `- "${clip(pickedTitle(v), 120)}" | ${s.views} views in ${age} days | ${s.vsMedian ? s.vsMedian + 'x channel median' : 'no median'} | ${s.likes} likes, ${s.comments} comments | ${s.short ? 'Short' : Math.round((s.duration || 0) / 60) + ' min'}${v.pillar ? ' | pillar: ' + v.pillar : ''}${v.format ? ' | format: ' + v.format : ''}${v.hook ? ' | hook: ' + clip(v.hook, 160) : ''}`;
  }).join('\n');
  const shape = '{"summary":"","working":[""],"not_working":[""],"try_next":[""]}';
  const base = { system: P.system(d), signal: job.ctl.signal, task: 'learn', max: 2000, onStatus: status };
  let out = await ai.run({ ...base, prompt: `These are this channel's published videos with their real YouTube numbers, best first against the channel's typical views.\n${table}\n\nWork out what the winners share and what the weak ones share: topic, promise, title style, format, length, hook. Compare videos against each other, not against other channels. Be specific and name the videos you base each point on. Say plainly when there is too little data to be sure.\nsummary: two or three sentences.\nworking: up to five patterns to repeat.\nnot_working: up to five patterns to drop.\ntry_next: up to five concrete next video angles or tests.\nReturn only JSON in this shape: ${shape}` });
  let j = parseJSON(out.text);
  if (!j) { status('Tidying the answer'); out = await ai.run({ ...base, prompt: 'Return this as valid JSON only, in this shape: ' + shape + '\n\n' + out.text.slice(0, 8000) }); j = parseJSON(out.text); }
  if (!j) throw bad(`The AI answered in a shape ${APP_NAME} could not read. Press Try again.`, 422, { label: 'Try again', href: null }, 'parse');
  j = tidyDeep(j, d.settings.rules);
  const learnings = { summary: str(j.summary, 800), working: arr(j.working, 5, 300), notWorking: arr(j.not_working, 5, 300), tryNext: arr(j.try_next, 5, 300), basis: rows.length, at: now(), by: ai.modelName(out.provider, out.model) };
  store.mutate((doc) => { doc.learnings = clone(learnings); });
  status('Saved what worked');
  return { learnings };
}

export { refresh, learn };

// Live research: search YouTube for a topic through Apify, then score every result against its own
// channel's typical views. The baseline comes from the YouTube Data API when a key is connected (a few
// quota units per channel) and from a second Apify run when it is not.
import * as store from './store.js';
import * as apify from './apify.js';
import * as yt from './youtube.js';
import { bad, uid, now, str, num, median, clone } from './util.js';

const KEEP = 12;        // searches kept
const RESULTS = 60;     // results kept per search
const BASELINE = 14;    // channels scored per search
const KINDS = ['long', 'shorts', 'all'];
const DAYS = [0, 7, 30, 365];

const round1 = (n) => Math.round(n * 10) / 10;
const chKey = (v) => (v.channelUrl || v.channel || '').toLowerCase().replace(/\/+$/, '');

// Baselines from the YouTube Data API: median views of each channel's recent long and short uploads.
async function baselineYT(channels, job) {
  const out = new Map();
  for (const [i, c] of channels.entries()) {
    if (job.ctl.signal.aborted) throw bad('Stopped.', 499, null, 'stopped');
    job.push({ type: 'status', text: `Reading ${c.name || 'channel'} (${i + 1} of ${channels.length})` });
    try { const r = await yt.channelReport(c.url, 30); out.set(c.key, { median: r.median, medianShort: r.medianShort, subs: r.subs, id: r.channelId, thumb: r.thumb, title: r.title }); }
    catch (e) { if (['quota', 'auth', 'disabled', 'forbidden'].includes(e.code)) break; }
  }
  return out;
}
// Baselines from Apify: one run reads the newest long uploads of every channel.
async function baselineApify(channels, job) {
  job.push({ type: 'status', text: `Reading recent uploads on ${channels.length} channels` });
  const vids = await apify.channelVideos(channels.map((c) => c.url), 15, { signal: job.ctl.signal, onStatus: (t) => job.push({ type: 'status', text: t }) });
  const by = new Map();
  for (const v of vids) { const k = chKey(v); if (!by.has(k)) by.set(k, []); by.get(k).push(v); }
  const out = new Map();
  const settled = (v) => !v.published || Date.now() - Date.parse(v.published) > 3 * 86400000;
  for (const c of channels) {
    const list = by.get(c.key) || [];
    const long = list.filter((v) => !v.short);
    const med = median(long.filter(settled).map((v) => v.views)) || median(long.map((v) => v.views));
    if (med) out.set(c.key, { median: Math.round(med), medianShort: 0, subs: (list.find((v) => v.subs != null) || {}).subs ?? null });
  }
  return out;
}

async function search(job, b) {
  const q = str(b.q, 120);
  if (q.length < 2) throw bad('Type a topic, niche or channel name to search for.', 400);
  const kind = KINDS.includes(b.kind) ? b.kind : 'long';
  const days = DAYS.includes(Number(b.days)) ? Number(b.days) : 0;
  const max = num(b.max, 10, 60, 40);
  const onStatus = (t) => job.push({ type: 'status', text: t });
  job.push({ type: 'status', text: `Searching YouTube for "${q}"` });
  let found = await apify.search({ q, kind, max, days }, { signal: job.ctl.signal, onStatus });
  if (days) { const cut = Date.now() - days * 86400000; found = found.filter((v) => !v.published || Date.parse(v.published) >= cut); }
  if (!found.length) throw bad('YouTube returned nothing for that search. Try a broader topic or a longer time range.', 404, null, 'empty');

  // The channels with the most views in the results get a real baseline; the rest fall back to views per subscriber.
  const chans = new Map();
  for (const v of found) { const k = chKey(v); if (!k || !v.channelUrl) continue; const c = chans.get(k) || { key: k, url: v.channelUrl, name: v.channel, top: 0, n: 0 }; c.top = Math.max(c.top, v.views); c.n++; chans.set(k, c); }
  const pick = [...chans.values()].sort((a, c) => c.top - a.top).slice(0, BASELINE);
  let base = new Map(); let source = 'none';
  if (pick.length) {
    try {
      if (store.getSecrets().youtube && store.getSecrets().youtube.key) { base = await baselineYT(pick, job); source = 'youtube'; }
      if (!base.size) { base = await baselineApify(pick, job); source = 'apify'; }
    } catch (e) { if (e.code === 'stopped') throw e; /* results still show, scored by views per subscriber */ }
  }
  if (!base.size) source = 'none';

  const results = found.map((v) => {
    const bl = base.get(chKey(v));
    const med = bl ? (v.short ? bl.medianShort || 0 : bl.median) : 0;
    const subs = v.subs != null ? v.subs : bl ? bl.subs : null;
    return { ...v, subs, channelId: v.channelId || (bl && bl.id) || '', median: med || 0, outlier: med ? round1(v.views / med) : null, perSub: subs ? round1(v.views / subs) : null };
  }).sort((a, c) => (c.outlier ?? -1) - (a.outlier ?? -1) || (c.perSub ?? 0) - (a.perSub ?? 0) || c.views - a.views).slice(0, RESULTS);

  const channels = [...chans.values()].map((c) => {
    const bl = base.get(c.key) || {}; const mine = results.filter((v) => chKey(v) === c.key);
    return { name: c.name, url: c.url, id: bl.id || (mine[0] && mine[0].channelId) || '', thumb: bl.thumb || '', subs: bl.subs ?? (mine[0] ? mine[0].subs : null), median: bl.median || 0, hits: c.n, best: Math.max(0, ...mine.map((v) => v.outlier || 0)) || null, topViews: c.top };
  }).sort((a, c) => (c.best || 0) - (a.best || 0) || c.topViews - a.topViews).slice(0, 30);

  const rec = { id: uid('rs_'), q, kind, days, at: now(), source, pinned: false, results, channels };
  store.mutate((d) => {
    d.research = d.research || { searches: [] };
    const same = (s) => s.q.toLowerCase() === q.toLowerCase() && s.kind === kind && s.days === days;
    const old = d.research.searches.find(same);
    const next = { ...clone(rec), pinned: !!(old && old.pinned) };
    const rest = d.research.searches.filter((s) => !same(s));
    const pinned = rest.filter((s) => s.pinned); const loose = rest.filter((s) => !s.pinned);
    d.research.searches = [next, ...pinned, ...loose].slice(0, Math.max(KEEP, pinned.length + 1));
  });
  return { search: rec.id, count: results.length, source };
}

function pin(id, on) {
  return store.mutate((d) => { const s = ((d.research || {}).searches || []).find((x) => x.id === id); if (!s) throw bad('That search is gone. Run it again.', 404); s.pinned = !!on; return s; });
}
function remove(id) { store.mutate((d) => { if (d.research) d.research.searches = d.research.searches.filter((x) => x.id !== id); }); return { deleted: id }; }

export { search, pin, remove };

// Apify with the creator's own token: runs the YouTube Scraper actor for live search, channel reads,
// video numbers and transcripts. Input and output fields follow the actor's published schema (build 0.0.340).
// Search through Apify uses no YouTube Data API quota. Runs are started, then polled, so a slow run never
// holds one request open past what Workers allow.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import { bad, clip, sleep } from './util.js';
import { env } from './env.js';
import * as allowance from './allowance.js';

const base = () => (env('YTOS_APIFY_BASE') || 'https://api.apify.com/v2').replace(/\/$/, '');
const ACTOR = 'streamers~youtube-scraper';
const KEYS_URL = 'https://console.apify.com/settings/integrations';
const BILLING_URL = 'https://console.apify.com/billing';
const CONN = { label: 'Open Connections', href: '#connections/apify' };

const token = () => { const s = store.getSecrets().apify; return s && s.key; };
const connected = () => !!token();
// True when the token in use is the owner's shared one, which has a free allowance per person.
const shared = () => !!(store.getSecrets().apify || {}).starter;

async function call(method, path, body, k, signal) {
  k = k || token();
  if (!k) throw bad('Connect Apify in Connections to search YouTube live. The free plan covers about 1,250 videos a month.', 409, CONN, 'no_apify');
  let r;
  try {
    r = await fetch(base() + path, { method, headers: { Authorization: 'Bearer ' + k, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: signal || AbortSignal.timeout(75000) });
  } catch (e) {
    if (signal && signal.aborted) throw bad('Stopped.', 499, null, 'stopped');
    throw bad('Could not reach Apify. Try again in a minute.', 502, { label: 'Try again', href: null }, 'network');
  }
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const e = (j && j.error) || {}; const type = String(e.type || '');
    if (r.status === 401) throw bad('Apify rejected the token. Copy it again from Apify, under Settings, then API & Integrations, and paste it in Connections.', 400, { label: 'Open Apify tokens', href: KEYS_URL, then: CONN }, 'auth');
    if (r.status === 402 || /limit|credit|payment|billing/i.test(type)) throw bad('This Apify account has used its credit for the month. Add credit or wait for the monthly reset, then try again.', 402, { label: 'Open Apify billing', href: BILLING_URL }, 'quota');
    if (r.status === 429) throw bad('Apify is busy with too many requests. Wait a minute, then try again.', 429, { label: 'Try again', href: null }, 'rate');
    throw bad('Apify said: ' + clip(String(e.message || 'HTTP ' + r.status), 200) + '. Try again in a minute.', 400, { label: 'Try again', href: null }, 'other');
  }
  return j;
}

async function test(k) { const j = await call('GET', '/users/me', null, k); const u = (j && j.data) || {}; return { username: u.username || '', plan: (u.plan && (u.plan.id || u.plan.description)) || '' }; }

// Starts the actor and waits for it. onStatus gets one short line per poll. Gives up after about four minutes.
async function run(input, { signal, onStatus } = {}) {
  const lent = shared();
  if (lent) allowance.checkVideos();
  try { return await runOnce(input, { signal, onStatus, lent }); }
  catch (e) { if (lent && ['auth', 'billing', 'quota'].includes(e.code)) throw allowance.off('reading YouTube'); throw e; }
}
async function runOnce(input, { signal, onStatus, lent } = {}) {
  const started = await call('POST', `/acts/${ACTOR}/runs?waitForFinish=20`, input, null, signal);
  let run = started.data || {};
  const t0 = Date.now();
  while (['READY', 'RUNNING', 'TIMING-OUT', 'ABORTING'].includes(run.status)) {
    if (signal && signal.aborted) { call('POST', `/actor-runs/${run.id}/abort`).catch(() => {}); throw bad('Stopped.', 499, null, 'stopped'); }
    if (Date.now() - t0 > 240000) { call('POST', `/actor-runs/${run.id}/abort`).catch(() => {}); throw bad('Apify took more than four minutes and was stopped. Try a narrower search.', 504, { label: 'Try again', href: null }, 'timeout'); }
    if (onStatus && run.statusMessage) onStatus(clip(String(run.statusMessage), 120));
    await sleep(env('YTOS_APIFY_BASE') ? 50 : 1500);
    run = ((await call('GET', `/actor-runs/${run.id}?waitForFinish=20`, null, null, signal)) || {}).data || {};
  }
  if (run.status !== 'SUCCEEDED') throw bad('The Apify run did not finish (' + (run.status || 'no status') + '). Try again in a minute.', 502, { label: 'Try again', href: null }, 'run_failed');
  const items = await call('GET', `/datasets/${run.defaultDatasetId}/items?clean=1&format=json&limit=1000`, null, null, signal);
  const list = Array.isArray(items) ? items : [];
  if (lent) await allowance.addVideos(list.length).catch((e) => console.error('[starter] could not save the count:', e.message));
  return list;
}

/* ---------- reading the actor's items ---------- */
const UNIT = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2629800, year: 31557600 };
// Dates arrive as ISO text, as a plain date, or as "10 months ago".
function when(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  const t = Date.parse(s);
  if (!Number.isNaN(t)) return new Date(t).toISOString();
  const m = s.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s+ago/i);
  if (m) return new Date(Date.now() - Number(m[1]) * UNIT[m[2].toLowerCase()] * 1000).toISOString();
  return '';
}
// Durations arrive as "00:03:17", "3:17" or a number of seconds.
function seconds(v) {
  if (typeof v === 'number') return Math.round(v);
  const p = String(v || '').split(':').map(Number);
  if (!p.length || p.some(Number.isNaN)) return 0;
  return p.reduce((a, n) => a * 60 + n, 0);
}
const count = (v) => {
  if (typeof v === 'number') return v;
  const m = String(v || '').replace(/,/g, '').match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return 0;
  return Math.round(Number(m[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[(m[2] || '').toUpperCase()] || 1));
};
const idOf = (it) => { const m = String(it.url || '').match(/(?:[?&]v=|youtu\.be\/|\/shorts\/)([\w-]{11})/); return String(it.id || (m && m[1]) || '').slice(0, 20); };

function video(it) {
  const id = idOf(it);
  if (!id || !it.title || it.error) return null;
  const dur = seconds(it.duration);
  const short = /\/shorts\//.test(String(it.url || '')) || String(it.type || '').toLowerCase() === 'shorts' || (dur > 0 && dur <= 62);
  return {
    id, title: clip(String(it.title), 200), url: short ? 'https://www.youtube.com/shorts/' + id : 'https://www.youtube.com/watch?v=' + id,
    thumb: String(it.thumbnailUrl || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`).slice(0, 400), views: count(it.viewCount), likes: count(it.likes), comments: count(it.commentsCount),
    published: when(it.date), duration: dur, short,
    channel: clip(String(it.channelName || ''), 120), channelUrl: String(it.channelUrl || it.inputChannelUrl || '').replace(/^http:/, 'https:').slice(0, 300), channelId: String(it.channelId || '').slice(0, 40), subs: it.numberOfSubscribers == null ? null : count(it.numberOfSubscribers),
  };
}
const videos = (items) => { const seen = new Set(); const out = []; for (const it of items) { const v = video(it); if (v && !seen.has(v.id)) { seen.add(v.id); out.push(v); } } return out; };

// Live YouTube search. kind: 'long', 'shorts' or 'all'. days: 0 for any time, or 7, 30, 365.
async function search({ q, kind = 'long', max = 40, days = 0 }, opts) {
  const dateFilter = { 7: 'week', 30: 'month', 365: 'year' }[days];
  const input = { searchQueries: [q], maxResults: kind === 'shorts' ? 0 : max, maxResultsShorts: kind === 'long' ? 0 : max, maxResultStreams: 0, ...(dateFilter ? { dateFilter } : {}) };
  return videos(await run(input, opts));
}

// Recent uploads for a list of channel links, in one run: the baseline for outlier scores.
async function channelVideos(urls, per = 20, opts) {
  if (!urls.length) return [];
  const input = { startUrls: urls.map((u) => ({ url: u.replace(/\/+$/, '') + '/videos' })), maxResults: per, maxResultsShorts: 0, maxResultStreams: 0, sortVideosBy: 'NEWEST' };
  return videos(await run(input, opts));
}

/* ---------- channels, single videos and transcripts ---------- */
const median = (xs) => { const a = xs.filter((x) => Number.isFinite(x)).sort((p, q) => p - q); if (!a.length) return 0; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
// A channel link the scraper accepts, from a link, an @handle or a channel id. '' when it is none of those.
function channelUrl(input) {
  const s = String(input || '').trim(); let m;
  if ((m = s.match(/youtube\.com\/channel\/(UC[\w-]{22})/i)) || (m = s.match(/^(UC[\w-]{22})$/))) return 'https://www.youtube.com/channel/' + m[1];
  if ((m = s.match(/youtube\.com\/(@[\w.\-%]+)/i)) || (m = s.match(/^(@[\w.\-]+)$/))) return 'https://www.youtube.com/' + m[1];
  if ((m = s.match(/youtube\.com\/(c|user)\/([\w.\-%]+)/i))) return `https://www.youtube.com/${m[1]}/${m[2]}`;
  if (/^[\w.\-]{3,30}$/.test(s)) return 'https://www.youtube.com/@' + s;
  return '';
}

// The same report youtube.js builds, read through the scraper: recent uploads scored against the channel's median.
async function channelReport(input, max = 50, opts) {
  const url = channelUrl(input);
  if (!url) throw bad(`Paste the channel's link or @handle. Without a YouTube key, ${APP_NAME} cannot look a channel up from a video link or a name.`, 400, null, 'not_found');
  const items = await run({ startUrls: [{ url }], maxResults: max, maxResultsShorts: Math.round(max / 4), maxResultStreams: 0, sortVideosBy: 'NEWEST' }, opts);
  const vids = videos(items);
  if (!vids.length) throw bad('Could not find that channel, or it has no public videos. Open the channel on YouTube and paste the link from the address bar.', 404, null, 'not_found');
  const meta = items.find((it) => it && it.channelName) || {};
  const link = String(meta.channelUrl || '').replace(/^http:/, 'https:');
  const handle = (url.match(/youtube\.com\/(@[^/?#]+)/) || link.match(/youtube\.com\/(@[^/?#]+)/) || [])[1] || '';
  const id = (link.match(/\/channel\/(UC[\w-]{22})/) || url.match(/\/channel\/(UC[\w-]{22})/) || [])[1] || String(meta.channelId || '').slice(0, 40) || decodeURIComponent(handle).toLowerCase() || url;
  const settled = (v) => !v.published || Date.now() - Date.parse(v.published) > 3 * 86400000;
  const long = vids.filter((v) => !v.short);
  const med = median(long.filter(settled).map((v) => v.views)) || median(long.map((v) => v.views));
  const medShort = median(vids.filter((v) => v.short && settled(v)).map((v) => v.views));
  const out = vids.map((v) => { const b = v.short ? medShort : med; return { id: v.id, title: v.title, published: v.published, duration: v.duration, short: v.short, views: v.views, likes: v.likes || null, comments: v.comments || null, thumb: v.thumb, outlier: b ? Math.round((v.views / b) * 10) / 10 : 0 }; })
    .sort((a, b) => Date.parse(b.published || 0) - Date.parse(a.published || 0));
  return {
    channelId: id, url, title: clip(String(meta.channelName || handle || 'Channel'), 120), handle: decodeURIComponent(handle), thumb: String(meta.channelAvatarUrl || '').slice(0, 400), description: clip(String(meta.channelDescription || ''), 600),
    subs: meta.numberOfSubscribers == null ? null : count(meta.numberOfSubscribers), totalViews: count(meta.channelTotalViews), videoCount: count(meta.channelTotalVideos) || out.length,
    median: Math.round(med || 0), medianShort: Math.round(medShort || 0), videos: out, refreshedAt: new Date().toISOString(), via: 'apify',
  };
}

// Current numbers for a list of video ids, in one run. Videos the scraper cannot open are left out.
async function videoStats(ids, opts) {
  if (!ids.length) return {};
  const items = await run({ startUrls: ids.map((id) => ({ url: 'https://www.youtube.com/watch?v=' + id })), maxResults: ids.length, maxResultsShorts: 0, maxResultStreams: 0 }, opts);
  const out = {};
  for (const v of videos(items)) out[v.id] = { views: v.views, likes: v.likes, comments: v.comments, published: v.published, duration: v.duration, thumb: v.thumb, ytTitle: v.title };
  return out;
}

// Subtitle cues as plain text, with a time mark roughly every 30 seconds so the AI can say where things happen.
function srtText(srt) {
  const out = []; let last = -30;
  for (const block of String(srt || '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').filter((l) => l.trim());
    const ti = lines.findIndex((l) => /-->/.test(l));
    const m = ti >= 0 && lines[ti].match(/(\d+):(\d+):(\d+)/);
    const text = (ti >= 0 ? lines.slice(ti + 1) : lines.filter((l) => !/^\d+$/.test(l.trim()))).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (m) { const t = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]); if (t - last >= 30) { out.push(`\n[${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}]`); last = t; } }
    if (out[out.length - 1] !== text) out.push(text);
  }
  return out.join(' ').replace(/ ?\n/g, '\n').trim();
}
// The words spoken in one video, from the subtitles YouTube already has. No speech-to-text is run.
async function transcript(id, opts) {
  const items = await run({ startUrls: [{ url: 'https://www.youtube.com/watch?v=' + id }], maxResults: 1, maxResultsShorts: 0, maxResultStreams: 0, transcriptionAndSubtitle: 'ALWAYS_SUBTITLES', subtitlesLanguage: 'any', subtitlesFormat: 'srt' }, opts);
  const it = items.find((x) => x && Array.isArray(x.subtitles) && x.subtitles.length) || null;
  const sub = it && (it.subtitles.find((x) => /^en/i.test(String(x.language || ''))) || it.subtitles[0]);
  const raw = sub && (sub.srt || sub.plaintext || sub.vtt || sub.text || '');
  const text = srtText(raw);
  if (text.length < 200) throw bad('YouTube has no subtitles for this video, so there are no words to read. Try another video.', 404, null, 'no_subtitles');
  return { text, language: String(sub.language || '').slice(0, 12), auto: /auto/i.test(String(sub.type || '')), video: video(it) };
}

export { test, search, channelVideos, channelReport, channelUrl, videoStats, transcript, srtText, connected, KEYS_URL, BILLING_URL, when, seconds, count };

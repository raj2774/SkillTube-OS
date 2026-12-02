// YouTube Data API v3 with the creator's own key: channel lookup, recent uploads and outlier math.
// Outlier multiple = a video's views divided by the median views of the channel's recent long videos.
import * as store from './store.js';
import { bad, median, now, clip } from './util.js';
import { env } from './env.js';

const ytBase = () => (env('YTOS_YT_BASE') || 'https://www.googleapis.com/youtube/v3').replace(/\/$/, '');
const KEYS_URL = 'https://console.cloud.google.com/apis/credentials';
const ENABLE_URL = 'https://console.cloud.google.com/apis/library/youtube.googleapis.com';
const CONN = { label: 'Open Connections', href: '#connections/youtube' };

const key = () => { const s = store.getSecrets().youtube; return s && s.key; };

async function call(path, params, k) {
  k = k || key();
  if (!k) throw bad('Add a YouTube Data API key in Connections to read channels. It is free and takes about two minutes.', 409, CONN, 'no_youtube');
  const qs = new URLSearchParams({ ...params, key: k });
  let r;
  try { r = await fetch(`${ytBase()}/${path}?${qs}`, { signal: AbortSignal.timeout(20000) }); }
  catch { throw bad('Could not reach YouTube. Try again in a minute.', 502, { label: 'Try again', href: null }, 'network'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = j.error || {}; const reason = ((e.errors || [])[0] || {}).reason || (e.details || []).map((d) => d.reason).find(Boolean) || '';
    const msg = String(e.message || '');
    if (/keyInvalid|API_KEY_INVALID/.test(reason) || /API key not valid/i.test(msg)) throw bad('YouTube rejected the API key. Copy the key again from Google Cloud and paste it in Connections.', 400, { label: 'Open Google Cloud credentials', href: KEYS_URL, then: CONN }, 'auth');
    if (/accessNotConfigured|SERVICE_DISABLED/.test(reason) || /has not been used|is disabled/i.test(msg)) throw bad('The YouTube Data API is not turned on for this key\'s Google Cloud project. Turn it on, wait a minute, then try again.', 400, { label: 'Turn on YouTube Data API v3', href: ENABLE_URL }, 'disabled');
    if (/quotaExceeded|dailyLimitExceeded|rateLimitExceeded/.test(reason)) throw bad('This key has used its YouTube quota for today. It resets at midnight Pacific time, so try again then.', 429, { label: 'See quota in Google Cloud', href: 'https://console.cloud.google.com/apis/api/youtube.googleapis.com/quotas' }, 'quota');
    if (/keyExpired|API_KEY_.*(BLOCKED|RESTRICT)|forbidden/i.test(reason) || r.status === 403) throw bad('Google blocked this request for the key. Check the key\'s restrictions in Google Cloud (it must allow the YouTube Data API v3), then try again.', 400, { label: 'Open Google Cloud credentials', href: KEYS_URL }, 'forbidden');
    throw bad('YouTube said: ' + clip(msg || 'HTTP ' + r.status, 200) + '. Try again in a minute.', 400, { label: 'Try again', href: null }, 'other');
  }
  return j;
}

async function test(k) { await call('videos', { part: 'id', id: 'dQw4w9WgXcQ' }, k); return true; }

// Accepts a channel link, @handle, channel id, or a video link.
function parseChannel(input) {
  const s = String(input || '').trim();
  if (!s) return null;
  let m;
  if ((m = s.match(/youtube\.com\/channel\/([\w-]{10,40})/i)) || (m = s.match(/\b(UC[\w-]{22})\b/))) return { id: m[1] };
  if ((m = s.match(/youtube\.com\/@([\w.\-%]+)/i)) || (m = s.match(/^@([\w.\-]+)$/))) return { handle: '@' + decodeURIComponent(m[1]) };
  if ((m = s.match(/youtube\.com\/user\/([\w.\-]+)/i))) return { username: m[1] };
  if ((m = s.match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/))) return { video: m[1] };
  if ((m = s.match(/youtube\.com\/c\/([\w.\-%]+)/i))) return { query: decodeURIComponent(m[1]) };
  if (/^[\w.\-]{3,30}$/.test(s)) return { handle: '@' + s };
  return { query: s };
}

async function findChannel(input) {
  const p = parseChannel(input);
  if (!p) throw bad('Paste a channel link or @handle first.', 400);
  const part = 'snippet,statistics,contentDetails';
  let j;
  if (p.id) j = await call('channels', { part, id: p.id });
  else if (p.handle) j = await call('channels', { part, forHandle: p.handle });
  else if (p.username) j = await call('channels', { part, forUsername: p.username });
  else if (p.video) { const v = await call('videos', { part: 'snippet', id: p.video }); const cid = v.items && v.items[0] && v.items[0].snippet.channelId; if (cid) j = await call('channels', { part, id: cid }); }
  if ((!j || !j.items || !j.items.length) && (p.query || p.handle)) {
    const s = await call('search', { part: 'snippet', type: 'channel', maxResults: 1, q: p.query || p.handle.slice(1) });
    const cid = s.items && s.items[0] && s.items[0].snippet.channelId;
    if (cid) j = await call('channels', { part, id: cid });
  }
  const c = j && j.items && j.items[0];
  if (!c) throw bad('Could not find that channel. Open the channel on YouTube and paste the link from the address bar.', 404, null, 'not_found');
  return c;
}

const secs = (iso) => { const m = String(iso || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); if (!m) return 0; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
const bestThumb = (t = {}) => (t.maxres || t.standard || t.high || t.medium || t.default || {}).url || '';

// Reads up to `max` recent uploads and scores them against the channel's own median.
async function channelReport(input, max = 100) {
  const c = await findChannel(input);
  const uploads = c.contentDetails && c.contentDetails.relatedPlaylists && c.contentDetails.relatedPlaylists.uploads;
  const ids = [];
  let pageToken;
  while (uploads && ids.length < max) {
    const pl = await call('playlistItems', { part: 'contentDetails', playlistId: uploads, maxResults: 50, ...(pageToken ? { pageToken } : {}) });
    for (const it of pl.items || []) ids.push(it.contentDetails.videoId);
    pageToken = pl.nextPageToken; if (!pageToken) break;
  }
  const vids = [];
  for (let i = 0; i < ids.length; i += 50) {
    const vj = await call('videos', { part: 'snippet,statistics,contentDetails', id: ids.slice(i, i + 50).join(',') });
    for (const v of vj.items || []) {
      const dur = secs(v.contentDetails && v.contentDetails.duration);
      vids.push({ id: v.id, title: v.snippet.title, published: v.snippet.publishedAt, duration: dur, short: dur > 0 && dur <= 180, views: Number((v.statistics || {}).viewCount || 0), likes: Number((v.statistics || {}).likeCount || 0), comments: Number((v.statistics || {}).commentCount || 0), thumb: bestThumb(v.snippet.thumbnails) });
    }
  }
  const settled = (v) => Date.now() - Date.parse(v.published) > 3 * 86400000;
  const long = vids.filter((v) => !v.short);
  const med = median(long.filter(settled).map((v) => v.views)) || median(long.map((v) => v.views));
  const medShort = median(vids.filter((v) => v.short && settled(v)).map((v) => v.views));
  for (const v of vids) { const base = v.short ? medShort : med; v.outlier = base ? Math.round((v.views / base) * 10) / 10 : 0; }
  vids.sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
  const st = c.statistics || {};
  return {
    channelId: c.id, title: c.snippet.title, handle: c.snippet.customUrl || '', thumb: bestThumb(c.snippet.thumbnails), description: clip(c.snippet.description || '', 600),
    subs: st.hiddenSubscriberCount ? null : Number(st.subscriberCount || 0), totalViews: Number(st.viewCount || 0), videoCount: Number(st.videoCount || 0),
    median: Math.round(med || 0), medianShort: Math.round(medShort || 0), videos: vids, refreshedAt: now(),
  };
}

// The 11 character video id from any YouTube video link, or '' when there is none.
const videoId = (url) => { const m = String(url || '').match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/|\/embed\/)([\w-]{11})/); return m ? m[1] : ''; };

// Current numbers for up to any number of videos, 50 per call. Videos YouTube no longer shows are left out.
async function videoStats(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const j = await call('videos', { part: 'snippet,statistics,contentDetails', id: ids.slice(i, i + 50).join(',') });
    for (const v of j.items || []) {
      const s = v.statistics || {};
      out[v.id] = { views: Number(s.viewCount || 0), likes: Number(s.likeCount || 0), comments: Number(s.commentCount || 0), published: v.snippet.publishedAt, duration: secs(v.contentDetails && v.contentDetails.duration), thumb: bestThumb(v.snippet.thumbnails), ytTitle: clip(v.snippet.title || '', 200) };
    }
  }
  return out;
}

export { test, findChannel, channelReport, parseChannel, videoId, videoStats, KEYS_URL, ENABLE_URL };

// One way to read a channel or a video's numbers, whichever connection the creator has: the YouTube Data API
// when a key is saved (cheapest and most exact), otherwise Apify. Both return the same shapes.
import * as store from './store.js';
import * as yt from './youtube.js';
import * as apify from './apify.js';
import { bad } from './util.js';

const hasYT = () => { const s = store.getSecrets().youtube; return !!(s && s.key); };
const source = () => (hasYT() ? 'youtube' : apify.connected() ? 'apify' : null);
const none = () => bad('Add a YouTube Data API key or an Apify token in Connections to read channels. The YouTube key is free and takes about two minutes.', 409, { label: 'Open Connections', href: '#connections/youtube' }, 'no_youtube');

// max is how many recent uploads to read with a YouTube key. Apify bills per video, so it reads half as many.
async function report(input, max = 100, opts) {
  const via = source();
  if (via === 'youtube') return { ...(await yt.channelReport(input, max)), via };
  if (via === 'apify') return apify.channelReport(input, Math.max(20, Math.round(max / 2)), opts);
  throw none();
}
async function stats(ids, opts) {
  const via = source();
  if (via === 'youtube') return yt.videoStats(ids);
  if (via === 'apify') return apify.videoStats(ids, opts);
  throw none();
}

export { report, stats, source };

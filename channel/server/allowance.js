// Who has joined the starter allowance, and how much of it they have used. Each person's count lives in
// starter.json in their own folder. Import and reset replace a person's work, not this file, so neither
// brings a used allowance back.
import * as store from './store.js';
import * as starter from './starter.js';
import * as cloud from './cloud.js';
import * as who from './ctx.js';
import { bad, now, safeEqual } from './util.js';

const OWN = { label: 'Add your own key', href: '#connections' };
const SEATS = 'starter/seats.json';
const rec = () => store.getStarter();
const joined = () => !!(rec() && rec().joinedAt);

// What the browser may know: whether there is an allowance, and how much of it is left. Never a key.
function status() {
  const c = starter.cfg(); const r = rec() || {};
  if (!starter.on()) return { available: false };
  return {
    available: true, needsCode: !!c.code, joined: joined(), joinedAt: r.joinedAt || null,
    ai: { on: !!c.ai, used: Math.min(c.tokens, r.tokens || 0), limit: c.tokens, model: starter.modelName(c.model) },
    videos: { on: !!c.apify, used: Math.min(c.videos, r.videos || 0), limit: c.videos },
  };
}

async function join(code) {
  if (!starter.on()) throw bad('There is no starter allowance on this app. Add your own key in Connections.', 409, OWN, 'starter_off');
  if (joined()) return status();
  const c = starter.cfg(); const u = who.user();
  if (c.code && !safeEqual(String(code || '').trim().toLowerCase(), c.code.toLowerCase())) throw bad('That code is not right. Check the code you were given and type it again.', 403, null, 'starter_code');
  // One list of who joined, at the top of the bucket, so the total stays under the number of seats.
  const seats = (await cloud.root.readJSON(SEATS)) || { ids: [] };
  const ids = Array.isArray(seats.ids) ? seats.ids : [];
  if (u && !ids.includes(u.id)) {
    if (ids.length >= c.seats) throw bad('Every free starter place has been taken. Add your own key in Connections to use the AI. It takes about two minutes.', 409, OWN, 'starter_full');
    await cloud.root.write(SEATS, JSON.stringify({ ids: [...ids, u.id], updatedAt: now() }));
  }
  await store.setStarter({ joinedAt: now(), tokens: 0, videos: 0 });
  return status();
}

const done = (what) => bad(`You have used your free starter allowance for ${what}. Add your own key in Connections to keep going. It takes about two minutes.`, 402, OWN, 'starter_done');
// The shared key stopped working (out of credit, or turned off by the owner).
const off = (what) => bad(`The shared starter key for ${what} is not available right now. Add your own key in Connections to keep going.`, 402, OWN, 'starter_off');

function checkAI() { const r = rec() || {}; if ((r.tokens || 0) >= starter.cfg().tokens) throw done('the AI'); }
async function addAI(chars) { const r = rec(); if (!r) return; await store.setStarter({ ...r, tokens: (r.tokens || 0) + Math.ceil(chars / 4) }); }
function checkVideos() { const r = rec() || {}; if ((r.videos || 0) >= starter.cfg().videos) throw done('reading YouTube'); }
async function addVideos(n) { const r = rec(); if (!r) return; await store.setStarter({ ...r, videos: (r.videos || 0) + Math.max(1, n) }); }

export { status, join, joined, checkAI, addAI, checkVideos, addVideos, off };

// The starter allowance card: a free amount of AI writing and YouTube reading, lent by the person who runs
// this copy of YouTube OS. Shown on Today and Connections. The browser only ever learns how much is left.
import { S, emit, refresh } from '../core.js';
import { api } from '../api.js';
import { esc, toast, toastErr } from '../ui.js';
import { icon } from '../icons.js';

const pct = (x) => (x && x.limit ? Math.min(100, Math.round((x.used / x.limit) * 100)) : 0);
const left = (x) => Math.max(0, (x.limit || 0) - (x.used || 0));

export function starterHTML({ compact = false } = {}) {
  const s = S.st && S.st.starter; if (!s || !s.available) return '';
  const c = S.st.connections || {};
  if (!s.joined) {
    const what = [s.ai.on && 'the AI', s.videos.on && `reading up to ${s.videos.limit} YouTube videos`].filter(Boolean).join(' and ');
    return `<div class="callout starter" data-starter><span class="ico">${icon('sparkle')}</span>
      <div class="grow"><h3>Start free, without your own keys</h3><p>Your host is lending a starter allowance for ${esc(what)}: enough to study a few channels and get your first ideas. Add your own keys later to keep going.</p></div>
      <form class="startform" data-startjoin autocomplete="off">${s.needsCode ? '<input class="in" name="code" placeholder="Your code" aria-label="The code you were given" required autocapitalize="off" spellcheck="false">' : ''}<button class="btn primary">Start free</button></form></div>`;
  }
  const aiOn = s.ai.on && c.openrouter && c.openrouter.starter; const vOn = s.videos.on && c.apify && c.apify.starter;
  if (!aiOn && !vOn) return compact ? '' : `<p class="meta" style="margin-bottom:14px">${icon('check')} You are on your own keys now, so the starter allowance is no longer used.</p>`;
  const bar = (label, x, text, on) => (on ? `<div class="stbar"><div class="row between"><b>${label}</b><span class="meta">${text}</span></div><div class="meter" role="progressbar" aria-label="${label} used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct(x)}"><i style="width:${pct(x)}%"></i></div></div>` : '');
  const out = (aiOn && left(s.ai) === 0) || (vOn && left(s.videos) === 0);
  return `<div class="panel starter on" data-starter>
    <div class="row between wrap"><div><h3>Starter allowance</h3><p>Free use lent by your host. ${out ? 'Part of it is used up. Add your own key below to keep going.' : 'When it runs out, add your own key below. Your own key always takes over.'}</p></div>${compact ? '<a class="btn sm" href="#connections">Add my own keys</a>' : ''}</div>
    <div class="stbars">${bar('AI writing', s.ai, pct(s.ai) >= 100 ? 'Used up' : `${100 - pct(s.ai)}% left`, aiOn)}${bar('YouTube videos read', s.videos, `${left(s.videos)} of ${s.videos.limit} left`, vOn)}</div>
    ${aiOn && s.ai.model ? `<p class="meta" style="margin-top:10px">Writes with ${esc(s.ai.model)}. Drawing thumbnails is not included.</p>` : ''}</div>`;
}

// Joining happens from whichever page shows the card. redraw repaints that page afterwards.
export function bindStarter(root, redraw) {
  root.addEventListener('submit', async (e) => {
    const f = e.target.closest && e.target.closest('[data-startjoin]'); if (!f) return;
    e.preventDefault();
    const btn = f.querySelector('button'); if (btn.disabled) return;
    const code = (f.querySelector('[name=code]') || {}).value || '';
    btn.disabled = true; const was = btn.innerHTML; btn.innerHTML = '<span class="spin sm"></span>Starting';
    try {
      const res = await api('POST', '/api/starter/join', { code });
      Object.assign(S.st, { starter: res.starter, connections: res.connections, ai: res.ai, channelSource: res.channelSource });
      toast('You are in. The AI and YouTube reading are on, free, until the allowance runs out.');
      emit('counts'); await refresh().catch(() => {}); redraw();
    } catch (er) { btn.disabled = false; btn.innerHTML = was; toastErr(er); }
  });
}

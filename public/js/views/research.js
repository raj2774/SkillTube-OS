// Live search on the Outliers page: search YouTube for a topic through Apify, then rank every result by how
// far it beat its own channel's typical views. Searches are kept so they can be opened again without a new run.
import { S, refresh, runJob, attachJob, Work, plural } from '../core.js';
import { api, inDemo } from '../api.js';
import { esc, fmtN, mult, ago, errHTML, toast, toastErr, menu } from '../ui.js';
import { icon } from '../icons.js';

const KINDS = [['long', 'Videos'], ['shorts', 'Shorts'], ['all', 'Both']];
const DAYS = [[0, 'Any time'], [365, 'Past year'], [30, 'Past month'], [7, 'Past week']];
const MINS = [[0, 'Any multiple'], [2, '2x and up'], [5, '5x and up'], [10, '10x and up']];
const ui = { q: '', kind: 'long', days: 0, open: '', view: 'videos', min: 0, run: null };

const searches = () => (S.st.research && S.st.research.searches) || [];
const current = () => searches().find((s) => s.id === ui.open) || searches()[0] || null;
export const findResult = (id) => { for (const s of searches()) { const v = s.results.find((x) => x.id === id); if (v) return v; } return null; };
export const searchCount = () => searches().length;
const kindLabel = (k) => (KINDS.find((x) => x[0] === k) || KINDS[0])[1];
const daysLabel = (d) => (DAYS.find((x) => x[0] === d) || DAYS[0])[1];
const SOURCE = { youtube: 'Typical views come from each channel\'s recent uploads, read with your YouTube key.', apify: 'Typical views come from each channel\'s recent uploads, read through Apify.', none: 'No channel baseline could be read, so results are ranked by views per subscriber.' };

export function drawSearch(body, card) {
  const conn = (S.st.connections || {}).apify || {};
  const list = searches(); const cur = current();
  if (cur) ui.open = cur.id;
  const running = ui.run && !ui.run.done;
  const form = `<form class="rform" data-rsearch>
      <label class="qsearch grow">${icon('search')}<input type="search" data-rq placeholder="A topic, niche or channel name" aria-label="Search YouTube" value="${esc(ui.q)}" ${conn.connected ? '' : 'disabled'}></label>
      <div class="seg" role="group" aria-label="Kind of video">${KINDS.map(([k, l]) => `<button type="button" data-rkind="${k}" aria-pressed="${ui.kind === k}">${l}</button>`).join('')}</div>
      <select class="sel" data-rdays aria-label="Uploaded">${DAYS.map(([d, l]) => `<option value="${d}" ${ui.days === d ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <button class="btn primary" ${conn.connected && !running ? '' : 'disabled'}>${running ? '<span class="spin sm"></span>Searching' : icon('search') + 'Search'}</button>
    </form>`;
  const gate = conn.connected ? '' : inDemo()
    ? `<div class="callout" style="margin-top:16px"><span class="ico">${icon('play')}</span><div class="grow"><h3>Live search is off in the demo</h3><p>With your own account and an Apify token, this searches all of YouTube and ranks results by how far each beat its channel.</p></div></div>`
    : `<div class="callout blue" style="margin-top:16px"><span class="ico">${icon('plug')}</span><div class="grow"><h3>Connect Apify to search all of YouTube</h3><p>Apify runs the search, so it uses none of your YouTube quota. The free plan covers about 1,250 videos a month.</p></div><a class="btn primary" href="#connections/apify">Open Connections</a></div>`;
  const chips = list.length ? `<div class="chips wrap" style="margin-top:14px" aria-label="Your searches">${list.map((s) => `<button type="button" class="chip" data-ropen="${esc(s.id)}" aria-pressed="${cur && s.id === cur.id}">${s.pinned ? icon('bookmarked') : ''}${esc(s.q)} <small>${s.results.length}</small></button>`).join('')}</div>` : '';

  let results = '';
  if (cur) {
    const vids = cur.results.filter((v) => !ui.min || (v.outlier || 0) >= ui.min);
    const scored = cur.results.filter((v) => v.outlier != null).length;
    results = `<div class="gtools" style="margin-top:20px">
        <div class="seg" role="group" aria-label="Show"><button type="button" data-rview="videos" aria-pressed="${ui.view === 'videos'}">Videos <small>${cur.results.length}</small></button><button type="button" data-rview="channels" aria-pressed="${ui.view === 'channels'}">Channels <small>${cur.channels.length}</small></button></div>
        ${ui.view === 'videos' ? `<select class="sel" data-rmin aria-label="Smallest multiple">${MINS.map(([m, l]) => `<option value="${m}" ${ui.min === m ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}
        <span class="grow"></span>
        <button type="button" class="btn sm ghost" data-rpin aria-pressed="${!!cur.pinned}">${icon(cur.pinned ? 'bookmarked' : 'bookmark')}${cur.pinned ? 'Kept' : 'Keep this search'}</button>
        <button type="button" class="btn sm ghost" data-rmenu aria-label="More for this search" aria-haspopup="menu">${icon('more')}</button>
      </div>
      <p class="count">"${esc(cur.q)}" · ${esc(kindLabel(cur.kind))} · ${esc(daysLabel(cur.days))} · searched ${esc(ago(cur.at))}. ${scored ? `${plural(scored, 'result')} scored against the channel's typical views. ` : ''}${esc(SOURCE[cur.source] || '')}</p>
      ${ui.view === 'channels' ? channelsHTML(cur) : vids.length ? `<div class="vgrid sm">${vids.map((v, i) => card({ ...v, date: '' }, i, 'search')).join('')}</div>` : `<div class="empty sm panel soft"><h3>Nothing at ${ui.min}x or more</h3><p>Lower the multiple to see the rest of this search.</p></div>`}`;
  } else if (conn.connected && !running) {
    results = `<div class="empty panel soft" style="margin-top:20px">${icon('search')}<h3>Search any topic on YouTube</h3><p>Results are ranked by how far each video beat its own channel's typical views, so small channels with a breakout rise to the top.</p></div>`;
  }

  body.innerHTML = `${form}${gate}${chips}<div data-rwork style="margin-top:16px"></div><div data-rerr></div>${results}`;
  if (running) { ui.run.w.el = body.querySelector('[data-rwork]'); ui.run.w.render(); }
  else {
    const j = (S.st.jobs || []).find((x) => x.name === 'research');
    if (j && !ui.run) setTimeout(() => start(body, card, j.id), 0);
  }
}

function channelsHTML(s) {
  const tracked = new Set((S.st.creators || []).map((c) => c.id));
  return `<div class="rtable" role="table" aria-label="Channels in this search">
    <div class="rrow rhead" role="row"><span role="columnheader">Channel</span><span role="columnheader">Subscribers</span><span role="columnheader">Typical views</span><span role="columnheader">In results</span><span role="columnheader">Best multiple</span><span></span></div>
    ${s.channels.map((c, i) => `<div class="rrow" role="row" data-rch="${i}">
      <span role="cell" class="rname"><span class="avatar" data-fb="${esc((c.name || '?')[0].toUpperCase())}">${c.thumb ? `<img src="${esc(c.thumb)}" alt="" loading="lazy">` : esc((c.name || '?')[0].toUpperCase())}</span><a class="lnk" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.name || 'Channel')}</a></span>
      <span role="cell" class="tnum">${c.subs != null ? fmtN(c.subs) : 'Hidden'}</span>
      <span role="cell" class="tnum">${c.median ? fmtN(c.median) : 'n/a'}</span>
      <span role="cell" class="tnum">${c.hits}</span>
      <span role="cell" class="tnum">${c.best ? mult(c.best) : 'n/a'}</span>
      <span role="cell">${c.id && tracked.has(c.id) ? `<span class="status on"><i></i>Tracked</span>` : `<button type="button" class="btn sm" data-rtrack>${icon('plus')}Track</button>`}</span>
    </div>`).join('')}</div>`;
}

function start(body, card, jobId) {
  if (ui.run && !ui.run.done) return;
  const q = ui.q.trim();
  if (!jobId && q.length < 2) { const i = body.querySelector('[data-rq]'); if (i) i.focus(); return; }
  const slot = body.querySelector('[data-rwork]');
  const w = new Work(slot, { title: jobId ? 'Searching YouTube' : `Searching YouTube for "${q}"`, note: 'This takes about a minute: the search first, then each channel\'s recent uploads. You can leave this page.' });
  ui.run = { done: false, w };
  const h = { work: w, label: 'Searching YouTube' };
  (jobId ? attachJob(jobId, h) : runJob('/api/research/search', { q, kind: ui.kind, days: ui.days }, h)).then(async (res) => {
    ui.run.done = true;
    try { await refresh(); } catch { /* the next visit shows it */ }
    if (res && res.search) ui.open = res.search;
    ui.view = 'videos'; ui.min = 0;
    if (body.isConnected) drawSearch(body, card); else toast('Your YouTube search is ready.', { fix: { label: 'Open results', href: '#outliers/search' } });
  }).catch((e) => {
    ui.run.done = true;
    if (!body.isConnected) { if (e.code !== 'stopped') toastErr(e); return; }
    drawSearch(body, card);
    const s = body.querySelector('[data-rerr]');
    if (s && e.code !== 'stopped') s.innerHTML = errHTML(e, () => start(body, card));
  });
  drawSearch(body, card);
}

// Wires the search tab. Returns true when the event was handled.
export function bindSearch(root, body, card, onChange) {
  root.addEventListener('submit', (e) => { if (e.target.matches('[data-rsearch]')) { e.preventDefault(); ui.q = e.target.querySelector('[data-rq]').value; start(body, card); } });
  root.addEventListener('input', (e) => { if (e.target.matches('[data-rq]')) ui.q = e.target.value; });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-rdays]')) ui.days = Number(t.value);
    else if (t.matches('[data-rmin]')) { ui.min = Number(t.value); drawSearch(body, card); }
  });
  root.addEventListener('click', async (e) => {
    const t = e.target;
    const k = t.closest('[data-rkind]'); if (k) { ui.kind = k.dataset.rkind; root.querySelectorAll('[data-rkind]').forEach((b) => b.setAttribute('aria-pressed', b === k)); return; }
    const o = t.closest('[data-ropen]'); if (o) { ui.open = o.dataset.ropen; ui.min = 0; drawSearch(body, card); return; }
    const v = t.closest('[data-rview]'); if (v) { ui.view = v.dataset.rview; drawSearch(body, card); return; }
    const cur = current();
    if (t.closest('[data-rpin]') && cur) {
      try { const r = await api('PATCH', '/api/research/' + cur.id, { pinned: !cur.pinned }); S.st.research = r.research; drawSearch(body, card); toast(cur.pinned ? 'This search can now be replaced by newer ones.' : 'Kept. Newer searches will not push this one out.'); }
      catch (er) { toastErr(er); }
      return;
    }
    const m = t.closest('[data-rmenu]');
    if (m && cur) {
      menu(m, [
        { label: 'Run it again', icon: 'refresh', onClick: () => { ui.q = cur.q; ui.kind = cur.kind; ui.days = cur.days; start(body, card); } },
        { label: 'Remove this search', icon: 'trash', danger: true, onClick: async () => { try { const r = await api('DELETE', '/api/research/' + cur.id); S.st.research = r.research; ui.open = ''; drawSearch(body, card); onChange(); } catch (er) { toastErr(er); } } },
      ]);
      return;
    }
    const tr = t.closest('[data-rtrack]');
    if (tr && cur) {
      const c = cur.channels[Number(tr.closest('[data-rch]').dataset.rch)]; if (!c) return;
      tr.classList.add('busy'); tr.innerHTML = '<span class="spin sm"></span>Adding';
      try { const r = await api('POST', '/api/creators', { input: c.id ? 'https://www.youtube.com/channel/' + c.id : c.url }); c.id = r.creator.id; await refresh().catch(() => {}); toast(`Tracking ${c.name}. New outliers show up under Tracked channels.`, { fix: { label: 'Tracked channels', href: '#outliers/tracked' } }); drawSearch(body, card); onChange(); }
      catch (er) { drawSearch(body, card); const s = body.querySelector('[data-rerr]'); if (s) { s.innerHTML = errHTML(er); s.scrollIntoView({ block: 'center' }); } }
    }
  });
}

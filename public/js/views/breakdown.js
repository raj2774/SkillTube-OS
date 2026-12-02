// Breakdown: what an outlier video actually says. Apify reads the subtitles YouTube already has, the AI maps
// the hook, the beats and what to borrow, and the result opens in a dialog and is kept under Breakdowns.
import { brand } from '../brand.js';
import { S, refresh, runJob, attachJob, Work, remixDialog, libThumb, plural } from '../core.js';
import { api, inDemo } from '../api.js';
import { esc, mult, comma, ago, errHTML, toast, toastErr, modal, confirmBox } from '../ui.js';
import { icon } from '../icons.js';

const RUNS = new Map();   // video id -> { done, w, err }
const list = () => S.st.breakdowns || [];
const find = (id) => list().find((x) => x.id === id) || null;
export const breakdownCount = () => list().length;
export const hasBreakdown = (id) => !!find(id);

const ul = (xs) => `<ul class="tips">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
function html(b) {
  return `<p class="oread">${esc(b.summary)}</p>
    ${b.hook.quote ? `<section class="bsec"><p class="flabel">The hook</p><blockquote class="bquote">${esc(b.hook.quote)}</blockquote>${b.hook.why ? `<p class="owhy">${esc(b.hook.why)}</p>` : ''}</section>` : ''}
    ${b.structure.length ? `<section class="bsec"><p class="flabel">How it is built</p><ol class="beats">${b.structure.map((s) => `<li><span class="tnum">${esc(s.at || '')}</span><div><b>${esc(s.beat)}</b><p>${esc(s.what)}</p></div></li>`).join('')}</ol></section>` : ''}
    ${b.retention.length ? `<section class="bsec"><p class="flabel">What holds attention</p>${ul(b.retention)}</section>` : ''}
    ${b.cta.what ? `<section class="bsec"><p class="flabel">Call to action${b.cta.at ? ' at ' + esc(b.cta.at) : ''}</p><p class="owhy" style="margin-top:0">${esc(b.cta.what)}</p></section>` : ''}
    ${b.borrow.length ? `<section class="bsec"><p class="flabel">Borrow for your channel</p>${ul(b.borrow)}</section>` : ''}
    ${b.avoid.length ? `<section class="bsec"><p class="flabel">Leave out</p>${ul(b.avoid)}</section>` : ''}
    <p class="meta" style="margin-top:16px">From ${comma(b.words)} spoken words${b.auto ? ', auto-generated subtitles' : ''}. Read ${esc(ago(b.at))} by ${esc(b.by)}. The AI read the words only, not the picture. The transcript is not kept.</p>`;
}

// Opens the dialog for one video: the saved breakdown, or a new run. x: { id, title, channel, outlier, views, thumb, kind }.
export function openBreakdown(x, onChange = () => {}) {
  const apifyOn = !!((S.st.connections || {}).apify || {}).connected;
  let dlg = null;
  const sub = `${x.channel || ''}${x.outlier ? ' · ' + mult(x.outlier) + ' its channel' : ''}`;
  const paint = () => {
    const b = find(x.id); const run = RUNS.get(x.id); const busy = run && !run.done;
    const bd = dlg.bd;
    if (busy) { bd.innerHTML = '<div data-bwork></div>'; run.w.el = bd.firstChild; run.w.render(); return; }
    if (b) {
      bd.innerHTML = html(b) + `<div class="row wrap" style="margin-top:16px"><button type="button" class="btn primary" data-bremix>${icon('shuffle')}Remix into ideas</button><button type="button" class="btn" data-bagain>${icon('refresh')}Read it again</button><button type="button" class="btn ghost danger" data-bdel>Remove</button></div>`;
      return;
    }
    if (run && run.err) { bd.innerHTML = errHTML(run.err, () => start()); return; }
    bd.innerHTML = inDemo()
      ? `<div class="callout"><span class="ico">${icon('play')}</span><div class="grow"><h3>Breakdowns are off in the demo</h3><p>With your own account and an Apify token, this reads what the video says and maps its hook, structure and what to borrow.</p></div></div>`
      : apifyOn
        ? `<p class="oread">Apify reads the subtitles YouTube already has for this video, then the AI maps the hook, the structure and what you can borrow. It costs one video on your Apify plan and takes about a minute.</p><div class="row" style="margin-top:16px"><button type="button" class="btn primary" data-bstart>${icon('sparkle')}Break it down</button></div>`
        : `<div class="callout blue"><span class="ico">${icon('plug')}</span><div class="grow"><h3>Connect Apify to read what a video says</h3><p>YouTube's own API does not give out subtitles. Apify does, so the AI can study the words, not only the title.</p></div><a class="btn primary" href="#connections/apify">Open Connections</a></div>`;
  };
  const start = (jobId) => {
    const cur = RUNS.get(x.id); if (cur && !cur.done) return;
    const w = new Work(null, { title: 'Reading what the video says', note: 'This takes about a minute. You can close this and it keeps going.' });
    const run = { done: false, w, err: null }; RUNS.set(x.id, run);
    const h = { work: w, label: 'Breaking down a video' };
    (jobId ? attachJob(jobId, h) : runJob('/api/ai/breakdown', { id: x.id, title: x.title, channel: x.channel, outlier: x.outlier, views: x.views, thumb: x.thumb ? libThumb(x.thumb) : '', kind: x.kind }, h)).then(async () => {
      run.done = true;
      try { await refresh(); } catch { /* the next visit shows it */ }
      onChange();
      if (dlg && dlg.wrap.isConnected) paint(); else toast(`The breakdown of "${x.title}" is ready.`, { fix: { label: 'Open Breakdowns', href: '#outliers/breakdowns' } });
    }).catch((e) => {
      run.done = true; run.err = e.code === 'stopped' ? null : e;
      if (dlg && dlg.wrap.isConnected) paint(); else if (e.code !== 'stopped') toastErr(e);
    });
    paint();
  };
  dlg = modal({ title: x.title, sub, size: 'wide', body: '' });
  dlg.wrap.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-bstart]') || t.closest('[data-bagain]')) return start();
    if (t.closest('[data-bremix]')) { dlg.close(); return remixDialog({ kind: x.kind || 'library', id: x.id, title: x.title, channel: x.channel, outlier: x.outlier, views: x.views, thumb: x.thumb }); }
    if (t.closest('[data-bdel]')) {
      if (!(await confirmBox('Remove this breakdown?', 'You can read the video again any time.', { ok: 'Remove', danger: true }))) return;
      try { const r = await api('DELETE', '/api/breakdowns/' + encodeURIComponent(x.id)); S.st.breakdowns = r.breakdowns; RUNS.delete(x.id); onChange(); dlg.close(); } catch (er) { toastErr(er); }
    }
  });
  paint();
  if (!RUNS.get(x.id)) { const j = (S.st.jobs || []).find((y) => y.name === 'breakdown:' + x.id); if (j) start(j.id); }
}

// The Breakdowns tab: every video read so far, newest first.
export function drawBreakdowns(body) {
  const L = list();
  if (!L.length) {
    body.innerHTML = `<div class="empty">${icon('outline')}<h3>No breakdowns yet</h3><p>Press Break down on any outlier. ${brand.name} reads what the video says and maps its hook, its structure and what you can borrow.</p><a class="btn" href="#outliers/library">Browse the library</a></div>`;
    return;
  }
  body.innerHTML = `<p class="count">${plural(L.length, 'video')} read. The newest first.</p><div class="olist">${L.map((b) => `<button type="button" class="orow brow" data-bopen="${esc(b.id)}">
      <span class="thumb">${b.thumb ? `<img src="${esc(libThumb(b.thumb))}" alt="" loading="lazy">` : `<span class="ph">${icon('play')}</span>`}</span>
      <span class="ot"><b>${esc(b.title)}</b><span class="meta">${esc(b.channel || '')} · read ${esc(ago(b.at))}</span></span>
      <span class="on tnum"><b>${b.structure.length}</b><span class="meta">beats</span></span>
      <span class="vs ${b.outlier >= 2 ? 'up' : ''}">${b.outlier ? mult(b.outlier) : 'n/a'}</span>
      <span class="oa"><span class="btn sm">Open</span></span>
    </button>`).join('')}</div>`;
}
export function bindBreakdowns(root, onChange) {
  root.addEventListener('click', (e) => {
    const o = e.target.closest('[data-bopen]'); if (!o) return;
    const b = find(o.dataset.bopen); if (b) openBreakdown(b, onChange);
  });
}

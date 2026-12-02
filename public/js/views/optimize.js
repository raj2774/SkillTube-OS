// Optimize: your own published videos, weakest first against your typical views, and an AI review of any
// one of them with new titles, thumbnail concepts and a first step.
import { S, refresh, runJob, attachJob, Work, askAI, go, plural, ytUrl, libThumb } from '../core.js';
import { api } from '../api.js';
import { esc, fmtN, mult, ago, errHTML, toast, toastErr, copy, menu, confirmBox } from '../ui.js';
import { icon } from '../icons.js';

const FILTERS = [['low', 'Below typical'], ['all', 'All videos'], ['done', 'Reviewed']];
const CAUSE = {
  title: 'The title is the likely problem', thumbnail: 'The thumbnail is the likely problem', topic: 'The topic is the likely problem',
  timing: 'It is too early to judge this one', unclear: 'The numbers do not say why',
};
const ui = { filter: 'low' };
const RUNS = new Map();   // video id -> { done, w }

const reports = () => (S.st.optimize && S.st.optimize.reports) || [];
const reportOf = (id) => reports().find((r) => r.id === id) || null;
const mine = () => (S.st.channel && S.st.channel.videos) || [];
const daysOld = (v) => Math.floor((Date.now() - Date.parse(v.published || Date.now())) / 86400000);
const settling = (v) => daysOld(v) < 7;
const vsClass = (x) => (x >= 1.5 ? 'up' : x < 0.8 ? 'down' : '');
const thumbOf = (v) => (v.thumb ? `<img src="${esc(libThumb(v.thumb))}" alt="" loading="lazy">` : `<span class="ph">${icon('image')}</span>`);

export const title = () => 'Optimize';

export function render(el, r) {
  const root = document.createElement('div');
  root.className = 'page mid';
  el.append(root);
  let rt = r;

  /* ---------- the list ---------- */
  const drawList = () => {
    const ch = S.st.channel;
    const head = `<div class="pagehead"><div><h1>Optimize</h1><p>Your published videos, weakest first against your typical views. Pick one and the AI writes new titles and thumbnail concepts from what already works on your channel.</p></div></div>`;
    if (!ch || !mine().length) {
      root.innerHTML = `${head}<div class="callout blue"><span class="ico">${icon('youtube')}</span><div class="grow"><h3>Connect your channel first</h3><p>Optimize reads your recent uploads and their views. It needs your channel link and either a free YouTube Data API key or an Apify token.</p></div><a class="btn primary" href="#outliers/mine">Connect my channel</a></div>`;
      return;
    }
    const all = mine().slice().sort((a, b) => a.outlier - b.outlier);
    const low = all.filter((v) => v.outlier < 1 && !settling(v));
    const done = all.filter((v) => reportOf(v.id));
    if (ui.filter === 'low' && !low.length) ui.filter = 'all';
    const list = ui.filter === 'low' ? low : ui.filter === 'done' ? done : all;
    const counts = { low: low.length, all: all.length, done: done.length };
    const rows = list.map((v) => {
      const rep = reportOf(v.id); const run = RUNS.get(v.id); const busy = run && !run.done;
      return `<a class="orow" href="#optimize/${esc(v.id)}">
        <span class="thumb">${thumbOf(v)}${v.short ? '<span class="tl">Short</span>' : ''}</span>
        <span class="ot"><b>${esc(v.title)}</b><span class="meta">${esc(ago(v.published))}${rep ? ` · reviewed ${esc(ago(rep.at))}` : ''}</span></span>
        <span class="on tnum"><b>${fmtN(v.views)}</b><span class="meta">views</span></span>
        <span class="vs ${settling(v) ? '' : vsClass(v.outlier)}">${settling(v) ? 'New' : mult(v.outlier)}</span>
        <span class="oa">${busy ? '<span class="spin sm"></span>' : rep ? `<span class="status on"><i></i>Reviewed</span>` : `<span class="btn sm">Review</span>`}</span>
      </a>`;
    }).join('');
    root.innerHTML = `${head}
      <div class="kpis">
        <div class="kpi"><b>${fmtN(ch.median)}</b><span>Typical views</span><em>Median of your recent long videos</em></div>
        <div class="kpi"><b>${low.length}</b><span>Below typical</span><em>Of ${plural(all.length, 'recent upload')}, a week old or more</em></div>
        <div class="kpi"><b>${done.length}</b><span>Reviewed</span><em>${done.length ? 'Reviews are kept until you remove them' : 'Nothing reviewed yet'}</em></div>
      </div>
      <div class="otools"><div class="seg" role="group" aria-label="Show">${FILTERS.map(([k, l]) => `<button type="button" data-ofilter="${k}" aria-pressed="${ui.filter === k}">${l} <small>${counts[k]}</small></button>`).join('')}</div>
        <span class="grow"></span><span class="meta">${ch.demo ? 'Sample channel' : 'Numbers read ' + esc(ago(ch.refreshedAt))}. ${ch.demo ? '' : '<a class="lnk" href="#outliers/mine">Refresh your channel</a>'}</span></div>
      ${rows ? `<div class="olist">${rows}</div>` : `<div class="empty sm panel soft" style="margin-top:16px">${icon('target')}<h3>${ui.filter === 'done' ? 'Nothing reviewed yet' : 'Nothing here'}</h3><p>${ui.filter === 'done' ? 'Open any video and press Review this video.' : 'Every upload a week old or more is at or above your typical views.'}</p></div>`}
      <ul class="tips" style="margin-top:20px"><li>The multiple is a video's views divided by your typical views. Under 1x means it fell short.</li><li>Videos under a week old are marked New, since their views are still settling.</li><li>A new title or thumbnail on an old video can restart it. Change one thing at a time and give it a week.</li></ul>`;
  };

  /* ---------- one video ---------- */
  const start = (v, jobId) => {
    const cur = RUNS.get(v.id); if (cur && !cur.done) return;
    const w = new Work(root.querySelector('[data-owork]'), { title: `Reviewing "${v.title}"`, note: 'This takes about a minute. You can leave this page.' });
    const run = { done: false, w }; RUNS.set(v.id, run);
    const h = { work: w, label: 'Reviewing a published video' };
    (jobId ? attachJob(jobId, h) : runJob('/api/ai/optimize', { id: v.id }, h)).then(async () => {
      run.done = true;
      try { await refresh(); } catch { /* the next visit shows it */ }
      if (root.isConnected && rt.parts[0] === v.id) draw(); else toast('Your video review is ready.', { fix: { label: 'Open the review', href: '#optimize/' + v.id } });
    }).catch((e) => {
      run.done = true;
      if (!root.isConnected || rt.parts[0] !== v.id) { if (e.code !== 'stopped') toastErr(e); return; }
      draw();
      const s = root.querySelector('[data-oerr]'); if (s && e.code !== 'stopped') s.innerHTML = errHTML(e, () => start(v));
    });
    draw();
  };

  const reportHTML = (v, rep) => {
    const stale = rep.title !== v.title;
    return `
      <section class="ofirst"><p class="flabel">Do this first</p><h2>${esc(rep.first || rep.titles[0].text)}</h2><p>${esc(CAUSE[rep.cause] || CAUSE.unclear)}.</p></section>
      ${stale ? `<div class="callout" style="margin-top:16px"><span class="ico">${icon('info')}</span><div class="grow"><h3>The title has changed since this review</h3><p>This review was written for "${esc(rep.title)}". Run it again to review the title that is live now.</p></div></div>` : ''}
      <div class="ogrid">
        <section class="panel"><p class="flabel">Why it landed here</p><p class="oread">${esc(rep.verdict)}</p></section>
        <section class="panel"><p class="flabel">The title now</p><div class="oscore"><b class="tnum">${rep.titleScore}</b><span>out of 10</span></div>
          ${rep.titleNotes.length ? `<ul class="tips">${rep.titleNotes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</section>
      </div>
      <div class="sechead"><h2 class="sec">New titles</h2><p>Each takes a different approach. Copy one into YouTube Studio, then leave it for a week before judging.</p></div>
      <div class="otitles">${rep.titles.map((t, i) => `<div class="otitle" data-ti="${i}">
          <div class="grow"><b>${esc(t.text)}</b><p class="meta">${t.text.length} characters${t.framework ? ' · ' + esc(t.framework) : ''}</p>${t.why ? `<p class="owhy">${esc(t.why)}</p>` : ''}</div>
          <button type="button" class="btn sm" data-ocopy>${icon('copy')}Copy</button>
        </div>`).join('')}</div>
      ${rep.thumbs.length ? `<div class="sechead"><h2 class="sec">Thumbnail concepts</h2><p>The AI reads titles and numbers and cannot see your current thumbnail. These are new concepts to pair with the titles above.</p></div>
        <div class="othumbs">${rep.thumbs.map((t) => `<div class="panel"><p class="oread">${esc(t.concept)}</p>${t.pairs ? `<p class="meta" style="margin-top:10px">Pairs with "${esc(t.pairs)}"</p>` : ''}${t.why ? `<p class="owhy">${esc(t.why)}</p>` : ''}</div>`).join('')}</div>` : ''}
      ${rep.opening ? `<div class="sechead"><h2 class="sec">Description, first two lines</h2></div>
        <div class="panel orowp"><p class="oread grow">${esc(rep.opening)}</p><button type="button" class="btn sm" data-oopen>${icon('copy')}Copy</button></div>` : ''}
      ${rep.remake.worth && rep.remake.angle ? `<div class="callout blue" style="margin-top:32px"><span class="ico">${icon('shuffle')}</span><div class="grow"><h3>This topic deserves a new video</h3><p>${esc(rep.remake.angle)}</p></div><button type="button" class="btn primary" data-oremake>${icon('plus')}Plan the remake</button></div>` : ''}
      <p class="meta" style="margin-top:24px">Reviewed ${esc(ago(rep.at))} by ${esc(rep.by)}, next to ${plural(rep.basis.mine, 'of your videos', 'of your videos')}${rep.basis.tracked ? ` and ${plural(rep.basis.tracked, 'outlier')} from tracked channels` : ''}.</p>`;
  };

  const drawOne = (v) => {
    const rep = reportOf(v.id); const run = RUNS.get(v.id); const busy = run && !run.done;
    const live = !S.st.channel.demo;
    root.innerHTML = `<a class="backl" href="#optimize">${icon('back')}All videos</a>
      <header class="ohead">
        <span class="thumb">${thumbOf(v)}</span>
        <div class="grow">
          <h1>${esc(v.title)}</h1>
          <p class="ostats"><span class="vs ${settling(v) ? '' : vsClass(v.outlier)}">${settling(v) ? 'New' : mult(v.outlier)}</span><span><b class="tnum">${fmtN(v.views)}</b> views against a typical ${fmtN(v.short ? S.st.channel.medianShort : S.st.channel.median)}</span><span>Published ${esc(ago(v.published))}</span></p>
          <div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap">
            ${rep ? `<button type="button" class="btn" data-orun ${busy ? 'disabled' : ''}>${icon('refresh')}Review again</button>` : `<button type="button" class="btn primary" data-orun ${busy ? 'disabled' : ''}>${icon('sparkle')}Review this video</button>`}
            <button type="button" class="btn" data-oask>${icon('chat')}Ask the AI</button>
            ${live ? `<a class="btn ghost" href="https://studio.youtube.com/video/${esc(v.id)}/edit" target="_blank" rel="noopener noreferrer">${icon('ext')}Edit in YouTube Studio</a>` : ''}
            ${rep ? `<button type="button" class="btn ghost" data-omenu aria-label="More for this review" aria-haspopup="menu">${icon('more')}</button>` : ''}
          </div>
        </div>
      </header>
      <div data-owork style="margin-top:20px"></div><div data-oerr></div>
      ${rep ? reportHTML(v, rep) : busy ? '' : `<div class="empty panel soft" style="margin-top:20px">${icon('target')}<h3>No review yet</h3><p>${settling(v) ? 'This video is under a week old, so its views are still settling. You can review it now, and again next week.' : 'The AI compares this video with your best and weakest uploads, then writes six new titles and three thumbnail concepts.'}</p></div>`}`;
    if (busy) { run.w.el = root.querySelector('[data-owork]'); run.w.render(); }
    else if (!run) { const j = (S.st.jobs || []).find((x) => x.name === 'optimize:' + v.id); if (j) setTimeout(() => start(v, j.id), 0); }
  };

  const draw = () => {
    const id = rt.parts[0];
    if (!id) return drawList();
    const v = mine().find((x) => x.id === id);
    if (!v) { root.innerHTML = `<a class="backl" href="#optimize">${icon('back')}All videos</a><div class="empty panel soft" style="margin-top:20px">${icon('target')}<h3>That video is not in your recent uploads</h3><p>Optimize reads your latest 100 uploads. Refresh your channel if this one is newer.</p><a class="btn" href="#optimize">Back to the list</a></div>`; return; }
    drawOne(v);
  };

  root.addEventListener('click', async (e) => {
    const t = e.target;
    const f = t.closest('[data-ofilter]'); if (f) { ui.filter = f.dataset.ofilter; drawList(); return; }
    const v = rt.parts[0] && mine().find((x) => x.id === rt.parts[0]); if (!v) return;
    const rep = reportOf(v.id);
    if (t.closest('[data-orun]')) return start(v);
    if (t.closest('[data-oask]')) return askAI(`Help me get more views on this published video.\n\nTitle: "${v.title}"\n${fmtN(v.views)} views, ${mult(v.outlier)} my typical views, published ${ago(v.published)}.${rep ? `\n\nYour review said: ${rep.verdict}` : ''}\n\nWhat would you change first, and why?`, { dna: true, board: true, outliers: true });
    if (!rep) return;
    const c = t.closest('[data-ocopy]'); if (c) return copy(rep.titles[Number(c.closest('[data-ti]').dataset.ti)].text, 'Title copied');
    if (t.closest('[data-oopen]')) return copy(rep.opening, 'Description opening copied');
    const rm = t.closest('[data-oremake]');
    if (rm) {
      rm.disabled = true;
      try {
        const res = await api('POST', '/api/videos', { title: rep.titles[0].text, angle: rep.remake.angle, why: rep.verdict, sources: [{ kind: 'mine', id: v.id, title: v.title, channel: S.st.channel.title, outlier: v.outlier, views: v.views, thumb: v.thumb, url: v.url || ytUrl(v.id) }] });
        await refresh().catch(() => {});
        toast('The remake is on your board as an idea.'); go('#video/' + res.video.id);
      } catch (er) { rm.disabled = false; toastErr(er); }
      return;
    }
    const m = t.closest('[data-omenu]');
    if (m) menu(m, [
      { label: 'Copy all titles', icon: 'copy', onClick: () => copy(rep.titles.map((x) => x.text).join('\n'), 'Titles copied') },
      { label: 'Remove this review', icon: 'trash', danger: true, onClick: async () => {
        if (!(await confirmBox('Remove this review?', 'The video stays on your channel. You can review it again any time.', { ok: 'Remove', danger: true }))) return;
        try { const res = await api('DELETE', '/api/optimize/' + encodeURIComponent(v.id)); S.st.optimize = res.optimize; draw(); } catch (er) { toastErr(er); }
      } },
    ]);
  });

  draw();
  render.update = (next) => { rt = next; draw(); window.scrollTo(0, 0); };
  return () => { render.update = null; };
}
export function update(r) { if (!render.update) return false; render.update(r); return true; }

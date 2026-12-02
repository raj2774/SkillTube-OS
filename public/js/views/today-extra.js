// Two Today sections: watchlist alerts (new outliers on tracked channels) and the performance loop
// (real YouTube numbers for published videos, and what the AI learned from them).
import { S, refresh, runJob, attachJob, Work, remixDialog, ytUrl, plural, connectMine } from '../core.js';
import { api } from '../api.js';
import { esc, fmtN, comma, mult, ago, fmtDay, toast, toastErr, errHTML } from '../ui.js';
import { icon } from '../icons.js';

const WEEK = 7 * 86400000;
const keyOf = (c, v) => c.id + ':' + v.id;

// Your channel's own numbers, at the top of Today: totals from YouTube, how far they moved since an earlier
// read, and how the recent uploads are doing. Everything is counted from the connected channel.
export function channelHTML(st) {
  const c = st.channel;
  // No channel yet: one box to paste the link into, as soon as there is a way to read YouTube.
  if (!c || !(c.videos || []).length) {
    if (st.demo || !st.channelSource) return '';
    return `<div class="sechead" style="margin-top:28px"><h2 class="sec">Your channel</h2><p>Paste your channel link for a quick overview: subscribers, views, your best recent videos, and a study of your niche and topics.</p></div>
      <form class="panel addmine" data-todaych><input class="in" name="q" placeholder="https://www.youtube.com/@yourchannel" aria-label="Your channel link or @handle" required inputmode="url" autocapitalize="off" spellcheck="false"><button class="btn primary">${icon('youtube')}Add my channel</button>
        <p class="meta">Any channel link, an @handle, or a link to one of your videos works. It reads public numbers only.</p></form>`;
  }
  const DAY = 86400000; const age = (v) => (Date.now() - Date.parse(v.published)) / DAY;
  const month = c.videos.filter((v) => age(v) <= 30);
  const views30 = month.reduce((n, v) => n + (v.views || 0), 0);
  const best = c.videos.filter((v) => !v.short && age(v) <= 90).sort((a, b) => b.outlier - a.outlier)[0];
  // Compare with the read closest to a week back, or the oldest one kept.
  const hist = (c.history || []).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const last = hist[hist.length - 1]; const older = hist.slice(0, -1);
  const base = older.length ? older.reduce((p, h) => (Math.abs((Date.now() - Date.parse(h.at)) / DAY - 7) < Math.abs((Date.now() - Date.parse(p.at)) / DAY - 7) ? h : p)) : null;
  const delta = (k) => {
    if (!base || !last || last[k] == null || base[k] == null) return '<em>Change shows after a later refresh</em>';
    const d = last[k] - base[k]; const since = fmtDay(String(base.at).slice(0, 10), true);
    return `<em class="${d > 0 ? 'up' : ''}">${d > 0 ? '+' : d < 0 ? '\u2212' : ''}${comma(Math.abs(d))} since ${esc(since)}</em>`;
  };
  const tiles = [
    c.subs != null ? `<div class="kpi"><b class="tnum">${fmtN(c.subs)}</b><span>Subscribers</span>${delta('subs')}</div>` : `<div class="kpi"><b>Hidden</b><span>Subscribers</span><em>The channel hides its count</em></div>`,
    c.totalViews ? `<div class="kpi"><b class="tnum">${fmtN(c.totalViews)}</b><span>Total views</span>${delta('totalViews')}</div>` : '',
    `<div class="kpi"><b class="tnum">${month.length}</b><span>${month.length === 1 ? 'Upload' : 'Uploads'} in 30 days</span><em>${fmtN(views30)} views on ${month.length === 1 ? 'it' : 'them'} so far</em></div>`,
    `<div class="kpi"><b class="tnum">${fmtN(c.median || 0)}</b><span>Typical video</span><em>Median views, recent long videos</em></div>`,
    best ? `<a class="kpi" href="#outliers/mine" title="${esc(best.title)}"><b class="tnum">${mult(best.outlier)}</b><span>Best in 90 days</span><em class="clamp1">${esc(best.title)}</em></a>` : '',
  ].filter(Boolean).join('');
  return `<div class="sechead" style="margin-top:28px"><h2 class="sec">Your channel</h2>
      <div class="row wrap">${c.demo ? '' : `<button type="button" class="btn sm" data-chrefresh>${icon('refresh')}Refresh</button>`}<a class="btn sm ghost" href="#outliers/mine">Channel study</a></div>
      <p>${esc(c.title)}${c.handle ? ' · ' + esc(c.handle) : ''} · ${c.demo ? 'sample numbers' : 'read from YouTube ' + esc(ago(c.refreshedAt))}</p></div>
    <div class="kpis chkpis">${tiles}</div>`;
}

// Uploads from the last 14 days on tracked channels that beat that channel's typical views by the alert multiple.
export function alerts(st) {
  const min = Number(st.settings.alertMultiple) || 3;
  const gone = new Set((st.watch && st.watch.dismissed) || []);
  const out = [];
  for (const c of st.creators || []) for (const v of c.videos || []) {
    const age = Date.now() - Date.parse(v.published);
    if (!(age < 2 * WEEK) || !(v.outlier >= min) || gone.has(keyOf(c, v))) continue;
    out.push({ ...v, key: keyOf(c, v), channel: c.title, channelId: c.id, subs: c.subs });
  }
  return out.sort((a, b) => b.outlier - a.outlier).slice(0, 6);
}

export function watchHTML(st) {
  if (!(st.creators || []).length) return '';
  const list = alerts(st);
  const min = Number(st.settings.alertMultiple) || 3;
  const head = `<div class="sechead"><h2 class="sec">Watchlist alerts</h2>${list.length ? '<div class="row"><button type="button" class="btn sm ghost" data-wclear>Dismiss all</button><a class="btn sm ghost" href="#outliers/tracked">Tracked channels</a></div>' : ''}
    <p>Uploads from the last two weeks on channels you track that pulled ${mult(min)} or more of that channel's typical views. Refresh tracked channels on Outliers to check for new ones.</p></div>`;
  if (!list.length) return head + `<p class="muted">No new outliers on your ${plural(st.creators.length, 'tracked channel')}. <a class="lnk" href="#outliers/tracked">Refresh them</a> to look again.</p>`;
  return head + `<div class="walerts">${list.map((v) => `<article class="walert" data-wk="${esc(v.key)}">
      <a class="thumb" href="${esc(ytUrl(v.id))}" target="_blank" rel="noopener noreferrer">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy">` : ''}<span class="badge red">${mult(v.outlier)}</span></a>
      <div class="body"><h4 class="clamp2">${esc(v.title)}</h4><p class="meta">${esc(v.channel)} · ${fmtN(v.views)} views · ${esc(ago(v.published))}</p>
        <div class="row wrap" style="margin-top:10px"><button type="button" class="btn sm" data-wremix>${icon('sparkle')}Remix</button><button type="button" class="btn sm ghost" data-wdis aria-label="Dismiss this alert">Dismiss</button></div></div></article>`).join('')}</div>`;
}

const pickedTitle = (v) => ((v.titles || []).find((t) => t.picked) || {}).text || v.title || 'Untitled video';
const LEARN = { run: null };

export function perfHTML(st) {
  const pub = st.videos.filter((v) => v.stage === 'published');
  if (!pub.length) return '';
  const withStats = pub.filter((v) => v.stats && v.stats.views != null).sort((a, b) => (b.stats.vsMedian || 0) - (a.stats.vsMedian || 0) || b.stats.views - a.stats.views);
  const noLink = pub.filter((v) => !/youtu\.?be/.test(v.publishedUrl || '')).length;
  const yt = !!st.channelSource || (st.connections && st.connections.youtube && st.connections.youtube.connected);
  const L = st.learnings;
  const last = withStats.map((v) => v.stats.checkedAt).sort().pop();
  let body;
  if (!yt) body = `<div class="callout red"><span class="ico">${icon('youtube')}</span><div class="grow"><h3>Connect YouTube to see how your videos did</h3><p>A free YouTube Data API key pulls views, likes and comments for every published video, compared with your channel's typical views.</p></div><a class="btn primary" href="#connections/youtube">Add a YouTube key</a></div>`;
  else if (!withStats.length) body = `<div class="empty panel soft">${icon('trending')}<h3>No numbers yet</h3><p>${noLink ? `${plural(noLink, 'published video')} ${noLink === 1 ? 'has' : 'have'} no YouTube link. Paste the link on the Publish tab, then refresh.` : 'Press Refresh numbers to pull views for your published videos.'}</p><button type="button" class="btn primary" data-prefresh>${icon('refresh')}Refresh numbers</button></div>`;
  else body = `<div class="perf">${withStats.slice(0, 8).map((v) => { const s = v.stats; const cls = s.vsMedian >= 2 ? 'up' : s.vsMedian && s.vsMedian < 0.7 ? 'down' : ''; return `<a href="#video/${esc(v.id)}" class="perfrow">
      <span class="thumb">${s.thumb ? `<img src="${esc(s.thumb)}" alt="" loading="lazy">` : ''}</span>
      <span class="grow"><b class="clamp2">${esc(pickedTitle(v))}</b><small>${fmtN(s.views)} views · ${fmtN(s.likes)} likes · ${fmtN(s.comments)} comments</small></span>
      <span class="vs ${cls}" title="Views compared with your channel's typical video">${s.vsMedian ? mult(s.vsMedian) : '–'}</span></a>`; }).join('')}</div>
    ${noLink ? `<p class="meta" style="margin-top:8px">${plural(noLink, 'published video')} ${noLink === 1 ? 'has' : 'have'} no YouTube link, so ${noLink === 1 ? 'it is' : 'they are'} left out.</p>` : ''}`;
  const learn = yt && withStats.length ? `<section class="panel learn" style="margin-top:16px"><div class="row between top wrap"><div><p class="flabel">What is working</p>
      ${L && L.summary ? `<p>${esc(L.summary)}</p>` : '<p class="muted">Let the AI compare your videos and find what the winners share. Every new idea, title and script then builds on it.</p>'}</div>
      <button type="button" class="btn sm ${L ? '' : 'primary'}" data-learn ${withStats.length < 2 ? 'disabled title="Needs numbers for two or more videos"' : ''}>${icon('sparkle')}${L ? 'Learn again' : 'Learn from my videos'}</button></div>
      <div data-lwork></div>
      ${L && L.summary ? `<div class="learncols">${[['Repeat', L.working], ['Drop', L.notWorking], ['Worth testing', L.tryNext]].filter((x) => x[1] && x[1].length).map(([h, xs]) => `<div><p class="flabel">${h}</p><ul class="tips">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
        <p class="meta" style="margin-top:10px">From ${plural(L.basis || 0, 'video')}, ${esc(ago(L.at))}. Ideas, scripts and chat now read this next to your Channel DNA.</p>` : ''}</section>` : '';
  return `<div class="sechead"><h2 class="sec">How your videos did</h2>${yt && withStats.length ? `<div class="row"><button type="button" class="btn sm" data-prefresh>${icon('refresh')}Refresh numbers</button></div>` : ''}
    <p>Real YouTube numbers for published videos, compared with your channel's typical views.${last ? ' Updated ' + esc(ago(last)) + '.' : ''}</p></div><div data-perr></div>${body}${learn}`;
}

// Wires both sections. redraw() repaints Today.
export function bindExtra(root, redraw) {
  root.addEventListener('submit', async (e) => {
    const f = e.target.closest && e.target.closest('[data-todaych]'); if (!f) return;
    e.preventDefault();
    const input = f.querySelector('input').value.trim(); const b = f.querySelector('button'); if (!input || b.disabled) return;
    b.disabled = true; const was = b.innerHTML; b.innerHTML = '<span class="spin sm"></span>Reading your channel';
    try { const res = await connectMine(input); toast(`Connected ${res.channel.title}.${res.studyNeeded ? ' Studying your niche and topics now.' : ''}`); redraw(); }
    catch (er) { b.disabled = false; b.innerHTML = was; toastErr(er); }
  });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-chrefresh]'); if (!b || b.classList.contains('busy')) return;
    b.classList.add('busy'); const was = b.innerHTML; b.innerHTML = '<span class="spin sm"></span>Reading YouTube';
    try { await connectMine('https://www.youtube.com/channel/' + S.st.channel.channelId); toast('Your channel numbers are up to date.'); redraw(); }
    catch (er) { b.classList.remove('busy'); b.innerHTML = was; toastErr(er); }
  });
  const mount = () => { const slot = root.querySelector('[data-lwork]'); if (LEARN.run && !LEARN.run.done && slot) { LEARN.run.w.el = slot; LEARN.run.w.render(); } };
  const startLearn = (jobId) => {
    if (LEARN.run && !LEARN.run.done) return;
    const slot = root.querySelector('[data-lwork]');
    const w = new Work(slot, { title: 'Learning from your published videos', note: 'This takes about a minute. You can leave this page.' });
    LEARN.run = { done: false, w };
    const h = { work: w, label: 'Learning from your published videos' };
    (jobId ? attachJob(jobId, h) : runJob('/api/ai/learn', {}, h)).then(async () => {
      LEARN.run.done = true; try { await refresh(); } catch { /* keeps the old view */ }
      toast('Saved what is working. New ideas and scripts build on it.');
    }).catch((e) => { LEARN.run.done = true; const s = root.querySelector('[data-lwork]'); if (s) s.innerHTML = e.code === 'stopped' ? '' : errHTML(e, () => startLearn()); else toastErr(e, () => startLearn()); });
  };
  const running = (S.st.jobs || []).find((j) => j.name === 'learn');
  if (running && !LEARN.run) setTimeout(() => startLearn(running.id), 0);

  root.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-learn]')) return startLearn();
    const pr = t.closest('[data-prefresh]');
    if (pr) {
      pr.disabled = true; pr.innerHTML = '<span class="spin sm"></span>Refreshing';
      try {
        const res = await api('POST', '/api/performance/refresh', {});
        for (const x of res.videos || []) { const v = S.st.videos.find((y) => y.id === x.id); if (v) v.stats = x.stats; }
        toast(`Updated ${plural(res.updated, 'video')}${res.notFound && res.notFound.length ? `. YouTube could not find: ${res.notFound.join(', ')}. Check those links.` : '.'}`);
      } catch (err) { const s = root.querySelector('[data-perr]'); if (s) s.innerHTML = errHTML(err, () => pr.click()); }
      redraw(); return;
    }
    const card = t.closest('[data-wk]');
    if (t.closest('[data-wclear]')) return dismiss(alerts(S.st).map((a) => a.key), redraw);
    if (!card) return;
    const a = alerts(S.st).find((x) => x.key === card.dataset.wk); if (!a) return;
    if (t.closest('[data-wdis]')) return dismiss([a.key], redraw);
    if (t.closest('[data-wremix]')) remixDialog({ kind: 'creator', id: a.id, title: a.title, channel: a.channel, outlier: a.outlier, views: a.views, thumb: a.thumb });
  });
  return mount;
}

async function dismiss(keys, redraw) {
  if (!keys.length) return;
  const prev = S.st.watch;
  S.st.watch = { dismissed: [...keys, ...((prev && prev.dismissed) || [])] }; redraw();
  try { const res = await api('POST', '/api/watch/dismiss', { keys }); S.st.watch = res.watch; }
  catch (e) { S.st.watch = prev; redraw(); toastErr(e); }
}

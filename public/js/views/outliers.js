// Outliers: videos that pulled far more views than their channel usually gets.
// A library collected for you, channels you track with your own YouTube key, and a saved swipe file.
import { brand } from '../brand.js';
import { S, bus, emit, refresh, lib, libThumb, ytUrl, remixDialog, toggleSave, isSaved, askAI, runJob, attachJob, Work, plural, connectMine, studyChannel } from '../core.js';
import { studyHTML } from './study.js';
import { api } from '../api.js';
import { esc, fmtN, comma, mult, ago, fmtMonth, fmtDay, debounce, errHTML, toast, toastErr, confirmBox, menu } from '../ui.js';
import { icon } from '../icons.js';
import { drawSearch, bindSearch, findResult, searchCount } from './research.js';
import { openBreakdown, drawBreakdowns, bindBreakdowns, breakdownCount, hasBreakdown } from './breakdown.js';

const enc = encodeURIComponent;
const CATS = ['AI Tools & Agents', 'AI Income', 'Business & Scaling', 'HighLevel', 'SEO & Search', 'Paid Ads', 'Content & YouTube', 'Sales & Clients', 'Funnels & Marketing'];
const SORTS = [['outlier', 'Outlier multiple'], ['views', 'Most views'], ['date', 'Newest'], ['vs_subs', 'Views vs subs']];
const TSORTS = [['outlier', 'Outlier multiple'], ['views', 'Most views'], ['date', 'Newest']];
const TABS = [['tracked', 'Tracked channels'], ['library', 'Library'], ['mine', 'Your channel'], ['search', 'Search YouTube'], ['saved', 'Saved'], ['breakdowns', 'Breakdowns']];
const PAGE = 48;
const median = (a) => { const s = [...a].sort((x, y) => x - y); if (!s.length) return 0; const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

const askText = (x) => `Why did this video pull ${mult(x.outlier)} its channel's typical views? Break down the title, the thumbnail and the angle, then show me how to borrow what worked for my channel.\n\nTitle: "${x.title}"\nChannel: ${x.channel}${x.subs ? ` (${fmtN(x.subs)} subscribers)` : ''}\nViews: ${comma(x.views)}${x.median ? `, typical for the channel: ${comma(x.median)}` : ''}`;

// One video card: thumbnail with its multiple, the numbers, and what to do with it.
function card(x, i, kind, { rank = true } = {}) {
  const url = x.url || ytUrl(x.id);
  const saved = isSaved(kind, x.id);
  const when = x.date ? fmtMonth(x.date) : x.published ? fmtDay(x.published.slice(0, 10), true) : '';
  const vsSubs = x.subs ? mult(x.views / x.subs) : 'Hidden';
  return `<article class="gcard ocard" data-kind="${kind}" data-id="${esc(x.id)}">
    <a class="thumb" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Watch on YouTube: ${esc(x.title)}">
      ${x.thumb ? `<img src="${esc(libThumb(x.thumb))}" alt="" loading="${i < 8 ? 'eager' : 'lazy'}" width="640" height="360">` : `<span class="ph">${icon('play')}</span>`}
      ${x.outlier ? `<span class="badge ${x.outlier >= 10 ? 'red' : ''}">${mult(x.outlier)}</span>` : ''}
      ${x.flag ? `<span class="tl">${esc(x.flag)}</span>` : x.short ? '<span class="tl">Short</span>' : ''}
    </a>
    <div class="rowt"><span>${rank ? '#' + (i + 1) : esc(x.channel || '')}</span><span>${esc(when)}</span></div>
    <h3 class="clamp2"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a></h3>
    ${rank ? `<p class="tagline">${esc(x.channel)}${x.subs != null && x.subs !== '' ? ' · ' + fmtN(x.subs) + ' subscribers' : ''}</p>` : ''}
    ${x.category || x.format ? `<div class="tags">${x.category ? `<span class="pill">${esc(x.category)}</span>` : ''}${x.format ? `<span class="pill line">${esc(x.format)}</span>` : ''}</div>` : ''}
    <div class="gstats"><div><b>${fmtN(x.views)}</b><span>Views</span></div><div><b>${x.median ? fmtN(x.median) : 'n/a'}</b><span>Typical</span></div><div><b>${kind === 'library' || x.subs ? vsSubs : x.likes != null ? fmtN(x.likes) : 'n/a'}</b><span>${kind === 'library' || x.subs ? 'vs subs' : 'Likes'}</span></div></div>
    <div class="oacts"><button type="button" class="btn sm" data-remix>${icon('shuffle')}Remix</button>
      <button type="button" class="btn sm ghost" data-save aria-pressed="${saved}">${icon(saved ? 'bookmarked' : 'bookmark')}${saved ? 'Saved' : 'Save'}</button>
      <button type="button" class="btn sm ghost" data-ask>${icon('chat')}Ask AI</button>
      ${x.short ? '' : `<button type="button" class="btn sm ghost" data-bdown>${icon('outline')}${hasBreakdown(x.id) ? 'Breakdown' : 'Break down'}</button>`}</div>
  </article>`;
}

export const title = (r) => (r.parts[0] === 'search' ? 'Search YouTube' : r.parts[0] === 'tracked' ? 'Tracked channels' : r.parts[0] === 'mine' ? 'Your channel' : r.parts[0] === 'library' ? 'Outlier library' : r.parts[0] === 'saved' ? 'Saved outliers' : r.parts[0] === 'breakdowns' ? 'Breakdowns' : 'Outliers');

export function render(el, r) {
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  const ui = { tab: 'tracked', q: '', cat: 'All', sort: 'outlier', fmt: '', hideAds: true, shown: PAGE, tmin: 2, tsort: 'outlier', tshorts: true, tch: '', tshown: PAGE };
  let data = null; let loadErr = null; let byId = new Map(); let refreshWork = null;

  root.innerHTML = `
    <div class="pagehead"><div><h1>Outliers</h1><p>Videos that pulled at least twice the views their channel usually gets. Study what they did with the title, thumbnail and angle, then remix the ones that fit your channel into ideas.</p></div></div>
    <nav class="tabs" data-tabs aria-label="Outlier lists"></nav>
    <div data-body></div>`;
  const body = root.querySelector('[data-body]');

  const canRead = () => !!(S.st.demo || S.st.channelSource || (S.st.connections && S.st.connections.youtube && S.st.connections.youtube.connected));
  const fromRoute = (rt) => {
    // Tracked channels opens first. Until YouTube can be read there is nothing to track, so the library opens instead.
    // A search from the top bar (?q=) is a library search.
    ui.tab = TABS.some((t) => t[0] === rt.parts[0]) ? rt.parts[0] : rt.q.get('q') != null || !canRead() ? 'library' : 'tracked';
    const q = rt.q.get('q'); if (q != null) { ui.q = q; ui.cat = 'All'; ui.fmt = ''; }
    ui.shown = PAGE;
  };
  fromRoute(r);

  const drawTabs = () => {
    const n = { library: data ? data.length : '', search: searchCount() || '', tracked: (S.st.creators || []).length || '', saved: (S.st.saved || []).length || '', breakdowns: breakdownCount() || '' };
    root.querySelector('[data-tabs]').innerHTML = TABS.map(([k, label]) => `<a href="#outliers/${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${esc(label)}${n[k] ? ` <small>${comma(n[k])}</small>` : ''}</a>`).join('');
  };

  /* ---------- library ---------- */
  const libMatches = (x) => {
    if (ui.hideAds && x.flag) return false;
    if (ui.cat !== 'All' && x.category !== ui.cat) return false;
    if (ui.fmt && x.format !== ui.fmt) return false;
    const q = ui.q.trim().toLowerCase();
    if (!q) return true;
    const hay = (x.title + ' ' + x.channel + ' ' + x.format + ' ' + x.category).toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  };

  const drawLibrary = () => {
    if (loadErr) { body.innerHTML = errHTML(loadErr, () => location.reload()); return; }
    if (!data) { body.innerHTML = '<div class="kpis">' + '<div class="skel" style="height:78px"></div>'.repeat(4) + '</div><div class="vgrid sm" style="margin-top:24px">' + '<div class="skel" style="aspect-ratio:16/9"></div>'.repeat(8) + '</div>'; return; }
    const clean = data.filter((x) => !x.flag);
    const formats = [...new Set(data.map((x) => x.format).filter(Boolean))].sort();
    body.innerHTML = `
      <div class="kpis">
        <div class="kpi"><b>${comma(data.length)}</b><span>Outlier videos</span></div>
        <div class="kpi"><b>${comma(new Set(data.map((x) => x.channel)).size)}</b><span>Channels</span></div>
        <div class="kpi"><b>${fmtN(clean.reduce((a, x) => a + x.views, 0))}</b><span>Total views</span><em>Without likely paid promotion</em></div>
        <div class="kpi"><b>${mult(median(clean.map((x) => x.outlier)))}</b><span>Median multiple</span><em>Views over the channel's typical upload</em></div>
      </div>
      <div class="chips" data-cats style="margin-top:16px"></div>
      <div class="gtools">
        <div class="seg" role="group" aria-label="Sort">${SORTS.map(([k, l]) => `<button type="button" data-sort="${k}" aria-pressed="${ui.sort === k}">${esc(l)}</button>`).join('')}</div>
        <select class="sel" data-fmt aria-label="Format"><option value="">All formats</option>${formats.map((f) => `<option ${ui.fmt === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" data-ads ${ui.hideAds ? 'checked' : ''}> Hide likely paid promotion</label>
        <span class="grow"></span>
        <label class="qsearch">${icon('search')}<input type="search" data-q placeholder="Search titles or channels" aria-label="Search outliers" value="${esc(ui.q)}"></label>
      </div>
      <p class="count" data-count aria-live="polite"></p>
      <div data-grid></div>
      <section class="notes"><h2>How this list was made</h2><ul>
        <li>About 160 business channels across AI, agencies, funnels, sales, SEO, paid ads and content, plus 23 HighLevel channels.</li>
        <li>The outlier multiple is a video's views divided by the median views of the channel's latest uploads. Every video here is at least 2x, with at least 15K views (10K for HighLevel channels).</li>
        <li>YouTube only shows "weeks or months ago" for older uploads, so dates are shown to the month.</li>
        <li>Extreme multiples on tiny channels and "free trial" affiliate titles are marked as possible paid promotion, since their views likely came from ads. They are hidden unless you untick the box.</li>
        <li>Thumbnails and titles belong to their channel owners and are shown here for study. Remix the idea behind a video and never copy the title or thumbnail.</li>
      </ul><p style="margin-top:8px">Data collected Nov 16, 2026. Track your own channels in Tracked channels for live numbers.</p></section>`;
    drawCats(); drawLibGrid();
  };

  const drawCats = () => {
    const base = data.filter((x) => !(ui.hideAds && x.flag));
    const chip = (c, n) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${ui.cat === c}">${esc(c)} <small>${n}</small></button>`;
    body.querySelector('[data-cats]').innerHTML = chip('All', base.length) + CATS.map((c) => [c, base.filter((x) => x.category === c).length]).filter(([, n]) => n).map(([c, n]) => chip(c, n)).join('');
  };

  const drawLibGrid = () => {
    const list = data.filter(libMatches);
    const k = ui.sort;
    list.sort((a, b) => (k === 'date' ? b.date.localeCompare(a.date) || b.outlier - a.outlier : (b[k] || 0) - (a[k] || 0)));
    body.querySelector('[data-count]').textContent = `${comma(list.length)} of ${plural(data.length, 'video')}${ui.cat !== 'All' ? ' in ' + ui.cat : ''}`;
    const g = body.querySelector('[data-grid]');
    if (!list.length) {
      g.innerHTML = `<div class="empty">${icon('search')}<h3>No videos match</h3><p>Try fewer words, another category or all formats.</p><button type="button" class="btn" data-clear>Clear the filters</button></div>`;
      return;
    }
    g.innerHTML = `<div class="vgrid sm">${list.slice(0, ui.shown).map((x, i) => card(x, i, 'library')).join('')}</div>`
      + (list.length > ui.shown ? `<div class="row" style="justify-content:center;margin-top:28px"><button type="button" class="btn" data-more>Show more (${comma(list.length - ui.shown)} left)</button></div>` : '');
  };

  /* ---------- tracked channels ---------- */
  const ytOn = canRead;
  const creatorVideos = () => {
    const out = [];
    for (const c of S.st.creators || []) for (const v of c.videos || []) out.push({ ...v, channel: c.title, channelId: c.id, subs: c.subs, median: v.short ? c.medianShort : c.median, kind: 'creator' });
    return out;
  };

  const chRow = (c, mine = false) => `<div class="chrow" data-ch="${esc(c.id || c.channelId)}">
      <span class="av" data-fb="${esc((c.title || '?')[0])}">${c.thumb ? `<img src="${esc(c.thumb)}" alt="" loading="lazy">` : esc((c.title || '?')[0])}</span>
      <div class="grow"><b>${esc(c.title)}</b><span class="meta">${[c.handle, c.subs != null ? fmtN(c.subs) + ' subscribers' : 'Subscribers hidden', c.median ? 'typical video ' + fmtN(c.median) + ' views' : '', c.refreshedAt ? 'updated ' + ago(c.refreshedAt) : ''].filter(Boolean).map(esc).join(' · ')}</span></div>
      ${c.demo && !c.handle ? '' : `<a class="ibtn" href="https://www.youtube.com/${c.handle ? esc(c.handle) : 'channel/' + esc(c.id || c.channelId)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(c.title)} on YouTube" title="Open on YouTube">${icon('ext')}</a>`}
      <button type="button" class="ibtn" ${mine ? 'data-mymore' : 'data-chmore'} aria-label="More for ${esc(c.title)}">${icon('more')}</button></div>`;

  const drawTracked = () => {
    const st = S.st;
    if (!ytOn()) {
      body.innerHTML = `<div class="callout red"><span class="ico">${icon('youtube')}</span><div class="grow"><h3>Connect YouTube to track channels</h3><p>A free YouTube Data API key lets ${brand.name} read any public channel: your own, and the creators you want to learn from. Every new upload gets scored against that channel's typical views, so you see outliers the week they happen.</p></div><a class="btn primary" href="#connections/youtube">Add a YouTube key</a></div>
        <ul class="tips" style="margin-top:16px"><li>It takes about two minutes in Google Cloud. Connections walks you through it.</li><li>An Apify token works too, with no Google Cloud setup. Apify bills per video read, so the YouTube key is the cheaper choice for channels you refresh often.</li><li>Your key is kept in this app\'s Cloud storage and is only used to read public channel data.</li></ul>`;
      return;
    }
    const vids = creatorVideos();
    const chans = st.creators || [];
    // How many outliers each channel has at the chosen multiple, shown next to its name.
    const hits = {}; for (const v of vids) if (v.outlier >= ui.tmin && !(ui.tshorts && v.short)) hits[v.channelId] = (hits[v.channelId] || 0) + 1;
    // On a wide screen the list is always open beside the videos. On a narrow one it folds away above them.
    const open = ui.sideOpen != null ? ui.sideOpen : innerWidth > 1100 || !chans.length;
    const side = `<details class="trkside panel" data-trkside ${open ? 'open' : ''}>
        <summary><span class="grow"><b>Channels you track</b> <small>${chans.length}</small></span>${icon('chevD')}</summary>
        <form class="addch" data-addch><input class="in" name="q" placeholder="Link or @handle" aria-label="Channel link, @handle or a link to one of their videos" required><button class="btn primary" aria-label="Track this channel">${icon('plus')}Track</button></form>
        <p class="meta">Creators in your niche or one step ahead of you. Up to 40.</p>
        <div data-rwork></div>
        ${chans.length ? `<div class="chlist sm">${chans.map((c) => `<div class="chrow sm ${ui.tch === c.id ? 'on' : ''}" data-ch="${esc(c.id)}">
            <button type="button" class="chpick" data-chpick aria-pressed="${ui.tch === c.id}" title="${ui.tch === c.id ? 'Show all channels' : 'Show only ' + esc(c.title)}">
              <span class="av" data-fb="${esc((c.title || '?')[0])}">${c.thumb ? `<img src="${esc(c.thumb)}" alt="" loading="lazy">` : esc((c.title || '?')[0])}</span>
              <span class="grow"><b>${esc(c.title)}</b><span class="meta">${[c.subs != null ? fmtN(c.subs) + ' subs' : '', c.median ? fmtN(c.median) + ' typical' : ''].filter(Boolean).map(esc).join(' · ')}</span></span>
              ${hits[c.id] ? `<span class="pill" title="${plural(hits[c.id], 'outlier')} at ${ui.tmin}x or more">${hits[c.id]}</span>` : ''}</button>
            <button type="button" class="ibtn sm" data-chmore aria-label="More for ${esc(c.title)}">${icon('more')}</button></div>`).join('')}</div>
          <button type="button" class="btn sm" data-refreshall style="margin-top:12px">${icon('refresh')}Refresh all</button>` : ''}
      </details>`;
    body.innerHTML = `<div class="trk">
      <section class="trkmain">${chans.length ? `<div class="sechead" style="margin-top:4px"><h2 class="sec">Outliers from the channels you track</h2><p>Uploads that beat their own channel's typical views.</p></div>
        <div class="gtools">
          <div class="seg" role="group" aria-label="Sort">${TSORTS.map(([k, l]) => `<button type="button" data-tsort="${k}" aria-pressed="${ui.tsort === k}">${esc(l)}</button>`).join('')}</div>
          <select class="sel" data-tmin aria-label="Smallest multiple">${[1.5, 2, 3, 5, 10].map((m) => `<option value="${m}" ${ui.tmin === m ? 'selected' : ''}>${m}x or more</option>`).join('')}</select>
          <select class="sel" data-tch aria-label="Channel"><option value="">All channels</option>${chans.map((c) => `<option value="${esc(c.id)}" ${ui.tch === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select>
          <label class="check"><input type="checkbox" data-tshorts ${ui.tshorts ? 'checked' : ''}> Hide Shorts</label>
        </div><div data-tgrid></div>`
    : `<div class="empty panel">${icon('trending')}<h3>Track a channel to see its outliers</h3><p>Add a creator in your niche, or one step ahead of you. Every upload is scored against that channel's typical views, so the ones that took off show up here.</p></div>`}</section>
      ${side}</div>`;
    if (refreshWork && !refreshWork.done) refreshWork.mount(body.querySelector('[data-rwork]'));
    if (chans.length) drawTGrid(vids);
  };

  /* ---------- your own channel ---------- */
  const drawMineTab = () => {
    if (!ytOn()) {
      body.innerHTML = `<div class="callout red"><span class="ico">${icon('youtube')}</span><div class="grow"><h3>Connect YouTube to read your channel</h3><p>A free YouTube Data API key or an Apify token lets ${brand.name} read your uploads, score each one against your typical views and study your niche and topics.</p></div><a class="btn primary" href="#connections/youtube">Add a YouTube key</a></div>`;
      return;
    }
    const mine = S.st.channel;
    body.innerHTML = `
      <section><div class="sechead" style="margin-top:4px"><h2 class="sec">Your channel</h2><p>Your own uploads, scored against your typical views. The AI reads these too, so ideas lean on what already works for you.</p></div>
        <div data-mine>${mine ? chRow(mine, true) : `<form class="addch" data-addmine><input class="in" name="q" placeholder="Your channel link or @handle" aria-label="Your channel link or @handle" required><button class="btn primary">Connect my channel</button></form>`}</div>
</section>
      ${mine ? `<section data-studybox>${studyHTML()}</section><section><div data-mygrid style="margin-top:28px"></div></section>` : ''}`;
    if (mine) drawMine();
  };

  const drawMine = () => {
    const g = body.querySelector('[data-mygrid]'); if (!g) return;
    const vs = (S.st.channel.videos || []).filter((v) => !v.short).map((v) => ({ ...v, channel: S.st.channel.title, subs: S.st.channel.subs, median: S.st.channel.median, kind: 'mine' })).sort((a, b) => b.outlier - a.outlier).slice(0, 8);
    g.innerHTML = vs.length ? `<h3 class="flabel" style="margin-bottom:10px">Your best recent videos</h3><div class="vgrid sm">${vs.map((v, i) => card(v, i, 'mine', { rank: false })).join('')}</div>` : '<p class="meta">No long videos found on the channel yet.</p>';
  };

  const drawTGrid = (vids = creatorVideos()) => {
    const g = body.querySelector('[data-tgrid]'); if (!g) return;
    let list = vids.filter((v) => v.outlier >= ui.tmin && !(ui.tshorts && v.short) && (!ui.tch || v.channelId === ui.tch));
    const k = ui.tsort;
    list.sort((a, b) => (k === 'date' ? String(b.published).localeCompare(String(a.published)) : (b[k] || 0) - (a[k] || 0)));
    if (!list.length) {
      g.innerHTML = `<div class="empty sm">${icon('trending')}<h3>No outliers at ${ui.tmin}x yet</h3><p>Lower the smallest multiple, show Shorts, or track a few more channels.</p></div>`;
      return;
    }
    g.innerHTML = `<p class="count">${plural(list.length, 'video')}</p><div class="vgrid sm">${list.slice(0, ui.tshown).map((v, i) => card(v, i, 'creator', { rank: false })).join('')}</div>`
      + (list.length > ui.tshown ? `<div class="row" style="justify-content:center;margin-top:28px"><button type="button" class="btn" data-tmore>Show more (${comma(list.length - ui.tshown)} left)</button></div>` : '');
  };

  /* ---------- saved ---------- */
  const drawSaved = () => {
    const list = [...(S.st.saved || [])].sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (!list.length) {
      body.innerHTML = `<div class="empty">${icon('bookmark')}<h3>Nothing saved yet</h3><p>Press Save on any outlier to keep it here. Saved videos make a swipe file for titles and thumbnails, and the AI can remix them later.</p><a class="btn" href="#outliers/library">Browse the library</a></div>`;
      return;
    }
    body.innerHTML = `<p class="count">${plural(list.length, 'saved video')}. The newest first.</p><div class="vgrid sm">${list.map((x, i) => card({ ...x, date: '', median: (byId.get(x.id) || {}).median || 0, subs: (byId.get(x.id) || {}).subs, flag: '' }, i, x.kind, { rank: false })).join('')}</div>`;
  };

  const draw = () => { drawTabs(); if (ui.tab === 'search') drawSearch(body, card); else if (ui.tab === 'tracked') drawTracked(); else if (ui.tab === 'mine') drawMineTab(); else if (ui.tab === 'saved') drawSaved(); else if (ui.tab === 'breakdowns') drawBreakdowns(body); else drawLibrary(); };

  /* ---------- finding a video from a card ---------- */
  const itemOf = (cardEl) => {
    const kind = cardEl.dataset.kind; const id = cardEl.dataset.id;
    if (kind === 'library') { const x = byId.get(id); return x && { ...x, kind }; }
    if (kind === 'search') { const x = findResult(id); return x && { ...x, kind }; }
    if (kind === 'creator') { const v = creatorVideos().find((y) => y.id === id); return v && { ...v, kind }; }
    if (kind === 'mine') { const v = ((S.st.channel && S.st.channel.videos) || []).find((y) => y.id === id); return v && { ...v, channel: S.st.channel.title, subs: S.st.channel.subs, median: S.st.channel.median, kind }; }
    const s = (S.st.saved || []).find((y) => y.kind === kind && y.id === id);
    return s && { ...s };
  };
  const saveItem = (x) => ({ kind: x.kind, id: x.id, title: x.title, channel: x.channel, thumb: x.thumb ? libThumb(x.thumb) : '', url: x.url || ytUrl(x.id), outlier: x.outlier, views: x.views });

  /* ---------- tracking: add, refresh, remove ---------- */
  async function addChannel(form, mine) {
    const input = form.querySelector('input').value.trim(); if (!input) return;
    const btn = form.querySelector('button'); btn.classList.add('busy');
    const was = btn.innerHTML; btn.innerHTML = '<span class="spin sm"></span>Reading the channel';
    try {
      if (mine) { const res = await connectMine(input); toast(`Connected ${res.channel.title}.${res.studyNeeded ? ' Studying your niche, topics and performance now.' : ' Ideas now read your own numbers too.'}`); }
      else {
        const res = await api('POST', '/api/creators', { input });
        const L = S.st.creators; const i = L.findIndex((c) => c.id === res.creator.id);
        if (i >= 0) { L[i] = res.creator; toast(`${res.creator.title} was already tracked, so its numbers were refreshed.`); } else { L.unshift(res.creator); toast(`Tracking ${res.creator.title}.`); }
      }
      emit('counts'); draw();
    } catch (e) {
      btn.classList.remove('busy'); btn.innerHTML = was;
      toastErr(e, () => addChannel(form, mine));
    }
  }

  async function refreshOne(id, mine) {
    toast('Reading the latest uploads.');
    try {
      if (mine) { const res = await api('POST', '/api/youtube/channel', { input: 'https://www.youtube.com/channel/' + S.st.channel.channelId }); S.st.channel = res.channel; }
      else { const res = await api('POST', '/api/creators/' + enc(id) + '/refresh'); const L = S.st.creators; const i = L.findIndex((c) => c.id === id); if (i >= 0) L[i] = res.creator; }
      toast('Updated.'); draw();
    } catch (e) { toastErr(e, () => refreshOne(id, mine)); }
  }

  function refreshAll(jobId) {
    if (refreshWork && !refreshWork.done) return;
    const holder = { done: false, w: null, mount(slot) { if (this.w && slot) { this.w.el = slot; this.w.render(); } } };
    refreshWork = holder;
    holder.w = new Work(body.querySelector('[data-rwork]'), { title: 'Refreshing tracked channels', note: 'Each channel takes a few seconds. You can leave this page.' });
    const h = { work: holder.w, label: 'Refreshing tracked channels' };
    (jobId ? attachJob(jobId, h) : runJob('/api/creators/refresh-all', {}, h)).then(async (res) => {
      holder.done = true;
      try { await refresh(); } catch { /* the old list stays on screen */ }
      if (res && res.refreshed != null) toast(res.failed && res.failed.length ? `Refreshed ${plural(res.refreshed, 'channel')}. These did not update: ${res.failed.join(', ')}. Try them again from their menu.` : `Refreshed ${plural(res.refreshed, 'channel')}.`);
      if (ui.tab === 'tracked') draw();
    }).catch((e) => {
      holder.done = true;
      const slot = body.querySelector('[data-rwork]');
      if (ui.tab === 'tracked' && slot) { holder.w.el = slot; holder.w.fail(e, () => refreshAll()); } else toastErr(e, () => refreshAll());
    });
  }
  // A refresh started before a reload keeps running on the server, so pick it up again.
  const running = (S.st.jobs || []).find((j) => j.name === 'creators');

  /* ---------- events ---------- */
  bindSearch(root, body, card, () => drawTabs());
  bindBreakdowns(root, () => draw());
  root.addEventListener('click', async (e) => {
    const t = e.target;
    const c = t.closest('.ocard');
    if (c && t.closest('[data-remix]')) { const x = itemOf(c); if (x) remixDialog({ kind: x.kind, id: x.id, title: x.title, channel: x.channel, outlier: x.outlier, views: x.views, thumb: x.thumb }); return; }
    if (c && t.closest('[data-save]')) {
      const x = itemOf(c); if (!x) return;
      if (await toggleSave(saveItem(x))) { if (ui.tab === 'saved') drawSaved(); else { const b = t.closest('[data-save]'); const on = isSaved(x.kind, x.id); b.setAttribute('aria-pressed', on); b.innerHTML = icon(on ? 'bookmarked' : 'bookmark') + (on ? 'Saved' : 'Save'); } drawTabs(); }
      return;
    }
    if (c && t.closest('[data-bdown]')) { const x = itemOf(c); if (x) openBreakdown(x, () => draw()); return; }
    if (c && t.closest('[data-ask]')) { const x = itemOf(c); if (x) askAI(askText(x), { outliers: false }); return; }
    const cat = t.closest('[data-cat]'); if (cat) { ui.cat = cat.dataset.cat; ui.shown = PAGE; drawCats(); drawLibGrid(); return; }
    const so = t.closest('[data-sort]'); if (so) { ui.sort = so.dataset.sort; ui.shown = PAGE; body.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', b === so)); drawLibGrid(); return; }
    const ts = t.closest('[data-tsort]'); if (ts) { ui.tsort = ts.dataset.tsort; ui.tshown = PAGE; body.querySelectorAll('[data-tsort]').forEach((b) => b.setAttribute('aria-pressed', b === ts)); drawTGrid(); return; }
    if (t.closest('[data-more]')) { ui.shown += PAGE; drawLibGrid(); return; }
    if (t.closest('[data-tmore]')) { ui.tshown += PAGE; drawTGrid(); return; }
    if (t.closest('[data-clear]')) { ui.q = ''; ui.cat = 'All'; ui.fmt = ''; ui.hideAds = true; drawLibrary(); return; }
    // Beside the videos the list stays open; it only folds on a narrow screen.
    if (t.closest('[data-trkside] > summary') && innerWidth > 1100) { e.preventDefault(); return; }
    if (t.closest('[data-refreshall]')) { refreshAll(); return; }
    const pickCh = t.closest('[data-chpick]');
    if (pickCh) { const id = pickCh.closest('[data-ch]').dataset.ch; ui.tch = ui.tch === id ? '' : id; ui.tshown = PAGE; drawTracked(); return; }
    const more = t.closest('[data-chmore],[data-mymore]');
    if (more) {
      const mine = more.hasAttribute('data-mymore');
      const id = more.closest('[data-ch]').dataset.ch;
      const ch = mine ? S.st.channel : S.st.creators.find((x) => x.id === id);
      menu(more, [
        { label: 'Refresh numbers', icon: 'refresh', onClick: () => refreshOne(id, mine) },
        !mine && { label: ui.tch === id ? 'Show all channels' : 'Show only this channel', icon: 'list', onClick: () => { ui.tch = ui.tch === id ? '' : id; ui.tshown = PAGE; drawTracked(); } },
        !mine && ch && { label: 'Open on YouTube', icon: 'ext', onClick: () => window.open('https://www.youtube.com/' + (ch.handle || 'channel/' + id), '_blank', 'noopener') },
        { label: mine ? 'Disconnect my channel' : 'Stop tracking', icon: 'trash', danger: true, onClick: async () => {
          if (!(await confirmBox(mine ? 'Disconnect your channel?' : `Stop tracking ${ch ? ch.title : 'this channel'}?`, mine ? `${brand.name} forgets your channel numbers. Ideas you already have stay.` : 'Its videos leave this page. Ideas built on them stay in Ideas.', { ok: mine ? 'Disconnect' : 'Stop tracking', danger: true }))) return;
          try {
            if (mine) { await api('DELETE', '/api/youtube/channel'); S.st.channel = null; S.st.study = null; }
            else { await api('DELETE', '/api/creators/' + enc(id)); S.st.creators = S.st.creators.filter((x) => x.id !== id); if (ui.tch === id) ui.tch = ''; }
            emit('counts'); draw();
          } catch (er) { toastErr(er); }
        } },
      ].filter(Boolean));
    }
  });
  root.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.matches('[data-addmine]')) { e.preventDefault(); addChannel(f, true); }
    if (f.matches('[data-addch]')) { e.preventDefault(); addChannel(f, false); }
  });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-fmt]')) { ui.fmt = t.value; ui.shown = PAGE; drawLibGrid(); }
    else if (t.matches('[data-ads]')) { ui.hideAds = t.checked; ui.shown = PAGE; drawCats(); drawLibGrid(); }
    else if (t.matches('[data-tmin]')) { ui.tmin = Number(t.value); ui.tshown = PAGE; drawTracked(); }
    else if (t.matches('[data-tch]')) { ui.tch = t.value; ui.tshown = PAGE; drawTracked(); }
    else if (t.matches('[data-tshorts]')) { ui.tshorts = t.checked; ui.tshown = PAGE; drawTracked(); }
  });
  const search = debounce(() => { ui.shown = PAGE; drawLibGrid(); }, 120);
  root.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { ui.q = e.target.value; search(); } });

  const onState = () => { if (ui.tab === 'search' || ui.tab === 'library') drawTabs(); else draw(); };
  bus.addEventListener('state', onState);
  bus.addEventListener('refreshed', onState);
  // The study paints itself while it runs and when it lands, without redrawing the rest of the page.
  const onStudy = () => { const b = root.querySelector('[data-studybox]'); if (b && ui.tab === 'mine') b.innerHTML = studyHTML(); else if (ui.tab === 'mine') draw(); };
  // Remember whether the channel list was folded, so redraws do not reopen it.
  root.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('[data-trkside]')) ui.sideOpen = e.target.open; }, true);
  const onStudyClick = (e) => { if (e.target.closest('[data-study]')) studyChannel({ quiet: true }); };
  bus.addEventListener('study', onStudy); bus.addEventListener('channel', onState); root.addEventListener('click', onStudyClick);

  draw();
  if (running) refreshAll(running.id);
  lib('outliers').then((d) => { data = d.map((x) => ({ ...x, vs_subs: x.subs ? x.views / x.subs : 0 })); byId = new Map(data.map((x) => [x.id, x])); draw(); })
    .catch((e) => { loadErr = e; draw(); });

  render.update = (rt) => { const prev = ui.tab; fromRoute(rt); draw(); if (prev !== ui.tab) window.scrollTo(0, 0); };
  return () => { render.update = null; bus.removeEventListener('state', onState); bus.removeEventListener('refreshed', onState); bus.removeEventListener('study', onStudy); bus.removeEventListener('channel', onState); root.removeEventListener('click', onStudyClick); };
}

export function update(r) { if (!render.update) return false; render.update(r); return true; }

// YouTube OS: the shell (top bar, sidebar, search, create menu), the router and the lock screen.
import { brand } from './brand.js';
import { api, UNRESOLVED, setLockedHandler, useDemo, inDemo } from './api.js';
import { S, bus, emit, refresh, go, lib, STAGE, slotOf, startIdeas, moreIdeasDialog, newVideoDialog, newIdeaDialog } from './core.js';
import { esc, $, $$, toast, toastErr, menu, closeMenu, errHTML, debounce, confirmBox } from './ui.js';
import { icon, LOGO, WORDMARK } from './icons.js';

const VIEWS = {
  today: () => import('./views/today.js'),
  ideas: () => import('./views/ideas.js'),
  videos: () => import('./views/videos.js'),
  video: () => import('./views/video.js'),
  chat: () => import('./views/chat.js'),
  optimize: () => import('./views/optimize.js'),
  outliers: () => import('./views/outliers.js'),
  offers: () => import('./views/offers.js'),
  educators: () => import('./views/educators.js'),
  setup: () => import('./views/setup.js'),
  dna: () => import('./views/dna.js'),
  connections: () => import('./views/connections.js'),
  settings: () => import('./views/settings.js'),
};
const NAV = [
  ['today', 'today', 'Today'], ['ideas', 'bulb', 'Ideas'], ['videos', 'board', 'Content'], ['optimize', 'target', 'Optimize'], ['chat', 'chat', 'AI Chat'],
  '-', 'Research',
  ['outliers', 'trending', 'Outliers'], ['offers', 'tag', 'Offers'], ['educators', 'school', 'Educators'], ['setup', 'camera', 'YouTube setup', 'Setup'],
  '-', 'You',
  ['dna', 'dna', 'Channel DNA', 'DNA'], ['connections', 'plug', 'Connections', 'Connect'], ['settings', 'gear', 'Settings'],
];
const THEME_URL = new URLSearchParams(location.search).get('theme');

/* ---------- boot ---------- */
async function boot() {
  if (UNRESOLVED) return fatal('This copy is not linked to its server', `${brand.name} needs its server to save your work. Open the app from the address it was published at.`);
  setLockedHandler(() => { if (!inDemo() && !document.body.classList.contains('locked')) lockScreen(); });
  shell();
  window.addEventListener('hashchange', route);
  if (wantsDemo()) await openDemo();
  try {
    await refresh();
  } catch (e) {
    if (e.code === 'locked') return;
    $('#boot')?.remove();
    $('#main').innerHTML = `<div class="page narrow" style="padding-top:32px">${errHTML(e, () => location.reload())}</div>`;
    return;
  }
  applyTheme();
  if (!inDemo()) firstRun();
  route();
  attachRunning();
}

/* ---------- the one-click demo ---------- */
// A sample channel that runs only in this browser (demo.js). The server is asked one thing, whether the demo is
// switched on, and then hears nothing more until the visitor leaves the demo.
const DEMO_FLAG = 'channel-os-demo-on';
const wantsDemo = () => { if (/^#demo(\/|$)/.test(location.hash)) return true; try { return localStorage.getItem(DEMO_FLAG) === '1'; } catch { return false; } };
async function openDemo() {
  let info = null;
  try { info = await api('GET', '/api/auth'); } catch { /* offline: the demo still runs, it never needs the server */ }
  const mod = await import('./demo.js');
  if (info && info.demo === false) { mod.turnOff(); if (/^#demo/.test(location.hash)) history.replaceState(null, '', '#today'); return false; }
  await mod.turnOn();
  useDemo(mod);
  if (!location.hash || /^#(demo|lock)(\/|$)/.test(location.hash)) history.replaceState(null, '', '#today');
  demoChrome();
  return true;
}
function demoChrome() {
  const on = inDemo();
  document.body.classList.toggle('demo', on);
  const pill = $('#demopill');
  if (on && !pill) {
    $('.top-r')?.insertAdjacentHTML('afterbegin', `<button type="button" class="demo-pill" id="demopill" aria-haspopup="menu" aria-label="Demo options" title="You are in the demo">Demo</button>`);
    $('#demopill').onclick = (e) => menu(e.currentTarget, demoItems(true));
  } else if (!on && pill) pill.remove();
}
const demoItems = (head) => [
  ...(head ? [{ head: 'Demo: a sample channel in this browser' }] : []),
  { label: 'Start the demo over', icon: 'refresh', onClick: demoOver },
  { label: 'Leave the demo', icon: 'logout', onClick: demoLeave },
];
let lastHash = '#today';
const restoreHash = () => history.replaceState(null, '', lastHash || '#today');
async function demoOver() {
  const ok = await confirmBox('Start the demo over?', 'The sample channel goes back to how it started, and anything you changed in it is cleared.', { ok: 'Start over' });
  if (!ok) return restoreHash();
  const mod = await import('./demo.js');
  await mod.startOver();
  S.jobs.clear(); S.ideasRun = null;
  history.replaceState(null, '', '#today');
  location.reload();
}
async function demoLeave() {
  const ok = await confirmBox('Leave the demo?', 'The sample channel and anything you changed in it are cleared from this browser. You can open a fresh demo from the sign-in screen any time.', { ok: 'Leave the demo' });
  if (!ok) return restoreHash();
  const mod = await import('./demo.js');
  mod.turnOff(); useDemo(null);
  S.jobs.clear(); S.ideasRun = null;
  history.replaceState(null, '', '#today');
  location.reload();
}
// From the sign-in screen: straight into the demo, without a reload.
async function enterDemo() {
  if (!(await openDemo())) throw Object.assign(new Error('The demo is switched off for this app. Sign in with the account email and password.'), { fix: null });
  try { await refresh(); } catch (e) { const mod = await import('./demo.js'); mod.turnOff(); useDemo(null); demoChrome(); throw e; }
  document.body.classList.remove('locked');
  applyTheme();
  history.replaceState(null, '', '#today');
  route(); attachRunning();
}

function fatal(title, text) {
  document.body.innerHTML = `<div class="fatal"><div class="logo">${WORDMARK}</div><h1>${esc(title)}</h1><p class="muted">${esc(text)}</p></div>`;
}

// Sets the timezone from the browser the first time, so daily ideas arrive in the morning.
async function firstRun() {
  const s = S.st.settings;
  if (s.onboarded) return;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  try { const r = await api('PATCH', '/api/settings', { tz: tz || s.tz, onboarded: true }); S.st.settings = r.settings; } catch { /* keeps the default */ }
}

// Picks up AI work that was already running on the server, for example today's ideas.
function attachRunning() {
  const j = (S.st.jobs || []).find((x) => x.name === 'ideas');
  if (j) startIdeas({}, j.id);
}

function applyTheme() {
  const t = THEME_URL === 'dark' || THEME_URL === 'light' ? THEME_URL : S.st.settings.theme || 'light';
  document.documentElement.dataset.theme = t;
  if (t !== THEME_URL) { try { localStorage.setItem('channel-os-theme', t); } catch { /* private mode */ } } // so the lock screen matches next time
  $('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? brand.colors.themeColorDark : brand.colors.themeColor);
  const b = $('#theme'); if (b) { b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon'); b.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); b.title = b.getAttribute('aria-label'); }
}

/* ---------- shell ---------- */
function shell() {
  document.body.innerHTML = `
  <div class="rail" id="rail">
    <div class="rail-top">
      <a class="logo" href="#today" aria-label="${brand.name}, go to Today">${WORDMARK}</a>
      <button type="button" class="ibtn" id="burger" aria-label="Show or hide the menu" title="Show or hide the menu">${icon('sidebar')}</button>
    </div>
    <nav class="side" id="side" aria-label="Main"></nav>
    <div class="rail-foot">
      <button type="button" class="acct" id="me" aria-label="Your account and settings" aria-haspopup="menu"><span class="avatar" id="av" data-av>${(brand.name || 'Y').trim().charAt(0).toUpperCase()}</span><span class="acct-t"><b data-acctname>Your channel</b><small>Account and settings</small></span>${icon('more')}</button>
    </div>
  </div>
  <header class="topbar">
    <div class="top-l">
      <a class="logo" href="#today" aria-label="${brand.name}, go to Today">${WORDMARK}</a>
    </div>
    <div class="top-title" id="ptitle" aria-hidden="true"></div>
    <div class="search" id="search" role="search">
      <button type="button" class="ibtn show-sm" id="sback" aria-label="Close search">${icon('back')}</button>
      <input id="q" type="search" placeholder="Search" autocomplete="off" spellcheck="false" aria-label="Search videos, ideas, chats, outliers, offers and educators" aria-controls="sres">
      <kbd>/</kbd>
      <button type="button" class="go" aria-label="Search" tabindex="-1">${icon('search')}</button>
      <div class="sresults" id="sres" hidden></div>
    </div>
    <div class="top-r">
      <button type="button" class="ibtn show-sm" id="sopen" aria-label="Search">${icon('search')}</button>
      <button type="button" class="ibtn" id="jobs" aria-label="AI work in progress" title="AI work in progress" hidden>${icon('sparkle')}<span class="dot"></span></button>
      <button type="button" class="ibtn" id="theme" aria-label="Switch theme">${icon('moon')}</button>
      <button type="button" class="create-btn" id="create" aria-haspopup="menu">${icon('plus')}<span>Create</span></button>
      <button type="button" class="ibtn" id="me2" aria-label="Your account and settings" aria-haspopup="menu"><span class="avatar" data-av>${(brand.name || 'Y').trim().charAt(0).toUpperCase()}</span></button>
    </div>
  </header>
  <div class="scrim" id="scrim" hidden></div>
  <main class="main" id="main" tabindex="-1"><div class="page" style="padding-top:24px"><div class="skel" style="height:36px;width:260px"></div></div></main>
  <nav class="bnav" aria-label="Main">
    <a href="#today" data-v="today">${icon('today')}<span>Today</span></a>
    <a href="#videos" data-v="videos">${icon('board')}<span>Content</span></a>
    <button type="button" class="plus" id="bcreate" aria-label="Create">${icon('plus')}</button>
    <a href="#chat" data-v="chat">${icon('chat')}<span>AI Chat</span></a>
    <button type="button" id="bmore">${icon('menu')}<span>More</span></button>
  </nav>`;
  sideNav();
  $('#burger').onclick = toggleMenu;
  $('#bmore').onclick = () => document.body.classList.add('drawer') || ($('#scrim').hidden = false);
  $('#scrim').onclick = closeDrawer;
  $('#theme').onclick = toggleTheme;
  $('#create').onclick = (e) => createMenu(e.currentTarget);
  $('#bcreate').onclick = (e) => createMenu(e.currentTarget);
  $('#me').onclick = (e) => accountMenu(e.currentTarget);
  $('#me2').onclick = (e) => accountMenu(e.currentTarget);
  $('#jobs').onclick = (e) => jobsMenu(e.currentTarget);
  search();
  bus.addEventListener('jobs', paintJobs);
  bus.addEventListener('ideas-run', paintJobs);
  bus.addEventListener('state', () => { sideNav(); paintJobs(); avatar(); });
  bus.addEventListener('counts', () => { sideNav(); avatar(); });
  bus.addEventListener('theme', applyTheme);
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !typing(e.target) && !$('.dlg-wrap') && !$('.prompter')) { e.preventDefault(); openSearch(); }
    if (e.key === 'Escape' && document.body.classList.contains('drawer')) closeDrawer();
  });
  // Pictures from YouTube that fail to load: a channel picture shows its letter, anything else leaves its grey box.
  document.addEventListener('error', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLImageElement) || t.closest('[data-av]')) return;
    const fb = t.parentElement && t.parentElement.dataset.fb;
    if (fb) t.parentElement.textContent = fb; else t.classList.add('broken');
  }, true);
  // Widening the window past the drawer size puts the full side menu back and lifts the dimmed layer.
  window.addEventListener('resize', debounce(() => { if (innerWidth > 1100 && document.body.classList.contains('drawer')) closeDrawer(); }, 150));
  window.addEventListener('ytos:retry', () => refresh().then(() => route()).catch((e) => toastErr(e)));
  // AI work runs while this tab is open, so closing it mid-run asks first.
  window.addEventListener('beforeunload', (e) => { if (S.jobs.size || (S.ideasRun && !S.ideasRun.done)) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.st && Date.now() - S.loadedAt > 60000 && !document.body.classList.contains('locked')) {
      refresh().then(() => emit('refreshed')).catch(() => {});
    }
  });
}
const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

function sideNav() {
  const st = S.st;
  const counts = {};
  if (st) {
    counts.ideas = st.ideas.filter((i) => i.status === 'new' && i.day === st.today).length || '';
    counts.videos = st.videos.filter((v) => v.stage !== 'published').length || '';
    const iv = st.interview || {};
    if (!st.profile) counts.dna = Object.keys(iv.cards || {}).length >= (st.interviewMin || 3) ? 'Build' : Object.keys(iv.cards || {}).length ? 'Resume' : 'Start';
    if (!st.ai.connected) counts.connections = 'Set up';
  }
  const cur = (S.view && S.view.name) || '';
  const live = (S.ideasRun && !S.ideasRun.done) || S.jobs.size;
  $('#side').innerHTML = NAV.map((n) => {
    if (n === '-') return '<hr>';
    if (typeof n === 'string') return `<h3>${esc(n)}</h3>`;
    const [k, ic, label, short] = n;
    const on = cur === k || (k === 'videos' && cur === 'video');
    const badge = k === 'today' && live ? '<span class="livedot" title="AI is working"></span>' : counts[k] ? `<span class="n">${esc(counts[k])}</span>` : '';
    return `<a class="item" href="#${k}" ${on ? 'aria-current="page"' : ''}>${icon(ic)}<span class="full">${esc(label)}</span><span class="short">${esc(short || label)}</span>${badge}</a>`;
  }).join('') + '<div class="foot-sp"></div>' + (inDemo() ? '<div class="foot"><b>Demo channel</b>Changes stay in this browser until you leave the demo.</div>' : '<div class="foot"><b>Your work is saved</b>It lives in this app\'s Cloud storage. Export it any time in Settings.</div>');
  $$('.bnav [data-v]').forEach((a) => { if (a.dataset.v === cur || (a.dataset.v === 'videos' && cur === 'video')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}

function avatar() {
  const s = S.st && S.st.settings; const p = S.st && S.st.profile;
  const name = (s && s.name) || (p && p.channel_name) || '';
  const letter = (name.trim()[0] || 'Y').toUpperCase();
  const img = S.st && S.st.channel && S.st.channel.thumb;
  $$('[data-acctname]').forEach((b) => { b.textContent = name.trim() || 'Your channel'; });
  // A channel picture that fails to load falls back to the first letter and is not asked for again.
  $$('[data-av]').forEach((el) => {
    if (img && el.dataset.bad !== img) {
      if (el.dataset.img === img && el.querySelector('img')) return;
      el.dataset.img = img;
      el.innerHTML = `<img src="${esc(img)}" alt="">`;
      el.querySelector('img').addEventListener('error', () => { el.dataset.bad = img; el.dataset.img = ''; avatar(); }, { once: true });
      return;
    }
    el.dataset.img = '';
    el.textContent = letter;
  });
}

function toggleMenu() {
  if (innerWidth > 1100) document.body.classList.toggle('mini');
  else if (document.body.classList.contains('drawer')) closeDrawer();
  else { document.body.classList.add('drawer'); $('#scrim').hidden = false; }
}
function closeDrawer() { document.body.classList.remove('drawer'); $('#scrim').hidden = true; }

async function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  S.st.settings.theme = next;
  applyTheme();
  try { await api('PATCH', '/api/settings', { theme: next }); } catch (e) { toastErr(e); }
}

function createMenu(anchor) {
  menu(anchor, [
    { label: 'New video', icon: 'film', onClick: newVideoDialog },
    { label: 'New idea', icon: 'bulb', onClick: newIdeaDialog },
    { label: 'Get new ideas', icon: 'sparkle', onClick: moreIdeasDialog },
    '-',
    { label: 'Ask AI', icon: 'chat', onClick: () => go('#chat/new') },
    { label: 'Remix an outlier', icon: 'shuffle', onClick: () => go('#outliers/library') },
  ]);
}

function accountMenu(anchor) {
  const s = S.st.settings;
  const items = [
    { head: s.name || (S.st.profile && S.st.profile.channel_name) || 'Your channel' },
    { label: 'Channel DNA', icon: 'dna', href: '#dna' },
    { label: 'Connections', icon: 'plug', href: '#connections' },
    { label: 'Settings', icon: 'gear', href: '#settings' },
    { label: document.documentElement.dataset.theme === 'dark' ? 'Light theme' : 'Dark theme', icon: document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', onClick: toggleTheme },
  ];
  if (inDemo()) items.push('-', ...demoItems(false));
  else items.push('-', { label: 'Sign out', icon: 'logout', onClick: async () => { try { await api('POST', '/api/auth/logout'); } catch { /* sign out on this screen anyway */ } lockScreen(); } });
  menu(anchor, items);
}

/* ---------- AI work indicator ---------- */
function runningJobs() {
  const list = [...S.jobs.values()].map((j) => ({ id: j.id, label: j.label, status: j.status }));
  const r = S.ideasRun;
  if (r && !r.done && r.jobId && !list.some((x) => x.id === r.jobId)) list.push({ id: r.jobId, label: r.label, status: r.steps[r.steps.length - 1] || '' });
  return list;
}
function paintJobs() {
  const n = runningJobs().length;
  const b = $('#jobs'); if (!b) return;
  b.hidden = !n;
  b.setAttribute('aria-label', n ? `${n} AI ${n === 1 ? 'task' : 'tasks'} running` : 'No AI work running');
  b.title = b.getAttribute('aria-label');
  sideNav();
}
function jobsMenu(anchor) {
  const list = runningJobs();
  if (!list.length) return;
  menu(anchor, [{ head: 'AI work in progress' }, ...list.map((j) => ({ label: `Stop: ${j.label}${j.status ? ' (' + j.status.slice(0, 60) + ')' : ''}`, icon: 'stop', onClick: async () => { try { await api('POST', '/api/ai/stop', { job: j.id }); toast('Stopping.'); } catch (e) { toastErr(e); } } }))]);
}

/* ---------- search ---------- */
function search() {
  const box = $('#search'); const q = $('#q'); const res = $('#sres');
  let items = []; let sel = -1;
  const close = () => { res.hidden = true; sel = -1; };
  $('#sopen').onclick = openSearch;
  $('#sback').onclick = () => { box.classList.remove('open'); close(); };
  box.querySelector('.go').onclick = () => { if (items[0]) pick(Math.max(0, sel)); else q.focus(); };
  const run = debounce(async () => {
    const t = q.value.trim().toLowerCase();
    if (!t) { close(); return; }
    const words = t.split(/\s+/);
    const hit = (s) => { const h = String(s || '').toLowerCase(); return words.every((w) => h.includes(w)); };
    const groups = [];
    const st = S.st;
    const vids = st.videos.filter((v) => hit(v.title + ' ' + v.angle)).slice(0, 5).map((v) => ({ href: '#video/' + v.id, text: v.title || 'Untitled video', meta: STAGE[v.stage] }));
    if (vids.length) groups.push(['Your videos', vids]);
    const ideas = st.ideas.filter((i) => hit(i.title + ' ' + i.hook)).slice(0, 5).map((i) => ({ href: '#ideas/' + (i.status === 'dismissed' ? 'passed' : i.status === 'added' ? 'added' : i.status === 'saved' ? 'saved' : 'new') + '?q=' + encodeURIComponent(i.title.slice(0, 60)), text: i.title, meta: 'Idea' }));
    if (ideas.length) groups.push(['Ideas', ideas]);
    const chats = st.chats.filter((c) => hit(c.title)).slice(0, 4).map((c) => ({ href: '#chat/' + c.id, text: c.title, meta: 'Chat' }));
    if (chats.length) groups.push(['AI Chat', chats]);
    try {
      const [o, f, e] = await Promise.all([lib('outliers'), lib('offers'), lib('educators')]);
      if (q.value.trim().toLowerCase() !== t) return;
      const ol = o.filter((x) => hit(x.title + ' ' + x.channel)).slice(0, 5).map((x) => ({ href: '#outliers/library?q=' + encodeURIComponent(x.title.slice(0, 50)), text: x.title, meta: x.channel }));
      if (ol.length) groups.push(['Outliers', ol]);
      const of = f.filter((x) => hit(x.n + ' ' + x.promise)).slice(0, 4).map((x) => ({ href: '#offers?q=' + encodeURIComponent(x.n.slice(0, 50)), text: x.n, meta: x.type }));
      if (of.length) groups.push(['Offers', of]);
      const ed = e.filter((x) => hit(x.name + ' ' + x.owner)).slice(0, 4).map((x) => ({ href: '#educators?q=' + encodeURIComponent(x.name.slice(0, 50)), text: x.name, meta: x.cat }));
      if (ed.length) groups.push(['Educators', ed]);
    } catch { /* libraries offline: local results still show */ }
    items = groups.flatMap((g) => g[1]); sel = -1;
    res.innerHTML = groups.length
      ? groups.map(([h, list]) => `<h4>${esc(h)}</h4>` + list.map((it) => `<a href="${esc(it.href)}" data-i="${items.indexOf(it)}"><span>${esc(it.text)}</span><small>${esc(it.meta || '')}</small></a>`).join('')).join('')
      : `<p>Nothing matches "${esc(q.value.trim())}". Try fewer words.</p>`;
    res.hidden = false;
  }, 120);
  const pick = (i) => { const it = items[i]; if (!it) return; close(); q.value = ''; box.classList.remove('open'); q.blur(); go(it.href); };
  q.addEventListener('input', run);
  q.addEventListener('focus', () => { lib('outliers').catch(() => {}); if (q.value.trim()) run(); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return; e.preventDefault();
      sel = e.key === 'ArrowDown' ? (sel + 1) % items.length : (sel - 1 + items.length) % items.length;
      $$('a', res).forEach((a) => a.classList.toggle('on', +a.dataset.i === sel));
      $(`a[data-i="${sel}"]`, res)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') { e.preventDefault(); if (items.length) pick(Math.max(0, sel)); }
    else if (e.key === 'Escape') { close(); q.blur(); box.classList.remove('open'); }
  });
  res.addEventListener('click', (e) => { const a = e.target.closest('a[data-i]'); if (!a) return; e.preventDefault(); pick(+a.dataset.i); });
  document.addEventListener('mousedown', (e) => { if (!box.contains(e.target)) close(); });
}
function openSearch() { const box = $('#search'); box.classList.add('open'); $('#q').focus(); }

/* ---------- router ---------- */
let cur = null; let cleanup = null; let token = 0;
function parse() {
  const raw = location.hash.slice(1) || 'today';
  const [path, query] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  return { name: parts[0] || 'today', parts: parts.slice(1), q: new URLSearchParams(query || ''), raw };
}
async function route() {
  const r = parse();
  if (r.name === 'demo') return demoRoute(r);
  if (document.body.classList.contains('locked') || !S.st) return;
  closeMenu(); closeDrawer();
  if (r.name === 'lock') return inDemo() ? demoLeave() : lockScreen();
  if (!VIEWS[r.name]) { location.replace('#today'); return; }
  lastHash = location.hash || '#today';
  const my = ++token;
  if (cur && cur.name === r.name && cur.mod.update) {
    try { if (cur.mod.update(r) !== false) { S.view = r; cur.r = r; sideNav(); return; } } catch (e) { console.error(e); }
  }
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  const changed = !cur || cur.name !== r.name;
  S.view = r; sideNav();
  const main = $('#main');
  try {
    const mod = await VIEWS[r.name]();
    if (my !== token) return;
    main.innerHTML = '';
    cur = { name: r.name, mod, r };
    const off = (await mod.render(main, r)) || null;
    if (my !== token) { if (off) { try { off(); } catch (e) { console.error(e); } } return; }
    cleanup = off;
    const t = mod.title ? mod.title(r) : null;
    document.title = t ? `${t} · ${brand.name}` : brand.name;
    const pt = $('#ptitle'); if (pt) pt.textContent = r.name === 'video' ? 'Content' : t || '';
  } catch (e) {
    console.error(e);
    if (my !== token) return;
    cur = null;
    main.innerHTML = `<div class="page narrow" style="padding-top:32px">${errHTML(e.message && /import|module|fetch/i.test(e.message) ? { message: 'This page did not load. Check your connection, then reload.', fix: { label: 'Reload', href: null } } : e, () => location.reload())}</div>`;
  }
  if (changed) window.scrollTo(0, 0);
}
bus.addEventListener('route', route);
// #demo opens the demo in one click. Inside the demo, #demo/over starts it over.
async function demoRoute(r) {
  closeMenu(); closeDrawer();
  if (inDemo()) { if (r.parts[0] === 'over') return demoOver(); return location.replace('#today'); }
  if (document.body.classList.contains('locked')) { try { await enterDemo(); } catch (e) { toastErr(e); } return; }
  // Signed in: the demo opens in place of the account until you leave it. A reload keeps the two apart.
  if (S.jobs.size || (S.ideasRun && !S.ideasRun.done)) { restoreHash(); toast('AI work is still running. Let it finish or stop it, then open the demo.'); return; }
  location.reload();
}

/* ---------- sign in and sign up: everyone gets their own private account ---------- */
const EMAIL_KEY = 'channel-os-email';
const dayKey = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// The left side of the sign-in screen: a sample week printed the way Today prints Up next.
function listings() {
  const rows = [
    [0, '18:00', 'What I changed after 100 videos', 'scheduled', 'ready to go live'],
    [1, '', 'A week of videos in one afternoon', 'filming', '2 of 3 done'],
    [3, '', 'Five mistakes from my first year', 'script', 'first draft'],
    [5, '', 'How I plan a month of videos', 'outline', 'hooks picked'],
    [8, '', 'Reading the comments on my worst video', 'idea', 'from an outlier'],
  ];
  return rows.map(([n, time, title, stage, note]) => {
    const sl = slotOf(time ? { publishAt: `${dayKey(n)}T${time}`, stage } : { due: dayKey(n), stage }, dayKey(0));
    return `<li class="${n === 0 ? 'on' : ''}"><span class="slot"><b>${esc(sl.day)}</b><small>${esc(sl.note)}</small></span><span class="what"><b>${esc(title)}</b><small><i class="stage-dot" style="background:var(--s-${stage})"></i>${esc(STAGE[stage])} · ${esc(note)}</small></span></li>`;
  }).join('');
}
async function lockScreen(note, mode) {
  document.body.classList.add('locked');
  if (cleanup) { try { cleanup(); } catch { /* ignore */ } cleanup = null; } cur = null;
  if (!$('#main')) shell();
  $('#boot')?.remove();
  let saved = ''; try { saved = localStorage.getItem(EMAIL_KEY) || ''; } catch { /* private mode */ }
  const setup = mode ? mode === 'signup' : !saved;
  document.title = (setup ? 'Create your account' : 'Sign in') + ' · ' + brand.name;
  let info;
  try { info = await api('GET', '/api/auth'); }
  catch (e) { $('#main').innerHTML = `<div class="lock"><section class="lock-form"><div class="box"><div class="mark">${LOGO}</div><h1>${brand.name} cannot open yet</h1>${errHTML(e, () => location.reload())}</div></section></div>`; return; }
  const lead = setup
    ? 'Create your free account. Your channel, ideas, scripts and keys stay private to you.'
    : 'Welcome back. Sign in to pick up where you left off.';
  $('#main').innerHTML = `<div class="lock">
    <aside class="lock-art" aria-hidden="true">
      <div class="logo">${WORDMARK}</div>
      <div class="guide"><p class="kicker">Up next</p><ol>${listings()}</ol></div>
      <p class="foot">${esc(brand.tagline)}</p>
    </aside>
    <section class="lock-form">
      <div class="box">
        <div class="mark">${LOGO}</div>
        <h1>${setup ? 'Create your account' : 'Sign in to ' + brand.name}</h1>
        <p class="lead">${esc(lead)}</p>
        <form novalidate>
          <div class="field"><label class="flabel" for="lk-email">Email</label><input class="in" type="email" id="lk-email" name="email" autocomplete="${setup ? 'email' : 'username'}" inputmode="email" spellcheck="false" autocapitalize="off" value="${setup ? '' : esc(saved)}" required></div>
          <div class="field"><label class="flabel" for="lk-pass">Password</label><div class="pw"><input class="in" type="password" id="lk-pass" name="password" autocomplete="${setup ? 'new-password' : 'current-password'}" minlength="8" maxlength="72" required><button type="button" class="ibtn" data-show="lk-pass" aria-label="Show password" aria-pressed="false">${icon('eye')}</button></div>${setup ? '<em>At least 8 characters.</em>' : ''}</div>
          <button class="btn primary" type="submit">${setup ? 'Create account' : 'Sign in'}</button>
        </form>
        <div id="lockerr" aria-live="polite"></div>
        <p class="tip">${setup ? 'Already have an account?' : 'New to ' + brand.name + '?'} <button type="button" class="lnk" id="lkswitch">${setup ? 'Sign in' : 'Create an account'}</button></p>
        ${info.demo ? `<div class="or" role="separator"><span>or</span></div>
        <button type="button" class="btn demo-btn" id="trydemo">${icon('play')}Try the demo</button>
        <p class="tip">A sample channel with ideas, scripts and a full board. It runs only in this browser.</p>` : ''}
      </div>
    </section>
  </div>`;
  const f = $('.lock form');
  const el = (n) => f.elements[n];
  (setup || !saved ? el('email') : el('password')).focus();
  f.querySelectorAll('[data-show]').forEach((b) => {
    b.onclick = () => {
      const inp = document.getElementById(b.dataset.show); const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      b.innerHTML = icon(show ? 'eyeOff' : 'eye'); b.setAttribute('aria-pressed', String(show));
      b.setAttribute('aria-label', (show ? 'Hide ' : 'Show ') + b.getAttribute('aria-label').replace(/^(Show|Hide) /, ''));
      inp.focus();
    };
  });
  const box = $('#lockerr');
  const say = (er, field) => {
    box.innerHTML = errHTML({ message: er && er.message, fix: er && er.fix && er.fix.href ? er.fix : null });
    f.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
    if (field && el(field)) { el(field).setAttribute('aria-invalid', 'true'); el(field).focus(); }
  };
  if (note) box.innerHTML = `<p class="note">${esc(note)}</p>`;
  $('#lkswitch').onclick = () => lockScreen(null, setup ? 'signin' : 'signup');
  const td = $('#trydemo');
  if (td) td.onclick = async () => {
    td.classList.add('busy'); td.disabled = true;
    try { await enterDemo(); } catch (er) { td.classList.remove('busy'); td.disabled = false; say(er); }
  };
  const FIELD = { email: 'email', empty: 'email', short: 'password', long: 'password', weak: 'password', taken: 'email', wrong: 'password' };
  const remember = (email) => { try { localStorage.setItem(EMAIL_KEY, email.toLowerCase()); } catch { /* private mode */ } };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const email = el('email').value.trim(); const password = el('password').value;
    if (!email) return say({ message: 'Enter your email.' }, 'email');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return say({ message: 'That email does not look right. Check it for a missing @ or dot.' }, 'email');
    if (!password) return say({ message: 'Enter your password.' }, 'password');
    if (setup && password.length < 8) return say({ message: 'Use at least 8 characters for your password.' }, 'password');
    const btn = f.querySelector('button[type=submit]'); btn.classList.add('busy'); btn.disabled = true;
    const done = () => { btn.classList.remove('busy'); btn.disabled = false; };
    let res;
    try {
      res = await api('POST', setup ? '/api/auth/setup' : '/api/auth', { email, password });
    } catch (er) {
      done();
      if (er.code === 'taken' && setup) { remember(email); return lockScreen('That email already has an account. Sign in with its password.', 'signin'); }
      return say(er, FIELD[er.code]);
    }
    remember(email);
    if (res && res.confirm) { done(); return lockScreen(`Almost there: we sent a confirmation link to ${email}. Open it, then sign in here.`, 'signin'); }
    try { await refresh(); } catch (er) {
      done();
      if (er.code === 'locked') return say({ message: `Your email and password are right, but this browser did not keep the sign-in. That can happen inside a preview frame. Open ${brand.name} in its own tab and sign in there.`, fix: { label: 'Open in a new tab', href: location.href.split('#')[0] } });
      return say(er);
    }
    document.body.classList.remove('locked');
    applyTheme();
    if (location.hash === '#lock' || !location.hash) location.hash = '#today';
    window.removeEventListener('hashchange', route); window.addEventListener('hashchange', route);
    route(); attachRunning(); firstRun();
  };
}

boot();

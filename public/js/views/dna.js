// Channel DNA: twelve cards about the channel and the business, and the profile the AI builds from them.
// Every idea, title, thumbnail and script in YouTube OS reads this profile.
import { S, bus, emit, go, runJob, attachJob, Work, plural } from '../core.js';
import { api } from '../api.js';
import { esc, debounce, errHTML, toast, toastErr, confirmBox, download, autosize, fmtDay, menu, slug } from '../ui.js';
import { icon } from '../icons.js';

const SECS = [
  { h: 'Channel', p: 'What the channel is and the promise it makes.', f: [['channel_name', 'Channel name', 'input'], ['one_liner', 'One-line description', 'input', 'Who you help do what, in one sentence.'], ['niche', 'Niche', 'textarea'], ['promise', 'The promise', 'textarea', 'What a viewer gets from watching.']] },
  { h: 'Your viewer', p: 'The one person every video is for.', f: [['audience.who', 'Who they are', 'textarea'], ['audience.stage', 'Where they are now', 'input'], ['audience.pains', 'Problems', 'list'], ['audience.desires', 'What they want', 'list'], ['audience.objections', 'What holds them back', 'list']] },
  { h: 'What videos lead to', p: 'Lead magnets, products, programs, services and links. Ideas, scripts and calls to action point at these.', f: [['offers', 'Offers', 'offers']] },
  { h: 'Content', p: 'Recurring themes, formats and the words that define your niche.', f: [['pillars', 'Content pillars', 'pillars'], ['formats', 'Formats', 'list'], ['keywords', 'Keywords and topics', 'list']] },
  { h: 'Proof and stories', p: 'Only what you are happy to say on camera. Scripts leave placeholders for the rest.', f: [['proof', 'Proof', 'list'], ['stories', 'Stories', 'list']] },
  { h: 'Voice', p: 'How scripts should sound.', f: [['voice.tone', 'Tone', 'input'], ['voice.do', 'Do', 'list'], ['voice.dont', 'Never', 'list'], ['voice.phrases', 'Phrases you say', 'list']] },
  { h: 'Titles and thumbnails', p: 'The packaging style, and what to stay away from.', f: [['titles.style', 'Title style', 'input'], ['titles.avoid', 'Words and styles to avoid', 'list'], ['thumbnails.style', 'Thumbnail style', 'textarea'], ['thumbnails.faces', 'Faces', 'input'], ['thumbnails.colors', 'Colors', 'input']] },
  { h: 'Goals and limits', p: 'Ideas get sized to your time and gear.', f: [['goals', 'Goals', 'list'], ['cadence', 'Upload rhythm', 'input'], ['constraints', 'Limits on time, gear or budget', 'list'], ['off_limits', 'Off limits', 'list', 'Topics the AI should never suggest.']] },
  { h: 'Inspiration', p: 'Channels you admire or compete with.', f: [['inspiration', 'Channels', 'list']] },
  { h: 'Still unknown', p: 'Gaps the AI noticed. Fill them in where they belong, then delete them here.', f: [['gaps', 'Gaps', 'list']] },
];

// Line icons for the cards. The first nine match the 1 Page YouTube Planner.
const CARD_ICON = {
  market: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  bucket: '<path d="M5 8l1.5 11a2 2 0 0 0 2 1.7h7a2 2 0 0 0 2-1.7L19 8"/><ellipse cx="12" cy="8" rx="7" ry="2.5"/>',
  idea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  reference: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3a6.5 6.5 0 0 1 3.5 5.7"/>',
  format: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 9l2.5-5 3.5 5M9 9l2.5-5 3.5 5M15 9l2.5-5 3.5 5"/>',
  topics: '<path d="M3 20h18M5 20V9M10 20V9M14 20V9M19 20V9M3 9l9-5 9 5z"/>',
  transformation: '<path d="M4 12h15M14 6l6 6-6 6"/><circle cx="4" cy="12" r="1.5"/>',
  offers: '<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v7h14v-7M12 9v11M12 9S10.5 4 8 4a2.5 2.5 0 0 0 0 5h4zM12 9s1.5-5 4-5a2.5 2.5 0 0 1 0 5h-4z"/>',
  master: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>',
  viewer: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  proof: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z"/>',
  voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
};

const getP = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setP = (o, path, v) => { const ks = path.split('.'); let a = o; ks.slice(0, -1).forEach((k) => { if (!a[k] || typeof a[k] !== 'object') a[k] = {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };

function dnaMD(p) {
  const L = [`# Channel DNA${p.channel_name ? ': ' + p.channel_name : ''}`];
  for (const s of SECS) {
    const out = [];
    for (const [path, label, kind] of s.f) {
      const v = getP(p, path);
      if (kind === 'offers') (v || []).forEach((o) => out.push(`- ${[o.name, o.type, o.price].filter(Boolean).join(', ')}${o.url ? ` (${o.url})` : ''}${o.cta ? `: ${o.cta}` : ''}`));
      else if (kind === 'pillars') (v || []).forEach((x) => out.push(`- ${x.name}${x.why ? `: ${x.why}` : ''}`));
      else if (kind === 'list') { if (v && v.length) { out.push(`**${label}**`); v.forEach((x) => out.push('- ' + x)); } }
      else if (v) out.push(`**${label}:** ${v}`);
    }
    if (out.length) L.push('', '## ' + s.h, ...out);
  }
  return L.join('\n') + '\n';
}

export const title = () => 'Channel DNA';

export function render(el, r) {
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  let mode = ''; let busy = null; let alive = true;

  const pick = (rt) => {
    const p = rt.parts[0];
    if (p === 'interview' || busy) return 'cards';
    return S.st.profile ? 'profile' : 'cards';
  };

  /* ---------- the cards ---------- */
  const defs = () => S.st.interviewCards || [];
  const fmts = () => S.st.interviewFormats || [];
  const minCards = () => S.st.interviewMin || 3;
  const iv = () => S.st.interview || {};
  const cardVal = (k) => { const ta = root.querySelector(`[data-ck="${k}"]`); return ta ? ta.value : String((iv().cards || {})[k] || ''); };
  const pickedFormats = () => { const box = root.querySelector('[data-fmts]'); return box ? [...box.querySelectorAll('[aria-pressed="true"]')].map((b) => b.dataset.fmt) : iv().formats || []; };
  const filledNow = () => defs().filter(([k]) => cardVal(k).trim() || (k === 'format' && pickedFormats().length)).length;

  const cardHTML = ([k, title, sub, ask]) => {
    const v = (iv().cards || {})[k] || ''; const drafted = !!(iv().drafted || {})[k];
    return `<div class="dcard" data-card="${k}">
      <div class="dhead"><span class="dico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${CARD_ICON[k] || ''}</svg></span><div><h3>${esc(title)}</h3><p>${esc(sub)}</p></div></div>
      ${k === 'format' ? `<div class="dtags" role="group" aria-label="Formats" data-fmts>${fmts().map((f) => `<button type="button" class="chip sm" data-fmt="${esc(f)}" aria-pressed="${(iv().formats || []).includes(f)}">${esc(f)}</button>`).join('')}</div>` : ''}
      <textarea class="in" rows="${k === 'format' ? 2 : 3}" maxlength="1200" data-ck="${k}" placeholder="${esc(ask)}" aria-label="${esc(title)}: ${esc(ask)}">${esc(v)}</textarea>
      <p class="meta dnote" data-dn ${drafted ? '' : 'hidden'}>${icon('sparkle')}Drafted from your channel. Check it, and change anything that is wrong.</p></div>`;
  };

  const paintProg = () => {
    const n = filledNow(); const total = defs().length || 12;
    const p = root.querySelector('[data-prog]'); if (p) p.textContent = `${n} of ${total} filled in`;
    const bar = root.querySelector('[data-pbar]'); if (bar) bar.style.width = Math.round((n / total) * 100) + '%';
    root.querySelectorAll('[data-build]').forEach((b) => { b.disabled = n < minCards() || !!busy; });
    const hint = root.querySelector('[data-bhint]'); if (hint) hint.hidden = n >= minCards();
  };

  function drawCards() {
    const st = S.st; const x = iv();
    if (!x.cardsAt || x.status === 'idle') {
      root.innerHTML = `<div class="pagehead"><div><h1>Channel DNA</h1></div></div><div class="skel" style="height:160px"></div>`;
      api('POST', '/api/interview/start', {}).then((res) => { S.st.interview = res.interview; emit('counts'); if (alive && mode === 'cards') drawCards(); })
        .catch((e) => { if (alive && mode === 'cards') root.innerHTML = `<div class="pagehead"><div><h1>Channel DNA</h1></div></div>` + errHTML(e, drawCards); });
      return;
    }
    const ch = st.channel && (st.channel.videos || []).length ? st.channel : null;
    const noAI = !(st.ai && st.ai.connected);
    const all = defs(); const strategy = all.slice(0, 9); const business = all.slice(9);
    const buildBtn = `<button type="button" class="btn primary" data-build>${icon('dna')}${st.profile ? 'Rebuild my Channel DNA' : 'Build my Channel DNA'}</button>`;
    const fromCh = busy ? ''
      : ch && !x.draftedAt ? `<div class="ivdraft"><div class="grow"><b>Skip the typing</b><p class="meta">The AI reads your ${ch.videos.length > 30 ? '30 latest' : 'last ' + ch.videos.length} videos on ${esc(ch.title)} and drafts the cards it can. Cards you already filled in are left alone.</p></div><button type="button" class="btn" data-analyze>${icon('sparkle')}Fill in from my channel</button></div>`
      : !ch ? `<p class="meta ivnote"><a class="lnk" href="#outliers/mine">Connect your channel</a> and the AI can draft these cards from your videos.</p>` : '';
    root.innerHTML = `<div class="pagehead"><div><h1>Channel DNA</h1><p>${all.length || 'Twelve'} short answers about your channel and the business behind it. One or two lines each is enough, and every card saves as you type.</p>
        <div class="dprog"><div class="meter" aria-hidden="true"><i data-pbar></i></div><span class="meta" data-prog></span><span class="savest" data-csave aria-live="polite"></span></div></div>
      <div class="acts">${st.profile ? `<a class="btn" href="#dna/profile">${icon('dna')}My Channel DNA</a>` : ''}${buildBtn}</div></div>
      ${noAI ? `<div class="callout red" style="margin-bottom:16px"><span class="ico">${icon('plug')}</span><div class="grow"><h3>Connect an AI to build the DNA</h3><p>You can fill in the cards now. Turning them into your Channel DNA needs an AI key, which takes about two minutes to add.</p></div><a class="btn primary" href="#connections">Open Connections</a></div>` : ''}
      <div data-work></div>
      ${fromCh}
      <div class="sechead"><h2 class="sec">Your channel strategy</h2><p>The nine cards of the 1 Page YouTube Planner.</p></div>
      <div class="dcards">${strategy.map(cardHTML).join('')}</div>
      <div class="sechead"><h2 class="sec">Your business</h2><p>Who the channel is for, and why they should listen to you.</p></div>
      <div class="dcards">${business.map(cardHTML).join('')}</div>
      <div class="dfoot"><div>${buildBtn}<p class="meta" data-bhint>Fill in at least ${minCards()} cards to build it. Anything left empty shows up as a gap you can fill in later.</p></div>
        <div class="row wrap">${st.profile ? '' : '<button type="button" class="btn sm ghost" data-manual>Skip the cards and fill in the full profile</button>'}<button type="button" class="btn sm ghost" data-restart>Clear all cards</button></div></div>`;
    root.querySelectorAll('.dcard textarea').forEach((ta) => autosize(ta, 320));
    if (busy && busy.work) { busy.work.el = root.querySelector('[data-work]'); busy.work.render(); }
    paintProg();
  }

  // Each card saves by itself a moment after you stop typing.
  const pending = {}; let fmtDirty = false; let csaveTimer = null;
  const setCSave = (t) => { const n = root.querySelector('[data-csave]'); if (n) n.innerHTML = t; };
  const doSave = async () => {
    const cards = { ...pending }; const sendFmt = fmtDirty;
    if (!Object.keys(cards).length && !sendFmt) return;
    for (const k of Object.keys(pending)) delete pending[k]; fmtDirty = false;
    setCSave('<span class="spin sm"></span>Saving');
    try {
      const res = await api('PUT', '/api/interview/cards', { cards, ...(sendFmt ? { formats: pickedFormats() } : {}) });
      S.st.interview = res.interview; emit('counts');
      setCSave(`${icon('check')}Saved`);
      clearTimeout(csaveTimer); csaveTimer = setTimeout(() => setCSave(''), 2500);
    } catch (e) {
      for (const k of Object.keys(cards)) if (pending[k] === undefined) pending[k] = cards[k];
      fmtDirty = fmtDirty || sendFmt; setCSave('');
      toastErr(e, () => saveCards());
    }
  };
  const saveCards = debounce(doSave, 700);
  const flushCards = async () => { saveCards.cancel(); await doSave(); };

  // Reads the connected channel and drafts the cards it can speak to.
  async function analyze() {
    if (busy) return;
    if (!(S.st.ai && S.st.ai.connected)) { toastErr({ message: 'Reading your channel needs an AI. Connect one in Connections first.', fix: { label: 'Open Connections', href: '#connections' } }); return; }
    await flushCards();
    busy = { kind: 'analyze', work: null };
    drawCards();
    busy.work = new Work(root.querySelector('[data-work]'), { title: 'Reading your channel', note: 'Empty cards are drafted from your videos. Cards you filled in are left alone.' });
    try {
      const res = await runJob('/api/interview/analyze', {}, { work: busy.work, label: 'Reading your channel' });
      S.st.interview = res.interview; busy = null; emit('counts');
      const n = (res.drafted || []).length;
      toast(n ? `Drafted ${plural(n, 'card')} from your channel. Check each one.` : 'Every card the channel could fill was already filled in.');
      if (alive && mode === 'cards') drawCards();
    } catch (e) {
      busy = null;
      if (!alive || mode !== 'cards') { if (e.code !== 'stopped') toastErr(e); return; }
      drawCards();
      if (e.code !== 'stopped') root.querySelector('[data-work]').innerHTML = errHTML(e, () => analyze());
    }
  }

  async function build({ reattach } = {}) {
    if (busy && !reattach) return;
    if (!reattach) await flushCards();
    busy = { kind: 'finish', work: null };
    mode = 'cards';
    drawCards();
    busy.work = new Work(root.querySelector('[data-work]'), { title: 'Building your Channel DNA', note: 'About a minute. You can leave this page; it is saved when done.' });
    root.querySelector('[data-work]').scrollIntoView({ block: 'center' });
    try {
      const res = reattach ? await attachJob(reattach, { work: busy.work }) : await runJob('/api/interview/finish', {}, { work: busy.work, label: 'Building your Channel DNA' });
      S.st.profile = res.profile; S.st.interview = res.interview;
      busy = null; emit('counts');
      toast('Your Channel DNA is ready. New ideas, titles and scripts now build on it.');
      if (alive) go('#dna/profile');
    } catch (e) {
      busy = null;
      if (!alive) { if (e.code !== 'stopped') toastErr(e); return; }
      if (mode === 'cards') { drawCards(); if (e.code !== 'stopped') root.querySelector('[data-work]').innerHTML = errHTML(e, () => build()); }
    }
  }

  /* ---------- profile editor ---------- */
  let saveTimer = null;
  const fieldHTML = ([path, label, kind, hint], p) => {
    const v = getP(p, path);
    const em = hint ? `<em>${esc(hint)}</em>` : '';
    if (kind === 'input') return `<label class="field"><span>${esc(label)}</span><input class="in" data-path="${path}" value="${esc(v || '')}">${em}</label>`;
    if (kind === 'textarea') return `<label class="field"><span>${esc(label)}</span><textarea class="in" rows="2" data-path="${path}">${esc(v || '')}</textarea>${em}</label>`;
    if (kind === 'list') {
      const items = (v || []).length ? v : [''];
      return `<div class="field"><span>${esc(label)}</span><div class="listed" data-list="${path}">${items.map((x) => liHTML(x, label)).join('')}</div>
        <button type="button" class="btn sm ghost" data-add="${path}" data-label="${esc(label)}" style="margin-top:6px">${icon('plus')}Add</button>${em}</div>`;
    }
    if (kind === 'offers') return `<div class="field"><div class="listed" data-rows="offers">${(v || []).map(offerHTML).join('')}</div><button type="button" class="btn sm" data-addrow="offers" style="margin-top:8px">${icon('plus')}Add an offer</button></div>`;
    if (kind === 'pillars') return `<div class="field"><span>${esc(label)}</span><div class="listed" data-rows="pillars">${(v || []).map(pillarHTML).join('')}</div><button type="button" class="btn sm ghost" data-addrow="pillars" style="margin-top:6px">${icon('plus')}Add a pillar</button></div>`;
    return '';
  };
  const liHTML = (x, label) => `<div class="li"><input class="in" value="${esc(x || '')}" aria-label="${esc(label)}"><button type="button" class="ibtn sm" data-rm aria-label="Remove">${icon('x')}</button></div>`;
  const offerHTML = (o = {}) => `<div class="offerrow">
      <label class="field"><span>Name</span><input class="in" data-f="name" value="${esc(o.name || '')}" placeholder="What it is called"></label>
      <label class="field"><span>Type</span><input class="in" data-f="type" value="${esc(o.type || '')}" placeholder="Course, coaching, free guide"></label>
      <label class="field"><span>Price</span><input class="in" data-f="price" value="${esc(o.price || '')}" placeholder="$27, free"></label>
      <label class="field full"><span>Link</span><input class="in" data-f="url" value="${esc(o.url || '')}" placeholder="https://"></label>
      <label class="field full"><span>Call to action</span><input class="in" data-f="cta" value="${esc(o.cta || '')}" placeholder="What viewers should do, in your words"></label>
      <div class="full row" style="justify-content:flex-end"><button type="button" class="btn sm ghost" data-rmrow>${icon('trash')}Remove offer</button></div></div>`;
  const pillarHTML = (x = {}) => `<div class="li pillar"><input class="in" data-f="name" value="${esc(x.name || '')}" placeholder="Pillar" aria-label="Pillar name"><input class="in" data-f="why" value="${esc(x.why || '')}" placeholder="Why it fits your channel" aria-label="Why it fits"><button type="button" class="ibtn sm" data-rmrow aria-label="Remove pillar">${icon('x')}</button></div>`;

  function collect() {
    const p = JSON.parse(JSON.stringify(S.st.profile || {}));
    root.querySelectorAll('[data-path]').forEach((i) => setP(p, i.dataset.path, i.value));
    root.querySelectorAll('[data-list]').forEach((l) => setP(p, l.dataset.list, [...l.querySelectorAll('.li input')].map((x) => x.value.trim()).filter(Boolean)));
    const val = (row, f) => (row.querySelector(`[data-f="${f}"]`) || {}).value || '';
    p.offers = [...root.querySelectorAll('[data-rows="offers"] .offerrow')].map((row) => ({ name: val(row, 'name'), type: val(row, 'type'), price: val(row, 'price'), url: val(row, 'url'), cta: val(row, 'cta') })).filter((o) => o.name.trim() || o.url.trim());
    p.pillars = [...root.querySelectorAll('[data-rows="pillars"] .pillar')].map((row) => ({ name: val(row, 'name'), why: val(row, 'why') })).filter((x) => x.name.trim());
    return p;
  }
  const setSave = (t) => { const el2 = root.querySelector('[data-save]'); if (el2) el2.innerHTML = t; };
  let dirty = false; let shownAt = '';
  const save = debounce(async () => {
    if (!dirty || mode !== 'profile') return;
    dirty = false;
    const body = collect();
    setSave('<span class="spin sm"></span>Saving');
    try {
      const res = await api('PUT', '/api/profile', { profile: body });
      S.st.profile = res.profile; shownAt = res.profile.updatedAt;
      setSave(`${icon('check')}Saved`);
      clearTimeout(saveTimer); saveTimer = setTimeout(() => setSave(''), 2500);
    } catch (e) { dirty = true; setSave(''); toastErr(e, () => { dirty = true; save(); }); }
  }, 700);
  const changed = () => { dirty = true; save(); };
  const flush = () => { if (dirty) save.flush(); };

  function drawProfile() {
    const p = S.st.profile;
    shownAt = p.updatedAt || '';
    const origin = p.source === 'interview' ? `Built from your cards${p.by ? ' with ' + esc(p.by) : ''}` : 'Filled in by hand';
    root.innerHTML = `<div class="pagehead"><div><h1>Channel DNA</h1><p>The profile behind every idea, title, thumbnail and script. Change anything here and it saves as you type.</p>
        <p class="meta" style="margin-top:6px">${origin}${p.updatedAt ? ` · updated ${esc(fmtDay(p.updatedAt.slice(0, 10), true))}` : ''} <span class="savest" data-save aria-live="polite"></span></p></div>
      <div class="acts"><a class="btn" href="#dna/interview">${icon('edit')}Edit my cards</a><button type="button" class="ibtn" data-more aria-label="More">${icon('more')}</button></div></div>
      ${(p.gaps || []).length ? `<div class="callout" style="margin:8px 0 4px"><span class="ico">${icon('info')}</span><div class="grow"><h3>${plural(p.gaps.length, 'gap')} the AI noticed</h3><p>${esc(p.gaps.slice(0, 3).join(' · '))}${p.gaps.length > 3 ? ' · and more' : ''}</p></div><a class="btn sm" href="#dna/profile" data-jump="gaps">See them</a></div>` : ''}
      <form class="dnaform" data-dna autocomplete="off">${SECS.map((s, i) => `<section class="dna-sec" ${i === SECS.length - 1 ? 'data-gaps' : ''}><div><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p></div><div class="opts2">${s.f.map((f) => fieldHTML(f, p)).join('')}</div></section>`).join('')}</form>`;
    root.querySelectorAll('textarea.in').forEach((ta) => autosize(ta, 400));
  }

  /* ---------- drawing and events ---------- */
  function draw() {
    if (mode === 'profile') drawProfile();
    else drawCards();
  }

  root.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-analyze]')) { analyze(); return; }
    const fb = t.closest('[data-fmt]');
    if (fb) { fb.setAttribute('aria-pressed', String(fb.getAttribute('aria-pressed') !== 'true')); fmtDirty = true; saveCards(); paintProg(); return; }
    if (t.closest('[data-manual]')) {
      try { await flushCards(); const res = await api('PUT', '/api/profile', { profile: {} }); S.st.profile = res.profile; emit('counts'); go('#dna/profile'); } catch (er) { toastErr(er); }
      return;
    }
    if (t.closest('[data-build]')) { build(); return; }
    if (t.closest('[data-restart]')) {
      if (!(await confirmBox('Clear all cards?', `Every answer on the cards is removed.${S.st.profile ? ' Your current Channel DNA stays until a new one is built.' : ''}`, { ok: 'Clear the cards', danger: true }))) return;
      try { saveCards.cancel(); for (const k of Object.keys(pending)) delete pending[k]; fmtDirty = false; const res = await api('POST', '/api/interview/start', { fresh: true }); S.st.interview = res.interview; emit('counts'); drawCards(); window.scrollTo(0, 0); } catch (er) { toastErr(er); }
      return;
    }
    const jump = t.closest('[data-jump]'); if (jump) { e.preventDefault(); root.querySelector('[data-gaps]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const more = t.closest('[data-more]');
    if (more) {
      menu(more, [
        { label: 'Download as Markdown', icon: 'download', onClick: () => { flush(); download(`channel-dna${S.st.profile.channel_name ? '-' + slug(S.st.profile.channel_name) : ''}.md`, dnaMD(collect())); } },
        { label: 'Ask AI about my DNA', icon: 'chat', href: '#chat/new' },
        '-',
        { label: 'Delete my DNA', icon: 'trash', danger: true, onClick: async () => {
          if (!(await confirmBox('Delete your Channel DNA?', 'Ideas, titles and scripts stop using it until you build a new one. Your videos and ideas stay.', { ok: 'Delete', danger: true }))) return;
          try { save.cancel(); dirty = false; await api('DELETE', '/api/profile'); S.st.profile = null; emit('counts'); toast('Channel DNA deleted.'); go('#dna'); } catch (er) { toastErr(er); }
        } },
      ]);
      return;
    }
    const add = t.closest('[data-add]');
    if (add) { const list = root.querySelector(`[data-list="${add.dataset.add}"]`); list.insertAdjacentHTML('beforeend', liHTML('', add.dataset.label)); list.lastElementChild.querySelector('input').focus(); return; }
    const addrow = t.closest('[data-addrow]');
    if (addrow) { const box = root.querySelector(`[data-rows="${addrow.dataset.addrow}"]`); box.insertAdjacentHTML('beforeend', addrow.dataset.addrow === 'offers' ? offerHTML() : pillarHTML()); box.lastElementChild.querySelector('input').focus(); return; }
    const rm = t.closest('[data-rm]');
    if (rm) { const list = rm.closest('.listed'); rm.closest('.li').remove(); if (!list.children.length) list.insertAdjacentHTML('beforeend', liHTML('', '')); changed(); return; }
    const rmrow = t.closest('[data-rmrow]');
    if (rmrow) { (rmrow.closest('.offerrow') || rmrow.closest('.pillar')).remove(); changed(); }
  });
  root.addEventListener('input', (e) => {
    const ck = e.target.dataset && e.target.dataset.ck;
    if (ck) {
      pending[ck] = e.target.value; autosize(e.target, 320);
      const note = e.target.closest('.dcard').querySelector('[data-dn]'); if (note) note.hidden = true;
      saveCards(); paintProg(); return;
    }
    if (mode !== 'profile' || !e.target.closest('[data-dna]')) return;
    if (e.target.matches('textarea')) autosize(e.target, 400);
    changed();
  });
  root.addEventListener('keydown', (e) => {
    // Enter in a list item adds the next one, like a notes app.
    const li = e.target.closest && e.target.closest('[data-list] .li');
    if (li && e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      li.insertAdjacentHTML('afterend', liHTML('', e.target.getAttribute('aria-label') || ''));
      li.nextElementSibling.querySelector('input').focus();
    }
  });
  root.addEventListener('submit', (e) => {
    if (e.target.matches('[data-dna]')) e.preventDefault();
  });

  const onState = () => {
    if (busy || !alive) return;
    if (mode === 'profile') {
      if (!S.st.profile) { mode = pick({ parts: [] }); draw(); return; }
      // Changed somewhere else (an import, another tab): show it, unless there are unsaved edits here.
      if (!dirty && S.st.profile.updatedAt !== shownAt && !root.contains(document.activeElement)) drawProfile();
      return;
    }
    // The cards hold what is being typed, so they are only redrawn when nobody is typing in them.
    if (root.contains(document.activeElement) && document.activeElement.matches('textarea')) return;
    if (Object.keys(pending).length || fmtDirty) return;
    draw();
  };
  bus.addEventListener('state', onState);
  bus.addEventListener('refreshed', onState);

  mode = pick(r);
  // Work started before a reload keeps running on the server, so pick it up again.
  const job = (S.st.jobs || []).find((j) => j.name === 'dna');
  if (job) { mode = 'cards'; build({ reattach: job.id }); }
  else draw();

  render.update = (rt) => {
    const m = pick(rt);
    if (m === 'profile' && mode === 'profile') return;
    if (mode === 'profile') flush();
    mode = m; draw(); window.scrollTo(0, 0);
  };
  return () => { alive = false; render.update = null; flush(); flushCards(); clearTimeout(saveTimer); clearTimeout(csaveTimer); bus.removeEventListener('state', onState); bus.removeEventListener('refreshed', onState); };
}

export function update(r) { if (!render.update) return false; render.update(r); return true; }

// One video from idea to published: overview, outline, script, titles, thumbnails and publishing.
// Edits save as you type. AI work keeps going while you use other pages, and lands back here when it is done.
import { brand } from '../brand.js';
import { S, bus, emit, STAGE, STAGES, PILLARS, video, setVideo, go, Work, runJob, attachJob, askAI, libThumb, pickedThumb, autoCheck } from '../core.js'; import { tabShots } from './shots.js';
import { api, media, BASE, inDemo } from '../api.js';
import { md } from '../md.js';
import { esc, debounce, fmtN, comma, mult, ago, fmtDay, words, mins, errHTML, toast, toastErr, modal, confirmBox, promptBox, menu, copy, download, slug, readFile, shrinkImage } from '../ui.js';
import { icon } from '../icons.js';

const enc = encodeURIComponent;
const TABS = [['overview', 'Overview'], ['outline', 'Outline'], ['script', 'Script'], ['shots', 'Shot list'], ['titles', 'Titles'], ['thumbs', 'Thumbnails'], ['publish', 'Publish']];
const TABKEYS = TABS.map((t) => t[0]);
const FORMATS = ['Tutorial', 'List', 'Case study', 'Story', 'Comparison', 'Myth busting', 'Reaction', 'Challenge', 'Build with me', 'Behind the scenes', 'Interview', 'Q and A'];
// The tallest a text field grows before it scrolls. High enough that only a pasted wall of text reaches it.
const GROW = 1400;
// Sizes a text field to its text. The border is added back so the last line is never clipped.
const grow = (ta) => { ta.style.height = 'auto'; ta.style.height = Math.min(GROW, ta.scrollHeight + (ta.offsetHeight - ta.clientHeight)) + 'px'; };
const CUT = '[The AI hit its length limit here. Press Continue to finish the script.]';
const LIMIT = { title: 200, angle: 2000, hook: 1500, pillar: 80, format: 80, cta: 500, why: 1500, notes: 20000, outline: 40000, script: 120000, description: 5000, pinned: 800, chapters: 3000 };
const NAME = { outline: 'outline', script: 'script', description: 'description', notes: 'notes', pinned: 'pinned comment', chapters: 'chapters', tags: 'tags', hook: 'hook' };
const GO = { outline: 'outline', script: 'script', titles: 'titles', thumbs: 'thumbs', publish: 'description' };
const STRS = ['title', 'stage', 'angle', 'hook', 'pillar', 'format', 'cta', 'why', 'notes', 'outline', 'script', 'description', 'pinned', 'chapters', 'due', 'publishAt', 'publishedUrl'];
const META = ['versions', 'updatedAt', 'order', 'publishedAt', 'createdAt'];
const SOFT = ['stage', 'titles', 'hooks', 'thumbs', 'shots', 'tags', 'checklist', 'sources', 'length', 'due', 'publishAt', 'publishedUrl'];
const RUN_FIELDS = { outline: ['outline'], script: ['outline', 'script'], hooks: ['hooks'], titles: ['titles'], thumbs: ['thumbs'], description: ['description', 'tags', 'pinned', 'chapters'], draw: ['thumbs'], shots: ['shots'], score: ['potential'] };

const PRESETS = {
  outline: [
    ['Tighter', 'Make the outline tighter. Cut weak or repeated points and keep only the beats that earn their place.'],
    ['Stronger hook', 'Rewrite the hook section so the first 10 seconds confirm the title, show the payoff and open a loop.'],
    ['More open loops', 'Add open loops between the sections so viewers want to keep watching, and pay each one off later.'],
    ['Add stories and examples', 'Add a concrete story, example or proof point to every main section. Use placeholders like [YOUR STORY: ...] where my own story is needed.'],
    ['Simpler for beginners', 'Make it easier for a beginner to follow. Define terms, add a quick setup step and remove jargon.'],
  ],
  script: [
    ['Tighter and shorter', 'Make the script about 20 percent shorter. Cut filler, repetition and slow setups, and keep every key point.'],
    ['Simpler words', 'Rewrite it in simpler spoken words. Short sentences and plain language a 12 year old would follow.'],
    ['More energy', 'Give it more energy and pace: punchier lines, stronger verbs and quicker transitions, with no hype words.'],
    ['More stories and examples', 'Add more stories, examples and specifics. Use placeholders like [YOUR STORY: ...] where my own story is needed.'],
    ['Stronger hook and open loops', 'Rewrite the hook so the first 10 seconds land hard, and add open loops that carry viewers to the end.'],
    ['Match my voice', 'Rewrite it to sound like me, using the voice, phrases and writing rules in my Channel DNA.'],
  ],
};

// Remembered while the app is open: the direction typed for the AI and edit or preview mode.
const DIR = new Map();
const MODE = new Map();

const clip = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '\u2026' : s; };
const wpm = () => (S.st.settings && S.st.settings.wpm) || 150;
const rid = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
const isUrl = (s) => /^https?:\/\/\S+$/i.test(s);
const channelName = () => (S.st.profile && S.st.profile.channel_name) || (S.st.channel && S.st.channel.title) || S.st.settings.channel || S.st.settings.name || 'Your channel';

function norm(v) {
  for (const k of STRS) if (typeof v[k] !== 'string') v[k] = v[k] == null ? '' : String(v[k]);
  for (const k of ['titles', 'thumbs', 'hooks', 'tags', 'sources', 'shots']) if (!Array.isArray(v[k])) v[k] = [];
  if (!v.checklist || typeof v.checklist !== 'object') v.checklist = {};
  if (!v.versions || typeof v.versions !== 'object') v.versions = {};
  if (!v.potential || typeof v.potential !== 'object' || !Array.isArray(v.potential.parts)) v.potential = null;
  if (!STAGES.includes(v.stage)) v.stage = 'idea';
  v.length = Number(v.length) || 10;
  return v;
}

// Chapter times from the script's ## headings, using the same rules as the server.
const spoken = (s) => (String(s || '').replace(/\[[^\]]*\]/g, ' ').replace(/^#+.*$/gm, ' ').match(/[\w'\u2019]+/g) || []).length;
function chapters(script, rate = 150) {
  const secs = []; let cur = null;
  for (const l of String(script || '').split('\n')) {
    const m = l.match(/^#{2,3}\s+(.+)/);
    if (m) { cur = { name: m[1].replace(/\(.*?\)/g, '').replace(/^(chapter|part|section)\s*\d+[:.]\s*/i, '').replace(/[*_`#]/g, '').trim(), words: 0 }; secs.push(cur); continue; }
    if (cur) cur.words += spoken(l);
  }
  if (secs.length < 3) return '';
  let t = 0; const out = [];
  const fmt = (s) => { s = Math.round(s); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0'); };
  secs.forEach((s, i) => {
    const name = i === 0 && /^hook|^intro|^cold open/i.test(s.name) ? 'Intro' : s.name;
    if (!out.length || t - out[out.length - 1].t >= 10) out.push({ t, name });
    t += (s.words / (rate || 150)) * 60;
  });
  if (out.length < 3) return '';
  return out.map((c) => fmt(c.t) + ' ' + clip(c.name, 60)).join('\n');
}

/* ---------- potential score ---------- */
const POT = { topic: 'Topic', title: 'Title', thumbnail: 'Thumbnail concept', hook: 'Hook', fit: 'Channel fit' };
const BAND = { strong: ['Strong', 'green'], promising: ['Promising', 'blue'], average: ['Average', 'amber'], weak: ['Weak', 'red'] };
const flat = (x) => String(x || '').replace(/\s+/g, ' ').trim();
// What changed on the video since it was scored, so an old score never passes as a current one.
function potChanged(v) {
  const was = (v.potential && v.potential.inputs) || {};
  // The saved copy is cut at the field's size limit, so only a copy that long may match as a beginning.
  const same = (a, b, limit) => { a = flat(a); b = flat(b); return a === b || (b.length >= limit - 1 && a.startsWith(b.replace(/\u2026$/, ''))); };
  const out = [];
  if (!same(((v.titles || []).find((t) => t.picked) || {}).text || v.title, was.title, 200)) out.push('title');
  const th = (v.thumbs || []).filter((t) => t.concept && !(t.uploaded && !t.focal && !t.composition));
  const t = th.find((x) => x.picked) || th[0];
  if (!same(t ? t.concept : '', String(was.thumb || '').split(' Focal point: ')[0].split(' Emotion: ')[0].split(' Composition: ')[0], 900)) out.push('thumbnail concept');
  const hook = v.hook || ((v.hooks || []).find((h) => h.picked) || {}).text || '';
  if (hook && !same(hook, was.hook, 1500)) out.push('hook');
  // Scores made before the angle was recorded cannot tell whether it changed, so they stay quiet about it.
  if ('angle' in was && !same(v.angle, was.angle, 2000)) out.push('angle');
  if ('why' in was && !same(v.why, was.why, 1500)) out.push('reason it should work');
  return out;
}
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

export function title(r) { const v = S.st && video(r.parts[0]); return v ? v.title || 'Untitled video' : 'Video'; }

let live = null;
export function update(r) { return live ? live(r) : false; }

/* ---------- AI runs live outside the page, so they survive leaving it ---------- */
const RUNS = new Map();
const slotOf = (x) => (x.task === 'improve' ? x.field || 'script' : x.task === 'draw' ? 'draw:' + x.thumbId : x.task);
function tabOfRun(x) {
  if (x.task === 'improve') return { outline: 'outline', script: 'script', description: 'publish', notes: 'overview' }[x.field] || 'script';
  return { outline: 'outline', script: 'script', hooks: 'overview', titles: 'titles', thumbs: 'thumbs', draw: 'thumbs', description: 'publish', shots: 'shots', score: 'overview' }[x.task] || 'overview';
}
function doneMsg(x) {
  const sv = x.result && x.result.video; const cut = !!(sv && String(sv.script || '').includes(CUT));
  if (x.task === 'outline') return 'The outline is ready';
  if (x.task === 'script') return cut ? 'The script hit the length limit. Press Continue to finish it' : 'The script is ready';
  if (x.task === 'improve') return x.cont ? (cut ? 'More of the script is in. Press Continue again to finish it' : 'The script is finished') : `The new ${NAME[x.field] || 'text'} is in. The old one is in Versions`;
  if (x.task === 'hooks') return 'Five new hooks are ready'; if (x.task === 'shots') return 'The shot list is ready';
  if (x.task === 'titles') return 'New titles are ready';
  if (x.task === 'thumbs') return 'New thumbnail concepts are ready';
  if (x.task === 'description') return 'The description, tags and pinned comment are ready';
  if (x.task === 'draw') return 'The thumbnail is drawn';
  if (x.task === 'score') return `The potential score is in: ${(x.result && x.result.score) || 0} out of 100`;
  return 'Done';
}
function startRun(key, path, body, meta) {
  const run = { key, attached: !!meta.jobId, videoId: meta.videoId, task: meta.task, field: meta.field || '', thumbId: meta.thumbId || '', cont: !!meta.cont, noOutline: !!meta.noOutline, opts: meta.opts || {}, label: meta.label || 'Working', steps: [], t0: Date.now(), chars: 0, text: '', jobId: meta.jobId || null, done: false, error: null, result: null, subs: new Set() };
  RUNS.set(key, run);
  const ping = (kind) => { for (const f of [...run.subs]) { try { f(kind, run); } catch (e) { console.error(e); } } };
  const h = {
    label: run.label,
    start: (ev) => { run.jobId = ev.job; if (ev.label) { run.label = ev.label; if (/^Continuing/.test(ev.label)) run.cont = true; } ping('start'); },
    status: (t) => { if (t && run.steps[run.steps.length - 1] !== t) { run.steps.push(t); ping('status'); } },
    progress: (c) => { run.chars = c; ping('progress'); },
    delta: (t) => { run.text += t; run.chars = run.text.length; ping('delta'); },
  };
  const p = meta.jobId ? attachJob(meta.jobId, h) : runJob(path, body, h);
  p.then((r) => { run.result = r || {}; if (r && r.video && S.st) setVideo(r.video); }, (e) => { run.error = e; })
    .finally(() => {
      run.done = true;
      if (RUNS.get(key) === run) RUNS.delete(key);
      if (S.st && run.jobId) S.st.jobs = (S.st.jobs || []).filter((j) => j.id !== run.jobId);
      ping('done');
      const here = S.view && S.view.name === 'video' && S.view.parts[0] === run.videoId;
      if (here) return;
      if (run.result) {
        const v = S.st && video(run.videoId);
        toast(`${doneMsg(run)}: "${clip((v && v.title) || 'Untitled video', 48)}".`, { action: { label: 'Open', onClick: () => go(`#video/${run.videoId}/${tabOfRun(run)}`) } });
      } else if (run.error && run.error.code !== 'stopped' && run.error.code !== 'gone') toastErr(run.error);
    });
  return run;
}

/* ---------- teleprompter ---------- */
const plainLine = (t) => t.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/(^|\W)\*([^*\s][^*]*)\*/g, '$1$2').replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').replace(/`/g, '');
function openPrompter(text) {
  const saved = (S.st.settings && S.st.settings.prompter) || {};
  const clampN = (x, lo, hi, d) => { x = Number(x); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  let rate = clampN(saved.wpm, 60, 260, Math.min(260, Math.max(60, wpm())));
  let size = clampN(saved.size, 28, 96, 44);
  let mirror = !!saved.mirror; let playing = false;
  const prevFocus = document.activeElement;
  const body = String(text || '').replace(/\r/g, '').split('\n').map((l) => {
    const t = l.trim(); if (!t) return '';
    const h = /^#{1,6}\s+(.*)$/.exec(t); if (h) return `<h2>${esc(h[1].replace(/[*_`]/g, ''))}</h2>`;
    if (/^\[[^\]]*\]$/.test(t)) return `<p class="cue">${esc(t)}</p>`;
    return `<p>${esc(plainLine(t))}</p>`;
  }).join('');
  const el = document.createElement('div');
  el.className = 'prompter' + (mirror ? ' mirror' : '');
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Teleprompter');
  el.innerHTML = `<div class="bar">
      <button type="button" class="btn" data-play>${icon('play')}Play</button>
      <label>Speed <input type="range" min="60" max="260" step="5" value="${rate}" data-speed aria-label="Speed in words a minute"><span data-sv>${rate} wpm</span></label>
      <label>Size <input type="range" min="28" max="96" step="2" value="${size}" data-size aria-label="Text size"></label>
      <button type="button" class="btn" data-mirror aria-pressed="${mirror}">${icon('mirror')}Mirror</button>
      <span class="hint">Space plays and pauses. Arrows nudge. Esc closes.</span>
      <button type="button" class="btn" data-close style="margin-left:auto">${icon('x')}Close</button>
    </div>
    <div class="txt" data-txt style="font-size:${size}px">${body || '<p>The script is empty.</p>'}</div><div class="guide" aria-hidden="true"></div>`;
  document.body.append(el);
  const prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
  const txt = el.querySelector('[data-txt]'); const playB = el.querySelector('[data-play]');
  const total = Math.max(1, words(text));
  let raf = 0; let lastT = 0; let pos = 0;
  // Speed, size and mirror are remembered on the server, so they follow you to any device.
  const persist = debounce(() => {
    const prefs = { wpm: rate, size, mirror };
    if (JSON.stringify(prefs) === JSON.stringify(S.st.settings.prompter || null)) return;
    api('PATCH', '/api/settings', { prompter: prefs }).then((res) => { if (res && res.settings) S.st.settings = res.settings; }).catch(() => { /* only these preferences are lost */ });
  }, 600);
  const step = (t) => {
    if (!playing) return;
    const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0; lastT = t;
    const range = txt.scrollHeight - txt.clientHeight;
    if (Math.abs(txt.scrollTop - pos) > 2) pos = txt.scrollTop;
    pos = Math.min(range, pos + (range / total) * (rate / 60) * dt);
    txt.scrollTop = pos;
    if (pos >= range - 1) { setPlay(false); return; }
    raf = requestAnimationFrame(step);
  };
  function setPlay(on) {
    playing = on; cancelAnimationFrame(raf); lastT = 0; pos = txt.scrollTop;
    playB.innerHTML = on ? `${icon('pause')}Pause` : `${icon('play')}Play`;
    if (on) raf = requestAnimationFrame(step);
  }
  const setSpeed = (x) => { rate = Math.min(260, Math.max(60, Math.round(x / 5) * 5)); el.querySelector('[data-speed]').value = rate; el.querySelector('[data-sv]').textContent = rate + ' wpm'; persist(); };
  const nudge = (d) => { txt.scrollTop += d; pos = txt.scrollTop; };
  playB.onclick = () => setPlay(!playing);
  el.querySelector('[data-speed]').oninput = (e) => setSpeed(Number(e.target.value));
  el.querySelector('[data-size]').oninput = (e) => { const frac = txt.scrollTop / Math.max(1, txt.scrollHeight); size = Number(e.target.value); txt.style.fontSize = size + 'px'; txt.scrollTop = frac * txt.scrollHeight; pos = txt.scrollTop; persist(); };
  el.querySelector('[data-mirror]').onclick = (e) => { mirror = !mirror; el.classList.toggle('mirror', mirror); e.currentTarget.setAttribute('aria-pressed', String(mirror)); persist(); };
  txt.addEventListener('click', () => setPlay(!playing));
  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); if (el.contains(document.activeElement) && document.activeElement !== txt) document.activeElement.blur(); setPlay(!playing); return; }
    if (e.target && e.target.type === 'range') return;
    if (e.key === 'ArrowDown') { e.preventDefault(); nudge(80); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); nudge(-80); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setSpeed(rate + 10); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setSpeed(rate - 10); }
  };
  document.addEventListener('keydown', key, true);
  let closed = false;
  function close() {
    if (closed) return; closed = true;
    setPlay(false); persist.flush();
    document.removeEventListener('keydown', key, true);
    el.remove(); document.body.style.overflow = prevOverflow;
    if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus();
    if (el.onclosed) el.onclosed();
  }
  el.querySelector('[data-close]').onclick = close;
  setTimeout(() => playB.focus(), 30);
  return { close, el };
}

/* ---------- the page ---------- */
export async function render(el, r) {
  const id = r.parts[0];
  if (!id) { location.replace('#videos'); return null; }
  const root = document.createElement('div');
  root.className = 'page vpage';
  el.append(root);
  let base = video(id);
  if (!base) {
    root.innerHTML = '<div class="skel" style="height:36px;width:46%;margin:20px 0 12px"></div><div class="skel" style="height:44px;margin-bottom:16px"></div><div class="skel" style="height:360px"></div>';
    try { base = (await api('GET', '/api/videos/' + enc(id))).video; } catch (e) {
      if (root.isConnected) root.innerHTML = `<div style="padding-top:24px">${errHTML(e.status === 404 ? { message: 'This video is not on your board. It may have been deleted.', fix: { label: 'Open the board', href: '#videos' } } : e, () => go('#video/' + id))}</div>`;
      return null;
    }
    if (!root.isConnected) return null;
    setVideo(base);
  }

  const v = norm(structuredClone(base));
  let tab = TABKEYS.includes(r.parts[1]) ? r.parts[1] : 'overview';
  const dirty = new Set();
  const errs = new Map();
  const offs = [];
  let potNote = null;
  let inflight = null; let saveErr = null; let gone = false; let dead = false; let tabOff = null; let prompter = null;

  root.innerHTML = `
    <div class="vtop"><a href="#videos">${icon('back')}Content</a></div>
    <div class="vhead">
      <div class="t"><textarea class="title" data-title rows="1" maxlength="200" placeholder="Untitled video" aria-label="Video title" spellcheck="true"></textarea>
        <p class="vsub"><span class="saved" data-saved></span><span class="meta" data-sub></span></p></div>
      <div class="row wrap vacts">
        <select class="sel" data-stage aria-label="Stage">${STAGES.map((s) => `<option value="${s}">${STAGE[s]}</option>`).join('')}</select>
        <button type="button" class="btn" data-ask>${icon('chat')}Ask AI</button>
        <button type="button" class="ibtn" data-more aria-label="More actions for this video">${icon('more')}</button>
      </div>
    </div>
    <nav class="tabs vtabs" data-tabs aria-label="Parts of this video"></nav>
    <div data-host></div>`;
  const host = root.querySelector('[data-host]');
  const titleIn = root.querySelector('[data-title]');
  const stageSel = root.querySelector('[data-stage]');
  // The title wraps like a heading: one line on a laptop, two or three on a phone, never cut off.
  const fitTitle = () => { titleIn.style.height = 'auto'; titleIn.style.height = titleIn.scrollHeight + 'px'; };
  const onResize = () => fitTitle();
  window.addEventListener('resize', onResize); offs.push(() => window.removeEventListener('resize', onResize));

  /* ---------- saving ---------- */
  const paintSaved = (st) => {
    const s = root.querySelector('[data-saved]'); if (!s) return;
    if (st === 'saving') s.innerHTML = '<span class="spin sm"></span>Saving';
    else if (st === 'saved') s.innerHTML = `${icon('check')}Saved`;
    else if (st === 'error') s.innerHTML = `${icon('alert')}Not saved.<button type="button" class="lnk" data-resave>Try again</button>`;
    else s.textContent = 'Saves as you type';
  };
  const mergeDirty = (sv) => { for (const k of dirty) sv[k] = structuredClone(v[k]); return sv; };
  const adoptMeta = (sv) => {
    if (!sv || String(sv.updatedAt || '') < String(v.updatedAt || '')) return;
    for (const k of META) v[k] = sv[k];
    for (const k of SOFT) if (!dirty.has(k) && sv[k] !== undefined) v[k] = structuredClone(sv[k]);
    norm(v);
  };
  const focusedField = () => {
    const a = document.activeElement;
    if (!a || !root.contains(a)) return null;
    if (a === titleIn) return 'title';
    return (a.dataset && a.dataset.field) || null;
  };
  // Takes the server copy, except fields you are typing in. Fields in `force` were just written by the AI.
  const adoptAll = (sv, force = [], skip = []) => {
    if (!sv) return;
    const f = focusedField();
    for (const k of Object.keys(sv)) {
      if (k === 'id' || skip.includes(k)) continue;
      if (force.includes(k)) { v[k] = structuredClone(sv[k]); dirty.delete(k); continue; }
      if (dirty.has(k) || k === f) continue;
      v[k] = structuredClone(sv[k]);
    }
    norm(v);
    setVideo(structuredClone(v));
  };
  const markGone = () => {
    if (gone) return;
    gone = true; dirty.clear(); save.cancel();
    if (tabOff) { try { tabOff(); } catch { /* ignore */ } tabOff = null; }
    if (prompter) prompter.close();
    S.st.videos = S.st.videos.filter((x) => x.id !== id); emit('counts');
    root.innerHTML = `<div style="padding-top:24px">${errHTML({ message: 'This video is not on your board any more. It may have been deleted in another tab.', fix: { label: 'Open the board', href: '#videos' } })}</div>`;
  };
  async function flush() {
    save.cancel();
    while (inflight) { try { await inflight; } catch { /* handled below */ } }
    if (!dirty.size || gone) return;
    const keys = [...dirty]; dirty.clear();
    const body = {}; for (const k of keys) body[k] = v[k];
    paintSaved('saving');
    const p = api('PATCH', '/api/videos/' + enc(id), body);
    inflight = p;
    try {
      const res = await p;
      saveErr = null;
      adoptMeta(res.video);
      const cur = video(id);
      if (!cur || String(res.video.updatedAt || '') >= String(cur.updatedAt || '')) setVideo(mergeDirty(res.video));
      if (!dirty.size) paintSaved('saved');
      if (!dead && !gone) { paintTabs(); paintSub(); }
    } catch (e) {
      for (const k of keys) dirty.add(k);
      if (e.status === 404) { markGone(); return; }
      if (!saveErr) toastErr(e, () => flush());
      saveErr = e; paintSaved('error');
    } finally { if (inflight === p) inflight = null; }
  }
  const save = debounce(() => flush(), 800);
  const setField = (k, val, now = false) => {
    if (gone) return Promise.resolve();
    v[k] = val; dirty.add(k); paintSaved('saving');
    if (now) return flush();
    save(); return Promise.resolve();
  };
  const syncShared = () => { if (!gone && video(id)) setVideo(structuredClone(v)); };

  /* ---------- runs ---------- */
  const activeRuns = () => [...RUNS.values()].filter((x) => x.videoId === id && !x.done);
  const slotRun = (slot) => activeRuns().find((x) => slotOf(x) === slot) || null;
  const busyFields = () => {
    const out = new Set();
    for (const x of activeRuns()) {
      if (x.task === 'improve') out.add(x.field || 'script');
      else if (x.task === 'outline') out.add('outline');
      else if (x.task === 'script') { out.add('script'); if (x.noOutline) out.add('outline'); }
      else if (x.task === 'description') ['description', 'pinned', 'chapters'].forEach((k) => out.add(k));
    }
    return out;
  };
  const watched = new Set();
  const watch = (run) => {
    if (watched.has(run)) return;
    watched.add(run);
    const f = (kind) => {
      if (kind === 'done') { run.subs.delete(f); watched.delete(run); onRunDone(run); }
      else if (kind === 'start') paintTabs();
    };
    run.subs.add(f);
    offs.push(() => { run.subs.delete(f); watched.delete(run); });
  };
  const retryFor = (run) => () => (run.task === 'draw' ? startDraw(run.thumbId) : startTask(run.task, run.opts || {}));
  function onRunDone(run) {
    if (dead || gone) return;
    const slot = slotOf(run);
    if (run.result && run.result.video) {
      errs.delete(slot);
      if (run.task === 'draw') {
        // Only the new image comes from the server, so a pick made while it was drawing stays.
        const st = (run.result.video.thumbs || []).find((t) => t.id === run.thumbId);
        if (st) v.thumbs = v.thumbs.map((t) => (t.id === run.thumbId ? { ...t, image: st.image, images: st.images } : t));
        adoptAll(run.result.video, [], ['thumbs']);
      } else adoptAll(run.result.video, run.task === 'improve' ? [run.field || 'script'] : RUN_FIELDS[run.task] || []);
      paintHead(); paintTabs();
      if (tab === tabOfRun(run) || tab === 'overview') rerender();
      toast(doneMsg(run) + '.', tab === tabOfRun(run) ? {} : { action: { label: 'Show me', onClick: () => go(`#video/${id}/${tabOfRun(run)}`) } });
      return;
    }
    const e = run.error;
    if (e && e.code === 'gone') { refetch(); return; }
    if (e && e.fix && e.fix.href === '#videos') { refetch(); return; }
    if (e && e.code === 'stopped') toast('Stopped. Nothing was changed.');
    else if (e) { errs.set(slot, { err: e, retry: retryFor(run) }); if (tab !== tabOfRun(run)) toastErr(e, retryFor(run)); }
    paintTabs();
    if (tab === tabOfRun(run)) rerender();
  }
  async function refetch() {
    try { const res = await api('GET', '/api/videos/' + enc(id)); if (dead) return; adoptAll(res.video); paintHead(); paintTabs(); rerender(); }
    catch (e) { if (e.status === 404) markGone(); }
  }
  async function startTask(task, opts = {}) {
    if (gone || dead) return;
    if (!S.st.ai.connected) return toastErr({ message: 'Writing needs an AI. Connect one in Connections first; it takes a minute.', fix: { label: 'Open Connections', href: '#connections' } });
    const slot = task === 'improve' ? opts.field || 'script' : task;
    if (slotRun(slot)) { toast('That is already being written. Watch it here.'); return; }
    if (task === 'improve' && activeRuns().some((x) => x.task === 'improve')) { toast('Wait for the rewrite that is running to finish first.'); return; }
    const textSlot = ['outline', 'script'].includes(slot);
    if (textSlot && activeRuns().some((x) => ['outline', 'script'].includes(slotOf(x)))) { toast('Wait for the outline or script that is being written to finish first.'); return; }
    errs.delete(slot);
    await flush();
    if (gone || dead) return;
    const field = task === 'improve' ? opts.field || 'script' : { outline: 'outline', script: 'script', description: 'description' }[task] || '';
    const cont = task === 'improve' && /^continue/i.test(opts.instruction || '');
    const label = task === 'improve' ? (cont ? 'Continuing the script' : `Rewriting the ${NAME[field]}`) : { outline: 'Writing the outline', script: 'Writing the script', hooks: 'Writing hooks', titles: 'Writing titles', thumbs: 'Writing thumbnail concepts', description: 'Writing the description', shots: 'Writing the shot list', score: 'Scoring this video' }[task];
    const run = startRun(`${id}:${task}`, '/api/ai/video', { videoId: id, task, instruction: opts.instruction || '', field }, { videoId: id, task, field, cont, noOutline: task === 'script' && !v.outline.trim(), label, opts });
    watch(run); paintTabs();
    if (tab === tabOfRun(run)) rerender();
  }
  async function startDraw(thumbId) {
    if (gone || dead) return;
    if (!S.st.ai.canDraw) return toastErr({ message: 'Drawing thumbnails needs an OpenAI or OpenRouter key. Add one in Connections, or upload your own image.', fix: { label: 'Open Connections', href: '#connections' } });
    const key = `${id}:draw:${thumbId}`;
    if (RUNS.get(key) && !RUNS.get(key).done) return;
    errs.delete('draw:' + thumbId);
    await flush();
    if (gone || dead) return;
    const run = startRun(key, '/api/ai/thumbnail', { videoId: id, thumbId }, { videoId: id, task: 'draw', thumbId, label: 'Drawing a thumbnail' });
    watch(run); paintTabs();
    if (tab === 'thumbs') rerender();
  }
  // Live panel for one run, plus the text streaming in when there is any.
  const runPanel = (slotEl, run, liveEl) => {
    const w = new Work(slotEl, { title: run.label, note: 'This keeps going while you use other pages. Keep this tab open until it is done. The result is saved to this video.' });
    w.t0 = run.t0; w.jobId = run.jobId; w.steps = [...run.steps]; w.chars = run.chars; w.paint(); w.tick();
    let last = 0; let timer = null;
    const paintLive = () => {
      timer = null; last = Date.now();
      if (!liveEl) return;
      const stick = liveEl.scrollHeight - liveEl.scrollTop - liveEl.clientHeight < 80;
      liveEl.innerHTML = run.text ? `<div class="md">${md(run.text)}</div>` : `<p class="meta">${run.attached ? 'Picked up the work in progress. New text shows here as it is written, and the full text is saved when it finishes.' : run.noOutline ? 'Writing the outline first. The script streams in here right after.' : 'The new text streams in here as it is written.'}</p>`;
      if (stick) liveEl.scrollTop = liveEl.scrollHeight;
    };
    paintLive();
    const f = (kind) => {
      w.jobId = run.jobId; w.chars = run.chars;
      if (kind === 'start' && w.title !== run.label) { w.title = run.label; const h = slotEl.querySelector('.work h3'); if (h) h.innerHTML = `<span class="spin"></span>${esc(run.label)}`; }
      if (run.steps.length !== w.steps.length) { w.steps = [...run.steps]; w.paint(); }
      w.tick();
      if (kind === 'delta' && liveEl && !timer) timer = setTimeout(paintLive, Math.max(0, (run.text.length > 30000 ? 600 : 250) - (Date.now() - last)));
      if (kind === 'done') { w.end(); clearTimeout(timer); timer = null; }
    };
    run.subs.add(f);
    return () => { run.subs.delete(f); w.end(); clearTimeout(timer); };
  };
  // Fills every [data-run] slot in a tab with its live run or its last error.
  const fillSlots = (box, sel = '[data-run]') => {
    const out = [];
    box.querySelectorAll(sel).forEach((slotEl) => {
      const slot = slotEl.dataset.run;
      const run = slotRun(slot);
      if (run) out.push(runPanel(slotEl, run, run.task === 'outline' || run.task === 'draw' ? null : box.querySelector('[data-live]')));
      else { const e = errs.get(slot); slotEl.innerHTML = e ? errHTML(e.err, e.retry) : ''; }
    });
    return () => out.forEach((f) => f());
  };

  /* ---------- header and tabs ---------- */
  const paintSub = () => {
    const s = root.querySelector('[data-sub]'); if (!s) return;
    const when = v.stage === 'published' && v.publishedAt ? `Published ${fmtDay(v.publishedAt, true)}` : v.publishAt ? `Goes live ${fmtDay(v.publishAt, true)}` : v.due ? `Due ${fmtDay(v.due, true)}` : '';
    s.textContent = [when, `Created ${ago(v.createdAt)}`].filter(Boolean).join(' · ');
  };
  const paintHead = () => {
    if (document.activeElement !== titleIn && !dirty.has('title')) { titleIn.value = v.title; fitTitle(); }
    if (document.activeElement !== stageSel) stageSel.value = v.stage;
    paintSub();
  };
  const tabBadge = (k) => {
    if (activeRuns().some((x) => tabOfRun(x) === k)) return '<span class="spin sm" aria-label="AI is working"></span>';
    if (k === 'outline' && v.outline.trim()) return icon('check', 'ok');
    if (k === 'script' && v.script.trim()) return `<small>${comma(words(v.script))}</small>`;
    if (k === 'titles' && v.titles.length) return v.titles.some((t) => t.picked) ? icon('check', 'ok') : `<small>${v.titles.length}</small>`;
    if (k === 'thumbs' && v.thumbs.length) return v.thumbs.some((t) => t.image) ? icon('check', 'ok') : `<small>${v.thumbs.length}</small>`;
    if (k === 'publish' && (v.stage === 'published' || v.description.trim())) return icon('check', 'ok');
    return '';
  };
  function paintTabs() {
    const nav = root.querySelector('[data-tabs]'); if (!nav || gone) return;
    nav.innerHTML = TABS.map(([k, label]) => `<a href="#video/${esc(id)}/${k}" ${tab === k ? 'aria-current="page"' : ''}>${label}${tabBadge(k)}</a>`).join('');
  }
  const RENDER = { overview: (b) => tabOverview(b), outline: (b) => tabText(b, 'outline'), script: (b) => tabText(b, 'script'), titles: (b) => tabTitles(b), thumbs: (b) => tabThumbs(b), publish: (b) => tabPublish(b), shots: (b) => tabShots(b, { v, id, setField, startTask, slotRun, fillSlots }) };
  function showTab(k) {
    if (gone) return;
    if (tabOff) { try { tabOff(); } catch (e) { console.error(e); } tabOff = null; }
    host.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'vtab';
    host.append(box);
    tabOff = RENDER[k](box) || null;
  }
  function rerender() {
    if (dead || gone) return;
    const a = document.activeElement;
    const f = a && host.contains(a) && a.dataset && a.dataset.field ? { k: a.dataset.field, s: a.selectionStart, e: a.selectionEnd, top: a.scrollTop } : null;
    const y = window.scrollY;
    showTab(tab);
    if (f) {
      const n = host.querySelector(`[data-field="${f.k}"]`);
      if (n && !n.hidden) { n.focus({ preventScroll: true }); try { if (f.s != null) n.setSelectionRange(f.s, f.e); } catch { /* not a text field */ } n.scrollTop = f.top; }
    }
    window.scrollTo(0, y);
  }

  /* ---------- shared field helpers ---------- */
  const fillFields = (box) => {
    const busy = busyFields();
    box.querySelectorAll('[data-field]').forEach((n) => {
      const k = n.dataset.field;
      n.value = k === 'publishAt' ? String(v.publishAt || '').slice(0, 16) : v[k] == null ? '' : String(v[k]);
      if ('readOnly' in n && n.tagName !== 'SELECT') n.readOnly = busy.has(k);
      // Short text fields grow to show everything in them, so nothing has to be scrolled inside a box.
      if (n.matches('textarea.in')) grow(n);
    });
  };
  const bindFields = (box, onField) => {
    fillFields(box);
    box.addEventListener('input', (e) => {
      const n = e.target.closest('[data-field]'); if (!n || n.readOnly) return;
      if (n.matches('textarea.in')) grow(n);
      const k = n.dataset.field;
      if (k === 'length') { const x = Math.round(Number(n.value)); if (!n.value || !Number.isFinite(x) || x < 1) return; setField(k, Math.min(180, x)); }
      else setField(k, n.value, n.tagName === 'SELECT' || n.type === 'date' || n.type === 'datetime-local');
      if (onField) onField(k, n);
    });
  };
  const checksHTML = (stage) => {
    const list = (S.st.checklists && S.st.checklists[stage]) || [];
    return `<div class="checks">${list.map(([k, label]) => { const auto = autoCheck(v, k); return `<label ${auto ? `class="auto" title="${esc(auto)}"` : ''}><input type="checkbox" data-check="${esc(k)}" ${auto || v.checklist[k] ? 'checked' : ''} ${auto ? 'disabled' : ''}><span>${esc(label)}</span>${auto ? '<small>Auto</small>' : ''}</label>`; }).join('')}</div>`;
  };
  const dirInput = (dk, ph) => `<input class="in" data-dir="${esc(dk)}" maxlength="1500" placeholder="${esc(ph)}" aria-label="Direction for the AI" value="${esc(DIR.get(dk) || '')}">`;
  const emptyLine = (txt) => `<p class="meta emptyline">${txt}</p>`;

  /* ---------- overview ---------- */
  const srcRow = (s) => `<a class="srcrow" href="${esc(s.url || '#outliers/library')}" ${s.url ? 'target="_blank" rel="noopener noreferrer"' : ''}>
      <span class="thumb">${s.thumb ? `<img src="${esc(libThumb(s.thumb))}" alt="" loading="lazy">` : ''}${s.outlier ? `<span class="badge ${s.outlier >= 10 ? 'red' : ''}">${mult(s.outlier)}</span>` : ''}</span>
      <span class="grow"><b class="clamp2">${esc(s.title)}</b><small>${esc([s.channel, s.views ? fmtN(s.views) + ' views' : ''].filter(Boolean).join(' · '))}</small></span></a>`;
  const nextStep = () => {
    const t = `#video/${id}`;
    const words0 = Math.round((v.length || 10) * wpm());
    if (!v.outline.trim()) return { ai: true, h: 'Write the outline', p: 'The beats of the video: hook, setup, chapters and the call to action.', href: `${t}/outline?go=1`, label: 'Write the outline', ic: 'outline' };
    if (!v.script.trim()) return { ai: true, h: 'Write the script', p: `Word for word, about ${comma(words0)} words for ${v.length || 10} minute${(v.length || 10) === 1 ? '' : 's'}.`, href: `${t}/script?go=1`, label: 'Write the script', ic: 'text' };
    if (!v.titles.some((x) => x.picked)) return v.titles.length ? { h: 'Pick a title', p: 'Choose the one you would click. The feed preview shows how it looks next to the thumbnail.', href: `${t}/titles`, label: 'Pick a title', ic: 'title' } : { ai: true, h: 'Write titles', p: 'Ten options in different styles, each under 60 characters.', href: `${t}/titles?go=1`, label: 'Write 10 titles', ic: 'title' };
    if (!v.thumbs.some((x) => x.image)) return v.thumbs.length ? { h: 'Draw or upload the thumbnail', p: 'Turn a concept into an image, or upload your own design.', href: `${t}/thumbs`, label: 'Open thumbnails', ic: 'thumb' } : { ai: true, h: 'Write thumbnail concepts', p: 'Four concepts, each with one clear focal point that reads at phone size.', href: `${t}/thumbs?go=1`, label: 'Write 4 concepts', ic: 'thumb' };
    if (!v.description.trim()) return { ai: true, h: 'Write the description', p: 'Description, tags and a pinned comment, with chapters timed from the script.', href: `${t}/publish?go=1`, label: 'Write the description', ic: 'note' };
    if (v.stage !== 'published') return v.publishAt ? { h: 'Mark it as published', p: 'Paste the link once it is live so the board stays current.', href: `${t}/publish`, label: 'Open Publish', ic: 'check' } : { h: 'Set the publish date', p: 'Pick a day and time, then move the video to Scheduled.', href: `${t}/publish`, label: 'Open Publish', ic: 'calendar' };
    return v.publishedUrl ? { h: 'Published', p: 'Check the numbers after 48 hours and note what worked for the next video.', href: v.publishedUrl, label: 'Open on YouTube', ic: 'ext', ext: true } : { h: 'Published', p: 'Add the link so you can find the video later.', href: `${t}/publish`, label: 'Add the link', ic: 'link' };
  };
  function tabOverview(box) {
    const offers = ((S.st.profile && S.st.profile.offers) || []).map((o) => o.name).filter(Boolean);
    const pillars = v.pillar && !PILLARS.includes(v.pillar) ? [...PILLARS, v.pillar] : PILLARS;
    box.innerHTML = `<div class="vgridw">
      <div class="gap16">
        <section class="panel"><h3>The idea</h3>
          <div class="stack" style="margin-top:12px">
            <label class="field"><span>Angle</span><textarea class="in" rows="3" maxlength="2000" data-field="angle" placeholder="The take, the promise, and who it is for"></textarea></label>
            <label class="field"><span>Why it should work</span><textarea class="in" rows="2" maxlength="1500" data-field="why" placeholder="The proof: an outlier, a question your audience keeps asking, a result you can show"></textarea></label>
          </div></section>
        <section class="panel"><div class="row between top wrap"><div><h3>Hook</h3><p class="muted" style="margin-top:4px">The first 5 to 10 seconds, word for word.</p></div>
            <button type="button" class="btn sm" data-hooks ${slotRun('hooks') ? 'disabled' : ''}>${icon('sparkle')}${v.hooks.length ? 'Write 5 more' : 'Write 5 hooks'}</button></div>
          <textarea class="in" rows="3" maxlength="1500" data-field="hook" style="margin-top:12px" placeholder="Confirm the title, show the payoff, open a loop"></textarea>
          <div data-run="hooks"></div>
          <div class="opts" data-hooklist></div></section>
        <section class="panel"><h3>Notes</h3><p>Research, links and stories to tell. Anything you want next to the script.</p>
          <textarea class="in" rows="8" maxlength="20000" data-field="notes" style="margin-top:12px" placeholder="Paste research, links and rough thoughts here"></textarea></section>
        ${v.sources.length ? `<section class="panel"><h3>Built on these outliers</h3><p>The videos this idea came from. Study the title, thumbnail and first minute.</p><div class="srcs">${v.sources.map(srcRow).join('')}</div></section>` : ''}
      </div>
      <aside class="gap16">
        <section class="panel nextp" data-next></section>
        <section class="panel potp" data-pot></section>
        <section class="panel"><h3>Details</h3>
          <div class="stack" style="margin-top:12px">
            <label class="field"><span>Pillar</span><select data-field="pillar"><option value="">None</option>${pillars.map((p) => `<option>${esc(p)}</option>`).join('')}</select></label>
            <label class="field"><span>Format</span><input data-field="format" maxlength="80" list="vfmt" placeholder="Tutorial, list, case study"></label>
            <label class="field"><span>Leads to</span><input data-field="cta" maxlength="500" list="vcta" placeholder="The one offer or next step">${offers.length ? '' : '<em>Add your offers in <a class="lnk" href="#dna/profile">Channel DNA</a> to pick them here.</em>'}</label>
            <div class="grid2"><label class="field"><span>Length in minutes</span><input type="number" min="1" max="180" step="1" inputmode="numeric" data-field="length"></label>
              <label class="field"><span>Due</span><input type="date" data-field="due"></label></div>
            <p class="meta" data-target></p>
          </div></section>
        <section class="panel"><h3>Checklist</h3><p data-cstage></p><div data-checks style="margin-top:8px"></div></section>
      </aside></div>
      <datalist id="vfmt">${FORMATS.map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>
      <datalist id="vcta">${offers.map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>`;
    const paintNext = () => {
      let s = nextStep();
      if (s.ai && !S.st.ai.connected) s = { h: 'Connect an AI', p: `Next up: ${s.h.toLowerCase()}. The AI needs a key first, which takes a minute to add. You can also write it yourself.`, href: '#connections', label: 'Open Connections', ic: 'plug' };
      box.querySelector('[data-next]').innerHTML = `<p class="flabel">Next step</p><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p>
        <a class="btn primary" style="margin-top:14px" href="${esc(s.href)}" ${s.ext ? 'target="_blank" rel="noopener noreferrer"' : ''}>${icon(s.ic)}${esc(s.label)}</a>`;
    };
    const paintTarget = () => {
      const len = Number(v.length) || 10; const tw = Math.round(len * wpm()); const n = words(v.script);
      box.querySelector('[data-target]').textContent = `About ${comma(tw)} words at ${wpm()} words a minute${n ? `. The script has ${comma(n)}, ${Math.round((n / tw) * 100)}% of that` : ''}.`;
    };
    const paintChecks = () => {
      const was = box.querySelector('[data-checks] details.morechecks');
      box.querySelector('[data-cstage]').textContent = `For the ${STAGE[v.stage]} stage`;
      box.querySelector('[data-checks]').innerHTML = checksHTML(v.stage) + `<details class="morechecks" ${was && was.open ? 'open' : ''}><summary>Other stages</summary>${STAGES.filter((s) => s !== v.stage).map((s) => `<p class="flabel">${STAGE[s]}</p>${checksHTML(s)}`).join('')}</details>`;
    };
    const paintHooks = () => {
      box.querySelector('[data-hooklist]').innerHTML = v.hooks.map((h) => `<div class="opt ${h.picked ? 'on' : ''}" data-hk="${esc(h.id)}">
          <button type="button" class="pickb" data-hpick aria-pressed="${h.picked}" aria-label="${h.picked ? 'This hook is in use' : 'Use this hook'}">${h.picked ? icon('check') : ''}</button>
          <div class="grow"><p>${esc(h.text)}</p>${h.type || h.why ? `<p class="meta">${esc([h.type, h.why].filter(Boolean).join(' · '))}</p>` : ''}</div>
          <button type="button" class="ibtn sm" data-hdel aria-label="Remove this hook">${icon('x')}</button></div>`).join('');
    };
    // The way to score again sits right under the number. It turns into a prompt once the idea has changed.
    const noteHTML = (changed) => {
      const busy = !!slotRun('score');
      return changed.length
        ? `<div class="potnote potre"><p>You changed the ${esc(list(changed))} since this score.</p><button type="button" class="btn primary sm" data-score ${busy ? 'disabled' : ''}>${icon('refresh')}Score again</button></div>`
        : `<button type="button" class="btn sm" data-score ${busy ? 'disabled' : ''} style="margin-top:12px">${icon('refresh')}Score again</button>`;
    };
    const paintPotNote = () => { const n = box.isConnected && box.querySelector('[data-potnote]'); if (n && v.potential && v.stage !== 'published') n.innerHTML = noteHTML(potChanged(v)); };
    potNote = paintPotNote;
    const paintPot = () => {
      const el = box.querySelector('[data-pot]'); const p = v.potential; const busy = !!slotRun('score'); const pub = v.stage === 'published';
      const btn = (label) => (pub ? '' : `<button type="button" class="btn ${p ? '' : 'primary'}" data-score ${busy ? 'disabled' : ''}>${icon('trending')}${label}</button>`);
      if (!p) {
        el.innerHTML = `<h3>Potential score</h3><p>${pub ? 'This video was published without a score. <a class="lnk" href="#optimize">Optimize</a> reviews published videos against their real numbers.' : 'An estimate out of 100 before you publish, from the topic, title, thumbnail concept and hook, compared with videos that beat their channel.'}</p>
          <div data-run="score"></div>${pub ? '' : `<div style="margin-top:14px">${btn('Score this video')}</div>`}`;
        return;
      }
      const [bl, bc] = BAND[p.band] || BAND.average;
      const diff = p.prev ? p.score - p.prev.score : 0;
      const changed = pub ? [] : potChanged(v);
      const basis = [p.basis && p.basis.mine ? `${p.basis.mine} of your videos` : '', p.basis && p.basis.tracked ? `${p.basis.tracked} tracked outlier${p.basis.tracked === 1 ? '' : 's'}` : '', p.basis && p.basis.saved ? `${p.basis.saved} saved outlier${p.basis.saved === 1 ? '' : 's'}` : ''].filter(Boolean);
      el.innerHTML = `<div class="row between"><h3>Potential score</h3><span class="pill ${bc}">${bl}</span></div>
        <div class="oscore" style="margin-top:10px"><b class="tnum">${p.score}</b><span>out of 100${p.prev ? ` · ${diff > 0 ? `up ${diff}` : diff < 0 ? `down ${-diff}` : 'same as'}${diff ? ' from' : ''} last time` : ''}</span></div>
        ${pub ? '' : `<div data-potnote>${noteHTML(changed)}</div>`}
        <div data-run="score"></div>
        ${p.verdict ? `<p class="potv">${esc(p.verdict)}</p>` : ''}
        <div class="potparts">${p.parts.map((x) => `<div><div class="row between"><b>${POT[x.key] || esc(x.key)}</b><span class="tnum">${x.score} / 10</span></div><div class="meter" role="img" aria-label="${POT[x.key] || esc(x.key)}: ${x.score} out of 10"><i style="width:${x.score * 10}%"></i></div>${x.note ? `<p class="meta">${esc(x.note)}</p>` : ''}</div>`).join('')}</div>
        ${p.missing && p.missing.length ? `<p class="potnote">Not scored: ${esc(list(p.missing.map((k) => (POT[k] || k).toLowerCase())))}. ${p.missing.includes('fit') ? 'Channel fit needs your <a class="lnk" href="#dna">Channel DNA</a> or a connected channel. ' : ''}${p.missing.some((k) => k !== 'fit') ? 'Write it, then score again.' : ''}</p>` : ''}
        ${p.fixes.length ? `<p class="flabel" style="margin-top:16px">What would raise it</p><ol class="potfix">${p.fixes.map((f) => `<li><p>${esc(f.change)}</p>${f.why || f.part ? `<p class="meta">${esc([POT[f.part], f.why].filter(Boolean).join(' · '))}</p>` : ''}</li>`).join('')}</ol>` : ''}
        ${p.strengths && p.strengths.length ? `<p class="flabel" style="margin-top:16px">Already working</p><ul class="tips">${p.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${p.closest && p.closest.length ? `<p class="flabel" style="margin-top:16px">Closest videos that beat their channel</p><ul class="potclose">${p.closest.map((c) => `<li><b>${esc(c.title)}</b><span class="meta">${esc([c.mine ? 'Your channel' : c.channel, c.outlier ? mult(c.outlier) : '', c.why].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>` : ''}
        <p class="meta" style="margin-top:12px">${pub ? 'Scored before publishing, ' : 'Scored '}${esc(ago(p.at))}${p.by ? ` with ${esc(p.by)}` : ''}${basis.length ? `, against ${esc(list(basis))}` : ''}. This is an estimate from your plan, not a view forecast. The AI reads the thumbnail concept and cannot see the image or the finished video.</p>`;
    };
    paintNext(); paintTarget(); paintChecks(); paintHooks(); paintPot();
    bindFields(box, (k) => { if (k === 'length') paintTarget(); if (k === 'angle' || k === 'cta' || k === 'hook') paintChecks(); if (k === 'angle' || k === 'why' || k === 'hook') paintPotNote(); });
    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-hooks]')) return startTask('hooks');
      if (e.target.closest('[data-score]')) return startTask('score');
      const row = e.target.closest('[data-hk]'); if (!row) return;
      const h = v.hooks.find((x) => x.id === row.dataset.hk); if (!h) return;
      if (e.target.closest('[data-hpick]')) {
        const on = !h.picked;
        v.hooks = v.hooks.map((x) => ({ ...x, picked: on && x.id === h.id })); dirty.add('hooks');
        if (on) { v.hook = h.text; dirty.add('hook'); const ta = box.querySelector('[data-field="hook"]'); if (ta) { ta.value = h.text; grow(ta); } }
        paintSaved('saving'); flush(); paintHooks(); paintChecks(); paintPotNote();
      } else if (e.target.closest('[data-hdel]')) {
        const before = v.hooks;
        setField('hooks', v.hooks.filter((x) => x.id !== h.id), true); paintHooks();
        toast('Hook removed.', { action: { label: 'Undo', onClick: () => { setField('hooks', before, true); if (box.isConnected) paintHooks(); } } });
      }
    });
    return fillSlots(box);
  }

  /* ---------- outline and script ---------- */
  function tabText(box, f) {
    const run = slotRun(f);
    const streaming = !!run && run.task !== 'outline';
    const has = v[f].trim().length > 0;
    const cut = f === 'script' && v.script.includes(CUT);
    const mode = MODE.get(f) || 'edit';
    const dk = `${id}:${f}`;
    const nVer = ((v.versions || {})[f] || []).length;
    box.innerHTML = `
      <div class="toolbar">
        ${dirInput(dk, f === 'outline' ? 'Direction for the AI (optional): the angle, chapters you want, a story to open with' : 'Direction for the AI (optional): the tone, a story to include, what to leave out')}
        <button type="button" class="btn primary" data-write ${run ? 'disabled' : ''}>${icon('sparkle')}${has ? `Write a new ${f}` : `Write the ${f}`}</button>
        ${has ? `<button type="button" class="btn" data-rewrite ${run ? 'disabled' : ''}>${icon('wand')}Rewrite${icon('chevD')}</button>` : ''}
        ${cut ? `<button type="button" class="btn blue" data-continue ${run ? 'disabled' : ''}>${icon('play')}Continue</button>` : ''}
      </div>
      ${f === 'script' && !v.outline.trim() && !has && !run ? `<p class="meta" style="margin:-4px 0 12px">There is no outline yet, so the AI writes one first. You can also <a class="lnk" href="#video/${esc(id)}/outline">write the outline</a> yourself.</p>` : ''}
      <div data-run="${f}"></div>
      <div class="row between wrap edhead">
        <div class="seg" role="group" aria-label="Edit or preview"><button type="button" data-mode="edit" aria-pressed="${mode === 'edit'}">${icon('edit')}Edit</button><button type="button" data-mode="preview" aria-pressed="${mode === 'preview'}">${icon('eye')}Preview</button></div>
        <div class="stats" data-stats></div>
      </div>
      <div class="live" data-live ${streaming ? '' : 'hidden'} aria-live="off"></div>
      <textarea class="editor" data-field="${f}" maxlength="${LIMIT[f]}" spellcheck="true" ${streaming || mode === 'preview' ? 'hidden' : ''} aria-label="${f === 'outline' ? 'Outline' : 'Script'}"
        placeholder="${f === 'outline' ? 'Write or paste the outline. Use ## for each section, for example ## Hook, ## Setup, ## Chapter 1 and ## Call to action.' : 'Write or paste the script. Use ## headings for each section so chapters and the teleprompter can follow along. Put visual cues on their own line in [brackets].'}"></textarea>
      <div class="preview md" data-preview ${streaming || mode === 'edit' ? 'hidden' : ''}></div>
      <div class="row wrap edfoot">
        ${f === 'script' ? `<button type="button" class="btn sm" data-prompter>${icon('prompter')}Teleprompter</button>` : ''}
        <button type="button" class="btn sm ghost" data-versions="${f}">${icon('versions')}Versions${nVer ? ` <small>${nVer}</small>` : ''}</button>
        <button type="button" class="btn sm ghost" data-copyk="${f}">${icon('copy')}Copy</button>
        <button type="button" class="btn sm ghost" data-dl="${f}">${icon('download')}Download</button>
      </div>`;
    const ed = box.querySelector('[data-field]');
    const pv = box.querySelector('[data-preview]');
    const paintStats = () => {
      const n = words(v[f]);
      if (f === 'outline') { const secs = (v.outline.match(/^#{2,3}\s/gm) || []).length; box.querySelector('[data-stats]').innerHTML = `<span><b>${comma(n)}</b> words</span><span><b>${secs}</b> ${secs === 1 ? 'section' : 'sections'}</span>`; return; }
      const target = Math.round((v.length || 10) * wpm());
      box.querySelector('[data-stats]').innerHTML = `<span><b>${comma(n)}</b> words</span><span><b>${mins(n, wpm())}</b> spoken</span><span title="From the length in Overview at ${wpm()} words a minute">Target <b>${comma(target)}</b>, ${target ? Math.round((n / target) * 100) : 0}%</span>`;
    };
    const paintPreview = () => { pv.innerHTML = v[f].trim() ? md(v[f]) : emptyLine(`Nothing to preview yet. Write the ${f} or let the AI write it.`); };
    const stats = debounce(paintStats, 200);
    paintStats();
    if (mode === 'preview' && !streaming) paintPreview();
    bindFields(box, () => stats());
    box.addEventListener('input', (e) => { const n = e.target.closest('[data-dir]'); if (n) DIR.set(dk, n.value); });
    box.addEventListener('click', async (e) => {
      const m = e.target.closest('[data-mode]');
      if (m) {
        const next = m.dataset.mode; MODE.set(f, next);
        box.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === next)));
        if (!slotRun(f) || slotRun(f).task === 'outline') { ed.hidden = next !== 'edit'; pv.hidden = next !== 'preview'; if (next === 'preview') paintPreview(); else ed.focus({ preventScroll: true }); }
        return;
      }
      if (e.target.closest('[data-write]')) {
        if (v[f].trim() && !(await confirmBox(`Write a new ${f}?`, `The current ${f} is kept in Versions, so you can bring it back.`, { ok: `Write a new ${f}` }))) return;
        return startTask(f, { instruction: (DIR.get(dk) || '').trim() });
      }
      const rw = e.target.closest('[data-rewrite]');
      if (rw) {
        return menu(rw, [{ head: `Rewrite the ${f}` }, ...PRESETS[f].map(([label, ins]) => ({ label, icon: 'wand', onClick: () => startTask('improve', { field: f, instruction: ins }) })), '-',
          { label: 'Your own direction', icon: 'edit', onClick: async () => {
            const ins = await promptBox(`Rewrite the ${f}`, { label: 'What should change?', multiline: true, ok: 'Rewrite', placeholder: f === 'script' ? 'For example: open with the client story and cut the part about pricing' : 'For example: turn it into seven mistakes instead of five steps', hint: `The current ${f} is kept in Versions.` });
            if (ins) startTask('improve', { field: f, instruction: ins });
          } }], { align: 'left' });
      }
      if (e.target.closest('[data-continue]')) return startTask('improve', { field: 'script', instruction: 'Continue the script from exactly where it stops.' });
      if (e.target.closest('[data-prompter]')) {
        if (!v.script.trim()) return toast('Write or paste the script first. The teleprompter reads it from here.');
        if (prompter) prompter.close();
        prompter = openPrompter(v.script);
        prompter.el.onclosed = () => { prompter = null; };
      }
    });
    return fillSlots(box);
  }

  /* ---------- versions ---------- */
  function versionsDialog(f) {
    const list = (v.versions && v.versions[f]) || [];
    if (!list.length) return toast(`No older versions of the ${NAME[f]} yet. One is saved before every AI rewrite, and every 20 minutes while you edit.`);
    if (busyFields().has(f)) return toast(`Wait until the AI finishes the ${NAME[f]}, then try again.`);
    const m = modal({
      title: `Versions of the ${NAME[f]}`, sub: 'Saved before each AI rewrite and every 20 minutes while you edit. Restoring keeps the text you have now as a version too.', size: 'wide',
      body: list.map((x, i) => `<details class="ver"><summary><b>${esc(x.by || 'Version')}</b><span class="meta">${esc(ago(x.at))} · ${comma(words(x.text))} words</span></summary>
          <div class="md verbody">${md(clip(x.text, 20000))}</div>
          <div class="row wrap"><button type="button" class="btn sm primary" data-restore="${i}">${icon('refresh')}Restore this version</button><button type="button" class="btn sm ghost" data-vcopy="${i}">${icon('copy')}Copy</button></div></details>`).join(''),
      actions: [{ label: 'Close' }],
    });
    m.bd.addEventListener('click', async (e) => {
      const c = e.target.closest('[data-vcopy]'); if (c) return copy(list[+c.dataset.vcopy].text, 'Version copied');
      const b = e.target.closest('[data-restore]'); if (!b) return;
      b.classList.add('busy');
      try {
        await flush();
        const res = await api('POST', `/api/videos/${enc(id)}/restore`, { field: f, index: +b.dataset.restore });
        adoptAll(res.video, [f]); m.close(); paintTabs(); rerender();
        toast('Restored. The text you had is saved in Versions.');
      } catch (er) { b.classList.remove('busy'); toastErr(er); }
    });
  }

  /* ---------- titles ---------- */
  function tabTitles(box) {
    const dk = `${id}:titles`;
    box.innerHTML = `<div class="vgridw">
      <div>
        <div class="toolbar">${dirInput(dk, 'Direction for the AI (optional): a keyword to include, a style you like')}
          <button type="button" class="btn primary" data-write ${slotRun('titles') ? 'disabled' : ''}>${icon('sparkle')}${v.titles.length ? 'Write 10 more' : 'Write 10 titles'}</button></div>
        <div data-run="titles"></div>
        <form class="row addown" data-add><input class="in" maxlength="160" placeholder="Add your own title" aria-label="Add your own title"><button class="btn" type="submit">${icon('plus')}Add</button></form>
        <div class="opts" data-list></div>
      </div>
      <aside class="gap16">
        <section class="panel"><h3>How it looks on YouTube</h3><p>Your picked title and thumbnail in the home feed and the suggested list.</p><div data-feed style="margin-top:14px"></div></section>
        <section class="panel"><h3>What makes a title work</h3><ul class="tips">
          <li>Under 60 characters, so it is not cut off on phones.</li>
          <li>One clear outcome. Specific numbers and timeframes beat vague claims.</li>
          <li>The title and the thumbnail each say something different and work as a pair.</li>
          <li>Put the search phrase near the start when the video can rank in search.</li></ul></section>
      </aside></div>`;
    const paintList = () => {
      const el = box.querySelector('[data-list]');
      el.innerHTML = v.titles.length ? v.titles.map((t) => `<div class="opt ${t.picked ? 'on' : ''}" data-tid="${esc(t.id)}">
          <button type="button" class="pickb" data-tpick aria-pressed="${t.picked}" aria-label="${t.picked ? 'This is the title' : 'Use this title'}">${t.picked ? icon('check') : ''}</button>
          <div class="grow"><p class="t">${esc(t.text)}</p>${t.framework || t.why ? `<p class="meta">${esc([t.framework, t.why].filter(Boolean).join(' · '))}</p>` : ''}</div>
          <span class="len ${t.text.length > 60 ? 'over' : ''}" title="Characters. Over 60 gets cut off on phones.">${t.text.length}</span>
          <button type="button" class="ibtn sm" data-tmenu aria-label="More actions for this title">${icon('more')}</button></div>`).join('')
        : `<div class="empty sm">${icon('title')}<h3>No title options yet</h3><p>Write ten in different styles, or add your own below.</p></div>`;
    };
    const paintFeed = () => {
      const src = pickedThumb(v); const ch = channelName(); const av = S.st.channel && S.st.channel.thumb;
      const th = `<span class="thumb">${src ? `<img src="${esc(src)}" alt="">` : `<span class="ph">${icon('thumb')}</span>`}<span class="badge">${Number(v.length) || 10}:00</span></span>`;
      const t = esc(v.title || 'Your title shows here');
      box.querySelector('[data-feed]').innerHTML = `<div class="vcard">${th}<div class="body"><span class="ch-av">${av ? `<img src="${esc(av)}" alt="">` : esc((ch[0] || 'Y').toUpperCase())}</span><div class="grow"><h3 class="clamp2">${t}</h3><p class="sub">${esc(ch)}<br>12K views · 2 days ago</p></div></div></div>
        <p class="flabel" style="margin-top:18px">Suggested</p><div class="sugg">${th}<div><h4 class="clamp2">${t}</h4><p class="meta">${esc(ch)}<br>12K views · 2 days ago</p></div></div>`;
    };
    const setTitle = (text) => { v.title = text; dirty.add('title'); titleIn.value = text; fitTitle(); document.title = (text || 'Untitled video') + ` · ${brand.name}`; };
    paintList(); paintFeed();
    box.addEventListener('input', (e) => { const n = e.target.closest('[data-dir]'); if (n) DIR.set(dk, n.value); });
    box.querySelector('[data-add]').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = e.currentTarget.querySelector('input'); const text = inp.value.trim().replace(/\s+/g, ' ');
      if (!text) { inp.focus(); return; }
      setField('titles', [{ id: 't_' + rid(), text: text.slice(0, 160), framework: 'Your own', why: '', picked: false, at: new Date().toISOString() }, ...v.titles].slice(0, 40), true);
      inp.value = ''; paintList();
    });
    box.addEventListener('click', async (e) => {
      if (e.target.closest('[data-write]')) return startTask('titles', { instruction: (DIR.get(dk) || '').trim() });
      const row = e.target.closest('[data-tid]'); if (!row) return;
      const t = v.titles.find((x) => x.id === row.dataset.tid); if (!t) return;
      if (e.target.closest('[data-tpick]')) {
        const on = !t.picked;
        v.titles = v.titles.map((x) => ({ ...x, picked: on && x.id === t.id })); dirty.add('titles');
        if (on) setTitle(t.text);
        paintSaved('saving'); flush(); paintList(); paintFeed();
        if (on) toast('Title picked. It is now the video title.');
        return;
      }
      const mb = e.target.closest('[data-tmenu]');
      if (mb) {
        menu(mb, [
          { label: 'Copy', icon: 'copy', onClick: () => copy(t.text, 'Title copied') },
          { label: 'Edit', icon: 'edit', onClick: async () => {
            const text = await promptBox('Edit title', { value: t.text, ok: 'Save', hint: 'Under 60 characters reads best on phones.' });
            if (!text) return;
            v.titles = v.titles.map((x) => (x.id === t.id ? { ...x, text: text.replace(/\s+/g, ' ').slice(0, 160) } : x)); dirty.add('titles');
            if (t.picked) setTitle(text.replace(/\s+/g, ' ').slice(0, 160));
            paintSaved('saving'); flush(); if (box.isConnected) { paintList(); paintFeed(); }
          } },
          '-',
          { label: 'Delete', icon: 'trash', danger: true, onClick: () => {
            const before = v.titles;
            setField('titles', v.titles.filter((x) => x.id !== t.id), true); paintList();
            toast('Title deleted.', { action: { label: 'Undo', onClick: () => { setField('titles', before, true); if (box.isConnected) paintList(); } } });
          } },
        ]);
      }
    });
    return fillSlots(box);
  }

  /* ---------- thumbnails ---------- */
  function tabThumbs(box) {
    const dk = `${id}:thumbs`;
    const short = S.st.settings.thumbText === 'short';
    box.innerHTML = `
      <div class="toolbar">${dirInput(dk, 'Direction for the AI (optional): a face, an object, a before and after')}
        <button type="button" class="btn primary" data-write ${slotRun('thumbs') ? 'disabled' : ''}>${icon('sparkle')}${v.thumbs.length ? 'Write 4 more concepts' : 'Write 4 concepts'}</button>
        <label class="btn" data-upl tabindex="0" role="button">${icon('upload')}Upload your own<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-file></label></div>
      ${S.st.ai.canDraw ? '' : `<div class="callout blue" style="margin-bottom:12px"><span class="ico">${icon('brush')}</span><div class="grow"><h3>Drawing needs an OpenAI or OpenRouter key</h3><p>Concepts work with any AI. To turn a concept into an image, add one of those keys, or upload your own design.</p></div><a class="btn sm" href="#connections">Open Connections</a></div>`}
      <p class="meta" style="margin:-4px 0 14px">${short ? 'Drawings may include two or three words of text.' : 'Drawings come out text-free, so you can add your own text later if you want it.'} Change this in <a class="lnk" href="#settings">Settings</a>.</p>
      <div data-run="thumbs"></div>
      <div class="tcards" data-cards></div>`;
    const card = (t) => {
      const kv = [['Focal point', t.focal], ['Emotion', t.emotion], ['Composition', t.composition], ['Colors', t.colors], ['Pairs with', t.pairs]].filter((x) => x[1]);
      const drawing = RUNS.get(`${id}:draw:${t.id}`) && !RUNS.get(`${id}:draw:${t.id}`).done;
      return `<article class="tcard ${t.picked ? 'on' : ''}" data-th="${esc(t.id)}">
        <span class="thumb">${t.image ? `<img src="${esc(media(t.image))}" alt="${esc('Thumbnail: ' + clip(t.concept, 90))}" loading="lazy">` : `<span class="ph">${icon('image')}<span>Not drawn yet</span></span>`}${t.picked ? '<span class="tl">Picked</span>' : ''}${t.uploaded ? '<span class="badge">Uploaded</span>' : ''}</span>
        <div data-run="draw:${esc(t.id)}" class="drawrun"></div>
        <div class="bd"><p>${esc(t.concept)}</p>
          ${kv.length ? `<dl class="kv">${kv.map(([k, x]) => `<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl>` : ''}
          ${(t.images || []).length > 1 ? `<div class="strip" role="group" aria-label="Drawn versions">${t.images.map((fl) => `<button type="button" data-img="${esc(fl)}" class="${fl === t.image ? 'on' : ''}" aria-label="Use this version" aria-pressed="${fl === t.image}"><img src="${esc(media(fl))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
        </div>
        <div class="acts">
          <button type="button" class="btn sm ${t.picked ? 'primary' : ''}" data-tpick aria-pressed="${t.picked}">${t.picked ? `${icon('check')}Picked` : 'Pick'}</button>
          ${t.uploaded ? '' : `<button type="button" class="btn sm" data-draw ${drawing ? 'disabled' : ''}>${icon('brush')}${t.image ? 'Draw again' : 'Draw it'}</button>`}
          ${t.image ? `<a class="btn sm ghost" href="${esc(media(t.image))}" download="${esc(slug(v.title))}-thumbnail" target="_blank" rel="noopener">${icon('download')}Download</a>` : ''}
          <button type="button" class="ibtn sm" data-tdel aria-label="Delete this thumbnail">${icon('trash')}</button>
        </div></article>`;
    };
    let offCards = null;
    const paintCards = () => {
      if (offCards) offCards();
      const el = box.querySelector('[data-cards]');
      el.innerHTML = v.thumbs.length ? v.thumbs.map(card).join('') : `<div class="empty sm" style="grid-column:1/-1">${icon('thumb')}<h3>No thumbnails yet</h3><p>Write four concepts with one clear focal point each, then draw the best one. Or upload your own design.</p></div>`;
      offCards = fillSlots(el);
    };
    const setThumbs = (list) => { setField('thumbs', list, true); paintCards(); paintTabs(); };
    box.addEventListener('input', (e) => { const n = e.target.closest('[data-dir]'); if (n) DIR.set(dk, n.value); });
    const fileIn = box.querySelector('[data-file]'); const upl = box.querySelector('[data-upl]');
    upl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } });
    fileIn.addEventListener('change', async () => {
      const file = fileIn.files && fileIn.files[0]; fileIn.value = '';
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Upload a PNG, JPG or WebP image.'); return; }
      upl.classList.add('busy');
      try {
        await flush();
        const data = await shrinkImage(await readFile(file, 'dataURL'), 1920);
        const res = await api('POST', `/api/videos/${enc(id)}/thumbs/upload`, { dataUrl: data, name: file.name.replace(/\.[a-z0-9]+$/i, '') });
        adoptAll(res.video, ['thumbs']);
        if (box.isConnected) paintCards();
        paintTabs(); toast('Uploaded. It is picked if no other thumbnail was.');
      } catch (e) { toastErr(e); } finally { upl.classList.remove('busy'); }
    });
    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-write]')) return startTask('thumbs', { instruction: (DIR.get(dk) || '').trim() });
      const c = e.target.closest('[data-th]'); if (!c) return;
      const t = v.thumbs.find((x) => x.id === c.dataset.th); if (!t) return;
      const img = e.target.closest('[data-img]');
      if (img) { setThumbs(v.thumbs.map((x) => (x.id === t.id ? { ...x, image: img.dataset.img } : x))); return; }
      if (e.target.closest('[data-tpick]')) { const on = !t.picked; setThumbs(v.thumbs.map((x) => ({ ...x, picked: on && x.id === t.id }))); return; }
      if (e.target.closest('[data-draw]')) { startDraw(t.id); return; }
      if (e.target.closest('[data-tdel]')) {
        if (RUNS.get(`${id}:draw:${t.id}`) && !RUNS.get(`${id}:draw:${t.id}`).done) { toast('Wait until the drawing finishes, then delete it.'); return; }
        const before = v.thumbs;
        setThumbs(v.thumbs.filter((x) => x.id !== t.id));
        toast('Thumbnail deleted.', { action: { label: 'Undo', onClick: () => { setField('thumbs', before, true); if (box.isConnected) paintCards(); paintTabs(); } } });
      }
    });
    paintCards();
    const offTop = fillSlots(box, '[data-run="thumbs"]');
    return () => { if (offCards) offCards(); offTop(); };
  }

  /* ---------- publish ---------- */
  function tabPublish(box) {
    const dk = `${id}:publish`;
    const chs = chapters(v.script, wpm());
    box.innerHTML = `
      <div class="toolbar">${dirInput(dk, 'Direction for the AI (optional): links to include, keywords, the call to action')}
        <button type="button" class="btn primary" data-write ${slotRun('description') ? 'disabled' : ''}>${icon('sparkle')}${v.description.trim() ? 'Write a new description' : 'Write description, tags and pinned comment'}</button></div>
      <p class="meta" style="margin:-4px 0 12px">Writes the description, tags and a pinned comment in one go${chs ? ', with chapters timed from the script' : ''}.</p>
      <div data-run="description"></div>
      <div class="vgridw">
        <div class="gap16">
          <section class="panel"><div class="row between"><h3>Description</h3><span class="meta" data-dn></span></div>
            <textarea class="in" rows="14" maxlength="5000" data-field="description" style="margin-top:10px" placeholder="The first two lines show in search. Lead with the promise and the main search phrase."></textarea>
            <div class="row wrap" style="margin-top:10px"><button type="button" class="btn sm" data-copyk="description">${icon('copy')}Copy</button><button type="button" class="btn sm ghost" data-versions="description">${icon('versions')}Versions</button></div></section>
          <section class="panel"><div class="row between"><h3>Tags</h3><span class="meta" data-tn></span></div>
            <div class="tagsin" data-tags style="margin-top:10px"></div>
            <div class="row wrap between" style="margin-top:10px"><p class="meta">Press Enter or a comma to add a tag. Backspace removes the last one.</p><button type="button" class="btn sm" data-copyk="tags">${icon('copy')}Copy</button></div></section>
          <section class="panel"><div class="row between"><h3>Pinned comment</h3><span class="meta" data-pn></span></div>
            <textarea class="in" rows="3" maxlength="800" data-field="pinned" style="margin-top:10px" placeholder="Ask one easy question, then repeat the call to action in one line"></textarea>
            <div class="row" style="margin-top:10px"><button type="button" class="btn sm" data-copyk="pinned">${icon('copy')}Copy</button></div></section>
          <section class="panel"><h3>Chapters</h3><p>Timed from the script's ## headings at ${wpm()} words a minute. YouTube needs at least three, starting at 0:00, each 10 seconds or longer.</p>
            <textarea class="in mono" rows="7" maxlength="3000" data-field="chapters" style="margin-top:10px;font-size:13px" placeholder="0:00 Intro"></textarea>
            <div class="row wrap" style="margin-top:10px"><button type="button" class="btn sm" data-mkch ${chs ? '' : 'disabled'}>${icon('clock')}Time chapters from the script</button><button type="button" class="btn sm ghost" data-copyk="chapters">${icon('copy')}Copy</button>${chs ? '' : '<span class="meta">Needs a script with three or more ## sections.</span>'}</div></section>
        </div>
        <aside class="gap16">
          <section class="panel"><h3>Schedule</h3>
            <div class="stack" style="margin-top:12px">
              <label class="field"><span>Publish date and time</span><input type="datetime-local" data-field="publishAt"></label>
              <label class="field"><span>Link once it is live</span><input type="url" inputmode="url" maxlength="400" data-field="publishedUrl" placeholder="https://www.youtube.com/watch?v="><em data-urlhint></em></label>
              <div data-pubstate></div>
            </div></section>
          <section class="panel"><h3>Before you hit publish</h3><div data-pchecks></div></section>
        </aside>
      </div>`;
    const paintCounts = () => {
      box.querySelector('[data-dn]').textContent = `${comma(v.description.length)} / 5,000`;
      box.querySelector('[data-pn]').textContent = `${comma(v.pinned.length)} / 800`;
    };
    const tagChars = () => v.tags.join(',').length;
    const paintTags = () => {
      const busy = busyFields().has('description');
      box.querySelector('[data-tags]').innerHTML = v.tags.map((t, i) => `<span class="tag">${esc(t)}<button type="button" data-rmtag="${i}" aria-label="Remove ${esc(t)}" ${busy ? 'disabled' : ''}>${icon('x')}</button></span>`).join('')
        + `<input data-tagin maxlength="80" placeholder="${v.tags.length ? 'Add a tag' : 'Add phrases people search for'}" aria-label="Add a tag" ${busy ? 'disabled' : ''}>`;
      const n = tagChars();
      const tn = box.querySelector('[data-tn]'); tn.textContent = `${n} / 500 characters`; tn.classList.toggle('over', n > 500);
      if (box.querySelector('[data-pchecks] .checks')) paintPChecks();
    };
    const paintPub = () => {
      const el = box.querySelector('[data-pubstate]');
      if (v.stage === 'published') {
        el.innerHTML = `<p class="pill green">${icon('check')}Published${v.publishedAt ? ' ' + esc(fmtDay(v.publishedAt, true)) : ''}</p>
          <div class="row wrap" style="margin-top:10px">${v.publishedUrl ? `<a class="btn sm" href="${esc(v.publishedUrl)}" target="_blank" rel="noopener noreferrer">${icon('ext')}Open on YouTube</a>` : ''}<button type="button" class="btn sm ghost" data-unpub>Move back to Scheduled</button></div>`;
      } else {
        el.innerHTML = `<div class="row wrap"><button type="button" class="btn primary" data-pub>${icon('check')}Mark as published</button>${v.publishAt && v.stage !== 'scheduled' ? '<button type="button" class="btn" data-sched>Move to Scheduled</button>' : ''}</div>`;
      }
      paintPChecks();
    };
    const paintPChecks = () => { box.querySelector('[data-pchecks]').innerHTML = ['packaging', 'scheduled', 'published'].map((s) => `<p class="flabel" style="margin-top:12px">${STAGE[s]}</p>${checksHTML(s)}`).join(''); };
    const addTags = (raw, refocus = true) => {
      const add = String(raw).split(',').map((t) => t.trim().replace(/^#/, '').replace(/\s+/g, ' ')).filter(Boolean);
      if (!add.length) return false;
      const have = new Set(v.tags.map((t) => t.toLowerCase())); const next = [...v.tags];
      for (const t of add) if (!have.has(t.toLowerCase()) && next.length < 30) { next.push(t.slice(0, 80)); have.add(t.toLowerCase()); }
      setField('tags', next, true); paintTags();
      if (refocus) box.querySelector('[data-tagin]').focus();
      return true;
    };
    const setStage = async (s, msg) => { stageSel.value = s; await setField('stage', s, true); paintHead(); paintPub(); paintTabs(); emit('counts'); toast(msg); };
    paintCounts(); paintTags(); paintPub();
    bindFields(box, (k) => { if (k === 'description' || k === 'pinned') { paintCounts(); paintPChecks(); } if (k === 'publishAt') { paintSub(); paintPub(); } if (k === 'publishedUrl') box.querySelector('[data-urlhint]').textContent = ''; });
    box.addEventListener('input', (e) => { const n = e.target.closest('[data-dir]'); if (n) DIR.set(dk, n.value); });
    box.querySelector('[data-field="publishedUrl"]').addEventListener('blur', (e) => {
      const s = e.target.value.trim();
      box.querySelector('[data-urlhint]').textContent = s && !isUrl(s) ? 'Paste the full link, starting with https://' : '';
    });
    box.addEventListener('keydown', (e) => {
      const n = e.target.closest('[data-tagin]'); if (!n) return;
      if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); if (addTags(n.value)) n.value = ''; }
      else if (e.key === 'Backspace' && !n.value && v.tags.length) { setField('tags', v.tags.slice(0, -1), true); paintTags(); box.querySelector('[data-tagin]').focus(); }
    });
    box.addEventListener('paste', (e) => {
      const n = e.target.closest('[data-tagin]'); if (!n) return;
      const t = (e.clipboardData && e.clipboardData.getData('text')) || '';
      if (t.includes(',')) { e.preventDefault(); addTags(n.value + t); }
    });
    box.addEventListener('focusout', (e) => { const n = e.target.closest('[data-tagin]'); if (n && n.value.trim() && !box.contains(e.relatedTarget && e.relatedTarget.closest('[data-rmtag]'))) { addTags(n.value, false); n.value = ''; } });
    box.addEventListener('click', async (e) => {
      const rm = e.target.closest('[data-rmtag]');
      if (rm) { setField('tags', v.tags.filter((_, i) => i !== +rm.dataset.rmtag), true); paintTags(); return; }
      if (e.target.closest('[data-tags]') && !e.target.closest('button')) { box.querySelector('[data-tagin]').focus(); return; }
      if (e.target.closest('[data-write]')) {
        if (v.description.trim() && !(await confirmBox('Write a new description?', 'The current description is kept in Versions. Tags and the pinned comment are replaced.', { ok: 'Write a new one' }))) return;
        return startTask('description', { instruction: (DIR.get(dk) || '').trim() });
      }
      if (e.target.closest('[data-mkch]')) {
        const next = chapters(v.script, wpm()); if (!next) return toast('The script needs three or more ## sections to time chapters.');
        if (v.chapters.trim() && v.chapters.trim() !== next && !(await confirmBox('Replace the chapters?', 'The chapters you have now are replaced with new times from the script.', { ok: 'Replace' }))) return;
        setField('chapters', next, true);
        const ta = box.querySelector('[data-field="chapters"]'); if (ta) ta.value = next;
        toast('Chapters timed from the script.');
        return;
      }
      if (e.target.closest('[data-pub]')) return setStage('published', 'Marked as published.');
      if (e.target.closest('[data-sched]')) return setStage('scheduled', 'Moved to Scheduled.');
      if (e.target.closest('[data-unpub]')) return setStage('scheduled', 'Moved back to Scheduled.');
    });
    return fillSlots(box);
  }

  /* ---------- markdown export ---------- */
  const demote = (s) => String(s || '').replace(/^(#{1,5})(\s)/gm, '#$1$2');
  const toMarkdown = () => {
    const parts = [`# ${v.title || 'Untitled video'}`];
    const meta = [['Stage', STAGE[v.stage]], ['Pillar', v.pillar], ['Format', v.format], ['Leads to', v.cta], ['Length', v.length ? v.length + ' min' : ''], ['Due', v.due], ['Publish', v.publishAt ? v.publishAt.replace('T', ' ') : ''], ['Link', v.publishedUrl]].filter((x) => x[1]);
    if (meta.length) parts.push(meta.map(([k, x]) => `- ${k}: ${x}`).join('\n'));
    if (v.angle.trim()) parts.push('## Angle\n\n' + v.angle.trim());
    if (v.why.trim()) parts.push('## Why it should work\n\n' + v.why.trim());
    if (v.hook.trim()) parts.push('## Hook\n\n' + v.hook.trim());
    if (v.outline.trim()) parts.push('## Outline\n\n' + demote(v.outline.trim()));
    if (v.script.trim()) parts.push('## Script\n\n' + demote(v.script.trim()));
    if (v.titles.length) parts.push('## Title options\n\n' + v.titles.map((t) => `- ${t.picked ? `**${t.text}** (picked)` : t.text}`).join('\n'));
    if (v.thumbs.length) parts.push('## Thumbnail concepts\n\n' + v.thumbs.map((t, i) => `${i + 1}. ${t.concept}${t.picked ? ' (picked)' : ''}`).join('\n'));
    if (v.description.trim()) parts.push('## Description\n\n' + v.description.trim());
    if (v.tags.length) parts.push('## Tags\n\n' + v.tags.join(', '));
    if (v.pinned.trim()) parts.push('## Pinned comment\n\n' + v.pinned.trim());
    if (v.chapters.trim()) parts.push('## Chapters\n\n' + v.chapters.trim());
    if (v.notes.trim()) parts.push('## Notes\n\n' + v.notes.trim());
    return parts.join('\n\n') + '\n';
  };

  /* ---------- page-wide events ---------- */
  paintHead(); paintSaved('idle'); paintTabs();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!dead) fitTitle(); });
  titleIn.addEventListener('input', () => {
    if (/[\r\n]/.test(titleIn.value)) titleIn.value = titleIn.value.replace(/\s*[\r\n]+\s*/g, ' ');
    fitTitle(); setField('title', titleIn.value); if (potNote) potNote(); document.title = (titleIn.value.trim() || 'Untitled video') + ` · ${brand.name}`;
  });
  titleIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); titleIn.blur(); flush(); } });
  stageSel.addEventListener('change', async () => {
    const s = stageSel.value;
    await setField('stage', s, true);
    paintHead(); emit('counts'); toast(`Moved to ${STAGE[s]}.`);
    if (tab === 'overview' || tab === 'publish') rerender();
  });
  root.querySelector('[data-ask]').addEventListener('click', () => askAI('', { video: id }));
  root.querySelector('[data-more]').addEventListener('click', (e) => menu(e.currentTarget, [
    { label: 'Copy everything as Markdown', icon: 'copy', onClick: () => copy(toMarkdown(), 'Copied the whole video as Markdown') },
    { label: 'Download as Markdown', icon: 'download', onClick: () => download(slug(v.title) + '.md', toMarkdown()) },
    '-',
    { label: 'Delete video', icon: 'trash', danger: true, onClick: async () => {
      if (!(await confirmBox('Delete this video?', 'The outline, script, titles, thumbnails and notes are deleted for good. Download a copy first if you might need it.', { ok: 'Delete', danger: true }))) return;
      try {
        for (const x of activeRuns()) if (x.jobId) api('POST', '/api/ai/stop', { job: x.jobId }).catch(() => {});
        save.cancel(); dirty.clear();
        await api('DELETE', '/api/videos/' + enc(id));
        gone = true; S.st.videos = S.st.videos.filter((x) => x.id !== id); emit('counts');
        toast('Video deleted.'); go('#videos');
      } catch (er) { toastErr(er); }
    } },
  ]));
  root.addEventListener('change', (e) => {
    const c = e.target.closest('[data-check]'); if (!c) return;
    const next = { ...v.checklist };
    if (c.checked) next[c.dataset.check] = true; else delete next[c.dataset.check];
    setField('checklist', next, true);
  });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-resave]')) { saveErr = null; flush(); return; }
    const ck = e.target.closest('[data-copyk]');
    if (ck) { const k = ck.dataset.copyk; const val = k === 'tags' ? v.tags.join(', ') : v[k]; if (!String(val || '').trim()) { toast('Nothing to copy yet.'); return; } copy(val, `${NAME[k] ? NAME[k][0].toUpperCase() + NAME[k].slice(1) : 'Text'} copied`); return; }
    const dl = e.target.closest('[data-dl]');
    if (dl) { const k = dl.dataset.dl; if (!v[k].trim()) { toast('Nothing to download yet.'); return; } download(`${slug(v.title)}-${k}.md`, v[k]); return; }
    const vb = e.target.closest('[data-versions]'); if (vb) versionsDialog(vb.dataset.versions);
  });
  const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); flush().then(() => { if (!saveErr && !gone) toast('Saved.'); }); } };
  const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
  const beacon = () => {
    if (!dirty.size || gone) return;
    const body = {}; for (const k of dirty) body[k] = v[k];
    // The demo saves in this browser, so the last edit goes there instead of to the server.
    if (inDemo()) { api('PATCH', '/api/videos/' + enc(id), body).catch(() => {}); dirty.clear(); return; }
    try { if (navigator.sendBeacon(`${BASE}/api/videos/${enc(id)}?_method=PATCH`, new Blob([JSON.stringify(body)], { type: 'text/plain;charset=UTF-8' }))) dirty.clear(); } catch { /* the regular save already ran */ }
  };
  const onState = () => {
    if (dead || gone) return;
    const sv = video(id);
    if (!sv) { if (!dirty.size) markGone(); return; }
    if (String(sv.updatedAt || '') > String(v.updatedAt || '') && !activeRuns().length) { adoptAll(sv); paintHead(); paintTabs(); rerender(); }
    else syncShared();
  };
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', beacon);
  bus.addEventListener('state', onState);

  // Reattach to AI work that was already running for this video, for example after a reload.
  for (const j of S.st.jobs || []) {
    const m = /^video:(.+):(\w+)$/.exec(j.name || '');
    if (m && m[1] === id) {
      const task = m[2]; const key = `${id}:${task}`;
      if (!RUNS.has(key)) startRun(key, null, null, { videoId: id, task, field: task === 'improve' ? ((/(outline|script|description|notes)/.exec(j.label || '') || [])[1] || 'script') : { outline: 'outline', script: 'script', description: 'description' }[task] || '', cont: /^Continuing/.test(j.label || ''), label: j.label, jobId: j.id });
      continue;
    }
    const t = /^thumb:(.+)$/.exec(j.name || '');
    if (t && v.thumbs.some((x) => x.id === t[1])) { const key = `${id}:draw:${t[1]}`; if (!RUNS.has(key)) startRun(key, null, null, { videoId: id, task: 'draw', thumbId: t[1], label: j.label || 'Drawing a thumbnail', jobId: j.id }); }
  }
  activeRuns().forEach(watch);
  paintTabs();
  showTab(tab);

  const autoGo = (rt) => {
    if (rt.q.get('go') !== '1') return;
    history.replaceState(null, '', `#video/${id}/${tab}`);
    const task = GO[tab];
    if (!task) return;
    const filled = { outline: v.outline, script: v.script, titles: v.titles.length ? 'x' : '', thumbs: v.thumbs.length ? 'x' : '', description: v.description }[task];
    if (String(filled || '').trim()) return;
    startTask(task, { instruction: (DIR.get(`${id}:${tab}`) || '').trim() });
  };
  autoGo(r);

  live = (rt) => {
    if (rt.parts[0] !== id) return false;
    const next = TABKEYS.includes(rt.parts[1]) ? rt.parts[1] : 'overview';
    if (next !== tab) {
      tab = next; paintTabs(); showTab(tab);
      const nav = root.querySelector('[data-tabs]');
      const y = nav.getBoundingClientRect().top + window.scrollY - 64;
      if (window.scrollY > y) window.scrollTo(0, y);
    }
    autoGo(rt);
    return true;
  };

  return () => {
    dead = true; live = null;
    if (dirty.size && !gone) { setVideo(structuredClone(v)); flush(); }
    if (tabOff) { try { tabOff(); } catch { /* ignore */ } tabOff = null; }
    if (prompter) prompter.close();
    offs.forEach((f) => { try { f(); } catch { /* ignore */ } });
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', beacon);
    bus.removeEventListener('state', onState);
  };
}

// Shared app state, data helpers and the pieces several pages use: idea cards, thumbnails and live AI progress.
import { api, stream, media } from './api.js';
import { esc, fmtN, mult, ago, elapsed, errHTML, toast, toastErr, menu, comma, $, $$ } from './ui.js';
import { icon } from './icons.js';

export const S = { st: null, lib: {}, jobs: new Map(), loadedAt: 0, autoTried: false, chatDraft: null, view: null };
export const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));

export const STAGE = { idea: 'Idea', outline: 'Outline', script: 'Script', filming: 'Filming', editing: 'Editing', packaging: 'Packaging', scheduled: 'Scheduled', published: 'Published' };
export const STAGES = Object.keys(STAGE);
export const PASS_REASONS = ['Off niche', 'Done before', 'Weak hook', 'Not my style', 'Too broad', 'Too hard to film'];
export const PILLARS = ['Customer results', 'Offer differentiation', 'New discoveries', 'Thought leadership', 'Education and entertainment', 'Narrative framing', 'Trends and news'];

export async function refresh() {
  S.st = await api('GET', '/api/state');
  S.loadedAt = Date.now();
  emit('state');
  return S.st;
}
export const go = (hash) => { if (location.hash === hash) emit('route'); else location.hash = hash; };

// Library data shipped with the app (outliers, offers, educators, studio gear).
export function lib(name) {
  if (!S.lib[name]) {
    S.lib[name] = fetch(`data/${name}.json`, { cache: 'force-cache' }).then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .catch(() => { delete S.lib[name]; throw Object.assign(new Error(`The ${name} library did not load. Check your connection and reload the page.`), { fix: { label: 'Reload', href: null } }); });
  }
  return S.lib[name];
}

export function setVideo(v) { if (!v) return; const L = S.st.videos; const i = L.findIndex((x) => x.id === v.id); if (i >= 0) L[i] = v; else L.push(v); }
export function setIdea(x) { if (!x) return; const L = S.st.ideas; const i = L.findIndex((y) => y.id === x.id); if (i >= 0) L[i] = x; else L.unshift(x); }
export const video = (id) => S.st.videos.find((v) => v.id === id);
export const libThumb = (t) => (!t ? '' : /^https?:/.test(t) ? t : t.startsWith('media/') ? t : 'media/' + t.replace(/^\.?\//, ''));
export const ytUrl = (id) => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);

export function pickedThumb(v) {
  const t = (v.thumbs || []).find((x) => x.picked && x.image) || (v.thumbs || []).find((x) => x.image);
  return t ? media(t.image) : '';
}
// Checklist items the video's own data already proves. They count as done without a manual tick.
const has = (x) => !!String(x || '').trim();
const AUTO_CHECK = {
  idea_angle: [(v) => has(v.angle), 'Ticked for you: the angle is filled in.'],
  idea_offer: [(v) => has(v.cta), 'Ticked for you: Leads to is filled in.'],
  out_hook: [(v) => has(v.hook), 'Ticked for you: the hook is written.'],
  out_chapters: [(v) => (String(v.outline || '').match(/^##\s+\S/gm) || []).length >= 3, 'Ticked for you: the outline has 3 or more sections.'],
  film_broll: [(v) => (v.shots || []).length >= 3, 'Ticked for you: the shot list has 3 or more shots.'],
  pack_title: [(v) => (v.titles || []).some((t) => t.picked), 'Ticked for you: a title is picked.'],
  pack_thumb: [(v) => (v.thumbs || []).some((t) => t.picked && t.image), 'Ticked for you: a thumbnail is picked.'],
  pack_desc: [(v) => has(v.description) && (v.tags || []).length > 0, 'Ticked for you: the description and tags are filled in.'],
  sched_time: [(v) => !!v.publishAt, 'Ticked for you: a publish time is set.'],
  sched_pinned: [(v) => has(v.pinned), 'Ticked for you: the pinned comment is written.'],
};
export const autoCheck = (v, k) => (AUTO_CHECK[k] && AUTO_CHECK[k][0](v) ? AUTO_CHECK[k][1] : '');
export const isChecked = (v, k) => !!(v.checklist && v.checklist[k]) || !!autoCheck(v, k);
export function checksDone(v, stage = v.stage) {
  const list = (S.st.checklists && S.st.checklists[stage]) || [];
  return { done: list.filter(([k]) => isChecked(v, k)).length, total: list.length };
}
export function thumbHTML(v, { badge = '' } = {}) {
  const src = pickedThumb(v);
  const inner = src ? `<img src="${esc(src)}" alt="" loading="lazy">` : `<span class="ph">${icon('thumb')}</span>`;
  return `<span class="thumb">${inner}${badge}</span>`;
}

/* ---------- live progress for AI work ---------- */
export class Work {
  constructor(el, { title, note = 'This keeps going while you use other pages. Keep this tab open until it is done. The result is saved for you.', onStop } = {}) {
    this.el = el; this.title = title; this.note = note; this.steps = []; this.t0 = Date.now(); this.chars = 0; this.jobId = null; this.onStop = onStop; this.stopped = false;
    this.render();
    this.timer = setInterval(() => this.tick(), 1000);
  }
  render() {
    if (!this.el) return;
    this.el.innerHTML = `<div class="work" role="status" aria-live="polite"><h3><span class="spin"></span>${esc(this.title)}</h3><ol></ol>
      <div class="foot"><span class="meta" data-t></span><button type="button" class="btn sm" data-stop>${icon('stop')}Stop</button></div></div>`;
    this.el.querySelector('[data-stop]').onclick = () => this.stop();
    this.paint(); this.tick();
  }
  paint() {
    const ol = this.el && this.el.querySelector('ol'); if (!ol) return;
    ol.innerHTML = this.steps.map((s, i) => `<li class="${i === this.steps.length - 1 ? 'now' : ''}">${i === this.steps.length - 1 ? '<span class="spin sm"></span>' : icon('check')}<span>${esc(s)}</span></li>`).join('');
  }
  tick() {
    const t = this.el && this.el.querySelector('[data-t]'); if (!t) return;
    const w = this.chars ? ` · about ${comma(Math.round(this.chars / 5.6))} words so far` : '';
    t.textContent = `${elapsed(Date.now() - this.t0)}${w} · ${this.note}`;
  }
  status(text) { if (text && this.steps[this.steps.length - 1] !== text) { this.steps.push(text); this.paint(); } }
  progress(chars) { this.chars = chars; this.tick(); }
  start(ev) { this.jobId = ev.job; }
  async stop() {
    if (!this.jobId || this.stopped) return;
    this.stopped = true;
    this.status('Stopping');
    try { await api('POST', '/api/ai/stop', { job: this.jobId }); } catch (e) { toastErr(e); }
    if (this.onStop) this.onStop();
  }
  end() { clearInterval(this.timer); }
  fail(err, retry) { this.end(); if (this.el) this.el.innerHTML = err && err.code === 'stopped' ? '' : errHTML(err, retry); }
}

// Runs one AI job: streams progress into a Work panel (if given) and tracks it in the top bar.
export async function runJob(path, body, h = {}) {
  let id = null;
  const w = h.work;
  try {
    return await stream(path, body, {
      start: (ev) => { id = ev.job; S.jobs.set(id, { id, label: ev.label || h.label || 'Working', status: '' }); emit('jobs'); w && w.start(ev); h.start && h.start(ev); },
      status: (t) => { const j = S.jobs.get(id); if (j) { j.status = t; emit('jobs'); } w && w.status(t); h.status && h.status(t); },
      progress: (c) => { w && w.progress(c); h.progress && h.progress(c); },
      delta: (t) => { h.delta && h.delta(t); },
      chat: (ev) => { h.chat && h.chat(ev); },
    }, h.method || 'POST');
  } finally {
    if (id) { S.jobs.delete(id); emit('jobs'); }
    w && w.end();
  }
}
export const attachJob = (id, h = {}) => runJob('/api/jobs/' + encodeURIComponent(id), null, { ...h, method: 'GET' });

/* ---------- listings slots ---------- */
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayNum = (d) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd) / 86400000; };
// When a video goes out, printed the way a TV guide prints a slot: a big day and a small line under it.
export function slotOf(v, today) {
  const at = v.publishAt ? v.publishAt.slice(0, 10) : '';
  const day = at || v.due || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { day: 'No date', note: 'Not planned', cls: 'none' };
  const diff = dayNum(day) - dayNum(today);
  const [, m, d] = day.split('-').map(Number);
  const wd = WD[new Date(dayNum(day) * 86400000).getUTCDay()];
  const label = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : diff > 1 && diff < 7 ? `${wd} ${d}` : `${MO[m - 1]} ${d}`;
  const late = diff < 0 && v.stage !== 'published';
  const time = at && /T\d{2}:\d{2}/.test(v.publishAt) ? v.publishAt.slice(11, 16) : '';
  const note = late ? (at ? 'Missed its slot' : 'Overdue') : at ? (time ? `Live ${time}` : 'Goes live') : 'Due';
  return { day: label, note, cls: late ? 'late' : diff <= 1 ? 'soon' : '' };
}

/* ---------- idea cards ---------- */
const srcLine = (s) => [s.channel, s.views ? fmtN(s.views) + ' views' : ''].filter(Boolean).join(' · ');
export function ideaCard(i, { showDay = false, rank = 0 } = {}) {
  const s = (i.sources || [])[0];
  const src = s ? `<a class="src" href="${esc(s.url || '#outliers/library')}" ${s.url ? 'target="_blank" rel="noopener noreferrer"' : ''} title="Open the source video on YouTube">
      <span class="thumb">${s.thumb ? `<img src="${esc(libThumb(s.thumb))}" alt="" loading="lazy">` : ''}${s.outlier ? `<span class="badge ${s.outlier >= 10 ? 'red' : ''}">${mult(s.outlier)}</span>` : ''}</span>
      <p><b class="clamp2">${esc(s.title)}</b>${esc(srcLine(s))}${(i.sources || []).length > 1 ? ` · +${i.sources.length - 1} more` : ''}</p></a>` : '';
  const tags = [i.pillar && `<span class="pill">${esc(i.pillar)}</span>`, i.format && `<span class="pill line">${esc(i.format)}</span>`, i.framework && `<span class="pill line" title="Framework: ${esc(i.framework)}">${esc(i.framework)}</span>`, i.score ? `<span class="pill blue" title="AI score for fit and strength">${esc(i.score)}/10</span>` : ''].filter(Boolean).join('');
  // Ideas written before bullet points existed show their angle as a paragraph instead.
  const pts = (i.points || []).filter(Boolean);
  const more = [
    pts.length && i.angle && `<div><dt>The angle</dt><dd>${esc(i.angle)}</dd></div>`,
    i.why && `<div><dt>Why it should work</dt><dd>${esc(i.why)}</dd></div>`,
    i.thumbnail && `<div><dt>Thumbnail idea</dt><dd>${esc(i.thumbnail)}</dd></div>`,
    i.cta && `<div><dt>Leads to</dt><dd>${esc(i.cta)}</dd></div>`,
    (i.alt_titles || []).length && `<div><dt>Other titles</dt><dd>${i.alt_titles.map((t) => esc(t)).join('<br>')}</dd></div>`,
    i.note && `<div><dt>Why it made the cut</dt><dd>${esc(i.note)}</dd></div>`,
  ].filter(Boolean).join('');
  let state = ''; let acts = '';
  if (i.status === 'added') {
    state = `<span class="state" style="color:var(--green)">${icon('check')}On the board</span>`;
    acts = `${state}<a class="btn sm" href="#video/${esc(i.videoId || '')}">Open video</a>`;
  } else if (i.status === 'dismissed') {
    state = `<span class="state muted">${icon('pass')}Passed${i.reason ? ': ' + esc(i.reason) : ''}</span>`;
    acts = `${state}<button type="button" class="btn sm ghost" data-a="restore">Bring back</button>`;
  } else {
    acts = `<button type="button" class="btn sm primary" data-a="add">${icon('plus')}Add to board</button>
      <button type="button" class="btn sm" data-a="${i.status === 'saved' ? 'unsave' : 'save'}">${icon(i.status === 'saved' ? 'bookmarked' : 'bookmark')}${i.status === 'saved' ? 'Saved' : 'Save'}</button>
      <button type="button" class="btn sm ghost" data-a="pass">${icon('pass')}Pass</button>`;
  }
  return `<article class="idea ${i.status === 'dismissed' ? 'done' : ''}" data-idea="${esc(i.id)}">
    <div class="ttl">${rank ? `<span class="rank${rank === 1 ? ' pick' : ''}" title="Rank by AI score">${String(rank).padStart(2, '0')}</span>` : ''}<h3>${esc(i.title)}</h3><button type="button" class="ibtn sm" data-a="menu" aria-label="More actions for this idea">${icon('more')}</button></div>
    ${rank === 1 && i.score ? '<p class="pickline">Top score in today\'s batch</p>' : ''}
    ${i.hook ? `<div class="ihook"><p class="ilabel">Hook</p><p class="hook">${esc(i.hook)}</p></div>` : ''}
    ${pts.length ? `<div class="ipoints"><p class="ilabel">What it covers</p><ul>${pts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : i.angle ? `<p class="angle">${esc(i.angle)}</p>` : ''}
    ${src}
    ${tags ? `<div class="tags">${tags}</div>` : ''}
    ${more ? `<details><summary>Why, thumbnail and more</summary><dl>${more}</dl></details>` : ''}
    ${showDay ? `<p class="meta">${esc(ago(i.createdAt))}${i.from === 'chat' ? ' · from AI Chat' : ''}</p>` : ''}
    <div class="acts">${acts}</div>
  </article>`;
}

// One delegated handler for every idea card on a page.
export function bindIdeas(root, after) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const card = b.closest('[data-idea]'); if (!card) return;
    const id = card.dataset.idea; const i = S.st.ideas.find((x) => x.id === id); if (!i) return;
    const a = b.dataset.a;
    const patch = async (body, msg, undo) => {
      try {
        const r = await api('PATCH', '/api/ideas/' + encodeURIComponent(id), body);
        setIdea(r.idea); after();
        if (msg) toast(msg, undo ? { action: { label: 'Undo', onClick: async () => { try { const u = await api('PATCH', '/api/ideas/' + encodeURIComponent(id), undo); setIdea(u.idea); after(); } catch (er) { toastErr(er); } } } } : {});
      } catch (er) { toastErr(er, () => patch(body, msg, undo)); }
    };
    if (a === 'add') {
      b.classList.add('busy');
      try {
        const r = await api('POST', `/api/ideas/${encodeURIComponent(id)}/add`);
        setIdea(r.idea); setVideo(r.video); after(); emit('counts');
        toast(r.existed ? 'Already on your board.' : 'Added to the Idea column on your board.', { action: { label: 'Open video', onClick: () => go('#video/' + r.video.id) } });
      } catch (er) { b.classList.remove('busy'); toastErr(er, () => b.click()); }
    } else if (a === 'save') patch({ status: 'saved' }, 'Saved. Find it under Ideas, Saved.');
    else if (a === 'unsave') patch({ status: 'new' }, 'Removed from saved.');
    else if (a === 'restore') patch({ status: 'new', reason: '' }, 'Brought back.');
    else if (a === 'pass') {
      menu(b, [{ head: 'Why pass? The next ideas learn from this.' }, ...PASS_REASONS.map((r) => ({ label: r, onClick: () => patch({ status: 'dismissed', reason: r }, `Passed: ${r}. The next ideas will learn from it.`, { status: 'new', reason: '' }) })), '-', { label: 'Just pass', onClick: () => patch({ status: 'dismissed', reason: '' }, 'Passed.', { status: 'new', reason: '' }) }], { align: 'left' });
    } else if (a === 'menu') {
      const s = (i.sources || [])[0];
      menu(b, [
        { label: 'Ask AI about this idea', icon: 'chat', onClick: () => askAI(`Help me turn this video idea into something great. Push back if it is weak.\n\nTitle: ${i.title}${i.hook ? '\nHook: ' + i.hook : ''}${i.angle ? '\nAngle: ' + i.angle : ''}`) },
        s ? { label: 'Remix the source outlier', icon: 'shuffle', onClick: () => remixDialog(s) } : null,
        { label: 'Copy idea', icon: 'copy', onClick: () => import('./ui.js').then((u) => u.copy([i.title, i.hook && 'Hook: ' + i.hook, i.angle, i.why && 'Why: ' + i.why, i.thumbnail && 'Thumbnail: ' + i.thumbnail].filter(Boolean).join('\n\n'), 'Idea copied')) },
        '-',
        { label: 'Delete idea', icon: 'trash', danger: true, onClick: async () => { try { await api('DELETE', '/api/ideas/' + encodeURIComponent(id)); S.st.ideas = S.st.ideas.filter((x) => x.id !== id); after(); toast('Idea deleted.'); } catch (er) { toastErr(er); } } },
      ].filter(Boolean));
    }
  });
}

export function askAI(text, ctx = {}) { S.chatDraft = { text, ctx }; go('#chat/new'); }

/* ---------- remix one outlier into three ideas ---------- */
export async function remixDialog(src) {
  const { modal } = await import('./ui.js');
  if (!S.st.ai.connected) return toastErr({ message: 'Remixing needs an AI. Connect one in Connections first; it takes a minute.', fix: { label: 'Open Connections', href: '#connections' } });
  const m = modal({
    title: 'Remix this outlier', sub: 'Three ideas for your channel that borrow what made it win: one close, one bolder, one that leads to an offer.', size: 'wide',
    body: `<div class="row top" style="gap:14px;margin-bottom:14px"><span class="thumb" style="width:168px;flex-shrink:0">${src.thumb ? `<img src="${esc(libThumb(src.thumb))}" alt="">` : ''}${src.outlier ? `<span class="badge red">${mult(src.outlier)}</span>` : ''}</span>
      <div><b>${esc(src.title)}</b><p class="meta">${esc(srcLine(src))}</p></div></div>
      <label class="field"><span>Your angle (optional)</span><input class="in" data-focus placeholder="For example: aim it at beginners, or tie it to my coaching offer"></label>
      <div data-out style="margin-top:16px"></div>`,
    actions: [{ label: 'Close' }, { label: 'Write 3 ideas', primary: true, onClick: async ({ bd }) => { await go(); return false; } }],
  });
  const out = m.bd.querySelector('[data-out]');
  const btn = m.btns[1];
  async function go() {
    btn.classList.add('busy');
    const w = new Work(out, { title: 'Remixing the outlier', note: 'Saved to Ideas when done.' });
    try {
      const r = await runJob('/api/ai/remix', { kind: src.kind || 'library', id: src.id, title: src.title, channel: src.channel, outlier: src.outlier, views: src.views, thumb: src.thumb ? libThumb(src.thumb) : '', focus: m.bd.querySelector('[data-focus]').value }, { work: w, label: 'Remixing an outlier' });
      r.ideas.slice().reverse().forEach(setIdea);
      out.innerHTML = `<div class="ideas" style="grid-template-columns:1fr">${r.ideas.map((x) => ideaCard(x)).join('')}</div>`;
      btn.textContent = 'Write 3 more';
      emit('counts');
    } catch (e) { w.fail(e, go); }
    btn.classList.remove('busy');
  }
  bindIdeas(out, () => { out.querySelectorAll('[data-idea]').forEach((c) => { const x = S.st.ideas.find((y) => y.id === c.dataset.idea); if (x) c.outerHTML = ideaCard(x); }); });
}

/* ---------- saved outliers ---------- */
export const savedKey = (kind, id) => kind + ':' + id;
export const isSaved = (kind, id) => (S.st.saved || []).some((s) => s.key === savedKey(kind, id));
export async function toggleSave(item) {
  const key = savedKey(item.kind, item.id);
  try {
    const r = isSaved(item.kind, item.id) ? await api('DELETE', '/api/saved/' + encodeURIComponent(key)) : await api('POST', '/api/saved', item);
    S.st.saved = r.saved;
    toast(isSaved(item.kind, item.id) ? 'Saved to your swipe file.' : 'Removed from saved.');
    return true;
  } catch (e) { toastErr(e); return false; }
}

export const plural = (n, w, p) => `${comma(n)} ${n === 1 ? w : p || w + 's'}`;
export const greet = (tz) => { let h = 12; try { h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', hourCycle: 'h23' }).format(new Date())); } catch { /* default */ } return h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
export { $, $$ };

/* ---------- daily ideas: one run at a time, shared by every page ---------- */
export function startIdeas(body = {}, attachId = null) {
  if (S.ideasRun && !S.ideasRun.done) return S.ideasRun;
  const run = S.ideasRun = { steps: [], t0: Date.now(), chars: 0, jobId: attachId, done: false, error: null, result: null, skipped: null, auto: !!body.auto, label: body.auto ? "Writing today's ideas" : 'Writing new ideas' };
  const ping = () => emit('ideas-run', run);
  const h = {
    label: run.label,
    start: (ev) => { run.jobId = ev.job; if (ev.label) run.label = ev.label; ping(); },
    status: (t) => { if (t && run.steps[run.steps.length - 1] !== t) run.steps.push(t); ping(); },
    progress: (c) => { run.chars = c; ping(); },
  };
  const p = attachId ? attachJob(attachId, h) : runJob('/api/ai/ideas', body, h);
  p.then((r) => {
    if (r && r.skipped) run.skipped = r.reason || 'skipped';
    else if (r && Array.isArray(r.ideas)) {
      [...r.ideas].reverse().forEach(setIdea);
      if (r.batch) S.st.batches.unshift(r.batch);
      if (!r.batch || r.batch.day === S.st.today) S.st.hasToday = true;
      run.result = r;
    }
  }).catch((e) => { run.error = e; if (e.code === 'gone') refresh().catch(() => {}); })
    .finally(() => {
      run.done = true; ping(); emit('counts');
      const v = S.view && S.view.name;
      if (run.result && v !== 'today' && v !== 'ideas') toast(`${run.result.ideas.length} new video ideas are ready.`, { action: { label: 'See them', onClick: () => go('#today') } });
      if (run.error && run.error.code !== 'stopped' && run.error.code !== 'gone' && v !== 'today' && v !== 'ideas') toastErr(run.error);
    });
  ping();
  return run;
}

// Live panel for the shared ideas run. Re-binds when you come back to the page.
export function bindIdeasRun(el, onDone) {
  const run = S.ideasRun; if (!run) return () => {};
  const w = new Work(el, { title: run.label, note: 'This keeps going while you use other pages. Keep this tab open until it is done. New ideas land here.' });
  w.t0 = run.t0; w.jobId = run.jobId; w.steps = [...run.steps]; w.chars = run.chars; w.paint(); w.tick();
  const on = () => {
    w.jobId = run.jobId; w.chars = run.chars;
    if (run.steps.length !== w.steps.length) { w.steps = [...run.steps]; w.paint(); }
    w.tick();
    if (run.done) { w.end(); bus.removeEventListener('ideas-run', on); onDone && onDone(run); }
  };
  bus.addEventListener('ideas-run', on);
  return () => { w.end(); bus.removeEventListener('ideas-run', on); };
}

export async function moreIdeasDialog() {
  const { modal } = await import('./ui.js');
  if (!S.st.ai.connected) return toastErr({ message: 'New ideas need an AI. Connect one in Connections first; it takes a minute.', fix: { label: 'Open Connections', href: '#connections' } });
  if (S.ideasRun && !S.ideasRun.done) { go('#today'); return toast('Ideas are already being written. Watch them on Today.'); }
  const n = S.st.settings.ideasPerDay || 5;
  modal({
    title: 'Get new video ideas', sub: 'Built from outlier videos that fit your Channel DNA. Takes one to three minutes.',
    body: `<div class="stack"><label class="field"><span>How many</span><select class="in" data-n>${[3, 5, 8, 10].map((k) => `<option ${k === n ? 'selected' : ''}>${k}</option>`).join('')}${[3, 5, 8, 10].includes(n) ? '' : `<option selected>${n}</option>`}</select></label>
      <label class="field"><span>Focus (optional)</span><textarea class="in" rows="3" data-f placeholder="For example: beginner tutorials, videos that lead to my free guide, or a topic you want to test"></textarea></label>
      ${S.st.profile ? '' : '<p class="meta">Tip: ideas fit much better once your Channel DNA is built. They still work without it.</p>'}</div>`,
    actions: [{ label: 'Cancel' }, { label: 'Write ideas', primary: true, onClick: ({ bd }) => { startIdeas({ count: Number(bd.querySelector('[data-n]').value), focus: bd.querySelector('[data-f]').value.trim() }); go('#today'); } }],
  });
}

export async function newVideoDialog(prefill = {}) {
  const { modal } = await import('./ui.js');
  modal({
    title: 'New video', sub: `Starts in the ${STAGE[prefill.stage || 'idea']} column. You can add the outline, script, titles and thumbnails next.`,
    body: `<div class="stack"><label class="field"><span>Working title</span><input class="in" data-t maxlength="200" value="${esc(prefill.title || '')}" placeholder="What is the video about?"></label>
      <label class="field"><span>Angle (optional)</span><textarea class="in" rows="3" data-a placeholder="The take, the promise, or what makes it different">${esc(prefill.angle || '')}</textarea></label>
      <label class="field"><span>Stage</span><select class="in" data-s>${STAGES.map((s) => `<option value="${s}" ${s === (prefill.stage || 'idea') ? 'selected' : ''}>${STAGE[s]}</option>`).join('')}</select></label></div>`,
    actions: [{ label: 'Cancel' }, { label: 'Create video', primary: true, onClick: async ({ bd }) => {
      const title = bd.querySelector('[data-t]').value.trim();
      if (!title) { toast('Give the video a working title first.'); bd.querySelector('[data-t]').focus(); return false; }
      try {
        const r = await api('POST', '/api/videos', { title, angle: bd.querySelector('[data-a]').value.trim(), stage: bd.querySelector('[data-s]').value, ...(prefill.extra || {}) });
        setVideo(r.video); emit('counts'); go('#video/' + r.video.id);
      } catch (e) { toastErr(e); return false; }
    } }],
  });
}

export async function newIdeaDialog() {
  const { modal } = await import('./ui.js');
  modal({
    title: 'New idea', sub: 'Saved to Ideas so you can come back to it, or add it to the board later.',
    body: `<div class="stack"><label class="field"><span>Title</span><input class="in" data-t maxlength="140" placeholder="A title you would click"></label>
      <label class="field"><span>Hook (optional)</span><textarea class="in" rows="2" data-h placeholder="The first lines of the video"></textarea></label>
      <label class="field"><span>Angle (optional)</span><textarea class="in" rows="3" data-a placeholder="What makes it different, and who it is for"></textarea></label>
      <label class="field"><span>Pillar (optional)</span><select class="in" data-p><option value="">None</option>${PILLARS.map((p) => `<option>${esc(p)}</option>`).join('')}</select></label></div>`,
    actions: [{ label: 'Cancel' }, { label: 'Save idea', primary: true, onClick: async ({ bd }) => {
      const title = bd.querySelector('[data-t]').value.trim();
      if (!title) { toast('Give the idea a title first.'); bd.querySelector('[data-t]').focus(); return false; }
      try {
        const r = await api('POST', '/api/ideas', { title, hook: bd.querySelector('[data-h]').value.trim(), angle: bd.querySelector('[data-a]').value.trim(), pillar: bd.querySelector('[data-p]').value, from: 'manual' });
        setIdea(r.idea); emit('counts');
        if (location.hash.startsWith('#ideas')) { go('#ideas/saved'); toast('Idea saved. It is at the top of Saved.'); }
        else toast('Idea saved.', { action: { label: 'Open Ideas', onClick: () => go('#ideas/saved') } });
      } catch (e) { toastErr(e); return false; }
    } }],
  });
}

/* ---------- your own channel: connect it, then study it ---------- */
// The study runs by itself the first time a channel is connected: niche, topics and how they perform.
export const Study = { running: false, status: '', error: null };
export async function studyChannel({ quiet = false } = {}) {
  if (Study.running) return;
  Study.running = true; Study.error = null; Study.status = ''; emit('study');
  try {
    const res = await runJob('/api/ai/study', {}, { label: 'Studying your channel', status: (t) => { Study.status = t; emit('study'); } });
    if (S.st) S.st.study = res.study;
    const here = S.view && S.view.name === 'outliers' && S.view.parts[0] === 'mine';
    if (!quiet && !here) toast('Your channel study is ready: niche, topics and what works.', { action: { label: 'Open', onClick: () => go('#outliers/mine') } });
  } catch (e) {
    Study.error = e.code === 'stopped' ? null : e;
  } finally { Study.running = false; emit('study'); }
}
// Whether a link or handle points at the channel that is already connected.
export function isMyChannel(input) {
  const c = S.st && S.st.channel; const x = String(input || '').trim().toLowerCase(); if (!c || !x) return false;
  const h = String(c.handle || '').toLowerCase();
  return (c.channelId && x.includes(String(c.channelId).toLowerCase())) || (!!h && (x === h || x.endsWith('/' + h) || x.includes('/' + h + '/') || x.includes('/' + h + '?')));
}
export async function connectMine(input) {
  const res = await api('POST', '/api/youtube/channel', { input });
  S.st.channel = res.channel; S.st.study = res.study || null;
  if (!S.st.settings.channel) S.st.settings.channel = 'https://www.youtube.com/' + (res.channel.handle || 'channel/' + res.channel.channelId);
  emit('counts');
  if (res.studyNeeded) studyChannel();
  return res;
}
// A channel link saved in Settings or setup is connected without another step, once there is a way to read
// YouTube. Each link is tried once per visit, so a wrong link does not ask again on every page.
const autoTried = new Set();
export async function autoChannel() {
  const st = S.st; if (!st || st.demo) return;
  const link = String((st.settings && st.settings.channel) || '').trim();
  if (st.channel) {
    if (!st.study && st.ai && st.ai.connected && !Study.running && !autoTried.has('study:' + st.channel.channelId)) { autoTried.add('study:' + st.channel.channelId); studyChannel(); }
    return;
  }
  if (!link || !st.channelSource || autoTried.has(link) || !/youtube\.com\/|youtu\.be\/|^@[\w.-]{2,}$/i.test(link)) return;
  autoTried.add(link);
  try { const res = await connectMine(link); toast(`Connected ${res.channel.title}.${res.studyNeeded ? ' Studying it now.' : ''}`); emit('channel'); }
  catch (e) { emit('channel', { error: e }); }
}
bus.addEventListener('state', () => { autoChannel(); });

// Content: every video from idea to published, as a board, a list or a calendar.
import { S, bus, emit, STAGE, STAGES, refresh, video, setVideo, pickedThumb, newVideoDialog, plural, checksDone, slotOf } from '../core.js';
import { api } from '../api.js';
import { esc, toast, toastErr, menu, confirmBox, relDay, fmtDay, ago, words, debounce, addDays } from '../ui.js';
import { icon } from '../icons.js';

const MODES = [['board', 'columns', 'Board'], ['list', 'list', 'List'], ['calendar', 'calendar', 'Calendar']];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const title = () => 'Content';

let live = null;
export function update(r) { if (!live) return false; live(r); return true; }

const checksOf = (v) => checksDone(v);
const byOrder = (a, b) => (a.order || 0) - (b.order || 0) || String(b.updatedAt).localeCompare(String(a.updatedAt));
const dateOf = (v) => (v.publishAt ? v.publishAt.slice(0, 10) : v.due || '');

export function render(el, r) {
  const state = { mode: 'board', stage: '', m: '', q: '', sort: 'updated', dir: -1 };
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  root.innerHTML = `
    <div class="pagehead"><div><h1>Content</h1><p>Every video from idea to published. Drag cards between stages, or open one to write the outline, script, titles and thumbnails.</p></div>
      <div class="acts"><nav class="seg" data-seg aria-label="View"></nav><button type="button" class="btn primary" data-new>${icon('plus')}New video</button></div></div>
    <div data-body></div>`;
  const body = root.querySelector('[data-body]');
  let dragId = null; let dropped = false;

  const fromRoute = (rt) => {
    state.mode = MODES.some((m) => m[0] === rt.parts[0]) ? rt.parts[0] : 'board';
    state.stage = STAGES.includes(rt.q.get('stage')) ? rt.q.get('stage') : '';
    state.m = /^\d{4}-\d{2}$/.test(rt.q.get('m') || '') ? rt.q.get('m') : S.st.today.slice(0, 7);
  };

  const drawSeg = () => {
    root.querySelector('[data-seg]').innerHTML = MODES.map(([k, ic, label]) => `<a href="#videos/${k}" ${state.mode === k ? 'aria-current="page"' : ''}>${icon(ic)}<span class="hide-sm">${label}</span></a>`).join('');
  };

  /* ---------- board ---------- */
  const card = (v) => {
    const today = S.st.today;
    const src = pickedThumb(v);
    const c = checksOf(v);
    const pills = [];
    if (v.pillar) pills.push(`<span class="pill line">${esc(v.pillar)}</span>`);
    if (v.potential && v.stage !== 'published' && Number.isFinite(v.potential.score)) pills.push(`<span class="pill line pots" title="Potential score: ${v.potential.score} out of 100">${icon('trending')}${v.potential.score}</span>`);
    // The slot line: when it goes out, the way a TV guide prints it.
    let slot = '';
    if (v.stage === 'published' && v.publishedAt) slot = `<span class="slot live"><b>${esc(relDay(v.publishedAt.slice(0, 10), today))}</b><span>Published</span></span>`;
    else if (v.publishAt || v.due) { const sl = slotOf(v, today); slot = `<span class="slot ${sl.cls === 'late' ? 'late' : ''}"><b>${esc(sl.day)}</b><span>${esc(sl.note)}</span></span>`; }
    return `<div class="vc" draggable="true" data-id="${esc(v.id)}">
      <a href="#video/${esc(v.id)}" draggable="false">${src ? `<span class="thumb"><img src="${esc(src)}" alt="" loading="lazy" draggable="false"></span>` : ''}${slot}<h4 class="clamp3">${esc(v.title || 'Untitled video')}</h4></a>
      <div class="m">${pills.join('')}<button type="button" class="ibtn sm vmore" data-vmenu aria-label="Actions for ${esc(v.title || 'this video')}">${icon('more')}</button></div>
      ${c.total ? `<div class="bar" title="${c.done} of ${c.total} steps done for ${esc(STAGE[v.stage])}"><i style="width:${Math.round((c.done / c.total) * 100)}%"></i></div>` : ''}
    </div>`;
  };

  const drawBoard = () => {
    const vids = S.st.videos;
    body.innerHTML = `${vids.length ? '' : `<p class="muted" style="margin:0 0 12px">Nothing here yet. Add an idea from <a class="lnk" href="#today">Today</a> or start one with New video.</p>`}<div class="board" data-board>${STAGES.map((s) => {
      const list = vids.filter((v) => v.stage === s).sort(byOrder);
      return `<section class="col" data-stage="${s}" aria-label="${STAGE[s]}">
        <header><i class="stage-dot st-${s}"></i><h3>${STAGE[s]}</h3><span class="n">${list.length}</span><button type="button" class="ibtn sm" data-addin="${s}" aria-label="New video in ${STAGE[s]}">${icon('plus')}</button></header>
        <div class="list">${list.map(card).join('')}</div>
        ${s === 'idea' || !list.length ? `<button type="button" class="add" data-addin="${s}">${icon('plus')}New video</button>` : ''}
      </section>`;
    }).join('')}</div>
    ${vids.length ? '<p class="meta show-sm" style="margin-top:4px">Use the three dots on a card to move it to another stage.</p>' : ''}`;
    if (state.stage) { const col = body.querySelector(`.col[data-stage="${state.stage}"]`); if (col) col.scrollIntoView({ block: 'nearest', inline: 'start' }); }
  };

  const cardMenu = (btn, v) => {
    menu(btn, [
      { label: 'Open', icon: 'edit', href: '#video/' + v.id },
      '-', { head: 'Move to' },
      ...STAGES.filter((s) => s !== v.stage).map((s) => ({ label: STAGE[s], onClick: () => moveTo(v, s) })),
      '-',
      { label: 'Delete video', icon: 'trash', danger: true, onClick: () => removeVideo(v) },
    ]);
  };

  const moveTo = async (v, stage) => {
    try {
      const res = await api('PATCH', '/api/videos/' + encodeURIComponent(v.id), { stage });
      setVideo(res.video); draw(); emit('counts');
      toast(`Moved to ${STAGE[stage]}.`);
    } catch (e) { toastErr(e); }
  };

  const removeVideo = async (v) => {
    const ok = await confirmBox('Delete this video?', `"${v.title || 'Untitled video'}" and its outline, script, titles and thumbnails will be gone. This cannot be undone.`, { ok: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api('DELETE', '/api/videos/' + encodeURIComponent(v.id));
      S.st.videos = S.st.videos.filter((x) => x.id !== v.id);
      S.st.ideas.forEach((i) => { if (i.videoId === v.id) { i.videoId = null; i.status = 'saved'; } });
      draw(); emit('counts'); toast('Video deleted.');
    } catch (e) { toastErr(e); }
  };

  body.addEventListener('dragstart', (e) => {
    const c = e.target.closest && e.target.closest('.vc'); if (!c) return;
    dragId = c.dataset.id; dropped = false;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', dragId); } catch { /* some browsers */ }
    requestAnimationFrame(() => c.classList.add('drag'));
  });
  body.addEventListener('dragover', (e) => {
    if (!dragId) return;
    const col = e.target.closest && e.target.closest('.col'); if (!col) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    body.querySelectorAll('.col.over').forEach((x) => { if (x !== col) x.classList.remove('over'); });
    col.classList.add('over');
    const list = col.querySelector('.list');
    const c = body.querySelector(`.vc[data-id="${CSS.escape(dragId)}"]`); if (!c) return;
    const after = [...list.querySelectorAll('.vc')].filter((x) => x !== c).find((x) => { const b = x.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
    if (after) { if (c.nextElementSibling !== after) list.insertBefore(c, after); } else if (list.lastElementChild !== c) list.appendChild(c);
  });
  body.addEventListener('drop', async (e) => {
    if (!dragId) return;
    const col = e.target.closest && e.target.closest('.col'); if (!col) return;
    e.preventDefault(); dropped = true;
    const stage = col.dataset.stage; const id = dragId;
    const ids = [...col.querySelectorAll('.list .vc')].map((x) => x.dataset.id);
    const v = video(id); const from = v && v.stage;
    ids.forEach((x, i) => { const y = video(x); if (y) { y.stage = stage; y.order = i + 1; if (stage === 'published' && !y.publishedAt) y.publishedAt = new Date().toISOString(); } });
    drawBoard();
    try {
      await api('POST', '/api/videos/reorder', { stage, ids });
      if (from !== stage) { emit('counts'); toast(`Moved to ${STAGE[stage]}.`, { action: { label: 'Undo', onClick: () => moveTo(video(id), from) } }); }
    } catch (er) { toastErr(er); await refresh().catch(() => {}); drawBoard(); }
  });
  body.addEventListener('dragend', () => {
    body.querySelectorAll('.vc.drag').forEach((x) => x.classList.remove('drag'));
    body.querySelectorAll('.col.over').forEach((x) => x.classList.remove('over'));
    if (!dropped && dragId && state.mode === 'board') drawBoard();
    dragId = null;
  });

  /* ---------- list ---------- */
  const COLS = [['title', 'Title'], ['stage', 'Stage'], ['pillar', 'Pillar'], ['due', 'Due'], ['publish', 'Publish'], ['words', 'Words'], ['updated', 'Updated']];
  const sortVal = (v, k) => ({ title: (v.title || '').toLowerCase(), stage: STAGES.indexOf(v.stage), pillar: v.pillar || '~', due: v.due || '9999', publish: v.publishAt || v.publishedAt || '9999', words: words(v.script), updated: v.updatedAt || '' }[k]);

  const drawList = () => {
    body.innerHTML = `<div class="gtools"><label class="qsearch">${icon('search')}<input type="search" data-q placeholder="Search videos" aria-label="Search videos"></label></div>
      <div class="chips wrap" data-stages></div>
      <div data-table></div>`;
    const q = body.querySelector('[data-q]'); q.value = state.q;
    q.addEventListener('input', debounce(() => { state.q = q.value; drawRows(); }, 120));
    drawRows();
  };
  const drawRows = () => {
    const vids = S.st.videos;
    body.querySelector('[data-stages]').innerHTML = [['', 'All', vids.length], ...STAGES.map((s) => [s, STAGE[s], vids.filter((v) => v.stage === s).length])]
      .map(([k, label, n]) => `<button type="button" class="chip sm" data-stage="${k}" aria-pressed="${state.stage === k}">${k ? `<i class="stage-dot st-${k}"></i>` : ''}${label}<small>${n}</small></button>`).join('');
    const words0 = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = vids.filter((v) => (!state.stage || v.stage === state.stage) && words0.every((w) => [v.title, v.angle, v.pillar, v.notes].join(' ').toLowerCase().includes(w)));
    list.sort((a, b) => { const x = sortVal(a, state.sort); const y = sortVal(b, state.sort); return (x > y ? 1 : x < y ? -1 : 0) * state.dir; });
    const box = body.querySelector('[data-table]');
    if (!list.length) {
      box.innerHTML = `<div class="empty">${icon('board')}<h3>${vids.length ? 'No videos match' : 'No videos yet'}</h3><p>${vids.length ? 'Try another stage or fewer words.' : 'Add an idea from Today, or start one with New video.'}</p></div>`;
      return;
    }
    const today = S.st.today;
    box.innerHTML = `<div class="tablewrap"><table class="table"><thead><tr>${COLS.map(([k, label]) => `<th data-sort="${k}" aria-sort="${state.sort === k ? (state.dir > 0 ? 'ascending' : 'descending') : 'none'}">${label}${state.sort === k ? icon(state.dir > 0 ? 'chevU' : 'chevD') : ''}</th>`).join('')}</tr></thead>
      <tbody>${list.map((v) => `<tr data-href="#video/${esc(v.id)}">
        <td style="min-width:260px"><a class="t" href="#video/${esc(v.id)}">${esc(v.title || 'Untitled video')}</a></td>
        <td class="nowrap"><span class="row" style="gap:6px"><i class="stage-dot st-${v.stage}"></i>${STAGE[v.stage]}</span></td>
        <td class="muted">${esc(v.pillar || '')}</td>
        <td class="nowrap ${v.due && v.due < today && v.stage !== 'published' ? 'overdue' : ''}">${v.due ? esc(relDay(v.due, today)) : '<span class="faint">None</span>'}</td>
        <td class="nowrap">${v.publishAt ? esc(relDay(v.publishAt.slice(0, 10), today)) : v.publishedAt ? 'Live ' + esc(fmtDay(v.publishedAt)) : '<span class="faint">None</span>'}</td>
        <td class="nowrap">${words(v.script) ? words(v.script).toLocaleString('en-US') : '<span class="faint">0</span>'}</td>
        <td class="nowrap muted">${esc(ago(v.updatedAt))}</td></tr>`).join('')}</tbody></table></div>
      <p class="count" style="padding-top:12px">${plural(list.length, 'video')}</p>`;
  };
  body.addEventListener('click', (e) => {
    if (state.mode !== 'list') return;
    const th = e.target.closest('th[data-sort]');
    if (th) { const k = th.dataset.sort; if (state.sort === k) state.dir *= -1; else { state.sort = k; state.dir = k === 'updated' ? -1 : 1; } drawRows(); return; }
    const chip = e.target.closest('[data-stage]');
    if (chip && chip.classList.contains('chip')) { state.stage = chip.dataset.stage; history.replaceState(null, '', '#videos/list' + (state.stage ? '?stage=' + state.stage : '')); drawRows(); return; }
    const tr = e.target.closest('tr[data-href]');
    if (tr && !e.target.closest('a')) location.hash = tr.dataset.href;
  });

  /* ---------- calendar ---------- */
  const drawCal = () => {
    const [y, m] = state.m.split('-').map(Number);
    const first = `${state.m}-01`;
    const dow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const start = addDays(first, -dow);
    const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells = Math.ceil((dow + daysIn) / 7) * 7;
    const today = S.st.today;
    // This week gets a band, the way a printed guide shades the current week.
    const wk0 = addDays(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7)); const wk1 = addDays(wk0, 6);
    const ev = {};
    S.st.videos.forEach((v) => { const d = v.stage === 'published' && v.publishedAt && !v.publishAt ? v.publishedAt.slice(0, 10) : dateOf(v); if (d) (ev[d] = ev[d] || []).push(v); });
    const days = [];
    for (let i = 0; i < cells; i++) {
      const d = addDays(start, i);
      const list = (ev[d] || []).sort(byOrder);
      days.push(`<div class="d ${d.slice(0, 7) !== state.m ? 'out' : ''} ${d >= wk0 && d <= wk1 ? 'wk' : ''} ${d === today ? 'today' : ''}" data-day="${d}">
        <span class="dn">${Number(d.slice(8))}</span>
        ${list.map((v) => { const due = !v.publishAt && !(v.stage === 'published' && v.publishedAt); return `<a class="ev ${due ? 'due' : ''}" href="#video/${esc(v.id)}" title="${esc((due ? 'Due: ' : v.stage === 'published' ? 'Published: ' : 'Publishes: ') + (v.title || 'Untitled video'))}"><i class="st-${v.stage}"></i><span>${esc(v.title || 'Untitled video')}</span></a>`; }).join('')}
      </div>`);
    }
    const loose = S.st.videos.filter((v) => !dateOf(v) && v.stage !== 'published').sort(byOrder);
    body.innerHTML = `<div class="toolbar">
        <button type="button" class="ibtn sm" data-mon="-1" aria-label="Previous month">${icon('chevL')}</button>
        <h2 class="sec" style="min-width:170px;justify-content:center">${MONTHS[m - 1]} ${y}</h2>
        <button type="button" class="ibtn sm" data-mon="1" aria-label="Next month">${icon('chevR')}</button>
        <button type="button" class="btn sm" data-mon="0">Today</button>
        <span class="grow"></span><span class="meta hide-sm">Filled: publish date. Outlined: due date. Click an empty spot on a day to schedule a video.</span></div>
      <div class="cal">${WD.map((w) => `<div class="dh">${w}</div>`).join('')}${days.join('')}</div>
      <div class="sechead"><h2 class="sec">Not scheduled <small>${loose.length}</small></h2><p>Videos with no due date or publish date. Click a day above to give one a date.</p></div>
      ${loose.length ? `<div class="chips wrap">${loose.map((v) => `<a class="chip sm" href="#video/${esc(v.id)}"><i class="stage-dot st-${v.stage}"></i>${esc(v.title || 'Untitled video')}</a>`).join('')}</div>` : '<p class="muted">Every video in production has a date.</p>'}`;
  };
  const shiftMonth = (n) => {
    if (n === 0) state.m = S.st.today.slice(0, 7);
    else { const [y, m] = state.m.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); state.m = d.toISOString().slice(0, 7); }
    history.replaceState(null, '', '#videos/calendar?m=' + state.m);
    drawCal();
  };
  body.addEventListener('click', (e) => {
    if (state.mode !== 'calendar') return;
    const b = e.target.closest('[data-mon]'); if (b) { shiftMonth(Number(b.dataset.mon)); return; }
    if (e.target.closest('a')) return;
    const d = e.target.closest('.d[data-day]'); if (!d) return;
    const day = d.dataset.day;
    const loose = S.st.videos.filter((v) => !dateOf(v) && v.stage !== 'published').sort(byOrder).slice(0, 12);
    menu(d.querySelector('.dn'), [
      { head: `Due ${fmtDay(day, true)}` },
      ...loose.map((v) => ({ label: v.title || 'Untitled video', onClick: async () => {
        try { const res = await api('PATCH', '/api/videos/' + encodeURIComponent(v.id), { due: day }); setVideo(res.video); drawCal(); toast(`Due date set to ${fmtDay(day)}.`); } catch (er) { toastErr(er); }
      } })),
      loose.length ? '-' : null,
      { label: 'New video due this day', icon: 'plus', onClick: () => newVideoDialog({ extra: { due: day } }) },
    ].filter(Boolean), { align: 'left' });
  });

  /* ---------- shared ---------- */
  const draw = () => {
    drawSeg();
    if (state.mode === 'list') drawList();
    else if (state.mode === 'calendar') drawCal();
    else drawBoard();
  };
  root.addEventListener('click', (e) => {
    const add = e.target.closest('[data-addin]');
    if (add) { newVideoDialog({ stage: add.dataset.addin }); return; }
    if (e.target.closest('[data-new]')) { newVideoDialog(); return; }
    const more = e.target.closest('[data-vmenu]');
    if (more) { e.preventDefault(); const v = video(more.closest('.vc').dataset.id); if (v) cardMenu(more, v); }
  });

  const onState = () => { if (!dragId) draw(); };
  bus.addEventListener('state', onState);
  fromRoute(r);
  draw();
  live = (rt) => { const mode = state.mode; fromRoute(rt); if (mode !== state.mode) window.scrollTo(0, 0); draw(); };

  return () => {
    live = null;
    bus.removeEventListener('state', onState);
  };
}

// Shot list tab on a video page: a filming checklist the AI builds from the script, grouped by section.
import { esc, toast, copy } from '../ui.js';
import { icon } from '../icons.js';

const KINDS = [['a-roll', 'A-roll'], ['b-roll', 'B-roll'], ['screen', 'Screen'], ['graphic', 'Graphic'], ['insert', 'Insert']];
const KIND = Object.fromEntries(KINDS);
const rid = () => Math.random().toString(36).slice(2, 10);

export function tabShots(box, { v, id, setField, startTask, slotRun, fillSlots }) {
  let filter = '';
  const hasText = !!(String(v.script || '').trim() || String(v.outline || '').trim());
  box.innerHTML = `<div class="vgridw">
    <div>
      <div class="toolbar">
        <div class="row wrap grow" data-kinds></div>
        <button type="button" class="btn primary" data-write ${slotRun('shots') || !hasText ? 'disabled' : ''}>${icon('sparkle')}${v.shots.length ? 'Write a new shot list' : 'Write the shot list'}</button></div>
      ${hasText ? '' : `<p class="meta" style="margin-bottom:12px">The shot list is built from the script. <a class="lnk" href="#video/${esc(id)}/script">Write the script first</a>.</p>`}
      <div data-run="shots"></div>
      <form class="row addown" data-add><input class="in" maxlength="500" placeholder="Add your own shot, for example: close up of the mic while I talk" aria-label="Add your own shot"><button class="btn" type="submit">${icon('plus')}Add</button></form>
      <div data-list></div>
    </div>
    <aside class="gap16">
      <section class="panel"><h3>Filming progress</h3><div data-prog style="margin-top:12px"></div>
        <div class="row wrap" style="margin-top:14px"><button type="button" class="btn sm" data-copy>${icon('copy')}Copy as a checklist</button></div></section>
      <section class="panel"><h3>What each kind means</h3><ul class="tips">
        <li><b>A-roll</b>: you talking to camera.</li>
        <li><b>B-roll</b>: cutaway footage over your voice.</li>
        <li><b>Screen</b>: a screen recording.</li>
        <li><b>Graphic</b>: text, a chart or an overlay made in the edit.</li>
        <li><b>Insert</b>: a close up of hands, a product or a detail.</li></ul></section>
    </aside></div>`;

  const save = (next) => setField('shots', next, true);
  const paintKinds = () => {
    const n = (k) => v.shots.filter((s) => !k || s.kind === k).length;
    box.querySelector('[data-kinds]').innerHTML = [['', 'All'], ...KINDS].map(([k, l]) => `<button type="button" class="chip sm" data-kind="${k}" aria-pressed="${filter === k}">${l}<small>${n(k)}</small></button>`).join('');
  };
  const paintProg = () => {
    const done = v.shots.filter((s) => s.done).length; const all = v.shots.length;
    const pct = all ? Math.round((done / all) * 100) : 0;
    box.querySelector('[data-prog]').innerHTML = all
      ? `<div class="shotbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div><p class="meta" style="margin-top:8px">${done} of ${all} shots filmed${done === all ? '. Everything is in the can.' : ''}</p>`
      : '<p class="meta">No shots yet.</p>';
  };
  const paintList = () => {
    const el = box.querySelector('[data-list]');
    const list = v.shots.filter((s) => !filter || s.kind === filter);
    if (!v.shots.length) { el.innerHTML = `<div class="empty sm">${icon('film')}<h3>No shot list yet</h3><p>The AI reads the script and plans every shot in order: A-roll setups, B-roll, screen recordings, graphics and close ups.</p></div>`; return; }
    if (!list.length) { el.innerHTML = '<p class="meta">No shots of this kind.</p>'; return; }
    const groups = [];
    for (const s of list) { const g = groups[groups.length - 1]; if (g && g.name === s.section) g.items.push(s); else groups.push({ name: s.section, items: [s] }); }
    el.innerHTML = groups.map((g) => `<section class="shotgrp"><p class="flabel">${esc(g.name || 'Extra shots')}</p><div class="opts">${g.items.map((s) => `<div class="opt shot ${s.done ? 'on' : ''}" data-sid="${esc(s.id)}">
        <button type="button" class="pickb" data-sdone aria-pressed="${s.done}" aria-label="${s.done ? 'Filmed' : 'Mark as filmed'}">${s.done ? icon('check') : ''}</button>
        <div class="grow"><p><span class="pill kind-${esc(s.kind)}">${esc(KIND[s.kind] || 'B-roll')}</span> ${esc(s.shot)}</p>${s.line || s.props ? `<p class="meta">${esc([s.line ? 'Covers: ' + s.line : '', s.props ? 'Have ready: ' + s.props : ''].filter(Boolean).join(' · '))}</p>` : ''}</div>
        <button type="button" class="ibtn sm" data-sdel aria-label="Remove this shot">${icon('x')}</button></div>`).join('')}</div></section>`).join('');
  };
  const paint = () => { paintKinds(); paintProg(); paintList(); };
  paint();

  box.querySelector('[data-add]').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = e.currentTarget.querySelector('input'); const text = inp.value.trim().replace(/\s+/g, ' ');
    if (!text) { inp.focus(); return; }
    save([...v.shots, { id: 's_' + rid(), section: 'Extra shots', kind: filter || 'b-roll', shot: text.slice(0, 500), line: '', props: '', done: false, mine: true }]);
    inp.value = ''; paint();
  });
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-write]')) return startTask('shots');
    const k = e.target.closest('[data-kind]'); if (k) { filter = k.dataset.kind; paint(); return; }
    if (e.target.closest('[data-copy]')) {
      if (!v.shots.length) return toast('There are no shots to copy yet.');
      let last = null; const lines = [];
      for (const s of v.shots) { if (s.section !== last) { lines.push((lines.length ? '\n' : '') + (s.section || 'Extra shots')); last = s.section; } lines.push(`[${s.done ? 'x' : ' '}] ${KIND[s.kind] || 'B-roll'}: ${s.shot}${s.props ? ' (have ready: ' + s.props + ')' : ''}`); }
      return copy(lines.join('\n'), 'Shot list copied');
    }
    const row = e.target.closest('[data-sid]'); if (!row) return;
    const s = v.shots.find((x) => x.id === row.dataset.sid); if (!s) return;
    if (e.target.closest('[data-sdone]')) { save(v.shots.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x))); paint(); }
    else if (e.target.closest('[data-sdel]')) {
      const before = v.shots;
      save(v.shots.filter((x) => x.id !== s.id)); paint();
      toast('Shot removed.', { action: { label: 'Undo', onClick: () => { save(before); if (box.isConnected) paint(); } } });
    }
  });
  return fillSlots(box);
}

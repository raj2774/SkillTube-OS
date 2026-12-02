// Ideas: every idea the AI wrote, plus your own, in four tabs: new, saved, on the board and passed.
import { S, bus, PILLARS, PASS_REASONS, ideaCard, bindIdeas, startIdeas, bindIdeasRun, moreIdeasDialog, newIdeaDialog, plural } from '../core.js';
import { esc, errHTML, relDay, debounce } from '../ui.js';
import { icon } from '../icons.js';

const TABS = [['new', 'New', 'new'], ['saved', 'Saved', 'saved'], ['added', 'On the board', 'added'], ['passed', 'Passed', 'dismissed']];
const PAGE = 60;

export const title = () => 'Ideas';

export function render(el, r) {
  const st0 = { tab: 'new', q: '', pillar: '', shown: PAGE };
  const state = { ...st0 };
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  let unRun = null;

  const fromRoute = (rt) => {
    const t = TABS.find((x) => x[0] === rt.parts[0]);
    state.tab = t ? t[0] : 'new';
    state.q = rt.q.get('q') || '';
    state.shown = PAGE;
  };
  fromRoute(r);

  root.innerHTML = `
    <div class="pagehead"><div><h1>Ideas</h1><p>Every idea the AI has written for you, plus your own. Add the strong ones to the board, save the maybes, and pass on the rest with a reason so the next batch gets better.</p></div>
      <div class="acts"><button type="button" class="btn" data-newidea>${icon('plus')}New idea</button><button type="button" class="btn primary" data-more>${icon('sparkle')}Get new ideas</button></div></div>
    <nav class="tabs" data-tabs aria-label="Idea lists"></nav>
    <div data-run></div>
    <div class="gtools"><label class="qsearch">${icon('search')}<input type="search" data-q placeholder="Search ideas" aria-label="Search ideas"></label>
      <select class="sel" data-pillar aria-label="Filter by pillar"><option value="">All pillars</option>${PILLARS.map((p) => `<option>${esc(p)}</option>`).join('')}</select>
      <span class="grow"></span><span class="meta" data-count></span></div>
    <div data-list></div>`;
  const qEl = root.querySelector('[data-q]');
  qEl.value = state.q;

  const statusOf = () => TABS.find((x) => x[0] === state.tab)[2];
  const matches = (i) => {
    if (state.pillar && i.pillar !== state.pillar) return false;
    const q = state.q.trim().toLowerCase();
    if (!q) return true;
    const hay = [i.title, i.hook, i.angle, i.why, i.pillar, i.format, i.thumbnail, ...(i.alt_titles || []), ...(i.sources || []).map((s) => s.title + ' ' + s.channel)].join(' ').toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  };

  const drawTabs = () => {
    root.querySelector('[data-tabs]').innerHTML = TABS.map(([k, label, status]) => {
      const n = S.st.ideas.filter((i) => i.status === status).length;
      return `<a href="#ideas/${k}" ${state.tab === k ? 'aria-current="page"' : ''}>${esc(label)}${n ? ` <small>${n}</small>` : ''}</a>`;
    }).join('');
  };

  const drawRun = () => {
    if (unRun) { unRun(); unRun = null; }
    const slot = root.querySelector('[data-run]');
    const run = S.ideasRun;
    if (run && !run.done) { slot.style.marginBottom = '16px'; unRun = bindIdeasRun(slot, () => { drawRun(); drawTabs(); drawList(); }); return; }
    slot.style.marginBottom = '';
    slot.innerHTML = run && run.error && run.error.code !== 'stopped' && Date.now() - run.t0 < 30 * 60000
      ? `<div style="margin-bottom:16px">${errHTML(run.error, () => { startIdeas({ count: S.st.settings.ideasPerDay }); drawRun(); })}</div>` : '';
  };

  const emptyHTML = () => {
    const filtered = state.q || state.pillar;
    if (filtered) return `<div class="empty">${icon('search')}<h3>No ideas match</h3><p>Try fewer words or another pillar.</p><button type="button" class="btn" data-clear>Clear the filters</button></div>`;
    const ai = S.st.ai.connected;
    const m = {
      new: [`No new ideas right now`, ai ? 'Get a fresh batch built from outliers that fit your channel, or write one of your own.' : 'Connect an AI to get fresh ideas every day, built from outliers that fit your channel.', ai ? `<button type="button" class="btn primary" data-more>${icon('sparkle')}Get new ideas</button>` : '<a class="btn primary" href="#connections">Connect an AI</a>'],
      saved: ['Nothing saved yet', 'Press Save on an idea to keep it here for later.', ''],
      added: ['No ideas on the board yet', 'Press Add to board on an idea and it becomes a video in the Idea column, with the title, hook and thumbnail idea carried over.', ''],
      passed: ['Nothing passed', 'When you pass on an idea, pick a reason. The next batch reads your reasons and steers away from them.', ''],
    }[state.tab];
    return `<div class="empty">${icon('bulb')}<h3>${esc(m[0])}</h3><p>${esc(m[1])}</p>${m[2]}</div>`;
  };

  const drawList = () => {
    const st = S.st;
    const all = st.ideas.filter((i) => i.status === statusOf());
    const list = all.filter(matches);
    if (state.tab === 'saved' || state.tab === 'added') list.sort((a, b) => String(b.addedAt || b.updatedAt || b.createdAt).localeCompare(String(a.addedAt || a.updatedAt || a.createdAt)));
    root.querySelector('[data-count]').textContent = list.length !== all.length ? `${list.length} of ${plural(all.length, 'idea')}` : all.length ? plural(all.length, 'idea') : '';
    const box = root.querySelector('[data-list]');
    if (!list.length) { box.innerHTML = emptyHTML(); return; }
    const shown = list.slice(0, state.shown);
    let html = '';
    if (state.tab === 'passed') {
      const why = {};
      all.forEach((i) => { const k = i.reason || 'No reason'; why[k] = (why[k] || 0) + 1; });
      const order = [...PASS_REASONS, 'No reason'].filter((k) => why[k]).concat(Object.keys(why).filter((k) => ![...PASS_REASONS, 'No reason'].includes(k)));
      html += `<div class="panel soft tight" style="margin-bottom:20px"><p class="meta" style="margin-bottom:8px">Why you passed. New batches read these and avoid the same misses.</p><div class="row wrap">${order.map((k) => `<span class="pill">${esc(k)} <b>${why[k]}</b></span>`).join('')}</div></div>`;
    }
    if (state.tab === 'new' || state.tab === 'passed') {
      const days = [];
      shown.forEach((i) => { let g = days.find((d) => d.day === i.day); if (!g) days.push(g = { day: i.day, items: [] }); g.items.push(i); });
      html += days.map((g) => {
        const focus = [...new Set(g.items.map((i) => (st.batches.find((b) => b.id === i.batch) || {}).focus).filter(Boolean))];
        const remix = g.items.some((i) => (st.batches.find((b) => b.id === i.batch) || {}).kind === 'remix');
        const note = [focus.length ? 'Focus: ' + focus.join('; ') : '', remix ? 'Includes remixes of outliers' : ''].filter(Boolean).join(' · ');
        return `<section style="margin-bottom:28px"><div class="sechead" style="margin-top:4px"><h2 class="sec">${esc(relDay(g.day, st.today) || 'Earlier')} <small>${plural(g.items.length, 'idea')}</small></h2>${note ? `<p>${esc(note)}</p>` : ''}</div>
          <div class="ideas">${g.items.map((i) => ideaCard(i)).join('')}</div></section>`;
      }).join('');
    } else {
      html += `<div class="ideas">${shown.map((i) => ideaCard(i, { showDay: true })).join('')}</div>`;
    }
    if (list.length > state.shown) html += `<div class="row" style="justify-content:center;margin-top:24px"><button type="button" class="btn" data-showmore>Show more (${list.length - state.shown} left)</button></div>`;
    box.innerHTML = html;
  };

  const redraw = () => { drawTabs(); drawList(); };
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-more]')) moreIdeasDialog();
    else if (e.target.closest('[data-newidea]')) newIdeaDialog();
    else if (e.target.closest('[data-showmore]')) { state.shown += PAGE; drawList(); }
    else if (e.target.closest('[data-clear]')) { state.q = ''; state.pillar = ''; qEl.value = ''; root.querySelector('[data-pillar]').value = ''; drawList(); }
  });
  bindIdeas(root, redraw);
  const search = debounce(() => { state.q = qEl.value; state.shown = PAGE; drawList(); }, 120);
  qEl.addEventListener('input', search);
  root.querySelector('[data-pillar]').addEventListener('change', (e) => { state.pillar = e.target.value; state.shown = PAGE; drawList(); });

  const onRun = () => { if (S.ideasRun && !S.ideasRun.done && !unRun) drawRun(); };
  bus.addEventListener('ideas-run', onRun);
  bus.addEventListener('state', redraw);
  bus.addEventListener('counts', redraw);

  drawTabs(); drawRun(); drawList();
  render.update = (rt) => { fromRoute(rt); qEl.value = state.q; redraw(); window.scrollTo(0, 0); };

  return () => {
    if (unRun) unRun();
    render.update = null;
    bus.removeEventListener('ideas-run', onRun);
    bus.removeEventListener('state', redraw);
    bus.removeEventListener('counts', redraw);
  };
}

// Switching tabs keeps the page and only redraws the list.
export function update(r) { if (!render.update) return false; render.update(r); return true; }

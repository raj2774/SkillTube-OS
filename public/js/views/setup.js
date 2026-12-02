// YouTube setup: the gear on the desk, what it costs, and cheaper picks that keep most of what shows on camera.
import { lib } from '../core.js';
import { esc, debounce, errHTML, modal } from '../ui.js';
import { icon } from '../icons.js';

const TIER_ORDER = ['mine', 'mid', 'budget'];
const SORTS = [['studio', 'Studio order'], ['low', 'Lowest price'], ['high', 'Highest price'], ['save', 'Biggest savings']];
const CAPS = [['', 'Any price'], ['100', 'Under $100'], ['300', 'Under $300'], ['1000', 'Under $1,000']];
const SORTERS = {
  studio: (a, b) => a.order - b.order,
  low: (a, b) => a.price - b.price || a.order - b.order,
  high: (a, b) => b.price - a.price || a.order - b.order,
  save: (a, b) => (b.save == null ? -1e9 : b.save) - (a.save == null ? -1e9 : a.save) || a.order - b.order,
};
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const storeLabel = (x) => (x.cta ? x.cta : /amazon\.com\/s\?/.test(x.url || '') ? 'Find on Amazon' : 'View at ' + x.store);
const li = (arr) => `<ul>${(arr || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;

function prep(S) {
  const slotIdx = {}; S.slots.forEach((s, i) => { slotIdx[s] = i; });
  const MINE = {}; const TOTAL = { mine: 0, mid: 0, budget: 0 };
  S.items.forEach((x) => { if (x.tier === 'mine') MINE[x.slot] = x; TOTAL[x.tier] += x.price; });
  const items = S.items.map((x) => {
    const mine = MINE[x.slot];
    const save = x.tier === 'mine' ? null : mine.price - x.price;
    const pct = save != null && mine.price ? Math.round((save / mine.price) * 100) : null;
    const hay = [x.name, x.brand, x.store, x.cat, S.slotLabel[x.slot], x.tag, S.tiers[x.tier].label, ...(x.a || []), ...(x.b || []), ...(x.stats || []).map((s) => s.join(' '))].join(' ').toLowerCase();
    return { ...x, mine, save, pct, hay, order: slotIdx[x.slot] * 3 + TIER_ORDER.indexOf(x.tier) };
  });
  return { S, items, TOTAL, pctSaved: (t) => Math.round(((TOTAL.mine - TOTAL[t]) / TOTAL.mine) * 100) };
}

function savePill(x) {
  if (x.save == null) return '';
  if (x.save > 0) return `<span class="pill green">Save ${usd(x.save)} (${x.pct}%)</span>`;
  if (x.save === 0) return '<span class="pill">Same price</span>';
  return `<span class="pill amber">${usd(-x.save)} more</span>`;
}

function card(x, D, i) {
  const t = D.S.tiers[x.tier];
  const img = `<img src="media/${esc(x.img)}" alt="${esc(x.alt || x.name)}" width="1200" height="900" loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async">`;
  const media = x.url
    ? `<a class="thumb ${x.fit === 'cover' ? 'cover' : 'contain'}" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-label="${esc(x.name + ', ' + storeLabel(x).toLowerCase())}">${img}<span class="tl">${esc(t.label)}</span></a>`
    : `<div class="thumb ${x.fit === 'cover' ? 'cover' : 'contain'}">${img}<span class="tl">${esc(t.label)}</span></div>`;
  const instead = x.tier === 'mine' ? '' : x.name === x.mine.name ? '<p class="instead">Same as the example setup</p>' : `<p class="instead">Instead of <b>${esc(x.mine.name)}</b></p>`;
  const details = x.tier === 'mine'
    ? `<details><summary>Why this pick</summary>${li(x.a)}<h4>Good to know</h4>${li(x.b)}</details>`
    : `<details><summary>What you keep and give up</summary><h4>What you keep</h4>${li(x.a)}<h4>What you give up</h4>${li(x.b)}</details>`;
  return `<article class="gcard gear">
    ${media}
    <div class="pricep"><span class="big">${x.approx ? '≈' : ''}${usd(x.price)}${x.unit ? `<small>${esc(x.unit)}</small>` : ''}</span>${savePill(x)}</div>
    <div class="rowt"><span>${esc(D.S.slotLabel[x.slot])}</span><span>${esc(x.where || x.store || 'No purchase')}</span></div>
    <h3>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a>` : esc(x.name)}</h3>
    ${instead}
    <p class="tagline">${esc(x.tag)}</p>
    ${details}
    <div class="gstats">${(x.stats || []).map((s) => `<div><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join('')}</div>
    ${x.url ? `<a class="buy" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(storeLabel(x))}${icon('ext')}</a>` : '<span class="buy none">Nothing to buy</span>'}
  </article>`;
}

function buildsHTML(D) {
  const { S, items, TOTAL } = D;
  const n = (t) => items.filter((x) => x.tier === t).length;
  const kpis = `<div class="kpis">${TIER_ORDER.map((t) => `<div class="kpi"><b>${usd(TOTAL[t])}</b><span>${esc(S.tiers[t].label)}</span>${t === 'mine' ? `<em>${n(t)} items</em>` : `<em class="up">Saves ${usd(TOTAL.mine - TOTAL[t])} (${D.pctSaved(t)}%)</em>`}</div>`).join('')}</div>`;
  const secs = TIER_ORDER.map((t) => {
    const rows = items.filter((x) => x.tier === t).sort(SORTERS.studio).map((x) => {
      let nm = x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a>` : esc(x.name);
      if (x.unit && x.unit !== 'body only') nm += ` <span class="slot">(${esc(x.unit)})</span>`;
      return `<li><span class="slot">${esc(S.slotLabel[x.slot])}</span><span class="nm">${nm}</span><span class="amt">${x.approx ? '≈' : ''}${usd(x.price)}</span></li>`;
    }).join('');
    return `<h3>${esc(S.tiers[t].label)} <small>${n(t)} items · ${usd(TOTAL[t])}</small></h3><ul class="build">${rows}<li class="total"><span class="slot">Total</span><span class="nm"></span><span class="amt">${usd(TOTAL[t])}</span></li></ul>`;
  }).join('');
  const spend = `<h3>Where to spend first</h3><p>Starting from zero, buy in this order.</p><ol>${S.spendFirst.map((s) => `<li><b>${esc(s[0])}</b> ${esc(s[1])}</li>`).join('')}</ol>`;
  const flow = `<h3>How it connects</h3><ul class="flow">${S.connects.map((c) => `<li><b>${esc(c[0])}</b><span>${esc(c[1])}</span></li>`).join('')}</ul>`;
  return `<div class="playbook">${kpis}${secs}${spend}${flow}</div>`;
}

export const title = () => 'YouTube setup';

export function render(el) {
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  const ui = { tier: 'all', cat: 'All', sort: 'studio', cap: '', skips: false, q: '' };
  let D = null;

  root.innerHTML = `<div class="pagehead"><div><h1>Studio setup</h1><p>An example gear list with sample prices and links. Replace public/data/studio.json with your own kit.</p></div>
    <div class="acts"><button type="button" class="btn" data-builds disabled>${icon('list')}Studio builds</button></div></div>
    <figure class="hero"><img src="media/hero-1600.webp" srcset="media/hero-1600.webp 1600w, media/hero.webp 3200w" sizes="(max-width: 760px) 160vw, (max-width: 1440px) 100vw, 1400px" width="3200" height="1000" alt="Example illustration of a simple video desk" fetchpriority="high" decoding="async"></figure>
    <div data-body style="margin-top:20px"></div>`;
  const body = root.querySelector('[data-body]');

  const baseList = () => D.items.filter((x) => (!ui.cap || x.price < Number(ui.cap)) && (!ui.skips || !x.skip));
  const tierList = (b) => b.filter((x) => ui.tier === 'all' || x.tier === ui.tier);
  const current = () => {
    const words = ui.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return tierList(baseList()).filter((x) => (ui.cat === 'All' || x.cat === ui.cat) && words.every((w) => x.hay.includes(w))).sort(SORTERS[ui.sort]);
  };

  const drawShell = () => {
    body.innerHTML = `<div class="kpis" data-tiers role="group" aria-label="Builds"></div>
      <div class="chips" data-cats style="margin-top:16px"></div>
      <div class="gtools">
        <div class="seg" role="group" aria-label="Sort">${SORTS.map(([k, l]) => `<button type="button" data-sort="${k}" aria-pressed="${ui.sort === k}">${esc(l)}</button>`).join('')}</div>
        <select class="sel" data-cap aria-label="Price cap">${CAPS.map(([v, l]) => `<option value="${v}" ${ui.cap === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" data-skips ${ui.skips ? 'checked' : ''}> Hide $0 skips</label>
        <span class="grow"></span>
        <label class="qsearch">${icon('search')}<input type="search" data-q placeholder="Search gear, brands or stores" aria-label="Search gear" value="${esc(ui.q)}"></label>
      </div>
      <p class="count" data-count aria-live="polite"></p>
      <div data-grid></div>
      <section class="notes"><h2>Notes</h2><ul>${D.S.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul><p style="margin-top:8px">Updated ${esc(D.S.updated)}.</p></section>`;
  };

  const draw = () => {
    const { S, items, TOTAL } = D;
    const tiers = [
      { key: 'all', big: String(items.length), label: 'All gear', em: 'Example builds side by side' },
      { key: 'mine', big: usd(TOTAL.mine), label: S.tiers.mine.label, em: `${items.filter((x) => x.tier === 'mine').length} example items` },
      { key: 'mid', big: usd(TOTAL.mid), label: S.tiers.mid.label, em: `Saves ${usd(TOTAL.mine - TOTAL.mid)} (${D.pctSaved('mid')}%)`, up: true },
      { key: 'budget', big: usd(TOTAL.budget), label: S.tiers.budget.label, em: `Saves ${usd(TOTAL.mine - TOTAL.budget)} (${D.pctSaved('budget')}%)`, up: true },
    ];
    body.querySelector('[data-tiers]').innerHTML = tiers.map((t) => `<button type="button" class="kpi" data-tier="${t.key}" aria-pressed="${ui.tier === t.key}"><b>${t.big}</b><span>${esc(t.label)}</span><em${t.up ? ' class="up"' : ''}>${esc(t.em)}</em></button>`).join('');
    const inTier = tierList(baseList());
    body.querySelector('[data-cats]').innerHTML = ['All', ...S.cats].map((c) => {
      const k = c === 'All' ? inTier.length : inTier.filter((x) => x.cat === c).length;
      if (!k && c !== 'All' && ui.cat !== c) return '';
      return `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${ui.cat === c}">${esc(c)} <small>${k}</small></button>`;
    }).join('');
    const list = current();
    const bits = [`${list.length} of ${items.length} items`];
    if (ui.tier !== 'all') bits.push(S.tiers[ui.tier].label);
    if (ui.cat !== 'All') bits.push(ui.cat);
    if (ui.cap) bits.push('under ' + usd(Number(ui.cap)));
    if (ui.skips) bits.push('$0 skips hidden');
    if (ui.q.trim()) bits.push(`"${ui.q.trim()}"`);
    body.querySelector('[data-count]').textContent = bits.join(' · ');
    const g = body.querySelector('[data-grid]');
    if (!list.length) {
      const tips = [];
      if (ui.q.trim()) tips.push('clear the search');
      if (ui.cap) tips.push('raise the price cap');
      if (ui.cat !== 'All') tips.push('pick another category');
      if (ui.tier !== 'all') tips.push('switch to All gear');
      if (ui.skips) tips.push('show the $0 skips');
      if (!tips.length) tips.push('reset the filters');
      let msg = tips.length > 1 ? tips.slice(0, -1).join(', ') + ' or ' + tips[tips.length - 1] : tips[0];
      msg = msg[0].toUpperCase() + msg.slice(1);
      g.innerHTML = `<div class="empty">${icon('camera')}<h3>No gear matches</h3><p>${esc(msg)}.</p><button type="button" class="btn" data-reset>Reset all filters</button></div>`;
      return;
    }
    g.innerHTML = `<div class="vgrid sm">${list.map((x, i) => card(x, D, i)).join('')}</div>`;
  };

  root.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-builds]') && D) { modal({ title: 'Studio builds', sub: 'The example list three ways, plus what to buy first and how it connects.', size: 'wide', body: buildsHTML(D), actions: [{ label: 'Close', primary: true }] }); return; }
    const tier = t.closest('[data-tier]'); if (tier) { ui.tier = tier.dataset.tier; ui.cat = 'All'; draw(); return; }
    const cat = t.closest('[data-cat]'); if (cat) { ui.cat = cat.dataset.cat; draw(); return; }
    const so = t.closest('[data-sort]'); if (so) { ui.sort = so.dataset.sort; body.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', b === so)); draw(); return; }
    if (t.closest('[data-reset]')) { Object.assign(ui, { tier: 'all', cat: 'All', sort: 'studio', cap: '', skips: false, q: '' }); drawShell(); draw(); }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-cap]')) { ui.cap = e.target.value; draw(); }
    else if (e.target.matches('[data-skips]')) { ui.skips = e.target.checked; draw(); }
  });
  const search = debounce(() => draw(), 100);
  root.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { ui.q = e.target.value; search(); } });

  body.innerHTML = '<div class="kpis">' + '<div class="skel" style="height:92px"></div>'.repeat(4) + '</div>';
  lib('studio').then((S) => { D = prep(S); root.querySelector('[data-builds]').disabled = false; drawShell(); draw(); })
    .catch((e) => { body.innerHTML = errHTML(e, () => location.reload()); });
  return () => {};
}

// Offers: what creators and online businesses sell, sorted into low, mid and high ticket.
import { lib, askAI } from '../core.js';
import { esc, comma, debounce, errHTML, modal, copy } from '../ui.js';
import { icon } from '../icons.js';

const PAGE = 60;
const TIERS = [['All', 'All offers', 'Every price point'], ['Low', 'Low ticket', 'Under $100 or $50/mo'], ['Mid', 'Mid ticket', '$100 to $999 or $50 to $299/mo'], ['High', 'High ticket', '$1,000+, $300+/mo or application']];
const SORTS = [['low', 'Lowest price'], ['high', 'Highest price'], ['off', 'Biggest discount'], ['bon', 'Biggest stack'], ['mult', 'Value vs price']];
const SOURCES = [['', 'All sources'], ['yt', 'Sold by YouTube creators'], ['doc', 'Low-ticket swipe file'], ['web', 'Health, fitness and dating']];
const usd = (v) => '$' + (v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : v % 1 ? v.toFixed(2) : String(v));
const suffix = (b) => ({ Monthly: '/mo', Yearly: '/yr' }[b] || '');
const gShort = (g) => { if (!g) return 'None listed'; const m = g.match(/(\d+)[- ]?day/i); if (/trial/i.test(g) && !/money|refund|guarantee/i.test(g)) return m ? m[1] + '-day trial' : 'Trial'; return m ? m[1] + '-day' : 'Yes'; };
const SORTER = {
  low: (a, c) => a.sp - c.sp,
  high: (a, c) => (c.sp === Infinity ? 1e9 : c.sp) - (a.sp === Infinity ? 1e9 : a.sp),
  off: (a, c) => c.off - a.off || a.sp - c.sp,
  bon: (a, c) => c.bon - a.bon || a.sp - c.sp,
  mult: (a, c) => c.mult - a.mult || a.sp - c.sp,
};

const priceLine = (x) => (x.p == null ? 'sold through an application or call' : `${usd(x.p)}${suffix(x.bill) || ' one-time'}`);
const offerText = (x) => [
  `${x.n} (${x.tier} ticket, ${x.type.toLowerCase()}, ${priceLine(x)})`,
  x.promise ? `Promise: ${x.promise}` : '',
  x.inc.length ? `What's included:\n${x.inc.map((o) => '- ' + o).join('\n')}` : '',
  x.g ? `Guarantee: ${x.g}` : '',
  x.list && x.list > (x.p || 0) ? `List price shown: ${usd(x.list)}${suffix(x.bill)}` : '',
  x.val ? `Stated value: ${usd(x.val)}` : '',
].filter(Boolean).join('\n');

function card(x) {
  const conv = x.disp && /^[^$\d]|PKR|PHP|€|R\$|₦/.test(x.disp) && x.p != null;
  const big = x.p == null ? 'Apply' : ((conv && x.src === 'yt') || (x.disp && !x.disp.startsWith('$') && x.src === 'doc') ? '≈' : '') + usd(x.p);
  const anchor = [x.list && x.list > (x.p || 0) ? `<s>${usd(x.list)}${suffix(x.bill)}</s>` : '', x.off ? `<span class="pill green">${x.off}% off</span>` : '', x.val ? `<span>Stated value ${usd(x.val)}</span>` : ''].filter(Boolean).join('');
  const fullp = x.src !== 'doc' && x.disp && x.disp !== usd(x.p || 0) + suffix(x.bill) ? x.disp : conv ? x.disp : '';
  return `<article class="gcard offcard">
    <div class="offerp">
      <span class="tierb ${x.tier.toLowerCase()}">${x.tier} ticket</span>
      <div><div class="pricep"><span class="big">${big}${x.p != null ? `<small>${suffix(x.bill) || 'one-time'}</small>` : ''}</span></div>
      ${anchor ? `<div class="anchor">${anchor}</div>` : ''}</div>
    </div>
    <div class="rowt"><span>${esc(x.cat)}</span><span>${esc(x.type)}</span></div>
    <h3>${esc(x.n)}</h3>
    ${fullp ? `<p class="fullp">Pricing: ${esc(fullp)}</p>` : ''}
    ${x.promise ? `<p class="tagline">${esc(x.promise)}</p>` : ''}
    <details open><summary>What's included</summary><ul>${x.inc.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>${x.g ? `<p class="guar"><b>Guarantee:</b> ${esc(x.g)}</p>` : ''}</details>
    <div class="gstats"><div><b>${x.bill === 'Application' ? 'Call or apply' : esc(x.bill)}</b><span>Billing</span></div><div><b>${x.bon}</b><span>Stack items</span></div><div><b>${esc(gShort(x.g))}</b><span>Guarantee</span></div></div>
    <div class="oacts"><button type="button" class="btn sm" data-adapt>${icon('sparkle')}Adapt with AI</button><button type="button" class="btn sm ghost" data-copy>${icon('copy')}Copy</button></div>
  </article>`;
}

const PLAYBOOK = `<div class="playbook">
  <h3>Low ticket <small>101 offers · under $100 or $50/mo</small></h3>
  <div class="kpis"><div class="kpi"><b>$27</b><span>Median one-time price, and the most common price point</span></div><div class="kpi"><b>25x</b><span>Median stated value vs price</span></div><div class="kpi"><b>65%</b><span>Have a money-back guarantee</span></div></div>
  <ul>
    <li><b>Sell a book or a short course</b> with one specific result and a timeframe: "train your dog in under 2 weeks", "launch your store in 7 days". 61 of the 101 are books or courses. Health and dating run the same play, plus cheap apps at $10 to $25 a month.</li>
    <li><b>Stack 4 to 6 bonuses around it.</b> The repeat pattern: a 7-day fast start video series, templates or scripts, a calculator or checklist, then a private community.</li>
    <li><b>Anchor hard.</b> Show a list price, then a total bonus value, then today's price. The median offer is 81% off its list price.</li>
    <li><b>Price for impulse.</b> $27 is the most common price, with a cluster at $3 to $10 that exists to buy customers and pay for ads.</li>
    <li><b>Remove the risk</b> with a 30-day no-questions guarantee. A few go to 60 or 365 days to stand out.</li>
  </ul>
  <h3>Mid ticket <small>43 offers · $100 to $999 or $50 to $299/mo</small></h3>
  <div class="kpis"><div class="kpi"><b>$97/mo</b><span>Median price for subscriptions (29 of 43)</span></div><div class="kpi"><b>51%</b><span>Include live calls or coaching</span></div><div class="kpi"><b>51%</b><span>Offer a guarantee or a trial</span></div></div>
  <ul>
    <li><b>Sell access to people and tools.</b> Most are paid communities or software at $59 to $197 a month. The few one-time offers are deeper courses at $299 to $999.</li>
    <li><b>Make live time the core.</b> Half include weekly calls, Q&amp;As or coaching. That is what justifies the jump from $27.</li>
    <li><b>Use a cheap first step.</b> $1 trials, 14-day trials and founding prices ("$97 now, $197 later") are common ways in.</li>
    <li><b>Keep templates as the bonus layer:</b> snapshots, prompts, scripts and courses bundled with the membership.</li>
  </ul>
  <h3>High ticket <small>37 offers · $1,000+ or $300+/mo or application</small></h3>
  <div class="kpis"><div class="kpi"><b>18 of 37</b><span>Sold through an application or call</span></div><div class="kpi"><b>22</b><span>Are done-for-you services</span></div><div class="kpi"><b>22%</b><span>Have a guarantee, usually tied to a result</span></div></div>
  <ul>
    <li><b>Sell the outcome done for them or done with them:</b> agencies, builds, private consulting and 1:1 coaching.</li>
    <li><b>Hide the price.</b> Most go through an application or a call. The public ones run $1,500 to $6,300 one-time, $319 to $4,000 a month, or up to $23,500 a year for longevity memberships.</li>
    <li><b>Guarantee the result:</b> "$10K in revenue in six months or we keep coaching you until you get there."</li>
    <li><b>In health and relationships, sell access and certainty:</b> full body scans, longevity memberships, coach certifications, 3-day marriage intensives and matchmaking with a guaranteed number of dates.</li>
    <li><b>Feed it from the tiers below.</b> The creators here run a free or low-ticket front door, a mid-ticket community, then a high-ticket call.</li>
  </ul>
  <h3>Build the ladder</h3>
  <p>A $27 book with a fast-start series and a community to buy customers, a $97 a month membership with weekly calls to keep them, and an application-only done-with-you offer for the buyers who want it faster.</p>
  <p class="faint" style="margin-top:16px;font-size:13px">Counts come from the 181 offers on this page. Stated values and list prices are the sellers' own numbers.</p>
</div>`;

export const title = () => 'Offers';

export function render(el, r) {
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  const ui = { tier: 'All', cat: 'All', q: r.q.get('q') || '', sort: 'low', type: '', src: '', guar: false, shown: PAGE };
  let data = null; let cats = []; let types = [];

  root.innerHTML = `<div class="pagehead"><div><h1>Offers that sell at every price point</h1><p>181 live offers sorted into low, mid and high ticket. See the price, the promise, everything in the stack and the guarantee, then borrow the structure for your own.</p></div>
    <div class="acts"><button type="button" class="btn" data-playbook>${icon('list')}Playbook by tier</button></div></div>
    <div data-body></div>`;
  const body = root.querySelector('[data-body]');

  const base = () => data.filter((x) => (!ui.type || x.type === ui.type) && (!ui.guar || x.g) && (!ui.src || x.src === ui.src));

  const drawShell = () => {
    body.innerHTML = `<div class="kpis" data-tiers role="group" aria-label="Price tiers"></div>
      <div class="chips" data-cats style="margin-top:16px"></div>
      <div class="gtools">
        <div class="seg" role="group" aria-label="Sort">${SORTS.map(([k, l]) => `<button type="button" data-sort="${k}" aria-pressed="${ui.sort === k}">${esc(l)}</button>`).join('')}</div>
        <select class="sel" data-type aria-label="Offer type"><option value="">All offer types</option>${types.map((t) => `<option ${ui.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <select class="sel" data-src aria-label="Where it is sold">${SOURCES.map(([k, l]) => `<option value="${k}" ${ui.src === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" data-guar ${ui.guar ? 'checked' : ''}> Has a guarantee</label>
        <span class="grow"></span>
        <label class="qsearch">${icon('search')}<input type="search" data-q placeholder="Search offers, promises or bonuses" aria-label="Search offers" value="${esc(ui.q)}"></label>
      </div>
      <p class="count" data-count aria-live="polite"></p>
      <div data-grid></div>
      <section class="notes"><h2>How the tiers work</h2><ul>
        <li>Low ticket: under $100 one-time, or under $50 a month.</li>
        <li>Mid ticket: $100 to $999 one-time, or $50 to $299 a month.</li>
        <li>High ticket: $1,000 or more one-time, $300 or more a month, or sold on an application or call.</li>
        <li>Tiers use the entry price, the cheapest paid way in. Yearly plans are counted per month. Prices in other currencies are converted to approximate US dollars, with the original shown on the card.</li>
        <li>57 low-ticket offers from a low-ticket swipe file, 82 priced offers sold by business, AI, funnel and HighLevel YouTube creators (collected Nov 15, 2026), and 42 health, fitness, relationship and dating offers from public pricing pages (collected Nov 16, 2026). Offers with no public price or no clear offer were left out.</li>
        <li>Owners are left out on purpose. List prices, stated values and guarantees are as written on each sales page and were not checked.</li>
      </ul><p style="margin-top:8px">Updated Nov 16, 2026.</p></section>`;
  };

  const drawTiers = (b) => {
    body.querySelector('[data-tiers]').innerHTML = TIERS.map(([k, label, rng]) => {
      const n = k === 'All' ? b.length : b.filter((x) => x.tier === k).length;
      return `<button type="button" class="kpi" data-tier="${k}" aria-pressed="${ui.tier === k}"><b>${n}</b><span>${label}</span><em>${rng}</em></button>`;
    }).join('');
  };
  const drawCats = (b) => {
    const bt = b.filter((x) => ui.tier === 'All' || x.tier === ui.tier);
    body.querySelector('[data-cats]').innerHTML = ['All', ...cats].map((c) => {
      const k = c === 'All' ? bt.length : bt.filter((x) => x.cat === c).length;
      if (!k && c !== 'All' && ui.cat !== c) return '';
      return `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${ui.cat === c}">${esc(c)} <small>${k}</small></button>`;
    }).join('');
  };
  const drawGrid = () => {
    const b = base();
    drawTiers(b); drawCats(b);
    const q = ui.q.trim().toLowerCase();
    const list = b.filter((x) => (ui.tier === 'All' || x.tier === ui.tier) && (ui.cat === 'All' || x.cat === ui.cat) && (!q || q.split(/\s+/).every((w) => x.hay.includes(w))));
    list.sort(SORTER[ui.sort]);
    const label = TIERS.find((t) => t[0] === ui.tier)[1].toLowerCase();
    body.querySelector('[data-count]').textContent = `${list.length} of ${comma(data.length)} offers` + (ui.tier !== 'All' ? ` · ${label}` : '') + (ui.cat !== 'All' ? ` · ${ui.cat}` : '');
    const g = body.querySelector('[data-grid]');
    if (!list.length) { g.innerHTML = `<div class="empty">${icon('tag')}<h3>No offers match</h3><p>Try fewer words, another tier or all offer types.</p><button type="button" class="btn" data-clear>Clear the filters</button></div>`; return; }
    g.innerHTML = `<div class="vgrid sm offgrid">${list.slice(0, ui.shown).map(card).join('')}</div>`
      + (list.length > ui.shown ? `<div class="row" style="justify-content:center;margin-top:28px"><button type="button" class="btn" data-more>Show more (${list.length - ui.shown} left)</button></div>` : '');
    g._list = list;
  };
  const reset = () => { ui.shown = PAGE; drawGrid(); };

  root.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-playbook]')) { modal({ title: 'Playbook by tier', sub: 'How the 181 offers are built at each price point: what they sell, how they stack it, how they anchor the price and how they remove risk.', size: 'wide', body: PLAYBOOK, actions: [{ label: 'Close', primary: true }] }); return; }
    const cardEl = t.closest('.offcard');
    if (cardEl && (t.closest('[data-adapt]') || t.closest('[data-copy]'))) {
      const i = [...cardEl.parentElement.children].indexOf(cardEl);
      const x = body.querySelector('[data-grid]')._list[i]; if (!x) return;
      if (t.closest('[data-copy]')) { copy(offerText(x), 'Offer copied'); return; }
      askAI(`Here is an offer that sells. Work out why its structure works, then build a version of it for my audience using what you know about my channel: the core offer, the stack, the price and the guarantee. Then give me three video ideas that would lead viewers to it.\n\n${offerText(x)}`, { outliers: false, board: false });
      return;
    }
    const tier = t.closest('[data-tier]'); if (tier) { ui.tier = tier.dataset.tier; ui.cat = 'All'; reset(); return; }
    const cat = t.closest('[data-cat]'); if (cat) { ui.cat = cat.dataset.cat; reset(); return; }
    const so = t.closest('[data-sort]'); if (so) { ui.sort = so.dataset.sort; body.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', b === so)); reset(); return; }
    if (t.closest('[data-more]')) { ui.shown += PAGE; drawGrid(); return; }
    if (t.closest('[data-clear]')) { Object.assign(ui, { tier: 'All', cat: 'All', q: '', type: '', src: '', guar: false }); drawShell(); reset(); }
  });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-type]')) { ui.type = t.value; reset(); }
    else if (t.matches('[data-src]')) { ui.src = t.value; ui.cat = 'All'; reset(); }
    else if (t.matches('[data-guar]')) { ui.guar = t.checked; reset(); }
  });
  const search = debounce(reset, 120);
  root.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { ui.q = e.target.value; search(); } });

  body.innerHTML = '<div class="kpis">' + '<div class="skel" style="height:92px"></div>'.repeat(4) + '</div><div class="vgrid sm" style="margin-top:24px">' + '<div class="skel" style="height:320px"></div>'.repeat(8) + '</div>';
  lib('offers').then((d) => {
    data = d.map((x) => ({ ...x, inc: x.inc || [], sp: x.p == null ? Infinity : x.mp, hay: (x.n + ' ' + x.promise + ' ' + (x.inc || []).join(' ') + ' ' + x.cat + ' ' + x.type + ' ' + (x.g || '')).toLowerCase() }));
    const c = {}; data.forEach((x) => { c[x.cat] = (c[x.cat] || 0) + 1; });
    cats = Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b));
    const t = {}; data.forEach((x) => { t[x.type] = (t[x.type] || 0) + 1; });
    types = Object.keys(t).sort((a, b) => t[b] - t[a]);
    drawShell(); drawGrid();
  }).catch((e) => { body.innerHTML = errHTML(e, () => location.reload()); });

  render.update = (rt) => { const q = rt.q.get('q'); if (q != null && data) { Object.assign(ui, { q, tier: 'All', cat: 'All' }); drawShell(); reset(); } };
  return () => { render.update = null; };
}

export function update(r) { if (!render.update) return false; render.update(r); return true; }

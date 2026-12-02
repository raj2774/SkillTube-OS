// Educators: the paid Skool communities that lead each category, with their pricing and offer stacks.
import { lib, askAI } from '../core.js';
import { esc, fmtN, comma, debounce, errHTML, modal, copy } from '../ui.js';
import { icon } from '../icons.js';

const PAGE = 60;
const SYM = { USD: '$', GBP: '£' };
const SORTS = [['mrr', 'Top MRR'], ['d30', 'Fastest growing'], ['members', 'Most members'], ['arpm', 'MRR per member'], ['price', 'Highest price']];
const BILLS = ['Monthly', 'Yearly', 'One-time', 'Free tier', 'Not listed'];
const money = (v, c = 'USD') => (v < 0 ? '-' : '') + (SYM[c] || '$') + fmtN(Math.abs(v));
const clean = (s) => String(s || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s{2,}/g, ' ').trim();
const priceLabel = (x) => {
  if (x.price == null) return x.bill === 'Free tier' ? 'Free tier' : 'Price not listed';
  if (x.price === 0) return 'Free';
  return (SYM[x.cur] || '$') + x.price.toLocaleString('en-US') + ({ Monthly: '/mo', Yearly: '/yr', 'One-time': ' one-time' }[x.bill] || '');
};
const monthly = (x) => (x.price == null ? 0 : x.bill === 'Yearly' ? x.price / 12 : x.bill === 'One-time' ? 0 : x.price);

function card(x, i) {
  const d = x.d30;
  return `<article class="gcard edcard">
    <a class="thumb cover" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(x.name)}">
      ${x.cover ? `<img src="media/${esc(x.cover)}" alt="" loading="${i < 8 ? 'eager' : 'lazy'}" width="640" height="360">` : `<span class="ph">${esc(x.name)}</span>`}
      <span class="badge">${money(x.mrr)}/mo</span>
      ${x.plat ? `<span class="tl">Platinum #${x.plat} riser</span>` : ''}
    </a>
    <div class="rowt"><span>#${i + 1} · #${x.crank} in ${esc(x.cat)}</span><span>${esc(priceLabel(x))}</span></div>
    <h3><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a></h3>
    ${x.owner ? `<p class="owner">${esc(x.owner)}</p>` : ''}
    ${x.tag ? `<p class="tagline clamp3" title="${esc(x.tag)}">${esc(x.tag)}</p>` : ''}
    <div class="tags"><span class="pill">${esc(x.cat)}</span>${x.sig.map((s) => `<span class="pill line">${esc(s)}</span>`).join('')}</div>
    ${x.offer.length ? `<details><summary>Offer stack</summary><ul>${x.offer.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></details>` : ''}
    <div class="gstats"><div><b>${money(x.mrr)}</b><span>MRR</span></div><div><b class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${money(d)}</b><span>30-day change</span></div><div><b>${fmtN(x.members)}</b><span>Members</span></div></div>
    <div class="oacts"><button type="button" class="btn sm" data-adapt>${icon('sparkle')}Adapt with AI</button><button type="button" class="btn sm ghost" data-copy>${icon('copy')}Copy</button></div>
  </article>`;
}

const groupText = (x) => [
  `${x.name} (Skool, ${x.cat}, ${priceLabel(x)}, about ${fmtN(x.members)} members, rank #${x.crank} in its category)`,
  x.tag ? `Tagline: ${x.tag}` : '',
  x.offer.length ? `Offer stack:\n${x.offer.map((o) => '- ' + o).join('\n')}` : '',
].filter(Boolean).join('\n');

const item = (t, p, ex) => `<div><b>${t}</b><span>${p}</span><em>${ex}</em></div>`;
const STACK = `<div class="playbook">
  <div class="kpis">
    <div class="kpi"><b>3.1 vs 2.4</b><span>Components per stack, top 10 vs ranks 41 to 50</span></div>
    <div class="kpi"><b>$59 vs $47</b><span>Median monthly price, top 10 vs ranks 41 to 50</span></div>
    <div class="kpi"><b>$60 to $99</b><span>Price band with the best median MRR ($13.0K)</span></div>
  </div>
  <h3>Main offer <small>What they are buying</small></h3>
  <div class="stk">
    ${item('A specific outcome and timeframe', 'Median MRR $11.8K vs $8.1K, and 30-day change +$126 vs $0.', '“Make your first $2,000 in 90 days.”')}
    ${item('A step-by-step roadmap', '44% vs 36%. Framed as a path with a deadline.', '“A day-by-day roadmap from zero to your first client.”')}
    ${item('Live calls with a set rhythm', 'The most common winning item: 48% vs 35%.', '“4 coaching calls a week, including hot seats and Q&amp;A.”')}
    ${item('Direct access to the owner', '16% vs 9%. Median MRR $10.7K vs $8.3K.', '“I personally answer every post within 24 hours.”')}
    ${item('Community framed as identity', '40% vs 33%. It needs status language, the kind that names who members become.', '“The #1 community for [who they want to become].”')}
    ${item('Proof and member wins', '26% vs 17%. Dollar results, rankings and case studies.', '“312 members hit their first $1K. See the wins.”')}
  </div>
  <h3>Bonuses <small>What makes it feel like more than the price</small></h3>
  <div class="stk">
    ${item('Templates, scripts and swipe files', 'Same share top and bottom, but 30-day change +$156 vs +$4.', '“250+ editable templates and scripts.”')}
    ${item('Tools, software or perks with a dollar value', '17% vs 11%. Median MRR $12.0K vs $8.1K.', '“$21K in tool discounts included.”')}
    ${item('Done-for-you or setup help', 'Rare at 4%, but the highest median MRR of any item: $15.2K.', '“An onboarding call where we set it up with you.”')}
    ${item('Daily touchpoints', '13% vs 7%. Daily contact keeps members from cancelling.', '“Daily Q&amp;A thread, answered by me.”')}
    ${item('Expert guests and interviews', '12% vs 7%. Makes the group feel bigger than one person.', '“Two expert guest sessions every month.”')}
    ${item('Challenges, prizes and gamification', '12% vs 8%.', '“Monthly 30-day challenge with prizes for the top 3.”')}
    ${item('Leads, a job board or deal flow', '8% vs 5%. Strongest in income niches.', '“Weekly client leads and brand deals for members.”')}
  </div>
  <h3>Urgency <small>Why join now</small></h3>
  <div class="stk">${item('Price-rise urgency with a founding price lock', 'Strongest growth signal: 30-day change +$269 vs $0.', '“$97/mo now, $147 at 500 members. Lock your rate for life.”')}</div>
  <h3>Risk reversal <small>Why it is safe to say yes</small></h3>
  <div class="stk">
    ${item('A free trial or free tier as the entry', '22% vs 19%. Faster growth (+$37 vs $0), lower median MRR. Use it to bring people in.', '“Try it free for 7 days.”')}
    ${item('A money-back guarantee tied to a result', '25% of top-10 groups vs 12% of ranks 41 to 50. Median MRR $13.6K with one, $7.8K without.', '“First client in 90 days or your money back.”')}
  </div>
  <h3>Start with the core four</h3>
  <p>A roadmap, live calls and direct access in the main offer, closed with a money-back guarantee. Then add templates and price-rise urgency, the two items most linked to growth.</p>
  <h3>What did not move the needle</h3>
  <p>Certificates, in-person events on their own, "limited spots" with no reason, and "fast start" wording without a real onboarding call.</p>
  <p class="faint" style="margin-top:16px;font-size:13px">Based on keyword matches in each group's offer stack and tagline. Offer text in the source is cut at about 300 characters, so shares undercount, but the gaps hold. MRR is a leaderboard estimate. These are patterns and do not prove cause.</p>
</div>`;

export const title = () => 'Educators';

export function render(el, r) {
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  const ui = { cat: 'All', q: r.q.get('q') || '', sort: 'mrr', bill: '', plat: false, shown: PAGE };
  let data = null; let cats = [];

  root.innerHTML = `<div class="pagehead"><div><h1>Example communities</h1><p>A few made-up groups so you can see the page. Names, prices and links are samples. Replace public/data/educators.json with your own list.</p></div>
    <div class="acts"><button type="button" class="btn" data-stack>${icon('list')}Ultimate offer stack</button></div></div>
    <div data-body></div>`;
  const body = root.querySelector('[data-body]');
  const base = () => data.filter((x) => (!ui.plat || x.plat) && (!ui.bill || x.bill === ui.bill));

  const drawShell = () => {
    const prices = data.filter((x) => x.bill === 'Monthly' && x.price > 0).map((x) => x.price).sort((a, b) => a - b);
    body.innerHTML = `<div class="kpis">
        <div class="kpi"><b>${comma(data.length)}</b><span>Example groups</span></div>
        <div class="kpi"><b>${cats.length}</b><span>Categories</span></div>
        <div class="kpi"><b>${money(data.reduce((a, x) => a + x.mrr, 0))}</b><span>Combined MRR</span><em>Leaderboard estimate</em></div>
        <div class="kpi"><b>$${prices[Math.floor(prices.length / 2)] || 0}</b><span>Median monthly price</span></div>
      </div>
      <div class="chips" data-cats style="margin-top:16px"></div>
      <div class="gtools">
        <div class="seg" role="group" aria-label="Sort">${SORTS.map(([k, l]) => `<button type="button" data-sort="${k}" aria-pressed="${ui.sort === k}">${esc(l)}</button>`).join('')}</div>
        <select class="sel" data-bill aria-label="Pricing model"><option value="">All pricing models</option>${BILLS.filter((b) => data.some((x) => x.bill === b)).map((b) => `<option ${ui.bill === b ? 'selected' : ''}>${b}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" data-plat ${ui.plat ? 'checked' : ''}> Platinum top 25 only</label>
        <span class="grow"></span>
        <label class="qsearch">${icon('search')}<input type="search" data-q placeholder="Search groups, owners or taglines" aria-label="Search groups" value="${esc(ui.q)}"></label>
      </div>
      <p class="count" data-count aria-live="polite"></p>
      <div data-grid></div>
      <section class="notes"><h2>About this list</h2><ul>
        <li>These rows are examples. They are not real communities, and the prices are round sample numbers.</li>
        <li>Links go to example.com. Put your own pages in the url field when you replace the file.</li>
        <li>Leave cover empty to show the name as a placeholder, or set it to an image you have the right to use.</li>
      </ul><p style="margin-top:8px">Edit public/data/educators.json to change this page.</p></section>`;
  };
  const drawCats = (b) => {
    body.querySelector('[data-cats]').innerHTML = ['All', ...cats].map((c) => {
      const k = c === 'All' ? b.length : b.filter((x) => x.cat === c).length;
      if (!k && c !== 'All' && ui.cat !== c) return '';
      return `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${ui.cat === c}">${esc(c)} <small>${comma(k)}</small></button>`;
    }).join('');
  };
  const drawGrid = () => {
    const b = base();
    drawCats(b);
    const q = ui.q.trim().toLowerCase();
    const list = b.filter((x) => (ui.cat === 'All' || x.cat === ui.cat) && (!q || q.split(/\s+/).every((w) => x.hay.includes(w))));
    const key = ui.sort === 'price' ? 'mprice' : ui.sort;
    list.sort((a, c) => c[key] - a[key] || c.mrr - a.mrr);
    body.querySelector('[data-count]').textContent = `${comma(list.length)} of ${comma(data.length)} groups` + (ui.cat !== 'All' ? ` in ${ui.cat}` : '');
    const g = body.querySelector('[data-grid]');
    if (!list.length) { g.innerHTML = `<div class="empty">${icon('school')}<h3>No groups match</h3><p>Try fewer words, another category or all pricing models.</p><button type="button" class="btn" data-clear>Clear the filters</button></div>`; return; }
    g.innerHTML = `<div class="vgrid sm">${list.slice(0, ui.shown).map(card).join('')}</div>`
      + (list.length > ui.shown ? `<div class="row" style="justify-content:center;margin-top:28px"><button type="button" class="btn" data-more>Show more (${comma(list.length - ui.shown)} left)</button></div>` : '');
    g._list = list;
  };
  const reset = () => { ui.shown = PAGE; drawGrid(); };

  root.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-stack]')) { modal({ title: 'The ultimate offer stack', sub: '16 components that show up more often in the top 10 of each category than in ranks 41 to 50, across all 1,550 groups. Ordered the way to present them: main offer, bonuses, urgency, then risk reversal.', size: 'wide', body: STACK, actions: [{ label: 'Close', primary: true }] }); return; }
    const cardEl = t.closest('.edcard');
    if (cardEl && (t.closest('[data-adapt]') || t.closest('[data-copy]'))) {
      const x = body.querySelector('[data-grid]')._list[[...cardEl.parentElement.children].indexOf(cardEl)]; if (!x) return;
      if (t.closest('[data-copy]')) { copy(groupText(x), 'Offer stack copied'); return; }
      askAI(`Here is a paid community that leads its category on Skool. Work out what makes the offer work (the promise, the stack, the price and the risk reversal). Then show me how I could build a community offer like it for my audience, and give me three YouTube video ideas that would lead viewers to it.\n\n${groupText(x)}`, { outliers: false, board: false });
      return;
    }
    const cat = t.closest('[data-cat]'); if (cat) { ui.cat = cat.dataset.cat; reset(); return; }
    const so = t.closest('[data-sort]'); if (so) { ui.sort = so.dataset.sort; body.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', b === so)); reset(); return; }
    if (t.closest('[data-more]')) { ui.shown += PAGE; drawGrid(); return; }
    if (t.closest('[data-clear]')) { Object.assign(ui, { cat: 'All', q: '', bill: '', plat: false }); drawShell(); reset(); }
  });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-bill]')) { ui.bill = t.value; reset(); }
    else if (t.matches('[data-plat]')) { ui.plat = t.checked; reset(); }
  });
  const search = debounce(reset, 120);
  root.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { ui.q = e.target.value; search(); } });

  body.innerHTML = '<div class="kpis">' + '<div class="skel" style="height:78px"></div>'.repeat(4) + '</div><div class="vgrid sm" style="margin-top:24px">' + '<div class="skel" style="aspect-ratio:16/9"></div>'.repeat(8) + '</div>';
  lib('educators').then((d) => {
    data = d.map((x) => {
      const offer = (x.offer || []).map(clean).filter(Boolean);
      const y = { ...x, name: clean(x.name), tag: clean(x.tag), owner: clean(x.owner), offer, sig: x.sig || [], arpm: x.members ? x.mrr / x.members : 0, mprice: monthly(x) };
      y.hay = (y.name + ' ' + y.owner + ' ' + y.tag + ' ' + y.cat + ' ' + offer.join(' ')).toLowerCase();
      return y;
    });
    const tot = {}; data.forEach((x) => { tot[x.cat] = (tot[x.cat] || 0) + x.mrr; });
    cats = Object.keys(tot).sort((a, b) => tot[b] - tot[a]);
    drawShell(); drawGrid();
  }).catch((e) => { body.innerHTML = errHTML(e, () => location.reload()); });

  render.update = (rt) => { const q = rt.q.get('q'); if (q != null && data) { Object.assign(ui, { q, cat: 'All' }); drawShell(); reset(); } };
  return () => { render.update = null; };
}

export function update(r) { if (!render.update) return false; render.update(r); return true; }

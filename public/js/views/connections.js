// Connections: your own AI keys and a YouTube Data API key. Keys stay on the server and never come back to the browser.
import { S, bus, refresh } from '../core.js';
import { api, inDemo } from '../api.js';
import { esc, ago, errHTML, toast, toastErr, confirmBox } from '../ui.js';
import { icon } from '../icons.js';
import { brand as product } from '../brand.js';
import { brand } from '../brands.js';
import { starterHTML, bindStarter } from './starter.js';

const AI = [
  { p: 'claude', what: 'The best writer for scripts, hooks and the interview. Recommended.' },
  { p: 'openai', what: 'A strong writer that can also draw thumbnails.' },
  { p: 'openrouter', what: 'One key for Claude, GPT, Gemini and more. Draws thumbnails too.' },
  { p: 'perplexity', what: 'Runs Claude, GPT and other models through your Perplexity API key.' },
];

export const title = () => 'Connections';

export function render(el, r) {
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  const replacing = new Set();
  let busyP = '';
  let focusP = r.parts[0] || '';

  const status = (c) => (c.connected ? `<span class="status on"><i></i>Connected</span>` : `<span class="status"><i></i>Not connected</span>`);
  const keyForm = (p, c, ph) => `<form data-key="${p}" autocomplete="off">
      <input class="in" type="password" spellcheck="false" autocapitalize="off" placeholder="${esc(ph)}" aria-label="${esc(c.name)} API key">
      <button class="btn primary" ${busyP === p ? 'disabled' : ''}>${busyP === p ? '<span class="spin sm"></span>Testing' : c.connected ? 'Save' : 'Connect'}</button>
      ${c.connected ? `<button type="button" class="btn ghost" data-cancel="${p}">Cancel</button>` : ''}</form>`;

  // A connection that runs on the host's shared starter key: nothing about the key is shown, only the way to use your own.
  const lentCard = (p, name, what, extra, label) => `<article class="conn on" id="conn-${p}" data-p="${p}">
      <div class="hd"><span class="lg" aria-hidden="true">${brand(p)}</span><div class="grow"><h3>${esc(name)}</h3><p>${esc(what)}</p></div><span class="status on"><i></i>Starter</span></div>
      <p class="meta">On the free starter allowance from your host. ${extra} Add your own key any time and it takes over.</p>
      <div class="row wrap"><button type="button" class="btn sm" data-replace="${p}">${icon('key')}${label}</button></div>
      <div data-err="${p}"></div></article>`;

  function aiCard(m) {
    const c = S.st.connections[m.p];
    if (!c) return '';
    const showForm = !c.connected || replacing.has(m.p);
    if (c.starter && !replacing.has(m.p)) return lentCard(m.p, c.name, m.what, `It writes with ${esc((c.models.find((x) => x.id === c.model) || {}).name || c.model)}.`, 'Use my own key');
    return `<article class="conn ${c.connected ? 'on' : ''}" id="conn-${m.p}" data-p="${m.p}">
      <div class="hd"><span class="lg" aria-hidden="true">${brand(m.p)}</span><div class="grow"><h3>${esc(c.name)}</h3><p>${esc(m.what)}</p></div>${status(c)}</div>
      ${c.connected ? `<div class="row between wrap"><code class="mask">${esc(c.masked)}</code><span class="meta">${c.checkedAt ? 'Checked ' + esc(ago(c.checkedAt)) : ''}</span></div>
        <label class="field"><span>Model</span><select class="in" data-model="${m.p}">${(c.models || []).map((x) => `<option value="${esc(x.id)}" ${x.id === c.model ? 'selected' : ''}>${esc(x.name || x.id)}</option>`).join('')}${(c.models || []).some((x) => x.id === c.model) ? '' : `<option value="${esc(c.model)}" selected>${esc(c.model)}</option>`}</select></label>` : `<ol>
          <li>Open <a href="${esc(c.keyUrl)}" target="_blank" rel="noopener noreferrer">${esc(c.name)} API keys</a> and sign in. New accounts need a little credit first: <a href="${esc(c.billingUrl)}" target="_blank" rel="noopener noreferrer">billing</a>.</li>
          <li>Create a key. ${esc(c.hint)}.</li>
          <li>Paste it below and press Connect. ${product.name} tests it before saving.</li></ol>`}
      ${showForm ? keyForm(m.p, c, c.hint) : `<div class="row wrap">
        <button type="button" class="btn sm" data-test="${m.p}" ${busyP === m.p ? 'disabled' : ''}>${busyP === m.p ? '<span class="spin sm"></span>Testing' : icon('refresh') + 'Test'}</button>
        <button type="button" class="btn sm ghost" data-replace="${m.p}">${icon('key')}Replace key</button>
        <a class="btn sm ghost" href="${esc(c.billingUrl)}" target="_blank" rel="noopener noreferrer">Billing${icon('ext')}</a>
        <button type="button" class="btn sm ghost danger" data-del="${m.p}">Disconnect</button></div>`}
      <div data-err="${m.p}"></div>
    </article>`;
  }

  function ytCard() {
    const c = S.st.connections.youtube;
    if (!c) return '';
    const showForm = !c.connected || replacing.has('youtube');
    return `<article class="conn ${c.connected ? 'on' : ''}" id="conn-youtube" data-p="youtube">
      <div class="hd"><span class="lg" aria-hidden="true">${brand('youtube')}</span><div class="grow"><h3>YouTube Data API</h3><p>Reads public stats for your channel and the channels you track, so outliers come from real numbers.</p></div>${status(c)}</div>
      ${c.connected ? `<div class="row between wrap"><code class="mask">${esc(c.masked)}</code><span class="meta">${c.checkedAt ? 'Checked ' + esc(ago(c.checkedAt)) : ''}</span></div>` : `<ol>
          <li>Open <a href="${esc(c.enableUrl)}" target="_blank" rel="noopener noreferrer">YouTube Data API v3 in Google Cloud</a>, pick or create a project, and press Enable.</li>
          <li>Go to <a href="${esc(c.keyUrl)}" target="_blank" rel="noopener noreferrer">Credentials</a>, press Create credentials, then API key.</li>
          <li>Optional: restrict the key to YouTube Data API v3.</li>
          <li>Paste it below. It starts with AIza.</li></ol>`}
      ${showForm ? keyForm('youtube', c, 'AIza...') : `<div class="row wrap">
        <a class="btn sm primary" href="#outliers/tracked">${icon('trending')}Track channels</a>
        <button type="button" class="btn sm" data-test="youtube" ${busyP === 'youtube' ? 'disabled' : ''}>${busyP === 'youtube' ? '<span class="spin sm"></span>Testing' : icon('refresh') + 'Test'}</button>
        <button type="button" class="btn sm ghost" data-replace="youtube">${icon('key')}Replace key</button>
        <button type="button" class="btn sm ghost danger" data-del="youtube">Disconnect</button></div>`}
      <p class="meta">Free to use. The daily quota Google includes covers dozens of tracked channels.</p>
      <div data-err="youtube"></div>
    </article>`;
  }

  function apifyCard() {
    const c = S.st.connections.apify;
    if (!c) return '';
    const showForm = !c.connected || replacing.has('apify');
    if (c.starter && !replacing.has('apify')) return lentCard('apify', 'Apify', 'Searches all of YouTube, reads channels and video numbers, and reads subtitles for breakdowns.', 'Each video read counts against it.', 'Use my own token');
    return `<article class="conn ${c.connected ? 'on' : ''}" id="conn-apify" data-p="apify">
      <div class="hd"><span class="lg" aria-hidden="true">${brand('apify')}</span><div class="grow"><h3>Apify</h3><p>Searches all of YouTube for any topic, reads the subtitles of a video so the AI can break down what it says, and reads channels and video numbers when there is no YouTube key. Uses none of your YouTube quota.</p></div>${status(c)}</div>
      ${c.connected ? `<div class="row between wrap"><code class="mask">${esc(c.masked)}</code><span class="meta">${c.username ? 'Account ' + esc(c.username) + ' · ' : ''}${c.checkedAt ? 'Checked ' + esc(ago(c.checkedAt)) : ''}</span></div>` : `<ol>
          <li>Create a free account at <a href="https://console.apify.com/sign-up" target="_blank" rel="noopener noreferrer">Apify</a>.</li>
          <li>Open <a href="${esc(c.keyUrl)}" target="_blank" rel="noopener noreferrer">Settings, then API & Integrations</a>, and copy your personal API token.</li>
          <li>Paste it below. ${product.name} tests it before saving.</li></ol>`}
      ${showForm ? keyForm('apify', c, 'apify_api_...') : `<div class="row wrap">
        <a class="btn sm primary" href="#outliers/search">${icon('search')}Search YouTube</a>
        <button type="button" class="btn sm" data-test="apify" ${busyP === 'apify' ? 'disabled' : ''}>${busyP === 'apify' ? '<span class="spin sm"></span>Testing' : icon('refresh') + 'Test'}</button>
        <button type="button" class="btn sm ghost" data-replace="apify">${icon('key')}Replace token</button>
        <a class="btn sm ghost" href="${esc(c.billingUrl)}" target="_blank" rel="noopener noreferrer">Usage${icon('ext')}</a>
        <button type="button" class="btn sm ghost danger" data-del="apify">Disconnect</button></div>`}
      <p class="meta">You pay Apify directly, per video read: a search reads about 40 to 250, a breakdown reads 1, and a channel read without a YouTube key reads about 40 to 60. The free plan includes about 1,250 a month.</p>
      <div data-err="apify"></div>
    </article>`;
  }

  function draw() {
    // Keep anything typed into a key box across redraws.
    const typed = {};
    root.querySelectorAll('[data-key]').forEach((f) => { const v = f.querySelector('input').value; if (v) typed[f.dataset.key] = v; });
    const errs = {};
    root.querySelectorAll('[data-err]').forEach((d) => { if (d.innerHTML.trim()) errs[d.dataset.err] = d.innerHTML; });
    const conns = S.st.connections || {};
    const have = AI.filter((m) => conns[m.p] && conns[m.p].connected);
    const prov = S.st.settings.provider || 'auto';
    root.innerHTML = `<div class="pagehead"><div><h1>Connections</h1><p>Paste your own API keys. They are kept in this app\'s Cloud storage, never come back to the browser, and only go to the company that issued them.</p></div></div>
      ${starterHTML()}
      <div class="sechead" style="margin-top:12px"><h2 class="sec">AI</h2><p>Ideas, titles, thumbnails, outlines, scripts, AI Chat and the Channel DNA interview all run on the AI you connect. You pay the provider directly.</p></div>
      ${have.length ? `<div class="panel soft writer"><div class="grow"><b>Which AI writes</b><p class="meta">Auto picks the best one you have connected, in this order: Claude, OpenAI, OpenRouter, Perplexity. If one is down, the next takes over.</p></div>
        <select class="sel" data-provider aria-label="Which AI writes"><option value="auto" ${prov === 'auto' ? 'selected' : ''}>Auto</option>${have.map((m) => `<option value="${m.p}" ${prov === m.p ? 'selected' : ''}>${esc(conns[m.p].name)}</option>`).join('')}</select></div>`
        : inDemo() ? `<div class="callout" style="margin-bottom:16px"><span class="ico">${icon('play')}</span><div class="grow"><h3>The demo needs no keys</h3><p>It plays back sample AI work, so nothing here is connected. Sign in with your own account to connect Claude, OpenAI, OpenRouter or Perplexity.</p></div><a class="btn sm" href="#lock">Leave the demo</a></div>`
        : `<div class="callout red" style="margin-bottom:16px"><span class="ico">${icon('plug')}</span><div class="grow"><h3>Connect one AI to turn everything on</h3><p>Claude writes the best scripts. OpenRouter gives you many models with one key and can draw thumbnails.</p></div></div>`}
      ${have.length && !S.st.ai.canDraw ? `<p class="meta" style="margin:-4px 0 14px">${icon('info')} Drawing thumbnails needs an OpenAI or OpenRouter key. Without one you can still upload your own thumbnails.</p>` : ''}
      <div class="conns">${AI.map(aiCard).join('')}</div>
      <div class="sechead"><h2 class="sec">YouTube</h2><p>Optional. The outlier library works without it; this adds live numbers for your own channel and any channel you track.</p></div>
      <div class="conns">${ytCard()}</div>
      ${conns.apify ? `<div class="sechead"><h2 class="sec">Research</h2><p>Optional. Turns on live search across all of YouTube on the Outliers page.</p></div>
      <div class="conns">${apifyCard()}</div>` : ''}`;
    for (const [p, v] of Object.entries(typed)) { const i = root.querySelector(`[data-key="${p}"] input`); if (i) i.value = v; }
    for (const [p, h] of Object.entries(errs)) { const d = root.querySelector(`[data-err="${p}"]`); if (d) d.innerHTML = h; }
    if (focusP) {
      const card = root.querySelector('#conn-' + CSS.escape(focusP));
      focusP = '';
      if (card) {
        requestAnimationFrame(() => card.scrollIntoView({ block: 'center' }));
        card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 2400);
        const inp = card.querySelector('[data-key] input'); if (inp) setTimeout(() => inp.focus({ preventScroll: true }), 50);
      }
    }
  }

  const setErr = (p, e, retry) => { const d = root.querySelector(`[data-err="${p}"]`); if (d) d.innerHTML = e ? errHTML(e, retry) : ''; };
  const done = async (res) => {
    if (res && res.connections) S.st.connections = res.connections;
    try { await refresh(); } catch { /* the page still shows the new connection */ }
    draw();
  };
  const nameOf = (p) => (S.st.connections[p] || {}).name || p;

  async function connect(p, key) {
    key = key.trim();
    if (!key) { setErr(p, { message: 'Paste a key first.', fix: { label: p === 'youtube' ? 'Get a key from Google Cloud' : p === 'apify' ? 'Get a token from Apify' : 'Get a ' + nameOf(p) + ' key', href: S.st.connections[p].keyUrl } }); return; }
    busyP = p; setErr(p, null); draw();
    try {
      const res = await api('PUT', '/api/connections/' + p, { key });
      busyP = ''; replacing.delete(p);
      await done(res);
      const c = S.st.connections[p];
      if (p === 'apify') { toast('Apify connected. Search any topic from Outliers.', { fix: { label: 'Search YouTube', href: '#outliers/search' } }); return; }
      toast(p === 'youtube' ? 'YouTube connected. Track channels from Outliers.' : `${c.name} connected. Writing with ${(c.models || []).find((m) => m.id === c.model)?.name || c.model}.`,
        p === 'youtube' ? { fix: { label: 'Track channels', href: '#outliers/tracked' } } : {});
    } catch (e) {
      busyP = ''; draw();
      const i = root.querySelector(`[data-key="${p}"] input`); if (i) i.value = key;
      setErr(p, e, () => connect(p, key));
    }
  }

  root.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-key]'); if (!f) return;
    e.preventDefault();
    if (busyP) return;
    connect(f.dataset.key, f.querySelector('input').value);
  });
  root.addEventListener('change', async (e) => {
    const m = e.target.closest('[data-model]');
    if (m) {
      const p = m.dataset.model;
      try { const res = await api('PATCH', '/api/connections/' + p, { model: m.value }); S.st.connections = res.connections; toast(`${nameOf(p)} now writes with ${m.selectedOptions[0].textContent}.`); }
      catch (er) { m.value = S.st.connections[p].model; setErr(p, er); }
      return;
    }
    if (e.target.matches('[data-provider]')) {
      const v = e.target.value;
      try { const res = await api('PATCH', '/api/settings', { provider: v }); S.st.settings = res.settings; toast(v === 'auto' ? 'Auto picks the best AI you have connected.' : `${nameOf(v)} writes first now.`); }
      catch (er) { e.target.value = S.st.settings.provider || 'auto'; toastErr(er); }
    }
  });
  root.addEventListener('click', async (e) => {
    const t = e.target;
    const test = t.closest('[data-test]');
    if (test) {
      const p = test.dataset.test;
      busyP = p; setErr(p, null); draw();
      try {
        const res = await api('POST', `/api/connections/${p}/test`);
        busyP = ''; await done(res);
        toast(p === 'youtube' ? 'The YouTube key works.' : p === 'apify' ? 'The Apify token works.' : `The ${nameOf(p)} key works. Model list updated.`);
      } catch (er) { busyP = ''; draw(); setErr(p, er); }
      return;
    }
    const rep = t.closest('[data-replace]');
    if (rep) { replacing.add(rep.dataset.replace); focusP = rep.dataset.replace; draw(); return; }
    const can = t.closest('[data-cancel]');
    if (can) { replacing.delete(can.dataset.cancel); setErr(can.dataset.cancel, null); draw(); return; }
    const del = t.closest('[data-del]');
    if (del) {
      const p = del.dataset.del;
      const msg = p === 'apify' ? 'Your kept searches stay, but new searches stop until you add a token again.' : p === 'youtube' ? 'Tracked channels keep their last numbers but stop refreshing until you add a key again.' : `${product.name} stops using ${nameOf(p)}. ${S.st.ai.providers.length > 1 ? 'Your other connected AI takes over.' : 'AI features stay off until you connect an AI again.'}`;
      if (!(await confirmBox(`Disconnect ${nameOf(p)}?`, msg, { ok: 'Disconnect', danger: true }))) return;
      try { const res = await api('DELETE', '/api/connections/' + p); replacing.delete(p); await done(res); toast(`${nameOf(p)} disconnected.`); }
      catch (er) { setErr(p, er); }
    }
  });

  const onState = () => { if (!busyP) draw(); };
  bus.addEventListener('state', onState);
  bindStarter(root, () => draw());
  draw();

  render.update = (rt) => { focusP = rt.parts[0] || ''; if (focusP) draw(); };
  return () => { render.update = null; bus.removeEventListener('state', onState); };
}

export function update(r) { if (!render.update) return false; render.update(r); return true; }

// Bring your own key: Claude, OpenAI, Perplexity or OpenRouter. Every task runs through run(), which picks the
// connected provider, streams text back as it arrives, and turns provider errors into a next step with a link.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import { bad, clip, now } from './util.js';
import * as allowance from './allowance.js';
import { env } from './env.js';

const PROVIDERS = {
  claude: {
    name: 'Claude', by: 'Anthropic', keyUrl: 'https://platform.claude.com/settings/keys', billingUrl: 'https://platform.claude.com/settings/billing',
    hint: 'Starts with sk-ant-', models: [
      { id: 'claude-opus-5-5', name: 'Claude Opus 5.5' }, { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
      { id: 'claude-fable-5-2', name: 'Claude Fable 5.2' }, { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' }],
    prefer: [/^claude-opus-5-5$/, /^claude-sonnet-5-5$/, /^claude-opus/, /^claude-sonnet/, /^claude/], fast: [/^claude-sonnet-5-5$/, /^claude-sonnet/, /^claude-haiku/],
  },
  openai: {
    name: 'OpenAI', by: 'OpenAI', keyUrl: 'https://platform.openai.com/api-keys', billingUrl: 'https://platform.openai.com/settings/organization/billing/overview',
    hint: 'Starts with sk-', models: [
      { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol' }, { id: 'gpt-6.2-astra', name: 'GPT-6.2 Astra' }, { id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol' },
      { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' }, { id: 'gpt-6-luna', name: 'GPT-6 Luna' }],
    prefer: [/^gpt-6\.2-sol$/, /^gpt-6\.1-sol$/, /^gpt-6.*sol$/, /^gpt-6/, /^gpt-5/], fast: [/^gpt-6.*luna$/, /^gpt-6\.1-terra$/, /^gpt-6/],
  },
  perplexity: {
    name: 'Perplexity', by: 'Perplexity', keyUrl: 'https://console.perplexity.ai/project/keys', billingUrl: 'https://console.perplexity.ai',
    hint: 'Starts with pplx-', models: [
      { id: 'anthropic/claude-opus-5-5', name: 'Claude Opus 5.5' }, { id: 'anthropic/claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
      { id: 'openai/gpt-6.1-sol', name: 'GPT-6.1 Sol' }, { id: 'google/gemini-4-carbon', name: 'Gemini 4 Carbon' }, { id: 'xai/grok-4.7', name: 'Grok 4.7' }],
    prefer: [/claude-opus-5-5$/, /claude-sonnet-5-5$/], fast: [/claude-sonnet-5-5$/],
  },
  openrouter: {
    name: 'OpenRouter', by: 'OpenRouter', keyUrl: 'https://openrouter.ai/settings/keys', billingUrl: 'https://openrouter.ai/settings/credits',
    hint: 'Starts with sk-or-', models: [
      { id: 'anthropic/claude-opus-5.5', name: 'Claude Opus 5.5' }, { id: 'anthropic/claude-sonnet-5.5', name: 'Claude Sonnet 5.5' },
      { id: 'openai/gpt-6.2-sol', name: 'GPT-6.2 Sol' }, { id: 'google/gemini-4-carbon', name: 'Gemini 4 Carbon' }, { id: 'x-ai/grok-4.7', name: 'Grok 4.7' }],
    prefer: [/^anthropic\/claude-opus-5\.5$/, /^anthropic\/claude-sonnet-5\.5$/, /^anthropic\/claude-opus/, /^anthropic\/claude-sonnet/, /^openai\/gpt-6/], fast: [/^anthropic\/claude-sonnet-5\.5$/, /^anthropic\/claude-sonnet/, /^anthropic\/claude-haiku/],
  },
};
const ORDER = ['claude', 'openai', 'openrouter', 'perplexity'];
const orBase = () => (env('OPENROUTER_BASE_URL') || 'https://openrouter.ai/api/v1').replace(/\/$/, '');
const APP_TITLE = APP_NAME;

const modelName = (p, id) => { const m = ((PROVIDERS[p] || {}).models || []).concat(((store.getSecrets()[p] || {}).models) || []).find((x) => x.id === id); return m ? m.name : id; };
function pickModel(p, list, prefer) {
  for (const re of prefer) { const m = list.find((x) => re.test(x.id)); if (m) return m.id; }
  return list[0] && list[0].id;
}
function modelsFor(p) {
  const s = store.getSecrets()[p] || {};
  return (s.models && s.models.length ? s.models : PROVIDERS[p].models);
}
function connected() { const s = store.getSecrets(); return ORDER.filter((p) => s[p] && s[p].key); }

// Which provider and model run a task. tier 'fast' is for quick back and forth like interview questions.
function resolve(opts = {}) {
  const s = store.getSecrets();
  const set = store.get().settings;
  const have = connected();
  if (!have.length) throw bad('Connect an AI first. Paste a Claude, OpenAI, Perplexity or OpenRouter key in Connections and every AI feature turns on.', 409, { label: 'Open Connections', href: '#connections' }, 'no_ai');
  let order = have.slice();
  const want = opts.provider || (set.provider && set.provider !== 'auto' ? set.provider : null);
  if (want && have.includes(want)) order = [want, ...have.filter((p) => p !== want)];
  return order.map((p) => {
    const list = modelsFor(p);
    let model = (s[p] && s[p].model) || pickModel(p, list, PROVIDERS[p].prefer);
    if (opts.model && list.some((m) => m.id === opts.model)) model = opts.model;
    if (opts.tier === 'fast' && !opts.model) model = pickModel(p, list, PROVIDERS[p].fast) || model;
    return { p, model, key: s[p].key, starter: !!s[p].starter };
  });
}

/* ---------- errors with a way out ---------- */
function providerError(p, status, message, model) {
  const P = PROVIDERS[p]; const m = String(message || '');
  const conn = { label: 'Open Connections', href: '#connections/' + p };
  if (status === 401 || status === 403 && /key|auth|permission|forbidden|invalid/i.test(m) || /invalid.*(api|x-api).?key|incorrect api key|authentication/i.test(m))
    return bad(`${P.name} rejected the API key. Create a new key, then paste it in Connections.`, 400, { label: 'Get a new ' + P.name + ' key', href: P.keyUrl, then: conn }, 'auth');
  if (status === 402 || /insufficient.?(credit|quota|balance|funds)|exceeded your (current )?quota|credit balance is too low|billing|payment required|out of credits/i.test(m))
    return bad(`${P.name} says this account has no credit left. Add credit, then press Try again.`, 402, { label: 'Add ' + P.name + ' credit', href: P.billingUrl }, 'billing');
  if (status === 429) return bad(`${P.name} is rate limiting this key right now. Wait a minute and try again, or pick another AI in Connections.`, 429, conn, 'rate');
  if (status === 404 || /model.*(not found|does not exist|not available|unknown|invalid)|no endpoints|not_found/i.test(m))
    return bad(`${P.name} does not offer ${modelName(p, model)} to this key. Pick another model in Connections.`, 400, conn, 'model');
  if (/context|too long|maximum.*tokens|prompt is too long/i.test(m))
    return bad(`That is more than ${modelName(p, model)} can read in one go. Shorten the text, or pick a model with a bigger context in Connections.`, 413, conn, 'context');
  if (status === 529 || status >= 500 || /overloaded|unavailable|timeout/i.test(m))
    return bad(`${P.name} is busy right now. Try again in a minute, or pick another AI in Connections.`, 503, conn, 'busy');
  return bad(`${P.name}: ${clip(m || 'HTTP ' + status, 220)}. Try again, or pick another AI in Connections.`, 400, conn, 'other');
}
const transient = (e) => ['busy', 'rate', 'network', 'timeout'].includes(e && e.code);

async function http(p, url, init, { idleMs = 150000, totalMs = 900000, signal } = {}) {
  const ctl = new AbortController();
  const kill = () => ctl.abort();
  if (signal) { if (signal.aborted) kill(); else signal.addEventListener('abort', kill, { once: true }); }
  const total = setTimeout(kill, totalMs);
  let idle = setTimeout(kill, idleMs);
  const poke = () => { clearTimeout(idle); idle = setTimeout(kill, idleMs); };
  const done = () => { clearTimeout(total); clearTimeout(idle); if (signal) signal.removeEventListener('abort', kill); };
  let r;
  try { r = await fetch(url, { ...init, signal: ctl.signal }); }
  catch (e) {
    done();
    if (signal && signal.aborted) throw bad('Stopped.', 499, null, 'stopped');
    if (ctl.signal.aborted) throw bad(`${PROVIDERS[p].name} took too long to answer. Try again; long scripts can take a few minutes.`, 504, { label: 'Try again', href: null }, 'timeout');
    throw bad(`Could not reach ${PROVIDERS[p].name}. Try again in a minute.`, 502, { label: 'Try again', href: null }, 'network');
  }
  poke();
  return { r, poke, done, aborted: () => ctl.signal.aborted, stopped: () => !!(signal && signal.aborted) };
}
async function errorFrom(p, r, model) {
  const t = await r.text().catch(() => '');
  let m = t; try { const j = JSON.parse(t); m = (j.error && (j.error.message || j.error.type || (typeof j.error === 'string' ? j.error : ''))) || j.message || j.detail || t; } catch { /* plain text */ }
  return providerError(p, r.status, m, model);
}
// Reads a server-sent event stream and hands each JSON payload to onEvent.
async function sse(h, onEvent) {
  const dec = new TextDecoder(); let buf = '';
  try {
    for await (const chunk of h.r.body) {
      h.poke(); buf += dec.decode(chunk, { stream: true });
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, k).trim(); buf = buf.slice(k + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim(); if (!data || data === '[DONE]') continue;
        let ev; try { ev = JSON.parse(data); } catch { continue; }
        onEvent(ev);
      }
    }
  } catch (e) {
    if (e && e.status) throw e;
    if (h.stopped()) throw bad('Stopped.', 499, null, 'stopped');
    if (h.aborted()) throw bad('The AI stopped sending for too long. Try again.', 504, { label: 'Try again', href: null }, 'timeout');
    throw bad('The connection to the AI dropped. Try again.', 502, { label: 'Try again', href: null }, 'network');
  } finally { h.done(); }
}

/* ---------- providers ---------- */
// Claude 5.x thinks on its own when the input is long, and thinking spends the output budget.
// Sonnet 5.5 can skip it; the others get room for it on top of the answer.
const claudeBudget = (model, max) => (/sonnet-5-5/.test(model) ? { max_tokens: max, thinking: { type: 'between_tools' } } : { max_tokens: max + 6000 });

async function claude(c, { system, messages, max, onDelta, signal }) {
  const h = await http('claude', 'https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: c.model, ...claudeBudget(c.model, max), system, messages, stream: true }),
  }, { signal });
  if (!h.r.ok) { h.done(); throw await errorFrom('claude', h.r, c.model); }
  let text = ''; let stop = null; let err = null;
  await sse(h, (ev) => {
    if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta') { text += ev.delta.text; onDelta && onDelta(ev.delta.text); }
    else if (ev.type === 'message_delta' && ev.delta && ev.delta.stop_reason) stop = ev.delta.stop_reason;
    else if (ev.type === 'error') err = providerError('claude', ev.error && ev.error.type === 'overloaded_error' ? 529 : 400, (ev.error || {}).message, c.model);
  });
  if (err) throw err;
  return { text, truncated: stop === 'max_tokens' };
}

async function openai(c, { system, messages, max, onDelta, signal, tier }) {
  const h = await http('openai', 'https://api.openai.com/v1/responses', {
    method: 'POST', headers: { Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: c.model, instructions: system, input: messages.map((m) => ({ role: m.role, content: m.content })), max_output_tokens: max + 8000, reasoning: { effort: tier === 'fast' ? 'low' : 'medium' }, stream: true }),
  }, { signal });
  if (!h.r.ok) { h.done(); throw await errorFrom('openai', h.r, c.model); }
  let text = ''; let truncated = false; let err = null;
  await sse(h, (ev) => {
    if (ev.type === 'response.output_text.delta' && ev.delta) { text += ev.delta; onDelta && onDelta(ev.delta); }
    else if (ev.type === 'response.incomplete') truncated = true;
    else if (ev.type === 'response.failed' || ev.type === 'error') { const e = (ev.response && ev.response.error) || ev.error || ev; err = providerError('openai', 400, e.message || e.code, c.model); }
  });
  if (err) throw err;
  return { text, truncated };
}

// Perplexity Agent API: one key reaches models from every lab. It answers in one piece.
async function perplexity(c, { system, messages, max, onDelta, signal }) {
  const h = await http('perplexity', 'https://api.perplexity.ai/v1/agent', {
    method: 'POST', headers: { Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: c.model, instructions: system, input: messages.map((m) => ({ role: m.role, content: m.content })), max_output_tokens: max + 6000 }),
  }, { signal, idleMs: 600000 });
  try {
    if (!h.r.ok) throw await errorFrom('perplexity', h.r, c.model);
    const j = await h.r.json();
    const text = String(j.output_text || (j.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).filter((x) => x.type === 'output_text').map((x) => x.text || '').join('')).trim();
    if (onDelta && text) onDelta(text);
    return { text, truncated: j.status === 'incomplete' };
  } finally { h.done(); }
}

async function openrouter(c, { system, messages, max, onDelta, signal }) {
  const h = await http('openrouter', orBase() + '/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json', 'X-Title': APP_TITLE },
    body: JSON.stringify({ model: c.model, messages: [{ role: 'system', content: system }, ...messages], max_tokens: max + 6000, stream: true }),
  }, { signal });
  if (!h.r.ok) { h.done(); throw await errorFrom('openrouter', h.r, c.model); }
  let text = ''; let truncated = false; let err = null;
  await sse(h, (ev) => {
    if (ev.error) { err = providerError('openrouter', Number(ev.error.code) || 400, ev.error.message, c.model); return; }
    const ch = ev.choices && ev.choices[0]; if (!ch) return;
    const d = ch.delta && ch.delta.content; if (d) { text += d; onDelta && onDelta(d); }
    if (ch.finish_reason === 'length') truncated = true;
  });
  if (err) throw err;
  return { text, truncated };
}
const CALL = { claude, openai, perplexity, openrouter };

function logUse(entry) {
  store.mutate((d) => { d.usage.unshift(entry); d.usage = d.usage.slice(0, 200); });
}

// The one way to run AI. Falls back to the next connected provider when one is busy or unreachable.
// opts: { system, messages | prompt, max, tier, provider, model, onDelta, onStatus, signal, task }
async function run(opts) {
  const messages = opts.messages || [{ role: 'user', content: String(opts.prompt || '') }];
  const plan = resolve(opts);
  let last = null;
  for (let i = 0; i < plan.length; i++) {
    const c = plan[i];
    const t0 = Date.now();
    if (i > 0 && opts.onStatus) opts.onStatus(`${PROVIDERS[plan[i - 1].p].name} was not available, so ${PROVIDERS[c.p].name} is taking over`);
    try {
      // On the owner's shared key, each person has a free allowance, counted here.
      if (c.starter) allowance.checkAI();
      const out = await CALL[c.p](c, { system: opts.system, messages, max: opts.max || 3000, onDelta: opts.onDelta, signal: opts.signal, tier: opts.tier });
      const text = String(out.text || '').trim();
      if (!text) throw bad(`${PROVIDERS[c.p].name} sent back an empty answer. Try again, or pick another model in Connections.`, 502, { label: 'Open Connections', href: '#connections/' + c.p }, 'empty');
      logUse({ at: now(), p: c.p, model: c.model, task: opts.task || 'ai', ms: Date.now() - t0, ok: true });
      if (c.starter) await allowance.addAI(String(opts.system || '').length + messages.reduce((n, m) => n + String(m.content || '').length, 0) + text.length).catch((e) => console.error('[starter] could not save the count:', e.message));
      return { text, truncated: !!out.truncated, provider: c.p, model: c.model, by: modelName(c.p, c.model) };
    } catch (e) {
      logUse({ at: now(), p: c.p, model: c.model, task: opts.task || 'ai', ms: Date.now() - t0, ok: false, error: clip(e.message, 160) });
      // A problem with the shared key is not something the person can fix in the owner's account.
      if (c.starter && ['auth', 'billing'].includes(e.code)) throw allowance.off('the AI');
      last = e;
      if (e.code === 'stopped' || !transient(e) || opts.provider || opts.model) throw e;
    }
  }
  throw last;
}

/* ---------- connect: test a key and read the models it can use ---------- */
async function getJSON(p, url, headers) {
  const h = await http(p, url, { headers }, { idleMs: 20000, totalMs: 25000 });
  try { if (!h.r.ok) throw await errorFrom(p, h.r, ''); return await h.r.json(); } finally { h.done(); }
}
const keep = (id) => !/(audio|realtime|transcribe|tts|image|embedding|search|moderation|dall-e|whisper|davinci|babbage|instruct|codex|computer-use|:batch)/i.test(id);
async function test(p, key) {
  key = String(key || '').trim();
  if (!key) throw bad('Paste a key first.', 400);
  if (p === 'claude') {
    if (!/^sk-ant-/.test(key)) throw bad('That does not look like a Claude key. Claude keys start with sk-ant-.', 400, { label: 'Get a Claude key', href: PROVIDERS.claude.keyUrl });
    const j = await getJSON('claude', 'https://api.anthropic.com/v1/models?limit=100', { 'x-api-key': key, 'anthropic-version': '2023-06-01' });
    const models = (j.data || []).map((m) => ({ id: m.id, name: m.display_name || m.id })).filter((m) => /^claude-/.test(m.id));
    return { models: models.length ? models : PROVIDERS.claude.models };
  }
  if (p === 'openai') {
    if (!/^sk-/.test(key)) throw bad('That does not look like an OpenAI key. OpenAI keys start with sk-.', 400, { label: 'Get an OpenAI key', href: PROVIDERS.openai.keyUrl });
    const j = await getJSON('openai', 'https://api.openai.com/v1/models', { Authorization: 'Bearer ' + key });
    const ids = (j.data || []).map((m) => m.id).filter((id) => /^(gpt-[5-9]|o[3-9])/.test(id) && keep(id));
    const named = (id) => (PROVIDERS.openai.models.find((m) => m.id === id) || {}).name || id.replace(/^gpt-/, 'GPT-').replace(/-(\w)/g, (s, c) => ' ' + c.toUpperCase());
    const models = ids.sort((a, b) => b.localeCompare(a, 'en', { numeric: true })).map((id) => ({ id, name: named(id) }));
    return { models: models.length ? models : PROVIDERS.openai.models };
  }
  if (p === 'perplexity') {
    if (!/^pplx-/.test(key)) throw bad('That does not look like a Perplexity key. Perplexity API keys start with pplx-.', 400, { label: 'Get a Perplexity key', href: PROVIDERS.perplexity.keyUrl });
    const h = await http('perplexity', 'https://api.perplexity.ai/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'sonar', messages: [{ role: 'user', content: 'Reply with OK.' }], max_tokens: 5 }) }, { idleMs: 30000, totalMs: 35000 });
    try { if (!h.r.ok) throw await errorFrom('perplexity', h.r, 'sonar'); } finally { h.done(); }
    return { models: PROVIDERS.perplexity.models };
  }
  if (p === 'openrouter') {
    if (!/^sk-or-/.test(key)) throw bad('That does not look like an OpenRouter key. OpenRouter keys start with sk-or-.', 400, { label: 'Get an OpenRouter key', href: PROVIDERS.openrouter.keyUrl });
    await getJSON('openrouter', orBase() + '/key', { Authorization: 'Bearer ' + key });
    let models = PROVIDERS.openrouter.models;
    try {
      const j = await getJSON('openrouter', orBase() + '/models', {});
      const labs = /^(anthropic|openai|google|x-ai|deepseek|moonshotai|mistralai|meta-llama|qwen)\//;
      const list = (j.data || []).filter((m) => labs.test(m.id) && keep(m.id) && (!m.architecture || !/image|audio/.test(String((m.architecture.output_modalities || []).join(','))))).sort((a, b) => (b.created || 0) - (a.created || 0));
      if (list.length) models = list.slice(0, 80).map((m) => ({ id: m.id, name: String(m.name || m.id).replace(/^[^:]+:\s*/, '') }));
    } catch { /* keep the short list */ }
    return { models };
  }
  throw bad('Unknown AI provider.', 400);
}

/* ---------- thumbnails: OpenRouter or OpenAI image models ---------- */
const imgOR = () => (env('YTOS_OPENROUTER_IMAGE_MODELS') || 'openai/gpt-image-2,google/gemini-3-pro-image,google/gemini-3.1-flash-image').split(',');
const imgOA = () => (env('YTOS_OPENAI_IMAGE_MODELS') || 'gpt-image-2,gpt-image-1.5,gpt-image-1').split(',');
const skippable = (e) => ['model', 'other'].includes(e && e.code);
async function image(prompt, { signal } = {}) {
  const s = store.getSecrets(); let last = null;
  // Drawing images is not part of the starter allowance, so the shared key is never used for it.
  if (s.openrouter && s.openrouter.key && !s.openrouter.starter) {
    for (const model of imgOR()) {
      try {
        const h = await http('openrouter', orBase() + '/images', { method: 'POST', headers: { Authorization: 'Bearer ' + s.openrouter.key, 'Content-Type': 'application/json', 'X-Title': APP_TITLE }, body: JSON.stringify({ model, prompt, aspect_ratio: '16:9', resolution: '1K', n: 1 }) }, { signal, idleMs: 200000 });
        let j; try { if (!h.r.ok) throw await errorFrom('openrouter', h.r, model); j = await h.r.json(); } finally { h.done(); }
        const d = j && j.data && j.data[0];
        let b64 = d && d.b64_json; let mime = (d && d.media_type) || 'image/png';
        if (!b64 && d && d.url && /^data:image\//.test(d.url)) { mime = d.url.slice(5, d.url.indexOf(';')); b64 = d.url.slice(d.url.indexOf(',') + 1); }
        if (b64) return { b64, mime, model, provider: 'openrouter' };
        last = bad(`OpenRouter ${model} sent no image.`, 502, null, 'model');
      } catch (e) { last = e; if (!skippable(e)) break; }
    }
  }
  if (s.openai && s.openai.key) {
    for (const model of imgOA()) {
      try {
        const h = await http('openai', 'https://api.openai.com/v1/images/generations', { method: 'POST', headers: { Authorization: 'Bearer ' + s.openai.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, prompt, size: '1536x1024', n: 1, quality: 'medium', output_format: 'webp', output_compression: 85 }) }, { signal, idleMs: 200000 });
        let j; try { if (!h.r.ok) throw await errorFrom('openai', h.r, model); j = await h.r.json(); } finally { h.done(); }
        const d = j && j.data && j.data[0];
        if (d && d.b64_json) return { b64: d.b64_json, mime: 'image/webp', model, provider: 'openai' };
        last = bad(`OpenAI ${model} sent no image.`, 502, null, 'model');
      } catch (e) { last = e; if (!skippable(e)) break; }
    }
  }
  if (!last) throw bad('Drawing thumbnails needs an OpenAI or OpenRouter key. Add one in Connections.', 409, { label: 'Open Connections', href: '#connections' }, 'no_image');
  throw last;
}
const canDraw = () => { const s = store.getSecrets(); return !!((s.openai && s.openai.key) || (s.openrouter && s.openrouter.key && !s.openrouter.starter)); };

export { PROVIDERS, ORDER, run, test, resolve, connected, modelsFor, modelName, image, canDraw, pickModel };

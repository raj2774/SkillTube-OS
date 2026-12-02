// Starter allowance: the app's owner can lend their own OpenRouter key and Apify token to new accounts,
// with a small free limit per person. The keys come from host secrets, never from Cloud storage, and are
// used on the server only. Nothing here ever reaches the browser.
//   STARTER_OPENROUTER_KEY   the shared OpenRouter key. Unset turns the AI allowance off.
//   STARTER_APIFY_TOKEN      the shared Apify token. Unset turns the YouTube allowance off.
//   STARTER_CODE             a join code. When set, only people who enter it get the allowance.
//   STARTER_AI_TOKENS        AI allowance per person, in tokens (default 200000).
//   STARTER_VIDEOS           YouTube videos read per person (default 200).
//   STARTER_SEATS            how many accounts may join in total (default 60).
//   STARTER_MODEL            the OpenRouter model the allowance runs on (default Claude Sonnet 5.5).
import { env } from './env.js';

const int = (name, d) => { const x = Number(env(name)); return Number.isFinite(x) && x > 0 ? Math.round(x) : d; };
const cfg = () => ({
  ai: env('STARTER_OPENROUTER_KEY').trim(), apify: env('STARTER_APIFY_TOKEN').trim(), code: env('STARTER_CODE').trim(),
  tokens: int('STARTER_AI_TOKENS', 200000), videos: int('STARTER_VIDEOS', 200), seats: int('STARTER_SEATS', 60),
  model: env('STARTER_MODEL').trim() || 'anthropic/claude-sonnet-5.5',
});
const on = () => { const c = cfg(); return !!(c.ai || c.apify); };
const AI = ['claude', 'openai', 'openrouter', 'perplexity'];
const modelName = (id) => String(id).split('/').pop().replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

// The keys a person works with: their own, plus the shared ones where they have none and have joined.
// A person's own key always wins, so adding one takes them off the allowance for that service.
function overlay(own, rec) {
  if (!rec || !rec.joinedAt || !on()) return own;
  const c = cfg(); const out = { ...own };
  if (c.ai && !AI.some((p) => own[p] && own[p].key)) out.openrouter = { key: c.ai, model: c.model, models: [{ id: c.model, name: modelName(c.model) }], starter: true };
  if (c.apify && !(own.apify && own.apify.key)) out.apify = { key: c.apify, starter: true };
  return out;
}

export { cfg, on, overlay, modelName };

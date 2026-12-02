// The starter allowance: the owner's shared OpenRouter key and Apify token, lent to new accounts with a free
// limit per person. Checks that the shared keys never reach the browser or anyone's saved keys, that the
// limits hold, and that a join code and a number of seats keep strangers out. Starts its own server.
//   MOCK_AI_BASE=http://127.0.0.1:<AI mock port> node tests/starter.js http://127.0.0.1:<storage mock port>
import { spawn } from 'node:child_process';
import freePort from './port.js';

const STORAGE = process.argv[2];
const AI = process.env.MOCK_AI_BASE;
const KEY = 'test-service-key';
const SHARED_AI = 'sk-or-owner-shared-key-9999999999';
const SHARED_APIFY = 'apify_api_testtoken1234567890';
const kids = [];
let fails = 0; let passes = 0;
const ok = (cond, msg, extra) => { if (cond) { passes++; console.log('  ok', msg); } else { fails++; console.log('  FAIL', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ''); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function server(extra = {}) {
  const port = await freePort();
  const p = spawn(process.execPath, ['--import', './tests/json-hook.js', 'tests/serve.js', String(port)], { env: { PATH: process.env.PATH, SUPABASE_URL: STORAGE, SUPABASE_SERVICE_ROLE_KEY: KEY, OPENROUTER_BASE_URL: AI + '/api/v1', YTOS_YT_BASE: AI + '/youtube/v3', YTOS_APIFY_BASE: AI + '/apify/v2', ...extra }, stdio: ['ignore', 'ignore', 'inherit'] });
  kids.push(p);
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); return base; } catch { await sleep(150); } }
  throw new Error('test server did not start');
}
function browser() {
  const me = { cookie: '' };
  me.raw = (base, method, path, body) => {
    const m = method === 'GET' ? 'GET' : 'POST';
    const url = base + path + (method !== 'GET' && method !== 'POST' ? (path.includes('?') ? '&' : '?') + '_method=' + method : '');
    return fetch(url, { method: m, headers: { 'Content-Type': 'text/plain;charset=UTF-8', ...(me.cookie ? { Cookie: me.cookie } : {}) }, body: m === 'POST' ? JSON.stringify(body || {}) : undefined });
  };
  me.call = async (base, method, path, body) => {
    const r = await me.raw(base, method, path, body);
    for (const c of r.headers.getSetCookie()) { const v = c.match(/^ytos=([^;]+)/); if (v) me.cookie = 'ytos=' + v[1]; }
    const text = await r.text();
    if ((r.headers.get('content-type') || '').includes('ndjson')) {
      const evs = text.split('\n').filter(Boolean).map((l) => JSON.parse(l));
      return { status: r.status, text, events: evs, done: evs.find((e) => e.type === 'done'), error: evs.find((e) => e.type === 'error') };
    }
    let j = {}; try { j = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, text, ...j };
  };
  me.id = () => me.cookie.replace(/^ytos=/, '').split('.')[0];
  return me;
}
const files = async () => ((await (await fetch(STORAGE + '/_files')).json())['channel-os'] || []);
const cloudFile = async (path) => (await fetch(STORAGE + '/storage/v1/object/channel-os/' + path, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } })).text();
const leaks = (text) => text.includes(SHARED_AI) || text.includes(SHARED_APIFY) || text.includes(SHARED_AI.slice(-6)) || text.includes(SHARED_APIFY.slice(-6));

(async () => {
  try {
    if (!AI) throw new Error('Set MOCK_AI_BASE to the address of tests/mock-ai.js');
    await fetch(STORAGE + '/_reset');
    // Room for one study (about 1,000 tokens against the stand-in AI) and not a second.
    const S = await server({ STARTER_OPENROUTER_KEY: SHARED_AI, STARTER_APIFY_TOKEN: SHARED_APIFY, STARTER_CODE: 'Cohort-7', STARTER_AI_TOKENS: '900', STARTER_VIDEOS: '60', STARTER_SEATS: '2' });
    const ann = browser(); const ben = browser(); const cy = browser();
    let r = await ann.call(S, 'POST', '/api/auth/setup', { email: 'ann@example.com', password: 'ann-password-1' });
    ok(r.ok && ann.cookie, 'Ann signs up');

    console.log('before joining');
    r = await ann.call(S, 'GET', '/api/state');
    ok(r.starter.available && r.starter.needsCode && !r.starter.joined && r.starter.ai.limit === 900 && r.starter.videos.limit === 60, 'a new account is told there is an allowance and that it needs a code', r.starter);
    ok(!r.ai.connected && !r.connections.openrouter.connected && !r.connections.apify.connected && !r.channelSource, 'nothing is connected until they join', r.ai);
    ok(!leaks(r.text), 'the state holds no part of the shared keys');
    r = await ann.call(S, 'POST', '/api/youtube/channel', { input: '@test' }); ok(r.status === 409, 'the shared token is not used before joining', r.status);

    console.log('joining');
    r = await ann.call(S, 'POST', '/api/starter/join', { code: 'wrong' }); ok(r.status === 403 && r.code === 'starter_code', 'a wrong code is refused', r);
    r = await ann.call(S, 'POST', '/api/starter/join', { code: ' cohort-7 ' }); ok(r.starter && r.starter.joined && r.ai.connected && r.channelSource === 'apify', 'the right code joins, whatever its case or spacing', r);
    ok(r.connections.openrouter.starter && r.connections.openrouter.masked === '' && r.connections.apify.starter && r.connections.apify.masked === '' && r.connections.apify.username === '', 'shared keys show as connected, with no part of the key or its account', r.connections && r.connections.apify);
    ok(!leaks(r.text) && r.ai.canDraw === false, 'the reply holds no part of the keys, and drawing images is not part of the allowance');
    r = await ann.call(S, 'POST', '/api/starter/join', { code: 'cohort-7' }); ok(r.starter.joined, 'joining twice is harmless');

    console.log('using it');
    r = await ann.call(S, 'POST', '/api/youtube/channel', { input: 'https://www.youtube.com/@test' });
    ok(r.channel && r.channel.videos.length > 0 && r.channel.via === 'apify', 'a channel is read through the shared Apify token', r.error || r.status);
    r = await ann.call(S, 'GET', '/api/state'); const v1 = r.starter.videos.used;
    ok(v1 > 0 && v1 <= 60 && r.starter.ai.used === 0, 'the videos read are counted against her allowance', r.starter);
    r = await ann.call(S, 'POST', '/api/ai/study'); ok(r.done && r.done.study && r.done.study.topics.length, 'the AI runs on the shared key', r.error);
    r = await ann.call(S, 'GET', '/api/state'); const t1 = r.starter.ai.used;
    ok(t1 > 0, 'the AI use is counted', r.starter);
    ok(!leaks(r.text) && !leaks((await ann.call(S, 'GET', '/api/export')).text), 'neither the state nor an export holds the shared keys');

    console.log('the keys stay out of her own storage');
    r = await ann.call(S, 'POST', '/api/connections/openrouter/test'); ok(r.status === 409, 'testing a shared key does nothing', r.status);
    r = await ann.call(S, 'POST', '/api/connections/apify/test'); ok(r.status === 409, 'the same for the shared token', r.status);
    r = await ann.call(S, 'PATCH', '/api/connections/openrouter', { model: 'anthropic/claude-opus-5.5' }); ok(r.status === 409, 'the model of a shared key cannot be changed', r.status);
    r = await ann.call(S, 'DELETE', '/api/connections/openrouter'); r = await ann.call(S, 'GET', '/api/state'); ok(r.connections.openrouter.starter, 'removing a shared key removes nothing');
    const all = await files(); let found = [];
    for (const f of all) if (leaks(await cloudFile(f))) found.push(f);
    ok(found.length === 0, 'no file in Cloud storage holds the shared keys', found);
    ok(all.some((f) => f === `u/${ann.id()}/starter.json`) && all.includes('starter/seats.json'), 'her count and the seat list are saved', all.filter((f) => /starter/.test(f)));

    console.log('the limit');
    r = await ann.call(S, 'POST', '/api/ai/study');
    ok(r.error && r.error.code === 'starter_done' && r.error.fix.href === '#connections' && /own key/.test(r.error.error), 'past the limit the AI stops, and says to add your own key', r.error || r.done);
    r = await ann.call(S, 'POST', '/api/reset', { confirm: 'RESET', keys: true }); r = await ann.call(S, 'GET', '/api/state');
    ok(r.starter.joined && r.starter.ai.used === r.starter.ai.limit && r.starter.videos.used === v1, 'clearing everything does not bring the allowance back', r.starter);
    r = await ann.call(S, 'POST', '/api/import', { app: 'YouTube OS', settings: {}, videos: [], starter: { tokens: 0 } }); r = await ann.call(S, 'GET', '/api/state');
    ok(r.starter.ai.used === r.starter.ai.limit, 'nor does importing a file', r.starter);

    console.log('her own key takes over');
    r = await ann.call(S, 'PUT', '/api/connections/openrouter', { key: 'sk-or-anns-own-key-1234567890' });
    ok(r.connections && !r.connections.openrouter.starter && /^sk-or-a/.test(r.connections.openrouter.masked) && r.connections.apify.starter, 'her own AI key replaces the shared one; the shared token stays', r.connections && r.connections.openrouter);
    r = await ann.call(S, 'POST', '/api/youtube/channel', { input: 'https://www.youtube.com/@test' }); r = await ann.call(S, 'POST', '/api/ai/study');
    ok(r.done && r.done.study, 'and the AI works again, on her key', r.error);
    r = await ann.call(S, 'GET', '/api/state'); ok(r.starter.ai.used === r.starter.ai.limit, 'her own key is not counted');

    console.log('seats');
    r = await ben.call(S, 'POST', '/api/auth/setup', { email: 'ben@example.com', password: 'ben-password-22' });
    r = await ben.call(S, 'POST', '/api/starter/join', { code: 'cohort-7' }); ok(r.starter && r.starter.joined && r.starter.ai.used === 0, 'Ben takes the second seat with a full allowance', r);
    r = await cy.call(S, 'POST', '/api/auth/setup', { email: 'cy@example.com', password: 'cy-password-333' });
    r = await cy.call(S, 'POST', '/api/starter/join', { code: 'cohort-7' }); ok(r.status === 409 && r.code === 'starter_full', 'the third account is told the seats are taken', r);
    r = await cy.call(S, 'GET', '/api/state'); ok(!r.starter.joined && !r.ai.connected, 'and gets no shared key');

    console.log('no code set, and switched off');
    const S2 = await server({ STARTER_OPENROUTER_KEY: SHARED_AI });
    r = await cy.call(S2, 'GET', '/api/state'); ok(r.starter.available && !r.starter.needsCode && !r.starter.videos.on, 'without a code set, none is asked for', r.starter);
    r = await cy.call(S2, 'POST', '/api/starter/join', {}); ok(r.starter && r.starter.joined && r.ai.connected && !r.channelSource, 'joining needs no code, and only the AI is lent', r);
    const S3 = await server();
    r = await cy.call(S3, 'GET', '/api/state'); ok(r.starter.available === false && !r.ai.connected, 'with the secrets removed, the allowance is off for everyone, joined or not', r.starter);
    r = await cy.call(S3, 'POST', '/api/starter/join', {}); ok(r.status === 409 && r.code === 'starter_off', 'and nobody can join', r);
  } catch (e) {
    fails++; console.log('  FAIL crashed', e);
  } finally {
    for (const k of kids) { try { k.kill(); } catch { /* gone */ } }
  }
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();

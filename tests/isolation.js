// Two accounts on the same app: neither can see, change or use the other's videos, ideas, chats, images,
// API keys or running AI work, on one server or across two. Starts its own servers (tests/serve.js) against
// tests/mock-storage.js and tests/mock-ai.js.
//   MOCK_AI_BASE=http://127.0.0.1:<AI mock port> node tests/isolation.js http://127.0.0.1:<storage mock port>
import { spawn } from 'node:child_process';
import freePort from './port.js';

const STORAGE = process.argv[2];
const AI = process.env.MOCK_AI_BASE;
const KEY = 'test-service-key';
const kids = [];
let fails = 0; let passes = 0;
const ok = (cond, msg, extra) => { if (cond) { passes++; console.log('  ok', msg); } else { fails++; console.log('  FAIL', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function server() {
  const port = await freePort();
  const p = spawn(process.execPath, ['--import', './tests/json-hook.js', 'tests/serve.js', String(port)], { env: { PATH: process.env.PATH, SUPABASE_URL: STORAGE, SUPABASE_SERVICE_ROLE_KEY: KEY, OPENROUTER_BASE_URL: AI + '/api/v1', YTOS_YT_BASE: AI + '/youtube/v3', YTOS_APIFY_BASE: AI + '/apify/v2' }, stdio: ['ignore', 'ignore', 'inherit'] });
  kids.push(p);
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); return base; } catch { await sleep(150); } }
  throw new Error('test server did not start');
}
// One browser: it keeps its own cookie.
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
    if ((r.headers.get('content-type') || '').includes('ndjson')) {
      const evs = (await r.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l));
      return { status: r.status, events: evs, done: evs.find((e) => e.type === 'done'), error: evs.find((e) => e.type === 'error') };
    }
    const j = await r.json().catch(() => ({}));
    return { status: r.status, ...j };
  };
  me.id = () => me.cookie.replace(/^ytos=/, '').split('.')[0];
  return me;
}
const files = async () => ((await (await fetch(STORAGE + '/_files')).json())['channel-os'] || []);
const cloudFile = async (path) => (await fetch(STORAGE + '/storage/v1/object/channel-os/' + path, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } })).text();
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const A_KEY = 'sk-or-alice-key-1111111111';
const B_KEY = 'sk-or-bobby-key-2222222222';

(async () => {
  try {
    if (!AI) throw new Error('Set MOCK_AI_BASE to the address of tests/mock-ai.js');
    await fetch(STORAGE + '/_reset');
    const S1 = await server();
    const S2 = await server();
    const alice = browser(); const bob = browser();
    let r = await alice.call(S1, 'POST', '/api/auth/setup', { email: 'alice@example.com', password: 'alice-password-1' });
    ok(r.ok && alice.cookie, 'Alice signs up');
    r = await bob.call(S1, 'POST', '/api/auth/setup', { email: 'bob@example.com', password: 'bobby-password-2' });
    ok(r.ok && bob.cookie && bob.id() !== alice.id(), 'Bob signs up');

    console.log('Alice fills her account');
    r = await alice.call(S1, 'PATCH', '/api/settings', { name: 'Alice', channel: 'https://www.youtube.com/@alice-private' });
    ok(r.settings && r.settings.name === 'Alice', 'settings');
    r = await alice.call(S1, 'POST', '/api/videos', { title: 'Alice private video', stage: 'script' });
    const vid = r.video && r.video.id; ok(vid, 'a video');
    r = await alice.call(S1, 'POST', '/api/ideas', { title: 'Alice private idea', hook: 'Alice private hook' });
    const idea = r.idea && r.idea.id; ok(idea, 'an idea');
    r = await alice.call(S1, 'POST', '/api/chats', { title: 'Alice private chat' });
    const chat = r.chat && r.chat.id; ok(chat, 'a chat');
    r = await alice.call(S1, 'PUT', '/api/connections/openrouter', { key: A_KEY });
    ok(r.connections && r.connections.openrouter.connected, 'an AI key', r);
    r = await alice.call(S1, 'POST', '/api/videos/' + vid + '/thumbs/upload', { dataUrl: PNG });
    const img = r.video && r.video.thumbs[0] && r.video.thumbs[0].image; ok(img, 'an uploaded image', r);
    r = await alice.call(S1, 'POST', '/api/ai/chat', { chatId: chat, text: 'Alice private question' });
    ok(r.done && r.done.chatId === chat, 'a chat answer', r.error);

    for (const [name, S] of [['the same server', S1], ['a second server', S2]]) {
      console.log('Bob looks from ' + name);
      const st = await bob.call(S, 'GET', '/api/state');
      ok(st.status === 200 && st.account.email === 'bob@example.com', 'Bob opens his own account', st.account);
      ok(st.videos.length === 0 && st.ideas.length === 0 && st.chats.length === 0 && st.settings.name === '' && st.settings.channel === '', 'no videos, ideas, chats or settings of Alice\'s', { v: st.videos.length, i: st.ideas.length, c: st.chats.length, s: st.settings.name });
      ok(st.connections.openrouter.connected === false && st.connections.openrouter.masked === '' && st.ai.connected === false && st.ai.providers.length === 0, 'Alice\'s key is not connected for Bob', st.connections.openrouter);
      ok(!/alice/i.test(JSON.stringify(st)), 'nothing of Alice\'s anywhere in Bob\'s state');
      r = await bob.call(S, 'GET', '/api/videos/' + vid); ok(r.status === 404, 'her video does not open', r.status);
      r = await bob.call(S, 'PATCH', '/api/videos/' + vid, { title: 'Bob was here' }); ok(r.status === 404, 'or change', r.status);
      r = await bob.call(S, 'DELETE', '/api/videos/' + vid); ok(r.status === 404, 'or delete', r.status);
      r = await bob.call(S, 'POST', '/api/videos/' + vid + '/thumbs/upload', { dataUrl: PNG }); ok(r.status === 404, 'or take an upload', r.status);
      r = await bob.call(S, 'PATCH', '/api/ideas/' + idea, { title: 'Bob was here' }); ok(r.status === 404, 'her idea does not change', r.status);
      r = await bob.call(S, 'POST', '/api/ideas/' + idea + '/add'); ok(r.status === 404, 'or move to his board', r.status);
      await bob.call(S, 'DELETE', '/api/ideas/' + idea);
      r = await bob.call(S, 'GET', '/api/chats/' + chat); ok(r.status === 404, 'her chat does not open', r.status);
      r = await bob.call(S, 'PATCH', '/api/chats/' + chat, { title: 'Bob was here' }); ok(r.status === 404, 'or rename', r.status);
      await bob.call(S, 'DELETE', '/api/chats/' + chat);
      r = await bob.raw(S, 'GET', '/api/media/' + img); ok(r.status === 404, 'her image does not load', r.status);
      r = await bob.call(S, 'POST', '/api/ai/ideas', { count: 2 }); ok(r.status === 409 && !r.events, 'AI work does not run on her key', r);
      r = await bob.call(S, 'POST', '/api/ai/chat', { chatId: chat, text: 'Bob asks in her chat' }); ok(r.status === 409 && !r.events, 'not in her chat either', r);
      r = await bob.call(S, 'PATCH', '/api/connections/openrouter', { model: 'anthropic/claude-opus-5.5' }); ok(r.status === 409, 'her key\'s model cannot be changed', r.status);
      r = await bob.call(S, 'POST', '/api/connections/openrouter/test'); ok(r.status === 409, 'or tested', r.status);
      await bob.call(S, 'DELETE', '/api/connections/openrouter');
      r = await bob.call(S, 'GET', '/api/export'); ok(r.status === 200 && r.app === 'YouTube OS' && !/alice/i.test(JSON.stringify(r)), 'his export has none of her work');
      const forged = browser(); forged.cookie = 'ytos=' + [alice.id(), ...bob.cookie.replace(/^ytos=/, '').split('.').slice(1)].join('.');
      r = await forged.call(S, 'GET', '/api/state'); ok(r.status === 401 && r.code === 'locked', 'his cookie rewritten to name her is refused', r.status);
    }

    console.log('Bob uses his own account hard');
    r = await bob.call(S2, 'PUT', '/api/connections/openrouter', { key: B_KEY });
    ok(r.connections && r.connections.openrouter.connected && r.connections.openrouter.masked.endsWith('2222'), 'Bob connects his own key', r.connections && r.connections.openrouter);
    r = await bob.call(S2, 'POST', '/api/ai/chat', { chatId: chat, text: 'Bob asks with her chat id' });
    const bobChat = r.done && r.done.chatId;
    ok(bobChat && bobChat !== chat, 'a chat sent with her chat id becomes a new chat of his', r.error || r.done);
    r = await bob.call(S2, 'POST', '/api/videos', { title: 'Bob video', stage: 'idea' }); const bobVid = r.video && r.video.id;
    r = await bob.call(S2, 'POST', '/api/videos/' + bobVid + '/thumbs/upload', { dataUrl: PNG }); const bobImg = r.video && r.video.thumbs[0].image;
    ok(bobVid && bobImg, 'his own video and image');
    r = await alice.call(S2, 'GET', '/api/videos/' + bobVid); ok(r.status === 404, 'which Alice cannot open', r.status);
    r = await alice.raw(S1, 'GET', '/api/media/' + bobImg); ok(r.status === 404, 'nor his image', r.status);
    const exported = await bob.call(S1, 'GET', '/api/export'); delete exported.status;
    r = await bob.call(S1, 'POST', '/api/import', { data: { ...exported, videos: [{ id: 'v_imported', title: 'Imported by Bob', stage: 'idea' }] } });
    ok(r.ok, 'Bob imports a file');
    r = await bob.call(S1, 'DELETE', '/api/connections/openrouter'); ok(r.connections && !r.connections.openrouter.connected, 'Bob removes his key');
    r = await bob.call(S2, 'POST', '/api/reset', { confirm: 'RESET', keys: true }); ok(r.ok, 'Bob starts fresh and clears his keys');

    console.log('Alice still has everything');
    for (const S of [S1, S2]) {
      const st = await alice.call(S, 'GET', '/api/state');
      const which = S === S1 ? 'first server' : 'second server';
      ok(st.videos.length === 1 && st.videos[0].id === vid && st.videos[0].title === 'Alice private video' && st.videos[0].thumbs.length === 1, which + ': her video, unchanged', st.videos);
      ok(st.ideas.length === 1 && st.ideas[0].id === idea && st.ideas[0].title === 'Alice private idea', which + ': her idea', st.ideas);
      ok(st.chats.length === 1 && st.chats[0].id === chat && st.chats[0].title === 'Alice private question' && st.chats[0].count === 2, which + ': her chat, with only her own messages', st.chats);
      ok(st.settings.name === 'Alice', which + ': her settings', st.settings.name);
      ok(st.connections.openrouter.connected && st.connections.openrouter.masked.endsWith('1111') && st.ai.connected, which + ': her key, still hers', st.connections.openrouter);
      r = await alice.raw(S, 'GET', '/api/media/' + img); ok(r.status === 200 && r.headers.get('content-type') === 'image/png', which + ': her image', r.status);
    }
    r = await alice.call(S2, 'POST', '/api/ai/chat', { chatId: chat, text: 'Alice asks again' });
    ok(r.done && r.done.chatId === chat, 'and her key still answers', r.error);

    console.log('where it is kept');
    const f = await files();
    const a = 'u/' + alice.id() + '/'; const b = 'u/' + bob.id() + '/';
    ok(f.length > 4 && f.every((x) => x === 'auth.json' || /^accounts\/[\w-]+\.json$/.test(x) || x.startsWith(a) || x.startsWith(b)), 'every file is the app record, an account record, or inside one person\'s folder', f.filter((x) => !x.startsWith('u/')));
    ok(f.includes(a + 'secrets.json') && f.includes(a + 'media/' + img) && f.some((x) => x.startsWith(a + 'state/')) && f.some((x) => x.startsWith(b + 'state/')), 'each has their own saves, keys and images', f.slice(0, 8));
    const sa = await cloudFile(a + 'secrets.json'); const sb = await cloudFile(b + 'secrets.json');
    ok(sa.includes(A_KEY) && !sa.includes(B_KEY) && !sb.includes(A_KEY) && !sb.includes(B_KEY), 'Alice\'s key file holds only her key; Bob\'s is empty after his reset', sb);
    const bobFiles = await Promise.all(f.filter((x) => x.startsWith(b) && x.endsWith('.json')).map(cloudFile));
    ok(bobFiles.length > 0 && !bobFiles.some((t) => /Alice private|alice-private|sk-or-alice/.test(t)), 'no copy of Bob\'s work ever held Alice\'s video, idea, chat, settings or key');

    console.log('AI work in progress');
    r = await bob.call(S1, 'PUT', '/api/connections/openrouter', { key: B_KEY });
    const res = await alice.raw(S1, 'POST', '/api/ai/chat', { chatId: chat, text: 'MOCK_SLOWER please write a lot' });
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ''; let job = null;
    while (!job) { const { value, done } = await reader.read(); if (done) break; buf += dec.decode(value); const line = buf.split('\n')[0]; if (line && buf.includes('\n')) job = JSON.parse(line).job; }
    ok(job, 'Alice starts a long answer');
    r = await alice.call(S1, 'GET', '/api/state'); ok(r.jobs.length === 1 && r.jobs[0].id === job, 'she sees it running', r.jobs);
    r = await bob.call(S1, 'GET', '/api/state'); ok(r.jobs.length === 0, 'Bob does not', r.jobs);
    r = await bob.call(S1, 'GET', '/api/jobs/' + job); ok(r.status === 404 && r.code === 'gone' && !r.events, 'he cannot follow it', r.status);
    r = await bob.call(S1, 'POST', '/api/ai/stop', { job }); ok(r.stopped === false, 'or stop it', r);
    const own = await bob.raw(S1, 'POST', '/api/ai/chat', { chatId: chat, text: 'MOCK_SLOW Bob at the same time' });
    const ownText = await own.text(); const ownJob = JSON.parse(ownText.split('\n')[0]).job;
    ok(own.status === 200 && ownJob && ownJob !== job && /"type":"done"/.test(ownText) && !/Alice/.test(ownText), 'asking with her chat id while she waits starts his own work, not hers', ownText.slice(0, 200));
    r = await alice.call(S1, 'GET', '/api/state'); ok(r.jobs.length === 1 && r.jobs[0].id === job, 'hers is still running', r.jobs);
    r = await alice.call(S1, 'POST', '/api/ai/stop', { job }); ok(r.stopped === true, 'and she can stop it', r);
    let rest = ''; for (;;) { const { value, done } = await reader.read(); if (done) break; rest += dec.decode(value); }
    ok(/"type":"done"/.test(buf + rest), 'her answer ends cleanly', (buf + rest).slice(-200));
    r = await alice.call(S1, 'GET', '/api/chats/' + chat);
    ok(r.chat && r.chat.messages.length === 6 && !r.chat.messages.some((m) => /Bob/.test(JSON.stringify(m))), 'her chat holds her three questions and their answers, nothing of Bob\'s', r.chat && r.chat.messages.length);
  } catch (e) {
    fails++; console.log('  FAIL crashed', e && e.stack);
  } finally {
    for (const k of kids) { try { k.kill(); } catch { /* gone */ } }
  }
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();

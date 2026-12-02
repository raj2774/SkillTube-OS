// Two servers on the same Cloud storage at once, the way AI Studio can run two copies of the app.
// Every change from both must land exactly once, and ids handed out must still be right afterwards.
//   node tests/concurrency.js http://127.0.0.1:<storage mock port>
// To test servers you started yourself (for example three `wrangler dev` copies on that storage), add their
// addresses after it: node tests/concurrency.js <storage> <server A> <server B> <server C>
import { spawn } from 'node:child_process';
import freePort from './port.js';

const STORAGE = process.argv[2];
const GIVEN = process.argv.slice(3);
const KEY = 'test-service-key';
const kids = [];
let fails = 0; let passes = 0;
const ok = (cond, msg, extra) => { if (cond) { passes++; console.log('  ok', msg); } else { fails++; console.log('  FAIL', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function server() {
  if (GIVEN.length) return GIVEN.shift();
  const port = await freePort();
  const ai = process.env.MOCK_AI_BASE ? { OPENROUTER_BASE_URL: process.env.MOCK_AI_BASE + '/api/v1', YTOS_YT_BASE: process.env.MOCK_AI_BASE + '/youtube/v3' } : {};
  const p = spawn(process.execPath, ['--import', './tests/json-hook.js', 'tests/serve.js', String(port)], { env: { PATH: process.env.PATH, SUPABASE_URL: STORAGE, SUPABASE_SERVICE_ROLE_KEY: KEY, ...ai }, stdio: ['ignore', 'ignore', 'inherit'] });
  kids.push(p);
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); return base; } catch { await sleep(150); } }
  throw new Error('test server did not start');
}
let cookie = '';
async function call(base, method, path, body) {
  const m = method === 'GET' ? 'GET' : 'POST';
  const url = base + path + (method !== 'GET' && method !== 'POST' ? (path.includes('?') ? '&' : '?') + '_method=' + method : '');
  const r = await fetch(url, { method: m, headers: { 'Content-Type': 'text/plain;charset=UTF-8', ...(cookie ? { Cookie: cookie } : {}) }, body: m === 'POST' ? JSON.stringify(body || {}) : undefined });
  for (const c of r.headers.getSetCookie()) { const v = c.match(/^ytos=([^;]+)/); if (v) cookie = 'ytos=' + v[1]; }
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ...j };
}
// Each person's files sit in their own folder (u/<id>/); the paths below are inside that folder.
const files = async () => ((await (await fetch(STORAGE + '/_files')).json())['channel-os'] || []).filter((x) => /^u\/[\w-]+\//.test(x)).map((x) => x.replace(/^u\/[\w-]+\//, ''));

(async () => {
  try {
    await fetch(STORAGE + '/_reset');
    const A = await server();
    const B = await server();
    let r = await call(A, 'POST', '/api/auth/setup', { email: 'two@example.com', password: 'two-servers-password' });
    ok(r.ok && cookie, 'account created on server A');
    r = await call(B, 'GET', '/api/state');
    ok(r.status === 200 && r.settings, 'server B accepts the same sign-in');

    console.log('40 new ideas at once, half on each server');
    const made = await Promise.all(Array.from({ length: 40 }, (_, i) => call(i % 2 ? B : A, 'POST', '/api/ideas', { title: 'Parallel idea ' + i })));
    ok(made.every((x) => x.status === 200 && x.idea && x.idea.id), 'every request answered', made.filter((x) => x.status !== 200).slice(0, 2));
    for (const base of [A, B]) {
      const st = await call(base, 'GET', '/api/state');
      const titles = st.ideas.map((i) => i.title).filter((t) => t.startsWith('Parallel idea '));
      ok(titles.length === 40 && new Set(titles).size === 40, `${base === A ? 'A' : 'B'} sees all 40 ideas exactly once`, titles.length);
      const ids = new Set(st.ideas.map((i) => i.id));
      ok(made.every((x) => ids.has(x.idea.id)), `${base === A ? 'A' : 'B'} has the ids each request was given`);
    }

    console.log('20 new videos at once: ids made inside a change survive a repeat');
    const vids = await Promise.all(Array.from({ length: 20 }, (_, i) => call(i % 2 ? A : B, 'POST', '/api/videos', { title: 'Parallel video ' + i, stage: 'idea' })));
    ok(vids.every((x) => x.status === 200 && x.video && x.video.id), 'every video request answered', vids.filter((x) => x.status !== 200).slice(0, 2));
    const st = await call(A, 'GET', '/api/state');
    const vIds = st.videos.map((v) => v.id);
    ok(vids.every((x) => vIds.filter((id) => id === x.video.id).length === 1), 'each returned video id is on the board once', { returned: vids.map((x) => x.video && x.video.id).slice(0, 5), board: vIds.slice(0, 5) });
    ok(st.videos.length === 20, 'exactly 20 videos', st.videos.length);
    // Opening a video by the id it was created with works on both servers.
    const probe = vids[7].video.id;
    const g1 = await call(A, 'GET', '/api/videos/' + probe); const g2 = await call(B, 'GET', '/api/videos/' + probe);
    ok(g1.video && g2.video && g1.video.title === g2.video.title, 'a video opens by its id on both servers');

    console.log('different settings at the same moment');
    await Promise.all([call(A, 'PATCH', '/api/settings', { name: 'Alpha' }), call(B, 'PATCH', '/api/settings', { wpm: 180 }), call(A, 'PATCH', '/api/settings', { ideasPerDay: 7 }), call(B, 'PATCH', '/api/settings', { thumbText: 'short' })]);
    const s1 = (await call(B, 'GET', '/api/state')).settings;
    ok(s1.name === 'Alpha' && s1.wpm === 180 && s1.ideasPerDay === 7 && s1.thumbText === 'short', 'all four settings kept', s1);

    console.log('a key saved through one server works on the other at once');
    await call(B, 'GET', '/api/state');
    r = await call(A, 'PUT', '/api/connections/openrouter', { key: 'sk-or-test-1234567890' });
    if (r.connections && r.connections.openrouter.connected) {
      const sb = await call(B, 'GET', '/api/state');
      ok(sb.connections && sb.connections.openrouter.connected && sb.ai.connected, 'server B sees the new key right away', sb.connections && sb.connections.openrouter);
      await call(A, 'DELETE', '/api/connections/openrouter');
      const sb2 = await call(B, 'GET', '/api/state');
      ok(sb2.connections && !sb2.connections.openrouter.connected, 'and sees it removed right away');
    } else console.log('  (skipped: no stand-in AI for these servers)');

    console.log('a password changed through one server works on the other at once');
    await call(B, 'GET', '/api/state');
    r = await call(A, 'POST', '/api/auth/change', { current: 'two-servers-password', next: 'two-servers-password-2' });
    ok(r.ok, 'password changed on A', r);
    r = await call(B, 'GET', '/api/state');
    ok(r.status === 200 && r.settings, 'B accepts the new cookie right away', r.status);
    r = await call(B, 'POST', '/api/auth/change', { current: 'two-servers-password-2', next: 'two-servers-password' });
    ok(r.ok, 'and can change it back', r);

    console.log('storage housekeeping');
    const f = await files();
    const states = f.filter((x) => x.startsWith('state/'));
    ok(states.length > 0 && states.length <= 45, 'old copies get cleaned up', states.length);
    ok(f.some((x) => /^backups\/youtube-os-\d{4}-\d{2}-\d{2}\.json$/.test(x)), 'a daily backup exists', f.filter((x) => x.startsWith('backups/')));
    ok(!f.some((x) => x.includes('..')), 'no odd file names');

    console.log('a server started later sees everything');
    const C = await server();
    const st3 = await call(C, 'GET', '/api/state');
    ok(st3.videos.length === 20 && st3.ideas.filter((i) => i.title.startsWith('Parallel idea ')).length === 40 && st3.settings.name === 'Alpha' && st3.settings.ideasPerDay === 7 && st3.settings.wpm === 180, 'fresh server loads the newest copy', st3.settings);

    console.log('deleting a video removes its uploaded image');
    const vid = vids[0].video.id;
    r = await call(A, 'POST', '/api/videos/' + vid + '/thumbs/upload', { dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' });
    const img = r.video && r.video.thumbs[0].image;
    ok(img && (await files()).includes('media/' + img), 'upload stored in media/');
    r = await call(B, 'DELETE', '/api/videos/' + vid);
    await call(A, 'PATCH', '/api/settings', { name: 'Alpha 2' });
    await sleep(300);
    const after = await files();
    ok(!after.includes('media/' + img), 'image deleted after the video', after.filter((x) => x.startsWith('media/')));
  } catch (e) {
    fails++; console.log('  FAIL crashed', e && e.stack);
  } finally {
    for (const k of kids) { try { k.kill(); } catch { /* gone */ } }
  }
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();

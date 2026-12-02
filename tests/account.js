// Account and Cloud setup tests: signing up, signing in, passwords, email confirmation and the original
// owner. Starts its own servers (tests/serve.js) against tests/mock-storage.js, which
// also stands in for Cloud sign-in (Supabase Auth).
//   node tests/account.js http://127.0.0.1:<storage mock port>
import { spawn } from 'node:child_process';
import { createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';
import freePort from './port.js';

const CLOUD = process.argv[2];
const KEY = 'test-service-key';
const HELP = 'https://help.gohighlevel.com/support/solutions/articles/155000009113-managed-cloud-backend-in-ai-studio';
const ENV = { SUPABASE_URL: CLOUD, SUPABASE_SERVICE_ROLE_KEY: KEY };
const kids = [];
let fails = 0; let passes = 0;
const ok = (cond, msg, extra) => { if (cond) { passes++; console.log('  ok', msg); } else { fails++; console.log('  FAIL', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function server(env) {
  const port = await freePort();
  const p = spawn(process.execPath, ['--import', './tests/json-hook.js', 'tests/serve.js', String(port)], { env: { PATH: process.env.PATH, ...env }, stdio: 'ignore' });
  kids.push(p);
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); return base; } catch { await sleep(150); } }
  throw new Error('test server did not start');
}
async function req(base, method, p, { body, cookie, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h['Content-Type'] = 'text/plain;charset=UTF-8';
  if (cookie) h.Cookie = cookie;
  const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
  const set = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
  return { status: r.status, json, text, set: set.join(' | ') };
}
const cookieFrom = (set, name = 'ytos') => (set.match(new RegExp('(?:^|\\| )' + name.replace('-', '\\-') + '=([^;]+)')) || [])[1];
const cloudGet = async (p) => (await fetch(CLOUD + p)).json();
const storageHeaders = { apikey: KEY, Authorization: 'Bearer ' + KEY };
const authFile = async () => (await fetch(CLOUD + '/storage/v1/object/channel-os/auth.json', { headers: storageHeaders })).text();
const reset = () => fetch(CLOUD + '/_reset');
const cloudFile = async (path) => (await fetch(CLOUD + '/storage/v1/object/channel-os/' + path, { headers: storageHeaders })).text();
const cloudPut = (path, obj) => fetch(CLOUD + '/storage/v1/object/channel-os/' + path, { method: 'POST', headers: { ...storageHeaders, 'Content-Type': 'application/json', 'x-upsert': 'true' }, body: JSON.stringify(obj) });
const cloudFiles = async () => ((await cloudGet('/_files'))['channel-os'] || []);
const idOf = (cookie) => String(cookie || '').split('.')[0];

const EMAIL = 'owner@example.com';
const PASS = 'first-password-123';
const EMAIL2 = 'second@example.com';
const PASS2 = 'second-try-456';

(async () => {
  try {
    await reset();

    console.log('Cloud not turned on');
    let base = await server({});
    let r = await req(base, 'GET', '/api/auth');
    ok(r.status === 409 && r.json && r.json.code === 'no_cloud' && r.json.fix && r.json.fix.href === HELP, 'without Cloud the app says how to turn it on', r.json);
    r = await req(base, 'GET', '/api/state');
    ok(r.status === 409 && r.json && r.json.code === 'no_cloud', 'state gives the same fix', r.json);
    r = await req(base, 'GET', '/');
    ok(r.status === 200 && /<html/i.test(r.text) && !r.text.includes('__PORT_5050__'), 'the page still loads, with the API on the same address');

    console.log('wrong Cloud key');
    base = await server({ SUPABASE_URL: CLOUD, SUPABASE_SERVICE_ROLE_KEY: 'not-the-key' });
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: PASS } });
    ok(r.status === 409 && r.json && r.json.code === 'cloud_auth' && r.json.fix && r.json.fix.href === HELP, 'signing up with a rejected key says where to check Cloud', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: PASS } });
    ok(r.status === 409 && r.json && r.json.code === 'cloud_auth' && r.json.fix && r.json.fix.href === HELP, 'signing in does too', r.json);
    ok((await cloudGet('/_users')).users.length === 0, 'nothing was made in Cloud');

    console.log('sign up');
    base = await server(ENV);
    r = await req(base, 'GET', '/api/auth');
    ok(r.json && r.json.locked === true && r.json.signup === true && r.json.ok === false && r.json.email === null, 'a visitor is signed out and can sign up', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: 'anything-at-all' } });
    ok(r.status === 401 && r.json.code === 'wrong', 'signing in before signing up is refused like any wrong password', r.json);
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: 'not-an-email', password: PASS } });
    ok(r.status === 400 && r.json.code === 'email', 'a broken email is refused', r.json);
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: 'short' } });
    ok(r.status === 400 && r.json.code === 'short', 'passwords need 8 characters', r.json);
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: 'x'.repeat(73) } });
    ok(r.status === 400 && r.json.code === 'long', 'passwords over 72 characters are refused', r.json);
    await fetch(CLOUD + '/_auth_mode?minlen=12');
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: 'ten-chars!' } });
    ok(r.status === 400 && r.json.code === 'weak' && /at least 12/.test(r.json.error), 'Cloud password rules are passed on', r.json);
    await fetch(CLOUD + '/_auth_mode?minlen=6');
    ok((await cloudGet('/_users')).users.length === 0, 'no refused sign-up made a Cloud user');
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: ' Owner@Example.com ', password: PASS } });
    const c1 = cookieFrom(r.set);
    ok(r.status === 200 && r.json.ok === true && !r.json.confirm && c1 && /HttpOnly/.test(r.set) && /SameSite=Lax/.test(r.set), 'account created, cookie set', r.set);
    let users = await cloudGet('/_users');
    ok(users.users.length === 1 && users.users[0].email === EMAIL && users.users[0].email_confirmed_at && users.users[0].id === idOf(c1), 'the account is a Cloud user, email in lower case, and the cookie names it', users);
    ok(users.sessions === 0, 'the Cloud session that came with the sign-up is closed', users.sessions);
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: 'a-different-one-1' } });
    ok(r.status === 409 && r.json.code === 'taken' && !r.set, 'the same email cannot sign up twice', r.json);
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL2, password: PASS2 } });
    const d1 = cookieFrom(r.set);
    ok(r.status === 200 && d1 && idOf(d1) !== idOf(c1), 'a second person signs up and gets their own account', r.json);
    const saved = await authFile();
    ok(saved.includes('"key"') && !saved.includes(EMAIL) && !saved.includes(PASS) && !/hash|salt/.test(saved), 'auth.json holds the signing key and no email or password', saved.slice(0, 60));
    const acct = await cloudFile('accounts/' + idOf(c1) + '.json');
    ok(acct.includes(EMAIL) && /"gen":1/.test(acct) && !acct.includes(PASS) && !/hash|salt/.test(acct), 'each account has a record with no password in it', acct);

    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + c1 });
    ok(r.status === 200 && r.json.account && r.json.account.email === EMAIL && r.json.account.recovery === false && r.json.storage === 'cloud' && !('passcode' in r.json), 'state opens with the cookie and shows the account', r.json && r.json.account);
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + d1 });
    ok(r.status === 200 && r.json.account && r.json.account.email === EMAIL2, 'the second person sees their own account', r.json && r.json.account);
    r = await req(base, 'GET', '/api/auth', { cookie: 'ytos=' + c1 });
    ok(r.json.ok === true && r.json.email === EMAIL, 'a signed-in browser sees its email');
    r = await req(base, 'GET', '/api/auth');
    ok(r.json.ok === false && r.json.email === null, 'a signed-out browser does not', r.json);
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=forged' });
    ok(r.status === 401 && r.json.code === 'locked' && r.json.fix && r.json.fix.href === '#lock', 'a made up cookie is refused and points to sign in', r.json);
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + [idOf(c1), ...d1.split('.').slice(1)].join('.') });
    ok(r.status === 401 && r.json.code === 'locked', 'a cookie rewritten to name someone else is refused', r.json);
    const p1 = c1.split('.');
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + [p1[0], p1[1], String(Number(p1[2]) + 999999), p1[3]].join('.') });
    ok(r.status === 401, 'a cookie with its end date pushed out is refused');
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: 'wrong-password' } });
    ok(r.status === 401 && r.json.code === 'wrong' && !/CHANNEL_OS_PASSWORD/.test(r.json.error), 'wrong password refused, without naming the owner\'s recovery secret', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: 'someone@example.com', password: PASS } });
    ok(r.status === 401 && r.json.code === 'wrong', 'an unknown email is refused the same way', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: PASS2 } });
    ok(r.status === 401 && r.json.code === 'wrong', 'one person\'s password does not open another\'s account', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: 'OWNER@example.com', password: PASS } });
    const c1b = cookieFrom(r.set);
    ok(r.status === 200 && idOf(c1b) === idOf(c1), 'right email and password sign in, in any letter case');
    users = await cloudGet('/_users');
    ok(users.sessions === 0, 'the Cloud session made to check the password is closed again', users.sessions);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: PASS }, headers: { 'X-Forwarded-Proto': 'https' } });
    ok(/__Host-ytos=/.test(r.set) && /Secure/.test(r.set) && /SameSite=None/.test(r.set) && /Partitioned/.test(r.set) && !/Domain=/i.test(r.set), 'over https the cookie also works inside the preview frame', r.set);

    console.log('change the password');
    const NEXT = 'new-password-789';
    r = await req(base, 'POST', '/api/auth/change', { body: { current: PASS, next: NEXT } });
    ok(r.status === 401, 'changing needs a signed in browser', r.json);
    r = await req(base, 'POST', '/api/auth/change', { cookie: 'ytos=' + c1, body: { current: 'nope-nope-nope', next: NEXT } });
    ok(r.status === 400 && r.json.code === 'wrong', 'wrong current password refused', r.json);
    r = await req(base, 'POST', '/api/auth/change', { cookie: 'ytos=' + c1, body: { current: PASS2, next: NEXT } });
    ok(r.status === 400 && r.json.code === 'wrong', 'someone else\'s password does not count as the current one', r.json);
    r = await req(base, 'POST', '/api/auth/change', { cookie: 'ytos=' + c1, body: { current: PASS, next: 'short' } });
    ok(r.status === 400 && r.json.code === 'short', 'the new password needs 8 characters', r.json);
    r = await req(base, 'POST', '/api/auth/change', { cookie: 'ytos=' + c1, body: { current: PASS, next: NEXT } });
    const c2 = cookieFrom(r.set);
    ok(r.status === 200 && c2 && c2 !== c1, 'password changed, this browser gets a new cookie', r.json);
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + c1 });
    ok(r.status === 401, 'that account\'s other devices are signed out');
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + c1b });
    ok(r.status === 401, 'every one of them');
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + c2 });
    ok(r.status === 200, 'this browser stays signed in');
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + d1 });
    ok(r.status === 200 && r.json.account.email === EMAIL2, 'the other person stays signed in');
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: PASS } });
    ok(r.status === 401, 'the old password stops working');
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL2, password: PASS2 } });
    ok(r.status === 200, 'the other person\'s password is untouched');
    const other = await server(ENV);
    r = await req(other, 'POST', '/api/auth', { body: { email: EMAIL, password: NEXT } });
    ok(r.status === 200 && idOf(cookieFrom(r.set)) === idOf(c1), 'a second server accepts the new password');
    r = await req(other, 'GET', '/api/state', { cookie: 'ytos=' + c2 });
    ok(r.status === 200 && r.json.account.email === EMAIL, 'and the cookie from the first server');
    r = await req(other, 'GET', '/api/state', { cookie: 'ytos=' + c1 });
    ok(r.status === 401, 'and refuses the signed-out one');
    r = await req(base, 'POST', '/api/auth/logout', { cookie: 'ytos=' + c2 });
    ok(r.status === 200 && /ytos=;/.test(r.set) && /Max-Age=0/.test(r.set), 'sign out clears the cookie', r.set);

    console.log('too many tries');
    const fresh = await server(ENV);
    for (let i = 0; i < 10; i++) await req(fresh, 'POST', '/api/auth', { body: { email: EMAIL, password: 'nope' + i }, headers: { 'X-Forwarded-For': '203.0.113.' + i } });
    r = await req(fresh, 'POST', '/api/auth', { body: { email: EMAIL, password: NEXT }, headers: { 'X-Forwarded-For': '203.0.113.99' } });
    ok(r.status === 429 && r.json.code === 'slow_down', 'ten wrong tries wait ten minutes, a made up forwarding header does not help', r.json);
    r = await req(fresh, 'POST', '/api/auth/setup', { body: { email: 'late@example.com', password: PASS } });
    ok(r.status === 429 && r.json.code === 'slow_down', 'signing up waits too', r.json);

    console.log('Cloud sign-in problems');
    await fetch(CLOUD + '/_auth_mode?legacy=1');
    r = await req(other, 'POST', '/api/auth', { body: { email: EMAIL, password: 'still-wrong-1' } });
    ok(r.status === 401 && r.json.code === 'wrong', 'the older Cloud error shape is understood', r.json);
    await fetch(CLOUD + '/_auth_mode?legacy=0&email=off');
    r = await req(other, 'POST', '/api/auth', { body: { email: EMAIL, password: NEXT } });
    ok(r.status === 409 && r.json.code === 'auth_off' && /Signing in with email is turned off/.test(r.json.error), 'email sign-in turned off is said as it is', r.json);
    r = await req(other, 'POST', '/api/auth/setup', { body: { email: 'new@example.com', password: PASS } });
    ok(r.status === 409 && r.json.code === 'auth_off' && /sign-ups are turned off/.test(r.json.error), 'and so are sign-ups', r.json);
    await fetch(CLOUD + '/_auth_mode?email=on');

    console.log('Cloud asks for the email to be confirmed');
    await reset();
    await fetch(CLOUD + '/_auth_mode?confirm=on');
    base = await server(ENV);
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: PASS } });
    ok(r.status === 200 && r.json.ok === true && r.json.confirm === true && !r.set, 'sign-up says to confirm the email and sets no cookie', { json: r.json, set: r.set });
    users = await cloudGet('/_users');
    ok(users.users.length === 1 && !users.users[0].email_confirmed_at, 'the Cloud user waits for its confirmation', users);
    ok(!(await cloudFiles()).some((f) => f.startsWith('accounts/') || f.startsWith('u/')), 'nothing is stored for the account yet', await cloudFiles());
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: PASS } });
    ok(r.status === 409 && r.json.code === 'confirm' && !r.set, 'signing in before confirming says to open the email', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: 'not-the-password' } });
    ok(r.status === 401 && r.json.code === 'wrong', 'a wrong password is still just wrong', r.json);
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: PASS } });
    ok(r.status === 200 && r.json.confirm === true && (await cloudGet('/_users')).users.length === 1, 'signing up again before confirming sends the email again, with no second user', r.json);
    await fetch(CLOUD + '/auth/v1/admin/users/' + users.users[0].id, { method: 'PUT', headers: { ...storageHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ email_confirm: true }) });
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: PASS } });
    const k1 = cookieFrom(r.set);
    ok(r.status === 200 && idOf(k1) === users.users[0].id, 'after the link is pressed, email and password sign in', r.json);
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + k1 });
    ok(r.status === 200 && r.json.account.email === EMAIL, 'and the app opens');
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: 'a-different-one-1' } });
    ok(r.status === 409 && r.json.code === 'taken' && !r.set, 'a confirmed email cannot be signed up again', r.json);
    ok((await cloudGet('/_users')).users.length === 1, 'and no second user is made');

    console.log('the person who owned the app when it had one account');
    await reset();
    await fetch(CLOUD + '/storage/v1/bucket', { method: 'POST', headers: { ...storageHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'channel-os', name: 'channel-os', public: false }) });
    const made = await (await fetch(CLOUD + '/auth/v1/admin/users', { method: 'POST', headers: { ...storageHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASS, email_confirm: true }) })).json();
    const key = randomBytes(32).toString('hex');
    await cloudPut('auth.json', { v: 2, owner: { id: made.id, email: EMAIL }, key, at: new Date().toISOString() });
    await cloudPut('state/000000000001.json', { version: 1, settings: { name: 'Owner' }, videos: [{ id: 'v_owner_old', title: 'Made before sign-ups opened', stage: 'script' }] });
    await cloudPut('secrets.json', { youtube: { key: 'AIzaOwnerOwnerOwnerOwnerOwnerOwnerOwn99' } });
    const SECRET = 'recovery-secret-' + Date.now();
    base = await server({ ...ENV, CHANNEL_OS_PASSWORD: SECRET });
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + createHmac('sha256', key).update('channel-os-session-v2').digest('hex') });
    ok(r.status === 401 && r.json.code === 'locked', 'the old single-account cookie ends, so the owner signs in once more', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: PASS } });
    const o1 = cookieFrom(r.set);
    ok(r.status === 200 && idOf(o1) === made.id, 'the owner signs in with the same email and password');
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + o1 });
    ok(r.status === 200 && r.json.settings.name === 'Owner' && r.json.videos.length === 1 && r.json.videos[0].id === 'v_owner_old' && r.json.connections.youtube.connected === true, 'and finds their work and keys where they were', r.json && { v: r.json.videos, y: r.json.connections && r.json.connections.youtube });
    ok((await authFile()).includes(key) && (await authFile()).includes(made.id), 'auth.json keeps its key and still names the owner');
    r = await req(base, 'PATCH', '/api/settings', { cookie: 'ytos=' + o1, body: { name: 'Owner 2' } });
    ok(r.status === 200 && (await cloudFiles()).includes('state/000000000002.json') && !(await cloudFiles()).some((f) => f.startsWith('u/')), 'the owner\'s saves stay at the top of the storage', await cloudFiles());
    r = await req(base, 'POST', '/api/auth', { body: { email: 'someone@example.com', password: SECRET } });
    ok(r.status === 401 && r.json.code === 'wrong', 'the recovery secret only works with the owner\'s email', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: SECRET } });
    const o2 = cookieFrom(r.set);
    ok(r.status === 200 && idOf(o2) === made.id, 'the owner\'s email and the secret sign in');
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + o2 });
    ok(r.status === 200 && r.json.videos.length === 1 && r.json.settings.name === 'Owner 2', 'to the same work');
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: PASS } });
    ok(r.status === 200, 'the password keeps working while the secret is set');

    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL2, password: PASS2 } });
    const n1 = cookieFrom(r.set);
    ok(r.status === 200 && n1, 'a new person signs up beside the owner');
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + n1 });
    ok(r.status === 200 && r.json.videos.length === 0 && r.json.settings.name === '' && r.json.connections.youtube.connected === false && !JSON.stringify(r.json).includes('AIzaOwner'), 'and starts empty: none of the owner\'s work or keys', r.json && r.json.videos);
    r = await req(base, 'GET', '/api/videos/v_owner_old', { cookie: 'ytos=' + n1 });
    ok(r.status === 404, 'the owner\'s video does not open for them', r.status);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL2, password: SECRET } });
    ok(r.status === 401 && r.json.code === 'wrong', 'the secret does not sign them in', r.json);
    r = await req(base, 'POST', '/api/auth/change', { cookie: 'ytos=' + n1, body: { current: SECRET, next: 'sneaky-password-1' } });
    ok(r.status === 400 && r.json.code === 'wrong', 'and does not stand in for their current password', r.json);
    r = await req(base, 'PATCH', '/api/settings', { cookie: 'ytos=' + n1, body: { name: 'Newcomer' } });
    let fl = await cloudFiles();
    ok(r.status === 200 && fl.includes('u/' + idOf(n1) + '/state/000000000001.json') && !fl.includes('state/000000000003.json'), 'their saves go to their own folder', fl);
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + o2 });
    ok(r.json.settings.name === 'Owner 2' && r.json.videos.length === 1, 'the owner\'s work is unchanged');

    const NEWER = 'newer-password-246';
    // A server started now, since the ones from earlier remember the storage as it was before this part.
    const plain = await server(ENV);
    r = await req(base, 'POST', '/api/auth/change', { cookie: 'ytos=' + o2, body: { current: SECRET, next: NEWER } });
    const o3 = cookieFrom(r.set);
    ok(r.status === 200 && o3 && o3 !== o2, 'the secret can stand in for the owner\'s forgotten password', r.json);
    r = await req(plain, 'POST', '/api/auth', { body: { email: EMAIL, password: NEWER } });
    ok(r.status === 200, 'the new password works without the secret');
    r = await req(plain, 'GET', '/api/state', { cookie: 'ytos=' + cookieFrom(r.set) });
    ok(r.status === 200 && r.json.videos.length === 1 && r.json.videos[0].id === 'v_owner_old', 'and still opens the owner\'s work on another server');
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + n1 });
    ok(r.status === 200, 'the newcomer stays signed in through the owner\'s password change');
    for (const name of ['CHANNEL_OS_PASSCODE', 'YTOS_PASSCODE']) {
      const s = await server({ ...ENV, [name]: SECRET });
      r = await req(s, 'POST', '/api/auth', { body: { email: EMAIL, password: SECRET } });
      ok(r.status === 200, `the older ${name} name works as the recovery secret too`);
    }
    r = await req(plain, 'POST', '/api/auth', { body: { email: EMAIL, password: SECRET } });
    ok(r.status === 401 && r.json.code === 'wrong', 'without the secret set on the server, its value is just a wrong password', r.json);

    console.log('an app that only ever had a passcode');
    await reset();
    await fetch(CLOUD + '/storage/v1/bucket', { method: 'POST', headers: { ...storageHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'channel-os', name: 'channel-os', public: false }) });
    const OLD = 'old-passcode-555'; const salt = randomBytes(16); const key1 = randomBytes(32).toString('hex');
    await cloudPut('auth.json', { v: 1, iter: 100000, salt: salt.toString('base64'), hash: pbkdf2Sync(OLD, salt, 100000, 32, 'sha256').toString('base64'), key: key1, at: new Date().toISOString() });
    base = await server(ENV);
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + createHmac('sha256', key1).update('channel-os-session-v1').digest('hex') });
    ok(r.status === 401 && r.json.code === 'locked', 'passcode sessions end', r.json);
    r = await req(base, 'POST', '/api/auth', { body: { email: EMAIL, password: OLD } });
    ok(r.status === 401 && r.json.code === 'wrong', 'the old passcode is not a password', r.json);
    r = await req(base, 'POST', '/api/auth/setup', { body: { email: EMAIL, password: PASS } });
    const pc = cookieFrom(r.set);
    ok(r.status === 200 && pc, 'people sign up as on any other app', r.json);
    r = await req(base, 'GET', '/api/state', { cookie: 'ytos=' + pc });
    ok(r.status === 200 && r.json.account.email === EMAIL, 'and get in');

    console.log('two people sign up at the same moment on two servers');
    await reset();
    const [s1, s2] = await Promise.all([server(ENV), server(ENV)]);
    const both = await Promise.all([
      req(s1, 'POST', '/api/auth/setup', { body: { email: 'one@example.com', password: PASS } }),
      req(s2, 'POST', '/api/auth/setup', { body: { email: 'two@example.com', password: PASS } }),
    ]);
    const [b1, b2] = both.map((x) => cookieFrom(x.set || ''));
    ok(both.every((x) => x.status === 200) && b1 && b2 && idOf(b1) !== idOf(b2), 'both get an account', both.map((x) => x.status));
    users = await cloudGet('/_users');
    ok(users.users.length === 2, 'two Cloud users', users.users.map((u) => u.email));
    const cross = await Promise.all([req(s2, 'GET', '/api/state', { cookie: 'ytos=' + b1 }), req(s1, 'GET', '/api/state', { cookie: 'ytos=' + b2 }), req(s1, 'GET', '/api/state', { cookie: 'ytos=' + b1 }), req(s2, 'GET', '/api/state', { cookie: 'ytos=' + b2 })]);
    ok(cross.every((x) => x.status === 200) && cross[0].json.account.email === 'one@example.com' && cross[1].json.account.email === 'two@example.com', 'the two servers agreed on one signing key, so each cookie works on both', cross.map((x) => x.status));
    r = await req(s1, 'POST', '/api/auth/setup', { body: { email: 'TWO@example.com', password: 'another-pass-1' } });
    ok(r.status === 409 && r.json.code === 'taken', 'an email taken on one server is taken on the other', r.json);

    console.log('the demo switch');
    r = await req(s1, 'GET', '/api/auth');
    ok(r.json && r.json.demo === true, 'the sign-in screen offers the demo by default', r.json);
    base = await server({ ...ENV, CHANNEL_OS_DEMO: 'off' });
    r = await req(base, 'GET', '/api/auth');
    ok(r.json && r.json.demo === false, 'CHANNEL_OS_DEMO=off takes the demo away', r.json);
    r = await req(base, 'GET', '/js/demo.js');
    ok(r.status === 200 && /export async function turnOn/.test(r.text), 'the demo engine is served with the app', r.status);
  } catch (e) {
    fails++; console.log('  FAIL crashed', e && e.stack);
  } finally {
    for (const k of kids) { try { k.kill(); } catch { /* gone */ } }
  }
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();

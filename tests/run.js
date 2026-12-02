// Runs every test with nothing else running: starts the stand-in AI, YouTube API and Cloud storage, starts
// YouTube OS against them, runs the API test, the account test, the two-account test and the two-server test, then cleans up.
//   node tests/run.js
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import freePort from './port.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const kids = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function start(args, env = {}) {
  const p = spawn(process.execPath, args, { cwd: ROOT, env: { PATH: process.env.PATH, ...env }, stdio: ['ignore', 'ignore', 'inherit'] });
  kids.push(p);
  return p;
}
async function up(url) {
  for (let i = 0; i < 60; i++) { try { await fetch(url); return true; } catch { await sleep(150); } }
  return false;
}
function run(args, env = {}) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: 'inherit' });
    p.on('exit', (code) => resolve(code || 0));
  });
}
const cleanup = () => { for (const k of kids) { try { k.kill(); } catch { /* already gone */ } } };
process.on('SIGINT', () => { cleanup(); process.exit(130); });

let code = 0;
try {
  const MOCK = await freePort();
  const STORE = await freePort();
  const APP = await freePort();
  start(['tests/mock-ai.js', String(MOCK)]);
  start(['tests/mock-storage.js', String(STORE)]);
  if (!(await up(`http://127.0.0.1:${MOCK}/api/v1/models`))) throw new Error('The stand-in AI did not start on port ' + MOCK);
  if (!(await up(`http://127.0.0.1:${STORE}/_files`))) throw new Error('The stand-in storage did not start on port ' + STORE);
  const storage = `http://127.0.0.1:${STORE}`;
  start(['--import', './tests/json-hook.js', 'tests/serve.js', String(APP)], {
    SUPABASE_URL: storage, SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
    OPENROUTER_BASE_URL: `http://127.0.0.1:${MOCK}/api/v1`, YTOS_YT_BASE: `http://127.0.0.1:${MOCK}/youtube/v3`, YTOS_APIFY_BASE: `http://127.0.0.1:${MOCK}/apify/v2`,
  });
  if (!(await up(`http://127.0.0.1:${APP}/api/health`))) throw new Error('YouTube OS did not start on port ' + APP);
  console.log('API test\n');
  code = await run(['tests/smoke.js', `http://127.0.0.1:${APP}`]);
  console.log('\nAccount and Cloud test\n');
  code = (await run(['tests/account.js', storage])) || code;
  console.log('\nTwo accounts side by side\n');
  code = (await run(['tests/isolation.js', storage], { MOCK_AI_BASE: `http://127.0.0.1:${MOCK}` })) || code;
  console.log('\nStarter allowance\n');
  code = (await run(['tests/starter.js', storage], { MOCK_AI_BASE: `http://127.0.0.1:${MOCK}` })) || code;
  console.log('\nTwo servers at once\n');
  code = (await run(['tests/concurrency.js', storage], { MOCK_AI_BASE: `http://127.0.0.1:${MOCK}` })) || code;
} catch (e) {
  console.error(e.message);
  code = 1;
} finally {
  cleanup();
}
console.log(code ? '\nSome tests failed.' : '\nAll tests passed.');
process.exit(code);

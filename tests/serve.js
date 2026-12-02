// Runs YouTube OS in plain Node for tests and quick local checks: the page, public/ files and the API.
//   node --import ./tests/json-hook.js tests/serve.js 5050
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (tests/mock-storage.js works) for the API.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../channel/server/http.js';
import { renderAppHtml } from '../src/config/render-page.ts';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2]) || 5050;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
const later = new Set();

async function page() {
  const html = await readFile(path.join(ROOT, 'src/app/index.html'), 'utf8');
  return new Response(renderAppHtml(html), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
}
async function file(p) {
  const full = path.normalize(path.join(ROOT, 'public', p));
  if (!full.startsWith(path.join(ROOT, 'public') + path.sep)) return new Response('Not found', { status: 404 });
  try { return new Response(await readFile(full), { headers: { 'content-type': TYPES[path.extname(full)] || 'application/octet-stream' } }); }
  catch { return new Response('Not found', { status: 404 }); }
}

const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const request = new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
  let out;
  try {
    if (url.pathname.startsWith('/api/')) out = await handle(request, { waitUntil: (p) => { later.add(p); p.finally(() => later.delete(p)); } });
    else if (url.pathname === '/' || url.pathname === '/index.html') out = await page();
    else out = await file(decodeURIComponent(url.pathname));
  } catch (e) {
    console.error(e);
    out = new Response(JSON.stringify({ error: 'Test server crashed: ' + e.message }), { status: 500 });
  }
  const h = {};
  out.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
  const cookies = out.headers.getSetCookie ? out.headers.getSetCookie() : [];
  if (cookies.length) h['set-cookie'] = cookies;
  res.writeHead(out.status, h);
  if (!out.body || req.method === 'HEAD') return res.end();
  const reader = out.body.getReader();
  let open = true;
  res.on('close', () => { if (open) reader.cancel().catch(() => {}); });
  try {
    for (;;) { const { value, done } = await reader.read(); if (done) break; res.write(value); }
  } catch { /* client went away */ }
  open = false;
  res.end();
});
server.listen(PORT, '127.0.0.1', () => console.log('YouTube OS test server on ' + PORT));

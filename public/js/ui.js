// Small UI kit: escaping, formatting, snackbars, dialogs, menus, copy and download.
import { icon } from './icons.js';

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const debounce = (fn, ms = 300) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.flush = (...a) => { clearTimeout(t); fn(...a); }; d.cancel = () => clearTimeout(t); return d; };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- numbers and dates ---------- */
export function fmtN(v) {
  v = Number(v) || 0; const a = Math.abs(v);
  const f = (x, d) => x.toFixed(d).replace(/\.0$/, '');
  if (a >= 1e9) return f(v / 1e9, a >= 1e10 ? 0 : 1) + 'B';
  if (a >= 1e6) return f(v / 1e6, a >= 1e7 ? 0 : 1) + 'M';
  if (a >= 1e3) return f(v / 1e3, a >= 1e4 ? 0 : 1) + 'K';
  return String(Math.round(v));
}
export const comma = (v) => (Number(v) || 0).toLocaleString('en-US');
export function mult(x) {
  x = Number(x) || 0;
  if (x >= 100) return comma(Math.round(x)) + 'x';
  if (x >= 10) return Math.round(x) + 'x';
  return x.toFixed(1).replace(/\.0$/, '') + 'x';
}
export function ago(iso) {
  const t = typeof iso === 'number' ? iso : Date.parse(iso);
  if (!t) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  const u = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [n, w] of u) if (s >= n) { const k = Math.floor(s / n); return `${k} ${w}${k > 1 ? 's' : ''} ago`; }
  return 'just now';
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtDay(day, withYear = false) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day || ''));
  if (!m) return '';
  return `${MON[+m[2] - 1]} ${+m[3]}${withYear ? ', ' + m[1] : ''}`;
}
export function fmtMonth(day) {
  const m = /^(\d{4})-(\d{2})/.exec(String(day || ''));
  return m ? `${MON[+m[2] - 1]} ${m[1]}` : '';
}
export function dayIn(tz, d = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch { return d.toISOString().slice(0, 10); }
}
export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}
export function relDay(day, today) {
  if (!day) return '';
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  if (day === addDays(today, 1)) return 'Tomorrow';
  return fmtDay(day, day.slice(0, 4) !== today.slice(0, 4));
}
export const words = (s) => (String(s || '').replace(/\[[^\]]*\]/g, ' ').replace(/^#+\s.*$/gm, ' ').match(/[\w'\u2019-]+/g) || []).length;
export function mins(n, wpm) { const m = n / (wpm || 150); if (m < 1) return Math.max(0, Math.round(m * 60)) + ' sec'; const whole = Math.floor(m); const sec = Math.round((m - whole) * 60); return sec ? `${whole} min ${sec} sec` : `${whole} min`; }
export function elapsed(ms) { const s = Math.floor(ms / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; }

/* ---------- fixes and errors ---------- */
const RETRY = new Map(); let retryN = 0;
export function onRetry(fn) { const id = 'r' + (++retryN); RETRY.set(id, fn); if (RETRY.size > 60) RETRY.delete(RETRY.keys().next().value); return id; }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-retry]');
  if (!b) return;
  e.preventDefault();
  const fn = RETRY.get(b.dataset.retry);
  b.closest('.snack')?.remove();
  if (fn) fn(); else window.dispatchEvent(new Event('ytos:retry'));
});

export function fixLink(fix, cls = '', retry) {
  if (!fix || !fix.label) return '';
  const href = fix.href;
  if (href && /^https:\/\//.test(href)) return `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(fix.label)}${icon('ext')}</a>`;
  if (href && href.startsWith('#')) return `<a class="${cls}" href="${esc(href)}">${esc(fix.label)}</a>`;
  return `<button type="button" class="${cls}" data-retry="${retry ? onRetry(retry) : ''}">${esc(fix.label || 'Try again')}</button>`;
}

// An error with what to do next: the server's fix link, plus an optional follow-up step.
export function errHTML(err, retry) {
  const fix = err && err.fix;
  const acts = [fixLink(fix, 'btn sm primary', retry), fix && fix.then ? fixLink(fix.then, 'btn sm', retry) : ''].filter(Boolean).join('');
  return `<div class="err" role="alert">${icon('alert')}<div><p>${esc((err && err.message) || 'Something went wrong. Try again.')}</p>${acts ? `<div class="acts">${acts}</div>` : ''}</div></div>`;
}

/* ---------- snackbar ---------- */
function host() {
  let h = $('.snacks');
  if (!h) { h = document.createElement('div'); h.className = 'snacks'; h.setAttribute('role', 'status'); h.setAttribute('aria-live', 'polite'); document.body.append(h); }
  return h;
}
export function toast(msg, opts = {}) {
  const el = document.createElement('div');
  el.className = 'snack';
  let act = '';
  if (opts.action) act = `<button type="button" data-act>${esc(opts.action.label)}</button>`;
  else if (opts.fix) act = fixLink(opts.fix, '', opts.retry);
  el.innerHTML = `<p>${esc(msg)}</p>${act}<button type="button" class="x" aria-label="Dismiss">${icon('x')}</button>`;
  el.querySelector('.x').onclick = () => el.remove();
  const a = el.querySelector('[data-act]');
  if (a) a.onclick = () => { el.remove(); opts.action.onClick(); };
  el.querySelectorAll('a').forEach((x) => x.addEventListener('click', () => el.remove()));
  const h = host(); h.append(el);
  while (h.children.length > 3) h.firstElementChild.remove();
  const ms = opts.ms || (opts.fix || opts.action ? 9000 : 4000);
  setTimeout(() => el.remove(), ms);
  return el;
}
export function toastErr(err, retry) {
  if (err && err.code === 'stopped') return toast('Stopped.');
  if (err && err.code === 'locked') return null;
  return toast((err && err.message) || 'Something went wrong. Try again.', { fix: (err && err.fix) || { label: 'Try again', href: null }, retry, ms: 12000 });
}

/* ---------- dialogs ---------- */
let openCount = 0;
export function modal({ title, sub = '', body = '', size = '', actions = [], onClose, dismissible = true } = {}) {
  const prev = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'dlg-wrap';
  wrap.innerHTML = `<div class="dlg ${size}" role="dialog" aria-modal="true" aria-labelledby="dlg-t${openCount}">
    <header><div><h2 id="dlg-t${openCount}">${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button type="button" class="ibtn sm" data-close aria-label="Close">${icon('x')}</button></header>
    <div class="bd"></div>${actions.length ? '<footer></footer>' : ''}</div>`;
  const bd = wrap.querySelector('.bd');
  if (typeof body === 'string') bd.innerHTML = body; else if (body) bd.append(body);
  let closed = false;
  const close = (val) => {
    if (closed) return; closed = true;
    wrap.remove(); openCount--; document.removeEventListener('keydown', key, true);
    if (prev && prev.focus && document.contains(prev)) prev.focus();
    if (onClose) onClose(val);
  };
  const foot = wrap.querySelector('footer');
  const btns = actions.map((a) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn ' + (a.primary ? 'primary' : a.danger ? 'danger' : 'ghost');
    b.textContent = a.label;
    b.onclick = async () => {
      if (b.classList.contains('busy') || b.disabled) return;
      if (!a.onClick) return close(a.value);
      b.classList.add('busy');
      try { const r = await a.onClick({ close, bd, wrap }); if (r !== false) close(a.value); } finally { b.classList.remove('busy'); }
    };
    foot.append(b);
    return b;
  });
  wrap.querySelector('[data-close]').onclick = () => close();
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap && dismissible) close(); });
  const key = (e) => {
    if (e.key === 'Escape' && dismissible && wrap === $$('.dlg-wrap').pop()) { e.stopPropagation(); close(); }
    if (e.key === 'Tab') {
      const f = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', wrap).filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { const p = btns.find((b, i) => actions[i].primary); if (p) { e.preventDefault(); p.click(); } return; }
    // Enter in a one-line field submits the dialog, like a form would.
    const t = e.target;
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing && t && t.tagName === 'INPUT' && wrap.contains(t) && wrap === $$('.dlg-wrap').pop()
      && /^(text|search|url|email|number|password|tel)$/.test(t.type) && !t.hasAttribute('data-noenter')) {
      const p = btns.find((b, i) => actions[i].primary);
      if (p) { e.preventDefault(); p.click(); }
    }
  };
  document.addEventListener('keydown', key, true);
  document.body.append(wrap); openCount++;
  setTimeout(() => { const f = wrap.querySelector('[autofocus], .bd input:not([type=checkbox]):not([type=radio]), .bd textarea, .bd select') || btns.find((b, i) => actions[i].primary) || wrap.querySelector('[data-close]'); if (f) f.focus(); }, 30);
  return { wrap, bd, close, btns };
}

export function confirmBox(title, text, { ok = 'OK', danger = false } = {}) {
  return new Promise((resolve) => {
    modal({ title, body: `<p class="muted">${esc(text)}</p>`, onClose: (v) => resolve(v === true),
      actions: [{ label: 'Cancel', value: false }, { label: ok, primary: !danger, danger, value: true }] });
  });
}

export function promptBox(title, { label = '', value = '', placeholder = '', multiline = false, ok = 'Save', sub = '', hint = '' } = {}) {
  return new Promise((resolve) => {
    let out = null;
    const field = multiline
      ? `<textarea class="in" rows="5" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
      : `<input class="in" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
    modal({ title, sub, body: `<label class="field">${label ? `<span>${esc(label)}</span>` : ''}${field}${hint ? `<em>${esc(hint)}</em>` : ''}</label>`, onClose: () => resolve(out),
      actions: [{ label: 'Cancel' }, { label: ok, primary: true, onClick: ({ bd }) => { out = bd.querySelector('.in').value.trim(); } }] });
  });
}

// A dialog with text to copy by hand, for when the browser blocks the clipboard or downloads.
export function textBox(title, text, sub = 'Select all and copy.') {
  const m = modal({ title, sub, size: 'wide', body: `<textarea class="in mono" rows="16" readonly style="font-size:12px">${esc(text)}</textarea>`, actions: [{ label: 'Close' }] });
  const ta = m.bd.querySelector('textarea'); ta.focus(); ta.select();
}

/* ---------- menus ---------- */
let openMenu = null;
export function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } }
export function menu(anchor, items, { align = 'right' } = {}) {
  closeMenu();
  const el = document.createElement('div');
  el.className = 'menu'; el.setAttribute('role', 'menu');
  el.innerHTML = items.map((it, i) => {
    if (it === '-') return '<hr>';
    if (it.head) return `<h4>${esc(it.head)}</h4>`;
    if (it.href) return `<a role="menuitem" href="${esc(it.href)}" ${/^https:/.test(it.href) ? 'target="_blank" rel="noopener noreferrer"' : ''} data-i="${i}" class="${it.danger ? 'danger' : ''}">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span></a>`;
    return `<button type="button" role="menuitem" data-i="${i}" class="${it.danger ? 'danger' : ''} ${it.on ? 'on' : ''}">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span></button>`;
  }).join('');
  document.body.append(el); openMenu = el;
  const r0 = anchor.getBoundingClientRect();
  if (r0.bottom > innerHeight || r0.top < 0) anchor.scrollIntoView({ block: 'nearest' });
  const place = () => {
    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth; const h = el.offsetHeight;
    let left = align === 'right' ? r.right - w : r.left;
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    let top = r.bottom + 4;
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 4);
    el.style.left = left + 'px'; el.style.top = top + 'px';
  };
  place();
  // Stays with its button while the page scrolls. Closes once the button scrolls out of sight.
  el.follow = () => {
    if (!anchor.isConnected) return;
    const r = anchor.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) { closeMenu(); return; }
    place();
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const it = items[+b.dataset.i];
    closeMenu();
    if (it.onClick) { e.preventDefault(); it.onClick(); }
  });
  el.addEventListener('keydown', (e) => {
    const list = $$('[data-i]', el); const i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    if (e.key === 'Escape') { closeMenu(); anchor.focus(); }
  });
  const first = el.querySelector('[data-i]'); if (first) first.focus({ preventScroll: true });
  return el;
}
document.addEventListener('mousedown', (e) => { if (openMenu && !openMenu.contains(e.target)) closeMenu(); }, true);
window.addEventListener('resize', () => { if (openMenu) openMenu.follow(); });
document.addEventListener('scroll', (e) => { if (openMenu && !openMenu.contains(e.target)) openMenu.follow(); }, true);

/* ---------- copy and download ---------- */
export async function copy(text, label = 'Copied') {
  const s = String(text || '');
  try { await navigator.clipboard.writeText(s); toast(label); return true; } catch { /* blocked, try the old way */ }
  const ta = document.createElement('textarea');
  ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
  document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  if (ok) { toast(label); return true; }
  textBox('Copy this text', s, 'Your browser blocked the clipboard here. Select the text and copy it.');
  return false;
}

export function download(name, text, type = 'text/markdown') {
  const blob = new Blob([text], { type: type + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast(`Downloading ${name}`, { action: { label: 'Not there?', onClick: () => textBox(name, text, 'Some previews block downloads. Copy the text and save it yourself.') } });
}

export const slug = (s) => String(s || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'untitled';

export function readFile(file, as = 'dataURL') {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result); r.onerror = () => rej(new Error('Could not read that file.'));
    if (as === 'text') r.readAsText(file); else r.readAsDataURL(file);
  });
}

// Shrinks big images before upload so they stay well under the server limit.
export async function shrinkImage(dataUrl, maxW = 1600) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That file is not an image the browser can open.')); i.src = dataUrl; });
  if (img.width <= maxW && dataUrl.length < 4.5e6) return dataUrl;
  const k = Math.min(1, maxW / img.width);
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.88);
}

export function autosize(ta, max = 220) {
  ta.style.height = 'auto';
  ta.style.height = Math.min(max, ta.scrollHeight) + 'px';
}

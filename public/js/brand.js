// The running app injects window.BRAND from src/config/brand.ts.
// This fallback is only used if that injection is missing. Edit src/config/brand.ts.
const fallback = {
  name: 'YouTube OS',
  tagline: 'Plan, write and publish your videos in one place.',
  description: 'A workspace for one YouTube channel: ideas, a content board, scripts, titles and thumbnails.',
  logo: '/logo.svg',
  favicon: '/logo.svg',
  colors: {
    ink: '#1c2430',
    canvas: '#f4f6f8',
    paper: '#ffffff',
    accent: '#2f6fed',
    accentInk: '#ffffff',
    themeColor: '#f4f6f8',
    themeColorDark: '#12161c',
  },
};

export const brand = (typeof window !== 'undefined' && window.BRAND && window.BRAND.name) ? window.BRAND : fallback;

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function logoMarkup() {
  return `<img src="${esc(brand.logo || '/logo.svg')}" alt="" width="28" height="28">`;
}

export function wordmarkMarkup() {
  const parts = String(brand.name || 'YouTube OS').trim().split(/\s+/);
  const mark = logoMarkup();
  if (parts.length < 2) return `${mark}<b>${esc(brand.name)}</b>`;
  const last = parts.pop();
  return `${mark}<b>${esc(parts.join(' '))}</b><span class="os">${esc(last)}</span>`;
}

export const LOGO = logoMarkup();
export const WORDMARK = wordmarkMarkup();

const LEGACY = ['YouTube OS', 'Video OS', 'Channel OS'];
export function isAppBackup(name) {
  return name === brand.name || LEGACY.includes(name);
}

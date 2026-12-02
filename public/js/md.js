// Safe Markdown: everything is escaped first, then a small set of formatting is added back.
// Links only open for http(s). Script cues like [B-ROLL: ...] and placeholders like [YOUR STORY: ...] get their own style.
import { esc } from './ui.js';

const CUE = /^\s*\[(B-ROLL|BROLL|ON SCREEN|ON-SCREEN|SFX|MUSIC|CUT|VISUAL|GRAPHIC|TEXT|SCREEN|CAMERA|PAUSE|DEMO|SHOW)\b[^\]]*\]\s*$/i;

function inline(src) {
  let s = esc(src);
  const codes = [];
  s = s.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  const links = [];
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => { links.push(`<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`); return `\u0001${links.length - 1}\u0001`; });
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?'"])/g, (_, pre, u) => { links.push(`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`); return `${pre}\u0001${links.length - 1}\u0001`; });
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?![*\w])/g, '$1<em>$2</em>');
  s = s.replace(/\[((?:YOUR|ADD|INSERT|PLACEHOLDER|LINK|NUMBER|NAME|STORY|RESULT|PROOF)[^\]\n]*)\]/g, '<span class="ph">[$1]</span>');
  s = s.replace(/\u0001(\d+)\u0001/g, (_, k) => links[+k]);
  s = s.replace(/\u0000(\d+)\u0000/g, (_, k) => `<code>${codes[+k]}</code>`);
  return s;
}

function table(rows) {
  const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const head = cells(rows[0]);
  const body = rows.slice(2).map(cells);
  return `<table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

export function md(src) {
  const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
  let out = ''; let para = [];
  const flush = () => { if (para.length) { out += `<p>${para.map(inline).join('<br>')}</p>`; para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      flush();
      const buf = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      out += `<pre><code>${esc(buf.join('\n'))}</code></pre>`;
      continue;
    }
    if (!line.trim()) { flush(); continue; }
    let m;
    if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) { flush(); const n = Math.min(4, m[1].length + 1); out += `<h${n}>${inline(m[2].replace(/\s#+\s*$/, ''))}</h${n}>`; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out += '<hr>'; continue; }
    if (CUE.test(line)) { flush(); out += `<span class="cue">${esc(line.trim())}</span>`; continue; }
    if (/\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      flush();
      const rows = [line, lines[i + 1]]; i += 2;
      while (i < lines.length && /\|/.test(lines[i]) && lines[i].trim()) rows.push(lines[i++]);
      i--; out += table(rows); continue;
    }
    if (/^\s*>/.test(line)) {
      flush();
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      i--; out += `<blockquote>${md(buf.join('\n'))}</blockquote>`; continue;
    }
    if ((m = /^(\s*)([-*+]|\d+[.)])\s+/.exec(line))) {
      flush();
      const ordered = /\d/.test(m[2]);
      const items = [];
      while (i < lines.length) {
        const l = lines[i];
        const mm = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l);
        if (mm && (/\d/.test(mm[2]) === ordered || mm[1].length >= 2)) {
          if (mm[1].length >= 2 && items.length) items[items.length - 1].sub.push(mm[3]);
          else items.push({ text: mm[3], sub: [] });
          i++;
        } else if (l.trim() && /^\s{2,}\S/.test(l) && items.length) { items[items.length - 1].text += ' ' + l.trim(); i++; }
        else break;
      }
      i--;
      const tag = ordered ? 'ol' : 'ul';
      out += `<${tag}>${items.map((it) => `<li>${inline(it.text)}${it.sub.length ? `<ul>${it.sub.map((s) => `<li>${inline(s)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</${tag}>`;
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}

// Plain text from Markdown, for copying into places that do not render it.
export function plain(src) {
  return String(src || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)');
}

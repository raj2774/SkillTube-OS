// Today: a greeting, the setup steps that are still open, today's video ideas, the board at a glance and what is up next.
import { S, bus, STAGE, STAGES, ideaCard, bindIdeas, startIdeas, bindIdeasRun, moreIdeasDialog, newVideoDialog, greet, plural, thumbHTML, checksDone, slotOf } from '../core.js';
import { esc, errHTML } from '../ui.js';
import { icon } from '../icons.js';
import { doodle } from '../doodles.js';
import { starterHTML, bindStarter } from './starter.js';
import { watchHTML, perfHTML, channelHTML, bindExtra } from './today-extra.js';

export const title = () => 'Today';

const longDate = (tz) => { try { return new Intl.DateTimeFormat('en-US', { timeZone: tz || 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()); } catch { return ''; } };
const hourLabel = (h) => { const n = Number(h); return `${((n + 11) % 12) + 1}:00 ${n < 12 ? 'AM' : 'PM'}`; };

function upNext(st) {
  const idx = (s) => STAGES.indexOf(s);
  const when = (v) => (v.publishAt ? v.publishAt.slice(0, 10) : v.due || '');
  return st.videos.filter((v) => v.stage !== 'published').sort((a, b) => {
    const wa = when(a); const wb = when(b);
    if (wa && wb && wa !== wb) return wa.localeCompare(wb);
    if (wa && !wb) return -1; if (wb && !wa) return 1;
    return idx(b.stage) - idx(a.stage) || String(b.updatedAt).localeCompare(String(a.updatedAt));
  }).slice(0, 5);
}

function nextMeta(v) {
  const bits = [STAGE[v.stage]];
  const c = checksDone(v);
  if (c.total) bits.push(`${c.done} of ${c.total} done`);
  return bits.join(' · ');
}

export function render(el) {
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  let unRun = null;
  let mountExtra = null;

  const draw = () => {
    if (unRun) { unRun(); unRun = null; }
    const st = S.st; const s = st.settings; const today = st.today;
    const run = S.ideasRun; const running = !!(run && !run.done);
    const todays = st.ideas.filter((i) => i.day === today && i.status !== 'dismissed');
    const fresh = todays.filter((i) => i.status === 'new').length;
    const passed = st.ideas.filter((i) => i.day === today && i.status === 'dismissed').length;
    const first = (s.name || '').trim().split(/\s+/)[0];
    const iv = st.interview || {};
    const ivStarted = Object.keys(iv.cards || {}).length > 0 && iv.status !== 'idle';

    const status = running ? 'The AI is writing your ideas now.'
      : fresh ? `${plural(fresh, 'new video idea')} waiting for you.`
        : todays.length ? 'You have been through today\'s ideas.'
          : st.ai.connected && st.profile && s.autoIdeas ? `New ideas arrive each morning around ${hourLabel(s.ideasHour == null ? 6 : s.ideasHour)}.` : '';

    const setup = [];
    const lent = st.starter && st.starter.available;
    if (!st.ai.connected && lent && !st.starter.joined) setup.push(starterHTML());
    else if (!st.ai.connected) {
      setup.push(`<div class="callout red"><span class="ico">${icon('plug')}</span><div class="grow"><h3>Connect an AI to get daily ideas</h3><p>Paste a key from Claude, OpenAI, Perplexity or OpenRouter. Ideas, outlines, scripts, titles and chat all run on it.</p></div><a class="btn primary" href="#connections">Open Connections</a></div>`);
    } else if (lent && st.starter.joined) { const card = starterHTML({ compact: true }); if (card) setup.push(card); }
    if (!st.profile) {
      setup.push(`<div class="callout blue"><span class="ico">${icon('dna')}</span><div class="grow"><h3>Let the AI get to know your channel</h3><p>Twelve short cards about your channel and your business. Every idea, title, thumbnail and script is built on your answers.</p></div><a class="btn primary" href="#dna">${ivStarted ? 'Continue the cards' : 'Fill in the cards'}</a></div>`);
    }

    let runHTML = '';
    if (!running && run && run.error && run.error.code !== 'stopped' && Date.now() - run.t0 < 30 * 60000) runHTML = errHTML(run.error, () => { startIdeas({ count: s.ideasPerDay }); draw(); });

    let grid;
    if (todays.length) {
      // Ranked by the AI's score, best first; ties keep the order they were written in.
      const ranked = todays.map((i, n) => [i, n]).sort((a, b) => (Number(b[0].score) || 0) - (Number(a[0].score) || 0) || a[1] - b[1]).map((x) => x[0]);
      const scored = ranked.some((i) => Number(i.score) > 0);
      grid = `<div class="ideas">${ranked.map((i, n) => ideaCard(i, { rank: scored ? n + 1 : 0 })).join('')}</div>`;
    } else if (running) {
      grid = '';
    } else if (st.ai.connected) {
      grid = `<div class="empty panel soft">${icon('bulb')}<h3>No ideas yet today</h3><p>${st.profile ? 'The AI reads the outlier library and your tracked channels, then writes ideas that fit your Channel DNA.' : 'Ideas work without your Channel DNA, but they fit much better with it.'}</p><button type="button" class="btn primary" data-write>${icon('sparkle')}Write today's ideas</button></div>`;
    } else {
      grid = `<div class="empty panel soft">${icon('bulb')}<h3>Ideas show up here every day</h3><p>Once an AI is connected, you get fresh video ideas each morning, built from outlier videos that fit your channel.</p><a class="btn primary" href="#connections">Connect an AI</a></div>`;
    }

    const counts = Object.fromEntries(STAGES.map((k) => [k, st.videos.filter((v) => v.stage === k).length]));
    const next = upNext(st);

    // The hero names the one thing to do next, in the order setup has to happen.
    const hero = !st.ai.connected && lent && !st.starter.joined ? { h: 'Start free with <em>the starter allowance</em>', p: 'Your host is lending their AI and YouTube access, so you can study a few channels and get your first ideas without your own keys.', a: '<a class="btn" href="#connections">Start free' + icon('arrowUR') + '</a>' }
      : !st.ai.connected ? { h: 'Connect an AI for <em>daily ideas</em>', p: 'One key from Claude, OpenAI, OpenRouter or Perplexity runs ideas, scripts, titles and chat.', a: '<a class="btn" href="#connections">Open Connections' + icon('arrowUR') + '</a>' }
      : !st.profile ? { h: 'Teach it <em>your channel</em>', p: 'Twelve short cards about your channel and your business. Every idea, title and script is built on them.', a: `<a class="btn" href="#dna">${ivStarted ? 'Continue the cards' : 'Fill in the cards'}${icon('arrowUR')}</a>` }
        : running ? { h: 'Writing <em>today\'s ideas</em>', p: 'The AI is reading the outliers against your Channel DNA. You can leave this page.', a: '' }
          : fresh ? { h: `${plural(fresh, 'new idea')}, ranked <em>for your channel</em>`, p: 'Built from outlier videos that beat their channel\'s usual views.', a: `<button type="button" class="btn" data-jump>Review today's ideas${icon('arrowUR')}</button>` }
            : todays.length ? { h: 'Turn a saved idea into <em>your next video</em>', p: 'You have been through today\'s ideas. Pick one up on the board, or ask for more.', a: `<a class="btn" href="#videos">Open the board${icon('arrowUR')}</a>` }
              : { h: 'Turn outliers into <em>your next video</em>', p: 'The AI reads the outlier library and your tracked channels, then writes ideas that fit your channel.', a: `<button type="button" class="btn" data-write>Write today's ideas${icon('arrowUR')}</button>` };

    root.innerHTML = `
      <div class="hello"><div><h1>${esc(greet(s.tz))}${first ? ', <em>' + esc(first) + '</em>' : ''}</h1><p>${esc(longDate(s.tz))}${status ? ' · ' + esc(status) : ''}</p></div>
        <div class="acts"><button type="button" class="btn primary lg" data-new>${icon('plus')}New video</button></div></div>
      <div class="toprow">
        <section class="thero"><div class="tx"><p class="eyebrow">Next step</p><h2>${hero.h}</h2><p>${esc(hero.p)}</p>${hero.a}</div></section>
        <section class="tquick"><h2>Start something</h2><div class="tiles">
          <button type="button" class="tile t1" data-more><span class="art">${doodle('idea')}</span><span>Write more ideas</span></button>
          <a class="tile t2" href="#outliers/library"><span class="art">${doodle('outlier')}</span><span>Remix an outlier</span></a>
          <a class="tile t3" href="#chat"><span class="art">${doodle('ask')}</span><span>Ask the AI</span></a>
        </div></section>
      </div>
      ${setup.length ? `<div class="stack" style="margin-top:16px">${setup.join('')}</div>` : ''}
      ${channelHTML(st)}
      <div class="sechead" id="todays"><h2 class="sec">Today's video ideas</h2>
        <div class="row wrap"><button type="button" class="btn sm" data-more>${icon('sparkle')}More ideas</button><a class="btn sm ghost" href="#ideas">All ideas</a></div>
        <p>Built from outlier videos that pulled far more views than their channel's usual. Add the good ones to your board, pass on the rest and say why.</p></div>
      <div data-run>${runHTML}</div>
      <div data-grid style="${running ? 'margin-top:16px' : ''}">${grid}</div>
      ${passed ? `<p class="meta" style="margin-top:12px"><a class="lnk" href="#ideas/passed">${plural(passed, 'idea')} passed today</a>. The next batch learns from your reasons.</p>` : ''}
      ${watchHTML(st)}
      <div class="sechead"><h2 class="sec">Your board</h2><div class="row"><button type="button" class="btn sm" data-new>${icon('plus')}New video</button><a class="btn sm ghost" href="#videos">Open the board</a></div></div>
      <div class="prod">${STAGES.map((k) => `<a href="#videos/list?stage=${k}" aria-label="${esc(STAGE[k])}: ${counts[k]}"><span><i class="st-${k}"></i>${esc(STAGE[k])}</span><b class="${counts[k] ? '' : 'z'}">${counts[k]}</b></a>`).join('')}</div>
      <div class="sechead"><h2 class="sec">Up next</h2></div>
      ${next.length ? `<div class="next">${next.map((v) => { const sl = slotOf(v, today); return `<a href="#video/${esc(v.id)}"><span class="slot ${sl.cls}"><b>${esc(sl.day)}</b><small>${esc(sl.note)}</small></span>${thumbHTML(v)}<div class="grow"><h4 class="clamp2">${esc(v.title || 'Untitled video')}</h4><p class="meta">${esc(nextMeta(v))}</p></div>${icon('chevR')}</a>`; }).join('')}</div>`
        : `<p class="muted">Nothing in production yet. Press Add to board on an idea above, or start a video from scratch.</p>`}
      ${perfHTML(st)}
    `;
    if (mountExtra) mountExtra();
    if (running) unRun = bindIdeasRun(root.querySelector('[data-run]'), () => draw());
  };

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-jump]')) root.querySelector('#todays')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    else if (e.target.closest('[data-more]')) moreIdeasDialog();
    else if (e.target.closest('[data-new]')) newVideoDialog();
    else if (e.target.closest('[data-write]')) { startIdeas({ count: S.st.settings.ideasPerDay }); draw(); }
  });
  bindIdeas(root, draw);
  mountExtra = bindExtra(root, () => draw());
  bindStarter(root, () => draw());

  const onRun = () => { if (S.ideasRun && !S.ideasRun.done && !unRun) draw(); };
  const onAny = () => draw();
  bus.addEventListener('ideas-run', onRun);
  bus.addEventListener('state', onAny);
  bus.addEventListener('counts', onAny);

  const st = S.st;
  if (!S.autoTried && st.settings.autoIdeas && st.profile && st.ai.connected && !st.hasToday && !(S.ideasRun && !S.ideasRun.done)) {
    S.autoTried = true;
    startIdeas({ auto: true, count: st.settings.ideasPerDay });
  }
  draw();

  return () => {
    if (unRun) unRun();
    bus.removeEventListener('ideas-run', onRun);
    bus.removeEventListener('state', onAny);
    bus.removeEventListener('counts', onAny);
  };
}

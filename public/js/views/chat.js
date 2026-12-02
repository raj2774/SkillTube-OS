// AI Chat: ask anything about your channel. Answers read your Channel DNA, the board, outliers and,
// when you attach one, a whole video with its outline and script.
import { brand } from '../brand.js';
import { S, bus, emit, go, runJob, attachJob, setIdea, setVideo, video as findVideo, STAGE } from '../core.js';
import { api } from '../api.js';
import { md } from '../md.js';
import { esc, ago, dayIn, addDays, errHTML, toast, toastErr, modal, confirmBox, promptBox, menu, copy, autosize } from '../ui.js';
import { icon } from '../icons.js';

const enc = encodeURIComponent;
const clip = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '\u2026' : s; };

/* ---------- answers in progress ---------- */
// Kept while the app is open, so an answer keeps streaming if you switch pages and is there when you come back.
const LIVE = new Map();
let seq = 0;

function upsertMeta(meta) {
  if (!meta || !S.st) return;
  const L = S.st.chats || (S.st.chats = []);
  const i = L.findIndex((c) => c.id === meta.id);
  if (i >= 0) L[i] = { ...L[i], ...meta }; else L.unshift(meta);
  L.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  emit('chats');
}

function track(rec, promise) {
  const ping = () => rec.subs.forEach((f) => { try { f(rec); } catch (e) { console.error(e); } });
  rec.ping = ping;
  promise.then((r) => {
    rec.result = r;
    if (r && r.chat) upsertMeta(r.chat);
    else if (r && r.chatId) upsertMeta({ id: r.chatId, updatedAt: new Date().toISOString() });
  }).catch((e) => {
    rec.error = e;
    // The server takes an unanswered question back out, and removes a chat left empty.
    if (rec.chatId && rec.fresh) { S.st.chats = (S.st.chats || []).filter((c) => c.id !== rec.chatId); emit('chats'); }
  }).finally(() => {
    rec.done = true;
    const watched = rec.subs.size > 0;
    // Out of the live list first, so the chat list repaints without its spinner.
    if (LIVE.get(rec.key) === rec) LIVE.delete(rec.key);
    ping();
    if (watched) return;
    if (rec.result && rec.chatId) toast('The AI answered in chat.', { action: { label: 'Open the chat', onClick: () => go('#chat/' + rec.chatId) } });
    else if (rec.error && rec.error.code !== 'stopped') toastErr(rec.error);
  });
  return rec;
}

function handlers(rec) {
  return {
    label: 'Answering in chat',
    start: (ev) => { if (rec.jobId) rec.gap = true; rec.jobId = ev.job; rec.ping(); },
    chat: (ev) => {
      if (rec.key !== ev.chatId) { LIVE.delete(rec.key); rec.key = ev.chatId; LIVE.set(ev.chatId, rec); }
      rec.chatId = ev.chatId; rec.user.msg = ev.message;
      upsertMeta({ id: ev.chatId, title: (S.st.chats.find((c) => c.id === ev.chatId) || {}).title || clip(rec.user.text.split('\n')[0], 70), updatedAt: ev.message.at, count: 1, videoId: rec.user.ctx.video || null });
      rec.ping();
    },
    status: (t) => { rec.status = t; rec.ping(); },
    // After a reconnect the stream picks up mid answer, so the live text waits for the saved one.
    delta: (t) => { if (rec.gap) return; rec.text += t; rec.ping(); },
  };
}

function sendMessage(chatId, text, ctx) {
  const rec = { key: chatId || 'new' + (++seq), chatId: chatId || null, fresh: !chatId, jobId: null, text: '', status: 'Sending', gap: false, done: false, error: null, result: null, user: { text, ctx, msg: null }, subs: new Set(), t0: Date.now(), ping: () => {} };
  LIVE.set(rec.key, rec);
  return track(rec, runJob('/api/ai/chat', { chatId, text, ctx }, handlers(rec)));
}

// After a reload: picks up an answer that is still being written on the server.
function reattach(chatId, job) {
  const rec = { key: chatId, chatId, fresh: false, jobId: job.id, text: '', status: job.status || 'Picking up the answer in progress', gap: true, done: false, error: null, result: null, user: { text: '', ctx: {}, msg: null }, subs: new Set(), t0: job.startedAt || Date.now(), ping: () => {} };
  LIVE.set(chatId, rec);
  return track(rec, attachJob(job.id, handlers(rec)));
}

/* ---------- starters ---------- */
function starters(ctx) {
  const v = ctx.video && findVideo(ctx.video);
  if (v) {
    return [
      ['Find the weak spots', 'Read this video like a tough editor. Where would viewers click away, and how do I fix each spot?'],
      ['Three stronger angles', 'Give me three stronger angles for this video, each with a title under 60 characters and a hook.'],
      ['Shot list', 'Write a B-roll and screen recording shot list for this video, section by section.'],
      ['Shorts from this video', 'Pull five Shorts ideas out of this video, each with a hook line and the moment it comes from.'],
    ];
  }
  if (!S.st.profile) {
    return [
      ['Find my niche', 'Help me pick a niche for my YouTube channel. Ask me a few questions first, one at a time.'],
      ['How outliers work', 'Explain what an outlier video is and how I can use outliers in my niche to pick better topics.', { outliers: true }],
      ['My first 10 videos', 'Plan my first 10 videos for a new channel. Ask me what the channel is about before you start.'],
      ['Titles that get clicked', 'Teach me how to write titles that get clicked and still tell the truth, with ten examples.'],
    ];
  }
  return [
    ['Ideas for this week', 'Give me five video ideas for this week, built on outliers that fit my channel. A title under 60 characters, a hook and why it should work for each.', { outliers: true }],
    ['What to make next', 'Look at my board. Which video should I make next, and why? Then give me the very next step for it.'],
    ['Topics I am missing', 'What are my viewers struggling with that I have not made a video about yet? Give me five topics with a title for each.'],
    ['A series that sells', 'Plan a four part video series that leads viewers to what I sell, with a title and a hook for each part.'],
  ];
}

const groupOf = (iso, today, tz) => {
  if (!iso) return 'Earlier';
  const d = dayIn(tz, new Date(iso));
  return d === today ? 'Today' : d === addDays(today, -1) ? 'Yesterday' : 'Earlier';
};

export const title = (r) => {
  const id = r.parts[0];
  const c = id && id !== 'new' && (S.st.chats || []).find((x) => x.id === id);
  return c ? c.title : 'AI Chat';
};

export function render(el, r) {
  const root = document.createElement('div');
  root.className = 'chatw';
  el.append(root);
  root.innerHTML = `
    <aside aria-label="Your chats"></aside>
    <section class="chatm" aria-label="Conversation">
      <div class="chathead" data-head></div>
      <div class="msgs" data-scroll><div class="inner" data-msgs></div></div>
      <div class="composer"><div class="inner">
        <div data-err></div>
        <div class="ctxs" data-ctxs></div>
        <div class="box"><textarea rows="1" data-ta placeholder="Ask for ideas, titles, hooks, an outline or a second opinion" aria-label="Message the AI"></textarea>
          <button type="button" class="send" data-send aria-label="Send">${icon('send')}</button></div>
        <p class="meta chatnote">Enter sends, Shift and Enter adds a line. The AI reads what is switched on above.</p>
      </div></div>
    </section>`;
  const aside = root.querySelector('aside');
  const head = root.querySelector('[data-head]');
  const box = root.querySelector('[data-msgs]');
  const scroller = root.querySelector('[data-scroll]');
  const ta = root.querySelector('[data-ta]');
  const sendBtn = root.querySelector('[data-send]');
  const errBox = root.querySelector('[data-err]');
  const ctxBox = root.querySelector('[data-ctxs]');

  const cur = { id: null, chat: null, ctx: null, loading: false, loadErr: null, rec: null, token: 0 };
  let paintQueued = false;

  const defaults = () => ({ dna: !!S.st.profile, board: true, outliers: false, video: null });
  const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140;
  const toBottom = () => { scroller.scrollTop = scroller.scrollHeight; };

  /* ----- list of chats ----- */
  const drawAside = () => {
    const st = S.st; const list = st.chats || [];
    const groups = [];
    for (const c of list) {
      const g = groupOf(c.updatedAt, st.today, st.settings.tz);
      let x = groups.find((y) => y.name === g); if (!x) groups.push(x = { name: g, items: [] });
      x.items.push(c);
    }
    aside.innerHTML = `<a class="btn newchat" href="#chat/new">${icon('create')}New chat</a>`
      + (list.length ? groups.map((g) => `<h4>${esc(g.name)}</h4>` + g.items.map((c) => `<a href="#chat/${esc(c.id)}" ${c.id === cur.id ? 'aria-current="page"' : ''} title="${esc(c.title)}">${LIVE.has(c.id) ? '<span class="spin sm"></span>' : ''}${esc(c.title || 'New chat')}</a>`).join('')).join('')
        : '<p class="meta" style="padding:12px">Your chats will be listed here. Each one keeps its own history.</p>');
  };

  /* ----- header ----- */
  const drawHead = () => {
    const c = cur.chat;
    const meta = cur.id && (S.st.chats || []).find((x) => x.id === cur.id);
    const t = (c && c.title) || (meta && meta.title) || 'New chat';
    const vid = c && c.videoId && findVideo(c.videoId);
    head.innerHTML = `<a class="ibtn backlist" href="#chat" aria-label="All chats">${icon('back')}</a>
      <div class="grow"><h1>${esc(t)}</h1>${vid ? `<a class="meta lnk" href="#video/${esc(vid.id)}">${icon('film')}${esc(clip(vid.title || 'Untitled video', 60))}</a>` : ''}</div>
      ${cur.id ? `<button type="button" class="ibtn" data-rename aria-label="Rename this chat" title="Rename">${icon('edit')}</button><button type="button" class="ibtn" data-del aria-label="Delete this chat" title="Delete">${icon('trash')}</button>` : ''}`;
    if (cur.id) document.title = `${t} · ${brand.name}`;
  };

  /* ----- context switches ----- */
  const drawCtx = () => {
    const c = cur.ctx;
    const v = c.video && findVideo(c.video);
    const chip = (k, ic, label, tip) => `<button type="button" class="chip sm" data-ctx="${k}" aria-pressed="${c[k] ? 'true' : 'false'}" title="${esc(tip)}">${icon(ic)}${esc(label)}</button>`;
    ctxBox.innerHTML = '<span class="meta">Reads</span>'
      + (S.st.profile ? chip('dna', 'dna', 'Channel DNA', 'Your channel, viewer, offers and voice') : `<a class="chip sm" href="#dna" title="Do the interview so answers fit your channel">${icon('dna')}Set up Channel DNA</a>`)
      + chip('board', 'board', 'Board', 'Every video on your content board')
      + chip('outliers', 'trending', 'Outliers', 'Twenty outlier videos that fit your channel')
      + (v ? `<span class="chip sm vchip" aria-pressed="true">${icon('film')}<span>${esc(clip(v.title || 'Untitled video', 40))}</span><button type="button" data-unvideo aria-label="Stop reading this video">${icon('x')}</button></span>`
        : S.st.videos.length ? `<button type="button" class="chip sm" data-attach>${icon('plus')}A video</button>` : '');
  };

  /* ----- messages ----- */
  const aiMsg = (m, i) => {
    const note = m.truncated ? `<p class="meta warnline">${icon('info')}The answer hit its length limit. <button type="button" class="lnk" data-cont>Ask it to continue</button></p>` : '';
    return `<div class="msg ai" data-i="${i}"><span class="who" aria-hidden="true">${icon('sparkle')}</span><div class="bubble">
      <div class="by">${esc(m.by || 'AI')} · <span title="${esc(new Date(m.at).toLocaleString())}">${esc(ago(m.at))}</span></div>
      <div class="md">${md(m.text)}</div>${note}
      <div class="acts"><button type="button" class="btn sm ghost" data-copy>${icon('copy')}Copy</button><button type="button" class="btn sm ghost" data-idea>${icon('bulb')}Save as idea</button><button type="button" class="btn sm ghost" data-notes>${icon('note')}Add to video notes</button></div></div></div>`;
  };
  const meMsg = (text) => `<div class="msg me">${esc(text)}</div>`;

  const liveHTML = (rec) => {
    const s = rec.status || 'Thinking';
    const body = rec.text && !rec.gap ? `<div class="md">${md(rec.text)}</div>` : '';
    const wait = rec.gap ? `<p class="meta">Picked up the answer in progress. It shows here in full when it is done.</p>` : '';
    return `<div class="msg ai live-msg" data-live><span class="who" aria-hidden="true">${icon('sparkle')}</span><div class="bubble">
      <div class="by" role="status" aria-live="polite"><span class="spin sm"></span>${esc(s)}</div>${body}${wait}</div></div>`;
  };

  const welcome = () => {
    const name = ((S.st.settings.name || '').trim().split(/\s+/)[0]) || '';
    return `<div class="chatwel"><span class="who big" aria-hidden="true">${icon('sparkle')}</span>
      <h2>${esc(name ? `What are we making next, ${name}?` : 'What are we making next?')}</h2>
      <p>${S.st.profile ? 'Answers are built on your Channel DNA and your board. Switch on Outliers for ideas backed by videos that beat their channel average, or add a video to work on it in depth.' : 'Ask anything about your channel. Answers fit much better once the AI knows you, so do the <a class="lnk" href="#dna">Channel DNA interview</a> when you have ten minutes.'}</p>
      <div class="starters">${starters(cur.ctx).map(([t, q], i) => `<button type="button" data-start="${i}"><b>${esc(t)}</b><span>${esc(q)}</span></button>`).join('')}</div></div>`;
  };

  const drawMsgs = (stick = true) => {
    const keep = stick || nearBottom();
    if (cur.loading) { box.innerHTML = '<div class="skel" style="height:22px;width:50%;align-self:flex-end"></div><div class="skel" style="height:120px"></div>'; return; }
    if (cur.loadErr) { box.innerHTML = errHTML(cur.loadErr, () => open({ parts: [cur.id], q: new URLSearchParams() }, true)); return; }
    const msgs = (cur.chat && cur.chat.messages) || [];
    const rec = cur.rec && !cur.rec.done ? cur.rec : null;
    let html = msgs.map((m, i) => (m.role === 'user' ? meMsg(m.text) : aiMsg(m, i))).join('');
    if (rec) {
      const shown = rec.user.msg && msgs.some((m) => m.id === rec.user.msg.id);
      if (!shown && rec.user.text) html += meMsg(rec.user.text);
      html += liveHTML(rec);
    }
    box.innerHTML = html || welcome();
    // The welcome screen reads from the top; a conversation keeps the newest message in view.
    if (!html) scroller.scrollTop = 0;
    else if (keep) toBottom();
  };

  // Streaming text repaints at most once a frame and only touches the live message.
  const paintLive = () => {
    if (paintQueued) return; paintQueued = true;
    requestAnimationFrame(() => {
      paintQueued = false;
      const rec = cur.rec; if (!rec || rec.done) return;
      const keep = nearBottom();
      const live = box.querySelector('[data-live]');
      if (!live) { drawMsgs(keep); return; }
      live.outerHTML = liveHTML(rec);
      if (keep) toBottom();
    });
  };

  const drawSend = () => {
    const busy = !!(cur.rec && !cur.rec.done);
    sendBtn.innerHTML = icon(busy ? 'stop' : 'send');
    sendBtn.setAttribute('aria-label', busy ? 'Stop the answer' : 'Send');
    sendBtn.title = busy ? 'Stop' : 'Send';
    sendBtn.disabled = !busy && !ta.value.trim();
  };

  /* ----- following an answer in progress ----- */
  const onRec = (rec) => {
    if (rec !== cur.rec) return;
    if (rec.chatId && cur.id !== rec.chatId) {
      cur.id = rec.chatId;
      if (!cur.chat) cur.chat = { id: rec.chatId, title: clip(rec.user.text.split('\n')[0], 70), messages: [], videoId: rec.user.ctx.video || null };
      history.replaceState(null, '', '#chat/' + rec.chatId);
      S.view = { ...S.view, parts: [rec.chatId], raw: 'chat/' + rec.chatId };
      drawHead(); drawAside();
    }
    if (!rec.done) { paintLive(); drawSend(); return; }
    rec.subs.delete(onRec);
    cur.rec = null;
    if (rec.result && rec.result.message) {
      const L = cur.chat ? cur.chat.messages : [];
      if (rec.user.msg && !L.some((m) => m.id === rec.user.msg.id)) L.push(rec.user.msg);
      if (!L.some((m) => m.id === rec.result.message.id)) L.push(rec.result.message);
      if (rec.result.chat && cur.chat) cur.chat.title = rec.result.chat.title;
      errBox.innerHTML = '';
    } else if (rec.error) {
      if (rec.user.text && !ta.value.trim()) { ta.value = rec.user.text; autosize(ta); }
      if (rec.fresh && rec.chatId && !(cur.chat && cur.chat.messages.length)) {
        cur.id = null; cur.chat = null;
        history.replaceState(null, '', '#chat/new');
        S.view = { ...S.view, parts: ['new'], raw: 'chat/new' };
        document.title = 'AI Chat · ' + brand.name;
      }
      if (rec.error.code === 'gone') refreshThread();
      else if (rec.error.code !== 'stopped') errBox.innerHTML = `<div style="margin-bottom:10px">${errHTML(rec.error, () => send())}</div>`;
      else toast('Stopped. Your message is back in the box.');
    }
    drawHead(); drawAside(); drawMsgs(false); drawSend();
  };
  const follow = (rec) => { cur.rec = rec; rec.subs.add(onRec); };

  async function refreshThread() {
    if (!cur.id) return;
    try { const res = await api('GET', '/api/chats/' + enc(cur.id)); cur.chat = res.chat; drawMsgs(); } catch { /* keeps what is shown */ }
  }

  /* ----- opening a chat ----- */
  async function open(rt, force = false) {
    const id = rt.parts[0] && rt.parts[0] !== 'new' ? rt.parts[0] : null;
    // On a phone, AI Chat opens on the list of chats. With no chats yet it goes straight to a new one.
    root.classList.toggle('list', !rt.parts.length && (S.st.chats || []).length > 0);
    if (!force && id && id === cur.id && cur.chat) { drawAside(); return; }
    if (cur.rec) { cur.rec.subs.delete(onRec); cur.rec = null; }
    const my = ++cur.token;
    cur.id = id; cur.chat = null; cur.loadErr = null; errBox.innerHTML = '';
    cur.ctx = defaults();
    if (!id) {
      const draft = S.chatDraft; S.chatDraft = null;
      if (draft) {
        cur.ctx = { ...cur.ctx, ...(draft.ctx || {}) };
        if (cur.ctx.video && !findVideo(cur.ctx.video)) cur.ctx.video = null;
        ta.value = draft.text || '';
      }
      document.title = 'AI Chat · ' + brand.name;
      drawAside(); drawHead(); drawCtx(); drawMsgs(); drawSend(); autosize(ta);
      if (innerWidth > 900 || rt.parts.length) setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 30);
      return;
    }
    const rec = LIVE.get(id);
    if (rec) follow(rec);
    cur.loading = true;
    drawAside(); drawHead(); drawCtx(); drawMsgs(); drawSend();
    try {
      const res = await api('GET', '/api/chats/' + enc(id));
      if (my !== cur.token) return;
      cur.chat = res.chat;
      const lastUser = [...res.chat.messages].reverse().find((m) => m.role === 'user' && m.ctx);
      cur.ctx = lastUser ? { ...defaults(), ...lastUser.ctx, dna: !!S.st.profile && lastUser.ctx.dna !== false } : { ...defaults(), video: res.chat.videoId || null };
      if (cur.ctx.video && !findVideo(cur.ctx.video)) cur.ctx.video = null;
      upsertMeta({ id: res.chat.id, title: res.chat.title, updatedAt: res.chat.updatedAt, count: res.chat.messages.length, videoId: res.chat.videoId || null });
    } catch (e) {
      if (my !== cur.token) return;
      cur.loadErr = e;
    }
    cur.loading = false;
    if (!cur.rec) {
      const job = (S.st.jobs || []).find((j) => j.name === 'chat:' + id);
      if (job) { S.st.jobs = S.st.jobs.filter((j) => j !== job); follow(reattach(id, job)); }
    }
    drawHead(); drawCtx(); drawMsgs(); drawSend();
  }

  /* ----- sending ----- */
  function send(text) {
    const t = (text == null ? ta.value : text).trim();
    if (!t) { ta.focus(); return; }
    if (cur.rec && !cur.rec.done) return;
    if (!S.st.ai.connected) {
      errBox.innerHTML = `<div style="margin-bottom:10px">${errHTML({ message: 'Chat needs an AI. Paste a key from Claude, OpenAI, Perplexity or OpenRouter in Connections; it takes a minute.', fix: { label: 'Open Connections', href: '#connections' } })}</div>`;
      return;
    }
    errBox.innerHTML = '';
    if (text == null || ta.value.trim() === t) { ta.value = ''; autosize(ta); }
    follow(sendMessage(cur.id, t, { ...cur.ctx }));
    drawAside(); drawMsgs(); drawSend();
  }

  async function stop() {
    const rec = cur.rec; if (!rec || rec.done) return;
    if (!rec.jobId) return;
    rec.status = 'Stopping'; paintLive();
    try { await api('POST', '/api/ai/stop', { job: rec.jobId }); } catch (e) { toastErr(e); }
  }

  /* ----- message actions ----- */
  const msgAt = (btn) => { const el = btn.closest('[data-i]'); return el && cur.chat ? cur.chat.messages[Number(el.dataset.i)] : null; };
  const firstLine = (txt) => {
    const lines = String(txt || '').split('\n').map((l) => l.replace(/^#+\s*|^\s*[-*\d.]+\s+|\*\*|__|`/g, '').trim()).filter(Boolean);
    const quoted = String(txt || '').match(/"([^"\n]{12,100})"/);
    return clip((quoted && quoted[1]) || lines[0] || 'Idea from chat', 100);
  };

  // Idea notes are plain text, so the Markdown marks come out.
  const plain = (txt) => String(txt || '').split('\n').map((l) => l.replace(/^#+\s*/, '').replace(/\*\*|__|`/g, '').replace(/^(\s*)[*+]\s+/, '$1- ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();

  function saveIdea(m) {
    modal({
      title: 'Save as an idea', sub: 'It goes to Ideas, under Saved. Add it to the board from there when you are ready.',
      body: `<div class="stack"><label class="field"><span>Title</span><input class="in" data-t maxlength="140" value="${esc(firstLine(m.text))}"></label>
        <label class="field"><span>Notes for the video</span><textarea class="in" rows="8" data-a maxlength="1200">${esc(clip(plain(m.text), 1200))}</textarea><em>The first 1,200 characters of the answer. Trim it to the part you want to keep.</em></label></div>`,
      actions: [{ label: 'Cancel' }, { label: 'Save idea', primary: true, onClick: async ({ bd }) => {
        const t = bd.querySelector('[data-t]').value.trim();
        if (!t) { toast('Give the idea a title first.'); bd.querySelector('[data-t]').focus(); return false; }
        try {
          const r = await api('POST', '/api/ideas', { title: t, angle: bd.querySelector('[data-a]').value.trim(), from: 'chat', hook: '' });
          setIdea(r.idea); emit('counts');
          toast('Saved to Ideas.', { action: { label: 'Open Ideas', onClick: () => go('#ideas/saved') } });
        } catch (e) { toastErr(e); return false; }
      } }],
    });
  }

  async function addNotes(m, anchor) {
    const target = cur.ctx.video || (cur.chat && cur.chat.videoId);
    const put = async (vid) => {
      const v = findVideo(vid);
      if (!v) return toastErr({ message: 'That video is no longer on your board.', fix: { label: 'Open the board', href: '#videos' } });
      const next = (v.notes ? v.notes.trimEnd() + '\n\n' : '') + m.text.trim();
      if (next.length > 20000) return toastErr({ message: 'The notes for that video are full (20,000 characters). Trim them on the video page, then try again.', fix: { label: 'Open the video', href: '#video/' + v.id } });
      try {
        const r = await api('PATCH', '/api/videos/' + enc(v.id), { notes: next });
        setVideo(r.video);
        toast(`Added to the notes for "${clip(v.title || 'Untitled video', 40)}".`, { action: { label: 'Open the video', onClick: () => go('#video/' + v.id) } });
      } catch (e) { toastErr(e); }
    };
    if (target && findVideo(target)) return put(target);
    const vids = [...S.st.videos].filter((v) => v.stage !== 'published').sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 12);
    if (!vids.length) return toastErr({ message: 'There are no videos on your board yet. Create one first, then add the answer to its notes.', fix: { label: 'Open the board', href: '#videos' } });
    menu(anchor, [{ head: 'Add to the notes of' }, ...vids.map((v) => ({ label: clip(v.title || 'Untitled video', 48), icon: 'film', onClick: () => put(v.id) }))], { align: 'left' });
  }

  function attachMenu(anchor) {
    const vids = [...S.st.videos].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 14);
    menu(anchor, [{ head: 'Let the AI read one video in full' }, ...vids.map((v) => ({ label: `${clip(v.title || 'Untitled video', 44)} (${STAGE[v.stage]})`, icon: 'film', onClick: () => { cur.ctx.video = v.id; drawCtx(); if (!cur.chat || !cur.chat.messages.length) drawMsgs(); ta.focus(); } }))], { align: 'left' });
  }

  /* ----- events ----- */
  root.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-ctx]')) {
      const k = t.closest('[data-ctx]').dataset.ctx; cur.ctx[k] = !cur.ctx[k]; drawCtx();
      if (k === 'outliers' && cur.ctx.outliers) toast('The next answer also reads 20 outlier videos that fit your channel.');
      return;
    }
    if (t.closest('[data-unvideo]')) { cur.ctx.video = null; drawCtx(); if (!cur.chat || !cur.chat.messages.length) drawMsgs(); return; }
    if (t.closest('[data-attach]')) return attachMenu(t.closest('[data-attach]'));
    const st = t.closest('[data-start]');
    if (st) {
      const s = starters(cur.ctx)[Number(st.dataset.start)];
      if (s) { if (s[2]) { Object.assign(cur.ctx, s[2]); drawCtx(); } send(s[1]); }
      return;
    }
    if (t.closest('[data-cont]')) return send('Continue exactly where you stopped.');
    if (t.closest('[data-copy]')) { const m = msgAt(t); if (m) copy(m.text, 'Answer copied'); return; }
    if (t.closest('[data-idea]')) { const m = msgAt(t); if (m) saveIdea(m); return; }
    if (t.closest('[data-notes]')) { const m = msgAt(t); if (m) addNotes(m, t.closest('[data-notes]')); return; }
    if (t.closest('[data-rename]')) {
      const meta = (S.st.chats || []).find((c) => c.id === cur.id);
      const v = await promptBox('Rename this chat', { value: (cur.chat && cur.chat.title) || (meta && meta.title) || '', ok: 'Rename', label: 'Name' });
      if (v == null || !v.trim()) return;
      try {
        const r = await api('PATCH', '/api/chats/' + enc(cur.id), { title: v.trim() });
        if (cur.chat) cur.chat.title = r.chat.title;
        upsertMeta({ id: r.chat.id, title: r.chat.title });
        drawHead();
      } catch (er) { toastErr(er); }
      return;
    }
    if (t.closest('[data-del]')) {
      if (cur.rec && !cur.rec.done) return toast('Wait for the answer to finish, or press Stop, before deleting this chat.');
      if (!(await confirmBox('Delete this chat?', 'The whole conversation is removed. Ideas you saved from it stay in Ideas.', { ok: 'Delete', danger: true }))) return;
      try {
        await api('DELETE', '/api/chats/' + enc(cur.id));
        S.st.chats = (S.st.chats || []).filter((c) => c.id !== cur.id); emit('chats');
        toast('Chat deleted.');
        go('#chat/new');
      } catch (er) { toastErr(er); }
    }
  });

  sendBtn.addEventListener('click', () => { if (cur.rec && !cur.rec.done) stop(); else send(); });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!(cur.rec && !cur.rec.done)) send(); }
  });
  ta.addEventListener('input', () => { autosize(ta); drawSend(); });

  const onChats = () => drawAside();
  const onState = () => { drawAside(); drawCtx(); drawHead(); if (!cur.chat || !cur.chat.messages.length) drawMsgs(false); };
  bus.addEventListener('chats', onChats);
  bus.addEventListener('state', onState);
  bus.addEventListener('refreshed', onState);

  render.update = (rt) => { open(rt); };
  open(r);

  return () => {
    render.update = null;
    if (cur.rec) cur.rec.subs.delete(onRec);
    bus.removeEventListener('chats', onChats);
    bus.removeEventListener('state', onState);
    bus.removeEventListener('refreshed', onState);
  };
}

// Moving between chats keeps the page and swaps the conversation.
export function update(r) { if (!render.update) return false; render.update(r); return true; }

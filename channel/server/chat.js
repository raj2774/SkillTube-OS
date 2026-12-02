// AI Chat: threads that read the Channel DNA, the board, the outliers and (when asked) one video in full.
import { APP_NAME } from './brand.js';
import * as store from './store.js';
import * as ai from './ai.js';
import * as P from './prompts.js';
import * as ideas from './ideas.js';
import { uid, now, clip, str, bad, dayKey, tidy, clone } from './util.js';

const LABEL = { idea: 'Idea', outline: 'Outline', script: 'Script', filming: 'Filming', editing: 'Editing', packaging: 'Packaging', scheduled: 'Scheduled', published: 'Published' };

function boardText(db) {
  if (!db.videos.length) return 'The board is empty.';
  return store.STAGES.map((s) => {
    const vs = db.videos.filter((v) => v.stage === s).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!vs.length) return '';
    return `${LABEL[s]} (${vs.length}):\n` + vs.slice(0, 15).map((v) => `- ${v.title || 'Untitled'}${v.due ? ', due ' + v.due : ''}${v.publishAt ? ', publishing ' + String(v.publishAt).slice(0, 10) : ''}${v.script ? ', script written' : v.outline ? ', outline written' : ''}`).join('\n');
  }).filter(Boolean).join('\n');
}

function videoText(v) {
  const picked = (v.titles || []).find((t) => t.picked);
  return [
    `Title: ${v.title || 'Untitled'}${picked && picked.text !== v.title ? ' (chosen title: ' + picked.text + ')' : ''}`,
    `Stage: ${LABEL[v.stage]}. Length: ${v.length || 10} minutes.`,
    v.angle && 'Idea: ' + v.angle, v.hook && 'Hook: ' + v.hook, v.pillar && 'Pillar: ' + v.pillar, v.format && 'Format: ' + v.format, v.cta && 'Points to: ' + v.cta,
    v.why && 'Why it should work: ' + v.why,
    (v.sources || []).length && 'Built on: ' + v.sources.map((s) => `"${s.title}" (${s.channel || ''}${s.outlier ? ', ' + s.outlier + 'x' : ''})`).join('; '),
    v.notes && 'Notes:\n' + clip(v.notes, 3000),
    v.outline && 'Outline:\n' + clip(v.outline, 8000),
    v.script && 'Script:\n' + clip(v.script, 15000),
    (v.titles || []).length && 'Title options: ' + v.titles.slice(0, 12).map((t) => (t.picked ? '[picked] ' : '') + t.text).join(' | '),
    (v.thumbs || []).length && 'Thumbnail concepts: ' + v.thumbs.slice(0, 4).map((t) => (t.picked ? '[picked] ' : '') + t.concept).join(' | '),
    v.description && 'Description:\n' + clip(v.description, 2500),
  ].filter(Boolean).join('\n');
}

// A stopped answer can end half way through some Markdown; this trims the loose end so it reads cleanly.
function closeUp(t) {
  t = String(t || '').replace(/[\s*_`#>\-[(]+$/, '');
  if ((t.match(/\*\*/g) || []).length % 2) t += '**';
  if ((t.match(/```/g) || []).length % 2) t += '\n```';
  return t;
}

function metas(db) {
  return db.chats.map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt, count: c.messages.length, videoId: c.videoId || null })).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function create(title = '', videoId = null) {
  return store.mutate((d) => {
    const c = { id: uid('c_'), title: clip(str(title, 200) || 'New chat', 70), createdAt: now(), updatedAt: now(), videoId, messages: [] };
    d.chats.unshift(c);
    if (d.chats.length > 150) d.chats = d.chats.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 150);
    return c;
  });
}

async function send(job, { chatId, text, ctx = {} }) {
  const q = str(text, 20000);
  if (!q) throw bad('Type a message first.', 400);
  let db = store.get();
  let chat = chatId && db.chats.find((c) => c.id === chatId);
  if (!chat) chat = create(q.split('\n')[0], ctx.video || null);
  const id = chat.id;
  const user = { id: uid('m_'), role: 'user', text: q, at: now(), ctx: { dna: ctx.dna !== false, board: ctx.board !== false, outliers: !!ctx.outliers, video: ctx.video || null } };
  store.mutate((d) => { const c = d.chats.find((x) => x.id === id); c.messages.push(clone(user)); if (c.messages.length === 1 || c.title === 'New chat') c.title = clip(q.split('\n')[0], 70); c.updatedAt = now(); });
  job.push({ type: 'chat', chatId: id, message: user });

  db = store.get(); const set = db.settings;
  const parts = [P.BASE];
  if (user.ctx.dna) { parts.push('# Channel DNA\n' + P.dnaText(db.profile)); const l = P.learningsText(db.learnings); if (l) parts.push(l); }
  parts.push('# House rules\n' + P.rulesText(set.rules, set));
  if (user.ctx.board) parts.push(`# Their board in ${APP_NAME}\n` + boardText(db));
  const day = dayKey(set.tz);
  const todays = db.ideas.filter((i) => i.day === day && i.status !== 'dismissed').slice(0, 10);
  if (todays.length) parts.push("# Today's video ideas\n" + todays.map((i) => `- ${i.title}${i.pillar ? ' (' + i.pillar + ')' : ''}${i.status !== 'new' ? ', ' + i.status : ''}`).join('\n'));
  if (user.ctx.outliers) parts.push('# Outliers that fit this channel (key, multiple, title, channel, views, type, date)\n' + ideas.evidenceText(ideas.pickEvidence(db, { n: 20, focus: q, seed: () => 0.5 })));
  if (user.ctx.video) {
    const v = db.videos.find((x) => x.id === user.ctx.video);
    if (v) parts.push('# The video this conversation is about\n' + videoText(v));
  }
  parts.push('# Answering in chat\nAnswer the question that was asked, in Markdown, using the context above. Lead with the answer. Use short sections or lists when they help, and write finished work (titles, hooks, outlines, scripts) ready to paste. When the creator asks for ideas, give each a title under 60 characters, a hook and one line on why it should work.');

  const c = store.get().chats.find((x) => x.id === id);
  const messages = c.messages.slice(-20).map((m) => ({ role: m.role, content: m.text }));
  const plan = ai.resolve({})[0];
  job.push({ type: 'status', text: `Thinking with ${ai.modelName(plan.p, plan.model)}` });
  let partial = ''; let started = false;
  const save = (txt, by, extra = {}) => store.mutate((d) => {
    const x = d.chats.find((y) => y.id === id); if (!x) return null;
    const m = { id: uid('m_'), role: 'assistant', text: txt, at: now(), by, ...extra };
    x.messages.push(m); x.messages = x.messages.slice(-200); x.updatedAt = now();
    return m;
  });
  try {
    const out = await ai.run({
      system: parts.join('\n\n'), messages, max: 6000, task: 'chat', signal: job.ctl.signal,
      onStatus: (t) => job.push({ type: 'status', text: t }),
      onDelta: (t) => { if (!started) { started = true; job.push({ type: 'status', text: 'Writing' }); } partial += t; job.push({ type: 'delta', text: t }); },
    });
    const m = save(tidy(out.text, set.rules), out.by, out.truncated ? { truncated: true } : {});
    return { chatId: id, message: m, chat: metas(store.get()).find((x) => x.id === id) };
  } catch (e) {
    if (e.code === 'stopped' && partial.trim()) {
      const m = save(closeUp(tidy(partial, set.rules)) + '\n\n(Stopped.)', ai.modelName(plan.p, plan.model), { stopped: true });
      return { chatId: id, message: m, stopped: true };
    }
    // Nothing was answered: take the question back out so sending it again does not repeat it.
    // A chat left with no messages is removed; the app puts the text back in the box.
    store.mutate((d) => {
      const x = d.chats.find((y) => y.id === id); if (!x) return;
      x.messages = x.messages.filter((m) => m.id !== user.id);
      if (!x.messages.length) d.chats = d.chats.filter((y) => y.id !== id);
    });
    throw e;
  }
}

export { send, create, metas, boardText, videoText };

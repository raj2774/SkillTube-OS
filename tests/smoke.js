// End to end API test against a running server (tests/serve.js) that points at tests/mock-ai.js and
// tests/mock-storage.js. It signs up first, then uses the sign-in cookie for everything.
//   node tests/smoke.js http://127.0.0.1:5050
import { readFileSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:5050';
const lib = JSON.parse(readFileSync(new URL('../public/data/outliers.json', import.meta.url), 'utf8'));
let cookie = '';
let fails = 0; let passes = 0;
const ok = (cond, msg, extra) => { if (cond) { passes++; console.log('  ok', msg); } else { fails++; console.log('  FAIL', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } };

async function call(method, path, body) {
  const m = method === 'GET' ? 'GET' : 'POST';
  const url = BASE + path + (method !== 'GET' && method !== 'POST' ? (path.includes('?') ? '&' : '?') + '_method=' + method : '');
  const r = await fetch(url, { method: m, headers: { 'Content-Type': 'text/plain;charset=UTF-8', ...(cookie ? { Cookie: cookie } : {}) }, body: m === 'POST' ? JSON.stringify(body || {}) : undefined });
  const set = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
  for (const c of set) { const v = c.match(/^ytos=([^;]*)/); if (v) cookie = v[1] ? 'ytos=' + v[1] : ''; }
  const ct = r.headers.get('content-type') || '';
  if (ct.includes('ndjson')) {
    const text = await r.text();
    const evs = text.split('\n').filter(Boolean).map((l) => JSON.parse(l));
    return { status: r.status, events: evs, done: evs.find((e) => e.type === 'done'), error: evs.find((e) => e.type === 'error') };
  }
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ...j };
}

(async () => {
  console.log('account first');
  let r = await call('GET', '/api/health'); ok(r.ok, 'health');
  r = await call('GET', '/api/auth'); ok(r.locked === true && r.signup === true && r.ok === false && r.email === null, 'a new visitor is signed out and can sign up', r);
  r = await call('GET', '/api/state'); ok(r.status === 401 && r.code === 'locked', 'state is locked until someone signs in', r);
  r = await call('POST', '/api/auth/setup', { email: 'smoke@example.com', password: 'short' }); ok(r.status === 400 && r.code === 'short', 'the password needs 8 characters', r);
  r = await call('POST', '/api/auth/setup', { email: 'smoke@example.com', password: 'smoke-test-password' }); ok(r.ok && cookie, 'account created and signed in', r);
  r = await call('GET', '/api/auth'); ok(r.ok === true && r.email === 'smoke@example.com', 'auth reports signed in', r);

  console.log('health and empty state');
  r = await call('GET', '/api/state'); ok(r.settings && r.videos && Array.isArray(r.videos), 'state shape'); ok(r.ai.connected === false, 'no ai yet');
  ok(!JSON.stringify(r).includes('sk-or-test'), 'no key text in state');

  console.log('errors carry a fix');
  r = await call('POST', '/api/ai/ideas', { count: 3 }); ok(r.status === 409 && r.fix && r.fix.href === '#connections', 'ideas without AI -> 409 + fix', r);
  r = await call('PUT', '/api/connections/openrouter', { key: 'nope' }); ok(r.status === 400 && /OpenRouter keys start with sk-or-/.test(r.error), 'bad key shape', r);
  r = await call('PUT', '/api/connections/openrouter', { key: 'sk-or-test-1234567890' }); ok(r.connections && r.connections.openrouter.connected, 'connect openrouter', r);
  ok(r.connections.openrouter.masked.includes('\u2026') && !r.connections.openrouter.masked.includes('1234567890'), 'masked key');
  ok(r.connections.openrouter.model === 'anthropic/claude-opus-5.5', 'prefers opus 5.5', r.connections.openrouter.model);

  console.log('channel dna cards');
  r = await call('GET', '/api/state'); ok(r.interviewCards.length === 12 && r.interviewCards[0][0] === 'market' && r.interviewCards[8][0] === 'master' && r.interview.status === 'idle', 'the twelve cards are sent, the planner nine first', r.interviewCards && r.interviewCards.map((c) => c[0]));
  r = await call('POST', '/api/interview/start'); ok(r.interview && r.interview.status === 'active' && Object.keys(r.interview.cards).length === 0, 'opening the cards starts them empty', r.interview);
  r = await call('POST', '/api/interview/finish'); ok(r.status === 409 && r.code === 'too_few' && r.fix.href === '#dna/interview', 'building needs three cards', r);
  r = await call('PUT', '/api/interview/cards', { cards: { market: '  Funnels for coaches.  ', bucket: 'Funnel rebuilds', bogus: 'x' }, formats: ['Tutorials', 'Nope'] });
  ok(r.interview.cards.market === 'Funnels for coaches.' && r.interview.cards.bucket && !('bogus' in r.interview.cards) && r.interview.formats.join() === 'Tutorials', 'a card saves by itself, trimmed, and unknown cards and formats are dropped', r.interview);
  r = await call('PUT', '/api/interview/cards', { cards: { bucket: '', offers: 'The free funnel checklist' } }); ok(!('bucket' in r.interview.cards) && r.interview.cards.offers && r.interview.cards.market, 'saving one card leaves the others, and an emptied card is removed', r.interview.cards);
  { const z = await call('POST', '/api/ai/study'); ok(z.status === 409 && z.code === 'no_channel' && z.fix.href === '#outliers/mine', 'a study needs a connected channel', z); }
  { const z = await call('POST', '/api/interview/analyze'); ok(z.status === 409 && z.code === 'no_channel' && z.fix.href === '#outliers/mine', 'drafting answers needs a connected channel', z); }
  r = await call('POST', '/api/interview/finish'); ok(r.done && r.done.profile && r.done.profile.channel_name === 'Test Channel' && r.done.interview.status === 'done' && r.done.interview.cards.market, 'DNA built from the cards, which are kept', r.error);
  ok(r.done.profile.offers[0].url === 'https://example.com/checklist', 'offer url kept');
  r = await call('PUT', '/api/profile', { profile: { ...r.done.profile, niche: 'Edited niche \u2014 with dash!' } }); ok(r.profile.niche === 'Edited niche, with dash.', 'profile edit tidied', r.profile && r.profile.niche);

  console.log('ideas');
  r = await call('PATCH', '/api/settings', { tz: 'Europe/Helsinki', ideasPerDay: 4 }); ok(r.settings.tz === 'Europe/Helsinki', 'settings tz');
  r = await call('PATCH', '/api/settings', { tz: 'Mars/Base' }); ok(r.status === 400, 'bad tz rejected');
  r = await call('PATCH', '/api/settings', { prompter: { wpm: 999, size: 50, mirror: 1 } }); ok(r.settings && r.settings.prompter && r.settings.prompter.wpm === 260 && r.settings.prompter.size === 50 && r.settings.prompter.mirror === true, 'teleprompter settings saved and clamped', r.settings && r.settings.prompter);
  r = await call('POST', '/api/ai/ideas', { count: 4 }); ok(r.done && r.done.ideas.length === 4, 'generated 4 ideas', r.error || r.events.slice(-3));
  ok(r.events.some((e) => e.type === 'status' && /Picked \d+ winning outliers/.test(e.text)), 'status events');
  const idea = r.done && r.done.ideas[0];
  ok(idea && idea.points.length === 5 && idea.points[0] === 'Day one: the audit' && idea.points[1] === 'Day three: the offer', 'an idea carries its bullet points, without bullet marks or numbers', idea && idea.points);
  ok(idea && idea.sources.length === 2 && idea.sources[0].title, 'idea has resolved sources', idea && idea.sources);
  r = await call('GET', '/api/state'); ok(r.hasToday === true, 'hasToday after batch');
  r = await call('POST', '/api/ai/ideas', { auto: true }); ok(r.skipped === true, 'auto skipped when done today', r);
  r = await call('PATCH', '/api/ideas/' + r.ideas?.[1]?.id, {}); // no-op check of unknown
  const st = await call('GET', '/api/state');
  const i2 = st.ideas[1];
  r = await call('PATCH', '/api/ideas/' + i2.id, { status: 'dismissed', reason: 'Weak hook' }); ok(r.idea.status === 'dismissed' && r.idea.reason === 'Weak hook', 'dismiss with reason');
  r = await call('POST', '/api/ideas', { title: 'Manual idea from chat', hook: 'h', from: 'chat' }); ok(r.idea && r.idea.status === 'saved', 'manual idea');

  console.log('remix');
  r = await call('POST', '/api/ai/remix', { kind: 'library', id: lib[5].id }); ok(r.done && r.done.ideas.length === 3, 'remix 3 ideas', r.error);

  console.log('board');
  r = await call('POST', '/api/ideas/' + idea.id + '/add'); ok(r.video && r.video.stage === 'idea' && r.video.titles.length === 3 && r.video.titles[0].picked, 'idea -> video', r);
  ok(r.video && /^Points to cover:\n- Day one: the audit\n- Day three: the offer/.test(r.video.notes), 'the bullet points go into the video notes', r.video && r.video.notes);
  const vid = r.video.id;
  r = await call('POST', '/api/ideas/' + idea.id + '/add'); ok(r.existed === true, 'adding twice returns existing');
  r = await call('POST', '/api/videos', { title: '' }); ok(r.status === 400, 'video needs title');
  r = await call('POST', '/api/videos', { title: 'Second video', stage: 'filming' }); ok(r.video.stage === 'filming', 'manual video');
  const v2 = r.video.id;
  r = await call('POST', '/api/videos/reorder', { stage: 'editing', ids: [v2] }); ok(r.ok, 'reorder');
  r = await call('GET', '/api/videos/' + v2); ok(r.video.stage === 'editing', 'moved to editing');
  r = await call('PATCH', '/api/videos/' + v2, { checklist: { edit_rough: true, bogus: true }, due: '2026-12-01', publishedUrl: 'javascript:alert(1)', length: 999 });
  ok(r.video.checklist.edit_rough && !r.video.checklist.bogus && r.video.due === '2026-12-01' && r.video.publishedUrl === '' && r.video.length === 180, 'patch sanitised', r.video);

  console.log('video AI');
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'script' }); ok(r.done && r.done.video.outline && r.done.video.script, 'script writes outline first', r.error);
  ok(r.done.video.stage === 'script', 'stage moved to script');
  ok(r.events.some((e) => e.type === 'delta'), 'script streamed deltas');
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'improve', field: 'script', instruction: 'Tighter' }); ok(r.done && /Rewritten and tighter, with a dash\./.test(r.done.video.script), 'improve tidies', r.done && r.done.video.script);
  ok(r.done.video.versions.script.length >= 1, 'version kept');
  r = await call('POST', '/api/videos/' + vid + '/restore', { field: 'script', index: 0 }); ok(r.video && /spoken line/.test(r.video.script), 'restore version');
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'titles' }); ok(r.done && r.done.video.titles.length >= 11 && r.done.video.titles[0].picked, 'titles keep picked first', r.done && r.done.video.titles.length);
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'hooks' }); ok(r.done && r.done.video.hooks.length >= 5, 'hooks');
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'thumbs' }); ok(r.done && r.done.video.thumbs.length >= 4, 'thumb concepts');
  const th = r.done.video.thumbs[0].id;
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'description' }); ok(r.done && r.done.video.description && r.done.video.tags.includes('sales funnel'), 'description and tags', r.done && r.done.video.tags);
  ok(/^0:00 Intro/m.test(r.done.video.chapters || ''), 'chapters from script', r.done.video.chapters);
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'score' }); const pot = r.done && r.done.video.potential;
  ok(pot && [69, 70].includes(pot.score) && pot.band === 'promising' && pot.parts.length === 5 && !pot.missing.length, 'potential score is worked out from its parts', r.error || pot);
  ok(pot && pot.fixes.length === 2 && pot.fixes[0].part === 'title' && pot.fixes[1].part === '' && !/\u2014/.test(pot.verdict) && pot.prev === null, 'score keeps the fixes and tidies the text', pot);
  ok(pot && pot.closest.every((c) => c.title !== 'A video that was never listed'), 'score drops lookalikes the AI made up', pot && pot.closest);
  r = await call('POST', '/api/ai/video', { videoId: v2, task: 'score' }); const p2 = r.done && r.done.video.potential;
  ok(p2 && p2.missing.includes('thumbnail') && p2.missing.includes('hook') && !p2.parts.some((x) => x.key === 'thumbnail') && p2.score > 0, 'score leaves out parts with nothing to read', r.error || p2);
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'score' }); ok(r.done && r.done.video.potential.prev && r.done.video.potential.prev.score === pot.score, 'scoring again keeps the last score', r.error);
  r = await call('PATCH', '/api/videos/' + vid, { potential: { score: 100 }, notes: 'x' }); ok(r.video.potential.score === pot.score, 'the score cannot be edited from the browser');
  r = await call('POST', '/api/ai/thumbnail', { videoId: vid, thumbId: th }); ok(r.done && r.done.file, 'drew thumbnail', r.error);
  const file = r.done && r.done.file;
  const img = await fetch(BASE + '/api/media/' + file, { headers: { Cookie: cookie } }); ok(img.status === 200 && img.headers.get('content-type') === 'image/png', 'media served');
  const anon = await fetch(BASE + '/api/media/' + file); ok(anon.status === 401, 'media needs a signed-in browser', anon.status);
  const trav = await fetch(BASE + '/api/media/..%2Fsecrets.json', { headers: { Cookie: cookie } }); ok(trav.status === 404, 'media traversal blocked', trav.status);
  r = await call('POST', '/api/videos/' + vid + '/thumbs/upload', { dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }); ok(r.video && r.video.thumbs[0].uploaded, 'upload thumb');
  r = await call('POST', '/api/videos/' + vid + '/thumbs/upload', { dataUrl: 'data:text/html;base64,PHNjcmlwdD4=' }); ok(r.status === 400, 'upload rejects non images');

  console.log('chat');
  r = await call('POST', '/api/ai/chat', { text: 'Which idea should I film first?', ctx: { dna: true, board: true, outliers: true, video: vid } });
  ok(r.done && r.done.chatId && /short and useful\./.test(r.done.message.text), 'chat answer tidied', r.error || (r.done && r.done.message));
  const cid = r.done.chatId;
  r = await call('POST', '/api/ai/chat', { chatId: cid, text: 'And the title?' }); ok(r.done && r.done.chatId === cid, 'chat follow up');
  r = await call('GET', '/api/chats/' + cid); ok(r.chat.messages.length === 4 && r.chat.title === 'Which idea should I film first?', 'chat stored', r.chat && r.chat.messages.length);

  console.log('stop');
  const ctl = fetch(BASE + '/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'text/plain', Cookie: cookie }, body: JSON.stringify({ text: 'MOCK_SLOW please write a lot' }) });
  const res = await ctl; const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ''; let jobId = null;
  while (!jobId) { const { value } = await reader.read(); buf += dec.decode(value); const line = buf.split('\n')[0]; if (line) jobId = JSON.parse(line).job; }
  await new Promise((s) => setTimeout(s, 1200));
  r = await call('POST', '/api/ai/stop', { job: jobId }); ok(r.stopped === true, 'stop job');
  let rest = ''; for (;;) { const { value, done } = await reader.read(); if (done) break; rest += dec.decode(value); }
  ok(/"type":"done"/.test(rest) && /Stopped/.test(rest), 'stopped chat saved partial', rest.slice(-300));

  console.log('youtube');
  r = await call('POST', '/api/youtube/channel', { input: '@test' }); ok(r.status === 409 && r.fix && r.fix.href === '#connections/youtube', 'youtube needs key', r);
  r = await call('PUT', '/api/connections/youtube', { key: 'AIzaBADBADBADBADBADBADBADBADBADBADBAD00' }); ok(r.status === 400 && r.code === 'auth' && /rejected/.test(r.error), 'bad yt key', r);
  r = await call('PUT', '/api/connections/youtube', { key: 'AIzaGOODGOODGOODGOODGOODGOODGOODGOOD00' }); ok(r.connections && r.connections.youtube.connected, 'yt key saved', r);
  r = await call('POST', '/api/youtube/channel', { input: 'https://www.youtube.com/@test' }); ok(r.channel && r.channel.videos.length === 30 && r.channel.median > 0, 'channel report', r.error);
  const viral = r.channel.videos.find((v) => /viral/.test(v.title)); ok(viral && viral.outlier > 10, 'outlier computed', viral && viral.outlier);
  ok(r.studyNeeded === true && r.study === null, 'a newly connected channel asks for its study', { studyNeeded: r.studyNeeded, study: r.study });
  { const ch = r.channel; const long = ch.videos.filter((v) => !v.short);
    let z = await call('POST', '/api/ai/study'); const s = z.done && z.done.study;
    ok(s && s.niche === 'Sales funnels, for coaches.' && s.channelId === ch.channelId && s.topics.length === 2, 'the channel is studied: niche named, empty topics dropped', z.error || s);
    const t1 = s && s.topics.find((t) => t.name === 'Funnel rebuilds'); const t2 = s && s.topics.find((t) => t.name === 'AI tools');
    const med = (xs) => { const a = xs.slice().sort((p, q) => p - q); const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
    ok(t1 && t1.count === 3 && t1.multiple === Math.round(med(long.slice(0, 3).map((v) => v.outlier)) * 10) / 10 && long.slice(0, 3).some((v) => v.title === t1.best.title), 'topic numbers are counted from the channel, not taken from the AI', t1);
    ok(t2 && t2.count === 2 && s.sorted === 5 && s.topics[0].multiple >= s.topics[1].multiple, 'a video sits in one topic only, and topics are ordered best first', s && s.topics);
    ok(s && s.perf.typical === ch.median && s.perf.long === long.length && s.perf.best[0].title === long.slice().sort((a, b) => b.outlier - a.outlier)[0].title, 'performance comes from the channel data', s && s.perf);
    z = await call('GET', '/api/state'); ok(z.study && z.study.niche === s.niche, 'the study is saved');
    z = await call('POST', '/api/youtube/channel', { input: 'https://www.youtube.com/@test' }); ok(z.studyNeeded === false && z.study && z.study.niche === s.niche, 'refreshing the same channel keeps its study');
    ok(z.channel.history.length === 1 && z.channel.history[0].subs === z.channel.subs && z.channel.history[0].totalViews === z.channel.totalViews, 'each day keeps one snapshot of the channel totals', z.channel.history);
    z = await call('DELETE', '/api/study'); ok(z.study === null, 'a study can be cleared');
    z = await call('POST', '/api/ai/study'); ok(z.done && z.done.study.topics.length === 2, 'and run again'); }
  { let z = await call('POST', '/api/interview/analyze'); const iv = z.done && z.done.interview;
    ok(iv && iv.cards.market === 'Funnels for coaches.' && !iv.drafted.market && iv.cards.bucket === 'Funnel rebuilds, for coaches.' && iv.drafted.bucket && iv.status === 'active', 'the channel drafts empty cards, tidied, and leaves filled ones alone', z.error || iv);
    ok(iv && /viral/.test(iv.cards.topics) && !('proof' in iv.cards) && !('idea' in iv.cards) && !('transformation' in iv.cards) && iv.formats.join() === 'Tutorials', 'proof and the big idea are never drafted, and empty answers stay empty', iv && iv.cards);
    ok(z.done && z.done.drafted.includes('bucket') && !z.done.drafted.includes('market'), 'the reply lists the cards that were drafted', z.done && z.done.drafted);
    z = await call('PUT', '/api/interview/cards', { cards: { bucket: 'My own words' } }); ok(!z.interview.drafted.bucket && z.interview.drafted.topics, 'a card you edit stops being a draft');
    z = await call('POST', '/api/interview/analyze'); ok(z.done && z.done.interview.cards.bucket === 'My own words' && !z.done.drafted.includes('bucket'), 'drafting again does not overwrite your words', z.error);
    z = await call('POST', '/api/interview/start', { fresh: true }); ok(z.interview.status === 'active' && !Object.keys(z.interview.cards).length && !z.interview.formats.length, 'clearing the cards empties them');
    z = await call('GET', '/api/state'); ok(z.profile && z.profile.channel_name === 'Test Channel', 'clearing the cards keeps the DNA that was built'); }
  { const weak = r.channel.videos.find((v) => !v.short && !/viral/.test(v.title));
    let o = await call('POST', '/api/ai/optimize', { id: 'nope0000000' }); ok(o.status === 404 && o.code === 'not_found', 'optimize refuses a video that is not on the channel', o);
    o = await call('POST', '/api/ai/optimize', { id: weak.id }); ok(o.done && o.done.report === weak.id, 'optimize reviews one of my videos', o.error || o.done);
    o = await call('GET', '/api/state'); const rep = o.optimize.reports[0];
    ok(rep && rep.id === weak.id && rep.cause === 'title' && rep.titleScore === 4 && rep.remake.worth === true, 'the review is saved with its cause and score', rep);
    ok(rep.titles.length === 2 && rep.titles.every((t) => t.text !== weak.title && t.text.length <= 70), 'the current title and overlong titles are dropped', rep.titles);
    ok(!/\u2014/.test(JSON.stringify(rep)), 'house rules apply to the review');
    await call('POST', '/api/ai/optimize', { id: weak.id }); o = await call('GET', '/api/state'); ok(o.optimize.reports.length === 1, 'reviewing again replaces the old review');
    o = await call('DELETE', '/api/optimize/' + weak.id); ok(o.optimize.reports.length === 0, 'a review can be removed'); }
  r = await call('POST', '/api/creators', { input: '@other' }); ok(r.creator && r.creator.title === 'Other Creator', 'creator added', r.error);
  r = await call('POST', '/api/creators', { input: '@nobody' }); ok(r.status === 404, 'unknown creator 404', r.status);
  r = await call('POST', '/api/creators/refresh-all'); ok(r.done && r.done.refreshed === 1, 'refresh all', r.error);
  r = await call('POST', '/api/saved', { kind: 'library', id: lib[0].id, title: lib[0].title, channel: lib[0].channel }); ok(r.saved.length === 1, 'saved outlier');
  r = await call('DELETE', '/api/saved/' + encodeURIComponent('library:' + lib[0].id)); ok(r.saved.length === 0, 'unsaved outlier');

  console.log('billing error has a fix link');
  r = await call('PUT', '/api/connections/openrouter', { key: 'sk-or-broke-123456789' }); ok(r.connections, 'broke key connects (key endpoint ok)');
  r = await call('POST', '/api/ai/video', { videoId: vid, task: 'hooks' }); ok(r.error && r.error.code === 'billing' && /openrouter.ai\/settings\/credits/.test(r.error.fix.href), 'billing fix link', r.error);
  r = await call('PUT', '/api/connections/openrouter', { key: 'sk-or-test-1234567890' });

  console.log('live research through Apify');
  r = await call('POST', '/api/research/search', { q: 'ai tools' }); ok(r.status === 409 && r.code === 'no_apify', 'search needs Apify first', r);
  r = await call('POST', '/api/ai/breakdown', { id: 'aaaaaaaaaa1' }); ok(r.status === 409 && r.code === 'no_apify' && r.fix.href === '#connections/apify', 'a breakdown needs Apify first', r);
  r = await call('PUT', '/api/connections/apify', { key: 'apify_api_wrongtoken1234567890' }); ok(r.status === 400 && r.code === 'auth', 'a bad Apify token is refused', r);
  r = await call('PUT', '/api/connections/apify', { key: 'apify_api_testtoken1234567890' }); ok(r.connections && r.connections.apify.connected && r.connections.apify.username === 'tester', 'Apify connects', r);
  ok(!JSON.stringify(r).includes('testtoken1234567890'), 'the Apify token never comes back');
  await call('DELETE', '/api/connections/youtube');
  r = await call('POST', '/api/research/search', { q: 'ai tools', kind: 'long', days: 0 }); ok(r.done && r.done.count === 3 && r.done.source === 'apify', 'search finishes with three results', r.error || r.done);
  r = await call('GET', '/api/state');
  { const sr = r.research.searches[0]; const top = sr && sr.results[0];
    ok(sr && sr.q === 'ai tools' && top.id === 'aaaaaaaaaa1' && top.outlier === 81.8 && top.median === 11000, 'the breakout is scored against its channel median', top);
    ok(sr.results[2].outlier === null && sr.results[2].perSub === 5, 'a result with no baseline falls back to views per subscriber', sr.results[2]);
    ok(sr.channels[0].name === 'Big One' && sr.channels[0].hits === 2, 'channels are listed with their hits', sr.channels);
    r = await call('PATCH', '/api/research/' + sr.id, { pinned: true }); ok(r.research.searches[0].pinned === true, 'a search can be kept');
    r = await call('DELETE', '/api/research/' + sr.id); ok(r.research.searches.length === 0, 'and removed'); }
  console.log('channels, numbers and transcripts through Apify, with no YouTube key');
  r = await call('GET', '/api/state'); ok(r.channelSource === 'apify', 'with only Apify connected, channels are read through Apify', r.channelSource);
  r = await call('POST', '/api/youtube/channel', { input: 'https://www.youtube.com/watch?v=aaaaaaaaaa1' }); ok(r.status === 400 && r.code === 'not_found', 'a video link cannot stand in for a channel link', r);
  r = await call('POST', '/api/youtube/channel', { input: '@bigone' });
  ok(r.channel && r.channel.via === 'apify' && r.channel.title === 'Big One' && r.channel.channelId === 'UCaaaaaaaaaaaaaaaaaaaaaa' && r.channel.subs === 50000 && r.channel.totalViews === 1234567, 'my channel is read through Apify', r.error || r.channel);
  ok(r.channel.median === 11000 && r.channel.videos.length === 6 && r.channel.videos.find((v) => v.id === 'bbbbbbbbbb4').outlier === 2.7 && r.channel.videos.find((v) => v.short).id === 'ssssssssss1', 'uploads are scored against the median, Shorts apart', r.channel);
  r = await call('POST', '/api/creators', { input: '@nobody' }); ok(r.status === 404 && r.code === 'not_found', 'an empty channel is refused', r);
  r = await call('POST', '/api/creators', { input: '@bigone' }); ok(r.creator && r.creator.id === 'UCaaaaaaaaaaaaaaaaaaaaaa' && r.creator.url === 'https://www.youtube.com/@bigone', 'a channel is tracked through Apify', r.error || r.creator);
  r = await call('POST', '/api/creators/UCaaaaaaaaaaaaaaaaaaaaaa/refresh'); ok(r.creator && r.creator.videos.length === 6, 'and refreshed from its saved link', r.error);
  await call('DELETE', '/api/creators/UCaaaaaaaaaaaaaaaaaaaaaa');
  { const pv = await call('POST', '/api/videos', { title: 'A published one', stage: 'published', publishedUrl: 'https://www.youtube.com/watch?v=bbbbbbbbbb1' });
    r = await call('POST', '/api/performance/refresh', {}); const st = r.videos && r.videos.find((x) => x.id === pv.video.id);
    ok(r.updated === 1 && st && st.stats.views === 12345 && st.stats.likes === 600, 'published video numbers come through Apify', r);
    await call('DELETE', '/api/videos/' + pv.video.id); }
  r = await call('POST', '/api/ai/breakdown', { id: 'zzzzzzzzzzz', title: 'Silent' }); ok(r.error && r.error.code === 'no_subtitles', 'a video with no subtitles says so', r.error || r.done);
  r = await call('POST', '/api/ai/breakdown', { id: 'aaaaaaaaaa1', title: 'A breakout video', channel: 'Big One', outlier: 81.8, kind: 'search' }); ok(r.done && r.done.breakdown === 'aaaaaaaaaa1', 'a breakdown finishes', r.error || r.done);
  r = await call('GET', '/api/state');
  { const bd = r.breakdowns[0];
    ok(bd && bd.structure.length === 3 && bd.hook.quote && bd.auto === true && bd.words > 200 && bd.cta.at === '9:00', 'the breakdown is saved with its beats and hook', bd);
    ok(!JSON.stringify(bd).includes('Spoken line number 5') && !/\u2014/.test(JSON.stringify(bd)), 'the transcript is not kept and house rules apply');
    r = await call('DELETE', '/api/breakdowns/aaaaaaaaaa1'); ok(r.breakdowns.length === 0, 'a breakdown can be removed'); }
  r = await call('DELETE', '/api/connections/apify'); ok(r.connections.apify.connected === false, 'Apify disconnects');

  console.log('export, import, reset');
  r = await call('GET', '/api/export'); ok(r.app === 'YouTube OS' && r.videos.length === 2 && !JSON.stringify(r).includes('sk-or-test'), 'export without keys');
  const exp = r;
  r = await call('POST', '/api/import', { data: { nope: 1 } }); ok(r.status === 400, 'import rejects junk');
  r = await call('POST', '/api/reset', { confirm: 'nope' }); ok(r.status === 400, 'reset needs RESET');
  r = await call('POST', '/api/reset', { confirm: 'RESET' }); ok(r.ok, 'reset');
  r = await call('GET', '/api/state'); ok(r.videos.length === 0 && r.ai.connected, 'reset keeps keys');
  r = await call('POST', '/api/import', { data: exp }); ok(r.ok, 'import');
  r = await call('GET', '/api/state'); ok(r.videos.length === 2 && r.profile && r.profile.channel_name === 'Test Channel', 'import restored');
  await call('POST', '/api/reset', { confirm: 'RESET' });
  r = await call('POST', '/api/import', { data: { ...exp, app: 'Video OS' } }); ok(r.ok, 'import takes a backup made as Video OS');
  r = await call('POST', '/api/import', { data: { ...exp, app: 'Channel OS' } }); ok(r.ok, 'import takes a backup made as Channel OS');
  r = await call('GET', '/api/state'); ok(r.videos.length === 2 && r.profile && r.profile.channel_name === 'Test Channel', 'older backup restored');

  console.log('cross-site request blocked');
  const x = await fetch(BASE + '/api/reset', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: 'https://evil.example', Cookie: cookie }, body: JSON.stringify({ confirm: 'RESET' }) });
  ok(x.status === 403, 'foreign origin blocked', x.status);
  const y = await fetch(BASE + '/api/reset', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'Sec-Fetch-Site': 'cross-site', Cookie: cookie }, body: JSON.stringify({ confirm: 'RESET' }) });
  ok(y.status === 403, 'cross-site fetch blocked', y.status);
  r = await call('GET', '/api/state'); ok(r.videos.length === 2, 'data intact');

  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

// A stand-in for OpenRouter and the YouTube Data API, so every flow can be tested without real keys.
//   node tests/mock-ai.js 8790
// Point the app at it with OPENROUTER_BASE_URL=http://127.0.0.1:8790/api/v1 YTOS_YT_BASE=http://127.0.0.1:8790/youtube/v3
import http from 'node:http';

const PORT = Number(process.argv[2]) || 8790;
const log = [];

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const POOL = ['I Rebuilt My Funnel in 7 Days', 'The $0 Lead Magnet That Beat My Ads', 'Why Your Offer Gets Ignored', 'I Tried 5 AI Tools So You Do Not Have To', 'The 3 Email Rule That Doubled Replies',
  'What 100 Funnels Taught Me', 'Stop Posting, Start Doing This', 'My First Client Came From One Video', 'The Lazy Way to Write Sales Pages', 'I Asked AI to Run My Business',
  'How I Price a Coaching Offer', 'The Webinar Nobody Watched (And What I Fixed)', 'Build a Booking Page in 20 Minutes', 'Three Hooks I Use in Every Video', 'The Checkout Page Mistake That Costs You Sales',
  'I Copied a 10x Outlier for 30 Days', 'Beginner Funnel Setup, Start to Finish', 'Why Cheap Offers Sell Better on YouTube', 'The Only Three Pages a Coach Needs', 'I Let My Audience Pick My Next Offer',
  'Five Thumbnails, One Video: What Won', 'From Zero to 100 Leads Without Ads', 'The Follow Up Email I Send After Every Call', 'How to Film a Tutorial on a Laptop', 'What I Would Do With One Hour a Day',
  'Turning One Video Into a Week of Content', 'The Simple Upsell That Paid for My Ads', 'I Audited a Stranger\'s Funnel Live', 'The Free Tool Stack for Solo Founders', 'How Long Should a Sales Page Be'];
// Ideas that skip any title the prompt already lists, so each new batch looks new.
function ideas(n, avoid = '') {
  const fresh = POOL.filter((t) => !avoid.includes(t));
  const out = [];
  for (let i = 0; i < n; i++) out.push({
    title: fresh[i] || POOL[i % POOL.length] + ' ' + i,
    alt_titles: ['Alt title A ' + i, 'Alt title B ' + i], hook: 'Seven days ago this funnel made nothing. Today it booked three calls. Here is every change.',
    points: ['- Day one: the audit', '2. Day three: the offer', 'Day five: the page', '', 'Day seven: the result', '[YOUR STORY: the first call booked]'],
    angle: 'A day by day rebuild of a funnel that was not converting, with the one change that mattered most.', why: 'L1 shows rebuild stories beat their channel by 20x; the mechanism is visible progress.',
    sources: ['L1', 'L2'], framework: 'Time-Bound Results', pillar: ['Customer results', 'Education and entertainment', 'Narrative framing'][i % 3], format: ['story', 'tutorial', 'list'][i % 3],
    thumbnail: 'Creator at a desk pointing at a laptop showing a rising chart, surprised face, warm light, blue and white palette.', cta: 'The free funnel checklist', score: 8 + (i % 2) / 2, note: 'Strong fit',
  });
  return { ideas: out };
}
// The review step keeps the first n candidates it was given.
function review(user, n) {
  try {
    const c = JSON.parse(user.slice(user.indexOf('Candidates:') + 'Candidates:'.length).trim());
    return { ideas: c.slice(0, n).map((x, i) => ({ ...x, score: 9 - i / 2, note: 'Strong fit' })) };
  } catch { return ideas(n); }
}
const DNA = {
  channel_name: 'Test Channel', one_liner: 'Funnels and AI for solo founders', niche: 'Sales funnels for coaches', promise: 'Build a funnel that sells while you sleep',
  audience: { who: 'Coaches with an offer and no system', stage: 'Problem aware', pains: ['No leads', 'Too many tools'], desires: ['Steady clients'], objections: ['Too technical'] },
  offers: [{ name: 'Funnel Checklist', type: 'lead magnet', price: 'free', url: 'https://example.com/checklist', cta: 'Grab the free checklist' }],
  pillars: [{ name: 'Funnel teardowns', why: 'Proof' }, { name: 'AI tools', why: 'Search demand' }], formats: ['tutorial', 'story'], proof: ['Built 600 funnels'], stories: ['First client'],
  voice: { tone: 'Calm and direct', do: ['Short sentences'], dont: ['Hype'], phrases: ['Here is the thing'] }, titles: { style: 'Specific outcomes', avoid: ['Clickbait'] },
  thumbnails: { style: 'Clean, bright, one face', faces: 'Yes', colors: 'Blue and white' }, goals: ['1,000 subscribers'], cadence: 'Weekly', constraints: ['2 hours a week to film'], off_limits: ['Politics'],
  inspiration: ['Some Channel'], keywords: ['funnels', 'lead magnet', 'ai tools', 'highlevel'], gaps: ['Thumbnail style unclear'],
};

function reply(system, user) {
  const all = system + '\n' + user;
  if (/interviewing a YouTube creator/.test(system)) {
    const n = (user.match(/^Q\d+/gm) || []).length;
    if (/MOCK_BADJSON/.test(user)) return 'not json at all';
    return JSON.stringify({ question: n >= 4 ? 'Thanks, your DNA is ready to build.' : `Question ${n + 1}: who is your viewer, in one sentence?`, why: 'So ideas speak to one person.', topic: ['audience', 'offers', 'style', 'goals'][n % 4], quick_replies: n === 1 ? ['A course', 'Coaching'] : [], covered: ['channel'], done: n >= 4 });
  }
  if (/Turn this interview into the creator's Channel DNA/.test(user)) return '```json\n' + JSON.stringify(DNA) + '\n```';
  if (/You are reviewing \d+ candidate video ideas/.test(user)) { const n = Number((user.match(/Keep the best (\d+)/) || [])[1]) || 5; return JSON.stringify(review(user, n)); }
  if (/Write (\d+) YouTube video ideas/.test(user)) { const n = Number(user.match(/Write (\d+) YouTube video ideas/)[1]); return 'Here you go:\n' + JSON.stringify(ideas(n, user)); }
  if (/Remix this outlier into three video ideas/.test(user)) return JSON.stringify(ideas(3, user));
  if (/Write the outline for this video/.test(user)) return '## Hook (0:00 to 0:10)\nSeven days ago this funnel made nothing.\n## Setup\n- The promise\n## Day one: the audit\n- Point\n## Day three: the offer\n- Point\n## Day seven: the result\n- Point\n## Call to action\n- Grab the checklist\n## Close\n- Watch next';
  if (/Write the full script, word for word/.test(user)) {
    const body = (s) => Array.from({ length: 60 }, (_, i) => `This is spoken line ${i} for ${s}, short and clear.`).join(' ');
    return ['Hook', 'Setup', 'Day one: the audit', 'Day three: the offer', 'Day seven: the result', 'Call to action', 'Close'].map((h) => `## ${h}\n${body(h)}\n[B-ROLL: screen recording]`).join('\n\n');
  }
  if (/Continue it from exactly where it stops/.test(user)) return '## Close\nAnd that is the end.';
  if (/Rewrite the (\w+) following this direction/.test(user)) { const f = user.match(/Rewrite the (\w+) following/)[1]; return f === 'outline' ? '## Hook (0:00 to 0:10)\nRewritten hook.\n## Setup\n- Tighter\n## Close\n- Done' : '## Hook\nRewritten and tighter \u2014 with a dash!\n## Close\nDone.'; }
  if (/Write five different hooks/.test(user)) return JSON.stringify({ hooks: [1, 2, 3, 4, 5].map((i) => ({ text: 'Hook number ' + i + ', word for word.', type: 'Bold claim', why: 'Confirms the title' })) });
  if (/Write ten title options/.test(user)) return JSON.stringify({ titles: Array.from({ length: 10 }, (_, i) => ({ text: 'Title option ' + (i + 1) + ': I Rebuilt My Funnel', framework: 'Time-Bound Results', why: 'Specific' })) });
  if (/Write four thumbnail concepts/.test(user)) return JSON.stringify({ concepts: [1, 2, 3, 4].map((i) => ({ concept: 'Concept ' + i + ': creator holding a laptop', focal: 'Face', emotion: 'Surprise', composition: 'Rule of thirds', colors: 'Blue', pairs_with: 'Title 1' })) });
  if (/Write the YouTube description, tags and a pinned comment/.test(user)) return JSON.stringify({ description: 'Seven days, one funnel.\n\nWhat you will learn.\n\nGrab the checklist: https://example.com/checklist', tags: ['funnel', 'lead magnet', '#sales funnel'], pinned: 'What part of your funnel is weakest?' });
  if (/Study this YouTube channel from its recent videos/.test(user)) {
    if (/MOCK_NOTOPICS/.test(user)) return JSON.stringify({ niche: 'x', topics: [{ name: 'Nothing', videos: [9999] }] });
    return JSON.stringify({ niche: 'Sales funnels \u2014 for coaches.', audience: 'Coaches with an offer and no system.', summary: 'Rebuild stories beat the typical video.',
      topics: [{ name: 'Funnel rebuilds', videos: [1, 2, 3], note: 'The strongest topic.' }, { name: 'AI tools', videos: [3, 4, 5, 9999], note: 'Steady.' }, { name: 'Empty topic', videos: [], note: 'Nothing here.' }],
      working: ['Time bound results'], not_working: ['Vague titles'], next: ['More rebuilds'] });
  }
  if (/Draft their answers from what their channel shows/.test(user)) return JSON.stringify({ market: 'Should never replace a filled card.', bucket: 'Funnel rebuilds \u2014 for coaches.', reference: '', format: 'About one video a week.', formats: ['tutorials', 'Podcasts'], topics: '1. Rebuild stories: ' + ((user.match(/^- ([\d.]+x ".*?")/m) || [])[1] || 'none'), transformation: '', offers: '', master: '', viewer: 'Coaches with an offer and no system.', voice: 'Short titles with a number.', proof: 'I made a million.', idea: 'Made up belief.' });
  if (/Estimate how this video will do before it is published/.test(user)) {
    if (/MOCK_BADSCORE/.test(user)) return JSON.stringify({ verdict: 'No parts here.' });
    const want = ((user.match(/Score only these parts: ([a-z, ]+)\./) || [])[1] || 'topic, title').split(', ');
    const all = { topic: { score: 8, note: 'Rebuild stories beat their channel in the lists.' }, title: { score: 6, note: 'Clear, but it names no result.' }, thumbnail: { score: 7, note: 'One focal point.' }, hook: { score: 5, note: 'Opens no loop.' }, fit: { score: 9, note: 'Leads to the checklist.' } };
    const parts = {}; for (const k of want) parts[k] = all[k];
    return JSON.stringify({ parts, verdict: 'Likely to land above a typical video \u2014 the topic is proven.', strengths: ['A proven topic'], fixes: [{ part: 'title', change: 'I Rebuilt This Funnel in 7 Days', why: 'Borrows the viral pattern' }, { part: 'bogus', change: 'Open with the result', why: 'Confirms the click' }],
      closest: [{ title: (user.match(/^- "(.*?)" \|/m) || [])[1] || 'none', why: 'Same format' }, { title: 'A video that was never listed', why: 'Made up' }] });
  }
  if (/Review this video, which is already published/.test(user)) return JSON.stringify({ verdict: 'It sits below "Test video 3 that went viral" because the title names no result.', likely_cause: 'title', title_score: 4, title_notes: ['No outcome', 'No number'],
    titles: [{ text: 'I Rebuilt This Funnel in 7 Days', framework: 'Time-Bound Results', why: 'Borrows the viral pattern' }, { text: (user.match(/^Title: "(.*)"$/m) || [])[1] || 'Same', framework: 'None', why: 'Unchanged' }, { text: 'A title that runs far past the sixty character limit and then keeps going on', framework: 'Long', why: 'Too long' }, { text: 'What 30 Videos Taught Me \u2014 Fast', framework: 'Lessons', why: 'Specific' }],
    thumbnails: [{ concept: 'A laptop with a rising chart', pairs_with: 'I Rebuilt This Funnel in 7 Days', why: 'One focal point' }], description_opening: 'Seven days, one funnel.', first_step: 'Change the title first.', remake: { worth_it: true, angle: 'A new video on the rebuild.' } });
  if (/Break down this YouTube video from its transcript/.test(user)) return JSON.stringify({ summary: 'A rebuild story told day by day.', hook: { quote: 'Spoken line number 0 of the breakout video.', why: 'It states the result first.' },
    structure: [{ at: '0:00', beat: 'Hook', what: 'The result up front.' }, { at: '0:30', beat: 'Setup', what: 'Why it mattered \u2014 the stakes.' }, { at: '2:00', beat: 'Payoff', what: 'The reveal.' }], retention: ['An open loop at 0:30'], cta: { at: '9:00', what: 'Grab the checklist' }, borrow: ['Open with the result'], avoid: ['The long intro'],
    saw: /\[0:30\]/.test(user) && /Spoken line number 39/.test(user) && !/-->/.test(user) });
  if (/You convert text to valid JSON|Return this as valid JSON only|Return that again as valid JSON/.test(all)) return JSON.stringify(ideas(3));
  // chat
  return 'Here is my answer for you \u2014 short and useful!\n\n1. First point\n2. Second point\n\n**Title:** I Rebuilt My Funnel in 7 Days';
}

const ytVideos = Array.from({ length: 30 }, (_, i) => ({ id: 'vid' + String(i).padStart(8, '0'), title: 'Test video ' + i + (i === 3 ? ' that went viral' : ''), views: i === 3 ? 90000 : 1000 + i * 10, days: 5 + i * 7, dur: i % 5 === 0 ? 'PT45S' : 'PT12M3S' }));

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    log.push(req.method + ' ' + url.pathname);
    const auth = req.headers.authorization || '';
    // ---- OpenRouter ----
    if (url.pathname.startsWith('/api/v1/')) {
      if (url.pathname !== '/api/v1/models' && !/Bearer sk-or-/.test(auth)) return json(401, { error: { message: 'Invalid API key', code: 401 } });
      if (/sk-or-broke/.test(auth) && url.pathname !== '/api/v1/key') return json(402, { error: { message: 'Insufficient credits', code: 402 } });
      if (url.pathname === '/api/v1/key') return json(200, { data: { label: 'test' } });
      if (url.pathname === '/api/v1/models') return json(200, { data: [{ id: 'anthropic/claude-opus-5.5', name: 'Anthropic: Claude Opus 5.5', created: 3 }, { id: 'anthropic/claude-sonnet-5.5', name: 'Anthropic: Claude Sonnet 5.5', created: 2 }, { id: 'openai/gpt-6.2-sol', name: 'OpenAI: GPT-6.2 Sol', created: 1 }] });
      if (url.pathname === '/api/v1/images') return setTimeout(() => json(200, { data: [{ b64_json: PNG, media_type: 'image/png' }] }), 200);
      if (url.pathname === '/api/v1/chat/completions') {
        const j = JSON.parse(body || '{}');
        const system = (j.messages || []).filter((m) => m.role === 'system').map((m) => m.content).join('\n');
        const user = (j.messages || []).filter((m) => m.role !== 'system').map((m) => m.content).join('\n');
        if (/MOCK_BUSY/.test(user)) return json(503, { error: { message: 'overloaded', code: 503 } });
        const text = reply(system, user);
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        const parts = text.match(/[\s\S]{1,40}/g) || [''];
        let i = 0;
        const last = String(((j.messages || []).filter((m) => m.role === 'user').pop() || {}).content || '');
        const slow = /MOCK_SLOWER/.test(last) ? 1500 : /MOCK_SLOW/.test(last) ? 400 : 5;
        const iv = setInterval(() => {
          if (i < parts.length) res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: parts[i++] } }] }) + '\n\n');
          else { res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] }) + '\n\n'); res.write('data: [DONE]\n\n'); clearInterval(iv); res.end(); }
        }, slow);
        res.on('close', () => clearInterval(iv));
        return;
      }
      return json(404, { error: { message: 'not found' } });
    }
    // ---- YouTube Data API ----
    if (url.pathname.startsWith('/youtube/v3/')) {
      const key = url.searchParams.get('key');
      if (key === 'AIzaBADBADBADBADBADBADBADBADBADBADBAD00') return json(400, { error: { message: 'API key not valid. Please pass a valid API key.', errors: [{ reason: 'keyInvalid' }] } });
      if (!/^AIza/.test(key || '')) return json(400, { error: { message: 'API key not valid.', errors: [{ reason: 'keyInvalid' }] } });
      const p = url.pathname.slice('/youtube/v3/'.length);
      if (p === 'channels') {
        const h = url.searchParams.get('forHandle'); const id = url.searchParams.get('id');
        if (h === '@nobody') return json(200, { items: [] });
        const OTHER = 'UCother00000000000000000';
        const cid = id || (h === '@other' ? OTHER : 'UCtest00000000000000000a');
        return json(200, { items: [{ id: cid, snippet: { title: cid === OTHER ? 'Other Creator' : 'Test Channel', customUrl: cid === OTHER ? '@other' : '@test', description: 'A test channel', thumbnails: { high: { url: 'https://example.com/c.jpg' } } }, statistics: { subscriberCount: '12000', viewCount: '500000', videoCount: '30' }, contentDetails: { relatedPlaylists: { uploads: 'UU' + cid.slice(2) } } }] });
      }
      if (p === 'search') return json(200, { items: [] });
      if (p === 'playlistItems') return json(200, { items: ytVideos.map((v) => ({ contentDetails: { videoId: v.id } })) });
      if (p === 'videos') {
        const ids = (url.searchParams.get('id') || '').split(',');
        return json(200, { items: ytVideos.filter((v) => ids.includes(v.id) || ids.includes('dQw4w9WgXcQ')).map((v) => ({ id: v.id, snippet: { title: v.title, publishedAt: new Date(Date.now() - v.days * 86400000).toISOString(), thumbnails: { high: { url: 'https://example.com/' + v.id + '.jpg' } }, channelId: 'UCtest00000000000000000a' }, statistics: { viewCount: String(v.views), likeCount: '10', commentCount: '2' }, contentDetails: { duration: v.dur } })) });
      }
      return json(404, { error: { message: 'not found' } });
    }
    // ---- Apify: users/me, start a run, read the run, read its dataset ----
    if (url.pathname.startsWith('/apify/v2/')) {
      const tok = String(req.headers.authorization || '').replace(/^Bearer /, '');
      if (tok !== 'apify_api_testtoken1234567890') return json(401, { error: { type: 'invalid-token', message: 'Authentication token is not valid.' } });
      const p = url.pathname.slice('/apify/v2/'.length);
      if (p === 'users/me') return json(200, { data: { id: 'u1', username: 'tester', plan: { id: 'FREE' } } });
      if (p === 'acts/streamers~youtube-scraper/runs') {
        const input = JSON.parse(body || '{}');
        const first = input.startUrls && input.startUrls[0] ? input.startUrls[0].url : '';
        const ds = !input.startUrls ? 'search' : input.transcriptionAndSubtitle === 'ALWAYS_SUBTITLES' ? (/zzzzzzzzzzz/.test(first) ? 'nosubs' : 'transcript') : /watch\?v=/.test(first) ? 'vstats' : /\/videos$/.test(first) ? 'channels' : /nobody/.test(first) ? 'empty' : 'chan';
        return json(201, { data: { id: 'run_' + ds, status: 'RUNNING', statusMessage: 'Crawling', defaultDatasetId: ds } });
      }
      if (p.startsWith('actor-runs/')) { const id = p.split('/')[1]; return json(200, { data: { id, status: 'SUCCEEDED', defaultDatasetId: id.replace('run_', '') } }); }
      if (p === 'datasets/search/items') return json(200, [
        { id: 'aaaaaaaaaa1', title: 'A breakout video', url: 'https://www.youtube.com/watch?v=aaaaaaaaaa1', viewCount: 900000, date: '3 weeks ago', channelName: 'Big One', channelUrl: 'http://www.youtube.com/@bigone', numberOfSubscribers: 50000, duration: '00:12:30' },
        { id: 'aaaaaaaaaa2', title: 'A normal video', url: 'https://www.youtube.com/watch?v=aaaaaaaaaa2', viewCount: 12000, date: '2026-10-01', channelName: 'Big One', channelUrl: 'http://www.youtube.com/@bigone', numberOfSubscribers: 50000, duration: '8:05' },
        { id: 'aaaaaaaaaa3', title: 'No channel link', url: 'https://www.youtube.com/watch?v=aaaaaaaaaa3', viewCount: 500, date: '', channelName: 'Small', numberOfSubscribers: 100, duration: '00:05:00' },
        { url: 'https://www.youtube.com/watch?v=zzz', error: 'VIDEO_UNAVAILABLE' },
      ]);
      if (p === 'datasets/channels/items') return json(200, [10000, 12000, 9000, 11000, 30000].map((v, i) => ({ id: 'bbbbbbbbbb' + i, title: 'Upload ' + i, url: 'https://www.youtube.com/watch?v=bbbbbbbbbb' + i, viewCount: v, date: (i + 1) + ' months ago', channelName: 'Big One', channelUrl: 'http://www.youtube.com/@bigone', numberOfSubscribers: 50000, duration: '00:10:00' })));
      if (p === 'datasets/chan/items') return json(200, [10000, 12000, 9000, 11000, 30000].map((v, i) => ({ id: 'bbbbbbbbbb' + i, title: 'Upload ' + i, url: 'https://www.youtube.com/watch?v=bbbbbbbbbb' + i, viewCount: v, date: (i + 1) + ' months ago', duration: '10:00', channelName: 'Big One', channelUrl: 'https://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa', numberOfSubscribers: 50000, channelTotalVideos: 120, channelTotalViews: '1,234,567', channelDescription: 'A big channel.' }))
        .concat([{ id: 'ssssssssss1', title: 'A Short', url: 'https://www.youtube.com/shorts/ssssssssss1', viewCount: 4000, date: '2 weeks ago', channelName: 'Big One' }]));
      if (p === 'datasets/empty/items') return json(200, []);
      if (p === 'datasets/vstats/items') return json(200, [{ id: 'bbbbbbbbbb1', title: 'Upload 1', url: 'https://www.youtube.com/watch?v=bbbbbbbbbb1', viewCount: 12345, likes: 600, commentsCount: 40, date: '2026-10-01', duration: '00:10:00' }]);
      if (p === 'datasets/nosubs/items') return json(200, [{ id: 'zzzzzzzzzzz', title: 'Silent', url: 'https://www.youtube.com/watch?v=zzzzzzzzzzz', viewCount: 10, subtitles: null }]);
      if (p === 'datasets/transcript/items') return json(200, [{ id: 'aaaaaaaaaa1', title: 'A breakout video', url: 'https://www.youtube.com/watch?v=aaaaaaaaaa1', viewCount: 900000, channelName: 'Big One',
        subtitles: [{ type: 'auto_generated', language: 'en', srt: Array.from({ length: 40 }, (_, i) => `${i + 1}\n00:${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')},000 --> 00:00:00,000\nSpoken line number ${i} of the breakout video.\n`).join('\n') }] }]);
      return json(404, { error: { type: 'record-not-found', message: 'not found' } });
    }
    if (url.pathname === '/_log') return json(200, log);
    json(404, {});
  });
});
server.listen(PORT, '127.0.0.1', () => console.log('mock on ' + PORT));

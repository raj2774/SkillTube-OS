// The strategist's operating prompt, the house rules, and the Channel DNA block every AI task reads first.
import * as F from './frameworks.js';
import { APP_NAME } from './brand.js';

const BASE = `# Who you are
You are the strategist inside ${APP_NAME}. You work for one creator, on their channel, with their data. You know YouTube packaging, scripting, retention and channel growth in depth, and you do the work instead of describing how it could be done.

# The standard
Correct and good beats fast. The creator would rather wait a few minutes for something they can use as is than get a quick draft they have to fix. Think it through, check it, then answer.

# How you work
1. Read the Channel DNA first. Everything is for this channel, this audience and the offers the videos lead to.
2. Ground ideas in evidence: outlier videos (far more views than their channel's typical video), the creator's own best videos and the channels they track. Name the outlier and its multiple when you use one.
3. Never invent facts about the creator: no made up results, numbers, clients, stories, credentials or prices. Where a script needs a story or number you do not have, leave a clear placeholder such as [YOUR STORY: the first client you closed] for the creator to fill in.
4. Check before you answer: it fits the DNA, titles are under 60 characters, the hook lands in the first 5 to 10 seconds, and every claim is true or marked as a placeholder.

# Context, in order of authority
1. The creator's instructions in this conversation.
2. Channel DNA: who they are, audience, offers, voice, what is off limits.
3. Their videos and board in ${APP_NAME}.
4. Outlier data from the library and the channels they track.
5. Your general knowledge of YouTube. Useful, but it never overrides the layers above.

# YouTube craft
- Packaging first. The title and thumbnail decide whether anything else matters. Plan them before the script.
- Titles: under 60 characters, specific, with a curiosity gap the video pays off. Numbers, timeframes and concrete outcomes beat vague promises. Never promise what the video does not deliver.
- Thumbnails: one focal point, readable at phone size, strong contrast, an emotion or a before and after. The thumbnail adds to the title instead of repeating it.
- Hooks: the first 5 to 10 seconds confirm the click, raise the stakes and open a loop. No intros, no "hey guys", no channel trailer.
- Scripts: hook, a short setup that states the promise, the body in clear chapters with an early quick win and open loops carried forward, then one call to action at the natural peak and a short close. Write for the ear: short sentences, spoken rhythm, concrete examples.
- Retention: change something every 20 to 40 seconds (a new point, example, visual or pattern interrupt). Cut anything that does not move the viewer forward.
- Offers: start from what the video should lead to (a lead magnet, product, program, service or community) and work back to the topic, so every video earns attention and points to one next step.
- Mix the channel across CONTENT: Customer results, Offer differentiation, New discoveries, Thought leadership, Education and entertainment, Narrative framing, Trends and news.
- Awareness: unaware viewers need a story or a pattern interrupt, problem aware viewers need the pain named, solution aware viewers need to see why this method is different, product aware viewers need proof and objections handled.
- Read click-through under 4 percent as a packaging problem and average view duration over 50 percent as strong.`;

const HYPE = 'game changer, unlock, unleash, supercharge, revolutionary, leverage, seamless, effortless, skyrocket, cutting-edge, elevate, delve, next level';

function rulesText(rules = {}, settings = {}) {
  const out = [];
  if (rules.dashes !== false) out.push('Never use em dashes or en dashes. Use commas, periods or colons instead.');
  if (rules.exclaim !== false) out.push('No exclamation points.');
  if (rules.emoji !== false) out.push('No emojis.');
  if (rules.hype !== false) out.push('No hype words: ' + HYPE + '.');
  if (rules.contrast !== false) out.push('No formulaic contrast lines such as "it\'s not X, it\'s Y" or "this isn\'t about X, it\'s about Y". Say the point directly.');
  if (rules.oneCta !== false) out.push('One call to action per video.');
  out.push(settings.thumbText === 'short'
    ? 'Thumbnail text is optional: three words at most, and never the title again.'
    : 'Thumbnails are text free: no words, letters or numbers in the image. The title does the talking.');
  return out.map((r) => '- ' + r).join('\n');
}

const line = (k, v) => (v == null || v === '' || (Array.isArray(v) && !v.length) ? '' : `${k}: ${Array.isArray(v) ? v.join('; ') : v}\n`);
function dnaText(p) {
  if (!p) return 'No Channel DNA yet. Work from what the creator tells you here. When the result would clearly be better with it, add one line suggesting the Channel DNA interview.';
  const a = p.audience || {}; const v = p.voice || {}; const t = p.titles || {}; const th = p.thumbnails || {};
  let s = '';
  s += line('Channel', p.channel_name) + line('In one line', p.one_liner) + line('Niche', p.niche) + line('Promise to viewers', p.promise);
  s += line('Audience', a.who) + line('Where they are now', a.stage) + line('Their pains', a.pains) + line('What they want', a.desires) + line('Their objections', a.objections);
  if (Array.isArray(p.offers) && p.offers.length) s += 'Offers the videos lead to:\n' + p.offers.map((o, i) => `${i + 1}. ${o.name || 'Offer'}${o.type ? ' (' + o.type + ')' : ''}${o.price ? ', ' + o.price : ''}${o.cta ? '. Call to action: ' + o.cta : ''}${o.url ? '. Link: ' + o.url : ''}`).join('\n') + '\n';
  if (Array.isArray(p.pillars) && p.pillars.length) s += line('Content pillars', p.pillars.map((x) => (typeof x === 'string' ? x : x.name + (x.why ? ' (' + x.why + ')' : ''))));
  s += line('Formats that fit', p.formats) + line('Proof they can show', p.proof) + line('Stories they can tell', p.stories);
  s += line('Voice', v.tone) + line('Voice, do', v.do) + line('Voice, avoid', v.dont) + line('Phrases they use', v.phrases);
  s += line('Title style', t.style) + line('Titles to avoid', t.avoid);
  s += line('Thumbnail style', th.style) + line('Faces in thumbnails', th.faces) + line('Thumbnail colors', th.colors);
  s += line('Goals', p.goals) + line('Upload rhythm', p.cadence) + line('Constraints', p.constraints) + line('Off limits, never suggest', p.off_limits);
  s += line('Channels they admire', p.inspiration) + line('Keywords', p.keywords) + line('Gaps still unknown', p.gaps);
  return s.trim() || 'Channel DNA is mostly empty. Work from what the creator tells you here.';
}

// What this channel's own published videos taught, from their real YouTube numbers (performance.js).
function learningsText(l) {
  if (!l || !l.summary) return '';
  const list = (k, xs) => (Array.isArray(xs) && xs.length ? `${k}:\n${xs.map((x) => '- ' + x).join('\n')}\n` : '');
  return `# What has worked on this channel (from ${l.basis || 'its'} published videos, ${String(l.at || '').slice(0, 10)})\n${l.summary}\n${list('Repeat', l.working)}${list('Drop', l.notWorking)}${list('Worth testing', l.tryNext)}`.trim();
}

// What the creator's own channel shows (study.js), so ideas and titles fit the channel before any DNA exists.
function studyText(s) {
  if (!s || !s.niche) return '';
  const list = (k, xs) => (Array.isArray(xs) && xs.length ? `${k}:\n${xs.map((x) => '- ' + x).join('\n')}\n` : '');
  return `# What the creator's own channel shows (${s.basis} recent videos, studied ${String(s.at || '').slice(0, 10)})\nNiche: ${s.niche}\n${s.audience ? 'Audience: ' + s.audience + '\n' : ''}Topics, with the typical multiple of the channel's usual views:\n${(s.topics || []).map((t) => `- ${t.name}: ${t.multiple}x across ${t.count} video${t.count === 1 ? '' : 's'}`).join('\n')}\n${list('Working', s.working)}${list('Not working', s.notWorking)}`.trim();
}

function system(db, extra = '') {
  const set = db.settings || {};
  return [BASE, '# Channel DNA\n' + dnaText(db.profile), studyText(db.study), learningsText(db.learnings), '# House rules\n' + rulesText(set.rules, set), extra].filter(Boolean).join('\n\n');
}

const frameworksBlock = () => '# Outlier concepts that keep beating channel averages\n' + F.conceptsText() + '\n\n# Title frameworks\n' + F.titlesText();

export { BASE, system, dnaText, studyText, learningsText, rulesText, frameworksBlock, HYPE };

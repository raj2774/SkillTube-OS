// The sample channel in the one-click demo: Solo Stack, a channel about simple AI workflows for freelancers.
// The creator, the channel, its numbers and its board are made up. The outlier videos come from the real library.
export const DAY = 86400000;

export function dayKey(tz, d = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
  catch { return d.toISOString().slice(0, 10); }
}

export const SHOWCASE = 'v_onboard';
export const SHOWCASE_TITLE = 'The 25 minute client onboarding I built with AI';

/* ---------- the creator's answers on the Channel DNA cards ---------- */
export const CARD_ANSWERS = {
  market: `Online business for freelancers and solo consultants. I am the practical one: simple AI workflows that take the admin off your week, with no hype.`,
  bucket: `AI workflows for one-person service businesses: onboarding, follow ups, invoices and proposals.`,
  idea: `Admin is the real ceiling on a solo business. A handful of boring workflows that work beats any new tool.`,
  reference: `Nick Saraev for clear automation walkthroughs, Ben AI for practical Claude workflows, Nate Herk for building in public, and The AI Advantage for fast tool news.`,
  format: `One long screen tutorial a week, 8 to 12 minutes, plus two Shorts. I film on Tuesdays and have about 8 hours a week for the channel.`,
  topics: `1. Client onboarding and follow ups\n2. The AI tools I use every day\n3. Running a solo business in four days a week\n4. Workflow failures and what I fixed`,
  transformation: `From doing onboarding, invoices and follow ups by hand at night, to a four day week where the workflows carry the admin and no client gets dropped.`,
  offers: `Free: the Starter Kit with my five starter workflows, at example.com/starter-kit.\nPaid: Workflow Weekend, a two day course where you build your whole client system, about $199, at example.com/workflow-weekend.`,
  master: `How I run 6 clients in 4 days: the whole client system from first email to final invoice. Every other video points to it.`,
  viewer: `Someone like Maya: a freelance brand designer three years in, fully booked, doing the admin by hand at night. She tried ChatGPT twice, got bland emails and gave up.`,
  proof: `Onboarding went from about two hours to 25 minutes per client. I run six retainer clients in a four day week. I cancelled five subscriptions after two workflows replaced them. I also show the failures: my first invoice automation sent the same invoice four times.`,
  voice: `Calm and practical, a bit dry. I say "here is the boring version that works" and "copy this exactly". I never say insane or game changer, and I make no income claims.`,
};
export const CARD_FORMATS = ['Tutorials', 'How to', 'Shorts'];

/* ---------- the Channel DNA ---------- */
const PROFILE = {
  channel_name: 'Solo Stack',
  one_liner: 'Simple AI workflows that give freelancers and one-person businesses their week back.',
  niche: 'AI workflows and automation for freelancers, consultants and one-person service businesses.',
  promise: 'Each video hands you one workflow you can set up the same day, with the prompts and settings on screen.',
  audience: {
    who: 'Freelancers and solo consultants, two to five years in, who sell a service like design, copywriting, bookkeeping or coaching. Good at the work, buried in the admin around it.',
    stage: 'Fully booked or close to it, doing every admin task by hand, curious about AI and unsure where to start.',
    pains: ['Client admin eats one or two days a week', 'Onboarding a new client takes hours of copy and paste', 'Tried AI tools and got generic output', 'Too many subscriptions that each do one small thing', 'Follow ups slip when the week gets busy'],
    desires: ['A four day week without losing clients', 'Systems that run the same way every time', 'Room for one more retainer client', 'Tools they understand and can fix themselves'],
    objections: ['I am not technical', 'AI will make my work sound generic', 'I do not have time to set this up', 'My clients will notice'],
  },
  offers: [
    { name: 'Solo Stack Starter Kit', type: 'Free download', price: 'Free', url: 'https://example.com/starter-kit', cta: 'Grab the free Starter Kit with my five starter workflows and the prompts behind them.' },
    { name: 'Workflow Weekend', type: 'Course', price: 'About $199', url: 'https://example.com/workflow-weekend', cta: 'Join Workflow Weekend and build your whole client system in two days.' },
  ],
  pillars: [
    { name: 'Workflow builds', why: 'Step by step builds viewers copy the same day. They bring the most saves and Starter Kit downloads.' },
    { name: 'Tool tests', why: 'Honest tests of new AI tools on real client work, so viewers know what is worth paying for.' },
    { name: 'Behind the business', why: 'How six clients fit into four days. Builds trust and leads to Workflow Weekend.' },
    { name: 'Content systems', why: 'How a solo business makes content without a team. Brings in freelancers who also post.' },
  ],
  formats: ['Tutorial / how-to', 'Tool test', 'Before and after', 'Behind the scenes', 'List of workflows'],
  proof: ['Client onboarding went from about 2 hours to 25 minutes per client', 'Runs 6 retainer clients in a 4 day week', 'Cancelled 5 subscriptions after two workflows replaced them', 'Follow ups now go out the same day, every time'],
  stories: ['My first invoice automation sent a client the same invoice four times in one morning', 'My first AI workflow archived a signed contract before I had read it', 'The week I almost quit freelancing because admin ate every evening'],
  voice: {
    tone: 'Calm, practical and a little dry. Like a friend who has done it and shares their screen.',
    do: ['Show the real screen and the real prompt', 'Give numbers from my own week', 'Name the mistakes I made', 'Keep steps small enough to copy'],
    dont: ['Hype words like insane or game changer', 'Income claims', 'Talking down to beginners', 'Long intros before the first step'],
    phrases: ['Here is the boring version that works', 'Copy this exactly', 'Set it up once, then forget it', 'This is the part that breaks'],
  },
  titles: { style: 'Plain promises with a number or a time, under 60 characters. The curiosity comes from the result itself.', avoid: ['ALL CAPS words', 'Insane, crazy, secret', 'Questions with an obvious answer', 'Fake urgency'] },
  thumbnails: { style: 'Bright desk scenes with one object that tells the story, warm light and lots of empty space. No text.', faces: 'My face in about half of them, relaxed and looking at the object, never shocked.', colors: 'Warm wood, white and one orange or teal accent' },
  goals: ['Reach 10,000 subscribers in the next 90 days', 'Get 300 Starter Kit downloads a month', 'Fill the next Workflow Weekend from YouTube'],
  cadence: 'One long video a week, plus two Shorts',
  constraints: ['About 8 hours a week for the channel', 'One camera and a screen recorder', 'Films on Tuesdays only'],
  off_limits: ['Income claims or screenshots of earnings', 'Crypto and trading', 'Client names or client results without permission'],
  inspiration: ['Nick Saraev for clear automation walkthroughs', 'Ben AI for practical Claude workflows', 'Nate Herk for building in public', 'The AI Advantage for fast tool news'],
  keywords: ['AI for freelancers', 'client onboarding', 'AI workflow', 'Claude for business', 'ChatGPT for freelancers', 'automation for solopreneurs', 'one person business', 'freelance systems', 'AI email replies', 'client follow up', 'four day work week', 'Notion for freelancers', 'AI proposal writing', 'solo business tools'],
  gaps: ['No settled thumbnail look for the Tool tests pillar yet', 'No video yet that walks through a Workflow Weekend result'],
};

/* ---------- ideas ---------- */
// [library id, idea]. Today's batch first, best score last so the ranking has work to do.
const TODAY = [
  ['TePQevG_Dgc', {
    title: 'Starting a solo business again: my 30 day AI plan', score: 8.6,
    alt_titles: ['If I lost every client tomorrow, I would do this', 'My 30 day plan to rebuild a one-person business'],
    hook: 'If I lost every client tomorrow, this is the 30 day plan I would follow, with the four AI workflows I would set up first.',
    angle: 'A day by day restart plan for a freelancer starting from zero, built only from workflows already on the channel. Week one is offers and outreach, week two onboarding, week three content, week four follow ups.',
    points: ['Why I would start with one offer, not three', 'Week one: the offer and 20 outreach messages a day', 'The outreach workflow that finds and drafts for me', 'Week two: onboarding the first client in 25 minutes', 'Week three: one video a week from client work', 'Week four: follow ups that run without me', '[YOUR STORY: how long your real first client took]', 'The checklist to copy, in the Starter Kit'],
    why: "Sabrina Ramonov's 30 day start over video pulled 8.9x her usual views. Every viewer pictures their own fresh start, and your workflow library fills each week with proof.",
    framework: 'Start over / year framework', pillar: 'Narrative framing', format: 'Start over plan',
    thumbnail: 'A clean desk at sunrise with an empty paper calendar and one coffee cup, a single day circled in orange. No text.',
    cta: 'Workflow Weekend', note: 'Strong outlier pattern and a direct path to Workflow Weekend.',
  }],
  ['f_CC5GRbiYA', {
    title: "Claude's new small business skills, tested on client work", score: 7.9,
    alt_titles: ["I gave Claude's small business skills a real client week", 'Claude for small business: what worked on real clients'],
    hook: 'Anthropic just shipped 44 skills for small businesses. I ran six of them on a real client week to see which ones I would keep.',
    angle: 'A tool test on real client tasks: onboarding emails, invoices, a proposal, meeting notes, a content plan and a support reply. Score each one, keep two, drop the rest.',
    points: ['What the 44 skills are, in 30 seconds', 'The six I tested, and the client week I used', 'Onboarding emails: kept', 'Invoices and the proposal: close, with one fix', 'Meeting notes, content plan, support reply: the scores', 'The two I kept and why', 'What I would still not hand to AI'],
    why: "Ben AI's video on the same release hit 4x. News plus a real test answers the question your viewers have: is it worth turning on for a one-person business?",
    framework: 'AI agent runs a business function', pillar: 'Trends and news', format: 'Tool test',
    thumbnail: 'A laptop on a desk with six sticky notes in a row along the screen edge, two of them ticked in teal. No text.',
    cta: 'Solo Stack Starter Kit', note: 'Timely, and it fits the Tool tests pillar.',
  }],
  ['DByAR5Su1Yw', {
    title: 'I asked AI to improve my proposal 50 times', score: 8.2,
    alt_titles: ['I told AI to make my proposal better 50 times', 'What happens when AI rewrites a proposal 50 times'],
    hook: 'I gave AI one real proposal and told it to make it better, 50 times in a row. Somewhere around round 20 it started losing me the client.',
    angle: 'An experiment with a real proposal. Show rounds 1, 5, 10, 20 and 50, mark where it peaked, and end with the three prompt rules that keep it at its best.',
    points: ['The proposal and the one prompt I repeated', 'Round 1 against round 5: the easy wins', 'Round 10: where it peaked', 'Round 20: the tone starts to drift', 'Round 50: longer, vaguer and off brand', 'The three prompt rules that hold it at its best', 'The final version I sent'],
    why: "Nate Herk's 100 rounds of make it better pulled 5.6x his usual views. The experiment is fun to watch, and proposals tie it to work your viewers get paid for.",
    framework: 'Extreme experiment', pillar: 'Education and entertainment', format: 'Experiment',
    thumbnail: 'A tall stack of printed proposals on a desk, the top page covered in red pen marks, one clean page beside it. No text.',
    cta: 'Solo Stack Starter Kit', note: 'Clear curiosity gap with a practical payoff.',
  }],
  ['638GQZ9UZ4w', {
    title: 'What I would learn before any automation tool', score: 7.4,
    alt_titles: ['Learn this before you buy one more automation tool', 'The skill I would learn before any AI tool'],
    hook: 'Before you buy one more automation tool, learn the one skill behind every workflow of mine that still runs.',
    angle: 'The case for writing a process down before automating it. Walk through one messy client process, map it on paper, then show how the automation became a 10 minute job.',
    points: ['The tool I bought that fixed nothing', 'One messy client process, as it really ran', 'Mapping it on paper in ten minutes', 'The two steps that did not need to exist', 'Building the automation from the map', 'From two hours to a ten minute job', 'The one page template to copy'],
    why: "Nick Saraev's what I would learn instead video reached 4.6x. Contrarian advice from someone who builds automations earns trust, and it leads straight to Workflow Weekend.",
    framework: "Contrarian 'instead of'", pillar: 'Thought leadership', format: 'Talking head with screen',
    thumbnail: 'A hand drawing a simple flowchart on paper next to a closed laptop, warm desk light. No text.',
    cta: 'Workflow Weekend', note: 'Answers the I am not technical objection.',
  }],
  ['WfSiryTVDiY', {
    title: '12 ways I use AI to run a one-person business', score: 9.1,
    alt_titles: ['12 AI workflows that run my one-person business', 'The 12 ways AI saves me a day a week'],
    hook: 'These 12 workflows save me about a day a week. Number seven is the one my clients notice.',
    angle: 'A fast list video, about a minute per workflow, each with the real screen: inbox triage, onboarding, invoices, proposals, follow ups, meeting notes and six more.',
    points: ['Inbox triage that sorts before I wake up', 'Client onboarding in 25 minutes', 'Invoices that send themselves', 'Proposals from call notes', 'Follow ups that never slip', 'Meeting notes into tasks', 'Number seven: the one clients notice', 'Five more, one minute each', 'Which three to set up first'],
    why: "Charlie Chang's 12 ways to use ChatGPT hit 22.5x his usual views, the biggest outlier in this batch. A numbered list of real uses suits Workflow builds, your strongest pillar.",
    framework: 'Big-number use-case list', pillar: 'Education and entertainment', format: 'List of workflows',
    thumbnail: 'Twelve small index cards laid out in a neat grid on a wooden desk, one card lifted and lit. No text.',
    cta: 'Solo Stack Starter Kit', note: 'Biggest outlier, easy to film from workflows you already run.',
  }],
];
const EARLIER = [
  ['3wCkFtIz88g', 'saved', '', {
    title: 'How I use AI in a normal client week', score: 7.8,
    alt_titles: ['A normal client week with AI, start to finish', 'Every AI tool I touched in one client week'],
    hook: 'This is every time I used AI in one normal client week, from Monday inbox to Thursday invoices.',
    angle: 'A screen diary of one real week: what AI did, what it got wrong, and the time each workflow saved.',
    why: "Nick Saraev's how I actually use AI video pulled 5.5x. Insider workflow reveals let viewers copy a real week.",
    framework: 'Insider workflow reveal', pillar: 'Thought leadership', format: 'Behind the scenes',
    thumbnail: 'A desk calendar with Monday to Thursday filled with small colored notes, Friday empty and lit by the window. No text.',
    cta: 'Workflow Weekend',
  }],
  ['Jr-jyTL2MYI', 'saved', '', {
    title: 'Steal my 5 prompts for client emails', score: 7.1,
    alt_titles: ['The 5 client email prompts I use every week', 'Copy my client email prompts'],
    hook: 'These five prompts write about 80 percent of my client emails. Copy them exactly.',
    angle: 'Five prompts for the emails freelancers write most: welcome, update, late payment, scope change and goodbye.',
    why: "Ben AI's paste this into Claude video reached 2.8x. Copy this formats save well and point to the Starter Kit.",
    framework: 'Steal this / copy these', pillar: 'Education and entertainment', format: 'Tutorial / how-to',
    thumbnail: 'Five envelopes fanned out on a desk, one open with a folded letter. No text.',
    cta: 'Solo Stack Starter Kit',
  }],
  ['8c6JZ18W0Bo', 'saved', '', {
    title: 'The 5 minute AI automation course for freelancers', score: 7.6,
    alt_titles: ['Learn AI automation in 5 minutes', 'Everything a freelancer needs to know about automation'],
    hook: 'This is everything I wish I knew before my first automation, in five minutes.',
    angle: 'A compressed course: triggers, steps, a human check and testing on a sample client.',
    why: "Nick Saraev's shortest course video pulled 2.7x. Compressed expertise suits beginners who think they are not technical.",
    framework: 'Compressed expertise', pillar: 'Education and entertainment', format: 'Tutorial / how-to',
    thumbnail: 'A small hourglass on a laptop keyboard, sand halfway through. No text.',
    cta: 'Workflow Weekend',
  }],
  ['TLQLfa7yH4I', 'dismissed', 'Off niche', {
    title: 'I built an AI that watches the stock market for me', score: 6.2,
    alt_titles: ['My AI stock watcher, built in one evening'],
    hook: 'I built an AI that checks the market every morning before I wake up.',
    angle: 'A build tutorial for a market alert workflow.',
    why: "Nate Herk's stock trader tutorial reached 4.1x.",
    framework: 'Tutorial / how-to', pillar: 'New discoveries', format: 'Tutorial / how-to',
    thumbnail: 'A phone on a nightstand showing a simple line chart, morning light. No text.', cta: '',
  }],
  ['LYYs_jIFPZ4', 'dismissed', 'Not my style', {
    title: 'Why I switched to uncensored AI models', score: 5.9,
    alt_titles: ['The AI models I tried besides ChatGPT'],
    hook: 'I stopped using the big AI apps for a week. Here is what happened.',
    angle: 'A contrarian take on open models.',
    why: "Mark Kashef's uncensored AI video pulled 27.1x.",
    framework: "Contrarian 'instead of'", pillar: 'Thought leadership', format: 'Talking head',
    thumbnail: 'A laptop with its screen turned away from the camera, a single desk lamp. No text.', cta: '',
  }],
];
const ADDED = {
  v_onboard: ['YYr7hw5EAtk', {
    title: SHOWCASE_TITLE, score: 8.8,
    alt_titles: ['I cut client onboarding from 2 hours to 25 minutes', 'Copy my AI client onboarding system'],
    hook: 'A new client used to cost me two hours of copy and paste. Now onboarding takes 25 minutes, and I will build it with you right now.',
    angle: 'A full build on screen with a sample client, Harper Studio: intake form, welcome email prompt, kickoff doc and booking link, timed start to finish.',
    why: "Kevin Stratvert's step by step Claude tutorial pulled 4.5x his usual views. A timed, start to finish build proves your strongest result and leads straight to the Starter Kit.",
    framework: 'Tutorial / how-to', pillar: 'Education and entertainment', format: 'Tutorial / how-to',
    thumbnail: 'A laptop on a clean desk showing a finished checklist, an orange kitchen timer beside it and coffee in a white mug. No text.',
    cta: 'Solo Stack Starter Kit',
  }],
  v_inbox: ['Ju41cQSe7hY', {
    title: 'I let an AI agent run my inbox for a week', score: 8.4,
    alt_titles: ['An AI agent answered my client emails for 7 days', 'What happened when AI ran my inbox'],
    hook: 'For seven days, an AI agent read every email before I did. It answered 61 of them. Two of those I would like back.',
    angle: 'A one week experiment with real rules: what the agent could send alone, what needed a human check, and what it got wrong.',
    why: "Riley Brown's 100 hours with a new model pulled 7.9x his usual views. A long experiment with a clear score keeps viewers watching to the end.",
    framework: 'Extreme experiment', pillar: 'New discoveries', format: 'Experiment',
    thumbnail: 'An inbox on a laptop with a small robot figurine sitting on the keyboard, coffee nearby. No text.',
    cta: 'Workflow Weekend',
  }],
};
// More ideas: used one by one when the demo asks for a new batch.
export const POOL = [
  ['75tja_RxKn4', {
    title: 'The 5 free AI tools that run my client admin', score: 8.3,
    alt_titles: ['5 free AI tools for freelancers I use daily', 'My free AI tool stack for client work'],
    hook: 'These five free tools handle my client admin, and I pay nothing for any of them.',
    angle: 'Five free tools, one job each: intake, notes, emails, scheduling and invoices. Show where each free plan runs out.',
    why: "Sabrina Ramonov's 5 free AI tools video pulled 6.6x her usual views. Free tool lists are easy to act on and lead to the Starter Kit.",
    framework: 'Big-number use-case list', pillar: 'Education and entertainment', format: 'List of workflows',
    thumbnail: 'Five small wooden blocks lined up on a desk, each a different color, one slightly forward. No text.',
    cta: 'Solo Stack Starter Kit', note: 'Free tools match the audience and the Starter Kit.',
  }],
  ['HIRDzMtuWFk', {
    title: 'What I build instead of AI agents for clients', score: 7.7,
    alt_titles: ['Skip the AI agent. Build this instead', 'The simple workflows that beat AI agents'],
    hook: 'Clients keep asking me for AI agents. For a one-person business, this simpler setup does the same job and is easier to check.',
    angle: 'Three client tasks done two ways, agent and simple workflow, compared on time, cost and mistakes.',
    why: "Nate Herk's what to build instead of AI agents video reached 2.8x. Contrarian and practical, a good match for your calm voice.",
    framework: "Contrarian 'instead of'", pillar: 'Thought leadership', format: 'Before and after',
    thumbnail: 'A small robot figurine set aside on a shelf, a neat paper checklist on the desk in front. No text.',
    cta: 'Workflow Weekend', note: 'Contrarian angle that suits the voice.',
  }],
  ['E3xKmcHBOzY', {
    title: 'One ChatGPT setting that fixed my client emails', score: 7.5,
    alt_titles: ['The ChatGPT setting every freelancer should change', 'Change this one setting before your next client email'],
    hook: 'One setting in ChatGPT made it stop sounding like a robot in my client emails. It takes two minutes.',
    angle: 'A short tutorial on custom instructions with three of your own emails as the style guide.',
    why: "The AI Advantage's four minute ChatGPT video pulled 6x. One small fix with a fast payoff suits a short video.",
    framework: 'Compressed expertise', pillar: 'Education and entertainment', format: 'Tutorial / how-to',
    thumbnail: 'A close up of a hand turning a single dial on a desk, a laptop blurred behind. No text.',
    cta: 'Solo Stack Starter Kit', note: 'Short, quick to film, high save rate expected.',
  }],
  ['X1ObmRAgp5A', {
    title: 'How freelancers stay useful as AI gets better', score: 7.2,
    alt_titles: ['Will AI replace freelancers? My plan', 'The freelance skills AI cannot do for you'],
    hook: 'Every month AI gets better at my job. Here is what I am doing about it, and what I stopped worrying about.',
    angle: 'A calm, honest take: which parts of freelance work AI already does, which parts clients still pay humans for, and how to lean into those.',
    why: "Nick Saraev's how to survive the next two years of AI reached 3.6x. A calm answer to a common fear builds trust.",
    framework: 'Mindset / story', pillar: 'Thought leadership', format: 'Talking head',
    thumbnail: 'A person at a desk by a window, looking out calmly, a notebook open in front of them. No text.',
    cta: 'Workflow Weekend', note: 'Speaks to the biggest fear in the audience.',
  }],
  ['HhZdNYI4pJs', {
    title: 'I tried 40 AI templates for freelancers. These 5 stayed', score: 7.9,
    alt_titles: ['40 AI templates tested, 5 worth keeping', 'The only AI templates I kept'],
    hook: 'I tested 40 AI templates on real client work. Thirty five went in the bin. These five stayed.',
    angle: 'A test with a clear score: each template gets one real client task and a keep or bin verdict.',
    why: "Nate Herk's 100 repos tested video pulled 3x. Big test, small shortlist, a format your viewers can act on.",
    framework: 'Steal this / copy these', pillar: 'Education and entertainment', format: 'Tool test',
    thumbnail: 'A wastepaper basket full of paper next to five neat cards on a desk. No text.',
    cta: 'Solo Stack Starter Kit', note: 'Tool test with a clear shortlist.',
  }],
  ['bTqizdva04g', {
    title: '9 small Claude settings I use every client day', score: 7.3,
    alt_titles: ['9 Claude tweaks for freelancers', 'Set up Claude like this for client work'],
    hook: 'Nine small settings make Claude feel like it knows my clients. Number four took me a year to find.',
    angle: 'A quick list of projects, instructions and saved prompts for client work, each shown on screen.',
    why: "Ben AI's 9 Claude mods video reached 5.5x. A numbered list of small wins suits Workflow builds.",
    framework: 'Steal this / copy these', pillar: 'Education and entertainment', format: 'List of workflows',
    thumbnail: 'Nine small toggle switches drawn on a notepad, a pen resting across them. No text.',
    cta: 'Solo Stack Starter Kit', note: 'Easy follow up to the most saved video.',
  }],
];

/* ---------- the board ---------- */
const V_FEEDBACK_OUTLINE = `## Hook
I fed 100 client feedback forms into AI and asked one question: what do my clients really complain about? The top answer surprised me.

## Setup
- Where the forms came from: two years of end of project surveys, names removed
- What I wanted: the three things to fix first

## Chapter 1: Cleaning the data
- Export from the form tool to a sheet
- Strip names and company details before anything goes near AI

## Chapter 2: The first pass
- One prompt to group every comment into themes
- Show the raw output and what was wrong with it

## Chapter 3: The better prompt
- Ask for counts and one real quote per theme
- Check five quotes by hand against the forms

## Chapter 4: What I changed
- Slow replies on Fridays: moved follow ups to Thursday
- An unclear first week: rebuilt the welcome email
- [YOUR STORY: the client who almost left over a missed update]

## Call to action
- Both prompts are in the free Starter Kit, link in the description

## Close
- Next: the onboarding system built from these answers`;

const V_TOOLS_OUTLINE = `## Hook
- Eleven AI subscriptions, five cancelled, a faster week

## Setup
- The rule: an hour a month for every ten dollars

## 1. The meeting note taker
## 2. The email writer
## 3. The social scheduler with AI captions
## 4. The proposal builder
## 5. The all in one workspace

## What I kept
- Three tools that pass the rule

## Call to action
- Starter Kit with the workflows that replace these tools

## Close
- Check your own list this week`;

const V_TOOLS_SCRIPT = `## Hook
I was paying for eleven AI tools. Last month I cancelled five of them, and my week got faster. Here is each one, what replaced it, and the rule I use now before I pay for anything.

[ON SCREEN: the subscriptions list, five rows highlighted]

## Setup
I run a one-person business with six retainer clients, so every tool has to pay for itself. I gave each subscription the same test: an hour a month for every ten dollars. If a tool costs twenty dollars, it has to save me two hours a month. Most of mine did not.

## 1. The meeting note taker
I paid for a tool that joined calls and wrote notes. Now I record the call, drop the transcript into Claude with one prompt, and get notes in my own format. Same result, and the notes finally read like mine.

[ON SCREEN: the notes prompt]

## 2. The email writer
This one wrote replies in a voice that was never mine, and clients noticed. I replaced it with a saved prompt that reads three of my old emails first. Replies take a minute and sound like me.

## 3. The social scheduler with AI captions
I post on two platforms. A free scheduler plus a caption prompt does the job. The AI captions in the paid tool were the part I edited the most anyway.

## 4. The proposal builder
Pretty templates, slow to change. I now write proposals in a doc from an outline prompt, and they go out in ten minutes. There is a whole video on that, linked at the end.

## 5. The all in one workspace
It did everything a little. I moved my client list back to a simple sheet and one Notion page. Fewer clicks every day.

[YOUR STORY: the month you noticed the subscriptions total]

## What I kept
The tools that pass the rule: Claude for writing, a form tool for intake, and one automation tool that connects them. Three tools, used every day.

## Call to action
If you want the starter workflows that replace these tools, grab the free Starter Kit. The link is in the description.

## Close
Check your own list against the rule this week. An hour a month for every ten dollars. Cancel anything that fails.`;

const V_WEEK_SCRIPT = `## Hook
Every Tuesday afternoon I make a full week of content in about four hours. One long video, two Shorts, three posts and a newsletter. Here is the exact order I do it in.

## Setup
I am one person with six clients, so content gets one block a week. The order is what makes it fit: each piece feeds the next.

## Step 1: The long video first
Everything starts with the YouTube video. I film it from the script, one take per section.

[B-ROLL: camera on the desk, the script on the teleprompter]

## Step 2: Shorts from the best moments
While it exports, I mark two moments that work on their own. Each one gets a new first line.

[ON SCREEN: the two clips marked on the timeline]

## Step 3: Posts from the script
I paste the script into Claude with my post prompt. It gives me three posts in my voice, and I edit them for ten minutes.

## Step 4: The newsletter
The newsletter is the video in five short paragraphs, with the link at the top.

## Call to action
The prompts for steps 3 and 4 are in the free Starter Kit. The link is below.

## Close
Four hours, one afternoon, a full week. Next week I will show the Notion board that keeps it all on track.`;

const V_INVOICE_SCRIPT = `## Hook
My first invoice automation sent a client the same invoice four times in one morning. Here is what broke, how I fixed it, and the version that has run clean for eight months.

## Setup
I wanted invoices to go out the day a project closed, without me touching them. The first build had three mistakes.

## Mistake 1: No check for duplicates
The trigger fired every time the project card changed. Four edits, four invoices. The fix is one step: check if an invoice for that project already exists before sending.

[ON SCREEN: the duplicate check step]

## Mistake 2: Testing on a real client
I tested with live data. Now every new workflow runs on a test client called Harper Studio for a week first.

## Mistake 3: No human step
Invoices now land in a drafts folder. I glance at them on Friday and press send. Thirty seconds a week.

[YOUR STORY: the email you sent the client afterwards]

## The version that works
Project marked done, duplicate check, draft invoice, Friday review, send. Five steps.

## Call to action
The full invoice workflow is one of the five in the free Starter Kit. The link is in the description.

## Close
Automate it, then keep one human step. That is the whole lesson.`;

const V_EMAILS_SCRIPT = `## Hook
I sent the same ten client emails through ChatGPT and Claude. Same prompt, same context. One of them sounded like me eight times out of ten.

## Setup
Ten real situations from my inbox, from a late payment to a scope change, names changed. I scored each reply on tone, accuracy and how much I had to edit.

## Round 1: Simple replies
Both did fine. Claude kept my short sentences. ChatGPT added a friendly line I would never write.

## Round 2: Hard emails
The late payment and the scope change. Claude stayed calm and specific. ChatGPT was polite and vague about the next step.

## Round 3: My voice
With three of my old emails as examples, both got better. Claude needed fewer edits.

## The result
Claude for client emails, ChatGPT for brainstorming. I use both.

## Call to action
My client email prompt is in the free Starter Kit. The link is below.

## Close
Try it with three of your own emails. You will hear the difference in one reply.`;

const V_PROPOSAL_SCRIPT = `## Hook
My proposals used to take an evening. Now they take ten minutes, and more of them get signed. Here is the whole setup.

## Setup
One outline prompt, one doc template and the notes from the discovery call.

## Step 1: The call notes
Right after the call I paste the transcript into Claude and ask for the client's goals in their own words.

## Step 2: The outline prompt
The prompt turns those goals into a proposal outline: problem, plan, timeline, price, next step.

## Step 3: The doc
I paste the outline into my template, read it out loud once and fix anything that does not sound like me.

## Call to action
The outline prompt is in the free Starter Kit. The link is in the description.

## Close
Ten minutes, and the client reads their own words back on the first call.`;

const V_CLIENTS_SCRIPT = `## Hook
Six retainer clients, four working days, and Fridays off. Here is the whole system on one screen.

## Setup
Every client gets the same week: Monday updates, Tuesday and Wednesday deep work, Thursday calls.

## The four workflows
Onboarding, weekly updates, invoices and follow ups all run from one board, with a human check before anything goes out.

## The rules
No calls on Monday or Friday. Every request goes through the form. Anything new waits for Thursday.

## Call to action
The four workflows are in the free Starter Kit. The link is below.

## Close
The system is boring on purpose. That is what makes Fridays possible.`;

const V_FIRSTAI_SCRIPT = `## Hook
My first AI workflow archived a signed contract before I had even read it. Here is what I built, why it failed, and what I do differently now.

## The build
A rule that sorted my inbox by client and archived anything it marked as done.

## The failure
It marked a signed contract as done, because the email said "all done on our side". I found it four days later.

## The fix
Nothing gets archived without a human check. The AI sorts, I decide.

## Call to action
The safe inbox workflow is in the free Starter Kit. The link is below.

## Close
Start small, keep one human step, and test on a sample client first.`;

/* ---------- AI Chat ---------- */
export const STARTER_GAPS = 'What are my viewers struggling with that I have not made a video about yet? Give me five topics with a title for each.';
export const HOOK_QUESTION = 'Tighten the hook for the onboarding video. Give me three versions under 25 words.';

/* ---------- tracked channels and your channel ---------- */
const CREATORS = [
  ['Nick Saraev', 'nicksaraev', 628000, 123000],
  ['Ben AI', 'BenAI92', 284000, 43000],
  ['Nate Herk', 'nateherk', 1130000, 143000],
  ['Riley Brown', 'rileybrownai', 314000, 96500],
  ['The AI Advantage', 'aiadvantage', 495000, 32000],
];
const MINE = [
  ['v_clients6', 'How I run 6 clients in 4 days', 9800, 6, 'demo_clients.webp'],
  ['v_firstai', 'My first AI workflow (and why it failed)', 4100, 13, 'demo_firstflow.webp'],
  ['m_followups', 'I automated my client follow ups', 6900, 20, 'demo_followups.webp'],
  ['m_notion', 'Notion vs ClickUp for a one person business', 2600, 27, 'demo_notion.webp'],
  ['m_daily', 'The AI tools I use every day', 12400, 34, 'demo_daily.webp'],
  ['m_plan', 'How I plan a week of client work in 20 minutes', 3300, 41, 'demo_plan.webp'],
];

/* ---------- build the whole document ---------- */
export function buildDoc(lib, tz, theme, play) {
  const T = Date.now();
  const ago = (d, h = 0, m = 0) => new Date(T - d * DAY - h * 3600e3 - m * 60e3).toISOString();
  const day = (n) => dayKey(tz, new Date(T + n * DAY));
  const byId = new Map((lib || []).map((x) => [x.id, x]));
  const src = (id) => { const x = byId.get(id); return x ? [{ kind: 'library', id: x.id, title: x.title, channel: x.channel, outlier: x.outlier, views: x.views, thumb: 'media/' + String(x.thumb || '').replace(/^\.?\//, ''), url: 'https://www.youtube.com/watch?v=' + x.id }] : []; };
  const idea = (id, srcId, x, extra) => ({ id, title: x.title, alt_titles: x.alt_titles || [], hook: x.hook || '', points: x.points || [], angle: x.angle || '', why: x.why || '', framework: x.framework || '', pillar: x.pillar || '', format: x.format || '', thumbnail: x.thumbnail || '', cta: x.cta || '', score: x.score == null ? null : x.score, note: x.note || '', sources: src(srcId), chars: x.title.length, status: 'new', reason: '', videoId: null, ...extra });

  const settings = { name: 'Jordan', channel: '', theme: theme === 'dark' ? 'dark' : 'light', tz, ideasPerDay: 5, autoIdeas: true, ideasHour: 6, wpm: 150, defaultLength: 10, thumbText: 'none', provider: 'auto', rules: { dashes: true, exclaim: true, emoji: true, hype: true, contrast: true, oneCta: true }, prompter: null, onboarded: true };

  // The cards, filled in fifteen days ago.
  const t = T - 15 * DAY - 2 * 3600e3;
  const interview = { status: 'done', cards: { ...CARD_ANSWERS }, formats: [...CARD_FORMATS], drafted: {}, turns: [], coverage: {}, cardsAt: new Date(t).toISOString(), startedAt: new Date(t).toISOString(), finishedAt: new Date(t + 140e3).toISOString() };
  const profile = { ...JSON.parse(JSON.stringify(PROFILE)), updatedAt: new Date(t + 140e3).toISOString(), source: 'interview', by: '' };

  // Ideas and the batches they came from.
  const batches = [
    { id: 'b_today', day: day(0), at: ago(0, 0, 25), count: TODAY.length, focus: '', auto: true, by: 'Demo playback', kind: 'daily' },
    { id: 'b_two', day: day(-2), at: ago(2, 3), count: EARLIER.length, focus: '', auto: true, by: 'Demo playback', kind: 'daily' },
    { id: 'b_four', day: day(-4), at: ago(4, 5), count: 2, focus: 'Client onboarding and the inbox', auto: false, by: 'Demo playback', kind: 'daily' },
  ];
  const ideas = [
    ...TODAY.map(([s, x], i) => idea('i_today' + (i + 1), s, x, { batch: 'b_today', day: day(0), createdAt: ago(0, 0, 25) })),
    ...EARLIER.map(([s, status, reason, x], i) => idea('i_two' + (i + 1), s, x, { status, reason, batch: 'b_two', day: day(-2), createdAt: ago(2, 3), updatedAt: ago(1, 20) })),
    ...Object.entries(ADDED).map(([vid, [s, x]], i) => idea('i_four' + (i + 1), s, x, { status: 'added', videoId: vid, batch: 'b_four', day: day(-4), createdAt: ago(4, 5), addedAt: ago(4, 4) })),
  ];
  const ideaOf = (vid) => ideas.find((i) => i.videoId === vid);

  const base = { title: '', stage: 'idea', angle: '', hook: '', pillar: '', format: '', cta: '', why: '', notes: '', outline: '', script: '', length: 10, titles: [], thumbs: [], hooks: [], description: '', tags: [], pinned: '', chapters: '', due: '', publishAt: '', publishedUrl: '', publishedAt: null, sourceIdea: null, sources: [], checklist: {}, versions: {}, order: 1 };
  let n = 0; const id = (p) => p + 'seed' + String(++n).padStart(4, '0');
  const titles = (list, at) => list.map(([text, framework, why], i) => ({ id: id('t_'), text, framework: framework || '', why: why || '', picked: i === 0, at }));
  const thumb = (o, at) => ({ id: id('th_'), concept: '', focal: '', emotion: '', composition: '', colors: '', pairs: '', image: null, images: [], picked: false, uploaded: false, at, ...o, images: o.image ? [o.image] : [] });
  const fromIdea = (vid, extra) => {
    const i = ideaOf(vid); const at = i.addedAt;
    return {
      ...base, id: vid, title: i.title, angle: i.angle, hook: i.hook, why: i.why, pillar: i.pillar, format: i.format, cta: i.cta, sources: i.sources, sourceIdea: i.id,
      titles: [{ id: id('t_'), text: i.title, framework: i.framework, why: 'From the idea', picked: true, at }, ...i.alt_titles.map((x) => ({ id: id('t_'), text: x, framework: '', why: 'Alternative from the idea', picked: false, at }))],
      thumbs: [thumb({ concept: i.thumbnail }, at)],
      hooks: [{ id: id('h_'), text: i.hook, type: 'From the idea', why: '', picked: true }],
      createdAt: at, updatedAt: at, ...extra,
    };
  };
  const starter = 'Solo Stack Starter Kit';
  const videos = [
    fromIdea('v_onboard', { length: 6, due: day(4), order: 1, notes: 'Film the screen at 1440p. Use the Harper Studio sample client so no real client shows up.\nStarter Kit link goes in the first line of the description.', updatedAt: ago(1, 2) }),
    fromIdea('v_inbox', { due: day(10), order: 2 }),
    {
      ...base, id: 'v_feedback', title: 'I read 100 client feedback forms with AI', stage: 'outline', pillar: 'Customer results', format: 'Experiment', cta: starter, length: 9, due: day(8),
      angle: 'Run two years of client feedback through AI, find the three themes that matter, and show what changed in the business because of them.',
      hook: 'I fed 100 client feedback forms into AI and asked one question: what do my clients really complain about?',
      outline: V_FEEDBACK_OUTLINE, titles: titles([['I read 100 client feedback forms with AI', 'Experiment with a number', 'A big number and a clear task'], ['What 100 clients told me about my work', 'Curiosity about the result', ''], ['I let AI read every client complaint', 'Experiment', '']], ago(6)),
      thumbs: [thumb({ concept: 'A tall pile of paper forms on a desk, three highlighted in yellow and pulled to the front. No text.', focal: 'The three highlighted forms', emotion: 'Curiosity', composition: 'Pile left, highlighted forms center', colors: 'White paper, warm wood, yellow highlight' }, ago(6))],
      checklist: { idea_angle: true, idea_offer: true, out_hook: true }, createdAt: ago(9), updatedAt: ago(5),
    },
    {
      ...base, id: 'v_tools5', title: '5 AI tools I stopped paying for', stage: 'script', pillar: 'Thought leadership', format: 'List of workflows', cta: starter, length: 7, due: day(6),
      angle: 'Five cancelled subscriptions, what replaced each one, and the rule for every new tool: an hour a month for every ten dollars.',
      hook: 'I was paying for eleven AI tools. Last month I cancelled five of them, and my week got faster.',
      outline: V_TOOLS_OUTLINE, script: V_TOOLS_SCRIPT,
      titles: titles([['5 AI tools I stopped paying for', 'Number plus a reversal', 'People love to hear what to cancel'], ['I cancelled 5 AI subscriptions. My week got faster', 'Result first', ''], ['The rule I use before paying for any AI tool', 'One rule', '']], ago(8)),
      thumbs: [thumb({ concept: 'A pair of scissors resting on a short stack of credit card statements, warm desk light. No text.', focal: 'The scissors', emotion: 'Relief', composition: 'Scissors center, statements under them, empty space right', colors: 'Warm wood, white paper, one teal accent' }, ago(8))],
      hooks: [{ id: id('h_'), text: 'I was paying for eleven AI tools. Last month I cancelled five of them, and my week got faster.', type: 'Result first', why: 'Opens with the result and a number.', picked: true }],
      checklist: { idea_angle: true, idea_offer: true, out_hook: true, out_chapters: true, out_cta: true, scr_draft: true }, createdAt: ago(12), updatedAt: ago(3),
    },
    {
      ...base, id: 'v_week1', title: 'A week of content in one afternoon', stage: 'filming', pillar: 'Education and entertainment', format: 'Behind the scenes', cta: starter, length: 6, due: day(0),
      angle: 'The exact order of a four hour Tuesday that produces a long video, two Shorts, three posts and a newsletter.',
      hook: 'Every Tuesday afternoon I make a full week of content in about four hours.',
      script: V_WEEK_SCRIPT,
      notes: 'B-roll list\n- Wide shot of the desk at the start of the afternoon\n- Teleprompter with the script\n- Timeline with the two Shorts marked\n- Claude with the post prompt, three posts appearing\n- Newsletter draft in the email tool\n- Closing shot: laptop closed, notebook on top',
      titles: titles([['A week of content in one afternoon', 'Time-bound result', 'Clear promise with a time frame'], ['How I make a week of content in 4 hours', 'How I with a number', '']], ago(10)),
      thumbs: [thumb({ concept: 'A camera on a tripod in a tidy home studio, afternoon sun through the window, a single notebook on the desk. No text.', focal: 'The camera', emotion: 'Calm focus', composition: 'Camera left, window light right', colors: 'Warm afternoon light, white walls, one orange notebook', picked: true }, ago(10))],
      checklist: { idea_angle: true, idea_offer: true, out_hook: true, out_chapters: true, out_cta: true, scr_draft: true, scr_stories: true, scr_read: true, film_script: true, film_broll: true }, createdAt: ago(16), updatedAt: ago(1, 5),
    },
    {
      ...base, id: 'v_invoice', title: 'What broke when I automated my invoices', stage: 'editing', pillar: 'Narrative framing', format: 'Before and after', cta: starter, length: 7, due: day(3),
      angle: 'The three mistakes in a first invoice automation, the fix for each, and the five step version that runs clean.',
      hook: 'My first invoice automation sent a client the same invoice four times in one morning.',
      script: V_INVOICE_SCRIPT, notes: 'Rough cut done. Waiting on captions.\nCut the second take of the duplicate check, it repeats the first.',
      titles: titles([['What broke when I automated my invoices', 'Honest failure', 'Mistakes pull clicks from people about to make them'], ['My invoice automation sent 4 invoices at once', 'Specific failure', '']], ago(14)),
      thumbs: [
        thumb({ concept: 'Four identical paper invoices fanned out on a desk, a phone showing a new notification beside them. No text.', focal: 'The four invoices', emotion: 'Mild alarm', composition: 'Invoices center, phone lower right, empty space left', colors: 'White paper, warm wood, one red stamp' }, ago(14)),
        thumb({ concept: 'Jordan at the desk with one hand on the forehead, laptop open, a short stack of envelopes beside it. No text.', focal: 'The face', emotion: 'Wry regret', composition: 'Subject right, envelopes left', colors: 'Soft daylight, teal wall' }, ago(14)),
      ],
      checklist: { idea_angle: true, idea_offer: true, out_hook: true, out_chapters: true, out_cta: true, scr_draft: true, scr_stories: true, scr_read: true, film_script: true, film_broll: true, film_recorded: true, edit_rough: true }, createdAt: ago(20), updatedAt: ago(1, 8),
    },
    {
      ...base, id: 'v_emails', title: 'ChatGPT vs Claude for client emails', stage: 'packaging', pillar: 'Trends and news', format: 'Tool test', cta: starter, length: 5, due: day(1),
      angle: 'Ten real client emails through both tools with the same prompt, scored on tone, accuracy and edits.',
      hook: 'I sent the same ten client emails through ChatGPT and Claude. One of them sounded like me eight times out of ten.',
      script: V_EMAILS_SCRIPT,
      titles: titles([['ChatGPT vs Claude for client emails', 'Head to head', 'Plain comparison people search for'], ['I sent 10 client emails with ChatGPT and Claude', 'Experiment with a number', 'Adds the test size'], ['Which AI writes better client emails?', 'Question', 'Simple question viewers want answered'], ['The AI that sounds like me in client emails', 'Result first', 'Hints at the winner without naming it'], ['Claude or ChatGPT for freelancers: the email test', 'Audience plus test', 'Names the audience']], ago(18)),
      thumbs: [thumb({ concept: 'Two laptops side by side on a desk, one glowing warm and one cool, a single envelope between them. No text.', focal: 'The envelope between the laptops', emotion: 'Curiosity', composition: 'Symmetric, envelope center', colors: 'Warm orange left, cool teal right', image: 'demo_compare.webp', picked: true }, ago(4))],
      description: "I sent the same ten client emails through ChatGPT and Claude to see which one sounds like a real freelancer. Here are the scores, the edits and the prompt I use now.\n\nYou will learn:\n- How each AI handles a late payment and a scope change\n- Why three of your old emails make any AI sound more like you\n- The split I use: Claude for client emails, ChatGPT for brainstorming\n\nGrab the free Starter Kit with my client email prompt: https://example.com/starter-kit\n\nSolo Stack is about simple AI workflows for freelancers and one-person businesses. New video every week.",
      tags: ['chatgpt vs claude', 'claude for client emails', 'ai email writing', 'chatgpt for freelancers', 'claude for freelancers', 'client communication', 'ai for small business', 'freelance tips', 'email prompts', 'ai writing test'],
      pinned: 'Which client email do you dread writing most? Tell me below. My email prompt is in the free Starter Kit: https://example.com/starter-kit',
      checklist: { idea_angle: true, idea_offer: true, out_hook: true, out_chapters: true, out_cta: true, scr_draft: true, scr_stories: true, scr_read: true, film_script: true, film_broll: true, film_recorded: true, edit_rough: true, edit_captions: true, edit_final: true, pack_title: true }, createdAt: ago(24), updatedAt: ago(0, 20),
    },
    {
      ...base, id: 'v_proposal', title: 'How I write proposals in 10 minutes with AI', stage: 'scheduled', pillar: 'Education and entertainment', format: 'Tutorial / how-to', cta: starter, length: 6, due: day(2), publishAt: day(2) + 'T18:00',
      angle: 'From discovery call notes to a signed proposal in ten minutes with one outline prompt.',
      hook: 'My proposals used to take an evening. Now they take ten minutes.',
      script: V_PROPOSAL_SCRIPT,
      titles: titles([['How I write proposals in 10 minutes with AI', 'How I with a time', 'Specific time saved'], ['The 10 minute AI proposal', 'Short promise', '']], ago(22)),
      thumbs: [thumb({ concept: 'A signed paper proposal on a desk with a pen resting across it and a small sand timer. No text.', focal: 'The signature', emotion: 'Quiet win', composition: 'Proposal center, timer upper right', colors: 'White paper, warm wood, orange sand', image: 'demo_proposal.webp', picked: true }, ago(7))],
      description: 'My proposals used to take an evening. This is the ten minute version: call notes, one outline prompt and a doc template.\n\nYou will learn:\n- How to pull the client\'s goals out of a call transcript\n- The outline prompt that turns them into a proposal\n- The one read through that makes it sound like you\n\nGet the outline prompt in the free Starter Kit: https://example.com/starter-kit\n\nSolo Stack is about simple AI workflows for freelancers and one-person businesses.',
      tags: ['ai proposal writing', 'freelance proposals', 'proposal template', 'claude for business', 'chatgpt for freelancers', 'client proposals', 'freelance tips', 'ai for consultants'],
      pinned: 'How long does a proposal take you right now? The outline prompt is in the free Starter Kit: https://example.com/starter-kit',
      checklist: { idea_angle: true, idea_offer: true, out_hook: true, out_chapters: true, out_cta: true, scr_draft: true, scr_stories: true, scr_read: true, film_script: true, film_broll: true, film_recorded: true, edit_rough: true, edit_captions: true, edit_final: true, pack_title: true, pack_thumb: true, pack_desc: true, pack_end: true, sched_uploaded: true }, createdAt: ago(28), updatedAt: ago(2),
    },
    {
      ...base, id: 'v_clients6', title: 'How I run 6 clients in 4 days', stage: 'published', pillar: 'Narrative framing', format: 'Behind the scenes', cta: 'Workflow Weekend', length: 8, due: day(-6), publishAt: day(-6) + 'T18:00', publishedAt: ago(6),
      angle: 'The weekly rhythm and four workflows that fit six retainer clients into four days.',
      hook: 'Six retainer clients, four working days, and Fridays off.',
      script: V_CLIENTS_SCRIPT,
      titles: titles([['How I run 6 clients in 4 days', 'Numbers in the title', 'Two numbers make the claim concrete']], ago(30)),
      thumbs: [thumb({ concept: 'A wall calendar with Friday circled and empty, a laptop closed on the desk below. No text.', focal: 'The empty Friday', emotion: 'Ease', composition: 'Calendar upper half, desk lower half', colors: 'White, warm wood, orange circle', image: 'demo_clients.webp', picked: true }, ago(12))],
      description: 'Six retainer clients, four working days and Fridays off. Here is the weekly rhythm and the four workflows behind it.\n\nBuild the whole system with me in Workflow Weekend: https://example.com/workflow-weekend',
      tags: ['four day work week', 'freelance systems', 'retainer clients', 'one person business', 'ai workflow'],
      pinned: 'Which day would you take off first? Workflow Weekend details: https://example.com/workflow-weekend',
      checklist: { pub_pinned: true, pub_shared: true }, createdAt: ago(36), updatedAt: ago(5),
    },
    {
      ...base, id: 'v_firstai', title: 'My first AI workflow (and why it failed)', stage: 'published', pillar: 'Narrative framing', format: 'Before and after', cta: starter, length: 6, due: day(-13), publishAt: day(-13) + 'T18:00', publishedAt: ago(13),
      angle: 'The inbox rule that archived a signed contract, and the human check that fixed it.',
      hook: 'My first AI workflow archived a signed contract before I had even read it.',
      script: V_FIRSTAI_SCRIPT,
      titles: titles([['My first AI workflow (and why it failed)', 'Honest failure', 'A first time story with a twist']], ago(40)),
      thumbs: [thumb({ concept: 'A single envelope half sticking out of a closed archive box on a desk, morning light. No text.', focal: 'The envelope', emotion: 'Unease', composition: 'Box center, envelope pointing at the camera', colors: 'Brown box, white envelope, soft light', image: 'demo_firstflow.webp', picked: true }, ago(18))],
      description: 'My first AI workflow archived a signed contract before I had read it. Here is what I built, why it failed and the human check I use now.\n\nThe safe inbox workflow is in the free Starter Kit: https://example.com/starter-kit',
      tags: ['ai workflow', 'inbox automation', 'ai mistakes', 'freelance systems', 'gmail automation'],
      pinned: 'What is the worst thing an automation has done to you? The safe inbox workflow: https://example.com/starter-kit',
      checklist: { pub_pinned: true, pub_shared: true, pub_review: true }, createdAt: ago(44), updatedAt: ago(11),
    },
  ];

  // Two chats from earlier in the week.
  const msg = (role, text, at, extra) => ({ id: id('m_'), role, text, at, ...extra });
  const chats = [
    { id: 'c_gaps', title: 'Topics my viewers need', createdAt: ago(2, 4), updatedAt: ago(2, 4), videoId: null, messages: [
      msg('user', STARTER_GAPS, ago(2, 4, 2), { ctx: { dna: true, board: true, outliers: false, video: null } }),
      msg('assistant', play.answer(STARTER_GAPS), ago(2, 4), { by: 'Demo playback' }),
    ] },
    { id: 'c_hook', title: 'Tighten the hook for the onboarding video', createdAt: ago(1, 3), updatedAt: ago(1, 3), videoId: SHOWCASE, messages: [
      msg('user', HOOK_QUESTION, ago(1, 3, 2), { ctx: { dna: true, board: true, outliers: false, video: SHOWCASE } }),
      msg('assistant', play.answer(HOOK_QUESTION), ago(1, 3), { by: 'Demo playback' }),
    ] },
  ];

  const creators = CREATORS.map(([title, handle, subs, median]) => {
    const vids = (lib || []).filter((x) => x.channel === title).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 60)
      .map((x) => ({ id: x.id, title: x.title, published: x.date + 'T12:00:00Z', duration: 0, short: false, views: x.views, likes: null, comments: null, thumb: String(x.thumb || '').replace(/^\.?\//, ''), outlier: x.outlier }));
    return { id: 'demo_' + handle.toLowerCase(), channelId: 'demo_' + handle.toLowerCase(), title, handle: '@' + handle, thumb: '', description: '', subs, totalViews: null, videoCount: vids.length, median, medianShort: 0, refreshedAt: ago(1, 2), addedAt: ago(15), videos: vids };
  });
  const channel = {
    channelId: 'demo_solostack', title: 'Solo Stack', handle: '', thumb: '', description: '', subs: 8400, totalViews: null, videoCount: MINE.length, median: 3100, medianShort: 0, demo: true, refreshedAt: ago(0, 3), addedAt: ago(15),
    videos: MINE.map(([vid, title, views, d, img]) => ({ id: vid, title, published: ago(d), duration: 0, short: false, views, likes: null, comments: null, thumb: 'media/demo/' + img, outlier: Math.round((views / 3100) * 10) / 10, url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(title) })),
  };
  const saved = ['WfSiryTVDiY', 'YYr7hw5EAtk', 'DByAR5Su1Yw'].map((x, i) => { const s = src(x)[0]; return s && { key: 'library:' + s.id, kind: 'library', id: s.id, title: s.title, channel: s.channel, thumb: s.thumb, url: s.url, outlier: s.outlier, views: s.views, at: ago(3 + i * 2) }; }).filter(Boolean);

  return { settings, profile, interview, ideas, batches, videos, chats, creators, channel, saved };
}

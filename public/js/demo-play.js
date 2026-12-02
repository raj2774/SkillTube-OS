// AI work in the demo, written ahead of time and played back at a believable pace by demo.js.
// One sample video (the client onboarding one) has every step: outline, script, hooks, titles, thumbnails,
// description and rewrites. AI Chat answers its suggested questions.
import { STARTER_GAPS, HOOK_QUESTION } from './demo-data.js';

/* ---------- the sample video ---------- */
export const OUTLINE = `## Hook
A new client used to cost me two hours of copy and paste before any real work started. Now onboarding takes 25 minutes, and I will build the whole thing on screen with a sample client called Harper Studio.

## Setup
- Who this is for: freelancers who bring on two or more clients a month
- What you need: a form tool, Claude or ChatGPT, a doc template and a booking link
- What you get: intake form, welcome email, kickoff doc and first call booked

## The old way
- The old checklist: 14 manual steps, about two hours
- Where it went wrong: forgotten questions, late welcome emails, a messy first call

## Step 1: The intake form
- Eight questions, in the order clients think about them
- The question that saves the most time: what does a great first month look like?
- [ON SCREEN: building the form for Harper Studio]

## Step 2: The welcome email prompt
- The prompt reads the form answers and writes the welcome email
- Three old emails as examples, so it sounds like you
- [ON SCREEN: the prompt, then the email it writes]

## Step 3: The kickoff doc
- A template with gaps the AI fills from the form: goals, timeline, who does what
- Read it once before sending, two minutes
- [YOUR STORY: the client who said the kickoff doc was why they signed a retainer]

## Step 4: The booking link
- The email ends with one link to book the kickoff call
- Calendar rules: Tuesdays and Thursdays only, 30 minutes

## Call to action
- The intake questions, the email prompt and the doc template are in the free Solo Stack Starter Kit, link in the description

## Close
- Recap: form, email, doc, link, 25 minutes
- Next video: the follow up system that runs after the kickoff call`;

export const OUTLINE_2 = `## Hook
Two hours of copy and paste per client, down to 25 minutes. Built live with a sample client, Harper Studio.

## Setup
- For freelancers onboarding two or more clients a month
- Four free tools: a form, Claude or ChatGPT, a doc template, a booking link

## The old way
- 14 steps, two hours, one welcome email sent three days late

## Step 1: The intake form
- Eight questions, ending with: what does a great first month look like?

## Step 2: The welcome email prompt
- Form answers plus three old emails in, welcome email in your voice out

## Step 3: The kickoff doc
- Template filled from the form, read once
- [YOUR STORY: the client who signed a retainer because of it]

## Step 4: The booking link
- One link, two days a week, 30 minutes

## Call to action
- Everything in the free Solo Stack Starter Kit

## Close
- Next: the follow up system for week two`;

export const SCRIPT = `## Hook
A new client used to cost me two hours of copy and paste before I did any real work. Intake questions over email, a welcome note I rewrote every time, a kickoff doc built from scratch. Now the whole thing takes 25 minutes, and clients tell me the first week feels calmer. I am going to build it with you right now, on a sample client called Harper Studio.

[ON SCREEN: timer at 2:00:00 dropping to 0:25:00]

## Setup
This is for you if you bring on two or more clients a month and do the setup by hand. You need four things: a form tool, Claude or ChatGPT, a doc template and a booking link. Free versions of all four are fine. By the end you will have an intake form, a welcome email in your voice, a kickoff doc and the first call booked.

## The old way
Here is my old checklist. Fourteen steps. Send the questions. Chase the answers. Copy them into a doc. Write the welcome email. Find a time for the call. Every step was small, and together they ate two hours. I also forgot things. One client waited three days for a welcome email because I was busy with someone else's launch.

[ON SCREEN: the old 14 step checklist, scrolling]

## Step 1: The intake form
Start with the form, because everything else reads from it. I ask eight questions, in the order clients think about them: who they are, what they want, what they have tried, the deadline, who signs off, how they like updates, links to their stuff, and one more. That last one saves me the most time: what does a great first month look like? The answer tells me what to promise in the welcome email.

[ON SCREEN: building the form for Harper Studio, question by question]

Keep it to eight. Every extra question means fewer people finish it.

## Step 2: The welcome email prompt
When the form comes in, I paste the answers into Claude with this prompt. It reads the answers and writes the welcome email. The part that makes it sound like me is simple: I give it three of my old welcome emails as examples first. Watch what it writes for Harper Studio.

[ON SCREEN: the prompt, then the email appearing]

That took about forty seconds. I read it once, fix one line, and it is ready.

## Step 3: The kickoff doc
Next, the kickoff doc. I have one template with gaps: goals, timeline, who does what, and how we talk. The AI fills the gaps from the form answers. I read it once before it goes out. Two minutes.

[YOUR STORY: the client who said the kickoff doc was the reason they signed a retainer]

## Step 4: The booking link
The welcome email ends with one link to book the kickoff call. My calendar only shows Tuesdays and Thursdays, thirty minutes each, so the call lands on a day I am ready for it. No back and forth.

[ON SCREEN: the booking page with two days open]

That is the whole system. Form, email, doc, link. When I time it start to finish for Harper Studio, it comes in at 25 minutes, and most of that is me reading.

## Call to action
I put the eight intake questions, the welcome email prompt and the kickoff doc template in the free Solo Stack Starter Kit. The link is in the description. Copy them exactly, then change the words to yours.

## Close
Two hours down to 25 minutes, and a calmer first week for every client. In the next video I will show the follow up system that runs after the kickoff call, so nothing slips in week two.`;

export const SCRIPT_2 = `## Hook
Onboarding a new client used to take me two hours. Now it takes 25 minutes. I will build it with you right now, on a sample client called Harper Studio.

[ON SCREEN: timer at 2:00:00 dropping to 0:25:00]

## Setup
If you bring on two or more clients a month, this is for you. You need a form tool, Claude or ChatGPT, a doc template and a booking link. Free versions work.

## The old way
My old checklist had fourteen steps and took two hours. Worst of all, one client waited three days for a welcome email.

[ON SCREEN: the old checklist, scrolling fast]

## Step 1: The intake form
Eight questions, in the order clients think about them. The last one saves the most time: what does a great first month look like? Their answer tells me what to promise.

[ON SCREEN: building the Harper Studio form]

## Step 2: The welcome email prompt
I paste the answers into Claude with this prompt, plus three of my old welcome emails as examples. Forty seconds later, the email is written in my voice. I fix one line and it is ready.

[ON SCREEN: the email appearing]

## Step 3: The kickoff doc
The AI fills my kickoff template from the form: goals, timeline, who does what. I read it once. Two minutes.

[YOUR STORY: the client who signed a retainer because of the kickoff doc]

## Step 4: The booking link
The email ends with one booking link. Tuesdays and Thursdays only, thirty minutes. No back and forth.

Form, email, doc, link. Twenty five minutes, timed.

## Call to action
The intake questions, the email prompt and the doc template are in the free Solo Stack Starter Kit. The link is in the description.

## Close
Next video: the follow up system that keeps week two on track.`;

export const HOOKS = [
  { text: 'Client onboarding should take 25 minutes. If yours takes two hours, the copy and paste is the problem, and AI can take all of it.', type: 'Bold claim', why: 'States the promise and names the enemy in one breath.' },
  { text: 'This is a new client fully onboarded: form filled, welcome email sent, kickoff doc ready, call booked. It took 25 minutes. Here is how.', type: 'Result first', why: 'Shows the finished result before any explaining.' },
  { text: 'How long does it take you to onboard a new client? It took me two hours, every time, until I built this.', type: 'Question', why: 'Viewers answer in their head and stay to compare.' },
  { text: 'Harper Studio just signed, and the clock is running. Watch me get them from signed to booked in 25 minutes.', type: 'Story mid action', why: 'Drops the viewer into the moment with a timer to follow.' },
  { text: '[Timer drops from 2:00:00 to 0:25:00] Same client onboarding, before and after one afternoon of setup.', type: 'Pattern interrupt', why: 'A visual jolt that proves the time saved before a word of setup.' },
];

export const TITLES = [
  { text: 'Onboard a new client in 25 minutes with AI', framework: 'How-to with a time', why: 'Clear task, clear time, searchable.' },
  { text: 'The client onboarding workflow I use every time', framework: 'Insider workflow', why: 'Promises a system that has already been tested.' },
  { text: 'Stop onboarding clients by hand', framework: 'Direct command', why: 'Short and calls out the pain.' },
  { text: 'My 4 step AI onboarding for freelancers', framework: 'Number list', why: 'A small number makes it feel doable.' },
  { text: 'The welcome email AI writes for every client', framework: 'One piece of the system', why: 'Curiosity about the most visible step.' },
  { text: 'From signed to booked in 25 minutes', framework: 'Transformation', why: 'Before and after in six words.' },
  { text: 'How I onboard clients without copy and paste', framework: 'How I, pain removed', why: 'Names the exact chore viewers hate.' },
  { text: 'Client onboarding with AI, start to finish', framework: 'Full walkthrough', why: 'Signals a complete, followable build.' },
  { text: 'I timed my AI client onboarding. 25 minutes', framework: 'Proof by timer', why: 'The timer makes the claim believable.' },
  { text: 'The onboarding system that saves me 6 hours a month', framework: 'Monthly payoff', why: 'Turns minutes per client into hours a month, a number a freelancer can picture.' },
];

// The potential score for the sample video. The total is worked out from these parts, the way the server does it.
export const SCORE = {
  parts: {
    topic: [8, 'The outlier this idea is built on beat its channel, and time lost to client admin is a problem freelancers search for.'],
    title: [7, 'A clear task and a clear time. It names the result but gives no before to compare it with.'],
    thumbnail: [6, 'One focal point, but an object on a desk says little without the title next to it.'],
    hook: [8, 'Confirms the title in the first line and promises to build it on screen.'],
    fit: [9, 'A workflow tutorial is what this channel is known for, and it leads to the Starter Kit.'],
  },
  verdict: 'Likely to land above a typical video on this channel. The topic and the hook are strong. The thumbnail is the weakest part, because it shows the tool and not the result.',
  strengths: ['The hook confirms the title in one sentence', 'A specific time, 25 minutes, makes the promise believable', 'One call to action, and it matches the video'],
  fixes: [
    { part: 'thumbnail', change: 'Show the before and after: a tall messy stack of paper on the left, one neat folder on the right.', why: 'A contrast reads faster at phone size than a single object.' },
    { part: 'title', change: 'Try "I cut client onboarding from 2 hours to 25 minutes".', why: 'A before and after number gives a reason to click.' },
    { part: 'hook', change: 'Put the finished welcome email on screen in the first five seconds, before you explain it.', why: 'The payoff arrives before the setup.' },
  ],
  close: ['The idea is built on this video and keeps its format.', 'Your own best video uses the same build it with me format.'],
};

// Card answers drafted from the demo channel. Proof and the big idea are left out: a channel cannot show them.
export const DRAFTS = {
  market: 'Online business for freelancers and one-person companies, from the practical side: workflows you can copy the same day.',
  bucket: 'AI workflows for client work: onboarding, follow ups and planning the week.',
  format: 'About one long video a week, usually 8 to 12 minutes.',
  topics: '1. The AI tools I use every day\n2. Client systems, from onboarding to follow ups\n3. Tool comparisons',
  transformation: 'From losing hours to client admin, to a week where the workflows do the busywork.',
  master: 'How I run 6 clients in 4 days, which shows the whole system from start to finish.',
  viewer: 'A freelancer or solo consultant with paying clients and too much admin, who has tried a few AI tools but has no system yet.',
  voice: 'My titles are short and plain, written in the first person, usually with a number or a time in them.',
};
export const DRAFT_FORMATS = ['Tutorials', 'How to'];

// The study of the demo channel. Topics name their videos by id; the numbers are counted from the channel.
export const STUDY = {
  niche: 'AI workflows for freelancers and one-person businesses.',
  audience: 'Freelancers and solo consultants with paying clients who want their admin time back.',
  summary: 'Videos that show your own working system beat your typical video, and the two best both put a number in the title. Tool comparisons land below typical.',
  topics: [
    ['AI tools', ['m_daily', 'v_firstai'], 'Your best topic. "The AI tools I use every day" is your biggest video.'],
    ['Client systems', ['v_clients6', 'm_followups', 'm_plan'], 'Steady, and strongest when the title carries a number, as in "How I run 6 clients in 4 days".'],
    ['Tool comparisons', ['m_notion'], 'One video, below your typical views. Too little to judge the topic.'],
  ],
  working: ['Your own system shown from start to finish, as in "How I run 6 clients in 4 days"', 'A number in the title: 6 clients, 4 days, 20 minutes', 'First person titles that start with I or My'],
  notWorking: ['Comparing two tools, as in "Notion vs ClickUp for a one person business"', 'There are only six videos, so treat these as early signs'],
  next: ['More videos on the tools you use every day', 'Client systems with a number in the title', 'A follow up to "I automated my client follow ups"'],
};

export const THUMBS = [
  { concept: 'A laptop on a clean desk showing a finished checklist, an orange kitchen timer beside it and coffee in a white mug. No text.', focal: 'The orange timer', emotion: 'Calm control', composition: 'Laptop left third, timer center right, lots of empty desk', colors: 'Warm wood, white and one orange accent', pairs: 'Onboard a new client in 25 minutes with AI', draw: 'demo_onboard_a.webp' },
  { concept: 'Jordan leaning back in a chair, relaxed, a wall clock behind showing early afternoon, laptop closed on the desk. No text.', focal: 'The relaxed face and the clock', emotion: 'Relief', composition: 'Subject left, clock upper right', colors: 'Soft daylight, teal wall, warm skin tones', pairs: 'From signed to booked in 25 minutes', draw: 'demo_onboard_b.webp' },
  { concept: 'Two piles of paper side by side, a tall messy stack and one neat folder, a hand resting on the folder. No text.', focal: 'The neat folder', emotion: 'Satisfaction', composition: 'Messy stack left, folder right, hand entering from the right', colors: 'White paper, dark desk, teal folder', pairs: 'Stop onboarding clients by hand', draw: 'demo_onboard_a.webp' },
  { concept: 'Close up of a phone showing a calendar with one booked call, a welcome email open on a laptop behind it, shallow focus. No text.', focal: 'The booked call on the phone', emotion: 'Quiet win', composition: 'Phone sharp in the foreground, laptop soft behind', colors: 'Cool screen light, warm desk, one orange accent', pairs: 'The welcome email AI writes for every client', draw: 'demo_onboard_b.webp' },
];

export const DESCRIPTION = (chapters) => `Client onboarding took me two hours per client. Here is the AI onboarding system that does it in 25 minutes: intake form, welcome email, kickoff doc and booking link.

In this video:
- The eight intake questions that cover everything
- The prompt that writes a welcome email in your own voice
- A kickoff doc template the AI fills from the form
- The booking setup that ends the back and forth

Get the intake questions, the email prompt and the doc template in the free Solo Stack Starter Kit: https://example.com/starter-kit
${chapters ? '\n' + chapters + '\n' : ''}
Solo Stack is about simple AI workflows for freelancers and one-person businesses. New video every week.`;

export const TAGS = ['client onboarding', 'client onboarding process', 'ai for freelancers', 'freelance client onboarding', 'onboarding automation', 'claude for business', 'chatgpt for freelancers', 'welcome email template', 'kickoff meeting', 'freelancer systems', 'solopreneur tools', 'one person business'];
export const PINNED = 'How long does onboarding a new client take you right now? Tell me below. The intake questions and email prompt are in the free Starter Kit: https://example.com/starter-kit';

/* ---------- remixing an outlier: three ideas per kind of source ---------- */
const LIST = /^(\d+|ten|five|three|seven|nine|twelve)\b|\b\d+\s+(ways|tools|things|mistakes|apps|prompts|workflows|tips|habits|skills|mods|settings|ideas|lessons)\b/i;
const TEST = /\b(tested|tried|i spent|i let|i gave|vs\.?|versus|review|experiment|challenge|for \d+ (days|hours|weeks))\b/i;
const TUTORIAL = /\b(how to|tutorial|step.by.step|guide|build|set ?up|course|explained|walkthrough)\b/i;
const FORMATS = {
  list: ['Big-number use-case list', 'Steal this / copy these', 'Upgrade / money lists'],
  test: ['New AI tool tested', 'Extreme experiment', 'AI agent runs a business function', 'AI news reaction', 'Debate / challenge'],
  tutorial: ['Tutorial / how-to', 'GHL tutorial / news', 'Compressed expertise', 'Insider workflow reveal', 'Reverse engineer'],
};
export function remixKind(title, format) {
  for (const [k, list] of Object.entries(FORMATS)) if (list.includes(format)) return k;
  const t = String(title || '');
  if (LIST.test(t)) return 'list';
  if (TEST.test(t)) return 'test';
  if (TUTORIAL.test(t)) return 'tutorial';
  return 'story';
}
const MECHANISM = {
  list: 'A numbered list of real uses promises a lot of value in one sitting, and each item is a small win viewers can copy.',
  test: 'A real test with a verdict answers the question viewers already have, and the result keeps them watching to the end.',
  tutorial: 'A step by step build with the screen on show lets viewers follow along and finish with something working.',
  story: 'A personal story with a clear turning point makes the advice feel earned, and viewers stay to hear how it ends.',
};
export const REMIX = {
  list: [
    { title: '9 AI workflows that run my one-person business', alt_titles: ['The 9 workflows behind my four day week', 'My 9 favorite AI workflows for client work'], hook: 'Nine workflows run most of my business while I do the actual client work. Number six took ten minutes to set up.', angle: 'A close adaptation: nine short demos, one per workflow, each with the time it saves every week.', framework: 'Big-number use-case list', pillar: 'Education and entertainment', format: 'List of workflows', thumbnail: 'Nine small paper cards pinned to a cork board in a neat grid, one card lit by a desk lamp. No text.', cta: 'Solo Stack Starter Kit' },
    { title: 'I replaced 7 client tasks with AI. 2 went badly', alt_titles: ['7 client tasks I handed to AI, ranked', 'What happened when AI took 7 of my client tasks'], hook: 'I handed seven client tasks to AI for a month. Five got better. Two I had to take back, and one of them nearly cost me a client.', angle: 'A bolder take: the same list format with honest scores, including the two failures and why they failed.', framework: 'Big-number use-case list', pillar: 'Narrative framing', format: 'Before and after', thumbnail: 'Seven sticky notes on a monitor edge, five with a check mark and two crossed out in red. No text.', cta: 'Workflow Weekend' },
    { title: 'Copy my 5 starter workflows for solo businesses', alt_titles: ['The 5 workflows I would set up first', '5 AI workflows every freelancer should copy'], hook: 'If you only set up five workflows this year, make it these. You can copy all five today.', angle: 'Ties straight to the offer: the five workflows from the Starter Kit, shown quickly, with the download as the next step.', framework: 'Steal this / copy these', pillar: 'Offer differentiation', format: 'List of workflows', thumbnail: 'Five neat folders standing in a desk organizer, one pulled halfway out. No text.', cta: 'Solo Stack Starter Kit' },
  ],
  test: [
    { title: 'I tested the newest AI tools on a real client week', alt_titles: ['New AI tools, real client work: my scores', 'Which new AI tools survived a real client week'], hook: 'Five new AI tools, one real client week, and a score for each. Only two made it to Friday.', angle: 'A close adaptation: the same test format with client tasks instead of demos, scored on time saved and edits needed.', framework: 'New AI tool tested', pillar: 'Trends and news', format: 'Tool test', thumbnail: 'Five small boxes lined up on a desk, two with their lids open and glowing softly. No text.', cta: 'Solo Stack Starter Kit' },
    { title: 'I let AI run my business for 7 days. What broke', alt_titles: ['7 days of AI running my business', 'AI ran my one-person business for a week'], hook: 'For seven days, AI answered my emails, sent my invoices and booked my calls. On day four, something broke.', angle: 'A bolder take: a full week handed over, with a daily log, the one real failure and what stayed automated after.', framework: 'Extreme experiment', pillar: 'Narrative framing', format: 'Experiment', thumbnail: 'An empty office chair at a desk with a laptop open and a sticky note on the screen, morning light. No text.', cta: 'Workflow Weekend' },
    { title: 'The only 3 AI tools a freelancer needs this year', alt_titles: ['3 AI tools are enough for freelancers', 'I tested dozens of AI tools. Keep these 3'], hook: 'I tested dozens of AI tools this year. A freelancer needs three, and I will show you exactly how I use each one.', angle: 'Ties to the offer: the tested shortlist, each tool shown inside one workflow from the Starter Kit.', framework: 'New AI tool tested', pillar: 'Offer differentiation', format: 'Tool test', thumbnail: 'Three objects on an empty desk: a notebook, a phone and a laptop, evenly spaced, soft shadows. No text.', cta: 'Solo Stack Starter Kit' },
  ],
  tutorial: [
    { title: 'Build your first client workflow in 20 minutes', alt_titles: ['Your first AI client workflow, step by step', 'Set up one client workflow today'], hook: 'In the next 20 minutes you will build your first client workflow, even if you have never automated anything.', angle: 'A close adaptation: the same step by step format, one workflow from blank screen to running, with a test client.', framework: 'Tutorial / how-to', pillar: 'Education and entertainment', format: 'Tutorial / how-to', thumbnail: 'A laptop with a blank canvas on screen next to a kitchen timer set to 20, morning light. No text.', cta: 'Solo Stack Starter Kit' },
    { title: 'The AI setup that answers client emails for me', alt_titles: ['How AI drafts my client emails', 'My client email setup, step by step'], hook: 'Most of my client emails are drafted before I open my inbox. Here is the setup, step by step.', angle: 'A bolder take: one specific, high value workflow built in full, with the human check that keeps it safe.', framework: 'Insider workflow reveal', pillar: 'Education and entertainment', format: 'Tutorial / how-to', thumbnail: 'An inbox on a laptop with three neat drafts waiting, a cup of tea steaming beside it. No text.', cta: 'Workflow Weekend' },
    { title: 'Set up my whole Solo Stack in one afternoon', alt_titles: ['My full freelance system in one afternoon', 'Build my client system with me'], hook: 'Give me one afternoon and you will have the same client system I use, from intake to invoice.', angle: 'Ties to the offer: a condensed version of the Workflow Weekend build, with the course as the next step.', framework: 'Tutorial / how-to', pillar: 'Offer differentiation', format: 'Tutorial / how-to', thumbnail: 'A tidy desk at golden hour with a laptop, a notebook and a coffee, everything in its place. No text.', cta: 'Workflow Weekend' },
  ],
  story: [
    { title: 'What I would do if I started freelancing today', alt_titles: ['Starting freelancing again with AI', 'My freelance restart plan'], hook: 'If I lost every client and started over today, I would do these four things in the first month.', angle: 'A close adaptation: the start over format with your own path, rebuilt with the workflows you use now.', framework: 'Start over / year framework', pillar: 'Narrative framing', format: 'Talking head', thumbnail: 'An empty desk with a single notebook open to a blank page, a pen beside it, sunrise light. No text.', cta: 'Workflow Weekend' },
    { title: 'The week I almost quit freelancing', alt_titles: ['I nearly quit freelancing. This fixed it', 'The admin week that almost ended my business'], hook: 'Three years ago, admin ate every evening for a month, and I nearly quit. This is what changed.', angle: 'A bolder take: the personal low point, told straight, and the first workflow that turned it around.', framework: 'Mindset / story', pillar: 'Narrative framing', format: 'Story', thumbnail: 'A desk lamp lit late at night over a pile of papers, a window dark behind. No text.', cta: 'Solo Stack Starter Kit' },
    { title: 'The 5 workflows I would hand a new freelancer', alt_titles: ['If you just started freelancing, set these up', '5 workflows for your first year of freelancing'], hook: 'If a friend started freelancing tomorrow, I would hand them these five workflows before anything else.', angle: 'Ties to the offer: the story frame leads into the five Starter Kit workflows as the gift you would give.', framework: 'Steal this / copy these', pillar: 'Offer differentiation', format: 'List of workflows', thumbnail: 'A small wrapped package on a desk next to a laptop, a handwritten tag facing away. No text.', cta: 'Solo Stack Starter Kit' },
  ],
};
export const remixWhy = (kind, src) => `"${src.title}" ${src.outlier ? `pulled ${src.outlier}x its channel's usual views` : 'beat its channel'}. ${MECHANISM[kind]}`;

/* ---------- AI Chat answers ---------- */
const A = {};
A['Give me five video ideas for this week, built on outliers that fit my channel. A title under 60 characters, a hook and why it should work for each.'] = `Five ideas for this week, each built on an outlier that fits Solo Stack.

**1. 12 ways I use AI to run a one-person business**
Hook: "These 12 workflows save me about a day a week. Number seven is the one my clients notice."
Why: Charlie Chang's 12 ways to use ChatGPT pulled 22.5x his usual views. A numbered list of real uses fits Workflow builds, your strongest pillar.

**2. Starting a solo business again: my 30 day AI plan**
Hook: "If I lost every client tomorrow, this is the 30 day plan I would follow."
Why: Sabrina Ramonov's 30 day start over video hit 8.9x. Every viewer pictures their own fresh start, and your workflows fill each week.

**3. I asked AI to improve my proposal 50 times**
Hook: "I told AI to make my proposal better, 50 times in a row. Around round 20 it started losing me the client."
Why: Nate Herk's 100 rounds of make it better reached 5.6x. Proposals tie the experiment to work your viewers get paid for.

**4. Claude's new small business skills, tested on client work**
Hook: "Anthropic just shipped 44 skills for small businesses. I ran six of them on a real client week."
Why: Ben AI's video on the release hit 4x. A real test answers the question your viewers have: is it worth turning on?

**5. What I would learn before any automation tool**
Hook: "Before you buy one more automation tool, learn the skill that made every workflow I built work."
Why: Nick Saraev's what I would learn instead video reached 4.6x. Practical contrarian advice from a builder earns trust and leads to Workflow Weekend.

My pick for this week is number 1. It is the fastest to film from workflows you already run, and every item can point to the Starter Kit.`;

A['Look at my board. Which video should I make next, and why? Then give me the very next step for it.'] = `Make **A week of content in one afternoon** next. It is in Filming and due today, the script is final and the B-roll list is ready, so recording is the only thing left before the edit.

Why this one first:
- It is the closest to done. Everything behind it on the board still needs writing or packaging.
- It fills Content systems, a pillar with nothing on the channel yet.
- It leads cleanly to the Starter Kit, since the post and newsletter prompts are in it.

After that, finish packaging **ChatGPT vs Claude for client emails**. The title and thumbnail are picked and it is due tomorrow, so the description check and end screen are all that is left.

**Your very next step:** open A week of content in one afternoon, press Teleprompter on the Script tab, and record the Hook and Step 1 before lunch. Tick Recorded when the last section is done.`;

A[STARTER_GAPS] = `Five problems your viewers keep running into that the channel has not covered yet, based on your Channel DNA and your board.

1. **Late payments.** Freelancers hate chasing money and rarely have a system for it.
   Title: "The polite AI follow up that gets invoices paid"
2. **Scope creep.** Clients ask for one small thing every week, and it adds up.
   Title: "How I say no to scope creep and keep the client"
3. **Moving to retainers.** Your viewers want steady work like your six retainers and do not know how to ask.
   Title: "How I turned 3 project clients into retainers"
4. **Weekly client updates.** Updates eat Friday afternoons.
   Title: "The 5 minute client update AI writes for me"
5. **Picking the first workflow.** Beginners freeze at the start, which is where the I am not technical objection comes from.
   Title: "Your first AI workflow, if you are not technical"

Start with number 5. It answers the most common objection in your DNA and points straight to the Starter Kit.`;

A['Plan a four part video series that leads viewers to what I sell, with a title and a hook for each part.'] = `**The Solo Stack Client System**, a four part series that ends at Workflow Weekend.

**Part 1: The 25 minute client onboarding I built with AI**
Hook: "A new client used to cost me two hours of copy and paste. Now it takes 25 minutes."
Role: The easy win. Viewers copy one workflow and download the Starter Kit.

**Part 2: The follow up system that runs after the kickoff call**
Hook: "Week two is when clients go quiet. This system makes sure I never do."
Role: Builds on part 1, so viewers who set up onboarding come back for the next piece.

**Part 3: The weekly client update AI writes for me**
Hook: "Every Friday my clients get an update before they ask for one, and I spend five minutes on it."
Role: Shows the system running week after week, which is where trust builds.

**Part 4: The full client system I run in a 4 day week**
Hook: "Onboarding, follow ups, updates and invoices, all on one screen, all in four days."
Role: Puts parts 1 to 3 together, then invites viewers to build the whole system in Workflow Weekend.

Publish one a week. End parts 1 to 3 with the Starter Kit and part 4 with Workflow Weekend, so each video has one call to action.`;

A[HOOK_QUESTION] = `Three tighter versions, each under 25 words:

1. "Onboarding a new client cost me two hours. Now it takes 25 minutes. I will build it with you right now."
2. "Here is a new client onboarded start to finish in 25 minutes: form, welcome email, kickoff doc and call booked."
3. "Two hours of copy and paste per client. I replaced all of it with four AI steps. Watch."

Number 1 keeps your before and after and promises the build, so it matches the title best.`;

// Asked about the sample video.
const V = {};
V['Read this video like a tough editor. Where would viewers click away, and how do I fix each spot?'] = `Three spots where viewers are most likely to leave, with a fix for each.

**1. The Setup, around 0:35.** Four tools listed before anything is shown feels like homework.
Fix: show the finished Harper Studio welcome email for three seconds first, then name the tools in one line.

**2. The old way, around 1:00.** Fourteen steps on screen is a long scroll of something viewers already know.
Fix: keep three steps and the late welcome email story. Flash the full checklist for one second.

**3. Step 3, the kickoff doc.** It is the least visual part, and the story placeholder is still empty.
Fix: fill the story with the real client quote, and show the doc filling in at double speed.

One smaller note: the Call to action names three items. Lead with the one viewers just watched, the welcome email prompt, then mention the others.`;

V['Give me three stronger angles for this video, each with a title under 60 characters and a hook.'] = `**1. The timer angle**
Title: "I timed my client onboarding. 2 hours to 25 minutes"
Hook: "I put a timer on my old onboarding and my new one, same client, same day. Here is the gap."
Why: A visible timer gives the whole video a clock to follow and proves the claim as it goes.

**2. The client view**
Title: "What my clients see in their first 25 minutes"
Hook: "This is the first thing every new client gets from me, in the order they get it."
Why: Viewers picture their own clients receiving it, which makes the system feel worth copying.

**3. The mistake angle**
Title: "The onboarding mistake that almost cost me a client"
Hook: "A client waited three days for my welcome email. Here is the system that makes sure it never happens again."
Why: It leads with a real failure from your own stories, and your DNA says honest mistakes build the most trust.`;

V['Write a B-roll and screen recording shot list for this video, section by section.'] = `**Hook**
- Screen: the timer dropping from 2:00:00 to 0:25:00
- Camera: medium shot at the desk, coffee and notebook in frame

**Setup**
- Screen: the four tools open in tabs, one quick pass across them
- B-roll: hands on the keyboard, top down

**The old way**
- Screen: the old 14 step checklist, scrolling
- B-roll: sticky notes along the monitor edge

**Step 1: The intake form**
- Screen recording: building the Harper Studio form, question by question
- Zoom: the great first month question

**Step 2: The welcome email prompt**
- Screen recording: pasting the answers and the prompt, the email appearing
- Insert: the three old emails going in as examples

**Step 3: The kickoff doc**
- Screen recording: the template filling in, sped up
- Camera: reading the doc, a small nod

**Step 4: The booking link**
- Screen: the booking page with Tuesday and Thursday open
- Phone close up: the booking confirmation arriving

**Call to action and close**
- Screen: the Starter Kit page
- Camera: wide shot, laptop closing`;

V['Pull five Shorts ideas out of this video, each with a hook line and the moment it comes from.'] = `1. **The timer reveal**
Hook line: "Same client onboarding. Two hours before, 25 minutes now."
From: the Hook, with the timer graphic.

2. **The one question that saves the most time**
Hook line: "Ask every new client this one question."
From: Step 1, the great first month question.

3. **Make AI write like you**
Hook line: "Give AI three of your old emails first. Watch what happens."
From: Step 2, the welcome email prompt.

4. **The three day welcome email**
Hook line: "A client once waited three days for my welcome email."
From: The old way.

5. **Two days a week for calls**
Hook line: "My calendar only shows two days. Here is why."
From: Step 4, the booking rules.`;

export const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.?!\s]+$/, '');
const TABLE = new Map(Object.entries(A).map(([q, a]) => [norm(q), a]));
const VTABLE = new Map(Object.entries(V).map(([q, a]) => [norm(q), a]));
// The canned answer for a question, or '' when the demo has none. Video questions only fit the sample video.
export function answer(q, videoId = null, showcase = 'v_onboard') {
  const k = norm(q);
  if (VTABLE.has(k)) return videoId === showcase ? VTABLE.get(k) : '';
  return TABLE.get(k) || '';
}
export const isVideoQuestion = (q) => VTABLE.has(norm(q));

/* ---------- Optimize: reviews of the sample channel's own videos ---------- */
const OPT = {
  m_notion: {
    cause: 'topic', titleScore: 4,
    verdict: 'This is the only tool comparison on the channel, and it is your weakest upload. "The AI tools I use every day" and "How I run 6 clients in 4 days" both lead with you and a result. This one leads with two products the viewer can compare anywhere, so it competes with much larger review channels.',
    titleNotes: ['It names two tools and no outcome, so there is nothing to be curious about.', '"One person business" is the right audience, but it sits at the end where phones cut it off.', 'Your winners start with "I" or "How I". This one has no person in it.'],
    titles: [
      { text: 'I ran my business in Notion for 30 days', framework: 'Time-bound test', why: 'Borrows the first person result from "How I run 6 clients in 4 days".' },
      { text: 'Why I left ClickUp as a one person business', framework: 'Contrarian choice', why: 'Turns a neutral comparison into a decision with a reason behind it.' },
      { text: 'The one tool that runs my whole client week', framework: 'Single answer', why: 'Follows "The AI tools I use every day", your best video, but narrows it to one.' },
      { text: 'Notion or ClickUp? I tried both with real clients', framework: 'Tested for you', why: 'Keeps the search terms and adds proof that the answer comes from client work.' },
      { text: 'My client dashboard, built in one afternoon', framework: 'Build with me', why: 'Shows the outcome of the tool choice instead of the choice.' },
      { text: 'Stop comparing tools. Run clients like this', framework: 'Pattern interrupt', why: 'Speaks to the viewer who is stuck choosing, which is the real problem behind the search.' },
    ],
    thumbs: [
      { concept: 'Your face on the left looking at one laptop screen showing a clean client board. A second laptop sits closed and pushed to the edge of the desk.', pairs: 'Why I left ClickUp as a one person business', why: 'One open and one closed laptop tells the decision without any words.' },
      { concept: 'A wall calendar with 30 days crossed off and a single tidy dashboard on a monitor beneath it, warm desk light.', pairs: 'I ran my business in Notion for 30 days', why: 'Matches the calendar idea from your best performing thumbnail.' },
      { concept: 'A hand closing a cluttered browser window full of tabs, with one calm full screen board left behind it.', pairs: 'The one tool that runs my whole client week', why: 'Before and after in one frame, readable at phone size.' },
    ],
    opening: 'I ran every client project in Notion for 30 days, then did the same in ClickUp. Here is which one a one person business should pick, and the board I still use.\n\nThe board template is in the free Starter Kit: https://example.com/starter-kit',
    first: 'Retitle it to "I ran my business in Notion for 30 days" now, then plan a new video on the topic.',
    remake: { worth: true, angle: 'A build along video: set up the one client board you use every week, start to finish, in the tool you chose. The comparison becomes a two minute aside instead of the whole video.' },
  },
  m_plan: {
    cause: 'title', titleScore: 6,
    verdict: 'The topic matches your winners: a weekly rhythm with a number in it, like "How I run 6 clients in 4 days". It landed at typical views because the title promises a planning method, which sounds like work, where the winner promised days off.',
    titleNotes: ['"20 minutes" is specific and believable, which is a strength.', 'It is 46 characters before the payoff, and the payoff is "plan", not a result the viewer wants.', 'Nothing says what the plan gets them: fewer late nights, a free Friday, no missed deadlines.'],
    titles: [
      { text: 'My 20 minute Monday that runs the whole week', framework: 'Numbers in the title', why: 'Keeps your number and moves the result to the end, like your 6 clients title.' },
      { text: 'I plan 6 clients in 20 minutes. Here is how', framework: 'Two numbers', why: 'Reuses the two number pattern from your second best video.' },
      { text: 'The weekly plan that gave me Fridays off', framework: 'Outcome first', why: 'Leads with the result your audience wants instead of the method.' },
      { text: 'Stop planning your week like an employee', framework: 'Pattern interrupt', why: 'Names the mistake a new freelancer is making without knowing it.' },
      { text: 'How I never miss a client deadline', framework: 'Never again', why: 'Trades the method for the fear it removes.' },
      { text: 'One page, 20 minutes, a whole week of clients', framework: 'Stacked specifics', why: 'Three concrete details read fast on a phone.' },
    ],
    thumbs: [
      { concept: 'A single sheet of paper with a hand drawn week on it, held up to the camera, with a kitchen timer showing 20 on the desk.', pairs: 'One page, 20 minutes, a whole week of clients', why: 'The timer and the page carry both numbers without text.' },
      { concept: 'A wall calendar with Friday circled and left empty, laptop closed below it.', pairs: 'The weekly plan that gave me Fridays off', why: 'Repeats the image that worked on your 6 clients video.' },
      { concept: 'Split frame: left side a desk buried in sticky notes, right side the same desk with one notebook open.', pairs: 'Stop planning your week like an employee', why: 'A before and after the viewer recognises in a second.' },
    ],
    opening: 'Every Monday I spend 20 minutes on one page, and that page runs six client projects for the week. Here is the page and how I fill it in.\n\nGet the template in the free Starter Kit: https://example.com/starter-kit',
    first: 'Change the title to "The weekly plan that gave me Fridays off" and keep the thumbnail for now.',
    remake: { worth: false, angle: '' },
  },
};
// Videos without a written review get one built from the channel's own winners.
export function optimize(v, others) {
  if (OPT[v.id]) return OPT[v.id];
  const best = others[0] || { title: 'your best video', outlier: 1 };
  const strong = v.outlier >= 1.5;
  return {
    cause: strong ? 'unclear' : 'title', titleScore: strong ? 8 : 6,
    verdict: strong
      ? `This one is at ${v.outlier}x your typical views, so the packaging is working. It sits next to "${best.title}" at ${best.outlier}x. The titles below are for testing once views flatten, not a fix.`
      : `This sits at ${v.outlier}x your typical views, behind "${best.title}" at ${best.outlier}x. The topic is close to your winners, so the title is the first thing to test.`,
    titleNotes: [strong ? 'First person and specific, which matches every winner on the channel.' : 'It describes the video instead of promising a result.', 'A number or a timeframe would make the claim concrete.'],
    titles: [
      { text: 'What I changed after 30 days of client work', framework: 'Time-bound test', why: `Borrows the timeframe pattern that sits behind "${best.title}".` },
      { text: 'The one workflow I would set up first', framework: 'Single answer', why: 'Narrows the promise to one thing the viewer can do today.' },
      { text: 'I tried this for a week. Here is what happened', framework: 'Result reveal', why: 'Opens a loop the first minute of the video can close.' },
      { text: 'How I save 5 hours a week on client admin', framework: 'Numbers in the title', why: 'Leads with the outcome your audience came for.' },
    ],
    thumbs: [
      { concept: 'Your face on the left, a laptop on the right showing one clear result on screen, warm desk light.', pairs: 'How I save 5 hours a week on client admin', why: 'One focal point that reads at phone size.' },
      { concept: 'A wall clock and a closed laptop on a tidy desk in late afternoon light.', pairs: 'The one workflow I would set up first', why: 'Shows the result, time back, instead of the tool.' },
    ],
    opening: 'Here is the one change that made the biggest difference to my client week, and how to set it up yourself.\n\nThe workflow is in the free Starter Kit: https://example.com/starter-kit',
    first: strong ? 'Leave this one alone and reuse its pattern on your next video.' : 'Test the first title below for a week before touching the thumbnail.',
    remake: { worth: false, angle: '' },
  };
}

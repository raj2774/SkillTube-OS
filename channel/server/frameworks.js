// Reference patterns the AI draws on for ideas and titles. Concepts are angles that keep beating channel averages;
// title frameworks are fill-in-the-blank structures grouped by type.

const CONCEPTS = [
  ["I Would've (Achieved Impressive Goal) Earlier If I Knew This", ['I Would\'ve Hit 10K Subscribers Earlier If I Knew This', 'I Would\'ve Retired Earlier If I Knew This']],
  ['The New Way to (Achieve Desired Result) in (Current Year)', ['The New Way to Land High Ticket Clients in 2026', 'The New Way to Master Piano Quickly in 2026']],
  ['Every (Interesting Niche Thing) Explained in (X) Minutes', ['Every Investing Strategy Explained in 7 Minutes', 'Every Productivity Technique Explained in 12 Minutes']],
  ['How I (Impressive Achievement) at (Surprising Age) So You Can Just Copy Me', ['How I Got 1 Million TikTok Followers at 18 So You Can Just Copy Me']],
  ['Doing (Common Action) and Not (Desired Result)', ['Posting Daily on LinkedIn and Not Getting Followers', 'Eating 1,200 Calories and Not Losing Weight']],
  ['I Mastered (Niche Thing) With This One Simple Technique', ['I Mastered Video Editing With This One Simple Technique']],
  ['(X) Years of (Niche) Knowledge in (X) Minutes', ['10 Years of Fitness Knowledge in 10 Minutes']],
  ['(Leading Product or Method) is Horrible. So I Tried (the Alternative)', ['Zoom Calls are Horrible. So I Tried Group Workshops']],
  ["I Can't (Achieve Goal) No Matter What I Do (Proof of Effort)", ["I Can't Attract Clients No Matter What I Do (Posted Daily for a Year)"]],
  ['(Professionals or Authority Figures) HATE Me for Sharing Their SECRET', ['Business Coaches HATE Me for Sharing Their Client Attraction Secret']],
  ['I Changed ONE Simple Thing and (Achieved Cool Result)', ['I Changed ONE Simple Thing and Doubled My Monthly Dividend Income']],
  ['(Number) Reasons to (Dream Desire) as Soon as You Can', ['5 Reasons to Start Your Coaching Business as Soon as You Can']],
  ['What I Learned From My Failed (Big Project)', ['What I Learned From My Failed Online Coaching Program']],
  ['Are (Alternative Option) (Desirable Trait) Than (Typical Choice)?', ['Are Index Funds Safer Than Stock Picking?']],
  ['I Quit (Good Thing) After Learning (Number) Things About (Niche Topic)', ['I Quit My 9 to 5 After Learning 3 Things About Online Coaching']],
  ['I (Activity) a Day for (Long Time Frame) and This Happened', ['I Posted on Instagram Daily for 6 Months and This Happened']],
  ["Want to (Achieve Goal)? DON'T (Common Solution)", ["Want to Grow Your Business? DON'T Run Ads"]],
  ['Stop (Common Action) and Do This Instead', ['Stop Posting Daily Content and Do This Instead']],
  ['How to (Achieve Dream Outcome) Without (Common Concern)', ['How to Get Coaching Clients Without Running Ads']],
  ["How I'd Learn (Skill or Profession) If I Had to Start Over", ["How I'd Build an Online Coaching Business If I Had to Start Over"]],
];
const MORE_CONCEPTS = [
  "If I Started a YouTube Channel in (Year), I'd Do This", "I Built (X) (Things) in a Row to Prove It's Not Luck", 'How I Work (X) Hours a Day (and Still Hit Big Result)',
  'I (Did Skill) for 10,000+ Hours. This Is What I Learned', "This Is Boring, But You'll (Hit Milestone) Fast", 'Watch These (X) Minutes If You Want to (Result) in (Year)',
  'How to Get Ahead of 99% of People', 'Laziest Way to (Result) for Beginners', 'From (Start) to (End) in (X) Years. Here\'s What I Did',
  'Step by Step How I (Achieved X) So You Can Just Copy Me', '(Number) NEW (Ideas) With (Big Potential) in (Year)', 'The Silent (Trick) (Experts) Use to (Result)',
  'I Tried (Thing) for (X) Days', 'I Started (Business) From Scratch to Prove It\'s Not Luck', 'Stop (X) and 10X Your (Y)', "The Only (Topic) Guide You'll Ever Need",
  'I Make (Big Result) With One Skill', '(X) Years of (Topic) Knowledge in (Exact Runtime)', 'The Blueprint to (Result) as a Beginner (Year)',
];

const TITLES = {
  Listicle: ['[Number] Ways to [Action] That Actually Work', 'Top [Number] Tools You Need for [Action]', 'The Top [Number] [Items] to Try Right Now', '[Number] Shocking Facts About [Topic]', '[Number] Surprising Facts About [Topic]', '[Number] Expert Tested Strategies to Improve [Skill]', '[Number] Things Everyone Gets Wrong About [Topic]', '[Number] Hacks to [Solve Problem] Faster', "[Number] Things They Don't Tell You About [Topic]", '[Number] Things You Need to Know About [Topic]', "[Number] Signs You're Doing [Skill] Right (or Wrong)"],
  'Tutorial / How to': ['The Ultimate Guide to [Process]', 'How to Achieve [Result] in [Time Frame]', '[Number] Easy Steps to [Solve Problem]', 'How to [Action] Like an [Expert] Without [Common Pain]', 'Easily Master [Skill] in Only [Number] Days', 'Master [Skill] in [Number] Days on Easy Mode', '[Skill] for Beginners: Everything You Need to Know', "The Dos and Don'ts of [Process]", '[Number] Common Mistakes in [Process] and How to Avoid Them', 'How I [Achieve Result] in [Time Frame]', 'The Secret to [Skill] in [Niche]'],
  'Challenge / Experiment': ["I Tried [Action] for [Time Frame]: Here's What Happened", 'I Survived [Action]', 'Why I [Action] Every Day (And Why You Should Too)', 'I [Action] With No Experience', 'I [Expensive Activity] for Only [Low Price]', 'I Did Nothing But [Action] for [Time Frame]', "I Did Nothing But [Action] for [Time Frame] and Here's What Happened", 'I Tried [Action] in Difficult Places', 'I Tried [Action] in [Difficult Place]', '[Expert] Tries [Easy Task]', 'Expert [Skill] Tries [Difficult Task]', 'Expert [Skill] Tries [Easy Task]', '[Time Frame] Without [Habit]: Changed My Life', 'I Tried [Action] Without [Common Tool]'],
  'Story / Experience': ['How I Overcame [Problem] and What I Learned', 'Why I Stopped [Habit]', 'The Biggest Mistake I Made in [Process] (And How I Fixed It)', 'My Journey From [Start] to [End]', 'The Day I [Event]: What Really Happened', 'How I Went From [Challenge] to [Result] in [Time Frame]', 'The Truth About My Experience With [Process]', 'What No One Tells You About [Experience]', 'The Hardest Part of [Action], and How I Got Through It', 'The Moment I Realized [Lesson]'],
  Comparison: ['[Largest Thing] vs [Smallest Thing]', '1 [Noun] vs 100 [Noun]', '[Old Method] vs [New Method]', '[Most Expensive] vs [Least Expensive]', 'Is [Choice] Better Than [Choice]?', 'I Tried Every [Item]', 'I Tested Every [Item]', '[Slowest] vs [Fastest]', '[Product] Showdown: Which Is Really Better?', 'Would You Rather [Choice] or [Choice]?', '[Highest Rated] vs [Lowest Rated]'],
  Investigative: ['I Explored the Hidden [Topic] of [Place]', 'The Lost [Topic] in [Common Place]', 'I Investigated the Most [Adjective] [Topic] in [Place]', 'The [Place] Where [Event] Keeps Happening', "Inside [Company]: What They Don't Want You to Know", '[Time] in [Place]', 'I Spent a Day Inside the Only [Topic]', 'I Visited the Last Known [Topic]', 'What Really Happens at [Place]?', "What's the Point of [Skill]?", 'What Happens If [Future Event]?'],
  Educational: ['The Complete Guide to Understanding [Concept]', "Why [Experts] Aren't [Common Belief] Anymore", 'The Biggest Lie About [Topic]', 'The Shocking Reality of [Job]', 'The Dark Truth of [Skill]', "[Popular Opinion] Is Completely Wrong: Here's Why", 'Busting [Number] Myths About [Action]', 'A Simple Explanation of [Topic]', 'The Future of [Topic]', "[Industry]'s [Topic] Problem", 'How I Would Learn [Skill] (If I Could Start Over)', 'Watch These [Number] Minutes If You Want to [Result] in [Year]', 'Step by Step How I [Achievement] So You Can Just Copy Me', 'The Blueprint to [Skill] as a Beginner in [Year]', 'How to Get [Result] in [Year] (Complete Masterclass)', "The Only [Topic] Guide You'll Ever Need", 'Beginners Guide to [Skill] in [Year] ([X] Hours)'],
  Comedy: ["[Number] Things You'll Only Understand If You're a [Topic]", 'The Struggles of [Everyday Situation]', 'What [Person] Really Says vs What They Mean', 'If [Object] Could Talk', '[Number] Types of People You Meet at [Place]', '[Famous Show] but in [Ridiculous Setting]', '[Number] Things Nobody Warns You About [Topic]', '[Number] Signs You Might Be [Topic]', 'A Day in the Life of [Person]', "The Ultimate Guide to [Topic] but It's Useless"],
  'Review / Product': ['My First Impressions on [Product]', 'Is [Product] Worth the Hype?', "The Best Features of [Product] You Didn't Know About", 'The Truth About [Product]', '[Product] vs [Competitor]: Which Is Better for [Action]?', "I Tested [Product] for [Time Frame]: Here's What I Think", '[Product] Unboxing and Setup: Step by Step', '[Product] Review After [Time Frame]: Worth It?', 'Is [Product] Really Worth Switching To?', 'My Honest Opinion on [Product] After [Time Frame]'],
  Explainer: ['[Topic], Explained', 'The Secret Economics of [Topic]', 'Why Every [Topic] Has [Characteristic]', 'The Real Reason [Common Item] Is [Characteristic]', "Here's What Happens When You [Common Action]", 'Why All [Common Item] Are Wrong', "The Most Important [Topic] You've Never Heard About", '[Common Action] Could Have Been Very Different', 'How Many [Topic] Does It Take to [Action]?', 'Why Everyone Is Obsessed With [Uncommon Topic]'],
};

const conceptsText = () => CONCEPTS.map(([p, ex], i) => `${i + 1}. ${p} (e.g. ${ex.join('; ')})`).join('\n') + '\nMore proven patterns: ' + MORE_CONCEPTS.join('; ') + '.';
const titlesText = () => Object.entries(TITLES).map(([k, v]) => `${k}: ${v.join(' | ')}`).join('\n');
const count = () => Object.values(TITLES).reduce((a, v) => a + v.length, 0);

export { CONCEPTS, MORE_CONCEPTS, TITLES, conceptsText, titlesText, count };

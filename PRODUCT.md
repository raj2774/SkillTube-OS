# Product

<!-- impeccable:product-schema 1 -->

Facts marked (inferred) come from the repository and the owner's requests, not from an interview. The owner asked to be asked nothing, so they stand until the owner corrects them.

## Platform

web

## Users

One YouTube creator per copy: the channel owner, working alone. Each copy of YouTube OS belongs to one person and one channel.

Their day with it (inferred): in the morning they read the new ideas and pick what to make next; later in the day and into the evening they write outlines and scripts, choose titles and thumbnails, and move videos along the board toward published.

## Product Purpose

YouTube OS runs a YouTube channel's content work in one place. The creator fills in twelve cards about the channel and the business (Channel DNA), and an AI reads outlier videos that pulled far more views than their channel usually gets, and writes fresh video ideas each morning. Every video then moves across a board from idea to published, with its own outline, script, titles, thumbnails and publishing details, and an AI chat that knows the channel.

Success (inferred): the creator opens it each morning, picks what to make, and ships better packaged videos with less time in front of a blank page.

## Positioning

Ideas start from the creator's own Channel DNA crossed with real outlier videos, and that same context follows each video through outline, script, titles and thumbnail to published.

## Operating Context

- Runs in HighLevel AI Studio on Cloudflare Workers. Work is saved in the app's Cloud storage, in one private bucket.
- The creator brings their own AI key (Claude, OpenAI, OpenRouter or Perplexity) and, if they want live numbers, a YouTube Data API key. An Apify token turns on live search across all of YouTube.
- Research libraries ship with the app: 332 outlier videos, 181 offers sold through YouTube, the top paid Skool communities in 31 categories, and a 36 item studio gear list. All are snapshots from November 2026.
- AI work (ideas, outlines, scripts, titles, thumbnails, chat) can take minutes and shows its progress while it runs.

## Capabilities and Constraints

- Pages: Today, Ideas, Content (board, list and calendar across eight stages: Idea, Outline, Script, Filming, Editing, Packaging, Scheduled, Published), one page per video (Overview, Outline, Script, Titles, Thumbnails, Publish), AI Chat, Outliers, Offers, Educators, YouTube setup, Channel DNA, Connections and Settings.
- Scripts keep saved versions, show word count and runtime, and open in a teleprompter.
- AI drawn thumbnails are text free by default.
- One owner per copy. The app has a public address, so it always asks its owner to sign in before it shows any work.
- The app itself is a static front end (plain ES modules and one stylesheet in `public/`) plus a server in `channel/server/`, both served through TanStack Start routes.
- Some internal names keep the earlier "YouTube OS" name: backup files, `YTOS_` settings and the sign-in cookie.

## Brand Commitments

- Name: YouTube OS, chosen by the owner to replace YouTube OS.
- The owner wants world class branding at the level of Perplexity, Claude and ElevenLabs. Those products set the craft bar, not the look.
- Persistent left side navigation.
- Light mode by default, with a dark mode.
- Every error says what to do next and links to the place to fix it.
- Copy is plain and specific: no hype, no exclamation marks, no em or en dashes.
- Motion is quick and natural, never floaty.
- The app no longer borrows YouTube's own look or logo (inferred from the rename away from YouTube OS).
- The look follows the owner's 1 Page Youtube Planner, set on 2026-11-30: a grey page of white shadow cards, Geist type, black for primary and chosen, no colour accent. Earlier looks, now replaced: a white rounded window on a warm cream canvas with a bright orange accent. The owner set the structure from a reference on 2026-11-27 and asked for the warm, orange palette on 2026-11-28. It replaced the earlier red brand colour and a first sky blue version.

## Evidence on Hand

- Example lists in `public/data/` (outliers, offers, educators, studio).
- No testimonials, user counts or results exist. None may be invented.

## Product Principles

1. The channel comes first: every idea, title, thumbnail and script is written from the Channel DNA.
2. Show the evidence: an idea carries the outlier videos it came from.
3. One place per video: everything about a video lives on its own page.
4. No dead ends: every empty or error state names the next step and links to it.
5. The work belongs to the owner: export it any time, and keys never leave the server.

## Accessibility & Inclusion

WCAG 2.2 AA contrast in both themes, full keyboard use, and reduced motion respected (inferred standard; no product specific requirement was stated).

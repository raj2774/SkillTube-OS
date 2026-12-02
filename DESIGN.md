---
name: YouTube OS
description: A quiet grey page of white cards for running a YouTube channel, from outlier idea to published video.
colors:
  n0: "#ffffff"
  n1: "#f6f6f6"
  n2: "#ececec"
  n3: "#e3e3e3"
  n4: "#d0d0d0"
  n5: "#9a9a9a"
  n6: "#6b6b6b"
  n7: "#4a4a4a"
  n8: "#262626"
  n9: "#1a1a1a"
  n10: "#111111"
  stage-outline: "#8e71d6"
  stage-script: "#4087de"
  stage-filming: "#c9690c"
  stage-editing: "#c95a8b"
  stage-packaging: "#009bbe"
  stage-scheduled: "#00a286"
  stage-published: "#369e4e"
  state-error: "#c22826"
  state-warning: "#a0600b"
  state-success: "#257c3a"
typography:
  display:
    fontFamily: "Geist, Helvetica Neue, Helvetica, Arial, system-ui, sans-serif"
    fontSize: "46px"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "-0.025em"
  mono-label:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.08em"
  headline:
    fontFamily: "Geist, Helvetica Neue, Helvetica, Arial, system-ui, sans-serif"
    fontSize: "35px"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  section:
    fontFamily: "Geist, Helvetica Neue, Helvetica, Arial, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.15
  title:
    fontFamily: "Geist, Helvetica Neue, Helvetica, Arial, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "Geist, Helvetica Neue, Helvetica, Arial, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist, Helvetica Neue, Helvetica, Arial, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  xs: "6px"
  sm: "10px"
  md: "12px"
  lg: "12px"
  xl: "12px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.n10}"
    textColor: "{colors.n0}"
    rounded: "{rounded.sm}"
    height: "38px"
    padding: "0 15px"
  button-create:
    backgroundColor: "{colors.n10}"
    textColor: "{colors.n0}"
    rounded: "6px"
    height: "40px"
    padding: "0 16px 0 12px"
  button-secondary:
    backgroundColor: "{colors.n0}"
    textColor: "{colors.n10}"
    rounded: "{rounded.sm}"
    height: "38px"
    padding: "0 15px"
  chip:
    backgroundColor: "{colors.n2}"
    textColor: "{colors.n10}"
    rounded: "{rounded.pill}"
    height: "32px"
    padding: "0 13px"
  chip-selected:
    backgroundColor: "{colors.n10}"
    textColor: "{colors.n0}"
  input:
    backgroundColor: "{colors.n0}"
    textColor: "{colors.n10}"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "8px 12px"
  nav-item:
    backgroundColor: "{colors.n2}"
    textColor: "{colors.n7}"
    rounded: "6px"
    height: "40px"
    padding: "0 12px"
  nav-item-active:
    backgroundColor: "{colors.n0}"
    textColor: "{colors.n10}"
  rank:
    backgroundColor: "{colors.n2}"
    textColor: "{colors.n10}"
    rounded: "{rounded.sm}"
    height: "34px"
    padding: "0 6px"
  rank-pick:
    backgroundColor: "{colors.n10}"
    textColor: "{colors.n0}"
  card:
    backgroundColor: "{colors.n0}"
    textColor: "{colors.n10}"
    rounded: "{rounded.lg}"
    padding: "20px"
  hero:
    backgroundColor: "{colors.n10}"
    textColor: "{colors.n0}"
    rounded: "{rounded.lg}"
    padding: "24px"
---

# Design System: YouTube OS

## Overview

**Creative North Star: "The Planner Page"**

YouTube OS looks like the owner's 1 Page Youtube Planner: a quiet grey page of white cards. On 2026-11-30 the owner asked for the app to match that planner, which replaced the warm cream and orange look, the mono labels, the gradient accent word and the tight 5 to 10px corners that came before.

Hierarchy comes from weight and tone, not colour. Black does every primary and chosen thing. The only colours left are the red logo, the stage dots, state colours (error, warning, success) and real thumbnails and brand marks.

**Key characteristics**
- Grey page (#f6f6f6), white cards, no outlines: a card is declared by a soft shadow.
- Geist in three weights: 400 text, 500 controls and labels, 600 headings.
- Black primary buttons and selections; white secondary buttons with the card shadow.
- 12px card corners, 10px controls, 8px fields, pill tags and chips.
- A white sidebar and a white top bar, each divided from the page by one hairline.

## Colors

One neutral ramp, n0 to n10, with no tint: n0 #ffffff cards, n1 #f6f6f6 page and wells, n2 #ececec chips and thumbnail placeholders, n3 #e3e3e3 hairlines, n6 #6b6b6b muted text, n10 #111111 text and primary.

Dark theme: page #0e0e0e, cards #1a1a1a, raised #262626, hairlines #262626, text #f6f6f6. Primary inverts to a light button with dark text.

- **The pick, links, focus rings and selections are ink.** Links are underlined so they still read as links.
- **Logo red** (#e0201b to #ff4a3d tile, #d3221b wordmark accent) belongs to the logo only.
- **Stage and state colours** keep their meaning and appear only as small dots, pills and error text.

### Named rules
**No Colour Accent.** Nothing in the interface is coloured to draw attention. Use weight, size or a black fill.
**The One Ramp Rule.** Every grey on screen comes from n0 to n10.

## Typography

Geist for everything; Geist Mono only for code and masked keys.

- **Greeting** 34px, 600, -0.025em.
- **Page title** 30px, 600, -0.025em.
- **Section** 22px, 600, -0.02em.
- **Card title** 16px, 600, -0.01em.
- **Body** 15px, 400, line height 1.5.
- **Label** 13px, 500, sentence case, muted. No uppercase, no tracking.

## Layout

Desktop: a 256px white sidebar, a 64px white top bar, and the grey page. Content has 32px side padding and a 1280px measure. Below 761px the sidebar becomes a drawer and a bottom bar appears.

## Elevation

Cards carry `0 1px 2px rgba(0,0,0,.06), 0 0 0 1px rgba(0,0,0,.03)` and no border. In dark theme the shadow becomes a one pixel light ring. Menus and dialogs use the two larger shadow tokens.

## Shapes

Cards and panels 12px. Buttons and header controls 10px. Fields and segmented options 8px. Tags, chips and count badges are pills. Avatars are 12px soft squares. Status dots, spinners and radio marks are round.

## Components

- **Buttons:** primary is black with white text; secondary is white with the card shadow; ghost is text only.
- **Segmented filters:** quiet text buttons; the chosen one is a white tile with the card shadow.
- **Tabs:** text with a 2px ink underline on the current tab.
- **Fields:** inside a card, a field is a grey (n1) well with 8px corners and no outline until focus.
- **Video cards:** the thumbnail fills the top of the card edge to edge, with the text and actions padded beneath.
- **Navigation:** 40px items with 10px corners; the current page is a grey (page colour) tile with 600 weight.
- **Doodles** on Today (`public/js/doodles.js`): hand-inked black brush drawings of a creator at work, each on a soft pastel tile (pink, cream, blue, mint). Subjects are moments from making videos: a light bulb with a play mark for a filament, a chart shooting up under a pinned thumbnail, a speech bubble holding a spark, a camera pointed at a screen. Lines are thick, round and slightly rough. The pastel tiles are the one place colour is decorative, and they stay behind the drawings only.
- **Connection cards** show each service's real brand mark on a grey tile.

## Do's and Don'ts

- **Do** put content in white cards on the grey page.
- **Do** use black for the one primary action in a view.
- **Do** keep labels in sentence case.
- **Don't** add a colour accent, a gradient or a tinted background, apart from the pastel tile behind a doodle.
- **Don't** mix illustration styles: no isometric art, stock icons or 3D next to the doodles.
- **Don't** outline cards; the shadow is the edge.
- **Don't** use uppercase mono labels or a second typeface.
- **Don't** use a play-button logo or YouTube's own look.

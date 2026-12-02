// Hand-inked doodles for Today: loose black brush lines over a soft pastel tile, each one a moment from
// making YouTube videos. doodle(name) returns inline SVG. Ink follows the text colour, so dark theme inverts.
// The lines are roughened with a small displacement filter so they read as drawn, not plotted.
const ROUGH = '<filter id="dd-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4"/></filter>';
const wrap = (tone, body) => `<svg class="doodle dd-${tone}" viewBox="0 0 200 150" aria-hidden="true" focusable="false"><defs>${ROUGH}</defs><rect class="dd-tile" x="12" y="36" width="176" height="104" rx="28"/><g class="dd-ink" filter="url(#dd-rough)">${body}</g></svg>`;

const D = {
  // An idea: a creator hugging a huge light bulb whose filament is a play mark.
  idea: wrap('pink', `
    <path class="dd-paper" d="M72 28c-21 0-36 15-36 34 0 13 7 22 16 29 5 4 7 9 7 14h27c0-5 2-10 7-14 9-7 16-16 16-29 0-19-16-34-37-34z"/>
    <path d="M60 113h25M63 120h19"/>
    <path class="dd-fill" d="M64 54v22l19-11z"/>
    <path d="M72 78v26"/>
    <path d="M30 37l-10-8M51 21l-5-11M73 16V5M95 21l6-11M16 66H5"/>
    <path d="M100 140c3-22 13-36 28-38 17-2 31 11 35 38"/>
    <path class="dd-paper" d="M129 50c9 0 16 7 16 16s-7 16-16 16-16-7-16-16 7-16 16-16z"/>
    <path class="dd-fill" d="M115 60c1-12 12-18 23-14 8 3 12 11 9 20-3-7-9-11-17-11-6 0-11 2-15 5z"/>
    <path d="M121 65c2-2 4-2 6 0M132 65c2-2 4-2 6 0M122 72c4 5 10 5 14 0"/>
    <path d="M152 100c6-10 10-22 11-36M163 62V45"/>
    <path class="dd-fill" d="M163 58c4 0 6 3 6 6s-3 6-6 6-6-3-6-6 2-6 6-6z"/>
    <path d="M110 114c-9 3-18 3-26 0"/>`),
  // An outlier: a creator pointing at a chart that shoots up, with the video's thumbnail pinned above it.
  outlier: wrap('cream', `
    <path class="dd-paper" d="M94 48l88-3 2 78-89 3z"/>
    <path d="M104 116h72"/>
    <path d="M106 108l12-22 10 16 12-30 10 18 15-36"/>
    <path d="M154 58l12-4 1 13"/>
    <path class="dd-paper" d="M86 12l46-2 1 30-46 2z"/>
    <path class="dd-fill" d="M103 18v16l14-8z"/>
    <path d="M110 42v5"/>
    <path d="M20 140c0-27 8-45 27-47 14-2 25 8 29 22"/>
    <path class="dd-paper" d="M48 50c8 0 14 6 14 14s-6 14-14 14-14-6-14-14 6-14 14-14z"/>
    <path class="dd-fill" d="M38 42c5 0 9 4 9 9s-4 9-9 9-9-4-9-9 4-9 9-9z"/>
    <path d="M53 62c1-2 3-2 5 0M50 70c3 3 7 2 9-1"/>
    <path d="M66 98c11-3 22-9 33-15"/>
    <path class="dd-paper" d="M58 102l23-5 7 31-23 5z"/>
    <path d="M66 110l12-3M68 118l12-3"/>`),
  // A question for the AI: a creator in a beanie, hands open, and a speech bubble holding a spark.
  ask: wrap('blue', `
    <path class="dd-paper" d="M20 28c0-8 6-14 14-14h36c8 0 14 6 14 14v17c0 8-6 14-14 14H52L39 72V59h-5c-8 0-14-6-14-14z"/>
    <path class="dd-fill" d="M52 22c1.6 7.5 5.5 11.4 13 13-7.5 1.6-11.4 5.5-13 13-1.6-7.5-5.5-11.4-13-13 7.5-1.6 11.4-5.5 13-13z"/>
    <path d="M80 140c2-25 15-41 38-41s35 16 38 41"/>
    <path d="M105 101v23h27v-23"/>
    <path class="dd-paper" d="M118 44c9 0 16 7 16 16s-7 16-16 16-16-7-16-16 7-16 16-16z"/>
    <path class="dd-fill" d="M101 56c0-13 8-22 18-22s17 9 17 22z"/>
    <path d="M100 60c-7 4-9 11-4 15-6 4-6 11 0 14M137 60c7 4 9 11 4 15 6 4 6 11 0 14"/>
    <path d="M110 64c2-2 4-2 6 0M122 64c2-2 4-2 6 0M112 70c4 4 10 4 13 0"/>
    <path d="M90 126c8 7 18 7 25 0M121 126c7 7 17 7 25 0"/>
    <path d="M168 30l5-9M176 44l10-3M160 20l-2-9"/>`),
  // The next step: a creator behind a camera, filming toward a big screen with a play mark.
  film: wrap('mint', `
    <path class="dd-paper" d="M96 20l90-3 3 72-92 3z"/>
    <path class="dd-fill" d="M130 38v34l30-17z"/>
    <path d="M136 93l-7 24M142 93l11 24"/>
    <path d="M22 150c2-29 12-47 33-49 18-2 31 12 35 31"/>
    <path class="dd-paper" d="M56 56c9 0 16 7 16 16s-7 16-16 16-16-7-16-16 7-16 16-16z"/>
    <path class="dd-fill" d="M41 68c0-13 9-20 20-18 8 1 14 9 12 17-5-6-12-9-20-7-5 1-9 4-12 8z"/>
    <path d="M49 72c2-2 4-2 6 0M51 79c3 3 8 3 11 0"/>
    <path class="dd-paper" d="M72 62h27v19H72z"/>
    <path class="dd-paper" d="M99 67l11-6v21l-11-6z"/>
    <path class="dd-paper" d="M84 50c3 0 6 3 6 6s-3 6-6 6-6-3-6-6 3-6 6-6zM73 53c2 0 4 2 4 4s-2 4-4 4-4-2-4-4 2-4 4-4z"/>
    <path d="M74 106c7-6 11-15 11-25"/>
    <path d="M84 12l3-8M72 20l-8-5M192 8l5-6"/>`),
};

export const doodle = (name) => D[name] || D.film;

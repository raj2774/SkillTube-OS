// Change this file to rebrand the app. The name, tagline, colors and fonts
// below are what the interface uses. The logo file is public/logo.svg.

export type Brand = {
  name: string;
  tagline: string;
  description: string;
  logo: string;
  favicon: string;
  colors: {
    ink: string;
    canvas: string;
    paper: string;
    accent: string;
    accentInk: string;
    themeColor: string;
    themeColorDark: string;
  };
  fonts: {
    sans: string;
    mono: string;
    stylesheet: string;
  };
};

export const brand: Brand = {
  name: "YouTube OS",
  tagline: "Plan, write and publish your videos in one place.",
  description:
    "A workspace for one YouTube channel: ideas, a content board, scripts, titles and thumbnails.",
  logo: "/logo.svg",
  favicon: "/logo.svg",
  colors: {
    ink: "#1c2430",
    canvas: "#f4f6f8",
    paper: "#ffffff",
    accent: "#2f6fed",
    accentInk: "#ffffff",
    themeColor: "#f4f6f8",
    themeColorDark: "#12161c",
  },
  fonts: {
    sans: "Source Sans 3",
    mono: "IBM Plex Mono",
    stylesheet:
      "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Source+Sans+3:wght@400;500;600;700&display=swap",
  },
};

// Injected after public/app.css so these values win in light mode.
// Dark mode keeps its own surface colors and still uses the accent and fonts.
export function brandCss(): string {
  const c = brand.colors;
  const f = brand.fonts;
  const sans = `'${f.sans}', 'Helvetica Neue', Helvetica, Arial, sans-serif`;
  const mono = `'${f.mono}', ui-monospace, 'SF Mono', Menlo, Consolas, monospace`;
  return [
    `:root{--f:${sans};--display:${sans};--mono:${mono};--brand:${c.accent};--brand-ink:${c.accentInk};}`,
    `html:not([data-theme='dark']){--n10:${c.ink};--n1:${c.canvas};--n0:${c.paper};--text:${c.ink};--canvas:${c.canvas};--bg:${c.paper};}`,
    `.logo img,.logo svg{flex:none;width:28px;height:28px;display:block}`,
    `.logo .os,[data-theme='dark'] .logo .os{color:var(--brand)}`,
    `.lock-form .mark img{width:48px;height:48px;display:block}`,
  ].join("\n");
}

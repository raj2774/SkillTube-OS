import { brand, brandCss } from "./brand.ts";

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[ch] ?? ch;
  });
}

// Fills the placeholders in src/app/index.html from src/config/brand.ts.
export function renderAppHtml(html: string): string {
  const json = JSON.stringify(brand).replace(/</g, "\\u003c");
  return html
    .replaceAll("__BRAND_NAME__", esc(brand.name))
    .replaceAll("__BRAND_DESCRIPTION__", esc(brand.description))
    .replaceAll("__BRAND_TAGLINE__", esc(brand.tagline))
    .replaceAll("__BRAND_THEME__", brand.colors.themeColor)
    .replaceAll("__BRAND_FONT_HREF__", brand.fonts.stylesheet.replace(/&/g, "&amp;"))
    .replaceAll("__BRAND_JSON__", json)
    .replaceAll("__BRAND_CSS__", brandCss())
    .replaceAll("'__PORT_5050__'", "''");
}

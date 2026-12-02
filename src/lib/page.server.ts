// Serves the app shell. The API lives on the same address, so the API base is empty.
// Name, colors and fonts come from src/config/brand.ts.
import appHtml from "../app/index.html?raw";
import { renderAppHtml } from "../config/render-page";

const page = renderAppHtml(appHtml);

export function appPage(): Response {
  return new Response(page, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "permissions-policy": "camera=(), microphone=(), geolocation=()",
    },
  });
}

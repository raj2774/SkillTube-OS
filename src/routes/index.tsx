import { createFileRoute } from "@tanstack/react-router";

// The home page is the YouTube OS app (src/app/index.html with public/js and public/app.css).
export const Route = createFileRoute("/")({
  server: {
    handlers: {
      GET: async () => (await import("../lib/page.server")).appPage(),
    },
  },
});

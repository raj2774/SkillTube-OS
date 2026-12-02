import { createFileRoute } from "@tanstack/react-router";

// Sign-in lives inside the app: the sign-in screen in public/js/app.js, backed by this app's
// Cloud users (channel/server/auth.js). This route keeps old /auth links working by sending
// them to the app, which shows the sign-in screen when nobody is signed in.
export const Route = createFileRoute("/auth")({
  server: {
    handlers: {
      GET: () => new Response(null, { status: 302, headers: { Location: "/" } }),
    },
  },
});

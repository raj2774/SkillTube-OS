import { createFileRoute } from "@tanstack/react-router";

// Every /api request goes to the YouTube OS API in channel/server.
async function handle({ request }: { request: Request }) {
  const { runChannel } = await import("../../lib/channel.server");
  return runChannel(request);
}

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      GET: handle,
      POST: handle,
      PUT: handle,
      PATCH: handle,
      DELETE: handle,
      OPTIONS: handle,
    },
  },
});

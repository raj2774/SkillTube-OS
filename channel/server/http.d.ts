// Types for the YouTube OS API handler (http.js), used by src/lib/channel.server.ts.
export function handle(
  request: Request,
  opts?: { waitUntil?: (promise: Promise<unknown>) => void },
): Promise<Response>;
export function withHeaders(res: Response, extra: Record<string, string>): Response;

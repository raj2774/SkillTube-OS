// Runs the YouTube OS API (channel/server/http.js) for every /api request.
type WaitUntil = (promise: Promise<unknown>) => void;
type WorkerRequest = Request & {
  waitUntil?: WaitUntil;
  runtime?: { cloudflare?: { context?: { waitUntil?: WaitUntil } } };
};

// On Workers the request carries waitUntil, which lets work finish after the tab closes.
function waitUntilOf(request: Request): WaitUntil | null {
  const r = request as WorkerRequest;
  if (typeof r.waitUntil === "function") return r.waitUntil;
  const ctx = r.runtime?.cloudflare?.context;
  if (ctx && typeof ctx.waitUntil === "function") return ctx.waitUntil.bind(ctx);
  return null;
}

export async function runChannel(request: Request): Promise<Response> {
  const { handle } = await import("../../channel/server/http.js");
  const waitUntil = waitUntilOf(request);
  if (!waitUntil) return handle(request);
  const work = handle(request, { waitUntil });
  // Saves started by this request finish even if the browser hangs up first.
  waitUntil(work.catch(() => undefined));
  return work;
}

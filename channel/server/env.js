// Settings from the host. In AI Studio they are Worker bindings (globalThis.__env__, set on every request);
// in local development they come from process.env.
export function env(name) {
  const b = globalThis.__env__;
  const v = b && typeof b[name] === 'string' ? b[name] : '';
  if (v) return v;
  try { return (typeof process !== 'undefined' && process.env && process.env[name]) || ''; } catch { return ''; }
}

// Asks the system for a port nothing else is using, so the tests never collide with other services.
import net from 'node:net';

// Ports fetch() refuses to call (the WHATWG bad port list) are skipped.
const BAD = new Set([1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080]);

export default async function freePort() {
  for (;;) { const p = await pick(); if (!BAD.has(p)) return p; }
}

function pick() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

/**
 * Local test harness for the lead Worker (backend/lead-worker/src/index.ts).
 * Runs the real Worker fetch handler inside Node (Node >= 23 strips TS types natively),
 * with an in-memory KV and local webhook "catchers" that append to qa-output/*.jsonl.
 *
 *   node scripts/dev-lead-server.mjs            → http://localhost:8787
 *   PUBLIC_LEAD_ENDPOINT=http://localhost:8787/ npm run build && npm run preview
 *
 * The quiz route (/quiz) is forwarded to a fake Make webhook that, like the real Make filter, answers {"ok":true} only
 * when the relay key is there. With TURNSTILE_SECRET set to Cloudflare's test secret (1x0000000000000000000000000000000AA),
 * the siteverify call is answered here too (dummy token passes, anything else fails): nothing leaves this computer.
 *
 * For development / QA only – production runs on Cloudflare Workers (see INTEGRATIONS.md).
 */
import http from 'node:http';
import { appendFileSync, mkdirSync } from 'node:fs';
import worker from '../backend/lead-worker/src/index.ts';

const PORT = Number(process.env.PORT || 8787);
const RELAY_KEY = 'local-relay-key';
mkdirSync('qa-output', { recursive: true });

const store = new Map();
const kv = {
  async get(k) { const v = store.get(k); if (!v) return null; if (v.exp && v.exp < Date.now()) { store.delete(k); return null; } return v.value; },
  async put(k, value, opts = {}) { store.set(k, { value, exp: opts.expirationTtl ? Date.now() + opts.expirationTtl * 1000 : 0 }); },
};

const env = {
  LEADS_KV: kv,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS || 'http://localhost:4321',
  WEBHOOK_URLS: `http://localhost:${PORT}/__catch`,
  QUIZ_WEBHOOK_URL: `http://localhost:${PORT}/__quiz`,
  QUIZ_RELAY_KEY: RELAY_KEY,
  RATE_LIMIT_PER_HOUR: process.env.RATE_LIMIT_PER_HOUR || '20',
  ...(process.env.TURNSTILE_SECRET ? { TURNSTILE_SECRET: process.env.TURNSTILE_SECRET } : {}),
};

// Cloudflare siteverify, answered locally (the Worker only ever calls it with the secret from env above)
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith('https://challenges.cloudflare.com/turnstile/v0/siteverify')) {
    const token = init.body instanceof FormData ? String(init.body.get('response')) : '';
    return Response.json(token === 'XXXX.DUMMY.TOKEN.XXXX' ? { success: true, hostname: 'example.com' } : { success: false, 'error-codes': ['invalid-input-response'] });
  }
  return realFetch(input, init);
};

http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  if (req.url === '/__catch') {
    appendFileSync('qa-output/leads.jsonl', body.toString() + '\n');
    res.writeHead(200).end('ok');
    return;
  }
  if (req.url === '/__quiz') {
    // like the Make scenario: the filter drops a lead without the relay key ("Accepted"), otherwise the row is added → {"ok":true}
    let lead = {};
    try { lead = JSON.parse(body.toString()); } catch { /* not json */ }
    if (lead.relay_key !== RELAY_KEY) { res.writeHead(200, { 'content-type': 'text/plain' }).end('Accepted'); return; }
    appendFileSync('qa-output/quiz-leads.jsonl', body.toString() + '\n');
    res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}');
    return;
  }
  const request = new Request(`http://localhost:${PORT}${req.url}`, {
    method: req.method,
    headers: { ...req.headers, 'cf-connecting-ip': req.socket.remoteAddress || '127.0.0.1' },
    body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : body,
  });
  const waits = [];
  const response = await worker.fetch(request, env, { waitUntil: (p) => waits.push(p), passThroughOnException() {} });
  await Promise.allSettled(waits);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(PORT, () => console.log(`lead worker harness on http://localhost:${PORT}`));

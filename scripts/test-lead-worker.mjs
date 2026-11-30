/**
 * Security tests for the lead Worker (backend/lead-worker/src/index.ts), run in Node with every outside
 * service faked: no request leaves this computer (Make, Turnstile, HubSpot and Resend are all stubs).
 *
 *   npm run test:worker
 *
 * Covers SECURITY_FIX_PLAN.md: fixes 1–6 (bot checks, HubSpot note, formula neutralising, CORS fail-closed,
 * atomic burst limit, uniform dedupe answer) and tasks A (body size), B (Turnstile hostname + action),
 * C (signed webhook with timestamp), G (unverified email alert), plus the /quiz relay to Make.
 */
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../backend/lead-worker/src/index.ts';

const SITE = 'https://eliyaddigital-byte.github.io';
const QUIZ_HOOK = 'https://make.test/quiz';
const LEGACY_HOOK = 'https://hooks.test/legacy';
const REAL_SECRET = '0x4AAAAAAAtestRealFormatSecret00000';

/* ---------- fake outside world ---------- */
let calls = [];
let makeAnswer = () => Response.json({ ok: true });
let siteverify = () => Response.json({ success: true, hostname: 'eliyaddigital-byte.github.io', action: 'quiz' });
let hubspot = () => new Response('{}', { status: 201 });
globalThis.fetch = async (input, init = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  const body = init.body instanceof FormData ? Object.fromEntries(init.body) : init.body;
  calls.push({ url, headers: init.headers || {}, body });
  if (url === QUIZ_HOOK) return makeAnswer(body);
  if (url === LEGACY_HOOK) return new Response('ok');
  if (url.startsWith('https://challenges.cloudflare.com/turnstile/v0/siteverify')) return siteverify(body);
  if (url.startsWith('https://api.hubapi.com/')) return hubspot(url, init);
  if (url === 'https://api.resend.com/emails') return Response.json({ id: 'x' });
  throw new Error(`unexpected request to ${url}`);
};
const callsTo = (prefix) => calls.filter((c) => c.url.startsWith(prefix));

function makeKv() {
  const store = new Map();
  return {
    store,
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, v); },
  };
}
function makeLimiter(limit) {
  const seen = new Map();
  return { async limit({ key }) { const n = (seen.get(key) || 0) + 1; seen.set(key, n); return { success: n <= limit }; } };
}

let ipCounter = 0;
async function send(env, { path = '/quiz', origin = SITE, body, raw, headers = {}, method = 'POST', ip } = {}) {
  const h = { 'content-type': 'application/json', origin, 'cf-connecting-ip': ip || `10.0.0.${++ipCounter % 250}`, ...headers };
  if (!origin) delete h.origin;
  const req = new Request(`https://worker.test${path}`, { method, headers: h, body: method === 'POST' || method === 'PUT' ? (raw ?? JSON.stringify(body)) : undefined, duplex: 'half' });
  const waits = [];
  const res = await worker.fetch(req, env, { waitUntil: (p) => waits.push(p), passThroughOnException() {} });
  await Promise.allSettled(waits);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, acao: res.headers.get('access-control-allow-origin'), json };
}

let n = 0;
const quiz = (over = {}) => ({
  name: 'דנה בדיקה', phone: '0521234567', stuck: ['מגיעים לידים, אבל לא סוגרים'], improve: ['איכות הלידים'],
  budget_planned: '3,000–7,000 ₪', budget_now: 'עד 3,000 ₪', instagram: '', facebook: '', website: 'example.co.il', other_assets: '',
  lead_id: `test-lead-${String(++n).padStart(4, '0')}`, hp: '', elapsed_ms: 40000, utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'spring',
  utm_content: '', utm_term: '', landing_page: `${SITE}/eliyad-digital/`, hero_variant: 'A', marketing_consent: 'כן (נוסח 30.11.2026)', ...over,
});
const lead = (over = {}) => ({
  name: 'דנה בדיקה', phone: '0521234567', email: 'dana@example.com', business: 'עסק לבדיקה', website: 'example.co.il',
  lead_id: `legacy-lead-${String(++n).padStart(4, '0')}`, hp: '', elapsed_ms: 40000, attribution: { utm_source: 'google' }, ...over,
});

const results = [];
async function test(name, fn) {
  calls = [];
  makeAnswer = () => Response.json({ ok: true });
  siteverify = () => Response.json({ success: true, hostname: 'eliyaddigital-byte.github.io', action: 'quiz' });
  hubspot = () => new Response('{}', { status: 201 });
  try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); }
}
const quizEnv = (over = {}) => ({ ALLOWED_ORIGINS: SITE, QUIZ_WEBHOOK_URL: QUIZ_HOOK, QUIZ_RELAY_KEY: 'relay-test-key', LEADS_KV: makeKv(), ...over });

/* ---------- 4. CORS fails closed ---------- */
await test('4 CORS: ALLOWED_ORIGINS missing → 503, no CORS header, nothing sent', async () => {
  const r = await send({ QUIZ_WEBHOOK_URL: QUIZ_HOOK }, { origin: 'https://evil.example', body: quiz() });
  assert.equal(r.status, 503); assert.equal(r.acao, null); assert.equal(calls.length, 0);
  const pre = await send({ QUIZ_WEBHOOK_URL: QUIZ_HOOK }, { method: 'OPTIONS', origin: 'https://evil.example' });
  assert.equal(pre.status, 403); assert.equal(pre.acao, null);
});
await test('4 CORS: foreign origin → 403 without CORS header; our site → 200 with exactly our origin; never "*"', async () => {
  const env = quizEnv();
  const bad = await send(env, { origin: 'https://evil.example', body: quiz() });
  assert.equal(bad.status, 403); assert.equal(bad.acao, null);
  const noOrigin = await send(env, { origin: '', body: quiz() });
  assert.equal(noOrigin.status, 403);
  const good = await send(env, { body: quiz() });
  assert.equal(good.status, 200); assert.equal(good.acao, SITE);
  const pre = await send(env, { method: 'OPTIONS' });
  assert.equal(pre.status, 204); assert.equal(pre.acao, SITE);
  const health = await send({}, { method: 'GET', path: '/health' });
  assert.equal(health.status, 200);
});

/* ---------- A. body size ---------- */
await test('A body: 1MB with Content-Length → 413 before the body is read', async () => {
  let pulls = 0;
  const big = new ReadableStream({ pull(c) { pulls++; c.enqueue(new Uint8Array(1024)); if (pulls >= 1024) c.close(); } });
  const req = { method: 'POST', url: 'https://worker.test/quiz', body: big, headers: new Headers({ 'content-type': 'application/json', origin: SITE, 'content-length': String(1024 * 1024), 'cf-connecting-ip': '10.1.1.1' }) };
  const res = await worker.fetch(req, quizEnv(), { waitUntil() {} });
  assert.equal(res.status, 413);
  assert.ok(pulls <= 1, `body was read (${pulls} chunks)`);
});
await test('A body: 1MB chunked (no Content-Length) → 413 after ~16KB', async () => {
  let pulls = 0;
  const big = new ReadableStream({ pull(c) { pulls++; c.enqueue(new Uint8Array(1024)); if (pulls >= 1024) c.close(); } });
  const req = new Request('https://worker.test/quiz', { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE, 'cf-connecting-ip': '10.1.1.2' }, body: big, duplex: 'half' });
  const res = await worker.fetch(req, quizEnv(), { waitUntil() {} });
  assert.equal(res.status, 413);
  assert.ok(pulls <= 20, `read ${pulls} chunks of 1KB, expected to stop after ~17`);
});
await test('A body: a normal quiz lead still goes through', async () => {
  const r = await send(quizEnv(), { body: quiz() });
  assert.equal(r.status, 200); assert.equal(callsTo(QUIZ_HOOK).length, 1);
});

/* ---------- 1 + B. Turnstile ---------- */
await test('1 Turnstile: missing or wrong token → 403, nothing forwarded', async () => {
  const env = quizEnv({ TURNSTILE_SECRET: REAL_SECRET });
  assert.equal((await send(env, { body: quiz() })).status, 403);
  siteverify = () => Response.json({ success: false, 'error-codes': ['invalid-input-response'] });
  assert.equal((await send(env, { body: quiz({ turnstile_token: 'bad' }) })).status, 403);
  assert.equal(callsTo(QUIZ_HOOK).length, 0);
});
await test('B Turnstile: token made on another hostname → 403; our hostname + action "quiz" → 200', async () => {
  const env = quizEnv({ TURNSTILE_SECRET: REAL_SECRET });
  siteverify = () => Response.json({ success: true, hostname: 'evil.example', action: 'quiz' });
  assert.equal((await send(env, { body: quiz({ turnstile_token: 't1' }) })).status, 403);
  siteverify = () => Response.json({ success: true, hostname: 'eliyaddigital-byte.github.io', action: 'lead' });
  assert.equal((await send(env, { body: quiz({ turnstile_token: 't2' }) })).status, 403, 'token for another form');
  siteverify = () => Response.json({ success: true, hostname: 'eliyaddigital-byte.github.io', action: 'quiz' });
  assert.equal((await send(env, { body: quiz({ turnstile_token: 't3' }) })).status, 200);
  assert.equal(callsTo(QUIZ_HOOK).length, 1);
});
await test('1 Turnstile: Cloudflare unreachable → 403 (fails closed, no 500)', async () => {
  siteverify = () => { throw new Error('network down'); };
  assert.equal((await send(quizEnv({ TURNSTILE_SECRET: REAL_SECRET }), { body: quiz({ turnstile_token: 't' }) })).status, 403);
});
await test('B Turnstile: Cloudflare test secret (answers hostname example.com) still passes', async () => {
  siteverify = () => Response.json({ success: true, hostname: 'example.com' });
  assert.equal((await send(quizEnv({ TURNSTILE_SECRET: '1x0000000000000000000000000000000AA' }), { body: quiz({ turnstile_token: 'XXXX.DUMMY.TOKEN.XXXX' }) })).status, 200);
});

/* ---------- 1. honeypot + fill time ---------- */
await test('1 bots: honeypot filled / no fill time / too fast → quiet 200, nothing forwarded', async () => {
  const env = quizEnv();
  for (const b of [quiz({ hp: 'http://spam.example' }), quiz({ elapsed_ms: undefined }), quiz({ elapsed_ms: '99999' }), quiz({ elapsed_ms: 900 })]) {
    const r = await send(env, { body: b });
    assert.equal(r.status, 200); assert.ok(r.json.ok);
  }
  assert.equal(callsTo(QUIZ_HOOK).length, 0);
});

/* ---------- quiz relay to Make ---------- */
await test('quiz: forwards the fields Make maps, with the relay key, without the honeypot; formulas neutralised', async () => {
  const r = await send(quizEnv(), { body: quiz({ name: '=HYPERLINK("https://evil.example","x")', other_assets: '+cmd|calc', stuck: ['@SUM(A1)', 'רגיל'] }) });
  assert.equal(r.status, 200);
  const sent = JSON.parse(callsTo(QUIZ_HOOK)[0].body);
  assert.equal(sent.relay_key, 'relay-test-key');
  assert.equal('hp' in sent, false);
  assert.equal(sent.name, `'=HYPERLINK("https://evil.example","x")`);
  assert.equal(sent.other_assets, `'+cmd|calc`);
  assert.deepEqual(sent.stuck, [`'@SUM(A1)`, 'רגיל']);
  assert.equal(sent.elapsed_ms, 40000);
  assert.equal(sent.hero_variant, 'A');
  assert.equal(sent.marketing_consent, 'כן (נוסח 30.11.2026)');
  for (const k of ['phone', 'improve', 'budget_planned', 'budget_now', 'instagram', 'facebook', 'website', 'lead_id', 'utm_source', 'landing_page']) assert.ok(k in sent, `missing ${k}`);
});
await test('quiz: made-up page version / consent text → "" / "לא"', async () => {
  await send(quizEnv(), { body: quiz({ hero_variant: '<b>', marketing_consent: 'כן לכל דבר' }) });
  const sent = JSON.parse(callsTo(QUIZ_HOOK)[0].body);
  assert.equal(sent.hero_variant, ''); assert.equal(sent.marketing_consent, 'לא');
});
await test('quiz: Make did not confirm the save (filter stopped it / error) → 502', async () => {
  makeAnswer = () => new Response('Accepted');
  assert.equal((await send(quizEnv(), { body: quiz() })).status, 502);
  makeAnswer = () => new Response('err', { status: 500 });
  assert.equal((await send(quizEnv(), { body: quiz() })).status, 502);
});
await test('quiz: double submit (same lead_id) → same answer, forwarded once', async () => {
  const env = quizEnv();
  const b = quiz();
  const one = await send(env, { body: b });
  const two = await send(env, { body: b });
  assert.equal(one.status, 200); assert.equal(two.status, 200);
  assert.deepEqual(one.json, two.json);
  assert.equal(callsTo(QUIZ_HOOK).length, 1);
  assert.ok(![...env.LEADS_KV.store.values()].some((v) => String(v).includes('0521234567')), 'no personal details kept in KV');
});
await test('quiz: invalid phone → 422; QUIZ_WEBHOOK_URL missing → 503; unknown path → 404', async () => {
  assert.equal((await send(quizEnv(), { body: quiz({ phone: '123' }) })).status, 422);
  assert.equal((await send(quizEnv({ QUIZ_WEBHOOK_URL: '' }), { body: quiz() })).status, 503);
  assert.equal((await send(quizEnv(), { path: '/admin', body: quiz() })).status, 404);
});

/* ---------- 5. burst limit ---------- */
await test('5 burst: 10 parallel requests from one IP with the binding → 3 accepted, 7 × 429', async () => {
  const env = quizEnv({ RATE_LIMITER: makeLimiter(3), LEADS_KV: undefined });
  const all = await Promise.all(Array.from({ length: 10 }, () => send(env, { ip: '10.9.9.9', body: quiz() })));
  assert.equal(all.filter((r) => r.status === 200).length, 3);
  assert.equal(all.filter((r) => r.status === 429).length, 7);
  assert.equal(callsTo(QUIZ_HOOK).length, 3);
  const others = await Promise.all(Array.from({ length: 5 }, (_, i) => send(env, { ip: `10.8.8.${i}`, body: quiz() })));
  assert.ok(others.every((r) => r.status === 200), 'different visitors are not blocked');
});

/* ---------- C. signed webhooks ---------- */
await test('C webhook: X-Timestamp + HMAC over "timestamp.body" that the receiver can recompute', async () => {
  await send(quizEnv({ WEBHOOK_SECRET: 'sign-secret' }), { body: quiz() });
  const c = callsTo(QUIZ_HOOK)[0];
  const ts = c.headers['X-Timestamp'];
  assert.match(ts, /^\d{10}$/);
  assert.ok(Math.abs(Date.now() / 1000 - Number(ts)) < 5);
  assert.equal(c.headers['X-Signature-SHA256'], createHmac('sha256', 'sign-secret').update(`${ts}.${c.body}`).digest('hex'));
  assert.notEqual(c.headers['X-Signature-SHA256'], createHmac('sha256', 'sign-secret').update(c.body).digest('hex'), 'old body-only format');
});

/* ---------- legacy /lead route: 3, 6, 2, G ---------- */
const leadEnv = (over = {}) => ({ ALLOWED_ORIGINS: SITE, WEBHOOK_URLS: LEGACY_HOOK, LEADS_KV: makeKv(), ...over });
await test('3 /lead: formulas neutralised only in the webhook copy', async () => {
  const env = leadEnv();
  await send(env, { path: '/lead', body: lead({ name: '=HYPERLINK("https://evil.example","x")', business: '+cmd', attribution: { utm_source: '=IMPORTXML("x")' } }) });
  const sent = JSON.parse(callsTo(LEGACY_HOOK)[0].body);
  assert.equal(sent.name, `'=HYPERLINK("https://evil.example","x")`);
  assert.equal(sent.business, `'+cmd`);
  assert.equal(sent.utm_source, `'=IMPORTXML("x")`);
  const archived = [...env.LEADS_KV.store.entries()].find(([k]) => k.startsWith('lead:'))[1];
  assert.ok(archived.includes('"name":"=HYPERLINK'), 'KV keeps the original');
});
await test('6 /lead: a probe with a known phone + email gets the same answer as a new lead', async () => {
  const env = leadEnv();
  const victim = await send(env, { path: '/lead', body: lead({ lead_id: 'victim-lead-0001' }) });
  const probe = await send(env, { path: '/lead', body: lead({ lead_id: 'attacker-probe-01' }) });
  assert.deepEqual(victim.json, { ok: true, lead_id: 'victim-lead-0001' });
  assert.deepEqual(probe.json, { ok: true, lead_id: 'attacker-probe-01' });
  assert.equal(callsTo(LEGACY_HOOK).length, 1, 'duplicate not re-sent');
});
await test('1 /lead: missing fill time is a bot (quiet 200, nothing sent)', async () => {
  const r = await send(leadEnv(), { path: '/lead', body: lead({ elapsed_ms: undefined }) });
  assert.equal(r.status, 200); assert.equal(callsTo(LEGACY_HOOK).length, 0);
});
await test('2 HubSpot: existing contact → a note with escaped details, never a PATCH', async () => {
  hubspot = (url, init) => (url.endsWith('/contacts') && init.method === 'POST' ? new Response('{"message":"Contact already exists. Existing ID: 12345"}', { status: 409 }) : new Response('{}', { status: 201 }));
  const r = await send({ ALLOWED_ORIGINS: SITE, HUBSPOT_TOKEN: 'x' }, { path: '/lead', body: lead({ name: 'Attacker <img src=x onerror=alert(1)>' }) });
  assert.equal(r.status, 200);
  const hs = callsTo('https://api.hubapi.com/');
  assert.ok(!hs.some((c) => /PATCH/i.test(JSON.stringify(c))), 'no PATCH');
  const note = hs.find((c) => c.url.endsWith('/notes'));
  assert.ok(note, 'note created');
  assert.ok(!note.body.includes('<img'), 'markup escaped');
  assert.ok(note.body.includes('"id":"12345"'));
});
await test('2 HubSpot: 409 without an ID → delivery fails openly (502), nothing overwritten', async () => {
  hubspot = (url, init) => (init.method === 'POST' && url.endsWith('/contacts') ? new Response('{"message":"conflict"}', { status: 409 }) : new Response('{}'));
  const r = await send({ ALLOWED_ORIGINS: SITE, HUBSPOT_TOKEN: 'x' }, { path: '/lead', body: lead() });
  assert.equal(r.status, 502);
});
await test('G email alert: subject marked [לא מאומת], reply_to kept', async () => {
  await send(leadEnv({ RESEND_API_KEY: 'x', NOTIFY_EMAIL_TO: 'owner@example.com', NOTIFY_EMAIL_FROM: 'site@example.com' }), { path: '/lead', body: lead() });
  const mail = JSON.parse(callsTo('https://api.resend.com/emails')[0].body);
  assert.ok(mail.subject.startsWith('[לא מאומת]'), mail.subject);
  assert.equal(mail.reply_to, 'dana@example.com');
});

/* ---------- report ---------- */
for (const [mark, name, err] of results) console.log(`${mark} ${name}${err ? `\n    ${err}` : ''}`);
const failed = results.filter((r) => r[0] === '✗').length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

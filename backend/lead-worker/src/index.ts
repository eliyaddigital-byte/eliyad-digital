/**
 * BoostRize Lead Receiver – Cloudflare Worker
 * ------------------------------------------------------------
 * מקבל לידים מהאתר הסטטי (GitHub Pages), מאמת, מסנן ספאם, מונע כפילויות
 * ומפיץ ליעדים שהוגדרו במשתני סביבה (Secrets). שום כתובת Webhook או מפתח API
 * לא נמצאים בקוד הציבורי של האתר.
 *
 * תשובה לדפדפן: { ok: true, lead_id } רק אחרי שהליד נשמר/נמסר בהצלחה
 * ליעד "ראשי" אחד לפחות. אחרת 5xx – והדפדפן מציג שגיאה ולא "הצלחה".
 *
 * Routes (POST, application/json):
 *  - /quiz         → שאלון האבחון (LeadForm.astro): נבדק ומועבר ל-QUIZ_WEBHOOK_URL (תרחיש Make → Google Sheets)
 *  - / או /lead    → טופס פנייה מלא (שם, טלפון, מייל…), ליעדים שלמטה. שמור לטופס עתידי
 *  - GET /health   → { ok: true }
 *
 * Protections, in this order: CORS allow-list (fails closed) → burst limit per IP (RATE_LIMITER) →
 * body size cap (before reading) → hourly cap per IP (KV) → Turnstile (hostname + action) →
 * honeypot + minimum fill time → validation → dedupe (same answer as a new lead).
 *
 * Destinations (all optional; configure at least one per route):
 *  - QUIZ_WEBHOOK_URL [+ QUIZ_RELAY_KEY] → the quiz's Make webhook. The key goes with every quiz lead (relay_key),
 *                                   and the Make filter accepts only leads that carry it
 *  - LEADS_KV (KV binding)          → archive + dedupe + rate limit  (מומלץ מאוד)
 *  - WEBHOOK_URLS                   → Make / Zapier / any webhook (comma separated)
 *  - SHEETS_WEBHOOK_URL             → Google Apps Script web-app (Google Sheets)
 *  - MONDAY_API_TOKEN + MONDAY_BOARD_ID [+ MONDAY_COLUMN_MAP JSON]
 *  - HUBSPOT_TOKEN                  → HubSpot CRM contact create (existing contacts get a note, never an overwrite)
 *  - RESEND_API_KEY + NOTIFY_EMAIL_TO + NOTIFY_EMAIL_FROM → email alert
 *  - WHATSAPP_TOKEN + WHATSAPP_PHONE_ID + WHATSAPP_NOTIFY_TO [+ WHATSAPP_TEMPLATE] → WhatsApp Cloud API alert
 *  - TURNSTILE_SECRET               → Cloudflare Turnstile bot check
 *  - WEBHOOK_SECRET                 → HMAC signature on every webhook (X-Timestamp + X-Signature-SHA256)
 *  - ALLOWED_ORIGINS                → comma separated (e.g. https://eliyaddigital-byte.github.io). Required
 * ראו INTEGRATIONS.md
 */

export interface Env {
  LEADS_KV?: KVNamespace;
  /** Workers Rate Limiting binding (see wrangler.toml.example). Counts atomically, unlike KV. */
  RATE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  ALLOWED_ORIGINS?: string;
  QUIZ_WEBHOOK_URL?: string;
  QUIZ_RELAY_KEY?: string;
  WEBHOOK_URLS?: string;
  WEBHOOK_SECRET?: string;
  SHEETS_WEBHOOK_URL?: string;
  MONDAY_API_TOKEN?: string;
  MONDAY_BOARD_ID?: string;
  MONDAY_GROUP_ID?: string;
  MONDAY_COLUMN_MAP?: string;
  HUBSPOT_TOKEN?: string;
  RESEND_API_KEY?: string;
  NOTIFY_EMAIL_TO?: string;
  NOTIFY_EMAIL_FROM?: string;
  WHATSAPP_TOKEN?: string;
  WHATSAPP_PHONE_ID?: string;
  WHATSAPP_NOTIFY_TO?: string;
  WHATSAPP_TEMPLATE?: string;
  TURNSTILE_SECRET?: string;
  RATE_LIMIT_PER_HOUR?: string;
  DEDUPE_WINDOW_HOURS?: string;
}

type Lead = {
  lead_id: string;
  created_at: string;
  name: string;
  phone: string;
  email: string;
  business: string;
  website: string;
  industry: string;
  budget: string;
  deal_value: string;
  advertised_before: string;
  goal: string;
  marketing_consent: boolean;
  form_variant: string;
  experiments: Record<string, string>;
  source: string;
  landing_page: string;
  page_url: string;
  referrer: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  gclid: string;
  gbraid: string;
  wbraid: string;
  fbclid: string;
  ttclid: string;
  li_fat_id: string;
  msclkid: string;
  user_agent: string;
  country: string;
};

/** The quiz lead, with the same field names the browser sent to Make before, so the Make scenario's mapping keeps working */
type QuizLead = {
  name: string;
  phone: string;
  stuck: string[];
  improve: string[];
  budget_planned: string;
  budget_now: string;
  instagram: string;
  facebook: string;
  website: string;
  other_assets: string;
  lead_id: string;
  elapsed_ms: number;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  landing_page: string;
  hero_variant: string;
  marketing_consent: string;
};

type Json = (status: number, body: unknown) => Response;

const MAX_BODY = 16 * 1024;

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    // Fail closed: an empty ALLOWED_ORIGINS allows nothing, and the CORS header only ever
    // echoes an origin that is on the list (never '*').
    const originOk = allowed.length > 0 && allowed.includes(origin);
    const cors: Record<string, string> = {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    if (originOk) cors['Access-Control-Allow-Origin'] = origin;
    const json: Json = (status, body) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      });

    if (req.method === 'OPTIONS') return new Response(null, { status: originOk ? 204 : 403, headers: cors });
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/health') return json(200, { ok: true });
    if (req.method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' });
    const route = url.pathname.replace(/\/+$/, '') || '/';
    const isQuiz = route === '/quiz';
    if (!isQuiz && route !== '/' && route !== '/lead') return json(404, { ok: false, error: 'not_found' });
    if (allowed.length === 0) {
      console.error('ALLOWED_ORIGINS is not set – refusing all lead submissions');
      return json(503, { ok: false, error: 'not_configured' });
    }
    if (!originOk) return json(403, { ok: false, error: 'origin_not_allowed' });
    if (!(req.headers.get('Content-Type') || '').includes('application/json')) return json(415, { ok: false, error: 'unsupported_media_type' });

    const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
    const ipKey = await sha256(ip);

    // ---- Burst limit (per IP, per minute) ----
    // The KV counter below is read-then-write and KV is eventually consistent, so parallel
    // requests all see the same count. The Rate Limiting binding counts atomically and stops a
    // burst before the body is even read.
    if (env.RATE_LIMITER) {
      const { success } = await env.RATE_LIMITER.limit({ key: ipKey });
      if (!success) return json(429, { ok: false, error: 'rate_limited' });
    }

    // ---- Body: a declared or streamed size over MAX_BODY is refused without reading the rest into memory ----
    const raw = await readBody(req, MAX_BODY);
    if (raw === null) return json(413, { ok: false, error: 'payload_too_large' });
    let body: Record<string, any>;
    try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: 'invalid_json' }); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json(400, { ok: false, error: 'invalid_json' });

    // ---- Hourly cap (per IP), best effort: see the burst limit above for parallel requests ----
    if (env.LEADS_KV) {
      const limit = Number(env.RATE_LIMIT_PER_HOUR || 5);
      const key = `rl:${ipKey}:${new Date().toISOString().slice(0, 13)}`;
      const count = Number((await env.LEADS_KV.get(key)) || 0);
      if (count >= limit) return json(429, { ok: false, error: 'rate_limited' });
      ctx.waitUntil(env.LEADS_KV.put(key, String(count + 1), { expirationTtl: 3700 }));
    }

    // ---- Turnstile: applies to every route. The token must come from one of our own sites, for this form ----
    if (env.TURNSTILE_SECRET) {
      const hosts = allowed.map(hostOf).filter(Boolean);
      const ok = await verifyTurnstile(env.TURNSTILE_SECRET, String(body.turnstile_token || ''), ip, hosts, isQuiz ? 'quiz' : '');
      if (!ok) return json(403, { ok: false, error: 'bot_check_failed' });
    }

    // ---- Bot checks: honeypot + minimum fill time ----
    const fakeOk = () => json(200, { ok: true, lead_id: crypto.randomUUID() }); // silently drop bots
    if (body.hp !== undefined && body.hp !== null && String(body.hp).trim() !== '') return fakeOk();
    // A missing or non-numeric fill time is treated as a bot, not skipped
    if (typeof body.elapsed_ms !== 'number' || !(body.elapsed_ms >= 2500)) return fakeOk();

    return isQuiz ? handleQuiz(body, env, json) : handleLead(body, req, env, ctx, json);
  },
};

/* ================= routes ================= */

async function handleQuiz(body: Record<string, any>, env: Env, json: Json): Promise<Response> {
  if (!env.QUIZ_WEBHOOK_URL) {
    console.error('QUIZ_WEBHOOK_URL is not set – refusing quiz leads');
    return json(503, { ok: false, error: 'not_configured' });
  }
  const { quiz, invalid } = sanitizeQuiz(body);
  if (invalid.length) return json(422, { ok: false, error: 'validation_failed', fields: invalid });

  // A double submit of the same quiz (same lead_id) gets the same answer as a new lead and is not forwarded twice.
  // Only the random lead_id is kept in KV, never the person's details.
  const accepted = () => json(200, { ok: true, lead_id: quiz.lead_id });
  if (env.LEADS_KV && (await env.LEADS_KV.get(`qid:${quiz.lead_id}`))) return accepted();

  try {
    await postWebhook(env.QUIZ_WEBHOOK_URL, quiz, {
      secret: env.WEBHOOK_SECRET,
      extra: env.QUIZ_RELAY_KEY ? { relay_key: env.QUIZ_RELAY_KEY } : undefined,
      expectOk: true, // Make answers {"ok":true} only after the row was added
    });
  } catch (e) {
    console.error('Quiz delivery failed', quiz.lead_id, String(e));
    return json(502, { ok: false, error: 'delivery_failed' });
  }
  if (env.LEADS_KV) await env.LEADS_KV.put(`qid:${quiz.lead_id}`, '1', { expirationTtl: 60 * 60 * 24 * 30 });
  return accepted();
}

async function handleLead(body: Record<string, any>, req: Request, env: Env, ctx: ExecutionContext, json: Json): Promise<Response> {
  // ---- Validate & sanitize ----
  const { lead, invalid } = sanitize(body, req);
  if (invalid.length) return json(422, { ok: false, error: 'validation_failed', fields: invalid });

  // ---- Dedupe: same lead_id (double submit) or same phone/email within window ----
  // A duplicate gets exactly the same response as a new lead (the caller's own lead_id, no
  // "duplicate" flag, never the earlier lead's id). Anything different would let anyone check
  // whether a given phone + email left a lead recently.
  let fpKey = '';
  const dedupeHours = Number(env.DEDUPE_WINDOW_HOURS || 24);
  if (env.LEADS_KV) {
    const accepted = () => json(200, { ok: true, lead_id: lead.lead_id });
    if (await env.LEADS_KV.get(`id:${lead.lead_id}`)) return accepted();
    fpKey = `fp:${await sha256(`${lead.phone}|${lead.email}`)}`;
    // Same person resubmitted recently: acknowledge, don't re-notify (avoids duplicate CRM items)
    if (await env.LEADS_KV.get(fpKey)) return accepted();
  }

  // ---- Deliver ----
  const primary: Promise<string>[] = [];
  const secondary: Promise<string>[] = [];
  if (env.LEADS_KV) primary.push(env.LEADS_KV.put(`lead:${lead.created_at}:${lead.lead_id}`, JSON.stringify(lead), { expirationTtl: 60 * 60 * 24 * 180 }).then(() => 'kv'));
  if (env.LEADS_KV) primary.push(env.LEADS_KV.put(`id:${lead.lead_id}`, '1', { expirationTtl: 60 * 60 * 24 * 30 }).then(() => 'kv-id'));
  for (const u of (env.WEBHOOK_URLS || '').split(',').map((s) => s.trim()).filter(Boolean)) primary.push(postWebhook(u, lead, { secret: env.WEBHOOK_SECRET }).then(() => 'webhook'));
  if (env.SHEETS_WEBHOOK_URL) primary.push(postWebhook(env.SHEETS_WEBHOOK_URL, lead, { secret: env.WEBHOOK_SECRET }).then(() => 'sheets'));
  if (env.MONDAY_API_TOKEN && env.MONDAY_BOARD_ID) primary.push(toMonday(env, lead).then(() => 'monday'));
  if (env.HUBSPOT_TOKEN) primary.push(toHubSpot(env.HUBSPOT_TOKEN, lead).then(() => 'hubspot'));
  if (env.RESEND_API_KEY && env.NOTIFY_EMAIL_TO && env.NOTIFY_EMAIL_FROM) secondary.push(emailAlert(env, lead).then(() => 'email'));
  if (env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_ID && env.WHATSAPP_NOTIFY_TO) secondary.push(whatsappAlert(env, lead).then(() => 'whatsapp'));

  if (primary.length === 0 && secondary.length === 0) {
    console.error('No lead destinations configured – refusing to acknowledge lead');
    return json(503, { ok: false, error: 'not_configured' });
  }

  const results = await Promise.allSettled([...primary, ...secondary]);
  const delivered = results.filter((r) => r.status === 'fulfilled').map((r) => (r as PromiseFulfilledResult<string>).value);
  const failures = results.filter((r) => r.status === 'rejected').map((r) => String((r as PromiseRejectedResult).reason));
  if (failures.length) console.error('Lead delivery failures', lead.lead_id, failures);

  const primaryOk = primary.length ? delivered.some((d) => ['kv', 'webhook', 'sheets', 'monday', 'hubspot'].includes(d)) : delivered.length > 0;
  if (!primaryOk) return json(502, { ok: false, error: 'delivery_failed' });
  // mark as seen only after successful delivery, so a failed attempt can be retried
  if (env.LEADS_KV && fpKey) ctx.waitUntil(env.LEADS_KV.put(fpKey, lead.lead_id, { expirationTtl: Math.max(60, dedupeHours * 3600) }));
  return json(200, { ok: true, lead_id: lead.lead_id });
}

/* ================= helpers ================= */

/**
 * Reads the request body up to `max` bytes. Returns null (→ 413) as soon as the declared
 * Content-Length or the bytes streamed so far pass the limit, so an oversized or endless
 * (chunked) body never ends up in memory.
 */
async function readBody(req: Request, max: number): Promise<string | null> {
  const declared = Number(req.headers.get('Content-Length'));
  if (declared > max) return null;
  if (!req.body) return '';
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  return new TextDecoder().decode(all);
}

const hostOf = (origin: string) => { try { return new URL(origin).hostname; } catch { return ''; } };

const clean = (v: unknown, max = 200) =>
  String(v ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const normPhone = (v: unknown) => clean(v, 20).replace(/[^\d+]/g, '').replace(/^\+?972/, '0');
const PHONE_IL = /^0(5\d|[23489]|7\d)\d{7}$/;

function sanitizeQuiz(b: Record<string, any>): { quiz: QuizLead; invalid: string[] } {
  const invalid: string[] = [];
  const name = clean(b.name, 80);
  const phone = normPhone(b.phone);
  if (name.length < 2) invalid.push('name');
  if (!PHONE_IL.test(phone)) invalid.push('phone');
  const list = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 12).map((x) => clean(x, 120)).filter(Boolean);
  const heroVariant = clean(b.hero_variant, 2);
  const consent = clean(b.marketing_consent, 40);
  const quiz: QuizLead = {
    name,
    phone,
    stuck: list(b.stuck),
    improve: list(b.improve),
    budget_planned: clean(b.budget_planned, 60),
    budget_now: clean(b.budget_now, 60),
    instagram: clean(b.instagram, 200),
    facebook: clean(b.facebook, 200),
    website: clean(b.website, 200),
    other_assets: clean(b.other_assets, 300),
    lead_id: /^[\w-]{8,64}$/.test(String(b.lead_id || '')) ? String(b.lead_id) : crypto.randomUUID(),
    elapsed_ms: Math.round(Number(b.elapsed_ms)),
    utm_source: clean(b.utm_source),
    utm_medium: clean(b.utm_medium),
    utm_campaign: clean(b.utm_campaign),
    utm_content: clean(b.utm_content),
    utm_term: clean(b.utm_term),
    landing_page: clean(b.landing_page, 500),
    // The homepage version (A/B test) and the marketing consent go to sheet columns U and V: only the exact values the site sends
    hero_variant: /^[AB]$/.test(heroVariant) ? heroVariant : '',
    marketing_consent: /^כן \(נוסח [\d.]{6,10}\)$/.test(consent) ? consent : 'לא',
  };
  return { quiz, invalid };
}

function sanitize(b: Record<string, any>, req: Request): { lead: Lead; invalid: string[] } {
  const a = (b.attribution && typeof b.attribution === 'object' ? b.attribution : {}) as Record<string, unknown>;
  const invalid: string[] = [];
  const name = clean(b.name, 80);
  const phone = normPhone(b.phone);
  const email = clean(b.email, 120).toLowerCase();
  const website = clean(b.website, 200);
  if (name.length < 2) invalid.push('name');
  if (!PHONE_IL.test(phone)) invalid.push('phone');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) invalid.push('email');
  if (website && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(website)) invalid.push('website');
  const leadId = /^[\w-]{8,64}$/.test(String(b.lead_id || '')) ? String(b.lead_id) : crypto.randomUUID();
  const utmSource = clean(a.utm_source);
  const lead: Lead = {
    lead_id: leadId,
    created_at: new Date().toISOString(),
    name,
    phone,
    email,
    business: clean(b.business, 100),
    website,
    industry: clean(b.industry, 60),
    budget: clean(b.budget, 60),
    deal_value: clean(b.deal_value, 60),
    advertised_before: clean(b.advertised_before, 60),
    goal: clean(b.goal, 80),
    marketing_consent: b.marketing_consent === true,
    form_variant: clean(b.form_variant, 40),
    experiments: Object.fromEntries(Object.entries((b.experiments as Record<string, unknown>) || {}).slice(0, 10).map(([k, v]) => [clean(k, 40), clean(v, 20)])),
    source: utmSource || (a.referrer ? 'referral' : 'direct'),
    landing_page: clean(a.landing_page, 500),
    page_url: clean(a.page_url, 500),
    referrer: clean(a.referrer, 300),
    utm_source: utmSource,
    utm_medium: clean(a.utm_medium),
    utm_campaign: clean(a.utm_campaign),
    utm_content: clean(a.utm_content),
    utm_term: clean(a.utm_term),
    gclid: clean(a.gclid, 300),
    gbraid: clean(a.gbraid, 300),
    wbraid: clean(a.wbraid, 300),
    fbclid: clean(a.fbclid, 300),
    ttclid: clean(a.ttclid, 300),
    li_fat_id: clean(a.li_fat_id, 300),
    msclkid: clean(a.msclkid, 300),
    user_agent: clean(req.headers.get('User-Agent'), 300),
    country: clean((req as any).cf?.country, 4),
  };
  return { lead, invalid };
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function sha256(s: string) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}

async function hmacSha256(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
}

async function fetchOk(url: string, init: RequestInit, label: string) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${label} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r;
}

/**
 * Webhook targets (Make / Zapier / Apps Script) usually end up writing to a spreadsheet, where a
 * value starting with = + - @ runs as a formula. Prefix such values with ' (same rule as cellText
 * in the Apps Script) so they stay plain text. Only the webhook copy is changed; KV, HubSpot,
 * Monday and the alerts keep the original values.
 */
const FORMULA_START = /^[\s\u0000-\u001F]*[=+\-@]/;
const sheetSafe = (v: unknown): unknown => {
  if (typeof v === 'string') return FORMULA_START.test(v) ? `'${v}` : v;
  if (Array.isArray(v)) return v.map(sheetSafe);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [sheetSafe(k) as string, sheetSafe(x)]));
  return v;
};

/**
 * POST a lead to a webhook. With a secret, the request is signed against replay:
 *   X-Timestamp: <unix seconds>
 *   X-Signature-SHA256: hex(HMAC-SHA256(secret, `${X-Timestamp}.${raw body}`))
 * The receiver recomputes the signature, refuses a timestamp older than 300 seconds and ignores a lead_id it has
 * already seen (INTEGRATIONS.md). `extra` fields (e.g. the relay key) are added as they are, after sheetSafe.
 */
async function postWebhook(url: string, payload: unknown, opts: { secret?: string; extra?: Record<string, unknown>; expectOk?: boolean } = {}) {
  const body = JSON.stringify({ ...(sheetSafe(payload) as Record<string, unknown>), ...(opts.extra || {}) });
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.secret) {
    const ts = String(Math.floor(Date.now() / 1000));
    headers['X-Timestamp'] = ts;
    headers['X-Signature-SHA256'] = await hmacSha256(opts.secret, `${ts}.${body}`);
  }
  const r = await fetchOk(url, { method: 'POST', headers, body }, 'webhook');
  if (opts.expectOk) {
    const j = (await r.json().catch(() => null)) as { ok?: unknown } | null;
    if (!j || j.ok !== true) throw new Error('webhook answered without {"ok":true}: the lead was not saved');
  }
}

async function toMonday(env: Env, lead: Lead) {
  // MONDAY_COLUMN_MAP example: {"phone":"phone_mkx1","email":"email_mkx2","utm_source":"text_mkx3"}
  let map: Record<string, string> = {};
  try { map = JSON.parse(env.MONDAY_COLUMN_MAP || '{}'); } catch { /* ignore */ }
  const values: Record<string, unknown> = {};
  for (const [field, col] of Object.entries(map)) {
    const v = (lead as any)[field];
    if (v === undefined || v === '') continue;
    if (col.startsWith('phone')) values[col] = { phone: v, countryShortName: 'IL' };
    else if (col.startsWith('email')) values[col] = { email: v, text: v };
    else values[col] = String(v);
  }
  const query = `mutation ($board: ID!, $group: String, $name: String!, $vals: JSON!) { create_item (board_id: $board, group_id: $group, item_name: $name, column_values: $vals, create_labels_if_missing: true) { id } }`;
  const r = await fetchOk('https://api.monday.com/v2', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: env.MONDAY_API_TOKEN!, 'API-Version': '2024-10' },
    body: JSON.stringify({ query, variables: { board: env.MONDAY_BOARD_ID, group: env.MONDAY_GROUP_ID || null, name: `${lead.name}${lead.business ? ` – ${lead.business}` : ''}`, vals: JSON.stringify(values) } }),
  }, 'monday');
  const data = (await r.json()) as { errors?: unknown };
  if (data.errors) throw new Error(`monday: ${JSON.stringify(data.errors).slice(0, 200)}`);
}

async function toHubSpot(token: string, lead: Lead) {
  const [firstname, ...rest] = lead.name.split(' ');
  const properties: Record<string, string> = {
    email: lead.email, firstname, lastname: rest.join(' '), phone: lead.phone, company: lead.business, website: lead.website,
    hs_lead_status: 'NEW',
  };
  // custom properties (create them in HubSpot first, or remove): utm_source, utm_campaign, lead_id
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  const r = await fetch('https://api.hubapi.com/crm/v3/objects/contacts', { method: 'POST', headers, body: JSON.stringify({ properties }), signal: AbortSignal.timeout(8000) });
  if (r.status === 409) {
    // Contact already exists. The email comes from a public form, so it proves nothing about
    // who sent it: never overwrite the existing contact's properties. Attach the submission as
    // a note instead, so the real data stays intact and the new details are still visible.
    const existingId = /Existing ID:\s*(\d+)/.exec(await r.text())?.[1];
    if (!existingId) throw new Error('hubspot 409 without existing contact id');
    const note = `<p><b>פנייה חדשה מהאתר (פרטים לא מאומתים)</b></p><ul>${Object.entries(properties)
      .filter(([k, v]) => v && k !== 'hs_lead_status')
      .map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`)
      .join('')}<li>lead_id: ${esc(lead.lead_id)}</li></ul>`;
    await fetchOk('https://api.hubapi.com/crm/v3/objects/notes', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        properties: { hs_timestamp: lead.created_at, hs_note_body: note },
        associations: [{ to: { id: existingId }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 202 }] }],
      }),
    }, 'hubspot-note');
    return;
  }
  if (!r.ok) throw new Error(`hubspot ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

async function emailAlert(env: Env, lead: Lead) {
  const rows = Object.entries(lead).filter(([, v]) => v !== '' && v !== false && !(typeof v === 'object' && !Object.keys(v as object).length));
  // The email address was typed into a public form: anyone can put someone else's address there. The subject says so,
  // so a reply from the alert is a conscious choice (reply_to stays, for convenience).
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif"><h2>ליד חדש מהאתר</h2><p><b>הפרטים הוקלדו בטופס ציבורי ולא אומתו.</b> לפני שעונים מהמייל הזה, ודאו שהכתובת ${esc(lead.email)} באמת של הפונה.</p><table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="border:1px solid #ddd"><b>${esc(k)}</b></td><td style="border:1px solid #ddd">${esc(typeof v === 'object' ? JSON.stringify(v) : String(v))}</td></tr>`).join('')}</table></div>`;
  await fetchOk('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: env.NOTIFY_EMAIL_FROM, to: env.NOTIFY_EMAIL_TO!.split(',').map((s) => s.trim()), subject: `[לא מאומת] ליד חדש: ${lead.name}${lead.business ? ` (${lead.business})` : ''}`, html, reply_to: lead.email }),
  }, 'email');
}

async function whatsappAlert(env: Env, lead: Lead) {
  // WhatsApp Cloud API: business-initiated messages require an approved template.
  // Default template name: "new_lead_alert" with 4 body params: name, phone, business, source.
  const template = env.WHATSAPP_TEMPLATE || 'new_lead_alert';
  await fetchOk(`https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.WHATSAPP_TOKEN}` },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: env.WHATSAPP_NOTIFY_TO,
      type: 'template',
      template: {
        name: template,
        language: { code: 'he' },
        components: [{ type: 'body', parameters: [lead.name, lead.phone, lead.business || '-', lead.utm_source || lead.source].map((text) => ({ type: 'text', text })) }],
      },
    }),
  }, 'whatsapp');
}

/** Cloudflare's test secrets (1x…AA pass, 2x…AA fail, 3x…AA "already spent") */
const TURNSTILE_TEST_SECRET = /^[123]x0+AA$/;

async function verifyTurnstile(secret: string, token: string, ip: string, hosts: string[], action: string) {
  if (!token || token.length > 2048) return false;
  const fd = new FormData();
  fd.append('secret', secret);
  fd.append('response', token);
  fd.append('remoteip', ip);
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd, signal: AbortSignal.timeout(5000) });
    const d = (await r.json()) as { success?: boolean; hostname?: string; action?: string };
    if (d.success !== true) return false;
    // A token made on another site with the same site key, or for another form, is refused.
    // Cloudflare's test secrets always answer hostname "example.com" and no action, so with them these checks are skipped.
    if (TURNSTILE_TEST_SECRET.test(secret)) return true;
    if (hosts.length && !hosts.includes(String(d.hostname || ''))) return false;
    if (action && d.action !== action) return false;
    return true;
  } catch {
    return false; // network error or timeout: fail closed
  }
}

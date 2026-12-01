/**
 * End-to-end test of the 4-step quiz (2026-12-01) and the calculator lead form, against a LOCAL stand-in for the Make webhook.
 * Nothing leaves this computer: every non-localhost request from the browser is answered locally (and wa.me URLs recorded).
 *
 *   PUBLIC_SHEET_ENDPOINT=http://localhost:8790/hook PUBLIC_LEAD_ENDPOINT= npx astro build --outDir dist-qa
 *   node scripts/qa-form-4step.mjs            (serves dist-qa on :4400 and the stand-in on :8790 itself, then stops both)
 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { chromium } from 'playwright';

const DIST = process.env.DIST || 'dist-qa';
const BASE_PATH = '/eliyad-digital/';
const SITE_PORT = 4400, HOOK_PORT = 8790;
const BASE = `http://localhost:${SITE_PORT}${BASE_PATH}`;

// ---- stand-in for the Make webhook: answers CORS preflight, logs bodies, replies {"ok":true} like Make ----
const received = [];
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const hook = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString();
  const ct = req.headers['content-type'] || '';
  let body; try { body = ct.includes('json') ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw)); } catch { body = raw; }
  received.push({ path: req.url, ct, body });
  res.writeHead(200, { ...cors, 'content-type': 'application/json' }).end('{"ok":true}');
}).listen(HOOK_PORT);

// ---- tiny static server for dist-qa under /eliyad-digital/ ----
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
const site = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!p.startsWith(BASE_PATH)) { res.writeHead(404).end(); return; }
  p = normalize(p.slice(BASE_PATH.length)).replace(/^(\.\.[\\/])+/, '');
  let f = join(DIST, p);
  try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); } catch { res.writeHead(404).end(); return; }
  try { res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }).end(await readFile(f)); }
  catch { res.writeHead(404).end(); }
}).listen(SITE_PORT);

const results = [];
const check = (name, ok, info) => { results.push({ name, ok: Boolean(ok), ...(info !== undefined ? { info } : {}) }); };
const LEGACY = ['improve', 'budget_now', 'instagram', 'facebook', 'other_assets'];

const browser = await chromium.launch();

async function newCtx() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'he-IL' });
  const external = [];
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return route.continue();
    external.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>blocked in QA</body></html>' });
  });
  return { ctx, external };
}

async function quizRun(label, url, expectVariant) {
  const { ctx, external } = await newCtx();
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  const form = page.locator('[data-quiz]');
  await form.scrollIntoViewIfNeeded();
  const step = (n) => form.locator(`[data-step="${n}"]`);

  // empty step 1 / 2 / 3 → errors, no advance
  await step(1).locator('[data-next]').click();
  const e1 = (await step(1).locator('[data-err]').textContent())?.trim();
  check(`${label}: empty step 1 blocked`, e1 && await step(1).isVisible(), e1);
  await step(1).locator('.opt').nth(0).click();
  await step(1).locator('.opt').nth(2).click();
  check(`${label}: error cleared after picking`, !(await step(1).locator('[data-err]').textContent())?.trim());
  await step(1).locator('[data-next]').click();
  check(`${label}: step 2 shown, count 2/4`, await step(2).isVisible() && (await form.locator('[data-count]').textContent()) === '2/4');
  await step(2).locator('[data-next]').click();
  const e2 = (await step(2).locator('[data-err]').textContent())?.trim();
  check(`${label}: empty step 2 blocked`, e2 && await step(2).isVisible(), e2);
  await step(2).locator('.opt').nth(1).click(); // pointer → auto-advance
  await step(3).waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  check(`${label}: step 2 auto-advances to 3`, await step(3).isVisible());
  await step(3).locator('[data-next]').click();
  const e3 = (await step(3).locator('[data-err]').textContent())?.trim();
  check(`${label}: empty step 3 blocked`, e3 && await step(3).isVisible(), e3);
  await step(3).locator('.opt').nth(0).click();
  await step(4).waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  check(`${label}: step 4 shown, count 4/4`, await step(4).isVisible() && (await form.locator('[data-count]').textContent()) === '4/4');

  // step 4 validation
  const before = received.length;
  await step(4).locator('[data-submit]').click();
  const ne = (await page.textContent('#qz-name-err'))?.trim(), pe = (await page.textContent('#qz-phone-err'))?.trim();
  check(`${label}: empty name+phone blocked`, ne && pe, { ne, pe });
  await page.fill('#qz-name', 'בדיקה QA');
  await page.fill('#qz-phone', '123');
  await step(4).locator('[data-submit]').click();
  const pe2 = (await page.textContent('#qz-phone-err'))?.trim();
  check(`${label}: phone 123 rejected, nothing posted`, pe2 && received.length === before && await page.getAttribute('#qz-phone', 'aria-invalid') === 'true', pe2);

  await page.fill('#qz-phone', '0521234567');
  await page.fill('#qz-web', 'www.example.co.il');
  const popupP = ctx.waitForEvent('page', { timeout: 15000 }).catch(() => null);
  await step(4).locator('[data-submit]').click();
  await form.locator('[data-done]').waitFor({ state: 'visible', timeout: 15000 });
  const popup = await popupP;
  if (popup) await popup.waitForLoadState('load').catch(() => {});
  await page.waitForTimeout(300);
  const doneTitle = (await form.locator('[data-done-title]').textContent())?.trim();
  check(`${label}: done screen says received`, doneTitle?.includes('קיבלנו'), doneTitle);

  const quizPosts = received.slice(before).filter((r) => r.ct.includes('json'));
  check(`${label}: exactly one JSON POST to stand-in`, quizPosts.length === 1, quizPosts.length);
  const b = quizPosts[0]?.body || {};
  check(`${label}: stuck is array (2 items)`, Array.isArray(b.stuck) && b.stuck.length === 2, b.stuck);
  check(`${label}: budget_planned/deal_value filled`, b.budget_planned && b.deal_value, { budget_planned: b.budget_planned, deal_value: b.deal_value });
  check(`${label}: name/phone/website`, b.name === 'בדיקה QA' && b.phone === '0521234567' && b.website === 'www.example.co.il');
  check(`${label}: hero_variant=${expectVariant}`, b.hero_variant === expectVariant, b.hero_variant);
  check(`${label}: marketing_consent='לא' (unticked)`, b.marketing_consent === 'לא', b.marketing_consent);
  check(`${label}: lead_id uuid`, /^[0-9a-f-]{36}$/.test(b.lead_id || ''), b.lead_id);
  const legacy = Object.fromEntries(LEGACY.map((k) => [k, b[k]]));
  check(`${label}: legacy keys present and empty`, LEGACY.every((k) => k in b && (b[k] === '' || (Array.isArray(b[k]) && !b[k].length))), legacy);

  const waAll = [...external.filter((u) => u.includes('wa.me')), popup?.url()].filter((u) => u && u.includes('wa.me'));
  const wa = waAll[0];
  const text = wa ? new URL(wa).searchParams.get('text') || '' : '';
  check(`${label}: wa.me opened with deal value line`, wa && text.includes('שווי עסקה ממוצעת') && text.includes(b.deal_value), text.split('\n\n').slice(0, 8));
  const gl = await page.evaluate(() => (window.dataLayer || []).filter((e) => e && e.event === 'generate_lead').length);
  check(`${label}: generate_lead fired once after save`, gl === 1, gl);
  check(`${label}: no page JS errors`, !errors.length, errors);
  const extNonWa = external.filter((u) => !u.includes('wa.me'));
  results.push({ name: `${label}: other external requests (blocked locally)`, ok: true, info: extNonWa.map((u) => new URL(u).host) });
  await ctx.close();
  return b;
}

async function calcRun() {
  const { ctx, external } = await newCtx();
  const page = await ctx.newPage();
  await page.goto(`${BASE}?ab_home=a`, { waitUntil: 'load' });
  const f = page.locator('[data-calc-lead]').first();
  await f.scrollIntoViewIfNeeded();
  const before = received.length;
  await f.locator('[data-calc-wa]').click();
  const ne = (await page.textContent('#clead-name-err'))?.trim(), pe = (await page.textContent('#clead-phone-err'))?.trim();
  check('calc A: empty name+phone blocked', ne && pe && received.length === before, { ne, pe });
  await page.fill('#clead-name', 'בדיקה QA');
  await page.fill('#clead-phone', '123');
  await f.locator('[data-calc-wa]').click();
  check('calc A: phone 123 rejected', (await page.textContent('#clead-phone-err'))?.trim() && received.length === before);
  await page.fill('#clead-phone', '0521234567');
  const popupP = ctx.waitForEvent('page', { timeout: 10000 }).catch(() => null);
  await f.locator('[data-calc-wa]').click();
  const popup = await popupP; if (popup) await popup.waitForLoadState('load').catch(() => {});
  for (let i = 0; i < 30 && received.length === before; i++) await page.waitForTimeout(100);
  await page.waitForTimeout(300);
  const posts = received.slice(before);
  const b = posts[0]?.body || {};
  check('calc A: one urlencoded POST with form_type=calculator', posts.length === 1 && posts[0].ct.includes('urlencoded') && b.form_type === 'calculator', { ct: posts[0]?.ct, n: posts.length });
  check('calc A: name/phone/hero_variant/consent/numbers', b.name === 'בדיקה QA' && b.phone === '0521234567' && b.hero_variant === 'A' && b.marketing_consent === 'לא' && b.budget && b.cpa, b);
  const wa = [...external, popup?.url()].find((u) => u && u.includes('wa.me'));
  check('calc A: wa.me opened', Boolean(wa), wa && (new URL(wa).searchParams.get('text') || '').split('\n\n').slice(0, 4));
  const gl = await page.evaluate(() => (window.dataLayer || []).filter((e) => e && e.event === 'generate_lead' && e.form_id === 'cpa_calculator').length);
  check('calc A: generate_lead (cpa_calculator) after save', gl === 1, gl);
  const status = (await f.locator('[data-calc-status]').textContent())?.trim();
  check('calc A: status = sent', status && !status.includes('לא הצליחה'), status);
  await ctx.close();
}

try {
  const a = await quizRun('quiz A (/?ab_home=a)', `${BASE}?ab_home=a`, 'A');
  const v = await quizRun('quiz B (/vsl/)', `${BASE}vsl/`, 'B');
  await calcRun();
  console.log(JSON.stringify({ payloadA: a, payloadB: v }, null, 1));
} catch (e) {
  results.push({ name: 'script crashed', ok: false, info: String(e?.stack || e) });
} finally {
  await browser.close();
  hook.close(); site.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.info !== undefined ? '  ' + JSON.stringify(r.info) : ''}`);
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`);
process.exit(results.every((r) => r.ok) ? 0 : 1);

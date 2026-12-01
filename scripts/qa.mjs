/**
 * QA script – Playwright smoke tests + screenshots + axe accessibility scan.
 * Usage:  npm run build && npm run preview  (in another terminal)
 *         node scripts/qa.mjs [baseUrl]
 * Default baseUrl: http://localhost:4321/eliyad-digital/
 * Output: qa-output/ (screenshots + report.json)
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const BASE = (process.argv[2] || 'http://localhost:4321/eliyad-digital/').replace(/\/?$/, '/');
const OUT = 'qa-output';
mkdirSync(OUT, { recursive: true });

// Homepage A/B test: '' = version A (the regular page), 'vsl/' = version B (the VSL page).
// ?ab_home=a keeps the random split (HomeSplit.astro) from sending the run of '' to /vsl/.
const pages = ['', 'vsl/', 'privacy/', 'terms/', 'accessibility/', 'thank-you/', 'does-not-exist/'];
const query = { '': '?ab_home=a' };
const homes = ['', 'vsl/'];
const viewports = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};

let axeSource = '';
try { axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* axe optional */ }

const report = { base: BASE, date: new Date().toISOString(), results: [], linkCheck: {}, interactions: {} };
const browser = await chromium.launch();

async function autoScroll(page) {
  await page.evaluate(async () => {
    const step = innerHeight * 0.7;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 120));
    }
    scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(800);
}

for (const [vpName, vp] of Object.entries(viewports)) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor || 1, locale: 'he-IL' });
  for (const p of pages) {
    const page = await ctx.newPage();
    const consoleErrors = [];
    const failed = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(String(e)));
    page.on('requestfailed', (r) => failed.push(r.url()));
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('does-not-exist')) failed.push(`${r.status()} ${r.url()}`); });
    const url = BASE + p + (query[p] || '');
    const res = await page.goto(url, { waitUntil: 'networkidle' });
    await autoScroll(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const meta = await page.evaluate(() => ({
      title: document.title,
      dir: document.documentElement.dir,
      lang: document.documentElement.lang,
      h1: [...document.querySelectorAll('h1')].filter((h) => h.offsetParent !== null).length,
      description: document.querySelector('meta[name=description]')?.getAttribute('content') || '',
      canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href') || '',
      imagesWithoutAlt: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length,
      ldjson: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { JSON.parse(s.textContent); return 'ok'; } catch { return 'invalid'; } }),
      links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
    }));
    let axe = null;
    if (axeSource && vpName !== 'tablet') {
      // The site's Content-Security-Policy blocks injected inline <script> tags (as it should), so axe is evaluated through
      // the DevTools protocol instead, which the CSP doesn't apply to
      await page.evaluate(axeSource);
      axe = await page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
      });
    }
    const name = `${vpName}-${p.replace(/\/$/, '') || 'home'}`;
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    if (homes.includes(p)) await page.screenshot({ path: `${OUT}/${vpName}-${p ? 'vsl' : 'home'}-fold.png` });
    report.results.push({ viewport: vpName, page: p || '/', status: res?.status(), overflow, consoleErrors, failed, axe, meta: { ...meta, links: undefined } });

    // Internal link check (both homepage versions, once)
    if (homes.includes(p) && vpName === 'desktop') {
      const internal = [...new Set(meta.links.filter((l) => l.startsWith(BASE.replace(/\/eliyad-digital\/$/, ''))).map((l) => l.split('#')[0]))];
      const broken = [];
      for (const l of internal) {
        const r = await ctx.request.get(l);
        if (r.status() >= 400) broken.push(`${r.status()} ${l}`);
      }
      // Anchor targets exist
      const anchors = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.getElementById(h.slice(1))));
      report.linkCheck[p || '/'] = { checked: internal.length, broken, missingAnchors: [...new Set(anchors)] };
    }
    await page.close();
  }
  await ctx.close();
}

// Mobile interactions on both homepage versions: menu + calculator + FAQ + sticky bar + the 4-step quiz to the thank-you page
for (const [ver, path] of [['a', '?ab_home=a'], ['b', 'vsl/']]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  // dataLayer events are mirrored into this tab's sessionStorage, so generate_lead can be checked after the quiz moves the tab on
  await ctx.addInitScript(() => {
    window.dataLayer = window.dataLayer || [];
    const push = window.dataLayer.push.bind(window.dataLayer);
    window.dataLayer.push = (...items) => {
      try { const ev = JSON.parse(sessionStorage.getItem('__qa_ev') || '[]'); items.forEach((x) => x && x.event && ev.push(x)); sessionStorage.setItem('__qa_ev', JSON.stringify(ev)); } catch { /* */ }
      return push(...items);
    };
  });
  const page = await ctx.newPage();
  // Every save goes to a fake endpoint and every WhatsApp window is caught, so QA never adds a row to the real sheet
  const posted = [];
  page.on('request', (r) => { if (r.method() === 'POST' && /hook\.|make\.com|script\.google/.test(r.url())) posted.push(r.postData() || ''); });
  await page.route(/hook\.|make\.com|script\.google/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }));
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  const checks = { version: await page.evaluate(() => document.documentElement.dataset.homeVersion) };
  await page.click('[data-menu-toggle]');
  checks.menuOpens = await page.isVisible('#mobile-menu');
  await page.screenshot({ path: `${OUT}/mobile-menu-open-${ver}.png` });
  await page.keyboard.press('Escape');
  checks.menuClosesOnEsc = !(await page.isVisible('#mobile-menu'));
  await page.locator('#calc-close').fill('20');
  // The calculator's WhatsApp button needs a name and a phone (CalcLead.astro)
  await page.evaluate(() => { window.__opened = []; window.open = () => ({ opener: null, location: { set href(u) { window.__opened.push(u); } } }); });
  await page.click('[data-calc-wa]');
  const emptyBlocked = await page.evaluate(() => window.__opened.length === 0 && document.getElementById('clead-name')?.getAttribute('aria-invalid') === 'true');
  await page.fill('#clead-name', 'בדיקת QA');
  await page.fill('#clead-phone', '050-0000000');
  await page.click('[data-calc-wa]');
  await page.waitForTimeout(400);
  checks.calculator = await page.evaluate((needsNameAndPhone) => ({ cpa: document.querySelector('[data-res="cpa"]')?.textContent, needsNameAndPhone, waHasNumbers: (window.__opened[0] || '').includes('20%25'), status: document.querySelector('[data-calc-status]')?.textContent }), emptyBlocked);
  await page.click('.qa summary');
  checks.faqOpens = await page.evaluate(() => document.querySelector('.qa')?.hasAttribute('open'));
  // mid-page, away from the quiz (the sticky bar hides while the quiz is on screen: B has it right under the hero)
  await page.evaluate(() => scrollTo({ top: (document.getElementById('compare')?.offsetTop ?? 1600), behavior: 'instant' }));
  await page.waitForTimeout(500);
  checks.stickyCtaVisible = await page.evaluate(() => document.querySelector('[data-mobile-cta]')?.classList.contains('is-visible'));

  // The 4-step quiz (LeadForm.astro): taps move on by themselves, step 4 says what happens with the landing page,
  // the save carries the new keys, WhatsApp opens with the details, and this tab moves on to /thank-you/
  const calcPosts = posted.length;
  await page.evaluate(() => document.getElementById('contact').scrollIntoView());
  await page.click('[data-step="1"] .opt >> nth=1');
  await page.waitForSelector('[data-step="2"]:not([hidden])');
  await page.click('[data-step="2"] .opt >> nth=2');
  await page.waitForSelector('[data-step="3"]:not([hidden])');
  await page.click('[data-step="3"] .opt >> nth=1');
  await page.waitForSelector('[data-step="4"]:not([hidden])');
  checks.quizPathNote = await page.textContent('[data-path]');
  await page.click('[data-submit]');
  checks.quizEmptyBlocked = await page.evaluate(() => document.getElementById('qz-name')?.getAttribute('aria-invalid') === 'true');
  await page.fill('#qz-name', 'בדיקת QA');
  await page.fill('#qz-phone', '050-0000000');
  await page.click('[data-submit]');
  await page.waitForURL(/thank-you/, { timeout: 8000 }).catch(() => {});
  const body = (() => { try { return JSON.parse(posted[calcPosts] || '{}'); } catch { return {}; } })();
  checks.quiz = {
    keys: ['budget_now', 'deal_value', 'has_website', 'name', 'phone', 'lead_id', 'hero_variant', 'marketing_consent', 'elapsed_ms', 'hp'].filter((k) => !(k in body)).length === 0,
    values: { budget_now: body.budget_now, deal_value: body.deal_value, has_website: body.has_website, hero_variant: body.hero_variant },
    oldKeysEmpty: Array.isArray(body.stuck) && body.stuck.length === 0 && body.budget_planned === '' && body.website === '',
    movedToThankYou: page.url().includes('/thank-you/'),
  };
  const ty = await page.evaluate(() => ({
    waLink: document.querySelector('[data-ty-wa-link]')?.getAttribute('href') || '',
    hello: document.querySelector('[data-ty-hello]')?.textContent || '',
    events: JSON.parse(sessionStorage.getItem('__qa_ev') || '[]'),
  }));
  checks.quiz.thankYouHasDetails = ty.waLink.startsWith('https://wa.me/') && decodeURIComponent(ty.waLink).includes('*עסקה ממוצעת:*');
  checks.quiz.greeting = ty.hello;
  checks.quiz.generateLead = ty.events.some((e) => e.event === 'generate_lead' && e.form_id === 'marketing_diagnosis' && e.home_version === ver.toUpperCase());
  checks.dataLayerEvents = [...new Set(ty.events.map((e) => e.event))];
  report.interactions[ver] = checks;
  await ctx.close();
}

// Homepage A/B split (HomeSplit.astro): new visitors get A or B at random and keep it; B visitors on / land on /vsl/
// with ?utm… and #hash kept; ?ab_home=a|b forces a version from either URL.
{
  const open = async (page, url) => {
    await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(() => document.readyState === 'complete' && !document.documentElement.hasAttribute('data-home-leaving'));
    return { url: page.url(), version: await page.evaluate(() => document.documentElement.dataset.homeVersion) };
  };
  const split = { a: 0, b: 0, sticky: true, urlMatchesVersion: true, keepsQueryAndHash: true, errors: [] };
  for (let i = 0; i < 16; i++) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    page.on('pageerror', (e) => split.errors.push(String(e)));
    const first = await open(page, BASE + '?utm_source=qa-split#faq');
    split[first.version] = (split[first.version] || 0) + 1;
    if ((first.version === 'b') !== first.url.includes('/vsl/')) split.urlMatchesVersion = false;
    if (!first.url.endsWith('?utm_source=qa-split#faq')) split.keepsQueryAndHash = false;
    const again = await open(page, BASE);
    if (again.version !== first.version) split.sticky = false;
    await ctx.close();
  }
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const forceB = await open(page, BASE + '?ab_home=b');
  const backToA = await open(page, BASE + 'vsl/?ab_home=a');
  const staysA = await open(page, BASE);
  const directB = await open(page, BASE + 'vsl/');
  split.forced = { forceB: forceB.url.includes('/vsl/') && forceB.version === 'b', vslToA: !backToA.url.includes('/vsl/') && backToA.version === 'a', staysA: staysA.version === 'a', directVslShowsB: directB.version === 'b' };
  await ctx.close();
  report.abSplit = split;
}

await browser.close();
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));

// Summary
const summary = report.results.map((r) => `${r.viewport.padEnd(8)} ${r.page.padEnd(18)} status=${r.status} overflow=${r.overflow} consoleErr=${r.consoleErrors.length} failed=${r.failed.length} axe=${r.axe ? r.axe.map((v) => `${v.id}(${v.impact}x${v.nodes})`).join(',') || 'clean' : '-'}`);
console.log(summary.join('\n'));
console.log('linkCheck', JSON.stringify(report.linkCheck));
console.log('interactions', JSON.stringify(report.interactions));
console.log('abSplit', JSON.stringify(report.abSplit));
const errs = report.results.flatMap((r) => r.consoleErrors.map((e) => `${r.viewport} ${r.page}: ${e}`));
if (errs.length) console.log('CONSOLE ERRORS:\n' + [...new Set(errs)].join('\n'));
const fails = report.results.flatMap((r) => r.failed);
if (fails.length) console.log('FAILED REQUESTS:\n' + [...new Set(fails)].join('\n'));
if (!existsSync(OUT)) process.exit(1);

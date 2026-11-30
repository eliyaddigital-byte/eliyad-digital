// @ts-check
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL / BASE_PATH can be overridden at build time (e.g. when a custom domain is connected).
// GitHub Pages project site default: https://eliyaddigital-byte.github.io/eliyad-digital/
const site = process.env.SITE_URL || 'https://eliyaddigital-byte.github.io';
const base = process.env.BASE_PATH || '/eliyad-digital';

/* ---------------------------------------------------------------------------------------------
 * Content-Security-Policy (SECURITY_FIX_PLAN.md task D). GitHub Pages can't send headers, so after the build every page
 * gets a <meta http-equiv="content-security-policy"> right after <meta charset>, before any script runs. Each inline
 * script on the page is allowed by its SHA-256 hash (no 'unsafe-inline' for scripts), and only the outside services the
 * site really uses are allowed, read from the same build variables the site uses.
 * Adding a service (a pixel, a chat widget, an embed)? Add its hosts here, or the browser will block it.
 * Not possible in a <meta>: frame-ancestors (clickjacking) – that needs a real header (a custom domain behind Cloudflare).
 * ------------------------------------------------------------------------------------------- */
const env = process.env;
const originOf = (/** @type {string | undefined} */ u) => { try { return u ? new URL(u).origin : ''; } catch { return ''; } };
const leadWorker = originOf(env.PUBLIC_LEAD_ENDPOINT);
// The quiz posts to the Worker when it is configured, otherwise straight to the Make webhook (src/components/LeadForm.astro)
const leadTarget = leadWorker || originOf(env.PUBLIC_SHEET_ENDPOINT);
const clarity = Boolean(env.PUBLIC_CLARITY_ID);
const turnstile = Boolean(leadWorker && env.PUBLIC_TURNSTILE_SITE_KEY);
// UserWay is switched on in code (site.accessibility.userwayAccount), not by a build variable
const userway = /userwayAccount:\s*'[^']+'/.test(readFileSync(new URL('./src/config/site.ts', import.meta.url), 'utf8'));

// GA4 is always on (default ID in src/config/site.ts); GTM, when PUBLIC_GTM_ID is set, loads from the same Google hosts.
// The Google signals / ad-personalisation pings (google.com, google.co.il, doubleclick) only happen with marketing consent.
const google = ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com', 'https://*.g.doubleclick.net', 'https://*.google.com', 'https://*.google.co.il'];
const list = (/** @type {(string | false)[]} */ ...xs) => /** @type {string[]} */ ([...new Set(xs.filter(Boolean))]);
const scriptSrc = list("'self'", 'https://www.googletagmanager.com', clarity && 'https://www.clarity.ms', clarity && 'https://*.clarity.ms', turnstile && 'https://challenges.cloudflare.com', userway && 'https://cdn.userway.org');
const imgSrc = list("'self'", 'data:', ...google, clarity && 'https://*.clarity.ms', clarity && 'https://c.bing.com', userway && 'https://cdn.userway.org');
const connectSrc = list("'self'", leadTarget, ...google, clarity && 'https://*.clarity.ms', turnstile && 'https://challenges.cloudflare.com', userway && 'https://api.userway.org', userway && 'https://cdn.userway.org');
const frameSrc = list(turnstile && 'https://challenges.cloudflare.com', userway && 'https://cdn.userway.org');
// Inline style attributes (components, define:vars, the accessibility menu) need 'unsafe-inline' for styles. Styles can't run code.
const styleSrc = list("'self'", "'unsafe-inline'", userway && 'https://cdn.userway.org');
const fixedDirectives = [
  "default-src 'self'",
  `img-src ${imgSrc.join(' ')}`,
  `connect-src ${connectSrc.join(' ')}`,
  `font-src 'self'${userway ? ' https://cdn.userway.org' : ''}`,
  "media-src 'self'",
  `frame-src ${frameSrc.length ? frameSrc.join(' ') : "'none'"}`,
  `style-src ${styleSrc.join(' ')}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
];

/** @returns {import('astro').AstroIntegration} */
function contentSecurityPolicy() {
  return {
    name: 'boostrize-csp',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        /** @type {string[]} */
        const pages = [];
        (function walk(/** @type {string} */ d) {
          for (const f of readdirSync(d)) {
            const p = join(d, f);
            if (statSync(p).isDirectory()) walk(p);
            else if (p.endsWith('.html')) pages.push(p);
          }
        })(fileURLToPath(dir));
        for (const page of pages) {
          let html = readFileSync(page, 'utf8');
          const hashes = new Set();
          for (const [, attrs = '', body] of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
            if (/\ssrc=/.test(attrs)) continue; // external scripts: allowed by host
            const type = /\stype="([^"]*)"/.exec(attrs)?.[1] || '';
            if (type && type !== 'module' && type !== 'text/javascript') continue; // JSON / JSON-LD data blocks never run
            hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
          }
          const policy = [...fixedDirectives, `script-src ${[...scriptSrc, ...hashes].join(' ')}`].join('; ');
          if (!/<meta charset="utf-8">/i.test(html)) throw new Error(`CSP: no <meta charset="utf-8"> in ${page}`);
          html = html.replace(/<meta charset="utf-8">/i, (m) => `${m}<meta http-equiv="content-security-policy" content="${policy}">`);
          writeFileSync(page, html);
        }
        logger.info(`Content-Security-Policy added to ${pages.length} pages`);
      },
    },
  };
}

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  compressHTML: true,
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/thank-you/') && !page.includes('/404') && !page.includes('/media-preview/') && !page.includes('/vsl/'),
      i18n: undefined,
    }),
    contentSecurityPolicy(),
  ],
});

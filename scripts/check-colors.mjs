/**
 * BoostRize – Strict 4-Color check
 * --------------------------------------------------------------
 * Fails (exit 1) if any interface color outside the approved palette appears in
 * source CSS / Astro / TS / SVG / config files.
 *
 *   Approved:  #FAF8F5  #161616  #EE751B  #2563EB   (case-insensitive, also as %23… in data URIs)
 *   + client-approved exception (2026-11-29): #25D366 WhatsApp green, defined once as
 *     --color-whatsapp and used ONLY by .btn--whatsapp / buttons that open WhatsApp and the WhatsApp icon of a WhatsApp link (.ftr__whatsapp).
 *   Allowed keywords: transparent, currentColor, inherit, var(--…)
 *
 * Not scanned (real/official assets that must not be recolored):
 *   public/icons/**  (third-party platform logos)   public/brand/boostrize-logo.png (original logo)
 *   public/media/**  (real photos/video)
 * Defining the four colors is allowed only in src/styles/global.css (:root tokens).
 *
 * Usage: node scripts/check-colors.mjs   (also runs in CI before the build)
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const APPROVED = new Set(['faf8f5', '161616', 'ee751b', '2563eb', '25d366']);
const ROOTS = ['src', 'public', 'scripts', 'backend/google-sheets'];
const EXT = new Set(['.astro', '.css', '.scss', '.ts', '.tsx', '.js', '.mjs', '.jsx', '.svg', '.html', '.json', '.gs']);
const SKIP_DIRS = [join('public', 'icons'), join('public', 'media'), 'node_modules', 'dist'];
const SKIP_FILES = new Set([join('scripts', 'check-colors.mjs'), join('scripts', 'qa.mjs'), join('scripts', 'qa-form.mjs'), join('scripts', 'dev-lead-server.mjs')]);
// Files that may legitimately hold color values for non-interface reasons
const ALLOW_PATTERNS = [/public[\\/]site\.webmanifest$/];

const hexRe = /(?<![\w&])(?:#|%23)([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const fnRe = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[^)]*\)/gi;
const namedRe = /(?:color|background(?:-color)?|fill|stroke|border(?:-[a-z]+)?-color|outline-color|box-shadow|text-decoration-color|accent-color|caret-color)\s*:\s*[^;"'}]*\b(white|black|red|green|blue|gray|grey|purple|violet|orange|yellow|pink|silver)\b/gi;

const files = [];
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (SKIP_DIRS.some((s) => p === s || p.startsWith(s + '\\') || p.startsWith(s + '/'))) continue;
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (EXT.has(extname(p)) && !SKIP_FILES.has(p) && !ALLOW_PATTERNS.some((r) => r.test(p))) files.push(p);
  }
};
for (const r of ROOTS) { try { walk(r); } catch { /* root missing */ } }

const problems = [];
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    // ignore text inside base64 data and icon path data (e.g. d="M10 4H55…")
    const clean = line.replace(/base64,[A-Za-z0-9+/=]+/g, '').replace(/\sd="[^"]*"/g, '').replace(/\sd='[^']*'/g, '');
    for (const m of clean.matchAll(hexRe)) {
      let h = m[1].toLowerCase();
      if (h.length === 3) h = h.split('').map((c) => c + c).join('');
      if (h.length === 8) h = h.slice(0, 6);
      if (!APPROVED.has(h)) problems.push(`${relative('.', f)}:${i + 1}  color ${m[0]}`);
      else if (f.endsWith('.astro') || f.endsWith('.ts')) {
        // approved hex outside tokens is tolerated only where CSS vars cannot be used (meta theme-color, SVG data URIs, generated assets)
        if (!/theme-color|%23|svg|canvas|background:#|fill=|stroke=/.test(clean)) problems.push(`${relative('.', f)}:${i + 1}  hardcoded ${m[0]} – use var(--color-*)`);
      }
    }
    // WhatsApp green: only the token itself and the .btn--whatsapp / WhatsApp-button rules may reference it
    if (/--color-(?:on-)?whatsapp/.test(clean) && !/^\s*--color-(?:on-)?whatsapp\s*:/.test(clean) && !/whatsapp|mcta__icon/i.test(clean.split('var(--color-')[0])) {
      problems.push(`${relative('.', f)}:${i + 1}  --color-whatsapp is reserved for WhatsApp buttons and WhatsApp-link icons`);
    }
    for (const m of clean.matchAll(fnRe)) problems.push(`${relative('.', f)}:${i + 1}  color function ${m[0].slice(0, 40)}`);
    const noVars = clean.replace(/var\(--[\w-]+(?:,[^)]*)?\)/g, '').replace(/--[\w-]+\s*:/g, '');
    if (/\.(css|astro)$/.test(f)) for (const m of noVars.matchAll(namedRe)) problems.push(`${relative('.', f)}:${i + 1}  named color "${m[1]}"`);
    if (/gradient\(/i.test(clean) && /(#|rgb|hsl)/i.test(clean.split('gradient(')[1] || '')) problems.push(`${relative('.', f)}:${i + 1}  color gradient`);
  });
}

if (problems.length) {
  console.error(`✗ check:colors – ${problems.length} unapproved color use(s). Only #FAF8F5 #161616 #EE751B #2563EB (+ #25D366 for WhatsApp buttons) via var(--color-*) are allowed.\n`);
  console.error(problems.map((p) => '  ' + p).join('\n'));
  process.exit(1);
}
console.log(`✓ check:colors – ${files.length} files scanned, only the 4 approved colors (+ WhatsApp green on WhatsApp buttons) are used.`);

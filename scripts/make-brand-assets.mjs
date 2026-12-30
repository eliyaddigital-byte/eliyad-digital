/**
 * Generates the logo files (public/brand/), the favicons and og-image.png (1200x630) into public/.
 * The logo itself is drawn in scripts/brand-logo.mjs.
 *   node scripts/make-brand-assets.mjs
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { logoSvg, iconSvg, PAPER } from './brand-logo.mjs';
const require = createRequire(import.meta.url);
const fontPath = require.resolve('@fontsource-variable/rubik/files/rubik-hebrew-wght-normal.woff2');
const fontLatin = require.resolve('@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2');
const fontText = fontPath;
const f64 = (p) => readFileSync(p).toString('base64');
const css = `@font-face{font-family:D;src:url(data:font/woff2;base64,${f64(fontPath)}) format('woff2');font-weight:300 900}
@font-face{font-family:R;src:url(data:font/woff2;base64,${f64(fontLatin)}) format('woff2');font-weight:300 900}
@font-face{font-family:T;src:url(data:font/woff2;base64,${f64(fontText)}) format('woff2')}
*{margin:0;box-sizing:border-box}svg{display:block}html{overflow:hidden}body{font-family:R}`;

const og = `<html dir="rtl"><style>${css}
body{width:1200px;height:630px;background:#FAF8F5;position:relative;overflow:hidden;padding:64px 80px}
h1{font-family:D,R;font-weight:900;font-size:92px;line-height:1.08;letter-spacing:-2px;color:#161616;margin-top:64px}
p{font-family:T,R;font-size:32px;line-height:1.4;color:#161616;margin-top:30px;max-width:940px}
.logo{position:absolute;left:80px;top:56px;background:#FAF8F5;padding:14px 22px;border-radius:999px}</style>
<body><div class="logo"><div style="width:267px">${logoSvg()}</div></div><h1>14 יום ניהול קמפיינים.<br>בלי לשלם על הניהול.</h1><p>לעסקי שירות שמפרסמים בפייסבוק ובגוגל ב-5,000&nbsp;₪ ומעלה בחודש. תקציב הפרסום נשאר עליכם.</p></body></html>`;

const b = await chromium.launch();
const shot = async (html, w, h, path, omitBackground = false) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path, omitBackground });
  await p.close();
};
mkdirSync('public/brand', { recursive: true });
writeFileSync('public/brand/boostrize-logo.svg', logoSvg());
writeFileSync('public/brand/boostrize-logo-dark.svg', logoSvg(PAPER)); // for dark grounds: videos, ads
writeFileSync('public/favicon.svg', iconSvg());
const page = (svg, w) => `<style>*{margin:0}svg{display:block;width:${w}px}</style>${svg}`;
await Promise.all([
  shot(og, 1200, 630, 'public/og-image.png'),
  shot(page(logoSvg(), 1644), 1644, 296, 'public/brand/boostrize-logo.png', true),
  shot(page(iconSvg(), 32), 32, 32, 'public/favicon-32.png', true),
  shot(page(iconSvg(), 192), 192, 192, 'public/favicon-192.png', true),
  shot(page(iconSvg(), 512), 512, 512, 'public/favicon-512.png', true),
  shot(page(iconSvg(0), 180), 180, 180, 'public/apple-touch-icon.png'),
]);
await b.close();
console.log('brand assets generated');

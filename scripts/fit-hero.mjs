#!/usr/bin/env node
/**
 * Measures the hero headline lines and prints the `headlineFit` values for src/content/home.ts:
 * the font size of each line in cqi (1% of the headline column width) that makes the line fill the column exactly.
 * Run after changing hero.headlines:  npm run build && npm run preview, then
 *   node scripts/fit-hero.mjs http://localhost:4321/eliyad-digital/
 */
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://localhost:4321/eliyad-digital/';
const SAFETY = 0.985; // a hair under 100% so rounding never makes a line overflow
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const out = {};
for (const variant of ['a', 'b']) {
  await page.goto(`${base}?ab_hero_headline=${variant}`, { waitUntil: 'networkidle' });
  out[variant] = await page.evaluate(async (safety) => {
    await document.fonts.ready;
    const lines = [...document.querySelectorAll('#hero-title > span:not([hidden]) .hero__line')];
    return lines.map((line) => {
      line.style.animation = 'none';
      line.style.display = 'inline-block';
      line.style.fontSize = '100px';
      const w = line.getBoundingClientRect().width;
      return +((10000 / w) * safety).toFixed(2);
    });
  }, SAFETY);
}
await browser.close();
console.log('headlineFit: ' + JSON.stringify(out).replace(/"/g, '').replace(/:/g, ': ').replace(/,(?=[ab])/g, ', '));

# COLOR_AUDIT – BoostRize Strict 4-Color System

> **Update 2026-12-30:** brand orange changed from #EE751B to #E85D04 together with the approved logo. New ratios: 5.2:1 with #161616, 3.3:1 on #FAF8F5 (still not for normal text). The tables below are the 2026-11-29 audit.

**Date:** 2026-11-29 · **Skill:** boostrize-design-system v4 + conversion-color-system · **Scope:** whole site (home, quiz, legal pages, thank-you, 404, media preview, generated OG/favicons)

## Palette
| | Before | After |
|---|---|---|
| Background | #FFFFFF, #EEF0F2 (gray bands), orange hero/contact grounds | **#FAF8F5** only |
| Text / dark | #000000, #4A5058 (gray text), #B9BEC5/#A9AFB7/#D4D8DD (grays on dark) | **#161616** / **#FAF8F5** on dark |
| Brand | #F37A1F / #F0741A as large fields, #B8430A orange text | **#EE751B**: icons, small graphics, progress, step numbers on dark |
| Action | none (black/orange CTAs) | **#2563EB**: conversion buttons only, text #FAF8F5 |
| Removed | #B42318 (error red), #12733F (success green), #FFF4EA/#FFF1E6 tints, #D5D9DE/#B9C0C8/#C9CED4 lines, #262626/#FF8A33 hover shades, rgb(…/0.06) overlays | – |

Tokens live once in `src/styles/global.css :root` (`--color-background/foreground/brand/action` + `on-action`, `on-dark`, `surface`, `border`). Legacy aliases resolve to these four.

## Findings and fixes
- **Orange as a large ground** (hero, contact section, "fit" panel, mobile sticky bar) broke the ~5% rule → hero and bar are warm white; contact section and "fit" panel are carbon black.
- **Gray text and lines** → carbon black text (hierarchy by size/weight), 1–2px carbon borders to separate surfaces.
- **Error red / success green** → dashed 3px border + "!" badge + explicit text; success shown by icon + words.
- **Hover shades** → movement (translateY) + carbon/orange shadow; no new colors.
- **Recolored logo** (white-text footer version) violated "do not change the original logo" → removed; footer is warm white with the original logo.
- **Two blue buttons in the first mobile screen** (header WhatsApp + hero quiz) → header button is now secondary (carbon); one blue priority per decision area.
- **Blue applied** to: hero quiz CTA, calculator "send to WhatsApp", VSL / process / FAQ contact CTAs, quiz submit + "open WhatsApp", mobile sticky quiz CTA. Quiz "המשך" steps stay carbon (secondary).
- Generated assets regenerated with the four colors: OG image (warm white), favicons (carbon tile + original R pixels).
- Third-party platform logos (`public/icons/`), the original logo and real video keep their own colors (not authored UI colors).

## Contrast (WCAG 2.2 AA)
| Pair | Ratio | Use | Result |
|---|---|---|---|
| #161616 on #FAF8F5 | 17.07 | all text | ✓ |
| #FAF8F5 on #161616 | 17.07 | dark sections | ✓ |
| #FAF8F5 on #2563EB | 4.88 | CTA labels (normal text) | ✓ ≥4.5 |
| #161616 on #EE751B | 6.20 | labels on orange chips/pills | ✓ |
| #EE751B on #161616 | 6.20 | step numbers, calculator total, checks on dark | ✓ |
| #EE751B on #FAF8F5 | 2.75 | **not used for text** (icons with adjacent text labels only) | n/a |
| #2563EB on #161616 | 3.50 | blue buttons on dark sections (non-text boundary ≥3:1) | ✓ |

axe-core (WCAG 2.0–2.2 A/AA + best practices): **0 violations** at 1440 and 390 on all pages.

## Tests run
- `npm run check:colors` – 44 files, only the 4 approved colors (also in CI before build).
- Rendered computed-style audit at 390 / 820 / 1440: no off-palette colors except a hidden honeypot input (fixed) and the browser's default `fill` on non-SVG elements (not painted).
- `npm run qa`: 200 status, no horizontal overflow, no console errors, menu/accordion/calculator/quiz/sticky CTA working at 390, 768 and 1440.
- States: keyboard focus ring on blue CTA (visible), quiz validation error (icon + text), hover (motion only).
- Blue area ≈ 1.6% of the full mobile page (well under the 10% ceiling).
- Tracking untouched: quiz still fires form_start/step/error and generate_lead only after a confirmed sheet save.

## Update – WhatsApp green exception + infographics (2026-11-29, later the same day)
The client asked for every WhatsApp button to be WhatsApp green. This is the only approved fifth color.
- Token `--color-whatsapp: #25D366` + `--color-on-whatsapp` (= #161616), class `.btn--whatsapp`, sticky-bar circle `.mcta__icon`, and the WhatsApp icon of the footer WhatsApp link `.ftr__whatsapp` (client request 2026-11-29; decorative next to the "וואטסאפ" label).
- Applied to the 9 buttons that open WhatsApp: header, mobile menu, sticky bar icon, hero calculator, video, process CTA, FAQ, quiz submit ("שליחה בוואטסאפ") + quiz "open WhatsApp", thank-you page. Blue now stays only on the quiz entry CTAs (hero, sticky bar).
- Contrast: #161616 on #25D366 = **9.1:1** ✓ (label + icon). #FAF8F5 on #25D366 = 1.9:1 → not used. Green vs. warm white ground = 1.9:1; the buttons are identified by their text label (WCAG 1.4.11 does not require the boundary contrast); on carbon grounds 9.1:1.
- `check:colors` approves #25D366 and flags `--color-whatsapp` used outside WhatsApp-button rules.
- New infographics (pictograms, A/B bar charts, process timeline + loop, icons) use carbon + orange only.
- Tests: rendered computed-color audit at 390/768/1440 – only the 4 colors, green only as the background of the 9 WhatsApp buttons; axe clean (390, 1440); no overflow or console errors; quiz flow still builds the formatted WhatsApp message and fires `generate_lead` only after a confirmed save; A/B bars animate once, static under reduced motion.

## Not tested / remaining
- No grayscale or color-vision simulation screenshots (no simulator in this environment); the system relies on shape/text for state, not color.
- Real-device check (iOS Safari) still recommended.
- Proposed A/B test: blue CTA vs. previous carbon CTA, metric = successfully received leads per eligible visitor and lead quality (deal ≥ ₪5,000). No conversion uplift is claimed without that test.

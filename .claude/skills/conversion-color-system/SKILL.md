---
name: conversion-color-system
description: Enforce the BoostRize strict 4-color palette and the blue-only conversion CTA rule inside this repository's code (tokens in src/styles/global.css, .btn--action, npm run check:colors). Use for any change to CSS, components, SVG, buttons, forms, generated images or new sections/pages of the BoostRize site.
---

# BoostRize conversion color system (repo implementation)

The brand rules live in `boostrize-design-system` (read it first; it wins over generic design advice).
This skill is how those rules are implemented and enforced in **this** codebase.

## The only four interface colors
| Token | HEX | Use |
|---|---|---|
| `--color-background` | #FAF8F5 | ~70%: backgrounds, surfaces, forms, text on dark |
| `--color-foreground` | #161616 | ~15%: headings, text, menus, borders, dark sections, secondary buttons |
| `--color-brand` | #E85D04 | ~5%: logo, icons, selected graphics. Never normal text on light (3.3:1). OK as text on #161616 |
| `--color-action` | #2563EB | ≤10%: main conversion buttons ONLY, text #FAF8F5 (4.95:1) |

**Client-approved exception (2026-11-29):** `--color-whatsapp` #25D366 with `--color-on-whatsapp` (= #161616, 9.1:1; white text would be 1.9:1 and fail AA). Used only through `.btn--whatsapp` (and the sticky-bar WhatsApp circle `.mcta__icon`) on buttons that open WhatsApp, plus the WhatsApp icon of the footer WhatsApp link (`.ftr__whatsapp`, client request 2026-11-29). Never text, other icons, charts, graphics or backgrounds. `check:colors` flags any other use of the token.

Aliases: `--color-on-action`, `--color-on-dark`, `--color-surface`, `--color-border`. Legacy aliases (`--white`, `--black`, `--orange`, `--fog`, `--slate`, `--line`…) all resolve to the four tokens; prefer the `--color-*` names in new code.
The HEX values are defined **once**, in `src/styles/global.css :root`. Components use `var(--color-*)` only.

## Blue = conversion, green = WhatsApp, nothing else
- `btn btn--whatsapp` (green, carbon label + WhatsApp icon): every button that opens WhatsApp – header, mobile menu, sticky-bar icon, hero calculator "send", VSL, process CTA, FAQ, quiz submit ("שליחה בוואטסאפ") and the quiz "open WhatsApp" link, thank-you page.
- `btn btn--action` (blue): the other main conversion actions – hero quiz CTA (both homepage versions), VSL end-card CTA, closing CTA, mobile sticky quiz CTA, booking/callback, the FAQ phone-call button ("התקשרו"), and links that lead straight to the lead form.
Never blue or green for headings, icons, cards, backgrounds, charts/infographics, ordinary links, quiz "המשך" steps or secondary actions (those are `btn--black` / `btn--outline`). Infographics are carbon + orange only.
One priority per decision area; don't add blue elements to "reach" 10%.

## States without new colors
- Hover/active: `transform` + `box-shadow` in one of the four colors, or border/underline thickness. No new hover shades.
- Focus: 3px `--color-foreground` outline + `--color-background` halo; inverted on `.band--black`.
- Errors: dashed 3px border + "!" badge + explicit text (`.field-error`, `.qz__err`). Success: icon + words. No red/green (WhatsApp green is not a status color).
- Disabled: `opacity: .6` on the control is allowed (it is not a decorative shade), plus `disabled` semantics and text.

## Assets
- Logo (approved 2026-12-30): `public/brand/boostrize-logo.svg` on light grounds, `boostrize-logo-dark.svg` on dark grounds. Never recolor it or make other versions without approval. Source: `scripts/brand-logo.mjs`, regenerate with `npm run brand`.
- Third-party platform logos in `public/icons/` and real photos/video in `public/media/` keep their own colors (excluded from the check).
- Generated assets (OG image, favicons) use only the four colors: `npm run brand`.

## Enforcement
- `npm run check:colors` (scripts/check-colors.mjs) fails on any HEX/RGB/HSL/named color/gradient outside the palette in src, public, scripts and backend/google-sheets. It also runs in CI before every build.
- After UI changes also verify rendered colors in the browser (Playwright computed-style audit) and WCAG 2.2 AA contrast (axe via `npm run qa`) at 390, 768 and 1440 px.
- A grep passing is not proof of visual compliance: look at the screenshots.

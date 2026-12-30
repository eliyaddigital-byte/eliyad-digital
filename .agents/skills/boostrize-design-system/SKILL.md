---
name: boostrize-design-system
description: Apply the mandatory BoostRize four-color brand system, Hebrew RTL creative agency design, accessible conversion CTA hierarchy, and visual QA whenever creating, editing, reviewing or testing website UI, landing pages, CSS, SVG, themes, forms, or buttons.
---
# BoostRize Design System — version 4

## Project rules and precedence
Apply these project-specific constraints before generic visual-design recommendations. Preserve existing higher-priority instructions, business content, working integrations, tracking, and repository changes. Do not add unapproved colors even if a generic skill suggests a different palette. Do not redesign the official logo. Reference https://www.smartleads.co.il/ for general sales flow and creative direction, not for copying assets, copy, or source. If inaccessible, disclose that limitation.

## Exactly four authored UI colors (maximum)
> **Project exception approved by the client (2026-11-29):** buttons that open WhatsApp use WhatsApp green `#25D366` (`--color-whatsapp`, `.btn--whatsapp`) with a `#161616` label and icon. This is the only permitted fifth color; besides those buttons it may color only the WhatsApp icon of a WhatsApp text link (footer). It is never used for text, other icons, charts, graphics or backgrounds. See CLAUDE.md.

| Token | HEX | Role |
|---|---|---|
| background | #FAF8F5 | Warm neutral canvas, surfaces, inverse text |
| foreground | #161616 | Charcoal text, dark sections, borders, secondary actions |
| brand | #E85D04 | Brand orange (deepened 2026-12-30), restrained decorative graphics |
| action | #2563EB | Royal blue for primary conversion actions only |

Use semantic aliases referring to these four values. No additional authored gray, white, green, red, blue shades, gradients, opacity-derived decorative shades, or new hover colors. Transparency used to leave a surface unpainted, natural antialiasing, original logo pixels, authentic photographs and authorized external logos are not new authored interface colors. Do not recolor originals without permission. Prefer monochrome graphics where feasible. If embedded external widgets cannot comply, report rather than silently change their brand or break functionality.

Example (adapt to existing framework):
```css
:root {
  --color-background: #FAF8F5;
  --color-foreground: #161616;
  --color-brand: #E85D04;
  --color-action: #2563EB;
  --color-on-action: var(--color-background);
  --color-on-dark: var(--color-background);
  --color-surface: var(--color-background);
  --color-border: var(--color-foreground);
}
```
Use tokens in CSS, Tailwind theme, SVG, component variants, form states, links and focus indicators. Avoid arbitrary color utility classes. Scan for literal HEX/RGB/HSL/OKLCH/named colors, inline styles, theme defaults and third-party component styles; distinguish actual visual violations from data, test fixtures, original assets and token aliases. Never blindly replace literals. Add a suitable palette regression check using the existing project tooling; do not claim a simplistic grep proves visual compliance.

## Visual balance and conversion hierarchy
Start with 70-20-10 as a visual heuristic: about 70% warm white, about 20% combined charcoal and orange (roughly 15% and 5%), at most about 10% blue. This is not a pixel quota, scientific law, or promise of conversion uplift. Less blue is preferable when sufficient. Avoid creating decorative blue elements just to meet a quota. Keep orange subordinate to the CTA.

Primary filled blue buttons are for lead form submission, consultation booking, callback request, and links leading directly to those actions. Repeat the same action consistently across sections, with a single visual priority in each decision area. Use warm white button text. Secondary buttons use charcoal/warm white outlines or plain underlined links; tertiary actions use text. Do not use blue for decorative headings, icons, charts, backgrounds or ordinary links. Functional focus indicators may use charcoal or warm white as appropriate, not an extra color. Use borders, underline, shape, position, label and spacing to distinguish state. On hover/active use visible outline or restrained non-color treatment without layout shift; provide a distinct keyboard focus ring. Loading uses text and an accessible busy state. Disabled uses clear text and appropriate semantics without relying on reduced contrast. Communicate errors and success through explicit words, icons, field association and accessible status messages; never rely on color alone. Do not add green/red status colors.

## Visual design
Build a distinctive Hebrew RTL creative agency, not a generic SaaS dashboard. Use editorial composition, strong readable typography, generous whitespace, varied sections and purposeful graphics. Use original or licensed assets; no invented testimonials, performance claims, partnerships, or client logos. Respect reduced motion, keyboard navigation, semantic HTML, accessible forms and responsive layout. Do not use misleading urgency or deceptive interfaces.

## Accessibility requirements
Target WCAG 2.2 AA. Verify normal text contrast >= 4.5:1; qualifying large text >= 3:1; required non-text UI information >= 3:1 against adjacent colors. Use charcoal text on warm white or orange; warm white on charcoal or blue. Orange on warm white is not suitable for normal text. Verify every rendered combination and state, including dark sections; use warm white borders/focus indicators on charcoal where needed. Do not add a fifth color to fix contrast; adjust the pairing, layout, boundary or typography instead. If a genuine unresolved accessibility conflict remains, report it and request approval before expanding the palette. Prefer 44px touch targets where feasible. Do not claim full accessibility from contrast tests alone.

## Execution and acceptance
1. Inspect existing code, instructions, tokens and git state. Capture baseline screenshots at 390, 768 and 1440 CSS pixels if tools permit.
2. Map existing colors and CTA semantics. Refactor using the four tokens, preserve functionality, layout intent and logo.
3. Run the site, inspect every section and test keyboard focus, mobile/RTL, hover/active/disabled/loading, form errors and success. Use local or mocked submissions, not live leads. Check console, build, lint, types and existing tests where applicable. Use Playwright/browser tools and accessibility checks when available.
4. Compare before/after screenshots; review grayscale and color-vision simulations if available. Fix violations; document any untested area. Do not fabricate results.
5. Verify tracking remains intact and generate_lead fires only after actual successful receipt; no personal data sent to analytics. Do not add tracking, publish, or alter external accounts without appropriate permission.
6. Write COLOR_AUDIT.md with old/new palette, findings, screenshots if available, contrast checks, files changed, tests and remaining blockers. Propose a controlled A/B test using successfully received leads per eligible visitor and lead quality; do not claim conversion gains without evidence.

Sources for verification (not runtime dependencies): https://www.w3.org/TR/WCAG22/ ; https://www.nngroup.com/articles/color-enhance-design/ .

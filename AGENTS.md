# BoostRize website – instructions for coding agents (Codex and others)

For every website UI, CSS, design, color, CTA, landing page or visual QA task, read and apply
`.agents/skills/boostrize-design-system/SKILL.md`. Project-specific four-color rules take precedence over generic design recommendations.

The full project instructions (skills order, brand rules, product rules, checks) are in **CLAUDE.md** and apply to every agent:
- Exactly four interface colors: #FAF8F5, #161616, #E85D04, #2563EB, defined once in `src/styles/global.css`; components use `var(--color-*)`. One client-approved exception: WhatsApp green #25D366 (label #161616) only on buttons that open WhatsApp (`.btn--whatsapp`) and on the WhatsApp icon of a WhatsApp link (`.ftr__whatsapp`).
- Blue `#2563EB` (`.btn--action`, text #FAF8F5) only for the main non-WhatsApp conversion buttons (quiz/lead form, booking, callback, FAQ phone-call button). Infographics use carbon + orange only.
- Never recolor the logo (light grounds: boostrize-logo.svg, dark grounds: boostrize-logo-dark.svg). No extra colors for states, errors or hover.
- Mobile first. Never invent clients, testimonials or numbers.
- Run `npm run check:colors`, `npm run build` and `npm run qa` before publishing.

Recommended (not installed for Codex here): https://github.com/openai/skills/tree/main/skills/.curated/playwright – the Node Playwright scripts in `scripts/` cover browser testing.

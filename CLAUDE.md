# BoostRize website – instructions for Claude Code

Astro static site (Hebrew, RTL) for the BoostRize performance-marketing agency.
Live: https://eliyaddigital-byte.github.io/eliyad-digital/ · deploys from `main` via GitHub Actions.

## Mandatory skills and order (every UI / design / CSS / CTA / landing-page / visual-QA task)
1. **boostrize-design-system** (`.claude/skills/boostrize-design-system`) – brand rules and the 4-color system. **Wins over any generic design advice.**
2. **conversion-color-system** (`.claude/skills/conversion-color-system`) – how the palette and blue CTA rule are implemented here.
3. **frontend-design** (`.claude/skills/frontend-design`) – distinctive, non-templated design and copy.
4. **web-design-guidelines** (`.claude/skills/web-design-guidelines`) – UX/UI + accessibility review of the changed files.
5. **webapp-testing** (`.claude/skills/webapp-testing`) – test in a real browser. Python is not installed on this machine, so use the Node Playwright scripts in `scripts/` (same approach).
6. Fix what the review/tests found and re-test.

For "make it convert / copy / form" work, the user-level skills `cro`, `copywriting` and `mobile-native` are also installed.

## Non-negotiable brand rules
- Exactly four interface colors: `#FAF8F5` background (~70%), `#161616` foreground (~15%), `#EE751B` brand (~5%), `#2563EB` action (≤10%).
- **One client-approved exception (2026-11-29): WhatsApp green `#25D366`** (`--color-whatsapp`, class `.btn--whatsapp`, label + icon `#161616` = 9.1:1; white text would fail AA). Only on buttons that open WhatsApp (header, mobile menu, sticky-bar icon, calculator, process, FAQ, closing CTA, quiz submit/"open WhatsApp", thank-you) and on the WhatsApp icon of a WhatsApp text link (footer `.ftr__whatsapp`, client request 2026-11-29). Never for text, other icons, charts, graphics or backgrounds.
- Defined once in `src/styles/global.css :root`; components use `var(--color-*)` only. No other HEX/RGB/HSL, no gray/red/purple, no other green, no gradients, no new hover/active colors.
- **Blue (`.btn--action`, text #FAF8F5) only for the main non-WhatsApp conversion buttons**: the quiz/lead-form entry CTAs (hero quiz CTA in both homepage versions, VSL end card, sticky bar, closing CTA), booking, callback, the FAQ phone-call button ("התקשרו", client request 2026-11-29), and links leading straight to them. Graphics/infographics use carbon + orange only (no blue, no green).
- Orange is never a large background and never normal text on light grounds.
- Original logo `public/brand/boostrize-logo.png`: never recolor; show it on light grounds only.
- States/errors use borders, icons, text, motion – never extra colors.
- Run `npm run check:colors` before committing (CI runs it too).

## Product rules (from the client)
- **Mobile first**: most leads come from phones. Check every change at 390px first, then 768 and 1440.
- **Homepage A/B test (client request, 2026-11-30)**: half of the visitors get each version, picked before the page is drawn and kept per visitor (`src/components/HomeSplit.astro`, localStorage `br_ab_home`; preview with `?ab_home=a` / `?ab_home=b`). Don't end the test or change the split without the client.
  - **A = the regular page at `/`**: headline + calculator (`Hero.astro`) → pains (4) → the "same ₪6,000" comparison (`Results.astro`) → mid-page CTA (`CtaStrip.astro`) → the method "עד הקופה" (`Process.astro`) → video section → what you get + fit → services → about → FAQ (8) → quiz. Order: `src/components/HomeSections.astro` (CRO rebuild, 2026-12-01).
  - **B = the VSL page at `/vsl/`** (`src/pages/vsl.astro`, 2026-11-29): callout + short headline → the VSL as the biggest thing on the first screen (`HeroVsl.astro`, video file and duration in `src/content/media.ts` slot `vsl`) → quiz CTA → the quiz section → the comparison (proof) → mid-page CTA → the method → what you get + fit → about → FAQ → closing CTA back to the quiz. Keep the VSL first and the quiz right after it on B. Services, pains and the calculator were taken off B in the CRO rebuild (2026-12-01); A still shows them. Order: `src/components/HomeSectionsVsl.astro`.
  - **One main action everywhere:** `cta` in `src/content/home.ts` ("אבחון חינם: איפה הכסף נוזל?") is the label of every blue quiz button (heroes, VSL end card, mid-page strip, closing CTA, sticky bar).
  - All other sections are shared, so a change there shows on both versions. `/vsl/` keeps canonical `/` and stays out of the sitemap; the header/footer menu follows each page's order (`vsl` prop).
- Target customer: average deal ≥ ₪5,000, ad budget ≥ ₪3,000/month, has advertised before.
- No LinkedIn campaigns (don't mention LinkedIn as a service).
- Never invent clients, testimonials, numbers or certifications. Illustrative numbers must be labeled "דוגמה להמחשה".
- Inspiration reference: https://www.smartleads.co.il/ (flow and direction only; never copy assets, copy or code). Typeface: Rubik (closest free match to their licensed Ploni).

## Where things live
- Copy: `src/content/home.ts`, `src/content/quiz.ts`, `src/content/proof.ts`; media slots: `src/content/media.ts` (preview: `/media-preview/`).
- Accessibility menu (client request, 2026-11-30): `src/components/A11yMenu.astro`, built in (no third-party plugin, no external script). It is a floating tab on the left edge with text size, spacing, links, readable font, stop motion, grayscale and focus. Settings live in localStorage `br_a11y`, are applied in <head> before paint (Base.astro), and are styled in `global.css` ("Accessibility menu settings"). At 130–150% text everything must still fit at 320px; check with `node qa-output/a11y-overflow.mjs <url> 320`.
- Legal pages (`/privacy/`, `/terms/`, `/accessibility/`) read the business details from `site.legal` / `site.brand.legalName`. The owner is an עוסק פטור; the business number is his ID number and the home address is private, so neither is published on the site (owner decision, 2026-11-30). Change a tool, supplier or data field? Update the privacy policy too.
- Site config / contacts / tracking IDs: `src/config/site.ts`. GA4 is live since 2026-11-30: `G-VX7L5CD2DP`, the agency's own Analytics property "אלייד דיגיטל", loaded directly (no GTM) and only after cookie consent (`ConsentBanner.astro`); `tracking.ts` forwards every event with `home_version`. Compare the A/B versions in GA4 by page path (`/` vs `/vsl/`).
- Quiz (CRO rebuild, 2026-12-01): 4 steps – what frustrates you → monthly ad budget (`budget_planned`) → average deal value (`deal_value`, new) → name, phone, optional link (`website`). The removed fields `improve`, `budget_now`, `instagram`, `facebook`, `other_assets` are still sent empty so the Make mapping keeps working. **`deal_value` still needs its own column in the Make scenario**; until then it reaches the owner only in the WhatsApp message.
- Lead flow: `src/components/LeadForm.astro` (quiz, incl. `hero_variant` = the homepage version (A/B) the lead filled the quiz on → sheet column U "גרסת עמוד", and `marketing_consent` = the optional, never pre-ticked marketing box (anti-spam law §30A) → column V "הסכמה לדיוור" as "כן (נוסח <site.leads.marketingConsentVersion>)" or "לא"; only "כן" rows may get marketing messages; POST to `PUBLIC_SHEET_ENDPOINT` = Make webhook (repo variable, never in code) → Make scenario "BoostRize || שאלון אבחון מהאתר → גוגל שיטס" adds a row to tab "BoostRize - אבחון שיווקי" and answers `{"ok":true}` → formatted WhatsApp message; `backend/google-sheets/BoostRizeQuiz.gs` is the Apps Script alternative, quiz only: it does not handle the calculator's form-urlencoded posts). Don't break forms, tracking (`src/scripts/tracking.ts`, generate_lead only after confirmed save) or integrations.
- Calculator leads (owner's request, 2026-12-01). This covers `Hero.astro` in A and `Calculator.astro` in B; the form is `src/components/CalcLead.astro` + `src/scripts/calc-lead.ts`.
  - **All leads go to one tab.** The calculator's WhatsApp button needs a name and an Israeli phone (same rules as the quiz). Its leads land in the quiz tab "BoostRize - אבחון שיווקי": column W "מקור הליד" = "מחשבון" (quiz rows: "שאלון"), column X = the numbers, column V = the same optional marketing box as the quiz.
  - On a valid click WhatsApp opens right away. The details + numbers are posted at the same moment: form-urlencoded, keepalive, `form_type=calculator`, same Make webhook.
  - Make: route 1 (quiz) skips `form_type=calculator`; route 2 writes the calculator row and answers `{"ok":true}`. Only then `generate_lead` fires (`form_id=cpa_calculator`).
  - The old tab "BoostRize - מחשבון" gets nothing new; deleting it is the owner's call.
- WhatsApp messages (quiz and calculator) put a blank line between lines, so they are easy to read (owner's request, 2026-12-01).
- **Under the contact fields (owner's decision, 2026-12-01):** only the optional, unticked marketing box with the owner's short wording and a link to the privacy policy (`src/components/MarketingConsent.astro`). The detailed "מה קורה עם הפרטים" notice was removed at his request, so nothing in the form scares people off.
  - Changing the wording means bumping `site.leads.marketingConsentVersion` and adding the text to the list there.
  - Keep the box optional and never pre-ticked (anti-spam law §30A).
- **No friction in the lead flow (owner's decision, 2026-11-30).** No Cloudflare (no Worker, no Turnstile, no proxy) and nothing the visitor sees or waits for: no CAPTCHA, "I'm not a robot" or challenge screen, and no extra verification step.
  - This holds even when the goal is security. Older visitors leave and think the site is a scam.
  - Security changes must be invisible to visitors. If one could cost leads, don't add it; tell the owner instead.
  - There are no fake leads today.
- Lead Worker (`backend/lead-worker`): code kept but **not used**. The quiz posts straight to Make.
  - Only if `PUBLIC_LEAD_ENDPOINT` is ever set would the quiz post to `<endpoint>/quiz`.
  - That option is invisible to visitors: server checks, rate limit and a `relay_key` to Make, without Turnstile. Never set `TURNSTILE_SECRET`.
  - Security tests: `npm run test:worker` (also in CI). Never test against the live Worker or Make.
- Security (SECURITY_FIX_PLAN.md, 2026-11-30): every page gets a Content-Security-Policy `<meta>` after the build (`astro.config.mjs` → `contentSecurityPolicy`). Inline scripts are allowed by hash only.
  - **Adding any outside script, pixel, embed or endpoint means adding its hosts there**, or the browser blocks it.
  - Click IDs (`url_passthrough`) are passed only with marketing consent.
  - GitHub Actions are pinned to commit SHAs; Dependabot proposes updates.

## Checks before publishing
```bash
npm run check:colors
npm run build
npm run preview          # then:
npm run qa               # screenshots + axe + links + interactions on both versions + the A/B split (390/768/1440)
npm run test:worker      # lead Worker security tests (no network)
```
On Windows Git Bash set `MSYS_NO_PATHCONV=1` when passing `BASE_PATH=/`.

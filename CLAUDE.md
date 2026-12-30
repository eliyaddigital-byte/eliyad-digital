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
- Exactly four interface colors: `#FAF8F5` background (~70%), `#161616` foreground (~15%), `#E85D04` brand (~5%), `#2563EB` action (≤10%).
- **One client-approved exception (2026-11-29): WhatsApp green `#25D366`** (`--color-whatsapp`, class `.btn--whatsapp`, label + icon `#161616` = 9.1:1; white text would fail AA). Only on buttons that open WhatsApp (header, mobile menu, sticky-bar icon, calculator, FAQ, closing CTA, quiz submit/"open WhatsApp", thank-you) and on the WhatsApp icon of a WhatsApp text link (footer `.ftr__whatsapp`, client request 2026-11-29). Never for text, other icons, charts, graphics or backgrounds.
- Defined once in `src/styles/global.css :root`; components use `var(--color-*)` only. No other HEX/RGB/HSL, no gray/red/purple, no other green, no gradients, no new hover/active colors.
- **Blue (`.btn--action`, text #FAF8F5) only for the main non-WhatsApp conversion buttons**: the quiz/lead-form entry CTAs (hero quiz CTA in both homepage versions, VSL end card, sticky bar, closing CTA), booking, callback, the FAQ phone-call button ("התקשרו", client request 2026-11-29), and links leading straight to them. Graphics/infographics use carbon + orange only (no blue, no green).
  - Since 2026-12-01 every form-entry CTA is `src/components/TrialCta.astro`: the owner's wording on two lines, "לשיחת אסטרטגיה קצרה" + "(14 ימי ניסיון בחינם)" (`site.cta.trial` / `trialNote`). One name for the action everywhere.
- Orange is never a large background and never normal text on light grounds.
- Logo (approved 2026-12-30): `public/brand/boostrize-logo.svg` on light grounds, `boostrize-logo-dark.svg` on dark grounds. Never recolor it or make other versions without approval. Source: `scripts/brand-logo.mjs`, regenerate with `npm run brand`.
- States/errors use borders, icons, text, motion – never extra colors.
- Run `npm run check:colors` before committing (CI runs it too).

## Product rules (from the client)
- **Mobile first**: most leads come from phones. Check every change at 390px first, then 768 and 1440.
- **Homepage A/B test (client request, 2026-11-30)**: half of the visitors get each version, picked before the page is drawn and kept per visitor (`src/components/HomeSplit.astro`, localStorage `br_ab_home`; preview with `?ab_home=a` / `?ab_home=b`). Don't end the test or change the split without the client.
  - **The test continues with the 14-day offer (owner's decision, 2026-12-01).** Both versions were rebuilt around it, so the test restarts from the publish date: compare in GA4 from that date (`form_variant` = `offer14-v1`). The page review of 2026-12-30 changed both versions, so compare only leads with `form_variant` = `offer14-v2`, from the day it goes live.
  - **A = the regular page at `/`**: headline that calls out 5,000 ₪+ advertisers + the offer + calculator (`Hero.astro`) → pains → what we do (`Offer.astro`) → the 14 days (`Process.astro`) → video (`Vsl.astro`) → comparison (`Compare.astro`) → fit (`Fit.astro`) → about → FAQ → quiz. Order: `src/components/HomeSections.astro`.
  - **B = the VSL page at `/vsl/`** (`src/pages/vsl.astro`): short headline → the VSL as the biggest thing on the first screen (`HeroVsl.astro`, video file, duration and aspect ratio in `src/content/media.ts` slot `vsl`; a vertical selfie video works with `aspect: '9 / 16'`) → CTA + terms → the quiz → pains → what we do → the 14 days → comparison → calculator (`Calculator.astro`) → fit → about → FAQ → closing CTA back to the quiz. Keep the VSL first on B. Order: `src/components/HomeSectionsVsl.astro`.
  - All other sections are shared, so a change there shows on both versions. `/vsl/` keeps canonical `/` and stays out of the sitemap. The header/footer menu (ההצעה, 14 הימים, למי זה מתאים, אודות, שאלות) is the same on both.
- **The offer (owner, 2026-12-01)**: 14 days of campaign management (Meta/Google) with no management fee and no commitment; the ad budget itself stays on the client. From day 15, only if the client chooses to continue: 2,000 ₪/month by standing order, month to month. Has a working site/landing page → CRM + lead automation at no cost; no converting page → landing page + VSL + CRM + WhatsApp automation for a one-time 950 ₪, first 5 clients only (`site.offer.setupOpen`; set it to `false` when the five are taken). All numbers live in `site.offer` (`src/config/site.ts`).
  - **Prices: show the amount only, never VAT wording** (owner's decision: he explains it on the call). The owner is an עוסק פטור.
  - Honest framing: every "free" sits next to "the ad budget stays on you". No guarantees, response times, notice periods or account-ownership promises that the owner hasn't made.
- Target customer: service / lead-generation businesses (not e-commerce) already advertising on Meta/Google with ≥ ₪5,000/month, unhappy with their leads or agency. Low budgets are still accepted by the form (never blocked); they just show in the sheet.
- No LinkedIn campaigns (don't mention LinkedIn as a service).
- WhatsApp reviews (2026-12-30): `whatsappReviews` in `src/content/proof.ts`, shown right after the video in A and after the 14 days in B. The one there now is an example (`example: true`): it shows only in a build with `PUBLIC_EXAMPLE_REVIEWS=1`. Never set that variable in the deploy.
- Never invent clients, testimonials, numbers or certifications. Illustrative numbers must be labeled "דוגמה להמחשה".
- Inspiration reference: https://www.smartleads.co.il/ (flow and direction only; never copy assets, copy or code). Typeface: Rubik (closest free match to their licensed Ploni).

## Where things live
- Copy: `src/content/home.ts`, `src/content/quiz.ts`, `src/content/proof.ts`; media slots: `src/content/media.ts` (preview: `/media-preview/`, including slot #11 for the thank-you video).
- **The quiz (2026-12-01, 4 steps)**: monthly ad spend `budget_now` (sheet column I) → average deal `deal_value` (column Z "שווי עסקה ממוצעת") → active site/landing page `has_website` כן/לא (column Y "יש אתר או דף נחיתה") → name + phone + the optional marketing box. The previous quiz's keys are still sent, empty, so the Make mapping stays valid; Make route 1 maps `"24"`/`"25"` to Y/Z.
  - After a valid submit: the save is posted, WhatsApp opens by itself in a new tab with the details (as before, owner's decision), and this tab moves to `/thank-you/` (`src/pages/thank-you.astro`). It gets the WhatsApp link, the save result and the first name through sessionStorage `br_ty` (this tab only, nothing personal in the URL). Popup blocked → this tab goes to WhatsApp instead.
  - The thank-you page shows the owner's warm-up video (media slot `thankyou`, empty = hidden) and the social links from `site.social` (empty = hidden). It does not fire `generate_lead`; the form does, right after Make confirms the save.
- Accessibility menu (client request, 2026-11-30): `src/components/A11yMenu.astro`, built in (no third-party plugin, no external script). It is a floating tab on the left edge with text size, spacing, links, readable font, stop motion, grayscale and focus. Settings live in localStorage `br_a11y`, are applied in <head> before paint (Base.astro), and are styled in `global.css` ("Accessibility menu settings"). At 130–150% text everything must still fit at 320px; check with `node qa-output/a11y-overflow.mjs <url> 320`.
- Legal pages (`/privacy/`, `/terms/`, `/accessibility/`) read the business details from `site.legal` / `site.brand.legalName`. The owner is an עוסק פטור; the business number is his ID number and the home address is private, so neither is published on the site (owner decision, 2026-11-30). Change a tool, supplier or data field? Update the privacy policy too.
- Site config / contacts / tracking IDs: `src/config/site.ts`. GA4 is live since 2026-11-30: `G-VX7L5CD2DP`, the agency's own Analytics property "אלייד דיגיטל", loaded directly (no GTM) and only after cookie consent (`ConsentBanner.astro`); `tracking.ts` forwards every event with `home_version`. Compare the A/B versions in GA4 by page path (`/` vs `/vsl/`).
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

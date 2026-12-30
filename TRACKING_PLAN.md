# Tracking Plan – BoostRize

## ארכיטקטורה
- כל האירועים נדחפים ל-`window.dataLayer` (`src/scripts/tracking.ts`).
- **GTM הוא הדרך המומלצת**: כל התגים (GA4, Google Ads, Meta Pixel, TikTok Pixel, LinkedIn Insight) מוגדרים בתוך GTM ומופעלים לפי האירועים כאן.
- **Consent Mode v2 (Basic):** ברירת מחדל `denied` לכל ארבעת הסיגנלים. GTM, GA4 ו-Clarity **לא נטענים כלל** עד שהמשתמש מאשר בבאנר. אחרי בחירה נשלח `gtag('consent','update',…)` ואירוע `consent_update`.
  - רוצים Advanced Mode (טעינת GTM עם denied ופינגים ללא עוגיות)? משנים את `applyConsent` כך שיטען GTM תמיד. מומלץ להתייעץ קודם לגבי הדין הישראלי וה-GDPR.
  - `url_passthrough` (העברת מזהי קליק כמו `gclid` בקישורים פנימיים) מופעל **רק עם הסכמה שיווקית**. ההגדרה נמצאת ב-`applyConsent`, ולא בסקריפט ה-defaults (תיקון 30.11.2026).
    - נבדק בדפדפן: בלי בחירה, ועם הסכמה לסטטיסטיקה בלבד, הקישורים נשארים נקיים.
    - עם "אישור הכול" Google מוסיף `gclid` ו-`_gl`.
  - **Content-Security-Policy:** כל שירות מדידה חדש (פיקסל, Clarity, GTM עם תגים חדשים) דורש להוסיף את הדומיינים שלו ב-`astro.config.mjs`. אחרת הדפדפן יחסום אותו. ראו DEPLOYMENT.md.
- **אין PII** ב-dataLayer: לא שם, טלפון או מייל. מזהה הליד (`lead_id`) הוא UUID אקראי.
- הבאנר מופיע רק כשמוגדר לפחות אחד מ-`PUBLIC_GTM_ID` / `PUBLIC_GA4_ID` / `PUBLIC_CLARITY_ID`.
- **מצב נוכחי (מ-30.11.2026): GA4 ישיר, בלי GTM.** הנכס "אלייד דיגיטל" (`G-VX7L5CD2DP`, ברירת המחדל ב-`site.ts`). אחרי אישור סטטיסטיקה בבאנר, GA4 נטען ו-`track()` שולח אליו כל אירוע מהטבלה (`gtag('event')`) חוץ מ-`page_view`, ש-GA4 שולח בעצמו. כל אירוע נושא גם `home_version` (a/b). אירועים מלפני האישור לא נשלחים.
  - השוואת הגרסאות ב-GA4: דוחות ← מעורבות ← "דפים ומסכים" או "דף נחיתה": `/eliyad-digital/` = גרסה A, `/eliyad-digital/vsl/` = גרסה B. נספרים רק מבקרים שאישרו סטטיסטיקה.
  - כדי לראות את `home_version` כעמודה בדוחות, רושמים אותו פעם אחת כ-Custom dimension (Event scope) בניהול הנכס.

## אירועים

| אירוע | טריגר | פרמטרים | המרה? |
|---|---|---|---|
| `page_view` | טעינת עמוד (אחרי הסקריפט) | `page_path`, `page_title` | לא. מיועד לפיקסלים (Meta PageView וכו'). ב-GA4 תג Google שולח page_view בעצמו, ולכן **לא** ממפים את האירוע הזה ל-GA4 כדי לא לספור כפול |
| `experiment_impression` | הצגת וריאנט A/B | `experiment_id`, `variant_id` | לא |
| `cta_click` | לחיצה על כפתור עם `data-cta` | `cta_id`, `cta_text`, `click_location` | לא (מיקרו) |
| `form_start` | פוקוס ראשון בטופס | `form_id`, `form_variant` | לא (מיקרו) |
| `form_step_completed` | מעבר לשלב הבא בשאלון (4 שלבים מ-1.12.2026) | `form_id`, `form_variant`, `form_step` | לא (מיקרו) |
| `form_error` | שגיאת ולידציה, שרת או רשת | `form_id`, `form_step`, `error_field`, `error_type` (`validation` / `server_validation` / `rate_limited` / `network`) | לא |
| `generate_lead` | **בשאלון עצמו, מיד אחרי ש-Make החזיר `ok:true`** (לפני המעבר לעמוד התודה). פעם אחת לכל `lead_id` (נשמר ב-localStorage) | `lead_id`, `form_id` (`marketing_diagnosis`), `form_variant` (`offer14-v2` אחרי שיפור העמודים מ-30.12.2026, `offer14-v1` מ-1.12.2026), `home_version`, `currency` | **כן, ההמרה הראשית** |
| `whatsapp_click` | לחיצה על קישור wa.me | `click_location` | כן (משני) |
| `phone_click` | לחיצה על `tel:` | `click_location` | כן (משני) |
| `email_click` | לחיצה על `mailto:` | `click_location` | לא |
| `video_start` / `video_complete` | הפעלת VSL / סיום (complete נמדד בקובץ עצמי בלבד; ל-YouTube יש להפעיל את טריגר YouTube של GTM) | `video_title`, `video_provider` | לא |
| `scroll_depth` | 25/50/75/90% | `percent_scrolled` | לא |
| `faq_open` | פתיחת שאלה | `faq_question` | לא |
| `consent_update` | בחירה בבאנר | `consent_analytics`, `consent_marketing` | לא |

**המחשבון (מ-1.12.2026):** `calculator_use` בהזזה הראשונה של מחוון. `form_start` ו-`form_error` עם `form_id=cpa_calculator`. `whatsapp_click` נשלח מהקוד רק אחרי שם וטלפון תקינים (`click_location` = `hero` בגרסה A, `calculator` בגרסה B). `generate_lead` עם `form_id=cpa_calculator` נשלח רק אחרי ש-Make החזיר `ok:true`.

## מניעת ספירה כפולה
1. `generate_lead` נשלח רק אחרי שהשמירה אושרה (`ok:true` מ-Make), ולא בעצם הלחיצה. `lead_id` מסומן ב-localStorage, אז שליחה כפולה לא נספרת פעמיים. עמוד התודה (`/thank-you/`) לא שולח `generate_lead`: כניסה ישירה אליו או רענון לא נספרים כליד.
2. השרת מזהה שליחה כפולה (אותו `lead_id` או אותו טלפון+מייל בחלון של 24 שעות) ולא מפיץ שוב.
3. ב-GTM: להשתמש ב-`lead_id` כ-**Transaction ID** בהמרת Google Ads וכ-**event_id** ב-Meta Pixel. אותו `event_id` נשלח גם ב-Conversions API, ו-Meta מבצע deduplication.

## הגדרת GTM מומלצת
- **Variables (Data Layer):** `lead_id`, `form_id`, `form_variant`, `cta_id`, `click_location`, `percent_scrolled`, `experiment_id`, `variant_id`
- **Triggers (Custom Event):** `generate_lead`, `whatsapp_click`, `phone_click`, `cta_click`, `form_start`, `form_step_completed`, `scroll_depth`, `page_view`
- **Tags:**
  - Google Tag (GA4): Initialization – All Pages
  - GA4 Event: `{{Event}}` לכל האירועים חוץ מ-`page_view`
  - Google Ads Conversion: על `generate_lead`, Transaction ID = `{{lead_id}}`, עם Conversion Linker
  - Meta Pixel: `PageView` על `page_view`, `Lead` על `generate_lead` עם `eventID: {{lead_id}}`, `Contact` על whatsapp/phone
  - TikTok Pixel: `SubmitForm` על `generate_lead` (event_id = lead_id)
  - LinkedIn Insight + Conversion על `generate_lead`
  - Microsoft Clarity: דרך `PUBLIC_CLARITY_ID` (נטען אחרי הסכמה לסטטיסטיקה), או דרך GTM
- ב-GA4 מסומנים כ-**Key events** (אירועים מרכזיים) בנכס "אלייד דיגיטל" מ-30.11.2026: `generate_lead`, `whatsapp_click` ו-`phone_click`. כך דוח "דף נחיתה" מראה פניות ואחוז המרה לכל גרסה. שליחת השאלון או המחשבון נספרת גם כ-`whatsapp_click` (שניהם פותחים וואטסאפ), ולכן לספירת לידים בלבד בוחרים בדוח את `generate_lead`. מ-1.12.2026 גם לידים מהמחשבון נספרים ב-`generate_lead` (`form_id=cpa_calculator`). האירועים המרכזיים הישנים בנכס (lead, click to whatsapp וכו') שייכים לאתר הקודם ולא תואמים לשמות כאן.

## Meta Conversions API / Offline conversions
ה-Worker שומר לכל ליד את `fbclid`, `gclid`, `gbraid`, `wbraid`, `ttclid`, `li_fat_id` ו-UTM, **רק אם ניתנה הסכמה שיווקית**. בלי הסכמה, מזהי הקליק מוסרים גם מכתובות ה-URL שנשמרות. שתי דרכים לשליחת CAPI:
- דרך Make/Zapier: מה-Webhook של הליד → מודול "Meta Conversions API" עם `event_id = lead_id`, ו-email/phone מגובבים (SHA-256), כנדרש.
- סגירת עסקה ב-CRM → "Offline conversion" ל-Google Ads (עם gclid) ול-Meta. הנתונים כבר שמורים בכל ליד.

## A/B Testing
- `site.experiments` ב-`src/config/site.ts` מגדיר ניסויים. כרגע: `home`, ניסוי על כל עמוד הבית (מ-30.11.2026): `a` = העמוד הרגיל ב-`/`, `b` = עמוד ה-VSL ב-`/vsl/`.
- הגרסה נבחרת אקראית (חצי-חצי) עוד לפני שהעמוד מצויר (`src/components/HomeSplit.astro`) ונשמרת ב-localStorage (`br_ab_home`), כך שמבקר חוזר רואה את אותה גרסה. מבקר של B שנכנס ל-`/` עובר ל-`/vsl/` עם ה-UTM וה-#, ומי שנכנס ישר ל-`/vsl/` רואה B. אפשר לכפות גרסה עם `?ab_home=a` או `?ab_home=b`.
- הגרסה נשלחת ב-`experiment_impression` (`experiment_id=home`) וב-`generate_lead` (`home_version`), ונשמרת על כל ליד בעמודה U בגיליון ("גרסת עמוד", השדה `hero_variant`), כך שאפשר להשוות **לידים ואיכות**, לא רק קליקים.
- לפני 30.11.2026 העמודה U שמרה את גרסת הכותרת בעמוד ה-VSL (ניסוי `hero_headline`). ניסויים בתוך עמוד (`data-experiment` / `data-variant`) עדיין נתמכים ב-`tracking.ts`.
- `PUBLIC_FORM_VARIANT` מסמן גרסת טופס.

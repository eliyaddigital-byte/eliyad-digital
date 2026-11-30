# Deployment – GitHub Pages

## איך זה עובד
`.github/workflows/deploy.yml`:
- **Pull Request ל-main:** בנייה ובדיקות בלבד (בלי פרסום)
- **Push ל-main** (או הרצה ידנית): בנייה, בדיקות ופרסום ל-GitHub Pages

## הפעלה חד-פעמית (דורש הרשאת Admin במאגר)
1. https://github.com/eliyaddigital-byte/eliyad-digital/settings/pages
2. **Build and deployment → Source: GitHub Actions**
3. ממזגים את הענף `feat/boostrize-site` ל-`main` (או מריצים את ה-workflow ידנית מ-main)
4. אחרי כדקה וחצי האתר זמין בכתובת: https://eliyaddigital-byte.github.io/eliyad-digital/

## משתני סביבה (Settings → Secrets and variables → Actions → Variables)
| משתנה | חובה? | תיאור |
|---|---|---|
| `PUBLIC_SHEET_ENDPOINT` | כל עוד אין Worker | ה-Webhook של Make (השאלון שולח אליו ישירות) |
| `PUBLIC_LEAD_ENDPOINT` | לא בשימוש | כתובת ה-Cloudflare Worker. כרגע ריקה בכוונה: בעל האתר החליט לא להשתמש ב-Cloudflare (30.11.2026). אם תוגדר, השאלון יעבור דרכו (`/quiz`) |
| `PUBLIC_GTM_ID` | מומלץ | GTM-XXXXXXX |
| `PUBLIC_GA4_ID` | אם אין GTM | G-XXXXXXXXXX |
| `PUBLIC_CLARITY_ID` | אופציונלי | Microsoft Clarity |
| `PUBLIC_GSC_VERIFICATION` | אופציונלי | קוד אימות Search Console (meta) |
| `PUBLIC_TURNSTILE_SITE_KEY` | לא בשימוש | השאלון לא משתמש ב-Turnstile (החלטת בעל האתר: שום בדיקה שעוצרת פונים) |
| `SITE_URL` / `BASE_PATH` | לדומיין אישי | ראו למטה |

אלה ערכים **ציבוריים**. סודות (מפתחות API) לא נשמרים ב-GitHub אלא רק ב-Worker.

## דומיין אישי
1. אצל רשם הדומיין: רשומת `CNAME` עבור `www` → `eliyaddigital-byte.github.io`. לדומיין הראשי (apex): רשומות `A` ל-185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153
2. GitHub → Settings → Pages → Custom domain → `www.your-domain.co.il` → Enforce HTTPS
3. Variables: `SITE_URL=https://www.your-domain.co.il`, `BASE_PATH=/`
4. מוסיפים את הדומיין ל-`ALLOWED_ORIGINS` של ה-Worker
5. Push או הרצה ידנית של ה-workflow

## Google Search Console
1. Add property → URL prefix → כתובת האתר
2. HTML tag → מעתיקים את ה-content ל-`PUBLIC_GSC_VERIFICATION` → בנייה מחדש → Verify
3. Sitemaps → `sitemap-index.xml`

## אבטחה ו-HTTPS
GitHub Pages מגיש HTTPS אוטומטית, אבל לא מאפשר להגדיר כותרות HTTP.

**Content-Security-Policy:** מאז 30.11.2026 כל עמוד מקבל CSP כ-`<meta>`, מיד אחרי `<meta charset>`. היא נוספת אחרי ה-build ב-`astro.config.mjs`, בפונקציה `contentSecurityPolicy`.
- כל סקריפט inline מותר רק לפי ה-hash שלו.
- מותרים רק השירותים החיצוניים שהאתר באמת משתמש בהם, לפי משתני ה-build.
- מוסיפים שירות חיצוני (פיקסל, ווידג'ט, הטמעה)? מוסיפים את הדומיינים שלו שם, אחרת הדפדפן יחסום אותו. ה-CI בודק שבכל עמוד יש CSP.

**מה אי אפשר ב-meta:** `frame-ancestors` (הגנה מ-Clickjacking), HSTS מותאם, `X-Frame-Options`, `Referrer-Policy` ו-`Permissions-Policy`. לשם כך צריך אירוח שמאפשר להגדיר כותרות HTTP. כרגע לא נדרש: בעל האתר החליט לא להשתמש ב-Cloudflare (30.11.2026).

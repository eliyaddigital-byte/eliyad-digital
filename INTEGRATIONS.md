# Integrations – קבלת לידים וחיבור מערכות

## למה צריך Backend
GitHub Pages מגיש קבצים סטטיים בלבד. כדי לקבל לידים בלי לחשוף כתובות Webhook או מפתחות API בקוד הציבורי, הטופס שולח לנקודת קצה מאובטחת: **Cloudflare Worker** (`backend/lead-worker/`). ב-Worker נשמרים כל הסודות.

```
דפדפן ──POST JSON──▶ Cloudflare Worker ──▶ KV (ארכיון, מניעת כפילויות, Rate limit)
                                       ├─▶ Make / Zapier / Webhook כלשהו
                                       ├─▶ Google Sheets (Apps Script)
                                       ├─▶ Monday.com (GraphQL API)
                                       ├─▶ HubSpot (CRM API)
                                       ├─▶ מייל (Resend)
                                       └─▶ WhatsApp Cloud API (התראה)
```

**השאלון של 14 ימי הניסיון (1.12.2026):** 4 שלבים. התשובות החדשות נשמרות ב-`budget_now` (עמודה I), `has_website` (עמודה Y "יש אתר או דף נחיתה") ו-`deal_value` (עמודה Z "שווי עסקה ממוצעת"). ב-Make, במסלול של השאלון, נוספו המיפויים "24" ו-"25". המפתחות של השאלון הקודם נשלחים ריקים, כדי שהמיפוי הקיים לא ישתנה. אחרי שליחה תקינה נפתח וואטסאפ עם הפרטים בלשונית חדשה, והלשונית של האתר עוברת לעמוד התודה.

**מצב נוכחי (30.11.2026):** שאלון האבחון (`LeadForm.astro`) שולח את הפנייה **ישירות** ל-Webhook של Make (`PUBLIC_SHEET_ENDPOINT`), ו-Make מוסיף שורה ללשונית "BoostRize - אבחון שיווקי" ועונה `{"ok":true}`. ה-Worker כתוב ונבדק מקומית (`npm run test:worker`, `npm run leads:dev`), אבל **עוד לא הועלה לחשבון Cloudflare**.

**המחשבון (1.12.2026, בקשת בעל האתר):** כדי לשלוח את החישוב בוואטסאפ צריך להזין שם וטלפון (`CalcLead.astro`, `src/scripts/calc-lead.ts`). כל הלידים, מהשאלון ומהמחשבון, נכנסים ללשונית אחת.
- **איך זה נשלח:** בלחיצה תקינה הוואטסאפ נפתח מיד, ובאותו רגע הפרטים והמספרים נשלחים לאותו Webhook של Make: form-urlencoded, עם keepalive ועם `form_type=calculator`.
- **לאן זה נכתב:** ללשונית "BoostRize - אבחון שיווקי". בעמודה W "מקור הליד" כתוב "מחשבון" (בשורות מהשאלון: "שאלון"), בעמודה X המספרים מהמחשבון, ובעמודה I התקציב. בעמודה V נכתבת ההסכמה לדיוור, מאותה תיבה אופציונלית כמו בשאלון (`MarketingConsent.astro`): "כן (נוסח …)" או "לא".
- **ב-Make:** המסלול של השאלון מדלג על `form_type=calculator`. המסלול של המחשבון כותב את השורה ועונה `{"ok":true}`, ורק אז נשלח `generate_lead`.
- **הלשונית הישנה "BoostRize - מחשבון":** לא נכתב אליה יותר כלום. יש בה רק שורות בדיקה, ובעל האתר יכול למחוק אותה.
- **כמה זה עולה:** 3 פעולות ב-Make לכל ליד, גם מהשאלון וגם מהמחשבון.

**החלטת בעל האתר (30.11.2026):**
- לא משתמשים ב-Cloudflare: לא ב-Worker, לא ב-Turnstile ולא בפרוקסי לאתר.
- לא מוסיפים לשאלון שום דבר שהפונה רואה או מחכה לו, כמו CAPTCHA, "אני לא רובוט" או מסך בדיקה. זה תקף גם כשהמטרה היא אבטחה.

**למה:** פונים, ובמיוחד מבוגרים, עוזבים כשמשהו עוצר אותם, וחושבים שהאתר הוא הונאה. בינתיים אין בעיה של לידים מזויפים. Turnstile הוסר מהקוד של השאלון.

**אם יום אחד יופיעו לידים מזויפים:** האפשרות שהפונה לא מרגיש בה בכלל היא ה-Worker **בלי** Turnstile. הקוד כבר מוכן ונבדק (הנתיב `/quiz`).
- **מה הוא עושה:** בודק בשרת את הגודל, השדות ושדה ההסתרה, מגביל קצב לפי כתובת IP, ומעביר את הפנייה ל-Make עם `relay_key`.
- **מה זה מוסיף:** כתובת Make יוצאת מהאתר, והמסנן ב-Make דוחה שליחה ישירה.
```
דפדפן ──POST JSON──▶ Worker /quiz ──(הגבלת קצב, בדיקת גודל ותקינות)──▶ Make (QUIZ_WEBHOOK_URL + relay_key) ──▶ Google Sheets
```
1. **Make:** יוצרים Webhook חדש לתרחיש "BoostRize || שאלון אבחון מהאתר → גוגל שיטס", כי הכתובת הנוכחית גלויה. בשלב הזה משאירים גם את הישנה פעילה.
2. **ה-Worker:** מעתיקים את `wrangler.toml.example` ל-`wrangler.toml`, כולל בלוק `[[ratelimits]]`. **לא** מגדירים `TURNSTILE_SECRET`, כי האתר לא שולח טוקן, ואז כל הפניות היו נחסמות. אחר כך מגדירים את הסודות:
   ```bash
   npx wrangler secret put QUIZ_WEBHOOK_URL    # הכתובת החדשה מ-Make
   npx wrangler secret put QUIZ_RELAY_KEY      # מחרוזת אקראית ארוכה, למשל: openssl rand -hex 24
   npx wrangler deploy
   ```
3. **Make:** מוסיפים למסנן "ליד תקין (לא בוט)" תנאי: `relay_key` שווה ל-QUIZ_RELAY_KEY.
4. **GitHub Variables:** `PUBLIC_LEAD_ENDPOINT` = כתובת ה-Worker. מריצים את ה-workflow.
5. בודקים פנייה אחת מהאתר. אחר כך מוחקים ב-Make את ה-Webhook הישן ומסירים את `PUBLIC_SHEET_ENDPOINT`.

אם ה-Worker לא זמין, הפונה רואה הודעה שהשמירה לא הצליחה, והודעת הוואטסאפ עדיין נפתחת עם כל הפרטים.

## הקמה (כ-15 דקות)
1. פתיחת חשבון Cloudflare (חינמי)
2. בתיקייה `backend/lead-worker`:
   ```bash
   npm install
   cp wrangler.toml.example wrangler.toml
   npx wrangler login
   npx wrangler kv namespace create LEADS_KV        # מדביקים את ה-id ב-wrangler.toml
   npx wrangler deploy                               # מקבלים כתובת: https://boostrize-leads.<account>.workers.dev
   ```
3. מגדירים לפחות יעד אחד (ראו למטה) עם `npx wrangler secret put NAME`
4. ב-GitHub: Settings → Secrets and variables → Actions → **Variables** → `PUBLIC_LEAD_ENDPOINT` = כתובת ה-Worker
5. מריצים מחדש את ה-workflow (או עושים push), והטופס הופך לפעיל

> ה-Worker **מסרב** לאשר ליד (503) אם לא הוגדר אף יעד, כדי שלא יוצג "תודה" על פנייה שלא נשמרה.

## חוזה ה-API
### `POST /quiz` (שאלון האבחון)
אותם שדות שהשאלון שלח עד היום ל-Make: `name, phone, stuck[], improve[], budget_planned, budget_now, instagram, facebook, website, other_assets, lead_id, hp, elapsed_ms, utm_*, landing_page, hero_variant, marketing_consent`.
ל-Make מגיעים אותם שדות, בלי `hp` ובלי הטוקן, ובתוספת `relay_key`. ערך שמתחיל ב-`= + - @` מקבל `'` בתחילתו. `hero_variant` הוא רק `A`, `B` או ריק, ו-`marketing_consent` הוא רק `כן (נוסח …)` או `לא`.
תשובות: `200 {ok:true, lead_id}` רק אחרי ש-Make ענה `{"ok":true}` · `422` · `429` · `403` · `413` · `502/503`

### `POST /` או `POST /lead` (טופס פנייה מלא, לשימוש עתידי)
`Content-Type: application/json`

```json
{
  "lead_id": "uuid", "name": "", "phone": "05XXXXXXXX", "email": "",
  "business": "", "website": "", "industry": "", "budget": "", "goal": "",
  "marketing_consent": false, "form_variant": "multistep-v1",
  "experiments": { "home": "a" },
  "attribution": { "landing_page": "", "page_url": "", "referrer": "",
    "utm_source": "", "utm_medium": "", "utm_campaign": "", "utm_content": "", "utm_term": "",
    "gclid": "", "fbclid": "", "ttclid": "" },
  "hp": "", "elapsed_ms": 12000, "turnstile_token": ""
}
```
תשובות: `200 {ok:true, lead_id}` (ליד כפול מקבל בדיוק את אותה תשובה, עם ה-`lead_id` ששלח) · `422 {fields:[…]}` · `429` · `403` · `413` · `503/502`

### הליד שנשלח ליעדים (שטוח)
`lead_id, created_at, name, phone, email, business, website, industry, budget, goal, marketing_consent, form_variant, experiments, source, landing_page, page_url, referrer, utm_source, utm_medium, utm_campaign, utm_content, utm_term, gclid, gbraid, wbraid, fbclid, ttclid, li_fat_id, msclkid, user_agent, country`

## אבטחה מובנית
כל ההגנות נבדקות ב-`npm run test:worker` (גם ב-CI), בלי שום פנייה לשירות חיצוני.
- **CORS:** מוגבל ל-`ALLOWED_ORIGINS`, ונכשל סגור. בלי הרשימה כל פנייה נדחית (503), ולעולם לא מוחזר `*`
- **הגבלת קצב:**
  - פרץ: binding בשם `RATE_LIMITER`, עד 3 בדקה לכל IP, אטומי. הבדיקה רצה לפני קריאת הגוף.
  - מעבר לזה: תקרה שעתית ב-KV, ברירת מחדל 5 בשעה.
  - מפתח ההגבלה הוא טביעה מגובבת של ה-IP, לא הכתובת עצמה.
- **גודל הבקשה:** עד 16KB. `Content-Length` גדול נדחה (413) בלי לקרוא את הגוף, וגוף בלי אורך מוצהר נעצר ברגע שעובר את הגבול
- **Turnstile (לא בשימוש, לפי החלטת בעל האתר; השאלון לא שולח טוקן, ולכן לא מגדירים `TURNSTILE_SECRET`):** כשהסוד מוגדר, ה-Worker דורש טוקן.
  - הבדיקה חלה על כל הנתיבים.
  - טוקן שנוצר באתר אחר (hostname) או בטופס אחר (action) נדחה.
  - תקלה ברשת נכשלת סגור.
  - מפתחות הבדיקה של Cloudflare (`1x…AA`) עונים hostname `example.com`, ולכן איתם בדיקת ה-hostname מדולגת.
- **Honeypot וזמן מילוי מינימלי:** בוט מקבל "הצלחה" מזויפת ולא נשמר. גם בקשה בלי `elapsed_ms` נחשבת לבוט
- **ולידציה בצד לקוח ובצד שרת:** ניקוי תווי HTML ותווי בקרה, והגבלת אורך לכל שדה
- **ניטרול נוסחאות:** בעותק שנשלח ל-Webhooks, ערך שמתחיל ב-`= + - @` מקבל `'` בתחילתו
- **מניעת כפילויות:**
  - בשאלון: לפי אותו `lead_id`, כלומר לחיצה כפולה. ב-KV נשמר רק המזהה האקראי, בלי פרטים אישיים.
  - בטופס המלא: גם לפי טלפון ומייל, בתוך `DEDUPE_WINDOW_HOURS`.
  - ליד כפול מקבל תשובה זהה לליד חדש, כך שאי אפשר לבדוק בעזרתה אם מישהו פנה.
- **HubSpot:** איש קשר קיים לא נדרס מטופס ציבורי. במקום זה נוספת לו Note עם הפרטים החדשים, אחרי ניקוי HTML
- **התראת מייל:** בנושא מופיע `[לא מאומת]`, כי כל אחד יכול להקליד כתובת של מישהו אחר
- **ארכיון ב-KV (רק בטופס המלא):** לחצי שנה, כגיבוי גם אם יעד חיצוני נפל

### חתימה על Webhooks (`WEBHOOK_SECRET`)
כשמוגדר `WEBHOOK_SECRET`, כל בקשה ליעד Webhook נושאת את הכותרות האלה:
- `X-Timestamp`: שניות Unix
- `X-Signature-SHA256` = `hex(HMAC-SHA256(WEBHOOK_SECRET, X-Timestamp + "." + raw body))`

הצד המקבל צריך:
1. לחשב מחדש את החתימה ולהשוות.
2. לדחות `X-Timestamp` ישן מ-300 שניות.
3. להתעלם מ-`lead_id` שכבר טופל.

כך בקשה חתומה שנלכדה לא תעבוד שוב. **שינוי מ-30.11.2026:** קודם החתימה הייתה על הגוף בלבד. צד מקבל שבודק את הפורמט הישן צריך עדכון. היום אין כזה: Make לא בודק חתימה, וב-Make הבדיקה היא לפי `relay_key`.

## יעדים

### Make.com / Zapier / כל Webhook
`npx wrangler secret put WEBHOOK_URLS`: כתובת אחת או יותר, מופרדות בפסיק.
- Make: Scenario חדש → Webhooks → Custom webhook → מעתיקים את הכתובת
- Zapier: Webhooks by Zapier → Catch Hook
משם אפשר לפזר לכל מערכת (Monday, HubSpot, WhatsApp, Slack, Sheets וכו') בלי קוד.

### Google Sheets
1. גיליון חדש → Extensions → Apps Script → מדביקים:
```js
function doPost(e) {
  const lead = JSON.parse(e.postData.contents);
  const sh = SpreadsheetApp.getActive().getSheetByName('Leads') || SpreadsheetApp.getActive().insertSheet('Leads');
  const cols = ['created_at','lead_id','name','phone','email','business','website','industry','budget','goal','marketing_consent','utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','fbclid','ttclid','landing_page','referrer'];
  if (sh.getLastRow() === 0) sh.appendRow(cols);
  sh.appendRow(cols.map(c => lead[c] ?? ''));
  return ContentService.createTextOutput('ok');
}
```
2. Deploy → Web app → Execute as: Me, Access: Anyone → מעתיקים את ה-URL
3. `npx wrangler secret put SHEETS_WEBHOOK_URL`

### Monday.com CRM
- `MONDAY_API_TOKEN` (Profile → Developers → My access tokens), `MONDAY_BOARD_ID` (מספר הלוח מה-URL), `MONDAY_GROUP_ID` (אופציונלי)
- `MONDAY_COLUMN_MAP`: מיפוי שדות ל-Column IDs, לדוגמה:
  `{"phone":"phone_mkx1","email":"email_mkx2","business":"text_mkx3","utm_source":"text_mkx4","utm_campaign":"text_mkx5","budget":"text_mkx6","lead_id":"text_mkx7"}`
  (את ה-Column ID רואים בתפריט העמודה → Copy column ID. עמודות phone ו-email מזוהות לפי הקידומת)

### HubSpot
- Private App עם הרשאות `crm.objects.contacts.write`, ולכתיבת Notes גם הרשאה ל-Notes (`crm.objects.notes.write` או הרשאה מקבילה ב-HubSpot) → `HUBSPOT_TOKEN`
- יוצר איש קשר חדש. אם איש הקשר כבר קיים, **לא** מעדכן את הפרטים שלו, ומוסיף לו Note "פנייה חדשה מהאתר (פרטים לא מאומתים)". לשמירת UTM ב-HubSpot: יוצרים Custom properties ומרחיבים את `toHubSpot`.

### התראה במייל (Resend)
`RESEND_API_KEY`, `NOTIFY_EMAIL_TO` (אפשר כמה נמענים בפסיקים), `NOTIFY_EMAIL_FROM` (כתובת מדומיין מאומת ב-Resend)

### WhatsApp Business (Cloud API)
- `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_NOTIFY_TO` (מספר בפורמט 9725XXXXXXXX)
- הודעה יזומה מחייבת **Template מאושר**. ברירת מחדל: `new_lead_alert` בעברית עם 4 פרמטרים (שם, טלפון, עסק, מקור). אפשר לשנות דרך `WHATSAPP_TEMPLATE`
- חלופה פשוטה: התראת WhatsApp דרך Make/Zapier

### כפתור WhatsApp באתר
`contact.whatsapp` ב-`src/config/site.ts` (פורמט `9725XXXXXXXX`). הכפתור מופיע אוטומטית בסקשן יצירת קשר, ב-FAQ, בפוטר, ב-Sticky CTA במובייל ובעמוד התודה.

## בדיקה מקומית
```bash
npm run test:worker                                 # בדיקות האבטחה של ה-Worker (גם ב-CI), עם כל השירותים החיצוניים מדומים
npm run leads:dev                                   # מריץ את קוד ה-Worker האמיתי ב-Node, עם KV בזיכרון ו-Make מדומה ל-/quiz
#   ALLOWED_ORIGINS=http://localhost:4321 npm run leads:dev
#   PUBLIC_LEAD_ENDPOINT=http://localhost:8787/ npm run build && npm run preview
npm run qa:form                                     # בדיקת טופס, תודה, כפילויות, honeypot, CORS, XSS
```

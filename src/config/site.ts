/**
 * ============================================================
 *  BoostRize – קובץ ההגדרות המרכזי של האתר
 * ============================================================
 *  כאן משנים: שם המותג, פרטי קשר, רשתות חברתיות, מזהי מדידה,
 *  כתובת קבלת הלידים והגדרות הטופס.
 *
 *  כלל ברזל: שדה ריק ('') = הרכיב לא מוצג באתר.
 *  לא ממלאים פרטים שאינם אמיתיים.
 *
 *  ערכים שמתחילים ב-import.meta.env נלקחים ממשתני סביבה
 *  (קובץ .env מקומי או GitHub → Settings → Variables).
 *  ראו .env.example ו-CONTENT_GUIDE.md
 * ============================================================
 */

const env = import.meta.env;

export const site = {
  brand: {
    name: 'BoostRize',
    /** שם משפטי של העסק (מאישור עוסק פטור, רשות המסים) – בפוטר ובמסמכים המשפטיים */
    legalName: 'אלייד שמואל',
    tagline: 'שיווק ממומן שנמדד בלקוחות, לא בקליקים',
    description:
      'BoostRize מנהלת קמפיינים בפייסבוק ובגוגל לעסקי שירות שחיים מלידים. מתחילים ב-14 יום של ניהול בלי לשלם על הניהול, וממשיכים רק אם בוחרים להמשיך.',
    locale: 'he_IL',
    language: 'he',
    foundingYear: '', // TODO: להשלים רק אם רוצים להציג
  },

  /**
   * פרטים משפטיים לעמודי מדיניות הפרטיות, תנאי השימוש והצהרת הנגישות (ולפוטר).
   * שדה ריק = מוצג בעמוד כ"להשלים". לא ממלאים פרטים שלא אושרו על ידי בעל העסק.
   */
  legal: {
    /**
     * סוג העסק. מספר העוסק של עוסק פטור הוא מספר תעודת הזהות של בעליו, ולכן הוא לא מתפרסם באתר:
     * אתר שלא מוכר אונליין לא חייב להציג אותו, והפרסום חושף את בעל העסק לגניבת זהות (30.11.2026).
     */
    businessType: 'עוסק פטור',
    /** כתובת למשלוח מכתבים. ריק = לא מוצגת (לא חובה באתר הזה, ובעל העסק העדיף שלא, 30.11.2026) */
    postalAddress: '',
    /** רכז הנגישות. הטלפון והמייל נלקחים מ-contact */
    accessibilityContact: 'אלייד שמואל',
    /** כמה זמן שומרים פנייה שלא הפכה להתקשרות */
    leadRetention: 'עד 24 חודשים מהפנייה האחרונה',
  },

  /** פרטי קשר – כל שדה ריק פשוט לא יוצג באתר */
  contact: {
    phone: '058-655-4282', // לדוגמה: '050-0000000'
    whatsapp: '972586554282', // בפורמט בינלאומי בלי + ובלי מקפים, לדוגמה: '972500000000'
    whatsappMessage: 'היי BoostRize, אשמח לשמוע על 14 ימי הניסיון.\n\n*העסק שלי:* \n\n*תקציב פרסום חודשי:* ',
    email: 'eliyaddigital@gmail.com',
    address: '', // TODO (אופציונלי)
    hours: '', // לדוגמה: 'א׳–ה׳, 09:00–18:00'  TODO
  },

  social: {
    facebook: '',
    instagram: '',
    linkedin: '',
    tiktok: '',
    youtube: '',
  },

  /** קבלת לידים – כתובת ה-Backend (Cloudflare Worker / פונקציה אחרת). ריק = הטופס מוצג במצב "בקרוב" ולא מקבל פניות */
  leads: {
    /** Google Apps Script (Web app URL) ששומר את השאלון בגיליון. ריק = השאלון עובד ושולח לוואטסאפ בלבד */
    sheetEndpoint: (env.PUBLIC_SHEET_ENDPOINT as string | undefined) ?? '',
    endpoint: (env.PUBLIC_LEAD_ENDPOINT as string | undefined) ?? '',
    /** Cloudflare Turnstile – לא בשימוש: השאלון לא מציג שום בדיקת "אני לא רובוט" (החלטת בעל האתר, 30.11.2026) */
    turnstileSiteKey: (env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined) ?? '',
    /** גרסת הטופס – לשימוש ב-A/B testing (נשלח עם כל ליד ו-dataLayer) */
    // offer14-v2 = אותו שאלון, אחרי שיפור העמודים מ-30.12.2026 (תהליך קצר, שאלות קצרות, סדר חדש בגרסה B)
    // offer14-v1 = השאלון של 4 שאלות להצעת 14 ימי הניסיון (1.12.2026). multistep-v1 = השאלון הקודם של 6 שאלות
    formVariant: (env.PUBLIC_FORM_VARIANT as string | undefined) || 'offer14-v2', // || כי משתנה ריק ב-CI מגיע כמחרוזת ריקה
    requireMarketingConsent: false, // הסכמה לדיוור: תיבה נפרדת, אופציונלית ולא מסומנת מראש (חוק הספאם, סעיף 30א)
    /**
     * גרסת נוסח ההסכמה לדיוור (בשאלון ובמחשבון, MarketingConsent.astro). התאריך נשמר עם כל "כן" בגיליון, בעמודה V (הוכחה).
     * משנים את הנוסח? מעדכנים את התאריך ומוסיפים את הנוסח החדש לרשימה:
     *  - 30.11.2026: "אני מסכים/ה לקבל מ-BoostRize דברי פרסומת ועדכונים בוואטסאפ, ב-SMS ובמייל. לא חובה, ואפשר להסיר בכל עת."
     *  - 1.12.2026 (נוסח בעל האתר, אות באות): "אני מאשר/ת קבלת דיוור והודעות SMS מ-boostRize , בהתאם למדיניות הפרטיות." (קישור לעמוד המדיניות)
     */
    marketingConsentVersion: '1.12.2026',
  },

  /**
   * תפריט נגישות. userwayAccount = מזהה החשבון החינמי ב-UserWay (userway.org/code, בקשת הלקוח 30.11.2026):
   * כשהוא מוגדר, האתר טוען את תפריט UserWay (צד שמאל, באמצע, בעברית, בצבע הפחם של האתר) במקום התפריט המובנה.
   * ריק = התפריט המובנה (components/A11yMenu.astro). מזהה חשבון הוא ציבורי (מופיע בקוד העמוד), לא סוד.
   */
  accessibility: {
    userwayAccount: '',
  },

  /** מדידה – הכל נטען רק אחרי הסכמה (Consent Mode v2). אין להכניס מזהים פיקטיביים */
  analytics: {
    gtmId: (env.PUBLIC_GTM_ID as string | undefined) ?? '', // GTM-XXXXXXX
    /**
     * אם אין GTM – GA4 נטען ישירות. ברירת המחדל: הנכס של הסוכנות ב-Google Analytics ("אלייד דיגיטל", חובר 30.11.2026).
     * מזהה מדידה הוא ציבורי (מופיע בקוד של כל עמוד), לא סוד. משתנה PUBLIC_GA4_ID ב-GitHub גובר עליו.
     * || ולא ?? כי משתנה ריק ב-CI מגיע כמחרוזת ריקה
     */
    ga4Id: (env.PUBLIC_GA4_ID as string | undefined) || 'G-VX7L5CD2DP',
    clarityId: (env.PUBLIC_CLARITY_ID as string | undefined) ?? '',
    /** אימות Google Search Console (meta tag) */
    googleSiteVerification: (env.PUBLIC_GSC_VERIFICATION as string | undefined) ?? '',
  },

  /** ניסויי A/B – מפתח → וריאציות. הווריאציה נבחרת בצד הלקוח ונשמרת ב-localStorage */
  experiments: {
    // The whole homepage (client request, 2026-11-30): a = the regular page at /, b = the VSL page at /vsl/.
    // Split before the page is drawn by components/HomeSplit.astro (localStorage br_ab_home, force with ?ab_home=a|b).
    home: ['a', 'b'],
  } as Record<string, string[]>,

  /**
   * ההצעה (בעל האתר, 1.12.2026): 14 ימי ניהול קמפיינים בלי דמי ניהול ובלי התחייבות. תקציב הפרסום עצמו נשאר על הלקוח.
   * מהיום ה-15, רק אם הלקוח בוחר להמשיך: דמי ניהול חודשיים בהוראת קבע, מחודש לחודש.
   * מחירים: מציגים רק את הסכום, בלי שום אזכור של מע״מ (החלטת בעל האתר: הוא מסביר את זה בשיחה).
   * כל הטקסטים באתר לוקחים את המספרים מכאן, אז משנים פעם אחת.
   */
  offer: {
    trialDays: 14,
    /** תקציב הפרסום החודשי שההצעה בנויה בשבילו */
    minBudget: '5,000 ₪',
    /** דמי הניהול מהיום ה-15 */
    monthlyFee: '2,000 ₪',
    /** בניית דף נחיתה + VSL + CRM + אוטומציית וואטסאפ למי שאין לו דף שממיר. תשלום חד-פעמי */
    setupFee: '950 ₪',
    setupSpots: 5,
    /** המחיר הזה רק ל-5 הלקוחות הראשונים. כשהמקומות נגמרים: false, והאתר כותב שהמחיר נקבע בשיחה */
    setupOpen: true,
  },

  cta: {
    primary: 'לתיאום שיחת אסטרטגיה',
    primaryShort: 'שיחת אסטרטגיה',
    secondary: 'איך אנחנו עובדים',
    /** הכפתור הראשי (כחול) שמוביל לשאלון, בשתי שורות. הנוסח של בעל האתר, 1.12.2026 */
    trial: 'לשיחת אסטרטגיה קצרה',
    trialNote: '(14 ימי ניסיון בחינם)',
  },
} as const;

export type Site = typeof site;

export const whatsappUrl = site.contact.whatsapp
  ? `https://wa.me/${site.contact.whatsapp}?text=${encodeURIComponent(site.contact.whatsappMessage)}`
  : '';
export const telUrl = site.contact.phone ? `tel:${site.contact.phone.replace(/[^\d+]/g, '')}` : '';
export const mailUrl = site.contact.email ? `mailto:${site.contact.email}` : '';
export const hasDirectContact = Boolean(whatsappUrl || telUrl || mailUrl);
export const leadFormActive = Boolean(site.leads.endpoint);

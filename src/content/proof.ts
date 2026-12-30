/**
 * ============================================================
 *  הוכחות חברתיות – סיפורי הצלחה והמלצות
 * ============================================================
 *  חשוב: מוסיפים רק מידע אמיתי, עם אישור הלקוח לפרסום.
 *  פריט מוצג באתר רק כאשר verified: true.
 *  סקשן ללא פריטים מאומתים מוסתר אוטומטית.
 *
 *  ראו דוגמה מלאה (מוערת) בתחתית הקובץ ובקובץ CONTENT_GUIDE.md
 * ============================================================
 */

export type CaseStudy = {
  verified: boolean;
  /** שם הלקוח או תיאור אנונימי ("רשת קליניקות במרכז") – לפי מה שאושר */
  client: string;
  industry: string;
  logo?: string; // נתיב יחסי ב-public
  challenge: string;
  strategy: string;
  period?: string; // לדוגמה: 'ינואר–מרץ 2026'
  budget?: string; // לדוגמה: '25,000 ₪ לחודש'
  /** מדדים לפני/אחרי – רק מה שקיים ומאומת */
  metrics: { label: 'CPL' | 'CPA' | 'ROAS' | 'שיעור המרה' | string; before?: string; after: string }[];
  /** סדרת נתונים לגרף (לדוגמה: לידים לחודש). אופציונלי */
  chart?: { label: string; unit?: string; points: { x: string; y: number }[] };
  outcome: string;
};

export type Testimonial = {
  verified: boolean;
  /** אישור בכתב לפרסום התקבל? */
  consentToPublish: boolean;
  name: string;
  role: string;
  company?: string;
  quote: string;
  photo?: string; // נתיב יחסי ב-public
  logo?: string;
  videoUrl?: string; // קישור YouTube/Vimeo
};

/** ביקורת שהגיעה בוואטסאפ, מוצגת כשיחה. from: 'client' = הלקוח, 'us' = אנחנו. בלי מספר טלפון ובלי פרטים מזהים שלא אושרו */
export type WhatsappReview = {
  verified: boolean;
  /** אישור בכתב לפרסום התקבל? */
  consentToPublish: boolean;
  /** דוגמה בלבד: מוצגת עם התווית "דוגמה", ורק בתצוגה מקדימה. לעולם לא באתר החי */
  example?: boolean;
  name: string;
  role: string;
  messages: { from: 'client' | 'us'; text: string; time: string }[];
};

export const caseStudies: CaseStudy[] = [
  // דוגמה – למחוק את סימני ההערה ולהחליף בנתונים אמיתיים בלבד:
  // {
  //   verified: true,
  //   client: 'שם הלקוח',
  //   industry: 'נדל"ן',
  //   challenge: 'מה היה האתגר',
  //   strategy: 'מה עשינו',
  //   period: 'ינואר–מרץ 2026',
  //   budget: '20,000 ₪ לחודש',
  //   metrics: [ { label: 'CPL', before: '180 ₪', after: '95 ₪' }, { label: 'ROAS', after: '4.2' } ],
  //   chart: { label: 'לידים איכותיים לחודש', points: [ { x: 'ינו', y: 40 }, { x: 'פבר', y: 62 }, { x: 'מרץ', y: 88 } ] },
  //   outcome: 'התוצאה העסקית במשפט אחד',
  // },
];

export const testimonials: Testimonial[] = [
  // {
  //   verified: true,
  //   consentToPublish: true,
  //   name: 'שם מלא',
  //   role: 'מנכ"ל',
  //   company: 'שם העסק',
  //   quote: 'ציטוט אמיתי מהלקוח',
  // },
];

export const whatsappReviews: WhatsappReview[] = [
  // הדוגמה מראה איך ביקורת תיראה. כשמגיעה ביקורת אמיתית עם אישור: מוסיפים אותה כאן עם verified ו-consentToPublish, ומוחקים את הדוגמה.
  {
    verified: false,
    consentToPublish: false,
    example: true,
    name: 'שם הלקוח',
    role: 'סוג העסק',
    messages: [
      { from: 'client', text: 'היי אלייד, רציתי לעדכן אותך', time: '10:42' },
      { from: 'client', text: 'השבוע דיברתי עם אנשים שבאמת מתעניינים, לא כאלה שסתם השאירו פרטים', time: '10:42' },
      { from: 'client', text: 'סוף סוף ברור לי על מה אני משלם', time: '10:43' },
      { from: 'us', text: 'איזה כיף לשמוע! נעבור יחד על השיחות בזום, ונראה מה כדאי להגדיל', time: '10:47' },
      { from: 'client', text: 'סגור, תודה על הכול', time: '10:48' },
    ],
  },
];

/** הדוגמאות מוצגות רק בבנייה עם PUBLIC_EXAMPLE_REVIEWS=1 (לא מוגדר ב-GitHub, אז האתר החי לא מציג אותן) */
export const showExampleReviews = import.meta.env.PUBLIC_EXAMPLE_REVIEWS === '1';

export const publishedCases = caseStudies.filter((c) => c.verified);
export const publishedTestimonials = testimonials.filter((t) => t.verified && t.consentToPublish);

/**
 * The calculator's lead form: name + phone, then the numbers on screen go to the leads sheet and WhatsApp opens.
 * Shared by Hero.astro (version A) and Calculator.astro (version B); the markup is CalcLead.astro.
 *
 * Owner's request, 2026-12-01: every calculator lead leaves a name and a phone, and lands in the quiz tab
 * "BoostRize - אבחון שיווקי" (column W "מקור הליד" = "מחשבון", column X = the numbers), so all leads are in one tab.
 *
 * On a valid click WhatsApp opens right away with the details: nobody waits for the save. At the same moment the details
 * are posted to the Make webhook as form-urlencoded data (a "simple" request, so no CORS preflight) with keepalive, so the
 * request finishes even when the phone switches to WhatsApp. Make answers {"ok":true} once the row is written, and only
 * then generate_lead fires (the same rule as the quiz). If the save fails, the form says that sending the message matters.
 */
import { getAttribution, track } from './tracking';

export interface CalcValues { budget: string; leads: string; close: string; cpl: string; customers: string; cpa: string }

// Same rules as the quiz (LeadForm.astro) and the Make filter
const normPhone = (v: string) => v.replace(/[^\d+]/g, '').replace(/^\+?972/, '0');
const isPhone = (p: string) => /^0(5\d|[23489]|7\d)\d{7}$/.test(p);
const newId = () => { try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; } };

/** The WhatsApp message, with a blank line between the lines so it is easy to read (owner's request, 2026-12-01). */
export function calcMessage(name: string, phone: string, v: CalcValues): string {
  return [
    'היי BoostRize, עשיתי חישוב באתר:',
    `*שם:* ${name}`,
    `*טלפון:* ${phone}`,
    `*תקציב פרסום בחודש:* ${v.budget}`,
    `*פניות בחודש:* ${v.leads}`,
    `*אחוז שנסגרים:* ${v.close}`,
    `*לקוחות בחודש:* ${v.customers}`,
    `*עלות לליד:* ${v.cpl}`,
    `*עלות ללקוח:* ${v.cpa}`,
    'אשמח לבדוק איך משפרים את זה.',
  ].join('\n\n');
}

export function initCalcLead(calc: HTMLElement, getValues: () => CalcValues) {
  const form = calc.querySelector<HTMLFormElement>('[data-calc-lead]');
  if (!form) return;
  const wa = form.dataset.wa || '';
  const endpoint = form.dataset.endpoint || '';
  const field = (n: string) => form.elements.namedItem(n) as HTMLInputElement | null;
  const nameIn = field('name')!;
  const phoneIn = field('phone')!;
  const status = form.querySelector<HTMLElement>('[data-calc-status]')!;
  const where = calc.closest<HTMLElement>('[data-section]')?.dataset.section || 'calculator';
  const base = { form_id: 'cpa_calculator' };
  const homeVersion = () => (document.documentElement.dataset.homeVersion || '').toUpperCase();
  let started = false;
  let sentKey = ''; // details already sent: clicking again with the same details reopens WhatsApp but adds no second row

  const problem = (input: HTMLInputElement) => input === nameIn
    ? (nameIn.value.trim().length < 2 ? 'נא להזין שם מלא' : '')
    : (isPhone(normPhone(phoneIn.value)) ? '' : 'נא להזין מספר טלפון ישראלי תקין');
  const mark = (input: HTMLInputElement, msg: string) => {
    const err = document.getElementById(input.getAttribute('aria-describedby') || '');
    if (err) err.textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  };
  const say = (state: 'sent' | 'failed', text: string) => { status.dataset.state = state; status.textContent = text; };

  form.addEventListener('focusin', () => { if (!started) { started = true; track('form_start', base); } });
  // A field marked wrong loses the mark as soon as it is fixed
  form.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if ((t === nameIn || t === phoneIn) && t.getAttribute('aria-invalid') === 'true' && !problem(t)) mark(t, '');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = [nameIn, phoneIn].filter((input) => { const msg = problem(input); mark(input, msg); return Boolean(msg); });
    if (bad.length) {
      track('form_error', { ...base, error_type: 'validation' });
      bad[0].focus();
      return;
    }
    const name = nameIn.value.trim();
    const phone = normPhone(phoneIn.value);
    const values = getValues();
    // proof of consent for marketing messages: "כן (נוסח <date>)" only if the visitor ticked the box themself (sheet column V)
    const consent = field('marketing_consent')?.checked ? `כן (נוסח ${form.dataset.consentVersion || ''})` : 'לא';
    void save(name, phone, values, consent);
    const waUrl = `${wa}?text=${encodeURIComponent(calcMessage(name, phone, values))}`;
    // Opened inside the click so mobile browsers don't block it; the new tab gets no handle back to this page
    const win = window.open('', '_blank');
    if (win) { win.opener = null; win.location.href = waUrl; } else location.assign(waUrl);
    track('whatsapp_click', { click_location: where });
    say('sent', 'נפתחה הודעת וואטסאפ עם החישוב. נשאר רק ללחוץ בה על שליחה.');
  });

  async function save(name: string, phone: string, v: CalcValues, consent: string) {
    if (!endpoint) return;
    const key = JSON.stringify([name, phone, v, consent]);
    if (key === sentKey) return;
    sentKey = key;
    const leadId = newId();
    const a = getAttribution() as Record<string, string>;
    const body = new URLSearchParams({
      form_type: 'calculator', lead_id: leadId, name, phone, ...v,
      marketing_consent: consent,
      hp: field('company_url')?.value || '',
      hero_variant: homeVersion(),
      elapsed_ms: String(Math.round(performance.now())),
      utm_source: a.utm_source || '', utm_medium: a.utm_medium || '', utm_campaign: a.utm_campaign || '',
      utm_content: a.utm_content || '', utm_term: a.utm_term || '',
      landing_page: String(a.landing_page || ''),
    });
    let saved = false;
    try {
      const res = await fetch(endpoint, {
        method: 'POST', body, keepalive: true,
        signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(15000) : undefined, // Safari < 16 has no timeout()
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean };
      saved = res.ok && Boolean(j.ok);
    } catch { saved = false; }
    if (saved) {
      track('generate_lead', { ...base, lead_id: leadId, currency: 'ILS', home_version: homeVersion() });
    } else {
      sentKey = ''; // the next click tries again
      track('form_error', { ...base, error_type: 'sheet_save_failed' });
      say('failed', 'השמירה במערכת הפניות לא הצליחה, ולכן חשוב לשלוח את ההודעה בוואטסאפ: כך הפרטים יגיעו אלינו.');
    }
  }
}

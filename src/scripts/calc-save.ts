/**
 * Calculator → Google Sheet, tab "BoostRize - מחשבון" (owner's request, 2026-11-30).
 *
 * When the visitor clicks "שליחת הודעה בוואטסאפ" in the calculator, the numbers they set are saved in the background through
 * the same Make webhook as the quiz (form_type=calculator goes to its own route in the scenario). Nothing waits for it and
 * nothing is shown: WhatsApp opens exactly as before, even if saving fails (owner's rule: nothing may stop a lead).
 * The calculator has no personal details. Landing page and UTMs come from tracking.ts (ad click IDs only with consent).
 *
 * sendBeacon with form-urlencoded data: no CORS preflight, and it still goes out when the phone switches to the WhatsApp app.
 */
import { getAttribution } from './tracking';

export function saveCalculation(endpoint: string, values: Record<string, string>) {
  if (!endpoint) return;
  try {
    const a = getAttribution() as Record<string, string>;
    const id = (() => { try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; } })();
    const data = new URLSearchParams({
      form_type: 'calculator',
      lead_id: id,
      ...values,
      // which homepage version (A/B test) the calculation was made on
      hero_variant: (document.documentElement.dataset.homeVersion || '').toUpperCase(),
      // time on the page, for the bot check in Make
      elapsed_ms: String(Math.round(performance.now())),
      utm_source: a.utm_source || '',
      utm_medium: a.utm_medium || '',
      utm_campaign: a.utm_campaign || '',
      utm_content: a.utm_content || '',
      utm_term: a.utm_term || '',
      landing_page: String(a.landing_page || ''),
    });
    if (!navigator.sendBeacon?.(endpoint, data)) {
      void fetch(endpoint, { method: 'POST', mode: 'no-cors', keepalive: true, body: data }).catch(() => undefined);
    }
  } catch {
    /* never in the way of the WhatsApp message */
  }
}

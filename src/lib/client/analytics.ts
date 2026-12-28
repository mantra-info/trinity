'use client';
/**
 * Tracking events for GTM / GA4 / Meta. Events go to window.dataLayer; GTM and the
 * Pixel only load after consent, so nothing leaves the browser
 * without permission (see ConsentAndTags in Overlays.tsx). Only whitelisted, non-personal parameters are allowed.
 */

export type TrackEvent =
  | 'project_view'
  | 'project_compare'
  | 'floor_plan_view'
  | 'phone_click'
  | 'whatsapp_click'
  | 'brochure_download'
  | 'film_play'
  | 'generate_lead'
  | 'site_visit_request';

const ALLOWED = new Set([
  'project',
  'campaign_project',
  'enquiry_project',
  'bhk',
  'plan_id',
  'floor_variant',
  'lead_action',
  'form_location',
  'ui_location',
  'event_id',
  'lead_id',
  'file_name',
  'test_mode',
]);

type Params = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    fbq?: (...args: unknown[]) => void;
  }
}

/** Defensive: refuse anything that looks like an email address or phone number. */
function looksPersonal(v: string): boolean {
  return /@/.test(v) || /\+?\d[\d\s-]{7,}\d/.test(v);
}

export function sanitiseParams(params: Params): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (!ALLOWED.has(k) || v === null || v === undefined) continue;
    if (typeof v === 'string' && looksPersonal(v) && k !== 'event_id' && k !== 'lead_id') continue;
    out[k] = v;
  }
  return out;
}

export function track(event: TrackEvent, params: Params = {}): void {
  if (typeof window === 'undefined') return;
  const clean = sanitiseParams(params);
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...clean });
}

const FIRED_KEY = 'trinity:conversions';

function firedSet(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FIRED_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

/**
 * Fires the primary conversion exactly once per accepted lead id, even across
 * refreshes or repeated taps. The same id is the Meta event ID used by the
 * server-side Conversions API, so Meta deduplicates the pair.
 */
export function trackLeadOnce(leadId: string, params: Params, isVisit: boolean): boolean {
  const fired = firedSet();
  if (fired.has(leadId)) return false;
  fired.add(leadId);
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify([...fired].slice(-50)));
  } catch {
    /* ignore */
  }
  track('generate_lead', { ...params, event_id: leadId, lead_id: leadId });
  if (isVisit) track('site_visit_request', { ...params, event_id: `${leadId}:visit`, lead_id: leadId });
  if (typeof window.fbq === 'function') {
    window.fbq('track', 'Lead', sanitiseParams({ project: params.enquiry_project, bhk: params.bhk }), { eventID: leadId });
  }
  return true;
}

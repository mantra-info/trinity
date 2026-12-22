/**
 * Enquiry validation shared by the browser (inline errors) and the server
 * (authoritative). No dependencies beyond libphonenumber-js.
 */
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import { findPlan, isProjectId, type Bhk, type EnquiryProject, type ProjectId } from '@/content/projects';

export type Intent = 'pricing' | 'visit' | 'brochure';
export type Delivery = 'call' | 'whatsapp' | 'email';
export type LandingProject = ProjectId | 'general';

export const INTENTS: Intent[] = ['pricing', 'visit', 'brochure'];
export const DELIVERY: Delivery[] = ['call', 'whatsapp', 'email'];
export const ENQUIRY_PROJECTS: EnquiryProject[] = ['nova', 'lakeview', 'both', 'help'];

export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id'] as const;
export const CLICK_ID_KEYS = ['gclid', 'gbraid', 'wbraid', 'fbclid'] as const;
export type UtmKey = (typeof UTM_KEYS)[number];
export type ClickIdKey = (typeof CLICK_ID_KEYS)[number];

/** Visit slots in India Standard Time. */
export const VISIT_SLOTS = ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'];
export const VISIT_WINDOW_DAYS = 60;

export interface LeadContext {
  landingProject: LandingProject;
  viewProject: ProjectId | null;
  formLocation: string;
  utm: Partial<Record<UtmKey, string>>;
  clickIds: Partial<Record<ClickIdKey, string>>;
  landingPath: string;
  landedAt: string;
  consent: { analytics: boolean; ads: boolean };
  gaClientId?: string | null;
  fbp?: string | null;
  fbc?: string | null;
}

export interface LeadInput {
  idempotencyKey: string;
  name: string;
  phoneCountry: string;
  phone: string;
  email: string;
  delivery: Delivery;
  project: EnquiryProject | '';
  bhk: '' | '3' | '4';
  planId: string | null;
  intent: Intent;
  visitDate: string;
  visitTime: string;
  marketingConsent: boolean;
  /** Honeypot: humans never fill it. */
  website?: string;
  context: LeadContext;
}

export interface NormalizedLead {
  idempotencyKey: string;
  name: string;
  phoneE164: string;
  phoneCountry: CountryCode;
  email: string | null;
  delivery: Delivery;
  project: EnquiryProject;
  bhk: Bhk | null;
  planId: string | null;
  floorVariantId: string | null;
  intent: Intent;
  visitDate: string | null;
  visitTime: string | null;
  marketingConsent: boolean;
  context: LeadContext;
}

export type FieldName = 'name' | 'phone' | 'email' | 'project' | 'bhk' | 'planId' | 'visitDate' | 'visitTime' | 'delivery' | 'intent' | 'form';
export type FieldErrors = Partial<Record<FieldName, string>>;

export type ValidationResult = { ok: true; value: NormalizedLead } | { ok: false; errors: FieldErrors };

const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{1,79}$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAFE_ID_RE = /^[A-Za-z0-9_\-.~]{1,255}$/;
const KEY_RE = /^[A-Za-z0-9-]{16,64}$/;

/** YYYY-MM-DD for "now" in Asia/Kolkata. */
export function todayInIndia(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Campaign values must not carry personal data: drop anything that looks like an email or phone. */
export function sanitiseCampaignValue(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const v = value.trim().slice(0, 150);
  if (!v) return undefined;
  if (/@/.test(v) || /\d{8,}/.test(v.replace(/[\s-]/g, ''))) return undefined;
  return v;
}

export function sanitiseContext(raw: unknown): LeadContext {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const utm: Partial<Record<UtmKey, string>> = {};
  for (const k of UTM_KEYS) {
    const v = sanitiseCampaignValue(c.utm?.[k]);
    if (v) utm[k] = v;
  }
  const clickIds: Partial<Record<ClickIdKey, string>> = {};
  for (const k of CLICK_ID_KEYS) {
    const v = c.clickIds?.[k];
    if (typeof v === 'string' && SAFE_ID_RE.test(v)) clickIds[k] = v;
  }
  const landing = c.landingProject;
  const safeCookie = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_.\-]{1,200}$/.test(v) ? v : null);
  const landedAt = typeof c.landedAt === 'string' && !Number.isNaN(Date.parse(c.landedAt)) ? new Date(c.landedAt).toISOString() : new Date().toISOString();
  const path = typeof c.landingPath === 'string' && c.landingPath.startsWith('/') ? c.landingPath.split('?')[0].slice(0, 120) : '/homes';
  return {
    landingProject: isProjectId(landing) ? landing : 'general',
    viewProject: isProjectId(c.viewProject) ? c.viewProject : null,
    formLocation: typeof c.formLocation === 'string' && /^[a-z0-9:_-]{1,40}$/.test(c.formLocation) ? c.formLocation : 'unknown',
    utm,
    clickIds,
    landingPath: path,
    landedAt,
    consent: { analytics: c.consent?.analytics === true, ads: c.consent?.ads === true },
    gaClientId: c.consent?.analytics === true ? safeCookie(c.gaClientId) : null,
    fbp: c.consent?.ads === true ? safeCookie(c.fbp) : null,
    fbc: c.consent?.ads === true ? safeCookie(c.fbc) : null,
  };
}

export function validateLead(raw: unknown, now = new Date()): ValidationResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<LeadInput>;
  const errors: FieldErrors = {};

  const idempotencyKey = typeof r.idempotencyKey === 'string' && KEY_RE.test(r.idempotencyKey) ? r.idempotencyKey : '';
  if (!idempotencyKey) errors.form = 'Please refresh the page and try again.';

  const name = typeof r.name === 'string' ? r.name.trim().replace(/\s+/g, ' ') : '';
  if (!name) errors.name = 'Enter your name.';
  else if (!NAME_RE.test(name)) errors.name = 'Enter your name using letters only.';

  const country = (typeof r.phoneCountry === 'string' ? r.phoneCountry.toUpperCase() : 'IN') as CountryCode;
  const phoneRaw = typeof r.phone === 'string' ? r.phone.trim() : '';
  let phoneE164 = '';
  if (!phoneRaw) errors.phone = 'Enter your phone number.';
  else {
    const parsed = parsePhoneNumberFromString(phoneRaw, country);
    if (!parsed || !parsed.isValid()) errors.phone = 'Enter a valid phone number for the selected country.';
    else phoneE164 = parsed.number;
  }

  const delivery: Delivery = DELIVERY.includes(r.delivery as Delivery) ? (r.delivery as Delivery) : 'call';
  const emailRaw = typeof r.email === 'string' ? r.email.trim() : '';
  if (emailRaw && (!EMAIL_RE.test(emailRaw) || emailRaw.length > 160)) errors.email = 'Enter a valid email address.';
  if (!emailRaw && delivery === 'email') errors.email = 'Enter your email address, or choose another way to receive details.';

  const project = ENQUIRY_PROJECTS.includes(r.project as EnquiryProject) ? (r.project as EnquiryProject) : null;
  if (!project) errors.project = 'Choose a project, or select “Help me choose”.';

  const bhk: Bhk | null = r.bhk === '3' ? 3 : r.bhk === '4' ? 4 : null;

  let planId: string | null = null;
  let floorVariantId: string | null = null;
  if (r.planId) {
    const plan = findPlan(r.planId);
    if (!plan || !project || plan.project !== project) {
      errors.planId = 'That plan is not part of the selected project. Choose another plan or clear it.';
    } else if (bhk && plan.bhk !== bhk) {
      errors.planId = `That plan is a ${plan.bhk} BHK. Change the plan or the bedroom choice.`;
    } else {
      planId = plan.id;
      floorVariantId = plan.floorVariantId;
    }
  }

  const intent: Intent = INTENTS.includes(r.intent as Intent) ? (r.intent as Intent) : 'pricing';
  let visitDate: string | null = null;
  let visitTime: string | null = null;
  if (intent === 'visit') {
    const today = todayInIndia(now);
    const d = typeof r.visitDate === 'string' ? r.visitDate : '';
    if (!d) errors.visitDate = 'Choose a preferred date.';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) errors.visitDate = 'Enter a valid date.';
    else if (d < today) errors.visitDate = 'Choose today or a later date.';
    else if (d > addDays(today, VISIT_WINDOW_DAYS)) errors.visitDate = `Choose a date within the next ${VISIT_WINDOW_DAYS} days.`;
    else visitDate = d;
    const t = typeof r.visitTime === 'string' ? r.visitTime : '';
    if (!t) errors.visitTime = 'Choose a preferred time.';
    else if (!VISIT_SLOTS.includes(t)) errors.visitTime = 'Choose one of the listed times.';
    else visitTime = t;
  }

  if (Object.keys(errors).length > 0 || !project) return { ok: false, errors };

  return {
    ok: true,
    value: {
      idempotencyKey,
      name,
      phoneE164,
      phoneCountry: country,
      email: emailRaw || null,
      delivery,
      project,
      bhk,
      planId,
      floorVariantId,
      intent,
      visitDate,
      visitTime,
      marketingConsent: r.marketingConsent === true,
      context: sanitiseContext(r.context),
    },
  };
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

import 'server-only';
import crypto from 'node:crypto';
import { getDb, transaction } from './db';
import { isTestMode, serverConfig } from '@/config/server';
import { PROJECTS, enquiryProjectLabel, findPlan, isProjectId } from '@/content/projects';
import type { NormalizedLead } from '@/lib/lead-schema';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Random, opaque lead reference, e.g. "TRN-7K3Q9-M2XHD" (50 bits). Shared with the buyer and used as event ID. */
export function newLeadId(): string {
  const bytes = crypto.randomBytes(10);
  let s = '';
  for (let i = 0; i < 10; i++) s += CROCKFORD[bytes[i] & 31];
  return `TRN-${s.slice(0, 5)}-${s.slice(5)}`;
}

export const LEAD_ID_RE = /^TRN-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/;

export function hashValue(value: string): string {
  return crypto.createHmac('sha256', serverConfig.leadSecret).update(value).digest('hex').slice(0, 32);
}

// ---------- rate limiting ----------

export interface RateLimitResult {
  limited: boolean;
  retryAfterSeconds: number;
}

/** Sliding-window counter stored in SQLite so limits survive restarts. Records a hit when not limited. */
export function rateLimit(buckets: { key: string; limit: number; windowMs: number }[]): RateLimitResult {
  const db = getDb();
  const now = Date.now();
  db.prepare('DELETE FROM rate_hits WHERE at < ?').run(now - 86_400_000);
  for (const b of buckets) {
    const row = db.prepare('SELECT COUNT(*) AS n, MIN(at) AS first FROM rate_hits WHERE bucket = ? AND at > ?').get(b.key, now - b.windowMs) as {
      n: number;
      first: number | null;
    };
    if (row.n >= b.limit) {
      const retry = Math.max(1, Math.ceil(((row.first ?? now) + b.windowMs - now) / 1000));
      return { limited: true, retryAfterSeconds: retry };
    }
  }
  const ins = db.prepare('INSERT INTO rate_hits (bucket, at) VALUES (?, ?)');
  for (const b of buckets) ins.run(b.key, now);
  return { limited: false, retryAfterSeconds: 0 };
}

// ---------- leads ----------

export interface LeadRecord {
  id: string;
  created_at: string;
  test_mode: number;
  name: string;
  enquiry_project: string;
  bhk: number | null;
  plan_id: string | null;
  intent: string;
  landing_project: string;
  view_project: string | null;
  stage: string;
}

export function getLead(id: string): LeadRecord | null {
  if (!LEAD_ID_RE.test(id)) return null;
  return (getDb().prepare('SELECT * FROM leads WHERE id = ?').get(id) as LeadRecord | undefined) ?? null;
}

export function getLeadByKey(key: string): LeadRecord | null {
  return (getDb().prepare('SELECT * FROM leads WHERE idempotency_key = ?').get(key) as LeadRecord | undefined) ?? null;
}

/** Same phone, project and purpose within 10 minutes is treated as the same enquiry. */
const DUPLICATE_WINDOW_MS = 10 * 60_000;

export interface CreateLeadResult {
  lead: LeadRecord;
  created: boolean;
}

export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
  pageUrl: string;
}

export function createLead(input: NormalizedLead, meta: RequestMeta): CreateLeadResult {
  return transaction((db) => {
    const byKey = db.prepare('SELECT * FROM leads WHERE idempotency_key = ?').get(input.idempotencyKey) as LeadRecord | undefined;
    if (byKey) return { lead: byKey, created: false };

    const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
    const dup = db
      .prepare('SELECT * FROM leads WHERE phone_e164 = ? AND enquiry_project = ? AND intent = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1')
      .get(input.phoneE164, input.project, input.intent, since) as LeadRecord | undefined;
    if (dup && (dup.plan_id ?? null) === input.planId) {
      db.prepare('INSERT INTO lead_events (lead_id, type, detail_json, created_at) VALUES (?, ?, ?, ?)').run(
        dup.id,
        'duplicate_submission',
        JSON.stringify({ formLocation: input.context.formLocation }),
        new Date().toISOString(),
      );
      return { lead: dup, created: false };
    }

    let id = newLeadId();
    while (db.prepare('SELECT 1 FROM leads WHERE id = ?').get(id)) id = newLeadId();
    const now = new Date().toISOString();
    const testMode = isTestMode() ? 1 : 0;

    db.prepare(
      `INSERT INTO leads (id, idempotency_key, created_at, test_mode, name, phone_e164, phone_country, email, delivery,
        enquiry_project, bhk, plan_id, floor_variant_id, intent, visit_date, visit_time, marketing_consent,
        landing_project, view_project, form_location, utm_json, click_ids_json, landing_path, landed_at, consent_json,
        ga_client_id, meta_ids_json, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      input.idempotencyKey,
      now,
      testMode,
      input.name,
      input.phoneE164,
      input.phoneCountry,
      input.email,
      input.delivery,
      input.project,
      input.bhk,
      input.planId,
      input.floorVariantId,
      input.intent,
      input.visitDate,
      input.visitTime,
      input.marketingConsent ? 1 : 0,
      input.context.landingProject,
      input.context.viewProject,
      input.context.formLocation,
      JSON.stringify(input.context.utm),
      JSON.stringify(input.context.clickIds),
      input.context.landingPath,
      input.context.landedAt,
      JSON.stringify(input.context.consent),
      input.context.gaClientId ?? null,
      input.context.consent.ads && (input.context.fbp || input.context.fbc)
        ? JSON.stringify({ fbp: input.context.fbp ?? undefined, fbc: input.context.fbc ?? undefined })
        : null,
      meta.ip ? hashValue(meta.ip) : null,
    );

    enqueue(db, id, 'crm', `crm:new:${id}`, crmPayload(id, now, testMode === 1, input));

    // Server-side Meta Lead, deduplicated with the browser Pixel by event_id = lead id.
    if (input.context.consent.ads && serverConfig.meta.pixelId && serverConfig.meta.capiToken) {
      enqueue(db, id, 'meta_capi', `meta:Lead:${id}`, {
        event_name: 'Lead',
        event_id: id,
        event_time: Math.floor(Date.now() / 1000),
        event_source_url: meta.pageUrl,
        user_data: {
          client_ip_address: meta.ip ?? undefined,
          client_user_agent: meta.userAgent ?? undefined,
          fbp: input.context.fbp ?? undefined,
          fbc: input.context.fbc ?? undefined,
        },
        custom_data: {
          project: input.project,
          bhk: input.bhk ?? undefined,
          plan_id: input.planId ?? undefined,
          lead_action: input.intent,
        },
      });
    }

    const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(id) as unknown as LeadRecord;
    return { lead, created: true };
  });
}

type Db = ReturnType<typeof getDb>;

export function enqueue(db: Db, leadId: string, kind: string, dedupeKey: string, payload: unknown): void {
  db.prepare(
    `INSERT OR IGNORE INTO outbox (lead_id, kind, dedupe_key, payload_json, status, attempts, next_attempt_at, created_at)
     VALUES (?, ?, ?, ?, 'pending', 0, ?, ?)`,
  ).run(leadId, kind, dedupeKey, JSON.stringify(payload), Date.now(), new Date().toISOString());
}

export function recordEvent(leadId: string, type: string, detail: Record<string, unknown> = {}): void {
  getDb()
    .prepare('INSERT INTO lead_events (lead_id, type, detail_json, created_at) VALUES (?, ?, ?, ?)')
    .run(leadId, type, JSON.stringify(detail), new Date().toISOString());
}

export function countEvents(leadId: string, type: string): number {
  const row = getDb().prepare('SELECT COUNT(*) AS n FROM lead_events WHERE lead_id = ? AND type = ?').get(leadId, type) as { n: number };
  return row.n;
}

/** What Trinity's sales CRM receives. Campaign project and enquired project are separate fields. */
function crmPayload(id: string, createdAt: string, testMode: boolean, l: NormalizedLead) {
  const plan = findPlan(l.planId);
  const projectName = isProjectId(l.project) ? PROJECTS[l.project].name : enquiryProjectLabel(l.project);
  return {
    type: 'enquiry.created',
    test: testMode,
    lead_id: id,
    created_at: createdAt,
    contact: {
      name: l.name,
      phone: l.phoneE164,
      phone_country: l.phoneCountry,
      email: l.email,
      preferred_channel: l.delivery,
      marketing_consent: l.marketingConsent,
    },
    enquiry: {
      action: l.intent,
      project: l.project,
      project_name: projectName,
      bhk: l.bhk,
      plan_id: plan?.id ?? null,
      plan_name: plan ? `${plan.name} (${plan.bhk} BHK)` : null,
      floor_variant_id: plan?.floorVariantId ?? null,
      floor_variant: plan?.floorVariant ?? null,
      saleable_area_sqft: plan?.areas.saleable ?? null,
      visit_preference: l.visitDate ? { date: l.visitDate, time: l.visitTime, timezone: 'Asia/Kolkata' } : null,
    },
    attribution: {
      campaign_project: l.context.landingProject,
      viewed_project: l.context.viewProject,
      form_location: l.context.formLocation,
      landing_path: l.context.landingPath,
      landed_at: l.context.landedAt,
      ...l.context.utm,
      ...l.context.clickIds,
    },
  };
}

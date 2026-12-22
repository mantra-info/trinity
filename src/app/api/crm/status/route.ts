import { NextResponse, type NextRequest } from 'next/server';
import { transaction } from '@/lib/server/db';
import { enqueue, LEAD_ID_RE } from '@/lib/server/leads';
import { bearer, secretMatches } from '@/lib/server/request';
import { serverConfig } from '@/config/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STAGES = {
  qualified_lead: { meta: 'QualifiedLead' },
  site_visit_completed: { meta: 'SiteVisitCompleted' },
  booking: { meta: 'Booking' },
} as const;
type Stage = keyof typeof STAGES;

/**
 * Trinity's CRM posts downstream outcomes here:
 *   POST /api/crm/status  Authorization: Bearer $CRM_INBOUND_SECRET
 *   { "lead_id": "TRN-…", "stage": "qualified_lead" | "site_visit_completed" | "booking", "occurred_at": ISO-8601 }
 * Each stage is recorded once per lead and forwarded to GA4 / Meta when configured and consented.
 */
export async function POST(req: NextRequest) {
  if (!secretMatches(bearer(req), serverConfig.crm.inboundSecret)) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { lead_id?: string; stage?: string; occurred_at?: string } | null;
  const leadId = body?.lead_id ?? '';
  const stage = body?.stage as Stage;
  if (!LEAD_ID_RE.test(leadId) || !(stage in STAGES)) return NextResponse.json({ error: 'lead_id and a valid stage are required' }, { status: 422 });
  const occurredAt = body?.occurred_at && !Number.isNaN(Date.parse(body.occurred_at)) ? new Date(body.occurred_at) : new Date();

  const result = transaction((db) => {
    const lead = db.prepare('SELECT id, consent_json, ga_client_id, meta_ids_json, enquiry_project, bhk, plan_id, landing_project FROM leads WHERE id = ?').get(leadId) as
      | { id: string; consent_json: string; ga_client_id: string | null; meta_ids_json: string | null; enquiry_project: string; bhk: number | null; plan_id: string | null; landing_project: string }
      | undefined;
    if (!lead) return { status: 404 as const };
    const seen = db.prepare('SELECT 1 FROM lead_events WHERE lead_id = ? AND type = ?').get(leadId, `stage:${stage}`);
    if (seen) return { status: 200 as const, duplicate: true };

    db.prepare('INSERT INTO lead_events (lead_id, type, detail_json, created_at) VALUES (?, ?, ?, ?)').run(leadId, `stage:${stage}`, JSON.stringify({ occurred_at: occurredAt.toISOString() }), new Date().toISOString());
    db.prepare('UPDATE leads SET stage = ?, stage_updated_at = ? WHERE id = ?').run(stage, new Date().toISOString(), leadId);

    const consent = JSON.parse(lead.consent_json) as { analytics: boolean; ads: boolean };
    const params = { project: lead.enquiry_project, campaign_project: lead.landing_project, bhk: lead.bhk ?? undefined, plan_id: lead.plan_id ?? undefined, lead_id: leadId };
    if (consent.analytics && lead.ga_client_id && serverConfig.ga4.measurementId && serverConfig.ga4.apiSecret) {
      enqueue(db, leadId, 'ga4_mp', `ga4:${stage}:${leadId}`, {
        client_id: lead.ga_client_id,
        timestamp_micros: occurredAt.getTime() * 1000,
        events: [{ name: stage, params }],
      });
    }
    // Meta needs at least one matching key; reuse the visitor's own _fbp/_fbc from the enquiry (never the phone or email).
    const metaIds = lead.meta_ids_json ? (JSON.parse(lead.meta_ids_json) as { fbp?: string; fbc?: string }) : null;
    if (consent.ads && metaIds && serverConfig.meta.pixelId && serverConfig.meta.capiToken) {
      enqueue(db, leadId, 'meta_capi', `meta:${stage}:${leadId}`, {
        event_name: STAGES[stage].meta,
        event_id: `${leadId}:${stage}`,
        event_time: Math.floor(occurredAt.getTime() / 1000),
        action_source: 'system_generated',
        user_data: metaIds,
        custom_data: params,
      });
    }
    return { status: 200 as const, duplicate: false };
  });

  if (result.status === 404) return NextResponse.json({ error: 'Unknown lead' }, { status: 404 });
  return NextResponse.json({ ok: true, duplicate: result.duplicate });
}

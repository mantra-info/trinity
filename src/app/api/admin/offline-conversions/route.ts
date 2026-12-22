import { NextResponse, type NextRequest } from 'next/server';
import { getDb } from '@/lib/server/db';
import { bearer, secretMatches } from '@/lib/server/request';
import { serverConfig } from '@/config/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * CSV of accepted leads and CRM-confirmed stages with ad click IDs, for Google Ads
 * offline conversion import and for cost-per-qualified-lead reporting by campaign
 * and selected property. Contains no names, phones or emails.
 *   GET /api/admin/offline-conversions?format=google_ads|report  Authorization: Bearer $ADMIN_TOKEN
 */
export async function GET(req: NextRequest) {
  const token = bearer(req); // header only: a token in the URL would end up in logs
  if (!secretMatches(token, serverConfig.adminToken)) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const format = req.nextUrl.searchParams.get('format') ?? 'report';
  const includeTest = req.nextUrl.searchParams.get('includeTest') === '1';

  const rows = getDb()
    .prepare(
      `SELECT l.id, l.created_at, l.test_mode, l.enquiry_project, l.landing_project, l.bhk, l.plan_id, l.intent, l.form_location,
              l.utm_json, l.click_ids_json, e.type AS stage_type, json_extract(e.detail_json, '$.occurred_at') AS stage_at
       FROM leads l LEFT JOIN lead_events e ON e.lead_id = l.id AND e.type LIKE 'stage:%'
       ${includeTest ? '' : 'WHERE l.test_mode = 0'}
       ORDER BY l.created_at`,
    )
    .all() as Record<string, string | number | null>[];

  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const gadsTime = (iso: string) => iso.replace('T', ' ').replace(/\.\d+Z$/, '+0000').replace(/Z$/, '+0000');

  let lines: string[];
  if (format === 'google_ads') {
    lines = ['Google Click ID,GBRAID,WBRAID,Conversion Name,Conversion Time,Order ID'];
    const seen = new Set<string>();
    for (const r of rows) {
      const ids = JSON.parse(String(r.click_ids_json)) as Record<string, string>;
      if (!ids.gclid && !ids.gbraid && !ids.wbraid) continue;
      const leadKey = `generate_lead:${r.id}`;
      if (!seen.has(leadKey)) {
        seen.add(leadKey);
        lines.push([ids.gclid, ids.gbraid, ids.wbraid, 'generate_lead', gadsTime(String(r.created_at)), r.id].map(esc).join(','));
      }
      if (r.stage_type) {
        const stage = String(r.stage_type).slice(6);
        lines.push([ids.gclid, ids.gbraid, ids.wbraid, stage, gadsTime(String(r.stage_at ?? r.created_at)), `${r.id}:${stage}`].map(esc).join(','));
      }
    }
  } else {
    lines = ['lead_id,created_at,test,stage,stage_at,campaign_project,enquiry_project,bhk,plan_id,action,form_location,utm_source,utm_medium,utm_campaign,utm_term,utm_content,gclid,gbraid,wbraid,fbclid'];
    for (const r of rows) {
      const u = JSON.parse(String(r.utm_json)) as Record<string, string>;
      const c = JSON.parse(String(r.click_ids_json)) as Record<string, string>;
      lines.push(
        [r.id, r.created_at, r.test_mode, r.stage_type ? String(r.stage_type).slice(6) : 'accepted', r.stage_at, r.landing_project, r.enquiry_project, r.bhk, r.plan_id, r.intent, r.form_location,
          u.utm_source, u.utm_medium, u.utm_campaign, u.utm_term, u.utm_content, c.gclid, c.gbraid, c.wbraid, c.fbclid].map(esc).join(','),
      );
    }
  }
  return new NextResponse(lines.join('\n') + '\n', {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="trinity-${format}.csv"` },
  });
}

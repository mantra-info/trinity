import { NextResponse, after, type NextRequest } from 'next/server';
import { PROJECTS, isProjectId } from '@/content/projects';
import { enqueue, getLead, recordEvent, countEvents } from '@/lib/server/leads';
import { getDb } from '@/lib/server/db';
import { deliverDue } from '@/lib/server/outbox';
import { sameOrigin } from '@/lib/server/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** "Request brochure" when no approved PDF exists yet: tells sales to send it. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { leadId?: string; project?: string } | null;
  const lead = getLead(body?.leadId ?? '');
  if (!lead || !isProjectId(body?.project)) return NextResponse.json({ error: 'We could not find your enquiry. Please send the form again.' }, { status: 404 });
  const project = body.project;

  if (countEvents(lead.id, `brochure_request:${project}`) === 0) {
    recordEvent(lead.id, `brochure_request:${project}`);
    enqueue(getDb(), lead.id, 'crm', `crm:brochure:${lead.id}:${project}`, {
      type: 'brochure.requested',
      test: lead.test_mode === 1,
      lead_id: lead.id,
      created_at: new Date().toISOString(),
      project,
      project_name: PROJECTS[project].name,
    });
    after(() => deliverDue(5).catch((e) => console.error('[outbox]', e)));
  }
  return NextResponse.json({ ok: true, leadId: lead.id, project }, { headers: { 'cache-control': 'no-store' } });
}

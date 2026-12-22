import { NextResponse, after, type NextRequest } from 'next/server';
import { validateLead, firstName } from '@/lib/lead-schema';
import { createLead, getLeadByKey, rateLimit, hashValue } from '@/lib/server/leads';
import { deliverDue } from '@/lib/server/outbox';
import { brochureOffers } from '@/lib/server/brochures';
import { clientIp, sameOrigin } from '@/lib/server/request';
import { serverConfig } from '@/config/server';
import type { EnquiryProject } from '@/content/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY = 16_000;

function json(body: unknown, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ error: 'This form must be sent from the Trinity homes page.' }, 403);

  const text = await req.text();
  if (text.length > MAX_BODY) return json({ error: 'The enquiry is too large to send.' }, 413);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return json({ error: 'We could not read the enquiry. Please try again.' }, 400);
  }

  // Honeypot: real visitors never see or fill this field.
  if (raw && typeof raw === 'object' && typeof (raw as { website?: unknown }).website === 'string' && (raw as { website: string }).website.trim()) {
    return json({ error: 'We could not accept this enquiry.' }, 400);
  }

  const result = validateLead(raw);
  if (!result.ok) return json({ error: 'Please check the highlighted fields.', fieldErrors: result.errors }, 422);
  const input = result.value;

  // A retry of an accepted enquiry (same idempotency key) returns the original lead.
  const existing = getLeadByKey(input.idempotencyKey);
  if (existing) return json(successBody(existing.id, false, input.name, existing.enquiry_project as EnquiryProject, existing.intent, existing.test_mode === 1), 200);

  const ip = clientIp(req);
  const ipKey = ip ? hashValue(ip) : 'unknown';
  const limit = rateLimit([
    { key: `ip10:${ipKey}`, limit: serverConfig.rateLimit.perIpPer10Min, windowMs: 10 * 60_000 },
    { key: `ipday:${ipKey}`, limit: serverConfig.rateLimit.perIpPerDay, windowMs: 86_400_000 },
    { key: `phone:${hashValue(input.phoneE164)}`, limit: serverConfig.rateLimit.perPhonePerHour, windowMs: 3_600_000 },
  ]);
  if (limit.limited) {
    return json(
      { error: `We have received several enquiries from this connection. Please try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes, or call us.` },
      429,
      { 'retry-after': String(limit.retryAfterSeconds) },
    );
  }

  let created;
  try {
    created = createLead(input, {
      ip,
      userAgent: req.headers.get('user-agent'),
      pageUrl: `${serverConfig.siteUrl}${input.context.landingPath}`,
    });
  } catch (err) {
    console.error('[leads] failed to save enquiry', err);
    return json({ error: 'We could not save your enquiry. Your details are still in the form. Please try again, or call us.' }, 503);
  }

  // Deliver to CRM / Meta after the response; the queue retries anything that fails.
  after(async () => {
    try {
      await deliverDue(10);
    } catch (err) {
      console.error('[outbox] delivery run failed', err);
    }
  });

  const { lead } = created;
  return json(
    successBody(lead.id, created.created, input.name, lead.enquiry_project as EnquiryProject, lead.intent, lead.test_mode === 1),
    created.created ? 201 : 200,
  );
}

function successBody(leadId: string, created: boolean, name: string, project: EnquiryProject, intent: string, testMode: boolean) {
  return {
    ok: true,
    leadId,
    /** true only the first time this enquiry is accepted: the conversion fires on this. */
    created,
    firstName: firstName(name),
    project,
    intent,
    testMode,
    brochures: brochureOffers(project),
  };
}

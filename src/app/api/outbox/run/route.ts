import { NextResponse, type NextRequest } from 'next/server';
import { deliverDue, outboxSummary, replayDead } from '@/lib/server/outbox';
import { bearer, secretMatches } from '@/lib/server/request';
import { serverConfig } from '@/config/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Called by a scheduler (every minute) or `npm run worker`. Retries anything still queued. */
export async function POST(req: NextRequest) {
  if (!secretMatches(bearer(req), serverConfig.cronSecret)) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const replayed = req.nextUrl.searchParams.get('replayDead') === '1' ? replayDead() : 0;
  const report = await deliverDue(100);
  return NextResponse.json({ ok: true, replayed, report, summary: outboxSummary() });
}

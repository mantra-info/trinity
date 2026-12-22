import fs from 'node:fs';
import { Readable } from 'node:stream';
import { NextResponse, type NextRequest } from 'next/server';
import { PROJECTS, isProjectId } from '@/content/projects';
import { brochurePath } from '@/lib/server/brochures';
import { getLead, recordEvent } from '@/lib/server/leads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Approved brochure, released only against an accepted enquiry reference. Repeat downloads reuse the same reference. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ project: string }> }) {
  const { project } = await ctx.params;
  const ref = req.nextUrl.searchParams.get('ref') ?? '';
  if (!isProjectId(project)) return NextResponse.json({ error: 'Unknown project.' }, { status: 404 });
  const lead = getLead(ref);
  if (!lead) return NextResponse.json({ error: 'Send an enquiry to download the brochure.' }, { status: 403 });
  const file = brochurePath(project);
  if (!file) return NextResponse.json({ error: 'This brochure is not available yet. Request it and the sales team will send it.' }, { status: 404 });

  recordEvent(lead.id, 'brochure_download', { project });
  const stat = fs.statSync(file);
  const stream = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  const name = `${PROJECTS[project].name.replace(/\s+/g, '-')}-Brochure.pdf`;
  return new NextResponse(stream, {
    headers: {
      'content-type': 'application/pdf',
      'content-length': String(stat.size),
      'content-disposition': `attachment; filename="${name}"`,
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex',
    },
  });
}

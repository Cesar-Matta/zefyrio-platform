import { NextRequest, NextResponse } from 'next/server';
import { verifyMissionReportToken } from '@/lib/reportVerifyServer';
import { createServiceRoleClient } from '@/lib/admin/auth';
import type { VerifiedMissionPayload } from '@/lib/reportVerify';
import { hitDurable, ipBucket, tooManyRequests } from '@/lib/rateLimit';

export async function GET(req: NextRequest) {
  const folio = (req.nextUrl.searchParams.get('f') ?? '').trim();
  const token = (req.nextUrl.searchParams.get('t') ?? '').trim();

  // Short-URL lookup by folio in Supabase (compact 33x33 QR)
  if (folio) {
    if (!/^[A-Za-z0-9_-]{4,48}$/.test(folio)) {
      return NextResponse.json({ valid: false, reason: 'malformed' }, { status: 200 });
    }
    const admin = createServiceRoleClient();
    if (!admin) {
      return NextResponse.json({ valid: false, reason: 'service_unavailable' }, { status: 503 });
    }
    // Only real lookups count: stops anyone walking through folios to read reports.
    if (!(await hitDurable(ipBucket(req, 'verify'), 300, 600))) return tooManyRequests(600);
    const { data, error } = await admin
      .from('verified_reports')
      .select('sig_short, payload')
      .eq('folio', folio)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ valid: false, reason: 'service_unavailable' }, { status: 503 });
    }
    if (!data?.payload || !data?.sig_short) {
      return NextResponse.json({ valid: false, reason: 'not_found' }, { status: 200 });
    }
    return NextResponse.json(
      { valid: true, sigShort: String(data.sig_short), payload: data.payload as VerifiedMissionPayload },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  // Legacy signed-token verification (?t=...)
  if (!token) {
    return NextResponse.json({ valid: false, reason: 'missing_token' }, { status: 400 });
  }
  let result: ReturnType<typeof verifyMissionReportToken>;
  try {
    result = verifyMissionReportToken(token);
  } catch {
    return NextResponse.json({ valid: false, reason: 'service_unavailable' }, { status: 503 });
  }
  if (!result.valid) {
    return NextResponse.json({ valid: false, reason: result.reason }, { status: 200 });
  }
  return NextResponse.json(
    { valid: true, sigShort: result.sigShort, payload: result.payload },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

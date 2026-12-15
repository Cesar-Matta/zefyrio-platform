import { NextRequest, NextResponse } from 'next/server';
import { verifyMissionReportToken } from '@/lib/reportVerifyServer';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('t') ?? '';
  if (!token) {
    return NextResponse.json({ valid: false, reason: 'missing_token' }, { status: 400 });
  }
  const result = verifyMissionReportToken(token);
  if (!result.valid) {
    return NextResponse.json({ valid: false, reason: result.reason }, { status: 200 });
  }
  return NextResponse.json(
    { valid: true, sigShort: result.sigShort, payload: result.payload },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

import { NextRequest, NextResponse } from 'next/server';
import { signMissionReport } from '@/lib/reportVerifyServer';
import { createServiceRoleClient } from '@/lib/admin/auth';
import type { VerifiedMissionPayload } from '@/lib/reportVerify';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<VerifiedMissionPayload>;
    if (!body?.folio || !body?.startedAt) {
      return NextResponse.json({ error: 'Missing required mission fields' }, { status: 400 });
    }
    const payload: VerifiedMissionPayload = {
      folio: String(body.folio).slice(0, 40),
      startedAt: String(body.startedAt).slice(0, 40),
      ...(body.endedAt ? { endedAt: String(body.endedAt).slice(0, 40) } : {}),
      place: String(body.place || '').slice(0, 120),
      coords: String(body.coords || '').slice(0, 60),
      pilot: String(body.pilot || '').slice(0, 100),
      license: String(body.license || '').slice(0, 80),
      drone: String(body.drone || '').slice(0, 120),
      ...(body.client ? { client: String(body.client).slice(0, 100) } : {}),
      ...(body.contract ? { contract: String(body.contract).slice(0, 60) } : {}),
      duration: String(body.duration || '—').slice(0, 30),
      maxAlt: String(body.maxAlt || '—').slice(0, 30),
      flightsBat: String(body.flightsBat || '—').slice(0, 40),
      media: String(body.media || '—').slice(0, 40),
      weather: String(body.weather || '—').slice(0, 180),
      airspace: String(body.airspace || '—').slice(0, 180),
      ...(body.risk ? { risk: String(body.risk).slice(0, 20) } : {}),
      ...(typeof body.radiusM === 'number' && Number.isFinite(body.radiusM) ? { radiusM: Math.round(body.radiusM) } : {}),
      checklists: String(body.checklists || '—').slice(0, 60),
      hasIncident: Boolean(body.hasIncident),
      issuedAt: String(body.issuedAt || new Date().toISOString()).slice(0, 40),
    };
    const { token, sigShort } = signMissionReport(payload);

    let stored = false;
    try {
      const admin = createServiceRoleClient();
      if (admin) {
        const { error } = await admin
          .from('verified_reports')
          .upsert(
            { folio: payload.folio, sig_short: sigShort, payload },
            { onConflict: 'folio' },
          );
        if (!error) stored = true;
      }
    } catch {
      // Fallback to signed token URL if DB is temporarily unreachable
    }

    return NextResponse.json({
      folio: payload.folio,
      shortUrl: `/verify?f=${encodeURIComponent(payload.folio)}`,
      stored,
      token,
      sigShort,
    });
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
}

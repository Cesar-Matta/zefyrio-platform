import { NextRequest, NextResponse } from 'next/server';
import { signMissionReport } from '@/lib/reportVerifyServer';
import { createServiceRoleClient } from '@/lib/admin/auth';
import { createClient } from '@/lib/supabase/server';
import { hitUserLimit, tooManyRequests } from '@/lib/rateLimit';
import { randomBytes } from 'node:crypto';
import type { VerifiedMissionPayload } from '@/lib/reportVerify';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Random, unguessable folio; every issued report gets its own. */
function newFolio(startedAt: string): string {
  const stamp = new Date(startedAt).toISOString().slice(0, 10).replace(/-/g, '');
  return `ZEF-${stamp}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Signs a mission report for one of the caller's own synced flights.
 * The server assigns the folio and takes times, pilot, place, coordinates and
 * incident flag from the stored flight; the other fields are as the pilot declared
 * them. Each issue is stored as a new immutable record, so earlier printed copies
 * keep verifying exactly what they show.
 */
export async function POST(req: NextRequest) {
  let sessionId: unknown;
  let body: Partial<VerifiedMissionPayload> | undefined;
  try {
    ({ sessionId, payload: body } = (await req.json()) as { sessionId?: unknown; payload?: Partial<VerifiedMissionPayload> });
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
  if (typeof sessionId !== 'string' || !UUID_RE.test(sessionId) || !body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Missing required mission fields' }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError && authError.name === 'AuthRetryableFetchError') throw authError;
    if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
    if (!(await hitUserLimit(req, user, 'sign', 30, 600))) return tooManyRequests(600);

    // RLS on flight_sessions only returns the caller's own flights.
    const { data: flight, error: flightError } = await supabase
      .from('flight_sessions')
      .select('id, started_at, ended_at, pilot_name, place_name, latitude, longitude, drone_label, incidents')
      .eq('id', sessionId)
      .maybeSingle();
    if (flightError) throw flightError;
    if (!flight?.started_at) return NextResponse.json({ error: 'Flight not found' }, { status: 404 });

    // The PDF is drawn from the pilot's local copy. Refuse to sign if that copy
    // differs from the stored flight, so the paper never disagrees with its QR.
    const sameTime = (a: unknown, b: string | null) =>
      (!a && !b) || (typeof a === 'string' && !!b && Date.parse(a) === Date.parse(b));
    const storedCoords = typeof flight.latitude === 'number' && typeof flight.longitude === 'number'
      ? `${flight.latitude.toFixed(5)}, ${flight.longitude.toFixed(5)}` : null;
    const stale =
      !sameTime(body.startedAt, flight.started_at) ||
      !sameTime(body.endedAt, flight.ended_at) ||
      (flight.place_name && body.place !== flight.place_name) ||
      (flight.pilot_name && body.pilot !== flight.pilot_name) ||
      (storedCoords && body.coords !== storedCoords) ||
      Boolean(body.hasIncident) !== Boolean(String(flight.incidents ?? '').trim());
    if (stale) return NextResponse.json({ error: 'Flight changed; refresh before printing' }, { status: 409 });

    const folio = newFolio(flight.started_at);
    const coords = storedCoords ?? String(body.coords || '');
    const payload: VerifiedMissionPayload = {
      folio,
      startedAt: flight.started_at,
      ...(flight.ended_at ? { endedAt: flight.ended_at } : {}),
      place: String(flight.place_name || body.place || '').slice(0, 120),
      coords: coords.slice(0, 60),
      pilot: String(flight.pilot_name || body.pilot || '').slice(0, 100),
      license: String(body.license || '').slice(0, 80),
      drone: String(body.drone || flight.drone_label || '').slice(0, 120),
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
      hasIncident: Boolean(String(flight.incidents ?? '').trim()),
      issuedAt: new Date().toISOString(),
    };
    const { token, sigShort } = signMissionReport(payload);

    // If it can't be stored, the PDF still gets a verifiable signed-token QR.
    let stored = false;
    const admin = createServiceRoleClient();
    if (admin) {
      const { error } = await admin.from('verified_reports').insert({
        folio, sig_short: sigShort, payload, user_id: user.id, session_id: flight.id,
      });
      if (error) console.error('[verify/sign] store failed', error.code, error.message);
      stored = !error;
    }

    return NextResponse.json({
      folio: payload.folio,
      shortUrl: `/verify?f=${encodeURIComponent(payload.folio)}`,
      stored,
      token,
      sigShort,
    });
  } catch (err) {
    console.error('[verify/sign] failed', err);
    return NextResponse.json({ error: 'Signing temporarily unavailable' }, { status: 503 });
  }
}

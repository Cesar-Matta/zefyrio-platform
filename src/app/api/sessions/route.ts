// /api/sessions — Flight log persistence (Supabase backend).
// GET    → list current user's flights (newest first)
// POST   → insert a flight
// PATCH  ?id=<uuid> → change a flight
// DELETE ?id=<uuid> → remove a flight
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { hitUserLimit, tooManyRequests } from '@/lib/rateLimit';

const DEV_BYPASS = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === 'true';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ['GO', 'CAUTION', 'NO-GO'];

// Codes Postgres/PostgREST give when a table or column doesn't exist yet,
// i.e. migration 0003 hasn't been applied. The client keeps the flight on the
// device and tries again later instead of losing its details.
const SETUP_CODES = ['42P01', '42703', 'PGRST204', 'PGRST205'];

type Body = Record<string, unknown>;

const str = (v: unknown, max = 500): string | null =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
const int = (v: unknown, max: number): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), max) : null;
};
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const iso = (v: unknown): string | null => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);

/** The columns a client may write, cleaned. Keys absent from the body are left out. */
function cleanFields(b: Body): Body {
  const out: Body = {};
  const set = (k: string, v: unknown) => { if (k in b) out[k] = v; };
  set('started_at', iso(b.started_at));
  set('ended_at', iso(b.ended_at));
  set('duration_seconds', int(b.duration_seconds, 86400 * 2) ?? 0);
  set('profile', str(b.profile, 40) ?? 'dron');
  set('status', typeof b.status === 'string' && STATUSES.includes(b.status) ? b.status : null);
  set('latitude', num(b.latitude));
  set('longitude', num(b.longitude));
  set('conditions', b.conditions && typeof b.conditions === 'object' ? b.conditions : {});
  set('notes', str(b.notes, 4000));
  set('drone_id', typeof b.drone_id === 'string' && UUID_RE.test(b.drone_id) ? b.drone_id : null);
  set('drone_label', str(b.drone_label, 200));
  set('place_name', str(b.place_name, 200));
  set('pilot_name', str(b.pilot_name, 200));
  set('crew_role', str(b.crew_role, 60));
  set('operation_type', str(b.operation_type, 60));
  set('max_altitude_ft', int(b.max_altitude_ft, 60000));
  set('batteries_used', int(b.batteries_used, 100));
  set('permit_number', str(b.permit_number, 120));
  set('permit_authority', str(b.permit_authority, 120));
  set('incidents', str(b.incidents, 4000));
  set('observer_name', str(b.observer_name, 200));
  set('client_job', str(b.client_job, 200));
  set('battery_end_pct', int(b.battery_end_pct, 100));
  set('preflight_done', typeof b.preflight_done === 'boolean' ? b.preflight_done : null);
  set('airspace_checked', typeof b.airspace_checked === 'boolean' ? b.airspace_checked : null);
  set('weather_attached', typeof b.weather_attached === 'boolean' ? b.weather_attached : true);
  return out;
}

function errorResponse(error: { code?: string; message: string }) {
  if (SETUP_CODES.includes(error.code ?? '')) {
    return NextResponse.json({ error: 'needs-setup' }, { status: 503 });
  }
  return NextResponse.json({ error: error.message }, { status: 500 });
}

// ─── GET ─────────────────────────────────────────────────────────────────────
export async function GET() {
  if (DEV_BYPASS) return NextResponse.json({ sessions: [], source: 'dev-bypass' });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });

  const { data, error } = await supabase
    .from('flight_sessions')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(500);

  if (error) return errorResponse(error);
  return NextResponse.json({ sessions: data ?? [], source: 'live' });
}

// ─── POST ────────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  if (body.status != null && !STATUSES.includes(String(body.status))) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }
  const fields = cleanFields(body);
  const id = typeof body.id === 'string' && UUID_RE.test(body.id) ? body.id : crypto.randomUUID();

  if (DEV_BYPASS) {
    // Echo back a synthesized row — caller keeps it on the device.
    return NextResponse.json({
      session: { ...fields, id, user_id: 'dev-bypass', created_at: new Date().toISOString() },
      source: 'dev-bypass',
    });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  if (!(await hitUserLimit(req, user, 'sessions', 1000, 600))) return tooManyRequests(600);

  if (fields.drone_id) fields.drone_id = await ownDrone(supabase, fields.drone_id as string);

  const { data, error } = await supabase
    .from('flight_sessions')
    .upsert({ started_at: new Date().toISOString(), ...fields, id, user_id: user.id })
    .select()
    .single();

  if (error) return errorResponse(error);
  return NextResponse.json({ session: data, source: 'live' });
}

// ─── PATCH ───────────────────────────────────────────────────────────────────
export async function PATCH(req: NextRequest) {
  const id = new URL(req.url).searchParams.get('id');
  if (!id || !UUID_RE.test(id)) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  if (body.status != null && !STATUSES.includes(String(body.status))) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }
  const fields = cleanFields(body);

  if (DEV_BYPASS) return NextResponse.json({ session: { ...fields, id }, source: 'dev-bypass' });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  if (!(await hitUserLimit(req, user, 'sessions', 1000, 600))) return tooManyRequests(600);

  if (fields.drone_id) fields.drone_id = await ownDrone(supabase, fields.drone_id as string);

  const { data, error } = await supabase
    .from('flight_sessions')
    .update(fields)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return errorResponse(error);
  return NextResponse.json({ session: data, source: 'live' });
}

// ─── DELETE ──────────────────────────────────────────────────────────────────
export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  if (DEV_BYPASS) return NextResponse.json({ ok: true, source: 'dev-bypass' });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  if (!(await hitUserLimit(req, user, 'sessions', 1000, 600))) return tooManyRequests(600);

  const { error } = await supabase
    .from('flight_sessions')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id); // users can only delete their own flights

  if (error) return errorResponse(error);
  return NextResponse.json({ ok: true, source: 'live' });
}

/** Keep a drone link only when the drone belongs to this pilot (RLS hides others). */
async function ownDrone(supabase: Awaited<ReturnType<typeof createClient>>, droneId: string): Promise<string | null> {
  const { data, error } = await supabase.from('drones').select('id').eq('id', droneId).maybeSingle();
  return !error && data ? droneId : null;
}

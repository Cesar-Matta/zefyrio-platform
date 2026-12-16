import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

const ALLOWED_FEATURES = new Set([
  'tab_inicio',
  'tab_vuelo',
  'tab_clima',
  'tab_mapa',
  'tab_bitacora',
  'tab_windy',
  'tool_profile',
  'tool_drones',
  'tool_batteries',
  'tool_spots',
  'tool_passport',
  'tool_carnet',
  'tool_courses',
  'tool_quotes',
  'tool_settings',
  'tool_support',
  'action_new_flight',
  'action_mission_pdf',
  'action_location_search',
  'onboarding_completed',
]);

export async function POST(req: Request) {
  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ ok: true, recorded: false });

  let feature = '';
  try {
    const body = await req.json() as { feature?: unknown };
    feature = typeof body?.feature === 'string' ? body.feature.trim() : '';
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!ALLOWED_FEATURES.has(feature)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const ua = req.headers.get('user-agent') ?? '';
  if (/bot|crawler|spider|headless|lighthouse/i.test(ua)) {
    return NextResponse.json({ ok: true, recorded: false });
  }

  let userId: string | null = null;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user && !user.is_anonymous) userId = user.id;
    }
  } catch {}

  const device = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ? 'mobile' : 'desktop';
  const country = (req.headers.get('x-vercel-ip-country') ?? '').trim().toUpperCase().slice(0, 2) || null;
  const eventDay = new Date().toISOString().slice(0, 10);

  try {
    await admin.from('feature_events').insert({
      event_day: eventDay,
      user_id: userId,
      feature,
      device,
      country,
    });
    return NextResponse.json({ ok: true, recorded: true });
  } catch {
    return NextResponse.json({ ok: true, recorded: false });
  }
}

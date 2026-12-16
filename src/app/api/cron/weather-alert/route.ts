// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Weather Alert Cron
// Called by Vercel Cron once a day (vercel.json). The Hobby plan only allows
// daily jobs, so this is a morning summary, not a live alert.
// For each push subscription with a saved place, it works out GO/CAUTION/NO-GO
// with the app's own limits and sends a push only when the status changed.
// A place whose weather can't be read gets no push: nothing is invented.
//
// Security: Vercel sends Authorization: Bearer <CRON_SECRET>. Without
// CRON_SECRET configured the job refuses to run, so nobody else can trigger
// pushes to every subscriber.
// ═══════════════════════════════════════════════════════════════════
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { fetchCurrentKp } from '@/lib/api/kp';
import { limitsFor, type DroneLimits } from '@/lib/limits';
import type { PilotSettings } from '@/lib/api/pilot';
import { alertWeatherUrl, evaluateForAlert, parseAlertWeather, type AlertEval, type FlightStatus } from '@/lib/weather/alertEval';

const VAPID_PUBLIC_KEY  = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY  || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY             || '';
const VAPID_SUBJECT     = process.env.VAPID_SUBJECT || 'mailto:admin@zefyrio.app';
const CRON_SECRET       = process.env.CRON_SECRET   || '';

// Service-role client bypasses RLS — required to read all subscriptions
function getAdminClient() {
  const url  = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key  = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  if (!url || !key) throw new Error('Supabase admin credentials not configured');
  return createClient(url, key);
}

async function evalPlace(lat: number, lon: number, kp: number | null, limits: DroneLimits): Promise<AlertEval | null> {
  try {
    const res = await fetch(alertWeatherUrl(lat, lon), { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const w = parseAlertWeather(await res.json());
    return w ? evaluateForAlert({ ...w, kp }, limits) : null;
  } catch {
    return null;
  }
}

const STATUS_ES: Record<FlightStatus, string> = { 'GO': 'se puede volar', 'CAUTION': 'precaución', 'NO-GO': 'no volar' };

function buildPayload(status: FlightStatus, prev: FlightStatus | null, e: AlertEval) {
  const emoji = status === 'NO-GO' ? '🔴' : status === 'CAUTION' ? '🟡' : '🟢';
  const title = `${emoji} Zefyrio: ${status} (${STATUS_ES[status]})`;
  const change = prev ? `Cambió de ${prev} a ${status}. ` : '';
  const body = `${change}${e.reason} Abre Zefyrio para ver el detalle.`;
  return { title, body, tag: 'weather-status', url: '/' };
}

export async function GET(req: NextRequest) {
  // Vercel automatically adds Authorization: Bearer <CRON_SECRET>
  const auth = req.headers.get('authorization');
  if (!CRON_SECRET || auth !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return NextResponse.json({ error: 'VAPID not configured', skipped: true });
  }

  let supabase;
  try {
    supabase = getAdminClient();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg, skipped: true });
  }

  const { data: subscriptions, error } = await supabase
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth, last_lat, last_lon, last_status')
    .not('last_lat', 'is', null)
    .not('last_lon', 'is', null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!subscriptions || subscriptions.length === 0) {
    return NextResponse.json({ sent: 0, message: 'No subscriptions with coordinates' });
  }

  const webpush = (await import('web-push')).default;
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  let sent = 0;
  let skipped = 0;
  const errors: string[] = [];

  const { kp } = await fetchCurrentKp();

  for (const sub of subscriptions) {
    try {
      const { data: profile, error: profileError } = await supabase.from('pilot_profiles').select('settings').eq('user_id', sub.user_id).maybeSingle();
      if (profileError || !profile) { skipped++; continue; }
      const settings = (profile.settings ?? {}) as PilotSettings;
      let drone = null;
      if (settings.defaultDroneId) {
        const result = await supabase.from('drones').select('max_gust_kmh,max_wind120_kmh').eq('user_id', sub.user_id).eq('id', settings.defaultDroneId).eq('retired', false).maybeSingle();
        if (result.error || !result.data) { skipped++; continue; }
        drone = result.data;
      }
      const eval_ = await evalPlace(sub.last_lat, sub.last_lon, kp, limitsFor(drone, settings));
      if (!eval_) { skipped++; continue; }
      const prev = sub.last_status as FlightStatus | null;

      // Only notify on status change (or if no previous status recorded)
      if (eval_.status === prev) { skipped++; continue; }

      const payload = buildPayload(eval_.status, prev, eval_);
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload)
      );

      // Update last_status
      await supabase
        .from('push_subscriptions')
        .update({ last_status: eval_.status, last_used_at: new Date().toISOString() })
        .eq('id', sub.id);

      sent++;
    } catch (err) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 410) {
        // Subscription expired — clean it up
        await supabase.from('push_subscriptions').delete().eq('id', sub.id);
      } else {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  return NextResponse.json({ sent, skipped, errors: errors.length ? errors : undefined });
}

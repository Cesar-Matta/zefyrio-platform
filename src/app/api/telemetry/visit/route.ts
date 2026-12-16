import { createHash } from 'crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

const ALLOWED_ROUTES = new Set(['/', '/login', '/demo', '/verify']);

function normalizeRoute(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '/';
  if (ALLOWED_ROUTES.has(s)) return s;
  if (s.startsWith('/verify')) return '/verify';
  if (s.startsWith('/demo')) return '/demo';
  if (s.startsWith('/login')) return '/login';
  return '/';
}

function detectDevice(ua: string): 'mobile' | 'desktop' {
  return /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua) ? 'mobile' : 'desktop';
}

export async function POST(req: Request) {
  const admin = createServiceRoleClient();
  if (!admin) {
    // Graceful no-op when service key is not configured yet
    return NextResponse.json({ ok: true, recorded: false });
  }

  let route = '/';
  let isDemo = false;
  try {
    const body = await req.json() as { route?: unknown; isDemo?: unknown };
    route = normalizeRoute(body?.route);
    isDemo = Boolean(body?.isDemo) || route === '/demo';
  } catch {
    // Accept empty body
  }

  let userId: string | null = null;
  let isAnonymousUser = false;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        isAnonymousUser = Boolean(user.is_anonymous);
        userId = isAnonymousUser ? null : user.id;
        if (isAnonymousUser) isDemo = true;
      }
    }
  } catch {
    // Proceed as anonymous visitor
  }

  const ua = req.headers.get('user-agent') ?? '';
  // Skip obvious bots/crawlers
  if (/bot|crawler|spider|headless|lighthouse|vercel-screenshot/i.test(ua)) {
    return NextResponse.json({ ok: true, recorded: false });
  }

  const forwarded = req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? '';
  const ip = forwarded.split(',')[0]?.trim() || 'unknown';
  const country = (req.headers.get('x-vercel-ip-country') ?? '').trim().toUpperCase().slice(0, 2) || null;
  const device = detectDevice(ua);

  const now = new Date();
  const visitDay = now.toISOString().slice(0, 10);
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 16) ?? 'zefyrio-visit';
  const visitorHash = createHash('sha256')
    .update(`${visitDay}|${userId ?? `${ip}|${ua.slice(0, 80)}`}|${salt}`)
    .digest('hex')
    .slice(0, 24);

  try {
    await admin.from('platform_visits').insert({
      visit_day: visitDay,
      visitor_hash: visitorHash,
      user_id: userId,
      route,
      is_demo: isDemo,
      device,
      country,
    });

    // Update real activity counter for authenticated non-anonymous users (throttled to 25 min)
    if (userId) {
      const { data: existing } = await admin
        .from('admin_user_meta')
        .select('last_seen_at, total_visits')
        .eq('user_id', userId)
        .maybeSingle();

      const lastMs = existing?.last_seen_at ? Date.parse(existing.last_seen_at) : 0;
      const shouldIncrement = !Number.isFinite(lastMs) || Date.now() - lastMs > 25 * 60_000;
      const nextVisits = (existing?.total_visits ?? 0) + (shouldIncrement ? 1 : 0);

      await admin.from('admin_user_meta').upsert(
        {
          user_id: userId,
          last_seen_at: now.toISOString(),
          total_visits: nextVisits,
          updated_at: now.toISOString(),
        },
        { onConflict: 'user_id' },
      );
    }

    return NextResponse.json({ ok: true, recorded: true });
  } catch {
    // Never fail client navigation if migration 0009 is not yet applied
    return NextResponse.json({ ok: true, recorded: false });
  }
}

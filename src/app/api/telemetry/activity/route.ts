import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

const VALID_TYPES = new Set(['page_enter', 'login', 'logout', 'feature', 'click', 'action']);

interface IncomingEvent {
  eventType?: unknown;
  action?: unknown;
  route?: unknown;
  meta?: unknown;
}

function shortUserAgent(ua: string): string {
  if (!ua) return '';
  const browser =
    /Edg\//i.test(ua) ? 'Edge'
    : /Chrome\//i.test(ua) && !/Edg\//i.test(ua) ? 'Chrome'
    : /Safari\//i.test(ua) && !/Chrome\//i.test(ua) ? 'Safari'
    : /Firefox\//i.test(ua) ? 'Firefox'
    : 'Browser';
  const os =
    /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
    : /Android/i.test(ua) ? 'Android'
    : /Windows/i.test(ua) ? 'Windows'
    : /Mac OS X/i.test(ua) ? 'macOS'
    : /Linux/i.test(ua) ? 'Linux'
    : '';
  return [browser, os].filter(Boolean).join(' · ');
}

export async function POST(req: Request) {
  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ ok: true, recorded: 0 });

  const ua = req.headers.get('user-agent') ?? '';
  if (/bot|crawler|spider|headless|lighthouse|vercel-screenshot/i.test(ua)) {
    return NextResponse.json({ ok: true, recorded: 0 });
  }

  let rawEvents: IncomingEvent[] = [];
  try {
    const body = await req.json() as { events?: IncomingEvent[] } & IncomingEvent;
    if (Array.isArray(body?.events)) {
      rawEvents = body.events.slice(0, 20);
    } else if (body?.action) {
      rawEvents = [body];
    }
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (rawEvents.length === 0) {
    return NextResponse.json({ ok: true, recorded: 0 });
  }

  let userId: string | null = null;
  let userEmail: string | null = null;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        userId = user.id;
        userEmail = user.email ?? (user.is_anonymous ? '(demo)' : null);
      }
    }
  } catch {}

  const forwarded = req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? '';
  const ip = forwarded.split(',')[0]?.trim().slice(0, 64) || null;
  const country = (req.headers.get('x-vercel-ip-country') ?? '').trim().toUpperCase().slice(0, 2) || null;
  const rawCity = req.headers.get('x-vercel-ip-city') ?? '';
  let city: string | null = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity).trim().slice(0, 80) || null;
    } catch {
      city = rawCity.trim().slice(0, 80) || null;
    }
  }
  const device = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua) ? 'mobile' : 'desktop';
  const uaShort = shortUserAgent(ua);

  const rows = rawEvents
    .map((ev) => {
      const route = typeof ev.route === 'string' ? ev.route.trim().slice(0, 120) : '/';
      if (route.startsWith('/admin')) return null;
      const action = typeof ev.action === 'string' ? ev.action.trim().slice(0, 160) : '';
      if (!action) return null;
      const evType = typeof ev.eventType === 'string' && VALID_TYPES.has(ev.eventType)
        ? ev.eventType
        : 'click';
      const meta = ev.meta && typeof ev.meta === 'object' && !Array.isArray(ev.meta)
        ? ev.meta
        : {};
      return {
        user_id: userId,
        user_email: userEmail,
        event_type: evType,
        action,
        route,
        ip,
        country,
        city,
        device,
        user_agent: uaShort,
        meta,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  if (rows.length === 0) {
    return NextResponse.json({ ok: true, recorded: 0 });
  }

  try {
    const { error } = await admin.from('activity_logs').insert(rows);
    if (error) return NextResponse.json({ ok: false, recorded: 0 }, { status: 503 });
    return NextResponse.json({ ok: true, recorded: rows.length });
  } catch {
    return NextResponse.json({ ok: false, recorded: 0 }, { status: 503 });
  }
}

import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';
import { isMissingTableError } from '@/lib/admin/audit';
import type { AdminActivityItem, ActivityEventType } from '@/lib/admin/types';

export const dynamic = 'force-dynamic';

const VALID_TYPES = new Set<ActivityEventType>(['page_enter', 'login', 'logout', 'feature', 'click', 'action']);

export async function GET(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ ready: false, tableReady: false, events: [] });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') ?? '').trim().toLowerCase();
  const type = searchParams.get('type') ?? 'all';
  const country = (searchParams.get('country') ?? 'all').trim().toUpperCase();
  const userId = (searchParams.get('userId') ?? '').trim();
  const excludeSelf = searchParams.get('excludeSelf') === '1';
  const limit = Math.min(200, Math.max(20, Number(searchParams.get('limit') || '100') || 100));

  let query = admin
    .from('activity_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (type !== 'all' && VALID_TYPES.has(type as ActivityEventType)) {
    query = query.eq('event_type', type);
  }
  if (country && country !== 'ALL') {
    query = query.eq('country', country);
  }
  if (userId) {
    query = query.eq('user_id', userId);
  } else if (excludeSelf && auth.email) {
    query = query.or(`user_email.is.null,user_email.neq.${auth.email}`);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({
        ready: true,
        tableReady: false,
        events: [],
        summary: { lastHourEvents: 0, onlineNow: 0, countriesToday: [] },
      });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const nowMs = Date.now();
  const min15Ms = 15 * 60_000;
  const hour1Ms = 60 * 60_000;
  const todayStr = new Date().toISOString().slice(0, 10);

  let lastHourEvents = 0;
  const onlineKeys = new Set<string>();
  const countryCounts = new Map<string, number>();

  const filteredRows = (data ?? []).filter((r) => {
    if (!excludeSelf || userId) return true;
    if (r.user_id && r.user_id === auth.userId) return false;
    if (r.user_email && String(r.user_email).toLowerCase() === auth.email) return false;
    return true;
  });

  let events: AdminActivityItem[] = filteredRows.map((r) => {
    const ms = Date.parse(r.created_at);
    if (Number.isFinite(ms)) {
      if (nowMs - ms <= hour1Ms) lastHourEvents++;
      if (nowMs - ms <= min15Ms) {
        onlineKeys.add(r.user_id || r.ip || String(r.id));
      }
    }
    if (r.country && String(r.created_at).slice(0, 10) === todayStr) {
      countryCounts.set(r.country, (countryCounts.get(r.country) ?? 0) + 1);
    }
    return {
      id: Number(r.id),
      createdAt: r.created_at,
      userId: r.user_id ?? null,
      userEmail: r.user_email ?? null,
      eventType: (r.event_type as ActivityEventType) || 'click',
      action: String(r.action ?? ''),
      route: String(r.route ?? '/'),
      ip: r.ip ?? null,
      country: r.country ?? null,
      city: r.city ?? null,
      device: r.device === 'mobile' ? 'mobile' : 'desktop',
      userAgent: r.user_agent ?? null,
    };
  });

  if (q) {
    events = events.filter((e) =>
      [e.userEmail, e.action, e.route, e.ip, e.country, e.city, e.userAgent]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }

  const countriesToday = [...countryCounts.entries()]
    .map(([code, count]) => ({ country: code, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return NextResponse.json({
    ready: true,
    tableReady: true,
    events,
    summary: {
      lastHourEvents,
      onlineNow: onlineKeys.size,
      countriesToday,
    },
  });
}

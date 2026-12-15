import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';
import { isMissingTableError, isUserBanned, listAllAuthUsers } from '@/lib/admin/audit';
import { FEATURE_LABELS, type AdminDailyPoint, type AdminFeatureUsage, type AdminOverviewData, type PlanId } from '@/lib/admin/types';

export const dynamic = 'force-dynamic';

function dayIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function GET(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  const admin = createServiceRoleClient();
  if (!admin) {
    return NextResponse.json({
      ready: false,
      missingEnv: 'SUPABASE_SERVICE_ROLE_KEY',
      migration0009Ready: false,
    });
  }

  const { searchParams } = new URL(req.url);
  const rawDays = Number(searchParams.get('days') || '30');
  const rangeDays = rawDays === 7 || rawDays === 90 ? rawDays : 30;

  try {
    const now = new Date();
    const nowMs = now.getTime();
    const todayStr = dayIso(now);
    const d7Ms = 7 * 86400_000;
    const d30Ms = 30 * 86400_000;
    const sinceDate = new Date(nowMs - (rangeDays - 1) * 86400_000);
    const sinceStr = dayIso(sinceDate);
    const monthStartIso = `${todayStr.slice(0, 7)}-01T00:00:00.000Z`;

    const [
      authUsers,
      profilesRes,
      sessionsRes,
      dronesRes,
      metaRes,
      visitsRes,
      paymentsRes,
      ticketsRes,
      orgsRes,
      featuresRes,
    ] = await Promise.all([
      listAllAuthUsers(admin),
      admin.from('pilot_profiles').select('user_id, full_name, city, country'),
      admin.from('flight_sessions').select('user_id'),
      admin.from('drones').select('user_id, retired'),
      admin.from('admin_user_meta').select('user_id, plan, plan_expires_at, last_seen_at, total_visits'),
      admin
        .from('platform_visits')
        .select('visit_day, visitor_hash, user_id, is_demo, device, country')
        .gte('visit_day', sinceStr)
        .limit(50000),
      admin.from('payments').select('amount_usd_cents, status, paid_at'),
      admin.from('support_tickets').select('status'),
      admin.from('organizations').select('id', { count: 'exact', head: true }),
      admin
        .from('feature_events')
        .select('feature, user_id')
        .gte('event_day', sinceStr)
        .limit(50000),
    ]);

    const visitsTableReady = !isMissingTableError(visitsRes.error);
    const metaTableReady = !isMissingTableError(metaRes.error);
    const featuresTableReady = !isMissingTableError(featuresRes.error);
    const migration0009Ready = visitsTableReady && metaTableReady;

    const profileMap = new Map<string, { hasProfile: boolean; country: string | null }>();
    if (!profilesRes.error && profilesRes.data) {
      for (const p of profilesRes.data) {
        profileMap.set(p.user_id, {
          hasProfile: Boolean(p.full_name || p.city || p.country),
          country: p.country ? String(p.country).trim() : null,
        });
      }
    }

    const usersWithFlights = new Set<string>();
    let totalFlights = 0;
    if (!sessionsRes.error && sessionsRes.data) {
      for (const s of sessionsRes.data) {
        totalFlights++;
        if (s.user_id) usersWithFlights.add(s.user_id);
      }
    }

    let totalDrones = 0;
    if (!dronesRes.error && dronesRes.data) {
      for (const d of dronesRes.data) {
        if (!d.retired) totalDrones++;
      }
    }

    const metaMap = new Map<string, { plan: PlanId; planExpiresAt: string | null; lastSeenAt: string | null }>();
    if (!metaRes.error && metaRes.data) {
      for (const m of metaRes.data) {
        metaMap.set(m.user_id, {
          plan: (m.plan as PlanId) || 'free',
          planExpiresAt: m.plan_expires_at ?? null,
          lastSeenAt: m.last_seen_at ?? null,
        });
      }
    }

    // Prepare daily buckets for chart
    const dailyMap = new Map<string, { signups: number; visitors: Set<string>; totalVisits: number; demoVisits: number }>();
    for (let i = rangeDays - 1; i >= 0; i--) {
      const key = dayIso(new Date(nowMs - i * 86400_000));
      dailyMap.set(key, { signups: 0, visitors: new Set(), totalVisits: 0, demoVisits: 0 });
    }

    let demoAccounts = 0;
    let totalUsers = 0;
    let confirmedUsers = 0;
    let newToday = 0;
    let new7d = 0;
    let new30d = 0;
    let withProfile = 0;
    let suspendedUsers = 0;
    let paidOrVipUsers = 0;
    let expiringSoon7d = 0;
    let activeUsersToday = 0;
    let activeUsers7d = 0;
    let activeUsers30d = 0;
    let mrrUsdCents = 0;

    const providerCounts = new Map<string, number>();
    const countryCounts = new Map<string, number>();

    for (const u of authUsers) {
      if (u.is_anonymous) {
        demoAccounts++;
        continue;
      }
      totalUsers++;

      const createdMs = Date.parse(u.created_at);
      const createdDay = u.created_at.slice(0, 10);
      if (createdDay === todayStr) newToday++;
      if (Number.isFinite(createdMs)) {
        if (nowMs - createdMs <= d7Ms) new7d++;
        if (nowMs - createdMs <= d30Ms) new30d++;
      }
      const bucket = dailyMap.get(createdDay);
      if (bucket) bucket.signups++;

      if (u.email_confirmed_at) confirmedUsers++;
      const prof = profileMap.get(u.id);
      if (prof?.hasProfile) withProfile++;
      if (prof?.country) {
        countryCounts.set(prof.country, (countryCounts.get(prof.country) ?? 0) + 1);
      }

      if (isUserBanned(u).banned) suspendedUsers++;

      const prov = (typeof u.app_metadata?.provider === 'string' && u.app_metadata.provider) || 'email';
      providerCounts.set(prov, (providerCounts.get(prov) ?? 0) + 1);

      const meta = metaMap.get(u.id);
      const plan: PlanId = meta?.plan ?? 'free';
      if (plan === 'pro_monthly' || plan === 'pro_yearly' || plan === 'vip' || plan === 'enterprise') {
        paidOrVipUsers++;
      }
      if (plan === 'pro_monthly') mrrUsdCents += 499;
      else if (plan === 'pro_yearly') mrrUsdCents += Math.round(3900 / 12);
      else if (plan === 'enterprise') mrrUsdCents += 2900;

      if (meta?.planExpiresAt) {
        const expMs = Date.parse(meta.planExpiresAt);
        if (Number.isFinite(expMs) && expMs > nowMs && expMs - nowMs <= d7Ms) {
          expiringSoon7d++;
        }
      }

      // Real activity uses the most recent between last_seen_at and last_sign_in_at
      const lastSeenMs = meta?.lastSeenAt ? Date.parse(meta.lastSeenAt) : NaN;
      const lastLoginMs = u.last_sign_in_at ? Date.parse(u.last_sign_in_at) : NaN;
      const effectiveMs = Math.max(
        Number.isFinite(lastSeenMs) ? lastSeenMs : 0,
        Number.isFinite(lastLoginMs) ? lastLoginMs : 0,
      );
      if (effectiveMs > 0) {
        if (dayIso(new Date(effectiveMs)) === todayStr) activeUsersToday++;
        if (nowMs - effectiveMs <= d7Ms) activeUsers7d++;
        if (nowMs - effectiveMs <= d30Ms) activeUsers30d++;
      }
    }

    // Traffic aggregation from platform_visits
    const uniqueTodaySet = new Set<string>();
    const unique7dSet = new Set<string>();
    const unique30dSet = new Set<string>();
    const demoVisitors30dSet = new Set<string>();
    let totalVisits30d = 0;
    let demoVisits30d = 0;
    let mobileCount = 0;
    let deviceTotal = 0;

    const d7Cutoff = dayIso(new Date(nowMs - 6 * 86400_000));
    const d30Cutoff = dayIso(new Date(nowMs - 29 * 86400_000));

    if (!visitsRes.error && visitsRes.data) {
      for (const v of visitsRes.data) {
        const vDay = String(v.visit_day).slice(0, 10);
        const vh = String(v.visitor_hash);
        const bucket = dailyMap.get(vDay);
        if (bucket) {
          bucket.totalVisits++;
          bucket.visitors.add(vh);
          if (v.is_demo) bucket.demoVisits++;
        }
        if (vDay === todayStr) uniqueTodaySet.add(vh);
        if (vDay >= d7Cutoff) unique7dSet.add(`${vDay}:${vh}`);
        if (vDay >= d30Cutoff) {
          unique30dSet.add(`${vDay}:${vh}`);
          totalVisits30d++;
          if (v.is_demo) {
            demoVisits30d++;
            demoVisitors30dSet.add(`${vDay}:${vh}`);
          }
          deviceTotal++;
          if (v.device === 'mobile') mobileCount++;
        }
        if (v.country && !countryCounts.size) {
          countryCounts.set(v.country, (countryCounts.get(v.country) ?? 0) + 1);
        }
      }
    }

    // Payments aggregation
    let revenueMonthUsdCents = 0;
    let revenueTotalUsdCents = 0;
    if (!paymentsRes.error && paymentsRes.data) {
      for (const p of paymentsRes.data) {
        if (p.status === 'paid') {
          const usd = Number(p.amount_usd_cents || 0);
          revenueTotalUsdCents += usd;
          if (p.paid_at && p.paid_at >= monthStartIso) {
            revenueMonthUsdCents += usd;
          }
        }
      }
    }

    // Tickets aggregation
    let openTickets = 0;
    let newTickets = 0;
    if (!ticketsRes.error && ticketsRes.data) {
      for (const t of ticketsRes.data) {
        if (t.status === 'new') {
          newTickets++;
          openTickets++;
        } else if (t.status === 'in_progress') {
          openTickets++;
        }
      }
    }

    // Feature usage aggregation
    const featureMap = new Map<string, { count: number; users: Set<string> }>();
    if (!featuresRes.error && featuresRes.data) {
      for (const f of featuresRes.data) {
        const key = String(f.feature || '');
        if (!key) continue;
        const entry = featureMap.get(key) ?? { count: 0, users: new Set<string>() };
        entry.count++;
        if (f.user_id) entry.users.add(String(f.user_id));
        featureMap.set(key, entry);
      }
    }

    const topFeatures: AdminFeatureUsage[] = [...featureMap.entries()]
      .map(([feature, stats]) => ({
        feature,
        label: FEATURE_LABELS[feature] ?? feature,
        count: stats.count,
        uniqueUsers: stats.users.size,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    const series: AdminDailyPoint[] = [...dailyMap.entries()].map(([day, val]) => ({
      day,
      signups: val.signups,
      uniqueVisitors: val.visitors.size,
      totalVisits: val.totalVisits,
      demoVisits: val.demoVisits,
    }));

    const data: AdminOverviewData = {
      ready: true,
      migration0009Ready,
      rangeDays,
      registrations: {
        totalUsers,
        confirmedUsers,
        newToday,
        new7d,
        new30d,
        withProfile,
        incompleteProfiles: totalUsers - withProfile,
        withFlights: usersWithFlights.size,
        suspendedUsers,
        demoAccounts,
        paidOrVipUsers,
        expiringSoon7d,
      },
      traffic: {
        visitsTableReady,
        uniqueToday: uniqueTodaySet.size,
        unique7d: unique7dSet.size,
        unique30d: unique30dSet.size,
        totalVisits30d,
        demoVisits30d,
        activeUsersToday,
        activeUsers7d,
        activeUsers30d,
        mobileSharePct: deviceTotal > 0 ? Math.round((mobileCount / deviceTotal) * 100) : 0,
      },
      platform: {
        totalFlights,
        totalDrones,
        openTickets,
        newTickets,
        revenueMonthUsdCents,
        revenueTotalUsdCents,
        mrrUsdCents,
        organizationsCount: orgsRes.count ?? 0,
      },
      funnel: {
        visitors30d: Math.max(unique30dSet.size, totalUsers),
        demoUsers30d: Math.max(demoVisitors30dSet.size, demoAccounts),
        registered: totalUsers,
        confirmed: confirmedUsers,
        withProfile,
        withFlight: usersWithFlights.size,
        proOrVip: paidOrVipUsers,
      },
      providers: [...providerCounts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      topCountries: [...countryCounts.entries()]
        .map(([country, count]) => ({ country, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
      topFeatures,
      featuresTableReady,
      series,
    };

    return NextResponse.json(data);
  } catch (err) {
    console.error('[Admin Overview] Error:', err);
    return NextResponse.json({ error: 'No se pudo cargar el resumen de analítica.' }, { status: 500 });
  }
}

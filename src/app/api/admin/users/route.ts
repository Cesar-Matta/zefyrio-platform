import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';
import { isMissingTableError, isUserBanned, listAllAuthUsers } from '@/lib/admin/audit';
import type { AdminAuditEntry, AdminUserSummary, PlanId } from '@/lib/admin/types';

export const dynamic = 'force-dynamic';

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
      users: [],
      total: 0,
      page: 1,
      totalPages: 1,
      auditLogs: [],
    });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') ?? '').trim().toLowerCase();
  const statusFilter = searchParams.get('status') ?? 'all';
  const planFilter = searchParams.get('plan') ?? 'all';
  const sortBy = searchParams.get('sort') ?? 'newest';
  const rawLimit = searchParams.get('limit') ?? '50';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const limit = rawLimit === 'all' ? 10000 : Math.min(200, Math.max(10, Number(rawLimit) || 50));

  try {
    const [
      authUsers,
      profilesRes,
      sessionsRes,
      dronesRes,
      notesRes,
      metaRes,
      orgMembersRes,
      auditRes,
    ] = await Promise.all([
      listAllAuthUsers(admin),
      admin.from('pilot_profiles').select('user_id, full_name, city, country'),
      admin.from('flight_sessions').select('user_id'),
      admin.from('drones').select('user_id, retired'),
      admin.from('admin_user_notes').select('user_id, note'),
      admin.from('admin_user_meta').select('user_id, plan, plan_expires_at, tags, last_seen_at, total_visits'),
      admin.from('organization_members').select('user_id, organizations(name)').eq('status', 'active'),
      admin
        .from('admin_audit_logs')
        .select('id, admin_email, action, target_user_id, target_email, details, created_at')
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    const notesTableReady = !isMissingTableError(notesRes.error);
    const metaTableReady = !isMissingTableError(metaRes.error);

    const notesMap = new Map<string, string>();
    if (!notesRes.error && notesRes.data) {
      for (const n of notesRes.data) {
        if (n.note) notesMap.set(n.user_id, n.note);
      }
    }

    const metaMap = new Map<string, {
      plan: PlanId;
      planExpiresAt: string | null;
      tags: string[];
      lastSeenAt: string | null;
      totalVisits: number;
    }>();
    if (!metaRes.error && metaRes.data) {
      for (const m of metaRes.data) {
        metaMap.set(m.user_id, {
          plan: (m.plan as PlanId) || 'free',
          planExpiresAt: m.plan_expires_at ?? null,
          tags: Array.isArray(m.tags) ? m.tags.map(String) : [],
          lastSeenAt: m.last_seen_at ?? null,
          totalVisits: Number(m.total_visits ?? 0),
        });
      }
    }

    const orgMap = new Map<string, string>();
    if (!orgMembersRes.error && orgMembersRes.data) {
      for (const row of orgMembersRes.data as Array<{ user_id: string; organizations?: { name?: string } | Array<{ name?: string }> | null }>) {
        const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
        if (org?.name) orgMap.set(row.user_id, org.name);
      }
    }

    const profileMap = new Map<string, { full_name: string | null; city: string | null; country: string | null }>();
    if (!profilesRes.error && profilesRes.data) {
      for (const p of profilesRes.data) {
        profileMap.set(p.user_id, {
          full_name: p.full_name ?? null,
          city: p.city ?? null,
          country: p.country ?? null,
        });
      }
    }

    const flightsByUser = new Map<string, number>();
    if (!sessionsRes.error && sessionsRes.data) {
      for (const s of sessionsRes.data) {
        flightsByUser.set(s.user_id, (flightsByUser.get(s.user_id) ?? 0) + 1);
      }
    }

    const dronesByUser = new Map<string, number>();
    if (!dronesRes.error && dronesRes.data) {
      for (const d of dronesRes.data) {
        if (!d.retired) {
          dronesByUser.set(d.user_id, (dronesByUser.get(d.user_id) ?? 0) + 1);
        }
      }
    }

    const nowMs = Date.now();
    const d7Ms = 7 * 86400_000;
    const d30Ms = 30 * 86400_000;

    let allUsers: AdminUserSummary[] = authUsers
      .filter((u) => !u.is_anonymous)
      .map((u) => {
        const prof = profileMap.get(u.id);
        const meta = metaMap.get(u.id);
        const ban = isUserBanned(u);
        const fullName = prof?.full_name?.trim()
          || (typeof u.user_metadata?.full_name === 'string' ? u.user_metadata.full_name : null)
          || (typeof u.user_metadata?.name === 'string' ? u.user_metadata.name : null);
        const hasProfile = Boolean(prof && (prof.full_name || prof.city || prof.country));
        const provider =
          (typeof u.app_metadata?.provider === 'string' && u.app_metadata.provider) || 'email';

        return {
          id: u.id,
          email: u.email ?? '(sin correo)',
          createdAt: u.created_at,
          lastSignInAt: u.last_sign_in_at ?? null,
          lastSeenAt: meta?.lastSeenAt ?? null,
          totalVisits: meta?.totalVisits ?? 0,
          emailConfirmed: Boolean(u.email_confirmed_at),
          banned: ban.banned,
          bannedUntil: ban.bannedUntil,
          provider,
          fullName,
          city: prof?.city ?? null,
          country: prof?.country ?? null,
          hasProfile,
          flightsCount: flightsByUser.get(u.id) ?? 0,
          dronesCount: dronesByUser.get(u.id) ?? 0,
          plan: meta?.plan ?? 'free',
          planExpiresAt: meta?.planExpiresAt ?? null,
          tags: meta?.tags ?? [],
          supportNote: notesMap.get(u.id) ?? null,
          organizationName: orgMap.get(u.id) ?? null,
        };
      });

    // Counts before filtering for quick UI badges
    const counts = {
      all: allUsers.length,
      active7d: 0,
      inactive30d: 0,
      incomplete: 0,
      unconfirmed: 0,
      suspended: 0,
    };

    const effectiveActivityMs = (u: AdminUserSummary) => {
      const a = u.lastSeenAt ? Date.parse(u.lastSeenAt) : 0;
      const b = u.lastSignInAt ? Date.parse(u.lastSignInAt) : 0;
      return Math.max(Number.isFinite(a) ? a : 0, Number.isFinite(b) ? b : 0);
    };

    for (const u of allUsers) {
      const act = effectiveActivityMs(u);
      if (act > 0 && nowMs - act <= d7Ms) counts.active7d++;
      if (act === 0 || nowMs - act > d30Ms) counts.inactive30d++;
      if (!u.hasProfile) counts.incomplete++;
      if (!u.emailConfirmed) counts.unconfirmed++;
      if (u.banned) counts.suspended++;
    }

    // Apply filters
    allUsers = allUsers.filter((u) => {
      if (statusFilter === 'active7d') {
        const act = effectiveActivityMs(u);
        if (!act || nowMs - act > d7Ms) return false;
      } else if (statusFilter === 'inactive30d') {
        const act = effectiveActivityMs(u);
        if (act > 0 && nowMs - act <= d30Ms) return false;
      } else if (statusFilter === 'incomplete' && u.hasProfile) {
        return false;
      } else if (statusFilter === 'unconfirmed' && u.emailConfirmed) {
        return false;
      } else if (statusFilter === 'suspended' && !u.banned) {
        return false;
      }

      if (planFilter !== 'all' && u.plan !== planFilter) {
        return false;
      }

      if (q) {
        const hay = [
          u.email,
          u.fullName,
          u.city,
          u.country,
          u.provider,
          u.plan,
          u.organizationName,
          ...u.tags,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Apply sorting
    allUsers.sort((a, b) => {
      if (sortBy === 'last_seen') return effectiveActivityMs(b) - effectiveActivityMs(a);
      if (sortBy === 'visits') return b.totalVisits - a.totalVisits || effectiveActivityMs(b) - effectiveActivityMs(a);
      if (sortBy === 'flights') return b.flightsCount - a.flightsCount || Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });

    const total = allUsers.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const pagedUsers = allUsers.slice(start, start + limit);

    const auditLogs: AdminAuditEntry[] = (!auditRes.error && auditRes.data)
      ? auditRes.data.map((a) => ({
          id: a.id,
          adminEmail: a.admin_email,
          action: a.action,
          targetUserId: a.target_user_id ?? null,
          targetEmail: a.target_email ?? null,
          details: (a.details as Record<string, unknown>) ?? {},
          createdAt: a.created_at,
        }))
      : [];

    return NextResponse.json({
      ready: true,
      notesTableReady,
      metaTableReady,
      counts,
      total,
      page: safePage,
      totalPages,
      users: pagedUsers,
      auditLogs,
    });
  } catch (err) {
    console.error('[Admin Users] Error:', err);
    return NextResponse.json({ error: 'No se pudo cargar el directorio de usuarios.' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

export interface AdminUserSummary {
  id: string;
  email: string;
  createdAt: string;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
  provider: string;
  fullName: string | null;
  city: string | null;
  country: string | null;
  hasProfile: boolean;
  flightsCount: number;
  dronesCount: number;
  supportNote: string | null;
}

export interface AdminAuditEntry {
  id: string;
  adminEmail: string;
  action: string;
  targetEmail: string | null;
  createdAt: string;
}

export interface AdminKpis {
  totalUsers: number;
  confirmedUsers: number;
  active7d: number;
  active30d: number;
  withProfile: number;
  incompleteProfiles: number;
  totalFlights: number;
  totalDrones: number;
}

export async function GET() {
  const auth = await requireSuperadmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  const admin = createServiceRoleClient();
  if (!admin) {
    return NextResponse.json({
      ready: false,
      missingEnv: 'SUPABASE_SERVICE_ROLE_KEY',
      kpis: null,
      users: [],
    });
  }

  try {
    // Load up to 500 auth users (sufficient for early launch; paginated later if needed)
    const { data: userList, error: listErr } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 500,
    });
    if (listErr) {
      return NextResponse.json({ error: listErr.message }, { status: 500 });
    }

    const authUsers = userList?.users ?? [];

    // Fetch non-sensitive metadata & counts only (never private scans/documents)
    const [profilesRes, sessionsRes, dronesRes, notesRes, auditRes] = await Promise.all([
      admin.from('pilot_profiles').select('user_id, full_name, city, country'),
      admin.from('flight_sessions').select('user_id'),
      admin.from('drones').select('user_id, retired'),
      admin.from('admin_user_notes').select('user_id, note'),
      admin.from('admin_audit_logs').select('id, admin_email, action, target_email, created_at').order('created_at', { ascending: false }).limit(20),
    ]);

    const notesMap = new Map<string, string>();
    const notesTableReady = !notesRes.error;
    if (!notesRes.error && notesRes.data) {
      for (const n of notesRes.data) {
        if (n.note) notesMap.set(n.user_id, n.note);
      }
    }

    const auditLogs: AdminAuditEntry[] = (!auditRes.error && auditRes.data)
      ? auditRes.data.map((a) => ({
          id: a.id,
          adminEmail: a.admin_email,
          action: a.action,
          targetEmail: a.target_email ?? null,
          createdAt: a.created_at,
        }))
      : [];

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
    let totalFlights = 0;
    if (!sessionsRes.error && sessionsRes.data) {
      for (const s of sessionsRes.data) {
        totalFlights++;
        flightsByUser.set(s.user_id, (flightsByUser.get(s.user_id) ?? 0) + 1);
      }
    }

    const dronesByUser = new Map<string, number>();
    let totalDrones = 0;
    if (!dronesRes.error && dronesRes.data) {
      for (const d of dronesRes.data) {
        if (!d.retired) {
          totalDrones++;
          dronesByUser.set(d.user_id, (dronesByUser.get(d.user_id) ?? 0) + 1);
        }
      }
    }

    const nowMs = Date.now();
    const d7Ms = 7 * 86400_000;
    const d30Ms = 30 * 86400_000;

    let confirmedUsers = 0;
    let active7d = 0;
    let active30d = 0;
    let withProfile = 0;

    const users: AdminUserSummary[] = authUsers
      .filter((u) => !u.is_anonymous)
      .map((u) => {
        const prof = profileMap.get(u.id);
        const fullName = prof?.full_name?.trim()
          || (typeof u.user_metadata?.full_name === 'string' ? u.user_metadata.full_name : null)
          || (typeof u.user_metadata?.name === 'string' ? u.user_metadata.name : null);
        const hasProfile = Boolean(prof && (prof.full_name || prof.city || prof.country));
        const emailConfirmed = Boolean(u.email_confirmed_at);
        const lastMs = u.last_sign_in_at ? Date.parse(u.last_sign_in_at) : NaN;

        if (emailConfirmed) confirmedUsers++;
        if (hasProfile) withProfile++;
        if (Number.isFinite(lastMs)) {
          if (nowMs - lastMs <= d7Ms) active7d++;
          if (nowMs - lastMs <= d30Ms) active30d++;
        }

        const provider =
          (typeof u.app_metadata?.provider === 'string' && u.app_metadata.provider) || 'email';

        return {
          id: u.id,
          email: u.email ?? '(sin correo)',
          createdAt: u.created_at,
          lastSignInAt: u.last_sign_in_at ?? null,
          emailConfirmed,
          provider,
          fullName,
          city: prof?.city ?? null,
          country: prof?.country ?? null,
          hasProfile,
          flightsCount: flightsByUser.get(u.id) ?? 0,
          dronesCount: dronesByUser.get(u.id) ?? 0,
          supportNote: notesMap.get(u.id) ?? null,
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const kpis: AdminKpis = {
      totalUsers: users.length,
      confirmedUsers,
      active7d,
      active30d,
      withProfile,
      incompleteProfiles: users.length - withProfile,
      totalFlights,
      totalDrones,
    };

    return NextResponse.json({ ready: true, notesTableReady, kpis, users, auditLogs });
  } catch (err) {
    console.error('[Admin Users] Error:', err);
    return NextResponse.json({ error: 'No se pudo cargar el directorio de usuarios' }, { status: 500 });
  }
}

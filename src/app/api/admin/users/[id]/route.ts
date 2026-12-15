import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';
import { isUserBanned } from '@/lib/admin/audit';
import type {
  ActivityEventType,
  AdminActivityItem,
  AdminAuditEntry,
  AdminPaymentItem,
  AdminTicketItem,
  AdminUserDetail,
  AdminUserDocumentItem,
  AdminUserDroneItem,
  AdminUserFlightItem,
  AdminUserSpotItem,
  PaymentProvider,
  PaymentStatus,
  PlanId,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '@/lib/admin/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSuperadmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  const admin = createServiceRoleClient();
  if (!admin) {
    return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY en el servidor.' }, { status: 503 });
  }

  const { id } = await context.params;
  const userId = String(id || '').trim();
  if (!userId) {
    return NextResponse.json({ error: 'ID de usuario inválido.' }, { status: 400 });
  }

  try {
    const { data: userRes, error: userErr } = await admin.auth.admin.getUserById(userId);
    if (userErr || !userRes?.user) {
      return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
    }
    const u = userRes.user;

    const [
      profileRes,
      flightsRes,
      dronesRes,
      docsRes,
      spotsRes,
      pushRes,
      noteRes,
      metaRes,
      orgRes,
      paymentsRes,
      ticketsRes,
      auditRes,
      activityRes,
    ] = await Promise.all([
      admin
        .from('pilot_profiles')
        .select('full_name, city, country, phone, doc_type, doc_number, operator_name, operator_number, prior_hours, settings')
        .eq('user_id', userId)
        .maybeSingle(),
      admin
        .from('flight_sessions')
        .select('id, started_at, duration_seconds, status, drone_label, place_name, latitude, longitude, notes')
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .limit(50),
      admin
        .from('drones')
        .select('id, nickname, manufacturer, model, serial_number, registration, registration_expires, retired')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
      admin
        .from('pilot_documents')
        .select('id, kind, title, authority, category, number, issued_on, expires_on, file_paths, notes')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
      admin
        .from('favorite_locations')
        .select('id, name, latitude, longitude')
        .eq('user_id', userId)
        .limit(50),
      admin.from('push_subscriptions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      admin.from('admin_user_notes').select('note').eq('user_id', userId).maybeSingle(),
      admin.from('admin_user_meta').select('plan, plan_expires_at, tags, last_seen_at, total_visits').eq('user_id', userId).maybeSingle(),
      admin.from('organization_members').select('organizations(name)').eq('user_id', userId).eq('status', 'active').maybeSingle(),
      admin.from('payments').select('*').eq('user_id', userId).order('paid_at', { ascending: false }).limit(20),
      admin.from('support_tickets').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(15),
      admin.from('admin_audit_logs').select('*').eq('target_user_id', userId).order('created_at', { ascending: false }).limit(25),
      admin.from('activity_logs').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(40),
    ]);

    const prof = !profileRes.error ? profileRes.data : null;
    const meta = !metaRes.error ? metaRes.data : null;
    const ban = isUserBanned(u);
    const settingsObj = (prof?.settings && typeof prof.settings === 'object' ? prof.settings : {}) as {
      batteries?: unknown[];
      favoriteSpots?: Array<{ id?: string; name?: string; lat?: number; lon?: number }>;
    };

    const orgRow = (!orgRes.error ? orgRes.data : null) as { organizations?: { name?: string } | Array<{ name?: string }> | null } | null;
    const orgObj = Array.isArray(orgRow?.organizations) ? orgRow?.organizations[0] : orgRow?.organizations;

    const flights: AdminUserFlightItem[] = (!flightsRes.error && flightsRes.data)
      ? flightsRes.data.map((f) => ({
          id: f.id,
          startedAt: f.started_at,
          durationSeconds: Number(f.duration_seconds ?? 0),
          status: f.status ?? null,
          droneLabel: f.drone_label ?? null,
          placeName: f.place_name ?? null,
          latitude: f.latitude ?? null,
          longitude: f.longitude ?? null,
          notes: f.notes ?? null,
        }))
      : [];

    const drones: AdminUserDroneItem[] = (!dronesRes.error && dronesRes.data)
      ? dronesRes.data.map((d) => ({
          id: d.id,
          nickname: d.nickname ?? null,
          manufacturer: d.manufacturer ?? null,
          model: d.model,
          serialNumber: d.serial_number ?? null,
          registration: d.registration ?? null,
          registrationExpires: d.registration_expires ?? null,
          retired: Boolean(d.retired),
        }))
      : [];

    const documents: AdminUserDocumentItem[] = (!docsRes.error && docsRes.data)
      ? docsRes.data.map((doc) => ({
          id: doc.id,
          kind: doc.kind,
          title: doc.title ?? null,
          authority: doc.authority ?? null,
          category: doc.category ?? null,
          number: doc.number ?? null,
          issuedOn: doc.issued_on ?? null,
          expiresOn: doc.expires_on ?? null,
          filePaths: Array.isArray(doc.file_paths) ? doc.file_paths.map(String) : [],
          notes: doc.notes ?? null,
        }))
      : [];

    const dbSpots: AdminUserSpotItem[] = (!spotsRes.error && spotsRes.data)
      ? spotsRes.data.map((s) => ({
          id: s.id,
          name: s.name,
          latitude: Number(s.latitude),
          longitude: Number(s.longitude),
        }))
      : [];

    const settingsSpots: AdminUserSpotItem[] = Array.isArray(settingsObj.favoriteSpots)
      ? settingsObj.favoriteSpots
          .filter((s) => s && typeof s.name === 'string')
          .map((s, idx) => ({
            id: s.id || `spot-${idx}`,
            name: String(s.name),
            latitude: Number(s.lat ?? 0),
            longitude: Number(s.lon ?? 0),
          }))
      : [];

    const spots = dbSpots.length > 0 ? dbSpots : settingsSpots;

    const recentActivity: AdminActivityItem[] = (!activityRes.error && activityRes.data)
      ? activityRes.data.map((r) => ({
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
        }))
      : [];

    const payments: AdminPaymentItem[] = (!paymentsRes.error && paymentsRes.data)
      ? paymentsRes.data.map((p) => ({
          id: p.id,
          userId: p.user_id ?? null,
          userEmail: p.user_email ?? null,
          organizationId: p.organization_id ?? null,
          amountCents: Number(p.amount_cents ?? 0),
          currency: String(p.currency ?? 'USD'),
          amountUsdCents: Number(p.amount_usd_cents ?? 0),
          planGranted: (p.plan_granted as PlanId) ?? null,
          periodDays: p.period_days ?? null,
          status: (p.status as PaymentStatus) ?? 'paid',
          provider: (p.provider as PaymentProvider) ?? 'manual',
          providerTxId: p.provider_tx_id ?? null,
          reference: p.reference ?? null,
          notes: String(p.notes ?? ''),
          createdBy: p.created_by ?? null,
          paidAt: p.paid_at,
          createdAt: p.created_at,
        }))
      : [];

    const tickets: AdminTicketItem[] = (!ticketsRes.error && ticketsRes.data)
      ? ticketsRes.data.map((t) => ({
          id: Number(t.id),
          userId: t.user_id ?? null,
          email: t.email,
          name: t.name ?? null,
          phone: t.phone ?? null,
          category: (t.category as TicketCategory) ?? 'support',
          priority: (t.priority as TicketPriority) ?? 'normal',
          status: (t.status as TicketStatus) ?? 'new',
          subject: t.subject,
          message: t.message,
          meta: (t.meta as Record<string, unknown>) ?? {},
          adminNotes: String(t.admin_notes ?? ''),
          assignedTo: t.assigned_to ?? null,
          resolvedAt: t.resolved_at ?? null,
          createdAt: t.created_at,
          updatedAt: t.updated_at,
        }))
      : [];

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

    const detail: AdminUserDetail = {
      id: u.id,
      email: u.email ?? '(sin correo)',
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      lastSeenAt: meta?.last_seen_at ?? null,
      totalVisits: Number(meta?.total_visits ?? 0),
      emailConfirmed: Boolean(u.email_confirmed_at),
      banned: ban.banned,
      bannedUntil: ban.bannedUntil,
      provider: (typeof u.app_metadata?.provider === 'string' && u.app_metadata.provider) || 'email',
      fullName: prof?.full_name?.trim()
        || (typeof u.user_metadata?.full_name === 'string' ? u.user_metadata.full_name : null)
        || (typeof u.user_metadata?.name === 'string' ? u.user_metadata.name : null),
      city: prof?.city ?? null,
      country: prof?.country ?? null,
      phone: prof?.phone ?? null,
      docType: prof?.doc_type ?? null,
      docNumber: prof?.doc_number ?? null,
      operatorName: prof?.operator_name ?? null,
      operatorNumber: prof?.operator_number ?? null,
      priorHours: Number(prof?.prior_hours ?? 0),
      hasProfile: Boolean(prof && (prof.full_name || prof.city || prof.country)),
      flightsCount: flights.length,
      dronesCount: drones.filter((d) => !d.retired).length,
      batteriesCount: Array.isArray(settingsObj.batteries) ? settingsObj.batteries.length : 0,
      spotsCount: spots.length,
      hasPush: (pushRes.count ?? 0) > 0,
      plan: (meta?.plan as PlanId) || 'free',
      planExpiresAt: meta?.plan_expires_at ?? null,
      tags: Array.isArray(meta?.tags) ? meta.tags.map(String) : [],
      supportNote: !noteRes.error ? (noteRes.data?.note ?? null) : null,
      organizationName: orgObj?.name ?? null,
      flights,
      drones,
      documents,
      spots,
      recentActivity,
      payments,
      tickets,
      auditLogs,
    };

    return NextResponse.json({ ok: true, user: detail });
  } catch (err) {
    console.error('[Admin User Detail] Error:', err);
    return NextResponse.json({ error: 'No se pudo cargar la ficha del usuario.' }, { status: 500 });
  }
}

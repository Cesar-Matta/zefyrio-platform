import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';
import { isUserBanned } from '@/lib/admin/audit';
import type {
  AdminAuditEntry,
  AdminPaymentItem,
  AdminTicketItem,
  AdminUserDetail,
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
      batteriesRes,
      spotsRes,
      pushRes,
      noteRes,
      metaRes,
      orgRes,
      paymentsRes,
      ticketsRes,
      auditRes,
    ] = await Promise.all([
      admin.from('pilot_profiles').select('full_name, city, country').eq('user_id', userId).maybeSingle(),
      admin.from('flight_sessions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      admin.from('drones').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('retired', false),
      admin.from('batteries').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      admin.from('favorite_locations').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      admin.from('push_subscriptions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      admin.from('admin_user_notes').select('note').eq('user_id', userId).maybeSingle(),
      admin.from('admin_user_meta').select('plan, plan_expires_at, tags, last_seen_at, total_visits').eq('user_id', userId).maybeSingle(),
      admin.from('organization_members').select('organizations(name)').eq('user_id', userId).eq('status', 'active').maybeSingle(),
      admin.from('payments').select('*').eq('user_id', userId).order('paid_at', { ascending: false }).limit(20),
      admin.from('support_tickets').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(15),
      admin.from('admin_audit_logs').select('*').eq('target_user_id', userId).order('created_at', { ascending: false }).limit(25),
    ]);

    const prof = !profileRes.error ? profileRes.data : null;
    const meta = !metaRes.error ? metaRes.data : null;
    const ban = isUserBanned(u);

    const orgRow = (!orgRes.error ? orgRes.data : null) as { organizations?: { name?: string } | Array<{ name?: string }> | null } | null;
    const orgObj = Array.isArray(orgRow?.organizations) ? orgRow?.organizations[0] : orgRow?.organizations;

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
      hasProfile: Boolean(prof && (prof.full_name || prof.city || prof.country)),
      flightsCount: flightsRes.count ?? 0,
      dronesCount: dronesRes.count ?? 0,
      batteriesCount: batteriesRes.count ?? 0,
      spotsCount: spotsRes.count ?? 0,
      hasPush: (pushRes.count ?? 0) > 0,
      plan: (meta?.plan as PlanId) || 'free',
      planExpiresAt: meta?.plan_expires_at ?? null,
      tags: Array.isArray(meta?.tags) ? meta.tags.map(String) : [],
      supportNote: !noteRes.error ? (noteRes.data?.note ?? null) : null,
      organizationName: orgObj?.name ?? null,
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

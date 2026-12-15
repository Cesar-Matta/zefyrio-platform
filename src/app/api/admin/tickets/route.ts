import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';
import { isMissingTableError, writeAuditLog } from '@/lib/admin/audit';
import type { AdminTicketItem, TicketCategory, TicketPriority, TicketStatus } from '@/lib/admin/types';

export const dynamic = 'force-dynamic';

const VALID_STATUS = new Set<TicketStatus>(['new', 'in_progress', 'resolved', 'closed']);
const VALID_PRIORITY = new Set<TicketPriority>(['normal', 'high', 'urgent']);
const VALID_CATEGORY = new Set<TicketCategory>(['support', 'access', 'billing', 'feature', 'enterprise']);

export async function GET(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ ready: false, missingEnv: 'SUPABASE_SERVICE_ROLE_KEY', tickets: [] });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') ?? 'all';
  const category = searchParams.get('category') ?? 'all';

  let query = admin.from('support_tickets').select('*').order('created_at', { ascending: false }).limit(200);
  if (status !== 'all' && VALID_STATUS.has(status as TicketStatus)) {
    query = query.eq('status', status);
  }
  if (category !== 'all' && VALID_CATEGORY.has(category as TicketCategory)) {
    query = query.eq('category', category);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({ ready: true, tableReady: false, tickets: [] });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const tickets: AdminTicketItem[] = (data ?? []).map((t) => ({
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
  }));

  return NextResponse.json({ ready: true, tableReady: true, tickets });
}

export async function PATCH(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });

  let body: {
    id?: number;
    status?: TicketStatus;
    priority?: TicketPriority;
    adminNotes?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const id = Number(body.id);
  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: 'ID de ticket inválido.' }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {
    updated_at: nowIso,
    assigned_to: auth.email,
  };
  if (body.status && VALID_STATUS.has(body.status)) {
    patch.status = body.status;
    if (body.status === 'resolved' || body.status === 'closed') {
      patch.resolved_at = nowIso;
    }
  }
  if (body.priority && VALID_PRIORITY.has(body.priority)) {
    patch.priority = body.priority;
  }
  if (typeof body.adminNotes === 'string') {
    patch.admin_notes = body.adminNotes.slice(0, 1500);
  }

  const { error } = await admin.from('support_tickets').update(patch).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await writeAuditLog(admin, auth.email, 'update_ticket', null, null, { ticketId: id, status: body.status, priority: body.priority });
  return NextResponse.json({ ok: true, message: `Ticket #${id} actualizado.` });
}

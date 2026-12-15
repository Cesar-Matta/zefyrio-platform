import { NextResponse } from 'next/server';
import { requireSuperadmin, createServiceRoleClient } from '@/lib/admin/auth';
import { isMissingTableError, writeAuditLog } from '@/lib/admin/audit';
import type { AdminPaymentItem, PaymentProvider, PaymentStatus, PlanId } from '@/lib/admin/types';

export const dynamic = 'force-dynamic';

const VALID_STATUS = new Set<PaymentStatus>(['paid', 'pending', 'failed', 'refunded']);
const VALID_PROVIDERS = new Set<PaymentProvider>(['manual', 'nequi', 'pse', 'transfer', 'stripe', 'mercadopago', 'apple', 'google']);
const VALID_PLANS = new Set<PlanId>(['free', 'trial', 'pro_monthly', 'pro_yearly', 'vip', 'enterprise']);

export async function GET(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) {
    return NextResponse.json({ ready: false, missingEnv: 'SUPABASE_SERVICE_ROLE_KEY', payments: [] });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') ?? 'all';

  let query = admin.from('payments').select('*').order('paid_at', { ascending: false }).limit(200);
  if (status !== 'all' && VALID_STATUS.has(status as PaymentStatus)) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({
        ready: true,
        tableReady: false,
        payments: [],
        summary: { monthUsdCents: 0, totalUsdCents: 0, paidCount: 0, pendingCount: 0, refundedCount: 0 },
      });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const monthStartIso = `${new Date().toISOString().slice(0, 7)}-01T00:00:00.000Z`;
  let monthUsdCents = 0;
  let totalUsdCents = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let refundedCount = 0;

  const payments: AdminPaymentItem[] = (data ?? []).map((p) => {
    const st = (p.status as PaymentStatus) || 'paid';
    const usd = Number(p.amount_usd_cents ?? 0);
    if (st === 'paid') {
      paidCount++;
      totalUsdCents += usd;
      if (p.paid_at && p.paid_at >= monthStartIso) monthUsdCents += usd;
    } else if (st === 'pending') {
      pendingCount++;
    } else if (st === 'refunded') {
      refundedCount++;
    }
    return {
      id: p.id,
      userId: p.user_id ?? null,
      userEmail: p.user_email ?? null,
      organizationId: p.organization_id ?? null,
      amountCents: Number(p.amount_cents ?? 0),
      currency: String(p.currency ?? 'USD'),
      amountUsdCents: usd,
      planGranted: (p.plan_granted as PlanId) ?? null,
      periodDays: p.period_days ?? null,
      status: st,
      provider: (p.provider as PaymentProvider) ?? 'manual',
      providerTxId: p.provider_tx_id ?? null,
      reference: p.reference ?? null,
      notes: String(p.notes ?? ''),
      createdBy: p.created_by ?? null,
      paidAt: p.paid_at,
      createdAt: p.created_at,
    };
  });

  return NextResponse.json({
    ready: true,
    tableReady: true,
    payments,
    summary: { monthUsdCents, totalUsdCents, paidCount, pendingCount, refundedCount },
  });
}

export async function POST(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });

  let body: {
    userId?: string | null;
    userEmail?: string | null;
    amount?: number;
    currency?: string;
    amountUsd?: number;
    planGranted?: PlanId | null;
    periodDays?: number | null;
    status?: PaymentStatus;
    provider?: PaymentProvider;
    reference?: string;
    notes?: string;
    activatePlan?: boolean;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    return NextResponse.json({ error: 'Monto inválido.' }, { status: 400 });
  }
  const currency = String(body.currency || 'USD').trim().toUpperCase().slice(0, 6);
  const amountUsd = Number.isFinite(Number(body.amountUsd)) && Number(body.amountUsd) >= 0
    ? Number(body.amountUsd)
    : (currency === 'USD' ? amount : 0);
  const status: PaymentStatus = body.status && VALID_STATUS.has(body.status) ? body.status : 'paid';
  const provider: PaymentProvider = body.provider && VALID_PROVIDERS.has(body.provider) ? body.provider : 'manual';
  const planGranted = body.planGranted && VALID_PLANS.has(body.planGranted) ? body.planGranted : null;
  const periodDays = body.periodDays && Number(body.periodDays) > 0 ? Math.round(Number(body.periodDays)) : null;

  const { data: inserted, error } = await admin
    .from('payments')
    .insert({
      user_id: body.userId || null,
      user_email: body.userEmail?.trim().toLowerCase() || null,
      amount_cents: Math.round(amount * 100),
      currency,
      amount_usd_cents: Math.round(amountUsd * 100),
      plan_granted: planGranted,
      period_days: periodDays,
      status,
      provider,
      reference: body.reference?.trim().slice(0, 120) || null,
      notes: String(body.notes ?? '').slice(0, 500),
      created_by: auth.email,
      paid_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (error) {
    const missing = isMissingTableError(error);
    return NextResponse.json(
      { error: missing ? 'Falta aplicar la migración 0009_superadmin_platform.sql en Supabase.' : error.message },
      { status: missing ? 409 : 500 },
    );
  }

  // Optionally activate/extend user plan automatically when payment is paid
  if (body.activatePlan && status === 'paid' && body.userId && planGranted) {
    const expiresAt = periodDays
      ? new Date(Date.now() + periodDays * 86400_000).toISOString()
      : null;
    await admin.from('admin_user_meta').upsert(
      {
        user_id: body.userId,
        plan: planGranted,
        plan_expires_at: expiresAt,
        updated_by: auth.email,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  }

  await writeAuditLog(admin, auth.email, 'record_payment', body.userId ?? null, body.userEmail ?? null, {
    paymentId: inserted?.id,
    amount,
    currency,
    provider,
    planGranted,
    activatePlan: Boolean(body.activatePlan),
  });

  return NextResponse.json({ ok: true, id: inserted?.id, message: 'Pago registrado correctamente.' });
}

export async function PATCH(req: Request) {
  const auth = await requireSuperadmin();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: auth.status });

  const admin = createServiceRoleClient();
  if (!admin) return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });

  let body: { id?: string; status?: PaymentStatus; notes?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  if (!body.id) return NextResponse.json({ error: 'Falta id de pago.' }, { status: 400 });
  const patch: Record<string, unknown> = {};
  if (body.status && VALID_STATUS.has(body.status)) patch.status = body.status;
  if (typeof body.notes === 'string') patch.notes = body.notes.slice(0, 500);

  const { error } = await admin.from('payments').update(patch).eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await writeAuditLog(admin, auth.email, 'update_payment', null, null, { id: body.id, ...patch });
  return NextResponse.json({ ok: true, message: 'Pago actualizado.' });
}

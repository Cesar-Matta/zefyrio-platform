"use client";

import { useEffect, useState } from 'react';
import { DollarSign, Plus, CreditCard, CheckCircle2, Clock } from 'lucide-react';
import {
  PAYMENT_PROVIDER_LABELS,
  PLAN_LABELS,
  type AdminPaymentItem,
  type PaymentProvider,
  type PaymentStatus,
  type PlanId,
} from '@/lib/admin/types';
import { fmtDateTime, fmtMoneyCents, fmtUsdCents, paymentStatusStyle } from './formatters';

interface Props {
  refreshKey: number;
  mrrUsdCents: number;
  onNotify: (tone: 'ok' | 'error', text: string) => void;
  onRefreshAll: () => void;
}

export default function BillingTab({ refreshKey, mrrUsdCents, onNotify, onRefreshAll }: Props) {
  const [loading, setLoading] = useState(true);
  const [tableReady, setTableReady] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [payments, setPayments] = useState<AdminPaymentItem[]>([]);
  const [summary, setSummary] = useState({ monthUsdCents: 0, totalUsdCents: 0, paidCount: 0, pendingCount: 0, refundedCount: 0 });

  // New payment form
  const [formOpen, setFormOpen] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [amount, setAmount] = useState('4.99');
  const [currency, setCurrency] = useState('USD');
  const [amountUsd, setAmountUsd] = useState('4.99');
  const [provider, setProvider] = useState<PaymentProvider>('manual');
  const [planGranted, setPlanGranted] = useState<PlanId>('pro_monthly');
  const [periodDays, setPeriodDays] = useState('30');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [activatePlan, setActivatePlan] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paymentId, setPaymentId] = useState(() => crypto.randomUUID());

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams({ status: statusFilter });
    fetch(`/api/admin/payments?${params.toString()}`, { cache: 'no-store' })
      .then(async (r) => ({ ok: r.ok, data: await r.json() }))
      .then(({ ok, data }) => {
        if (!alive) return;
        if (!ok) {
          onNotify('error', data.error || 'No se pudieron cargar los pagos.');
          setLoading(false);
          return;
        }
        setTableReady(data.tableReady !== false);
        setPayments(data.payments ?? []);
        if (data.summary) setSummary(data.summary);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        onNotify('error', 'Error de red cargando pagos.');
        setLoading(false);
      });
    return () => { alive = false; };
  }, [statusFilter, refreshKey, onNotify]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Resolve userId by email if provided so plan activation works automatically
      let resolvedUserId: string | null = null;
      const cleanEmail = userEmail.trim().toLowerCase();
      if (cleanEmail) {
        const lookup = await fetch(`/api/admin/users?q=${encodeURIComponent(cleanEmail)}&limit=10`, { cache: 'no-store' });
        if (lookup.ok) {
          const d = await lookup.json() as { users?: Array<{ id: string; email: string }> };
          const exact = (d.users ?? []).find((u) => u.email.toLowerCase() === cleanEmail);
          if (exact) resolvedUserId = exact.id;
        }
      }

      if (activatePlan && !resolvedUserId) {
        onNotify('error', 'No se pudo confirmar la cuenta del piloto. El pago no se ha registrado.');
        return;
      }
      const res = await fetch('/api/admin/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: paymentId,
          userId: resolvedUserId,
          userEmail: cleanEmail || null,
          amount: Number(amount),
          currency,
          amountUsd: currency === 'USD' ? Number(amount) : Number(amountUsd || 0),
          provider,
          planGranted,
          periodDays: Number(periodDays) || null,
          reference,
          notes,
          activatePlan: activatePlan && Boolean(resolvedUserId),
        }),
      });
      const data = await res.json() as { ok?: boolean; message?: string; error?: string; planActivated?: boolean };
      if (!res.ok || !data.ok) {
        onNotify('error', data.error || 'No se pudo registrar el pago.');
      } else {
        onNotify('ok', data.planActivated ? 'Pago registrado y plan activado.' : (data.message || 'Pago registrado.'));
        setPaymentId(crypto.randomUUID());
        setFormOpen(false);
        setUserEmail('');
        setReference('');
        setNotes('');
        onRefreshAll();
      }
    } catch {
      onNotify('error', 'Error de red registrando pago.');
    } finally {
      setSubmitting(false);
    }
  };

  const updatePaymentStatus = async (id: string, status: PaymentStatus) => {
    try {
      const res = await fetch('/api/admin/payments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json() as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onNotify('error', data.error || 'No se pudo actualizar el pago.');
      } else {
        onNotify('ok', 'Estado de pago actualizado.');
        onRefreshAll();
      }
    } catch {
      onNotify('error', 'Error de red.');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Financial KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <FinCard icon={<DollarSign className="w-4 h-4" />} label="Ingresos este mes" value={fmtUsdCents(summary.monthUsdCents)} color="var(--color-system-green)" />
        <FinCard icon={<CreditCard className="w-4 h-4" />} label="Total histórico" value={fmtUsdCents(summary.totalUsdCents)} color="var(--z-cyan)" />
        <FinCard icon={<CheckCircle2 className="w-4 h-4" />} label="MRR estimado" value={fmtUsdCents(mrrUsdCents)} color="#AF52DE" />
        <FinCard icon={<Clock className="w-4 h-4" />} label="Pagos" value={`${summary.paidCount} OK · ${summary.pendingCount} pend.`} color="var(--color-system-orange)" />
      </div>

      {/* Actions & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {([
            ['all', 'Todos'],
            ['paid', 'Pagados'],
            ['pending', 'Pendientes'],
            ['refunded', 'Reembolsados'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className="px-3 h-8 rounded-full text-[11px] font-semibold shrink-0"
              style={{
                background: statusFilter === id ? 'var(--z-cyan)' : 'var(--z-card)',
                color: statusFilter === id ? '#fff' : 'var(--z-text)',
                border: `1px solid ${statusFilter === id ? 'var(--z-cyan)' : 'var(--z-border)'}`,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="px-3.5 h-9 rounded-full text-[12px] font-semibold text-white inline-flex items-center gap-1.5"
          style={{ background: 'var(--z-cyan)' }}
        >
          <Plus className="w-4 h-4" /> Registrar pago manual
        </button>
      </div>

      {/* Manual Payment Form */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="rounded-[22px] p-4 flex flex-col gap-3"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-cyan)' }}
        >
          <p className="text-[13px] font-bold">Registrar pago (Nequi, PSE, transferencia, Stripe o manual)</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Field label="Correo del piloto">
              <input
                type="email"
                required
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="piloto@correo.com"
                className="h-9 rounded-xl px-3 text-[12px] outline-none w-full"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              />
            </Field>
            <Field label="Monto pagado">
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => { setAmount(e.target.value); if (currency === 'USD') setAmountUsd(e.target.value); }}
                className="h-9 rounded-xl px-3 text-[12px] outline-none w-full font-data"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              />
            </Field>
            <Field label="Moneda">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-9 rounded-xl px-2.5 text-[12px] outline-none w-full"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              >
                <option value="USD">USD</option>
                <option value="COP">COP</option>
                <option value="MXN">MXN</option>
                <option value="BRL">BRL</option>
                <option value="HNL">HNL</option>
                <option value="EUR">EUR</option>
              </select>
            </Field>

            {currency !== 'USD' && (
              <Field label="Equivalente en USD (para MRR)">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amountUsd}
                  onChange={(e) => setAmountUsd(e.target.value)}
                  className="h-9 rounded-xl px-3 text-[12px] outline-none w-full font-data"
                  style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
                />
              </Field>
            )}

            <Field label="Método de pago">
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as PaymentProvider)}
                className="h-9 rounded-xl px-2.5 text-[12px] outline-none w-full"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              >
                {(Object.keys(PAYMENT_PROVIDER_LABELS) as PaymentProvider[]).map((p) => (
                  <option key={p} value={p}>{PAYMENT_PROVIDER_LABELS[p]}</option>
                ))}
              </select>
            </Field>

            <Field label="Plan a otorgar">
              <select
                value={planGranted}
                onChange={(e) => {
                  const v = e.target.value as PlanId;
                  setPlanGranted(v);
                  if (v === 'pro_monthly') setPeriodDays('30');
                  else if (v === 'pro_yearly') setPeriodDays('365');
                  else if (v === 'trial') setPeriodDays('15');
                  else if (v === 'vip') setPeriodDays('');
                }}
                className="h-9 rounded-xl px-2.5 text-[12px] outline-none w-full"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              >
                {(Object.keys(PLAN_LABELS) as PlanId[]).map((pid) => (
                  <option key={pid} value={pid}>{PLAN_LABELS[pid]}</option>
                ))}
              </select>
            </Field>

            <Field label="Duración (días, vacío = vitalicio)">
              <input
                type="number"
                min="0"
                value={periodDays}
                onChange={(e) => setPeriodDays(e.target.value)}
                className="h-9 rounded-xl px-3 text-[12px] outline-none w-full font-data"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              />
            </Field>

            <Field label="Referencia / Comprobante">
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Ej. Nequi #839201"
                className="h-9 rounded-xl px-3 text-[12px] outline-none w-full"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              />
            </Field>

            <Field label="Notas internas">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Opcional"
                className="h-9 rounded-xl px-3 text-[12px] outline-none w-full"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2 text-[12px]">
            <input type="checkbox" checked={activatePlan} onChange={(e) => setActivatePlan(e.target.checked)} />
            <span>Activar / renovar automáticamente este plan en la cuenta del piloto</span>
          </label>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-3 h-9 rounded-xl text-[12px] font-semibold" style={{ color: 'var(--z-muted)' }}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} className="px-4 h-9 rounded-xl text-[12px] font-semibold text-white" style={{ background: 'var(--z-cyan)' }}>
              {submitting ? 'Guardando…' : 'Guardar pago'}
            </button>
          </div>
        </form>
      )}

      {/* Payments List */}
      {!tableReady ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Aplica la migración <code className="font-data">0009_superadmin_platform.sql</code> en Supabase para activar el libro de pagos.
        </div>
      ) : loading ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Cargando historial de pagos…
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-[22px] p-8 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Aún no hay pagos registrados. Cuando registres uno manual o conectes pasarela aparecerá aquí.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {payments.map((p) => {
            const st = paymentStatusStyle(p.status);
            return (
              <div
                key={p.id}
                className="rounded-[20px] p-3.5 flex flex-wrap items-center justify-between gap-2"
                style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-bold font-data">
                    {fmtMoneyCents(p.amountCents, p.currency)}
                    {p.planGranted ? <span className="text-[11px] font-sans font-semibold ml-2" style={{ color: 'var(--z-cyan)' }}>· {PLAN_LABELS[p.planGranted]}</span> : null}
                  </p>
                  <p className="text-[11px] font-data truncate" style={{ color: 'var(--z-muted)' }}>
                    {p.userEmail || 'Sin correo'} · {PAYMENT_PROVIDER_LABELS[p.provider]} {p.reference ? `· Ref: ${p.reference}` : ''} · {fmtDateTime(p.paidAt)}
                  </p>
                  {p.notes && <p className="text-[11px] mt-0.5" style={{ color: 'var(--z-text)' }}>{p.notes}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={p.status}
                    onChange={(e) => void updatePaymentStatus(p.id, e.target.value as PaymentStatus)}
                    className="h-8 rounded-full px-2.5 text-[11px] font-bold outline-none"
                    style={{ background: st.bg, color: st.color }}
                  >
                    <option value="paid">Pagado</option>
                    <option value="pending">Pendiente</option>
                    <option value="failed">Fallido</option>
                    <option value="refunded">Reembolsado</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FinCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="rounded-[20px] p-3.5 flex flex-col gap-1" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color }}>
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="text-[17px] font-extrabold font-data truncate">{value}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[11px]">
      <span style={{ color: 'var(--z-muted)' }}>{label}</span>
      {children}
    </label>
  );
}

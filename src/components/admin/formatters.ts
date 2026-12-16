import type { PlanId, TicketPriority, TicketStatus, PaymentStatus } from '@/lib/admin/types';

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return 'Nunca';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Nunca';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fmtUsdCents(cents: number): string {
  const val = (Number(cents) || 0) / 100;
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
}

export function fmtMoneyCents(cents: number, currency: string): string {
  const val = (Number(cents) || 0) / 100;
  return `${val.toLocaleString('es', { minimumFractionDigits: currency === 'COP' ? 0 : 2, maximumFractionDigits: 2 })} ${currency}`;
}

export function csvCell(v: string | number | boolean | null | undefined): string {
  const s = String(v ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function planBadgeStyle(plan: PlanId): { bg: string; color: string } {
  switch (plan) {
    case 'pro_monthly':
    case 'pro_yearly':
      return { bg: 'rgba(10,132,255,0.16)', color: 'var(--z-cyan)' };
    case 'trial':
      return { bg: 'rgba(255,149,0,0.16)', color: 'var(--color-system-orange)' };
    case 'vip':
      return { bg: 'rgba(175,82,222,0.18)', color: '#AF52DE' };
    case 'enterprise':
      return { bg: 'rgba(52,199,89,0.16)', color: 'var(--color-system-green)' };
    default:
      return { bg: 'var(--z-surface)', color: 'var(--z-muted)' };
  }
}

export function ticketStatusStyle(status: TicketStatus): { bg: string; color: string } {
  switch (status) {
    case 'new':
      return { bg: 'rgba(255,59,48,0.16)', color: 'var(--color-system-red)' };
    case 'in_progress':
      return { bg: 'rgba(255,149,0,0.16)', color: 'var(--color-system-orange)' };
    case 'resolved':
      return { bg: 'rgba(52,199,89,0.16)', color: 'var(--color-system-green)' };
    default:
      return { bg: 'var(--z-surface)', color: 'var(--z-muted)' };
  }
}

export function priorityStyle(priority: TicketPriority): { bg: string; color: string } {
  if (priority === 'urgent') return { bg: 'rgba(255,59,48,0.18)', color: 'var(--color-system-red)' };
  if (priority === 'high') return { bg: 'rgba(255,149,0,0.18)', color: 'var(--color-system-orange)' };
  return { bg: 'var(--z-surface)', color: 'var(--z-muted)' };
}

export function paymentStatusStyle(status: PaymentStatus): { bg: string; color: string } {
  switch (status) {
    case 'paid':
      return { bg: 'rgba(52,199,89,0.16)', color: 'var(--color-system-green)' };
    case 'pending':
      return { bg: 'rgba(255,149,0,0.16)', color: 'var(--color-system-orange)' };
    case 'failed':
      return { bg: 'rgba(255,59,48,0.16)', color: 'var(--color-system-red)' };
    default:
      return { bg: 'var(--z-surface)', color: 'var(--z-muted)' };
  }
}

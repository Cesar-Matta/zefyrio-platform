// Mission Quote Calculator ("Cotizador Rápido") & Monthly Income Tracking.
// Zero external dependencies; prints via mobile-safe `printReportHtml`.

import { printReportHtml } from '@/lib/printHtml';

export type QuoteCurrency = 'COP' | 'USD' | 'MXN' | 'HNL' | 'EUR';
export type QuoteStatus = 'draft' | 'sent' | 'approved' | 'paid';

export interface MissionQuote {
  id: string;
  client: string;
  project: string;
  serviceType: string;
  currency: QuoteCurrency;
  hours: number;
  hourlyRate: number;
  batteries: number;
  batteryRate: number;
  travelCost: number;
  editingCost: number;
  discountPct: number;
  taxPct: number;
  total: number;
  status: QuoteStatus;
  notes?: string;
  createdAt: string;
  paidAt?: string | null;
}

export const SERVICE_TYPES = [
  'Fotografía y video aéreo',
  'Inspección técnica / infraestructura',
  'Fotogrametría / mapeo 2D-3D',
  'Bienes raíces / arquitectura',
  'Evento / cobertura comercial',
  'Agricultura de precisión',
  'Otro servicio RPAS',
] as const;

export const CURRENCY_META: Record<QuoteCurrency, { symbol: string; locale: string; decimals: number }> = {
  COP: { symbol: 'COP $', locale: 'es-CO', decimals: 0 },
  USD: { symbol: 'US$', locale: 'en-US', decimals: 2 },
  MXN: { symbol: 'MX$', locale: 'es-MX', decimals: 0 },
  HNL: { symbol: 'L ', locale: 'es-HN', decimals: 0 },
  EUR: { symbol: '€', locale: 'es-ES', decimals: 2 },
};

export const STATUS_META: Record<QuoteStatus, { label: string; color: string; bg: string }> = {
  draft:    { label: 'Borrador', color: 'var(--z-muted)', bg: 'var(--z-surface)' },
  sent:     { label: 'Enviada',  color: 'var(--z-cyan)', bg: 'rgba(10,132,255,0.14)' },
  approved: { label: 'Aprobada', color: 'var(--color-system-orange)', bg: 'rgba(255,149,0,0.16)' },
  paid:     { label: 'Pagada',   color: 'var(--color-system-green)', bg: 'rgba(52,199,89,0.16)' },
};

export function formatMoney(amount: number, currency: QuoteCurrency): string {
  const m = CURRENCY_META[currency] ?? CURRENCY_META.USD;
  const formatted = new Intl.NumberFormat(m.locale, {
    minimumFractionDigits: m.decimals,
    maximumFractionDigits: m.decimals,
  }).format(Math.round(amount * 100) / 100);
  return `${m.symbol}${formatted}`;
}

export function computeQuoteTotals(input: {
  hours: number;
  hourlyRate: number;
  batteries: number;
  batteryRate: number;
  travelCost: number;
  editingCost: number;
  discountPct: number;
  taxPct: number;
}): { subtotal: number; discount: number; tax: number; total: number } {
  const hoursCost = Math.max(0, input.hours) * Math.max(0, input.hourlyRate);
  const batCost = Math.max(0, input.batteries) * Math.max(0, input.batteryRate);
  const subtotal = hoursCost + batCost + Math.max(0, input.travelCost) + Math.max(0, input.editingCost);
  const discount = subtotal * (Math.min(100, Math.max(0, input.discountPct)) / 100);
  const afterDiscount = Math.max(0, subtotal - discount);
  const tax = afterDiscount * (Math.min(50, Math.max(0, input.taxPct)) / 100);
  const total = Math.round((afterDiscount + tax) * 100) / 100;
  return { subtotal, discount, tax, total };
}

export function computeMonthlyIncome(quotes: MissionQuote[], now = new Date()): {
  monthPaidByCurrency: Record<string, number>;
  monthPendingByCurrency: Record<string, number>;
  totalPaidCount: number;
  totalQuotes: number;
} {
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthPaidByCurrency: Record<string, number> = {};
  const monthPendingByCurrency: Record<string, number> = {};
  let totalPaidCount = 0;

  for (const q of quotes) {
    const refDate = (q.paidAt || q.createdAt || '').slice(0, 7);
    if (q.status === 'paid') {
      totalPaidCount++;
      if (refDate === ym) {
        monthPaidByCurrency[q.currency] = (monthPaidByCurrency[q.currency] ?? 0) + q.total;
      }
    } else if ((q.status === 'approved' || q.status === 'sent') && refDate === ym) {
      monthPendingByCurrency[q.currency] = (monthPendingByCurrency[q.currency] ?? 0) + q.total;
    }
  }

  return { monthPaidByCurrency, monthPendingByCurrency, totalPaidCount, totalQuotes: quotes.length };
}

export function buildQuoteWhatsappText(q: MissionQuote, pilotName: string): string {
  const lines = [
    `🛸 Cotización de Misión RPAS · ${q.project || q.serviceType}`,
    q.client ? `Cliente: ${q.client}` : null,
    `Servicio: ${q.serviceType}`,
    `• Operación: ${q.hours} h`,
    q.batteries > 0 ? `• Baterías incluidas: ${q.batteries}` : null,
    q.travelCost > 0 ? `• Desplazamiento / viáticos: ${formatMoney(q.travelCost, q.currency)}` : null,
    q.editingCost > 0 ? `• Postproducción / entrega: ${formatMoney(q.editingCost, q.currency)}` : null,
    `💰 Total estimado: ${formatMoney(q.total, q.currency)}`,
    q.notes ? `Notas: ${q.notes}` : null,
    `Piloto: ${pilotName} · Generado con Zefyrio`,
  ].filter(Boolean);
  return lines.join('\n');
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

export function printQuotePdf(q: MissionQuote, pilot: { name: string; operator?: string | null; phone?: string | null; license?: string | null }) {
  const calc = computeQuoteTotals(q);
  const dateStr = new Date(q.createdAt).toLocaleDateString('es', { year: 'numeric', month: 'long', day: 'numeric' });
  const rows = [
    q.hours > 0 ? `<tr><td>Operación en campo (${q.hours} h × ${formatMoney(q.hourlyRate, q.currency)})</td><td class="num">${formatMoney(q.hours * q.hourlyRate, q.currency)}</td></tr>` : '',
    q.batteries > 0 && q.batteryRate > 0 ? `<tr><td>Baterías adicionales (${q.batteries} × ${formatMoney(q.batteryRate, q.currency)})</td><td class="num">${formatMoney(q.batteries * q.batteryRate, q.currency)}</td></tr>` : '',
    q.travelCost > 0 ? `<tr><td>Desplazamiento y logística</td><td class="num">${formatMoney(q.travelCost, q.currency)}</td></tr>` : '',
    q.editingCost > 0 ? `<tr><td>Edición, procesamiento y entrega digital</td><td class="num">${formatMoney(q.editingCost, q.currency)}</td></tr>` : '',
  ].filter(Boolean).join('');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;max-width:740px;margin:0 auto;padding:24px;">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0A84FF;padding-bottom:14px;margin-bottom:20px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <img src="/logo-light.png" alt="Zefyrio" style="height:30px;width:auto;" />
          <div>
            <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">Zefyrio</div>
            <div style="font-size:11px;color:#6B7280;">Cotización de Servicio RPAS</div>
          </div>
        </div>
        <div style="text-align:right;font-size:12px;color:#374151;">
          <div><strong>Fecha:</strong> ${esc(dateStr)}</div>
          <div><strong>Vigencia:</strong> 15 días calendario</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;padding:14px;margin-bottom:20px;font-size:12px;">
        <div>
          <div style="font-size:10px;text-transform:uppercase;color:#6B7280;font-weight:700;">Cliente / Proyecto</div>
          <div style="font-size:14px;font-weight:700;margin-top:2px;">${esc(q.client || 'Cliente')}</div>
          <div>${esc(q.project || q.serviceType)}</div>
          <div style="color:#6B7280;margin-top:2px;">${esc(q.serviceType)}</div>
        </div>
        <div>
          <div style="font-size:10px;text-transform:uppercase;color:#6B7280;font-weight:700;">Operador / Piloto</div>
          <div style="font-size:14px;font-weight:700;margin-top:2px;">${esc(pilot.name || 'Piloto RPAS')}</div>
          ${pilot.operator ? `<div>${esc(pilot.operator)}</div>` : ''}
          ${pilot.license ? `<div>Licencia: ${esc(pilot.license)}</div>` : ''}
          ${pilot.phone ? `<div>Tel: ${esc(pilot.phone)}</div>` : ''}
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
        <thead>
          <tr style="border-bottom:1px solid #D1D5DB;text-align:left;color:#6B7280;font-size:11px;text-transform:uppercase;">
            <th style="padding:8px 4px;">Concepto</th>
            <th style="padding:8px 4px;text-align:right;">Valor</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <div style="margin-left:auto;max-width:280px;font-size:13px;border-top:1px solid #E5E7EB;padding-top:10px;">
        <div style="display:flex;justify-content:space-between;padding:3px 0;"><span>Subtotal</span><span>${formatMoney(calc.subtotal, q.currency)}</span></div>
        ${calc.discount > 0 ? `<div style="display:flex;justify-content:space-between;padding:3px 0;color:#059669;"><span>Descuento (${q.discountPct}%)</span><span>−${formatMoney(calc.discount, q.currency)}</span></div>` : ''}
        ${calc.tax > 0 ? `<div style="display:flex;justify-content:space-between;padding:3px 0;"><span>Impuestos (${q.taxPct}%)</span><span>${formatMoney(calc.tax, q.currency)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between;padding:8px 0 0;margin-top:6px;border-top:2px solid #111827;font-size:16px;font-weight:800;">
          <span>Total</span><span>${formatMoney(calc.total, q.currency)}</span>
        </div>
      </div>

      ${q.notes ? `<div style="margin-top:20px;padding:12px;background:#F8FAFC;border-radius:10px;font-size:12px;color:#374151;"><strong>Condiciones y notas:</strong><br/>${esc(q.notes).replace(/\n/g, '<br/>')}</div>` : ''}

      <div style="margin-top:28px;font-size:11px;color:#6B7280;border-top:1px solid #E5E7EB;padding-top:10px;">
        Operación sujeta a condiciones meteorológicas seguras y permisos de espacio aéreo vigentes. Documento generado en Zefyrio.
      </div>
    </div>
    <style>.num{text-align:right;font-variant-numeric:tabular-nums;padding:9px 4px;} td{padding:9px 4px;border-bottom:1px solid #F3F4F6;}</style>
  `;

  void printReportHtml({
    title: `Cotizacion_${(q.client || 'Zefyrio').replace(/\s+/g, '_')}`,
    pageCss: '@page { size: A4; margin: 14mm; }',
    scopedCss: '#zefyrio-print-root .num{text-align:right;font-variant-numeric:tabular-nums;padding:9px 4px;} #zefyrio-print-root td{padding:9px 4px;border-bottom:1px solid #F3F4F6;}',
    bodyHtml: html,
  });
}

// Mission Quote Calculator ("Cotizador Rápido") & Monthly Income Tracking.
// Auto-selects currency from pilot's registered country (or locale fallback)
// and localizes UI, WhatsApp share text, and US Letter PDF in ES / EN / PT.

import { printReportHtml } from '@/lib/printHtml';
import type { Locale } from '@/lib/i18n/useTranslation';

export type QuoteCurrency = 'COP' | 'USD' | 'MXN' | 'BRL' | 'HNL' | 'EUR' | 'ARS' | 'CLP' | 'PEN';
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

const SERVICE_TYPE_I18N: Record<string, Record<Locale, string>> = {
  'Fotografía y video aéreo': {
    es: 'Fotografía y video aéreo',
    en: 'Aerial photo & video',
    pt: 'Fotografia e vídeo aéreo',
  },
  'Inspección técnica / infraestructura': {
    es: 'Inspección técnica / infraestructura',
    en: 'Technical / infrastructure inspection',
    pt: 'Inspeção técnica / infraestrutura',
  },
  'Fotogrametría / mapeo 2D-3D': {
    es: 'Fotogrametría / mapeo 2D-3D',
    en: 'Photogrammetry / 2D-3D mapping',
    pt: 'Fotogrametria / mapeamento 2D-3D',
  },
  'Bienes raíces / arquitectura': {
    es: 'Bienes raíces / arquitectura',
    en: 'Real estate / architecture',
    pt: 'Imóveis / arquitetura',
  },
  'Evento / cobertura comercial': {
    es: 'Evento / cobertura comercial',
    en: 'Event / commercial coverage',
    pt: 'Evento / cobertura comercial',
  },
  'Agricultura de precisión': {
    es: 'Agricultura de precisión',
    en: 'Precision agriculture',
    pt: 'Agricultura de precisão',
  },
  'Otro servicio RPAS': {
    es: 'Otro servicio RPAS',
    en: 'Other RPAS service',
    pt: 'Outro serviço RPAS',
  },
};

export function localizeServiceType(raw: string, locale: Locale = 'es'): string {
  return SERVICE_TYPE_I18N[raw]?.[locale] ?? raw;
}

export const CURRENCY_META: Record<
  QuoteCurrency,
  { symbol: string; locale: string; decimals: number; label: Record<Locale, string> }
> = {
  USD: { symbol: 'US$', locale: 'en-US', decimals: 2, label: { es: 'USD · Dólar estadounidense', en: 'USD · US Dollar', pt: 'USD · Dólar americano' } },
  COP: { symbol: 'COP $', locale: 'es-CO', decimals: 0, label: { es: 'COP · Peso colombiano', en: 'COP · Colombian Peso', pt: 'COP · Peso colombiano' } },
  MXN: { symbol: 'MX$', locale: 'es-MX', decimals: 0, label: { es: 'MXN · Peso mexicano', en: 'MXN · Mexican Peso', pt: 'MXN · Peso mexicano' } },
  BRL: { symbol: 'R$ ', locale: 'pt-BR', decimals: 2, label: { es: 'BRL · Real brasileño', en: 'BRL · Brazilian Real', pt: 'BRL · Real brasileiro' } },
  HNL: { symbol: 'L ', locale: 'es-HN', decimals: 0, label: { es: 'HNL · Lempira hondureño', en: 'HNL · Honduran Lempira', pt: 'HNL · Lempira hondurenho' } },
  EUR: { symbol: '€', locale: 'es-ES', decimals: 2, label: { es: 'EUR · Euro', en: 'EUR · Euro', pt: 'EUR · Euro' } },
  ARS: { symbol: 'ARS $', locale: 'es-AR', decimals: 0, label: { es: 'ARS · Peso argentino', en: 'ARS · Argentine Peso', pt: 'ARS · Peso argentino' } },
  CLP: { symbol: 'CLP $', locale: 'es-CL', decimals: 0, label: { es: 'CLP · Peso chileno', en: 'CLP · Chilean Peso', pt: 'CLP · Peso chileno' } },
  PEN: { symbol: 'S/ ', locale: 'es-PE', decimals: 2, label: { es: 'PEN · Sol peruano', en: 'PEN · Peruvian Sol', pt: 'PEN · Sol peruano' } },
};

const COUNTRY_TO_CURRENCY: Record<string, QuoteCurrency> = {
  CO: 'COP',
  MX: 'MXN',
  BR: 'BRL',
  HN: 'HNL',
  US: 'USD', EC: 'USD', SV: 'USD', PA: 'USD', PR: 'USD', CA: 'USD',
  ES: 'EUR', FR: 'EUR', DE: 'EUR', IT: 'EUR', PT: 'EUR', NL: 'EUR', BE: 'EUR',
  AR: 'ARS',
  CL: 'CLP',
  PE: 'PEN',
};

export function defaultCurrencyForPilot(countryCode: string | null | undefined, locale: Locale = 'es'): QuoteCurrency {
  const cc = (countryCode || '').trim().toUpperCase();
  if (cc && COUNTRY_TO_CURRENCY[cc]) return COUNTRY_TO_CURRENCY[cc];
  if (locale === 'en') return 'USD';
  if (locale === 'pt') return 'BRL';
  return 'COP';
}

export function defaultRatesForCurrency(currency: QuoteCurrency): {
  hourlyRate: string;
  travelCost: string;
  editingCost: string;
} {
  switch (currency) {
    case 'USD': return { hourlyRate: '95', travelCost: '25', editingCost: '75' };
    case 'EUR': return { hourlyRate: '90', travelCost: '25', editingCost: '70' };
    case 'BRL': return { hourlyRate: '350', travelCost: '80', editingCost: '200' };
    case 'MXN': return { hourlyRate: '1500', travelCost: '400', editingCost: '1000' };
    case 'HNL': return { hourlyRate: '1800', travelCost: '400', editingCost: '1200' };
    case 'PEN': return { hourlyRate: '280', travelCost: '60', editingCost: '180' };
    case 'CLP': return { hourlyRate: '65000', travelCost: '15000', editingCost: '45000' };
    case 'ARS': return { hourlyRate: '85000', travelCost: '20000', editingCost: '55000' };
    case 'COP':
    default:    return { hourlyRate: '250000', travelCost: '50000', editingCost: '150000' };
  }
}

export const STATUS_META: Record<QuoteStatus, { label: string; labels: Record<Locale, string>; color: string; bg: string }> = {
  draft:    { label: 'Borrador', labels: { es: 'Borrador', en: 'Draft', pt: 'Rascunho' },    color: 'var(--z-muted)', bg: 'var(--z-surface)' },
  sent:     { label: 'Enviada',  labels: { es: 'Enviada',  en: 'Sent',  pt: 'Enviado' },     color: 'var(--z-cyan)', bg: 'rgba(10,132,255,0.14)' },
  approved: { label: 'Aprobada', labels: { es: 'Aprobada', en: 'Approved', pt: 'Aprovado' }, color: 'var(--color-system-orange)', bg: 'rgba(255,149,0,0.16)' },
  paid:     { label: 'Pagada',   labels: { es: 'Pagada',   en: 'Paid',  pt: 'Pago' },        color: 'var(--color-system-green)', bg: 'rgba(52,199,89,0.16)' },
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

export function buildQuoteWhatsappText(q: MissionQuote, pilotName: string, locale: Locale = 'es'): string {
  const L = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const srv = localizeServiceType(q.serviceType, locale);
  const lines = [
    `🛸 ${L('Cotización de Misión RPAS', 'RPAS Mission Quote', 'Orçamento de Missão RPAS')} · ${q.project || srv}`,
    q.client ? `${L('Cliente', 'Client', 'Cliente')}: ${q.client}` : null,
    `${L('Servicio', 'Service', 'Serviço')}: ${srv}`,
    `• ${L('Operación', 'Field operation', 'Operação')}: ${q.hours} h`,
    q.batteries > 0 ? `• ${L('Baterías incluidas', 'Batteries included', 'Baterias incluídas')}: ${q.batteries}` : null,
    q.travelCost > 0 ? `• ${L('Desplazamiento / viáticos', 'Travel & logistics', 'Deslocamento e logística')}: ${formatMoney(q.travelCost, q.currency)}` : null,
    q.editingCost > 0 ? `• ${L('Postproducción / entrega', 'Editing & delivery', 'Edição e entrega')}: ${formatMoney(q.editingCost, q.currency)}` : null,
    `💰 ${L('Total estimado', 'Estimated total', 'Total estimado')}: ${formatMoney(q.total, q.currency)}`,
    q.notes ? `${L('Notas', 'Notes', 'Notas')}: ${q.notes}` : null,
    `${L('Piloto', 'Pilot', 'Piloto')}: ${pilotName} · ${L('Generado con Zefyrio', 'Generated with Zefyrio', 'Gerado com Zefyrio')}`,
  ].filter(Boolean);
  return lines.join('\n');
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

export function printQuotePdf(
  q: MissionQuote,
  pilot: { name: string; operator?: string | null; phone?: string | null; license?: string | null },
  locale: Locale = 'es',
) {
  const L = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const intlLocale = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';
  const calc = computeQuoteTotals(q);
  const dateStr = new Date(q.createdAt).toLocaleDateString(intlLocale, { year: 'numeric', month: 'long', day: 'numeric' });
  const srv = localizeServiceType(q.serviceType, locale);

  const rows = [
    q.hours > 0 ? `<tr><td>${L('Operación en campo', 'Field operation', 'Operação em campo')} (${q.hours} h × ${formatMoney(q.hourlyRate, q.currency)})</td><td class="num">${formatMoney(q.hours * q.hourlyRate, q.currency)}</td></tr>` : '',
    q.batteries > 0 && q.batteryRate > 0 ? `<tr><td>${L('Baterías adicionales', 'Additional batteries', 'Baterias adicionais')} (${q.batteries} × ${formatMoney(q.batteryRate, q.currency)})</td><td class="num">${formatMoney(q.batteries * q.batteryRate, q.currency)}</td></tr>` : '',
    q.travelCost > 0 ? `<tr><td>${L('Desplazamiento y logística', 'Travel & logistics', 'Deslocamento e logística')}</td><td class="num">${formatMoney(q.travelCost, q.currency)}</td></tr>` : '',
    q.editingCost > 0 ? `<tr><td>${L('Edición, procesamiento y entrega digital', 'Editing, processing & digital delivery', 'Edição, processamento e entrega digital')}</td><td class="num">${formatMoney(q.editingCost, q.currency)}</td></tr>` : '',
  ].filter(Boolean).join('');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;max-width:740px;margin:0 auto;padding:24px;">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0A84FF;padding-bottom:14px;margin-bottom:20px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <img src="/logo-light.png" alt="Zefyrio" style="height:30px;width:auto;" />
          <div>
            <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">Zefyrio</div>
            <div style="font-size:11px;color:#6B7280;">${L('Cotización de Servicio RPAS', 'RPAS Service Quote', 'Orçamento de Serviço RPAS')}</div>
          </div>
        </div>
        <div style="text-align:right;font-size:12px;color:#374151;">
          <div><strong>${L('Fecha:', 'Date:', 'Data:')}</strong> ${esc(dateStr)}</div>
          <div><strong>${L('Vigencia:', 'Valid for:', 'Validade:')}</strong> ${L('15 días calendario', '15 calendar days', '15 dias corridos')}</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;padding:14px;margin-bottom:20px;font-size:12px;">
        <div>
          <div style="font-size:10px;text-transform:uppercase;color:#6B7280;font-weight:700;">${L('Cliente / Proyecto', 'Client / Project', 'Cliente / Projeto')}</div>
          <div style="font-size:14px;font-weight:700;margin-top:2px;">${esc(q.client || L('Cliente', 'Client', 'Cliente'))}</div>
          <div>${esc(q.project || srv)}</div>
          <div style="color:#6B7280;margin-top:2px;">${esc(srv)}</div>
        </div>
        <div>
          <div style="font-size:10px;text-transform:uppercase;color:#6B7280;font-weight:700;">${L('Operador / Piloto', 'Operator / Pilot', 'Operador / Piloto')}</div>
          <div style="font-size:14px;font-weight:700;margin-top:2px;">${esc(pilot.name || L('Piloto RPAS', 'RPAS Pilot', 'Piloto RPAS'))}</div>
          ${pilot.operator ? `<div>${esc(pilot.operator)}</div>` : ''}
          ${pilot.license ? `<div>${L('Licencia:', 'License:', 'Licença:')} ${esc(pilot.license)}</div>` : ''}
          ${pilot.phone ? `<div>${L('Tel:', 'Phone:', 'Tel:')} ${esc(pilot.phone)}</div>` : ''}
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
        <thead>
          <tr style="border-bottom:1px solid #D1D5DB;text-align:left;color:#6B7280;font-size:11px;text-transform:uppercase;">
            <th style="padding:8px 4px;">${L('Concepto', 'Description', 'Descrição')}</th>
            <th style="padding:8px 4px;text-align:right;">${L('Valor', 'Amount', 'Valor')}</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <div style="margin-left:auto;max-width:280px;font-size:13px;border-top:1px solid #E5E7EB;padding-top:10px;">
        <div style="display:flex;justify-content:space-between;padding:3px 0;"><span>${L('Subtotal', 'Subtotal', 'Subtotal')}</span><span>${formatMoney(calc.subtotal, q.currency)}</span></div>
        ${calc.discount > 0 ? `<div style="display:flex;justify-content:space-between;padding:3px 0;color:#059669;"><span>${L('Descuento', 'Discount', 'Desconto')} (${q.discountPct}%)</span><span>−${formatMoney(calc.discount, q.currency)}</span></div>` : ''}
        ${calc.tax > 0 ? `<div style="display:flex;justify-content:space-between;padding:3px 0;"><span>${L('Impuestos', 'Tax', 'Impostos')} (${q.taxPct}%)</span><span>${formatMoney(calc.tax, q.currency)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between;padding:8px 0 0;margin-top:6px;border-top:2px solid #111827;font-size:16px;font-weight:800;">
          <span>${L('Total', 'Total', 'Total')}</span><span>${formatMoney(calc.total, q.currency)}</span>
        </div>
      </div>

      ${q.notes ? `<div style="margin-top:20px;padding:12px;background:#F8FAFC;border-radius:10px;font-size:12px;color:#374151;"><strong>${L('Condiciones y notas:', 'Terms & notes:', 'Condições e notas:')}</strong><br/>${esc(q.notes).replace(/\n/g, '<br/>')}</div>` : ''}

      <div style="margin-top:28px;font-size:11px;color:#6B7280;border-top:1px solid #E5E7EB;padding-top:10px;">
        ${L(
          'Operación sujeta a condiciones meteorológicas seguras y permisos de espacio aéreo vigentes. Documento generado en Zefyrio.',
          'Operation subject to safe weather conditions and valid airspace authorizations. Generated with Zefyrio.',
          'Operação sujeita a condições meteorológicas seguras e autorizações de espaço aéreo vigentes. Documento gerado no Zefyrio.'
        )}
      </div>
    </div>
  `;

  void printReportHtml({
    title: `${L('Cotizacion', 'Quote', 'Orcamento')}_${(q.client || 'Zefyrio').replace(/\s+/g, '_')}`,
    pageCss: '@page { size: letter portrait; margin: 14mm; }',
    scopedCss: '#zefyrio-print-root .num{text-align:right;font-variant-numeric:tabular-nums;padding:9px 4px;} #zefyrio-print-root td{padding:9px 4px;border-bottom:1px solid #F3F4F6;}',
    bodyHtml: html,
    lang: locale,
  });
}

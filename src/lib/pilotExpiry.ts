// Labels and expiry warnings for the pilot profile. Pure functions only.
import type { DocKind, Drone, PilotDocument } from '@/lib/api/pilot';

export const DOC_KIND_LABEL: Record<DocKind, string> = {
  license: 'Licencia o certificado de piloto',
  medical: 'Certificado médico',
  insurance: 'Seguro de responsabilidad civil',
  id: 'Documento de identidad',
  operator: 'Permiso de operador',
  other: 'Otro documento',
};

export function droneLabel(d: Pick<Drone, 'nickname' | 'manufacturer' | 'model' | 'registration'>): string {
  const name = d.nickname?.trim() || [d.manufacturer, d.model].filter(Boolean).join(' ');
  return d.registration ? `${name} · ${d.registration}` : name;
}

// ─── Expiry warnings ─────────────────────────────────────────────────────────
export interface ExpiryItem { label: string; date: string; daysLeft: number }

export function daysUntil(dateStr: string, now = new Date()): number {
  const d = new Date(`${dateStr}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

/** Documents and drone registrations that are expired or expire within warnDays. */
export function expiringItems(docs: PilotDocument[], drones: Drone[], warnDays = 30, now = new Date()): ExpiryItem[] {
  const items: ExpiryItem[] = [];
  for (const d of docs) {
    if (!d.expires_on) continue;
    const left = daysUntil(d.expires_on, now);
    if (left <= warnDays) items.push({ label: d.title?.trim() || DOC_KIND_LABEL[d.kind], date: d.expires_on, daysLeft: left });
  }
  for (const dr of drones) {
    if (dr.retired || !dr.registration_expires) continue;
    const left = daysUntil(dr.registration_expires, now);
    if (left <= warnDays) items.push({ label: `Registro de ${droneLabel(dr)}`, date: dr.registration_expires, daysLeft: left });
  }
  return items.sort((a, b) => a.daysLeft - b.daysLeft);
}

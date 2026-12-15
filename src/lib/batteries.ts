// LiPo / LiHV Battery health, storage alerts, and drone maintenance helpers.
// Persisted inside PilotSettings (Supabase pilot_profiles.settings JSONB + localStorage).

export type BatteryStatus = 'storage' | 'charged' | 'retired';

export interface DroneBattery {
  id: string;
  droneId: string;
  label: string;
  serial?: string;
  cycles: number;
  maxCycles: number;
  status: BatteryStatus;
  lastUsedAt: string | null;
  lastChargedAt: string | null;
  notes?: string;
}

export interface MaintenanceRecord {
  droneId: string;
  propsHoursAtCheck: number;
  serviceHoursAtCheck: number;
  lastCheckAt: string | null;
}

export const PROPS_INTERVAL_H = 50;
export const SERVICE_INTERVAL_H = 100;
export const CHARGED_WARN_DAYS = 5;
export const IDLE_WARN_DAYS = 45;

function daysSince(iso: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
}

export function batteryAssessment(b: DroneBattery): {
  healthPct: number;
  tone: 'good' | 'warn' | 'bad' | 'muted';
  alert: string | null;
} {
  if (b.status === 'retired') {
    return { healthPct: 0, tone: 'muted', alert: 'Retirada de servicio' };
  }
  const maxC = Math.max(50, b.maxCycles || 200);
  const ratio = b.cycles / maxC;
  const healthPct = Math.max(0, Math.min(100, Math.round((1 - ratio) * 100)));

  const chargedDays = b.status === 'charged' ? daysSince(b.lastChargedAt) : null;
  const idleDays = daysSince(b.lastUsedAt);

  if (ratio >= 1) {
    return { healthPct, tone: 'bad', alert: `Superó ${maxC} ciclos · revisar o retirar` };
  }
  if (chargedDays != null && chargedDays >= CHARGED_WARN_DAYS) {
    return {
      healthPct,
      tone: 'warn',
      alert: `Lleva ${chargedDays} días al 100% · pasar a almacenamiento`,
    };
  }
  if (ratio >= 0.8) {
    return { healthPct, tone: 'warn', alert: `Vida útil baja (${b.cycles}/${maxC} ciclos)` };
  }
  if (idleDays != null && idleDays >= IDLE_WARN_DAYS) {
    return { healthPct, tone: 'warn', alert: `${idleDays} días sin uso · hacer ciclo de mantenimiento` };
  }
  return { healthPct, tone: 'good', alert: null };
}

export function maintenanceStatus(droneHours: number, rec?: MaintenanceRecord | null): {
  propsSince: number;
  propsDue: boolean;
  serviceSince: number;
  serviceDue: boolean;
} {
  const propsSince = Math.max(0, Math.round((droneHours - (rec?.propsHoursAtCheck ?? 0)) * 10) / 10);
  const serviceSince = Math.max(0, Math.round((droneHours - (rec?.serviceHoursAtCheck ?? 0)) * 10) / 10);
  return {
    propsSince,
    propsDue: propsSince >= PROPS_INTERVAL_H,
    serviceSince,
    serviceDue: serviceSince >= SERVICE_INTERVAL_H,
  };
}

// LiPo / LiHV Battery Health & Customizable Drone Preventive Maintenance.

export interface DroneBattery {
  id: string;
  droneId: string;
  label: string;          // e.g. "B1", "B2", "Plus 1"
  serial?: string;
  cycles: number;
  maxCycles: number;      // typical LiPo lifespan: 200 cycles
  status: 'storage' | 'charged';
  lastUsedAt: string | null;     // ISO timestamp
  lastChargedAt: string | null;  // ISO timestamp
}

export interface MaintenanceTask {
  id: string;
  droneId: string;
  title: string;
  intervalHours: number;
  lastDoneAtHours: number;
  lastDoneAt: string | null;
}

export interface MaintenanceLogEntry {
  id: string;
  droneId: string;
  taskTitle: string;
  hoursAtService: number;
  date: string;           // ISO timestamp
  notes?: string;
}

/** Legacy shape kept optional for backward compatibility with existing records. */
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

export function defaultTasksForDrone(droneId: string, legacy?: MaintenanceRecord): MaintenanceTask[] {
  return [
    {
      id: `default-props-${droneId}`,
      droneId,
      title: 'Revisión / cambio de hélices',
      intervalHours: PROPS_INTERVAL_H,
      lastDoneAtHours: legacy?.propsHoursAtCheck ?? 0,
      lastDoneAt: legacy?.lastCheckAt ?? null,
    },
    {
      id: `default-imu-${droneId}`,
      droneId,
      title: 'Calibración de IMU y brújula',
      intervalHours: 25,
      lastDoneAtHours: 0,
      lastDoneAt: null,
    },
    {
      id: `default-service-${droneId}`,
      droneId,
      title: 'Servicio general (motores, gimbal, tornillería)',
      intervalHours: SERVICE_INTERVAL_H,
      lastDoneAtHours: legacy?.serviceHoursAtCheck ?? 0,
      lastDoneAt: legacy?.lastCheckAt ?? null,
    },
  ];
}

export function daysSince(iso: string | null, nowMs = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((nowMs - t) / 86_400_000));
}

export interface BatteryAssessment {
  healthPct: number;
  tone: 'good' | 'warn' | 'bad';
  alert: string | null;
}

export function batteryAssessment(b: DroneBattery, nowMs = Date.now()): BatteryAssessment {
  const max = Math.max(50, b.maxCycles || 200);
  const usedRatio = Math.min(1, Math.max(0, b.cycles / max));
  const healthPct = Math.max(15, Math.round(100 - usedRatio * 35));

  const chargedDays = b.status === 'charged' ? daysSince(b.lastChargedAt, nowMs) : null;
  const idleDays = daysSince(b.lastUsedAt, nowMs);

  if (chargedDays !== null && chargedDays >= CHARGED_WARN_DAYS) {
    return {
      healthPct,
      tone: 'bad',
      alert: `Lleva ${chargedDays} días cargada al 100%. Descárgala a almacenamiento (40–60%).`,
    };
  }
  if (b.cycles >= max * 0.85) {
    return {
      healthPct,
      tone: 'warn',
      alert: `${b.cycles}/${max} ciclos: próxima a retiro preventivo.`,
    };
  }
  if (idleDays !== null && idleDays >= IDLE_WARN_DAYS) {
    return {
      healthPct,
      tone: 'warn',
      alert: `${idleDays} días sin uso: revisa voltaje y haz un ciclo de mantenimiento.`,
    };
  }
  return { healthPct, tone: 'good', alert: null };
}

export function maintenanceStatus(
  totalDroneHours: number,
  record: MaintenanceRecord | undefined,
): { propsSince: number; propsDue: boolean; serviceSince: number; serviceDue: boolean } {
  const propsSince = Math.max(0, Math.round((totalDroneHours - (record?.propsHoursAtCheck ?? 0)) * 10) / 10);
  const serviceSince = Math.max(0, Math.round((totalDroneHours - (record?.serviceHoursAtCheck ?? 0)) * 10) / 10);
  return {
    propsSince,
    propsDue: propsSince >= PROPS_INTERVAL_H,
    serviceSince,
    serviceDue: serviceSince >= SERVICE_INTERVAL_H,
  };
}

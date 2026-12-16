// LiPo / LiHV Battery Health & Customizable Drone Preventive Maintenance.
// Fully localized in ES / EN / PT.

import type { Locale } from '@/lib/i18n/useTranslation';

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

export type MaintenanceTargetType =
  | 'drone'
  | 'battery'
  | 'propellers'
  | 'motors'
  | 'gimbal'
  | 'controller'
  | 'other';

export interface MaintenanceTask {
  id: string;
  droneId: string;
  title: string;
  intervalHours: number;
  lastDoneAtHours: number;
  lastDoneAt: string | null;
  targetType?: MaintenanceTargetType;
  batteryId?: string;
  targetLabel?: string;
}

export interface MaintenanceLogEntry {
  id: string;
  droneId: string;
  taskTitle: string;
  hoursAtService: number;
  date: string;           // ISO timestamp
  notes?: string;
  targetType?: MaintenanceTargetType;
  batteryId?: string;
  targetLabel?: string;
}

export function maintenanceTargetLabel(
  targetType: MaintenanceTargetType | undefined,
  targetLabel: string | undefined,
  locale: Locale = 'es',
): string {
  const L = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  if (targetType === 'battery') {
    return targetLabel
      ? `${L('Batería', 'Battery', 'Bateria')} ${targetLabel}`
      : L('Baterías', 'Batteries', 'Baterias');
  }
  if (targetType === 'propellers') return L('Hélices', 'Propellers', 'Hélices');
  if (targetType === 'motors') return L('Motores', 'Motors', 'Motores');
  if (targetType === 'gimbal') return L('Cámara / Gimbal', 'Camera / Gimbal', 'Câmera / Gimbal');
  if (targetType === 'controller') return L('Control remoto', 'Remote controller', 'Controle remoto');
  if (targetType === 'other') return targetLabel || L('Otro componente', 'Other component', 'Outro componente');
  return L('Dron completo', 'Full aircraft', 'Drone completo');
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

const DEFAULT_TASK_TITLES: Record<string, Record<Locale, string>> = {
  'default-props': {
    es: 'Revisión / cambio de hélices',
    en: 'Propeller inspection / replacement',
    pt: 'Revisão / troca de hélices',
  },
  'default-imu': {
    es: 'Calibración de IMU y brújula',
    en: 'IMU & compass calibration',
    pt: 'Calibração de IMU e bússola',
  },
  'default-service': {
    es: 'Servicio general (motores, gimbal, tornillería)',
    en: 'General service (motors, gimbal, fasteners)',
    pt: 'Revisão geral (motores, gimbal, parafusos)',
  },
};

export function localizeTaskTitle(task: MaintenanceTask, locale: Locale = 'es'): string {
  for (const [prefix, map] of Object.entries(DEFAULT_TASK_TITLES)) {
    if (task.id.startsWith(`${prefix}-`)) return map[locale];
    if (task.title === map.es) return map[locale];
  }
  return task.title;
}

export function defaultTasksForDrone(
  droneId: string,
  legacy?: MaintenanceRecord,
  locale: Locale = 'es',
): MaintenanceTask[] {
  return [
    {
      id: `default-props-${droneId}`,
      droneId,
      title: DEFAULT_TASK_TITLES['default-props'][locale],
      intervalHours: PROPS_INTERVAL_H,
      lastDoneAtHours: legacy?.propsHoursAtCheck ?? 0,
      lastDoneAt: legacy?.lastCheckAt ?? null,
      targetType: 'propellers',
    },
    {
      id: `default-imu-${droneId}`,
      droneId,
      title: DEFAULT_TASK_TITLES['default-imu'][locale],
      intervalHours: 25,
      lastDoneAtHours: 0,
      lastDoneAt: null,
      targetType: 'drone',
    },
    {
      id: `default-service-${droneId}`,
      droneId,
      title: DEFAULT_TASK_TITLES['default-service'][locale],
      intervalHours: SERVICE_INTERVAL_H,
      lastDoneAtHours: legacy?.serviceHoursAtCheck ?? 0,
      lastDoneAt: legacy?.lastCheckAt ?? null,
      targetType: 'drone',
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

export function batteryAssessment(
  b: DroneBattery,
  nowMs = Date.now(),
  locale: Locale = 'es',
): BatteryAssessment {
  const L = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const max = Math.max(50, b.maxCycles || 200);
  const usedRatio = Math.min(1, Math.max(0, b.cycles / max));
  const healthPct = Math.max(15, Math.round(100 - usedRatio * 35));

  const chargedDays = b.status === 'charged' ? daysSince(b.lastChargedAt, nowMs) : null;
  const idleDays = daysSince(b.lastUsedAt, nowMs);

  if (chargedDays !== null && chargedDays >= CHARGED_WARN_DAYS) {
    return {
      healthPct,
      tone: 'bad',
      alert: L(
        `Lleva ${chargedDays} días cargada al 100%. Descárgala a almacenamiento (40–60%).`,
        `Charged at 100% for ${chargedDays} days. Discharge to storage level (40–60%).`,
        `Está há ${chargedDays} dias carregada a 100%. Descarregue para armazenamento (40–60%).`,
      ),
    };
  }
  if (b.cycles >= max * 0.85) {
    return {
      healthPct,
      tone: 'warn',
      alert: L(
        `${b.cycles}/${max} ciclos: próxima a retiro preventivo.`,
        `${b.cycles}/${max} cycles: nearing preventive retirement.`,
        `${b.cycles}/${max} ciclos: próxima da substituição preventiva.`,
      ),
    };
  }
  if (idleDays !== null && idleDays >= IDLE_WARN_DAYS) {
    return {
      healthPct,
      tone: 'warn',
      alert: L(
        `${idleDays} días sin uso: revisa voltaje y haz un ciclo de mantenimiento.`,
        `${idleDays} days idle: check cell voltage and run a maintenance cycle.`,
        `${idleDays} dias sem uso: verifique a tensão e faça um ciclo de manutenção.`,
      ),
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

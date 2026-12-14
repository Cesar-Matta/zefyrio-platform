// factors.ts — Compute a structured breakdown of every safety factor that
// goes into the GO/CAUTION/NO-GO decision. Mirrors UAV Forecast's table.

import type { TelemetryData } from '@/store/useStore';

export type FactorTier = 'good' | 'warn' | 'bad' | 'info';

export interface Factor {
  label: string;        // "Ráfagas"
  value: string;        // "18 km/h"
  threshold: string;    // "≤ 30" or "—" for informational
  tier: FactorTier;     // good = green, warn = amber, bad = red, info = neutral
}

// Drone-tuned thresholds — keep in sync with src/lib/api/telemetry.ts DRONE_LIMITS
const T = {
  gustsBad:  30,
  gustsWarn: 22,
  wind400Bad:  25,
  wind400Warn: 15,
  visKmGood: 3,
  cloudBaseFtGood: 400,
  gpsAccuracyGoodM: 15,
  kpBad: 4.5,
  kpWarn: 3,
};

const SIN = 'Sin dato';

export function computeFactors(data: TelemetryData): Factor[] {
  const num = (v: string | null | undefined): number | null => {
    if (v === null || v === undefined) return null;
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  };
  const sfcWind = num(data.surfaceWind?.speedStr);
  const gusts   = num(data.maxGusts);
  const wind400 = data.verticalProfile?.find(l => l.alt === '400ft')?.speed ?? null;
  const visKm   = num(data.visibility);
  const rain    = data.precipMm;

  // A value no source gave is never "good": it shows as "Sin dato" in amber.
  return [
    {
      label: 'Ráfagas',
      value: gusts === null ? SIN : `${gusts.toFixed(0)} km/h`,
      threshold: `≤ ${T.gustsBad}`,
      tier: gusts === null ? 'warn' : gusts > T.gustsBad ? 'bad' : gusts > T.gustsWarn ? 'warn' : 'good',
    },
    {
      label: 'Viento sup.',
      value: sfcWind === null ? SIN : `${sfcWind.toFixed(0)} km/h`,
      threshold: '—',
      tier: 'info',
    },
    {
      label: 'Viento 400 ft',
      value: wind400 === null ? SIN : `${wind400} km/h`,
      threshold: `≤ ${T.wind400Bad}`,
      tier: wind400 === null ? 'warn' : wind400 > T.wind400Bad ? 'bad' : wind400 > T.wind400Warn ? 'warn' : 'good',
    },
    {
      label: 'Lluvia',
      value: rain === null ? SIN : `${rain.toFixed(1)} mm/h`,
      threshold: '0 mm',
      tier: rain === null ? 'warn' : rain > 0 ? 'bad' : 'good',
    },
    {
      label: 'Visibilidad',
      value: visKm === null ? SIN : `${visKm} km`,
      threshold: `≥ ${T.visKmGood}`,
      tier: visKm === null ? 'warn' : visKm >= T.visKmGood ? 'good' : 'warn',
    },
    {
      label: 'Techo (estimado)',
      value: data.cloudBase === null ? SIN : data.cloudBase >= 10000 ? '> 10k ft' : `~${data.cloudBase.toLocaleString('es')} ft`,
      threshold: `≥ ${T.cloudBaseFtGood}`,
      tier: data.cloudBase === null ? 'warn' : data.cloudBase >= T.cloudBaseFtGood ? 'good' : 'warn',
    },
    {
      label: 'Nubosidad',
      value: data.clouds === null ? SIN : `${Math.round(data.clouds)}%`,
      threshold: '—',
      tier: 'info',
    },
    {
      label: 'Temperatura',
      value: `${data.temperature.toFixed(0)}°C`,
      threshold: '—',
      tier: 'info',
    },
    {
      label: 'Punto rocío',
      value: data.dewPoint === null ? SIN : `${data.dewPoint.toFixed(0)}°C`,
      threshold: '—',
      tier: 'info',
    },
    {
      label: 'Precisión GPS',
      value: data.gpsAccuracyM === null ? 'Sin GPS' : `±${data.gpsAccuracyM} m`,
      threshold: `≤ ${T.gpsAccuracyGoodM} m`,
      tier: data.gpsAccuracyM === null ? 'info' : data.gpsAccuracyM <= T.gpsAccuracyGoodM ? 'good' : 'warn',
    },
    {
      label: 'Índice Kp',
      value: data.kpIndex === null ? SIN : data.kpIndex.toFixed(1),
      threshold: `≤ ${T.kpBad}`,
      tier: data.kpIndex === null ? 'warn' : data.kpIndex > T.kpBad ? 'bad' : data.kpIndex > T.kpWarn ? 'warn' : 'good',
    },
  ];
}

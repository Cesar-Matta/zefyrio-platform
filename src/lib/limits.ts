// Drone flight limits shared by the app's decision engine, the factor table
// and the alert job. Speeds in km/h (converted to pilot's chosen unit on display).
// Priority: Drone-specific override > Pilot profile settings > App defaults.

import type { PilotSettings } from '@/lib/api/pilot';

export const DRONE_LIMITS = {
  windSfcKmh: 24,        // Surface sustained wind: CAUTION above this
  gustsKmh: 30,          // Surface gust ceiling: NO-GO above this
  gustsCautionKmh: 22,   // Marginal gusts: CAUTION above this
  wind120mKmh: 25,       // Wind aloft (250/400 ft): CAUTION above this
  wind120mCautionKmh: 15,// Wind aloft shown amber in the factor table
  windAltitudeM: 120,    // Reference wind altitude: 10 (SFC), 80 (250 ft), 120 (400 ft)
  kpStorm: 4.5,          // Geomagnetic Kp: CAUTION above this
  kpWarn: 3,             // Kp shown amber in the factor table
  visCautionM: 3000,     // Visibility below this: CAUTION
  minTempC: 0,           // Minimum safe temperature (°C): CAUTION below this
  maxTempC: 38,          // Maximum safe temperature (°C): CAUTION above this
  maxCloudCoverPct: 100, // Cloud cover limit (100 = no limit)
  maxPrecipMm: 0,        // Rain tolerance (0 = strict NO-GO on any rain)
} as const;

export type DroneLimits = { [K in keyof typeof DRONE_LIMITS]: number };

/** The two wind limits a pilot can set per drone in "Mis drones". */
export interface DroneLimitOverrides {
  max_gust_kmh?: number | null;
  max_wind120_kmh?: number | null;
}

/**
 * Resolves effective flight limits:
 *   base DRONE_LIMITS <- pilot profile settings <- active drone overrides.
 */
export function limitsFor(
  d: DroneLimitOverrides | null | undefined,
  s?: PilotSettings | null,
): DroneLimits {
  const gust = d?.max_gust_kmh ?? s?.maxGustKmh ?? null;
  const aloft = d?.max_wind120_kmh ?? s?.maxWindAloftKmh ?? null;
  const kpStorm = s?.maxKp ?? DRONE_LIMITS.kpStorm;
  const visCautionM = s?.minVisibilityKm != null ? Math.round(s.minVisibilityKm * 1000) : DRONE_LIMITS.visCautionM;

  return {
    ...DRONE_LIMITS,
    ...(s?.maxWindKmh != null ? { windSfcKmh: s.maxWindKmh } : {}),
    ...(gust ? {
      gustsKmh: gust,
      gustsCautionKmh: Math.round(gust * (DRONE_LIMITS.gustsCautionKmh / DRONE_LIMITS.gustsKmh) * 10) / 10,
    } : {}),
    ...(aloft ? {
      wind120mKmh: aloft,
      wind120mCautionKmh: Math.round(aloft * (DRONE_LIMITS.wind120mCautionKmh / DRONE_LIMITS.wind120mKmh) * 10) / 10,
    } : {}),
    ...(s?.windAltitudeM != null ? { windAltitudeM: s.windAltitudeM } : {}),
    kpStorm,
    kpWarn: Math.max(2, Math.round((kpStorm - 1.5) * 10) / 10),
    visCautionM,
    ...(s?.minTempC != null ? { minTempC: s.minTempC } : {}),
    ...(s?.maxTempC != null ? { maxTempC: s.maxTempC } : {}),
    ...(s?.maxCloudCoverPct != null ? { maxCloudCoverPct: s.maxCloudCoverPct } : {}),
    ...(s?.maxPrecipMm != null ? { maxPrecipMm: s.maxPrecipMm } : {}),
  };
}

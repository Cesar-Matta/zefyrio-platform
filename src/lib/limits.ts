// Drone flight limits shared by the app's decision engine, the factor table
// and the alert job. Speeds in km/h (shown in kt). A pilot can override the
// wind limits per drone (limitsFor); the alert job cannot, because push
// subscriptions are not linked to a user, so it always uses these.
export const DRONE_LIMITS = {
  gustsKmh: 30,          // Surface gust ceiling: NO-GO above this
  gustsCautionKmh: 22,   // Marginal gusts: CAUTION above this
  wind120mKmh: 25,       // Wind at 400 ft: CAUTION above this
  wind120mCautionKmh: 15,// Wind at 400 ft shown amber in the factor table
  kpStorm: 4.5,          // Geomagnetic Kp: CAUTION above this
  kpWarn: 3,             // Kp shown amber in the factor table
  visCautionM: 3000,     // Visibility below this: CAUTION
} as const;

export type DroneLimits = { [K in keyof typeof DRONE_LIMITS]: number };

/** The two wind limits a pilot can set per drone in "Mis drones". */
export interface DroneLimitOverrides {
  max_gust_kmh?: number | null;
  max_wind120_kmh?: number | null;
}

/**
 * The limits for one drone: its own wind limits when set, otherwise the app's.
 * The caution levels keep the app's proportions (22/30 for gusts, 15/25 aloft),
 * so a sturdier drone gets a higher amber line too.
 */
export function limitsFor(d: DroneLimitOverrides | null | undefined): DroneLimits {
  const gust = d?.max_gust_kmh ?? null;
  const aloft = d?.max_wind120_kmh ?? null;
  return {
    ...DRONE_LIMITS,
    ...(gust ? { gustsKmh: gust, gustsCautionKmh: Math.round(gust * (DRONE_LIMITS.gustsCautionKmh / DRONE_LIMITS.gustsKmh) * 10) / 10 } : {}),
    ...(aloft ? { wind120mKmh: aloft, wind120mCautionKmh: Math.round(aloft * (DRONE_LIMITS.wind120mCautionKmh / DRONE_LIMITS.wind120mKmh) * 10) / 10 } : {}),
  };
}

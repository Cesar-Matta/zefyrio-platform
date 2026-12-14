// Drone flight limits shared by the app's decision engine, the factor table
// and the alert job, so all three always agree. Speeds in km/h (shown in kt).
export const DRONE_LIMITS = {
  gustsKmh: 30,          // Surface gust ceiling: NO-GO above this
  gustsCautionKmh: 22,   // Marginal gusts: CAUTION above this
  wind120mKmh: 25,       // Wind at 400 ft: CAUTION above this
  wind120mCautionKmh: 15,// Wind at 400 ft shown amber in the factor table
  kpStorm: 4.5,          // Geomagnetic Kp: CAUTION above this
  kpWarn: 3,             // Kp shown amber in the factor table
  visCautionM: 3000,     // Visibility below this: CAUTION
} as const;

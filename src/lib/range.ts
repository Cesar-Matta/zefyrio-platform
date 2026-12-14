// How far the drone can go and still come back, with today's wind.
// Worst case: one leg with the wind, the other against it, so
//   d/(v+w) + d/(v−w) = t  →  d = t·(v² − w²) / (2v)
// A quarter of the battery stays in reserve for climbing, hovering and landing.
export const BATTERY_RESERVE = 0.25;

export interface RangeInput {
  flightTimeMin: number;   // the drone's real flight time
  speedKmh: number;        // cruise speed
  windKmh: number;         // wind at flight height (400 ft)
}

/** Return-trip radius in km; 0 when the wind is as fast as the drone or faster. */
export function returnRadiusKm({ flightTimeMin, speedKmh, windKmh }: RangeInput): number {
  const v = speedKmh;
  const w = Math.max(0, windKmh);
  if (!(v > 0) || !(flightTimeMin > 0) || w >= v) return 0;
  const hours = (flightTimeMin * (1 - BATTERY_RESERVE)) / 60;
  return (hours * (v * v - w * w)) / (2 * v);
}

// Shared by the /api/gnss route and the Clima panel. Kept apart from gnss.ts
// so the browser bundle does not pull in the orbit library.
export const CONSTELLATIONS = ['GPS', 'GLONASS', 'Galileo', 'BeiDou'] as const;
export type Constellation = (typeof CONSTELLATIONS)[number];

export interface GnssHour {
  time: string; // ISO, UTC
  counts: Record<Constellation, number>;
  total: number;
}

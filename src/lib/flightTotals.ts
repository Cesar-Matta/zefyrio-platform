// Flight time totals for the pilot log. Pure functions, no React, so they can
// be tested on their own.
//
// Only flights with a real start and end count as flight time. Older quick
// "Guardar sesión" records stored how long the app had been open, not how long
// the drone flew, so they are counted as records but not as hours.

import type { FlightSessionRow } from '@/lib/api/sessions';

export interface TotalsRow { key: string; label: string; flights: number; seconds: number }

export interface FlightTotals {
  flights: number;          // flights with real times
  quickRecords: number;     // older snapshots without real flight time
  seconds: number;          // logged flight time
  priorHours: number;       // hours the pilot entered from before the app
  byPilot: TotalsRow[];
  byDrone: TotalsRow[];
  places: number;           // distinct places (rounded to about 1 km)
  last30Seconds: number;
  incidents: number;
}

export function hasRealTime(r: Pick<FlightSessionRow, 'ended_at' | 'started_at'>): boolean {
  if (!r.ended_at || !r.started_at) return false;
  return Date.parse(r.ended_at) > Date.parse(r.started_at);
}

export function flightSeconds(r: Pick<FlightSessionRow, 'ended_at' | 'started_at' | 'duration_seconds'>): number {
  if (!hasRealTime(r)) return 0;
  return Math.round((Date.parse(r.ended_at as string) - Date.parse(r.started_at)) / 1000);
}

function bump(map: Map<string, TotalsRow>, key: string, label: string, secs: number) {
  const row = map.get(key) ?? { key, label, flights: 0, seconds: 0 };
  row.flights += 1;
  row.seconds += secs;
  map.set(key, row);
}

export function computeTotals(
  rows: FlightSessionRow[],
  opts: { priorHours?: number; droneNames?: Record<string, string>; now?: Date } = {},
): FlightTotals {
  const now = (opts.now ?? new Date()).getTime();
  const pilots = new Map<string, TotalsRow>();
  const drones = new Map<string, TotalsRow>();
  const places = new Set<string>();
  let flights = 0, quick = 0, seconds = 0, last30 = 0, incidents = 0;

  for (const r of rows) {
    if (r.latitude != null && r.longitude != null) {
      places.add(`${r.latitude.toFixed(2)},${r.longitude.toFixed(2)}`);
    }
    if (!hasRealTime(r)) { quick += 1; continue; }
    const s = flightSeconds(r);
    flights += 1;
    seconds += s;
    if (now - Date.parse(r.started_at) <= 30 * 86400000) last30 += s;
    if (r.incidents && r.incidents.trim()) incidents += 1;

    const pilot = r.pilot_name?.trim();
    // "César" and "cesar" are the same pilot.
    if (pilot) bump(pilots, pilot.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase(), pilot, s);
    else bump(pilots, '—', 'Sin piloto anotado', s);

    if (r.drone_id) {
      bump(drones, r.drone_id, opts.droneNames?.[r.drone_id] ?? r.drone_label ?? 'Dron', s);
    } else if (r.drone_label) {
      bump(drones, `label:${r.drone_label}`, r.drone_label, s);
    } else {
      bump(drones, '—', 'Sin dron anotado', s);
    }
  }

  const sort = (m: Map<string, TotalsRow>) => [...m.values()].sort((a, b) => b.seconds - a.seconds);
  return {
    flights, quickRecords: quick, seconds,
    priorHours: Math.max(0, opts.priorHours ?? 0),
    byPilot: sort(pilots), byDrone: sort(drones),
    places: places.size, last30Seconds: last30, incidents,
  };
}

/** "12 h 05 min", "45 min" */
export function formatHours(seconds: number): string {
  const totalMin = Math.round(seconds / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

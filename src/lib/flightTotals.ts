// Flight time totals for the pilot log. Pure functions, no React, so they can
// be tested on their own.
//
// Only flights with a real start and end count as flight time. Older quick
// "Guardar sesión" records stored how long the app had been open, not how long
// the drone flew, so they are counted as records but not as hours.

import type { FlightSessionRow } from '@/lib/api/sessions';
import type { Locale } from '@/lib/i18n/useTranslation';

export interface TotalsRow { key: string; label: string; flights: number; seconds: number }

export interface PeriodBucket {
  key: string;
  label: string;
  shortLabel: string;
  flights: number;
  seconds: number;
}

export interface PlaceSummary {
  key: string;
  name: string;
  lat: number;
  lon: number;
  flights: number;
  seconds: number;
  lastDate: string;
}

export interface FlightTotals {
  flights: number;          // flights with real times
  quickRecords: number;     // older snapshots without real flight time
  seconds: number;          // logged flight time
  priorHours: number;       // hours the pilot entered from before the app
  byPilot: TotalsRow[];
  byDrone: TotalsRow[];
  byClient: TotalsRow[];
  byDay: PeriodBucket[];    // last 14 days
  byMonth: PeriodBucket[];  // last 12 months
  byYear: PeriodBucket[];   // all years flown
  places: number;           // distinct places (rounded to about 1 km)
  visitedPlaces: PlaceSummary[];
  last30Seconds: number;
  thisMonthSeconds: number;
  thisYearSeconds: number;
  totalBatteries: number;
  longestFlightSeconds: number;
  maxAltitudeFt: number | null;
  activeDays: number;
  incidents: number;
}

export function hasRealTime(r: Pick<FlightSessionRow, 'ended_at' | 'started_at'>): boolean {
  if (!r.ended_at || !r.started_at) return false;
  return Date.parse(r.ended_at) > Date.parse(r.started_at);
}

export function flightSeconds(r: Pick<FlightSessionRow, 'ended_at' | 'started_at' | 'duration_seconds'> & Partial<Pick<FlightSessionRow, 'conditions'>>): number {
  if (!hasRealTime(r)) return 0;
  const paused = Math.max(0, Number(r.conditions?.mission?.pausedSeconds) || 0);
  return Math.max(0, Math.round((Date.parse(r.ended_at as string) - Date.parse(r.started_at)) / 1000) - paused);
}

function bump(map: Map<string, TotalsRow>, key: string, label: string, secs: number) {
  const row = map.get(key) ?? { key, label, flights: 0, seconds: 0 };
  row.flights += 1;
  row.seconds += secs;
  map.set(key, row);
}

const normKey = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function localDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function localMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function computeTotals(
  rows: FlightSessionRow[],
  opts: { priorHours?: number; droneNames?: Record<string, string>; now?: Date; locale?: Locale } = {},
): FlightTotals {
  const nowDate = opts.now ?? new Date();
  const locale = opts.locale ?? 'es';
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const now = nowDate.getTime();
  const thisMonthKey = localMonthKey(nowDate);
  const thisYearStr = String(nowDate.getFullYear());

  const pilots = new Map<string, TotalsRow>();
  const drones = new Map<string, TotalsRow>();
  const clients = new Map<string, TotalsRow>();
  const placesMap = new Map<string, PlaceSummary>();
  const activeDaySet = new Set<string>();

  // Prepare last 14 days and last 12 months buckets so charts have continuous timelines.
  const dayBuckets = new Map<string, PeriodBucket>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - i);
    const key = localDayKey(d);
    dayBuckets.set(key, {
      key,
      label: d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }),
      shortLabel: String(d.getDate()),
      flights: 0,
      seconds: 0,
    });
  }

  const monthBuckets = new Map<string, PeriodBucket>();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
    const key = localMonthKey(d);
    monthBuckets.set(key, {
      key,
      label: d.toLocaleDateString(locale, { month: 'long', year: 'numeric' }),
      shortLabel: d.toLocaleDateString(locale, { month: 'short' }).replace('.', ''),
      flights: 0,
      seconds: 0,
    });
  }

  const yearBuckets = new Map<string, PeriodBucket>();

  let flights = 0, quick = 0, seconds = 0, last30 = 0, thisMonthSeconds = 0, thisYearSeconds = 0;
  let totalBatteries = 0, longestFlightSeconds = 0, incidents = 0;
  let maxAltitudeFt: number | null = null;

  for (const r of rows) {
    const real = hasRealTime(r);
    const s = real ? flightSeconds(r) : 0;
    const dt = new Date(r.started_at);
    const validDate = Number.isFinite(dt.getTime());

    if (r.latitude != null && r.longitude != null) {
      const pKey = `${r.latitude.toFixed(2)},${r.longitude.toFixed(2)}`;
      const existing = placesMap.get(pKey);
      const name = r.place_name?.trim() || existing?.name || `${r.latitude.toFixed(3)}, ${r.longitude.toFixed(3)}`;
      if (!existing) {
        placesMap.set(pKey, {
          key: pKey,
          name,
          lat: r.latitude,
          lon: r.longitude,
          flights: 1,
          seconds: s,
          lastDate: r.started_at,
        });
      } else {
        existing.flights += 1;
        existing.seconds += s;
        if (r.place_name?.trim() && existing.name.includes(',')) existing.name = r.place_name.trim();
        if (Date.parse(r.started_at) > Date.parse(existing.lastDate)) existing.lastDate = r.started_at;
      }
    }

    if (typeof r.batteries_used === 'number' && r.batteries_used > 0) totalBatteries += r.batteries_used;
    if (typeof r.max_altitude_ft === 'number' && Number.isFinite(r.max_altitude_ft)) {
      maxAltitudeFt = maxAltitudeFt === null ? r.max_altitude_ft : Math.max(maxAltitudeFt, r.max_altitude_ft);
    }

    if (!real) { quick += 1; continue; }

    flights += 1;
    seconds += s;
    if (s > longestFlightSeconds) longestFlightSeconds = s;
    if (now - dt.getTime() <= 30 * 86400000) last30 += s;
    if (r.incidents && r.incidents.trim()) incidents += 1;

    if (validDate) {
      const dk = localDayKey(dt);
      const mk = localMonthKey(dt);
      const yk = String(dt.getFullYear());
      activeDaySet.add(dk);
      if (mk === thisMonthKey) thisMonthSeconds += s;
      if (yk === thisYearStr) thisYearSeconds += s;

      const db = dayBuckets.get(dk);
      if (db) { db.flights += 1; db.seconds += s; }
      const mb = monthBuckets.get(mk);
      if (mb) { mb.flights += 1; mb.seconds += s; }
      const yb = yearBuckets.get(yk) ?? { key: yk, label: yk, shortLabel: yk, flights: 0, seconds: 0 };
      yb.flights += 1;
      yb.seconds += s;
      yearBuckets.set(yk, yb);
    }

    const pilot = r.pilot_name?.trim();
    if (pilot) bump(pilots, normKey(pilot), pilot, s);
    else bump(pilots, '—', tr('Sin piloto anotado', 'No pilot recorded', 'Sem piloto anotado'), s);

    if (r.drone_id) {
      bump(drones, r.drone_id, opts.droneNames?.[r.drone_id] ?? r.drone_label ?? 'Dron', s);
    } else if (r.drone_label) {
      bump(drones, `label:${r.drone_label}`, r.drone_label, s);
    } else {
      bump(drones, '—', tr('Sin dron anotado', 'No drone recorded', 'Sem drone anotado'), s);
    }

    const client = r.client_job?.trim();
    if (client) bump(clients, normKey(client), client, s);
  }

  // Ensure current year always appears in yearly chart when flights exist.
  if (yearBuckets.size === 0) {
    yearBuckets.set(thisYearStr, { key: thisYearStr, label: thisYearStr, shortLabel: thisYearStr, flights: 0, seconds: 0 });
  }

  const sort = (m: Map<string, TotalsRow>) => [...m.values()].sort((a, b) => b.seconds - a.seconds);
  const visitedPlaces = [...placesMap.values()].sort((a, b) => b.flights - a.flights || b.seconds - a.seconds);
  const byYear = [...yearBuckets.values()].sort((a, b) => a.key.localeCompare(b.key));

  return {
    flights,
    quickRecords: quick,
    seconds,
    priorHours: Math.max(0, opts.priorHours ?? 0),
    byPilot: sort(pilots),
    byDrone: sort(drones),
    byClient: sort(clients),
    byDay: [...dayBuckets.values()],
    byMonth: [...monthBuckets.values()],
    byYear,
    places: placesMap.size,
    visitedPlaces,
    last30Seconds: last30,
    thisMonthSeconds,
    thisYearSeconds,
    totalBatteries,
    longestFlightSeconds,
    maxAltitudeFt,
    activeDays: activeDaySet.size,
    incidents,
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

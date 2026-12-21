"use client";
// Small data hooks for the Vuelo summary cards: the nearest METAR stations,
// the airspace and the obstacles around the pilot. Each result is tagged with
// the place it was fetched for, so a card never shows the previous place's data
// as current, and every lookup ends: after TIMEOUT_MS it becomes an error the
// pilot can retry, never an endless "checking".

import { countryCodeAt, notamsUrl } from '@/lib/countryCode';
import type { PointProps, PointsResponse } from '@/lib/openaipPoints';
import type { AipBackupInfo } from '@/lib/airac';
import type { NotamItem } from '@/lib/types/api';
import { useCallback, useEffect, useState } from 'react';
import { AIRSPACE_SEVERITY, DRONE_AIRSPACE_RADIUS_NM, realNotices, uniqueZones, type AirspaceTone } from '@/lib/airspace';
import type { ZoneHit } from '@/lib/airspaceDecision';

const TIMEOUT_MS = 15_000;

interface Result<T> { key: string; data: T | null; error: boolean }
type Loader<T> = (lat: number, lon: number, signal: AbortSignal) => Promise<T>;

/** Runs `load` for a point (a module-level function) and again on `retry`. */
function useNearbyData<T>(lat: number | null, lon: number | null, load: Loader<T>) {
  const [attempt, setAttempt] = useState(0);
  const [res, setRes] = useState<Result<T>>({ key: '', data: null, error: false });
  const key = lat != null && lon != null ? `${lat},${lon},${attempt}` : '';

  useEffect(() => {
    if (lat == null || lon == null) return;
    const ctrl = new AbortController();
    let done = false;
    const finish = (data: T | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      setRes({ key, data, error: data === null });
    };
    const timer = setTimeout(() => { finish(null); ctrl.abort(); }, TIMEOUT_MS);
    load(lat, lon, ctrl.signal).then(finish, () => finish(null));
    return () => { done = true; clearTimeout(timer); ctrl.abort(); };
  }, [lat, lon, key, load]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const current = res.key === key && key !== '';
  return {
    loading: key !== '' && !current,
    error: current && res.error,
    data: current ? res.data : null,
    retry,
  };
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return await r.json() as T;
}

// ~10 m grid: GPS jitter must not restart a lookup that can take seconds.
const grid = (v: number | null) => (v == null ? null : Number(v.toFixed(4)));

export interface MetarStation {
  icaoId: string;
  source?: string;
  name?: string;
  fltcat?: string;
  rawOb?: string;
  lat?: number;
  lon?: number;
  /** Seconds since 1970. */
  obsTime?: number;
  visib?: number | string | null;
  clouds?: Array<{ cover?: string; base?: number | null }>;
  /** Distance to the pilot's point, km; null when the station has no position. */
  distanceKm: number | null;
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

const loadMetar: Loader<MetarStation[]> = async (lat, lon, signal) => {
  const d = await getJson<{ metar?: Omit<MetarStation, 'distanceKm'>[] }>(`/api/aero?lat=${lat}&lon=${lon}`, signal);
  const seen = new Set<string>();
  const list: MetarStation[] = [];
  for (const m of d.metar ?? []) {
    if (!m?.icaoId || seen.has(m.icaoId)) continue;
    seen.add(m.icaoId);
    const dist = typeof m.lat === 'number' && typeof m.lon === 'number' ? distanceKm(lat, lon, m.lat, m.lon) : null;
    list.push({ ...m, distanceKm: dist });
  }
  return list.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
};

const NO_STATIONS: MetarStation[] = [];

/** METAR stations near a point, nearest first. */
export function useNearbyMetar(lat: number | null, lon: number | null) {
  const { loading, error, data } = useNearbyData(grid(lat), grid(lon), loadMetar);
  return { loading, error, stations: data ?? NO_STATIONS };
}

export interface AirspaceSummary {
  /** Zones within the radius, once each (uniqueZones): the number every screen shows. */
  count: number;
  /** Those same zones, nearest first. */
  items: NotamItem[];
  /** Real NOTAMs; empty when no source published any. */
  notices: NotamItem[];
  /** Most restrictive zone nearby, or null when there is none. */
  worst: { label: string; tone: AirspaceTone; distanceNm: number | null } | null;
  /** False when the server could not confirm the airspace for this spot. */
  verified: boolean;
  /** Official AIP used as backup (when OpenAIP did not answer), with its date. */
  backup: AipBackupInfo | null;
  /** Every zone in the radius, for the GO / NO-GO decision. */
  zones: ZoneHit[];
  /** When the server read the sources, ms. */
  fetchedAt: number | null;
}

const loadAirspace: Loader<AirspaceSummary> = async (lat, lon, signal) => {
  const url = await notamsUrl(lat, lon, DRONE_AIRSPACE_RADIUS_NM);
  const d = await getJson<{ items?: NotamItem[]; verified?: boolean; backup?: AipBackupInfo | null; fetchedAt?: number; source?: string }>(url, signal);
  if (!Array.isArray(d?.items) || d.source === 'error-fallback') throw new Error('Invalid airspace response');
  const near = d.items.filter((z) => z.properties?.distanceNm == null || z.properties.distanceNm <= DRONE_AIRSPACE_RADIUS_NM);
  const items = uniqueZones(near);

  let worst: AirspaceSummary['worst'] = null;
  let worstPri = Infinity;
  const zones: ZoneHit[] = [];
  for (const { properties: p } of items) {
    if (typeof p.airspaceType !== 'number') continue; // NOTAMs have no zone type
    const dist = p.distanceNm ?? null;
    zones.push({
      type: p.airspaceType,
      name: p.zoneName || p.notamNumber || 'Zona sin nombre',
      distanceNm: dist,
      floorAtGround: p.floorAtGround ?? null,
    });
    const sev = AIRSPACE_SEVERITY[p.airspaceType];
    // Worst kind first; among equals, the nearest (Bogotá has ~250 no-fly polygons).
    const pri = (sev?.priority ?? 99) * 1000 + Math.min(999, (dist ?? 99) * 10);
    if (pri < worstPri) {
      worstPri = pri;
      worst = { label: sev?.label ?? (p.typeLabel || 'ZONA').toUpperCase(), tone: sev?.tone ?? 'amber', distanceNm: dist };
    }
  }
  return {
    count: items.length,
    items,
    notices: realNotices(near),
    worst,
    verified: d.verified === true,
    backup: d.backup ?? null,
    zones,
    fetchedAt: d.fetchedAt ?? null,
  };
};

/** Restricted or controlled airspace within the drone radius. */
export function useAirspaceSummary(lat: number | null, lon: number | null) {
  const { loading, error, data, retry } = useNearbyData(grid(lat), grid(lon), loadAirspace);
  return { loading, error, summary: data, retry };
}

/** Obstacles from OpenAIP are checked this close to the pilot (drone range). */
export const OBSTACLE_RADIUS_KM = 1;

export interface NearbyObstacles {
  items: PointProps[];
  source: PointsResponse['source'];
  withCopy: boolean;
  /** Country checked; obstacles across a border are not included. */
  country: string | null;
}

const loadObstacles: Loader<NearbyObstacles> = async (lat, lon, signal) => {
  const cc = await countryCodeAt(lat, lon);
  const d = await getJson<PointsResponse>(
    `/api/openaip-points?kind=obstacles&lat=${lat}&lon=${lon}&radiusKm=${OBSTACLE_RADIUS_KM}${cc ? `&country=${cc}` : ''}`,
    signal,
  );
  return { items: d.features.map((f) => f.properties), source: d.source, withCopy: !!d.withCopy, country: cc };
};

/** Obstacles (towers, wind turbines, buildings…) within 1 km, nearest first. */
export function useNearbyObstacles(lat: number | null, lon: number | null) {
  const { loading, error, data } = useNearbyData(grid(lat), grid(lon), loadObstacles);
  return { loading, error, summary: data };
}

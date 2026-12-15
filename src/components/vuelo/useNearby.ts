"use client";
// Small data hooks for the Vuelo summary cards: the nearest METAR stations,
// the airspace and the obstacles around the pilot. Each result is tagged with the place it was
// fetched for, so a card never shows the previous place's data as current.

import { countryCodeAt, notamsUrl } from '@/lib/countryCode';
import type { PointProps, PointsResponse } from '@/lib/openaipPoints';
import type { AipBackupInfo } from '@/lib/airac';
import { useEffect, useState } from 'react';
import { AIRSPACE_SEVERITY, DRONE_AIRSPACE_RADIUS_NM, type AirspaceTone } from '@/lib/airspace';
import type { ZoneHit } from '@/lib/airspaceDecision';

export interface MetarStation {
  icaoId: string;
  name?: string;
  fltcat?: string;
  rawOb?: string;
  lat?: number;
  lon?: number;
  clouds?: Array<{ base?: number }>;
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

interface Tagged<T> { key: string; data: T | null; error: boolean }

/** METAR stations near a point, nearest first. */
export function useNearbyMetar(lat: number | null, lon: number | null) {
  const key = lat != null && lon != null ? `${lat.toFixed(3)},${lon.toFixed(3)}` : '';
  const [res, setRes] = useState<Tagged<MetarStation[]>>({ key: '', data: null, error: false });

  useEffect(() => {
    if (lat == null || lon == null) return;
    const ctrl = new AbortController();
    const k = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    fetch(`/api/aero?lat=${lat}&lon=${lon}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: { metar?: Omit<MetarStation, 'distanceKm'>[] }) => {
        const seen = new Set<string>();
        const list: MetarStation[] = [];
        for (const m of d.metar ?? []) {
          if (!m?.icaoId || seen.has(m.icaoId)) continue;
          seen.add(m.icaoId);
          const dist = typeof m.lat === 'number' && typeof m.lon === 'number'
            ? distanceKm(lat, lon, m.lat, m.lon) : null;
          list.push({ ...m, distanceKm: dist });
        }
        list.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
        setRes({ key: k, data: list, error: false });
      })
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setRes({ key: k, data: null, error: true });
      });
    return () => ctrl.abort();
  }, [lat, lon]);

  const current = res.key === key && key !== '';
  return {
    loading: key !== '' && !current,
    error: current && res.error,
    stations: current ? res.data ?? [] : [],
  };
}

export interface AirspaceSummary {
  count: number;
  /** Most restrictive zone nearby, or null when there is none. */
  worst: { label: string; tone: AirspaceTone; distanceNm: number | null } | null;
  /** False when the server could not confirm the airspace for this spot. */
  verified: boolean;
  /** Official AIP used as backup (when OpenAIP did not answer), with its date. */
  backup: AipBackupInfo | null;
  /** Every zone in the radius, for the GO / NO-GO decision. */
  zones: ZoneHit[];
}

interface AirspaceItem {
  properties: {
    airspaceType?: number; typeLabel?: string; distanceNm: number | null;
    zoneName?: string; notamNumber?: string; floorAtGround?: boolean | null;
  };
}

/** Restricted or controlled airspace within the drone radius. */
export function useAirspaceSummary(lat: number | null, lon: number | null) {
  const key = lat != null && lon != null ? `${lat.toFixed(3)},${lon.toFixed(3)}` : '';
  const [res, setRes] = useState<Tagged<AirspaceSummary>>({ key: '', data: null, error: false });

  useEffect(() => {
    if (lat == null || lon == null) return;
    const ctrl = new AbortController();
    const k = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    notamsUrl(lat, lon, DRONE_AIRSPACE_RADIUS_NM)
      .then((url) => fetch(url, { signal: ctrl.signal }))
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: { items?: AirspaceItem[]; verified?: boolean; backup?: AipBackupInfo | null }) => {
        if (!d || !Array.isArray(d.items)) throw new Error('Invalid airspace response');
        const items = (d.items ?? []).filter((z) => {
          const dist = z.properties?.distanceNm;
          return dist == null || dist <= DRONE_AIRSPACE_RADIUS_NM;
        });
        let worst: AirspaceSummary['worst'] = null;
        let worstPri = Infinity;
        const zones: ZoneHit[] = [];
        for (const z of items) {
          const p = z.properties;
          if (typeof p.airspaceType === 'number') { // NOTAMs have no zone type
            zones.push({
              type: p.airspaceType,
              name: p.zoneName || p.notamNumber || 'Zona sin nombre',
              distanceNm: p.distanceNm ?? null,
              floorAtGround: p.floorAtGround ?? null,
            });
          }
          const sev = AIRSPACE_SEVERITY[p.airspaceType ?? -1];
          // Worst kind first; among equals, the nearest (Bogotá has ~250 no-fly polygons).
          const pri = (sev?.priority ?? 99) * 1000 + Math.min(999, (p.distanceNm ?? 99) * 10);
          if (pri < worstPri) {
            worstPri = pri;
            worst = {
              label: sev?.label ?? (z.properties.typeLabel || 'ZONA').toUpperCase(),
              tone: sev?.tone ?? 'amber',
              distanceNm: z.properties.distanceNm,
            };
          }
        }
        setRes({ key: k, data: { count: items.length, worst, verified: d.verified === true, backup: d.backup ?? null, zones }, error: false });
      })
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setRes({ key: k, data: null, error: true });
      });
    return () => ctrl.abort();
  }, [lat, lon]);

  const current = res.key === key && key !== '';
  return {
    loading: key !== '' && !current,
    error: current && res.error,
    summary: current ? res.data : null,
  };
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

/** Obstacles (towers, wind turbines, buildings…) within 1 km, nearest first. */
export function useNearbyObstacles(rawLat: number | null, rawLon: number | null) {
  // ~10 m grid: GPS jitter must not restart a lookup that can take seconds.
  const lat = rawLat == null ? null : Number(rawLat.toFixed(4));
  const lon = rawLon == null ? null : Number(rawLon.toFixed(4));
  const key = lat != null && lon != null ? `${lat},${lon}` : '';
  const [res, setRes] = useState<Tagged<NearbyObstacles>>({ key: '', data: null, error: false });

  useEffect(() => {
    if (lat == null || lon == null) return;
    const ctrl = new AbortController();
    const k = `${lat},${lon}`;
    countryCodeAt(lat, lon)
      .then(async (cc) => {
        const r = await fetch(
          `/api/openaip-points?kind=obstacles&lat=${lat}&lon=${lon}&radiusKm=${OBSTACLE_RADIUS_KM}${cc ? `&country=${cc}` : ''}`,
          { signal: ctrl.signal },
        );
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const d = await r.json() as PointsResponse;
        setRes({ key: k, data: { items: d.features.map((f) => f.properties), source: d.source, withCopy: !!d.withCopy, country: cc }, error: false });
      })
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setRes({ key: k, data: null, error: true });
      });
    return () => ctrl.abort();
  }, [lat, lon]);

  const current = res.key === key && key !== '';
  return {
    loading: key !== '' && !current,
    error: current && res.error,
    summary: current ? res.data : null,
  };
}

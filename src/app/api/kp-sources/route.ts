// /api/kp-sources — Multi-source real-time geomagnetic Kp comparison.
// Queries 3 independent official endpoints in parallel (5-min server cache):
//   1. NOAA SWPC 1-min real-time estimated Kp
//   2. GFZ Potsdam planetary Kp (international standard reference)
//   3. NOAA SWPC 3-hour observed & forecast Kp (with NOAA G-scale)
// Never invents readings: failed sources return available: false.
import { NextResponse } from 'next/server';

export interface KpSourceReading {
  id: 'noaa-1m' | 'gfz-kp' | 'noaa-3h';
  label: string;
  cadence: string;
  kp: number | null;
  time: string | null;
  scale: string | null;
  available: boolean;
}

export interface KpMultiSourcePayload {
  fetchedAt: string;
  consensusKp: number | null;
  spread: number | null;
  sources: KpSourceReading[];
}

const CACHE_TTL_MS = 5 * 60 * 1000;
let cached: { at: number; data: KpMultiSourcePayload } | null = null;

async function fetchNoaa1m(): Promise<KpSourceReading> {
  const base: KpSourceReading = {
    id: 'noaa-1m',
    label: 'Tiempo real (1 min)',
    cadence: 'Estimado minuto a minuto',
    kp: null,
    time: null,
    scale: null,
    available: false,
  };
  try {
    const res = await fetch('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json', {
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!res.ok) return base;
    const arr = (await res.json()) as Array<{ time_tag?: string; estimated_kp?: number; kp_index?: number }>;
    const last = Array.isArray(arr) && arr.length ? arr[arr.length - 1] : null;
    const val = typeof last?.estimated_kp === 'number' ? last.estimated_kp : typeof last?.kp_index === 'number' ? last.kp_index : null;
    if (val === null || !Number.isFinite(val)) return base;
    return { ...base, kp: Math.round(val * 10) / 10, time: last?.time_tag ? `${last.time_tag}Z` : null, available: true };
  } catch {
    return base;
  }
}

async function fetchGfz(): Promise<KpSourceReading> {
  const base: KpSourceReading = {
    id: 'gfz-kp',
    label: 'Referencia planetaria (3 h)',
    cadence: 'Red global de magnetómetros',
    kp: null,
    time: null,
    scale: null,
    available: false,
  };
  try {
    const now = new Date();
    const start = new Date(now.getTime() - 24 * 3600 * 1000).toISOString().slice(0, 19) + 'Z';
    const end = new Date(now.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 19) + 'Z';
    const url = `https://kp.gfz-potsdam.de/app/json/?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&index=Kp`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), cache: 'no-store' });
    if (!res.ok) return base;
    const d = (await res.json()) as { Kp?: number[]; datetime?: string[] };
    const kps = d?.Kp;
    const dts = d?.datetime;
    if (!Array.isArray(kps) || !kps.length) return base;
    for (let i = kps.length - 1; i >= 0; i--) {
      const val = kps[i];
      if (typeof val === 'number' && Number.isFinite(val)) {
        return { ...base, kp: Math.round(val * 10) / 10, time: dts?.[i] ?? null, available: true };
      }
    }
    return base;
  } catch {
    return base;
  }
}

async function fetchNoaa3h(): Promise<KpSourceReading> {
  const base: KpSourceReading = {
    id: 'noaa-3h',
    label: 'Bloque oficial (3 h)',
    cadence: 'Índice sinóptico y escala G',
    kp: null,
    time: null,
    scale: null,
    available: false,
  };
  try {
    const res = await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json', {
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!res.ok) return base;
    const raw = (await res.json()) as Array<{ time_tag?: string; kp?: number | string; observed?: string; noaa_scale?: string | null } | string[]>;
    if (!Array.isArray(raw) || !raw.length) return base;

    let picked: { kp: number; time: string | null; scale: string | null } | null = null;
    for (const row of raw) {
      if (Array.isArray(row)) {
        if (row[0] === 'time_tag') continue;
        const obs = row[2];
        if (obs === 'observed' || obs === 'estimated') {
          const val = parseFloat(row[1]);
          if (Number.isFinite(val)) picked = { kp: Math.round(val * 10) / 10, time: row[0] ? `${row[0].replace(' ', 'T')}Z` : null, scale: row[3] || null };
        }
      } else if (row && typeof row === 'object') {
        if (row.observed === 'observed' || row.observed === 'estimated') {
          const val = typeof row.kp === 'number' ? row.kp : parseFloat(String(row.kp ?? ''));
          if (Number.isFinite(val)) {
            picked = {
              kp: Math.round(val * 10) / 10,
              time: row.time_tag ? `${row.time_tag.replace(' ', 'T')}Z` : null,
              scale: row.noaa_scale ?? null,
            };
          }
        }
      }
    }
    if (!picked) return base;
    return { ...base, ...picked, available: true };
  } catch {
    return base;
  }
}

export async function GET() {
  const now = Date.now();
  if (cached && now - cached.at < CACHE_TTL_MS) {
    return NextResponse.json(cached.data, { headers: { 'Cache-Control': 'public, max-age=300' } });
  }

  const sources = await Promise.all([fetchNoaa1m(), fetchGfz(), fetchNoaa3h()]);
  const vals = sources.map((s) => s.kp).filter((v): v is number => v !== null);
  const consensusKp = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
  const spread = vals.length >= 2 ? Math.round((Math.max(...vals) - Math.min(...vals)) * 10) / 10 : null;

  const data: KpMultiSourcePayload = {
    fetchedAt: new Date(now).toISOString(),
    consensusKp,
    spread,
    sources,
  };
  cached = { at: now, data };
  return NextResponse.json(data, { headers: { 'Cache-Control': 'public, max-age=300' } });
}

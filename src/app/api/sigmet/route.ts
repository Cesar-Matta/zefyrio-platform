// SIGMET/AIRMET API Route — Proxies AWC (Aviation Weather Center)
// Sources (free, no auth required):
//   - https://aviationweather.gov/api/data/isigmet   → international SIGMETs (all FIRs worldwide)
//   - https://aviationweather.gov/api/data/airsigmet → US domestic SIGMETs / AIRMETs
//
// Both feeds are fetched whole and cached for 10 minutes. Each request is then
// filtered by the caller's location, so one user's result is never served to another.

import { NextRequest, NextResponse } from 'next/server';

const CACHE_TTL = 10 * 60 * 1000;
const SEARCH_RADIUS_DEG = 3; // ~330 km around the requested point
const MAX_ITEMS = 30;

const ISIGMET_URL = 'https://aviationweather.gov/api/data/isigmet?format=json';
const AIRSIGMET_URL = 'https://aviationweather.gov/api/data/airsigmet?format=json';

type LatLon = { lat: number; lon: number };

interface SigmetItem {
  airSigmetId: number;
  icaoId: string;
  firName?: string;
  airSigmetType: string; // 'SIGMET' | 'AIRMET' | 'CWA'
  hazard: string;        // 'TS' | 'TURB' | 'ICE' | 'VA' | 'TC' | 'MTW' | 'IFR' | 'CONVECTIVE' ...
  severity: string;      // 'SEV' | 'MOD' | 'EMBD' | 'OBSC' ...
  altitudeLo: number;    // feet MSL
  altitudeHi: number;    // feet MSL
  rawAirSigmet: string;
  validTimeFrom: string; // ISO 8601
  validTimeTo: string;   // ISO 8601
  coords: LatLon[];
}

interface SigmetResponse {
  items: SigmetItem[];
  source: 'live' | 'cache' | 'error';
  fetchedAt: number;
}

type FeedCache = { items: SigmetItem[]; ts: number };
const feedCache: { intl: FeedCache | null; us: FeedCache | null } = { intl: null, us: null };

// AWC returns times as unix seconds (sometimes as ISO strings). Always hand ISO to the client.
function toIso(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value < 1e12 ? value * 1000 : value).toISOString();
  }
  if (typeof value === 'string' && value) {
    const n = Number(value);
    if (Number.isFinite(n) && value.trim() !== '') return toIso(n);
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }
  return '';
}

function toNumber(value: unknown, fallback: number): number {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

// coords may be a flat list of points (AREA/LINE) or a list of polygons (AREAS).
function flattenCoords(raw: unknown): LatLon[] {
  if (!Array.isArray(raw)) return [];
  const out: LatLon[] = [];
  for (const entry of raw) {
    if (Array.isArray(entry)) {
      out.push(...flattenCoords(entry));
    } else if (entry && typeof entry === 'object') {
      const lat = toNumber((entry as Record<string, unknown>).lat, NaN);
      const lon = toNumber((entry as Record<string, unknown>).lon, NaN);
      if (Number.isFinite(lat) && Number.isFinite(lon)) out.push({ lat, lon });
    }
  }
  return out;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function normalizeIntl(item: any, idx: number): SigmetItem {
  const qualifier = String(item.qualifier ?? '');
  return {
    airSigmetId: toNumber(item.seriesId, idx),
    icaoId: String(item.firId ?? item.icaoId ?? ''),
    firName: item.firName ? String(item.firName) : undefined,
    airSigmetType: 'SIGMET',
    hazard: String(item.hazard ?? 'UNKNOWN'),
    severity: qualifier.length <= 5 ? qualifier : '',
    altitudeLo: toNumber(item.base, 0),
    altitudeHi: toNumber(item.top, 0),
    rawAirSigmet: String(item.rawSigmet ?? ''),
    validTimeFrom: toIso(item.validTimeFrom),
    validTimeTo: toIso(item.validTimeTo),
    coords: flattenCoords(item.coords),
  };
}

function normalizeUs(item: any, idx: number): SigmetItem {
  const severity = item.severity;
  return {
    airSigmetId: toNumber(item.airSigmetId, idx),
    icaoId: String(item.icaoId ?? ''),
    airSigmetType: String(item.airSigmetType ?? 'SIGMET'),
    hazard: String(item.hazard ?? 'UNKNOWN'),
    severity: typeof severity === 'string' ? severity : '',
    altitudeLo: toNumber(item.altitudeLow1 ?? item.altitudeLo, 0),
    altitudeHi: toNumber(item.altitudeHi1 ?? item.altitudeHi, 0),
    rawAirSigmet: String(item.rawAirSigmet ?? ''),
    validTimeFrom: toIso(item.validTimeFrom),
    validTimeTo: toIso(item.validTimeTo),
    coords: flattenCoords(item.coords),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function loadFeed(
  key: 'intl' | 'us',
  url: string,
  normalize: (item: unknown, idx: number) => SigmetItem,
): Promise<{ items: SigmetItem[]; fresh: boolean }> {
  const cached = feedCache[key];
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return { items: cached.items, fresh: false };
  }
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`AWC ${key} responded ${res.status}`);
    const raw = await res.json();
    const items = (Array.isArray(raw) ? raw : []).map(normalize);
    feedCache[key] = { items, ts: Date.now() };
    return { items, fresh: true };
  } catch (err) {
    console.error(`[SIGMET API] ${key}`, err);
    if (cached) return { items: cached.items, fresh: false }; // stale but better than nothing
    throw err;
  }
}

// Keep a SIGMET when its area overlaps a box around the requested point.
function isNear(item: SigmetItem, lat: number, lon: number): boolean {
  if (item.coords.length === 0) return false;
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  for (const p of item.coords) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon);
    maxLon = Math.max(maxLon, p.lon);
  }
  const r = SEARCH_RADIUS_DEG;
  return maxLat >= lat - r && minLat <= lat + r && maxLon >= lon - r && minLon <= lon + r;
}

function isActive(item: SigmetItem, now: number): boolean {
  if (!item.validTimeTo) return true;
  return new Date(item.validTimeTo).getTime() > now;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const latParam = parseFloat(searchParams.get('lat') ?? '');
  const lonParam = parseFloat(searchParams.get('lon') ?? '');
  const lat = Number.isFinite(latParam) ? latParam : 37;
  const lon = Number.isFinite(lonParam) ? lonParam : -96;

  const results = await Promise.allSettled([
    loadFeed('intl', ISIGMET_URL, normalizeIntl),
    loadFeed('us', AIRSIGMET_URL, normalizeUs),
  ]);

  const ok = results.filter(
    (r): r is PromiseFulfilledResult<{ items: SigmetItem[]; fresh: boolean }> => r.status === 'fulfilled',
  );

  if (ok.length === 0) {
    return NextResponse.json(
      { items: [], source: 'error', fetchedAt: Date.now(), error: 'AWC no disponible' },
      { status: 200 }, // 200 so client handles gracefully
    );
  }

  const now = Date.now();
  const seen = new Set<string>();
  const items: SigmetItem[] = [];
  for (const { value } of ok) {
    for (const item of value.items) {
      if (!isActive(item, now) || !isNear(item, lat, lon)) continue;
      // AWC lists some SIGMETs twice (observed + forecast position); keep one per bulletin
      const key = item.rawAirSigmet || `${item.icaoId}-${item.airSigmetId}-${item.hazard}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
      if (items.length >= MAX_ITEMS) break;
    }
  }

  const response: SigmetResponse = {
    items,
    source: ok.every(r => r.value.fresh) ? 'live' : 'cache',
    fetchedAt: now,
  };
  return NextResponse.json(response);
}

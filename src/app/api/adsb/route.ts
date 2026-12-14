// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — ADS-B Proxy v5.0
//
// Sources (queried in parallel, results merged):
//   1. ADSB.lol         — global community, free, weak in Central America
//   2. adsb.fi          — community, free, no key, good LatAm coverage
//                         (1 req/s per IP, non-commercial use)
//   3. Airplanes.live   — only if AIRPLANES_LIVE_API_KEY is set (now needs a key)
//   4. AviationStack    — only if AVIATIONSTACK_API_KEY is set
//   5. OpenSky Network  — classic fallback, EU/US focus
//
// A source that answers OK with zero aircraft counts as a success, so
// "no traffic" and "every source failed" are reported differently.
// The response carries `sources` with the status of each one.
// ═══════════════════════════════════════════════════════════════════
import { NextRequest, NextResponse } from 'next/server';
import { normalizeReadsb, type ReadsbAircraft, type NormalizedAircraft } from '@/lib/adsb/readsb';

// ─── Cache config ──────────────────────────────────────────────────

/** Fields this route reads from an AviationStack flight. */
interface AviationStackLive {
  latitude?: number | null; longitude?: number | null; is_ground?: boolean;
  altitude?: number | null; speed_horizontal?: number | null; speed_vertical?: number | null; direction?: number | null;
}
interface AviationStackFlight {
  live?: AviationStackLive | null;
  aircraft?: { icao24?: string; registration?: string; iata?: string } | null;
  flight?: { icao?: string; iata?: string } | null;
  airline?: { country_name?: string } | null;
}

const CACHE_TTL_MS      = 15_000;
const BACKOFF_TTL_MS    = 60_000;
const MAX_CACHE_ENTRIES = 50;

// ─── Types ─────────────────────────────────────────────────────────

interface AdsbPayload {
  aircraft: NormalizedAircraft[];
  count: number;
  time: number;
  bbox: { minLat: number; minLon: number; maxLat: number; maxLon: number };
  source: string;
  sources?: Record<string, SourceStatus>;
  stale?: boolean;
  rateLimited?: boolean;
}

/** ok = answered (maybe with 0 aircraft); skipped = not configured / not queried */
type SourceStatus = 'ok' | 'skipped' | 'backoff' | 'timeout' | 'error' | `http_${number}`;
interface SourceResult { name: string; status: SourceStatus; aircraft: NormalizedAircraft[] | null; }

const USER_AGENT = 'Zefyrio/1.0 (+https://zefyrio.vercel.app)';

interface CacheEntry {
  data: AdsbPayload;
  timestamp: number;
}

const bboxCache = new Map<string, CacheEntry>();
let adsbLolBackoffUntil    = 0;
let openSkyBackoffUntil    = 0;
let airTrafficBackoffUntil = 0;
let adsbFiBackoffUntil     = 0;
let aviationStackBackoffUntil = 0;

// AviationStack free plan: 100 req/month.
// Only call for LatAm where other sources have poor coverage.
// Cache 2h globally — ≤12 calls/day only when user is in LatAm = well within quota.
const AVIATIONSTACK_CACHE_MS = 2 * 60 * 60 * 1000; // 2 hours
let aviationStackCache: { aircraft: NormalizedAircraft[]; fetchedAt: number } | null = null;

// ─── Helpers ───────────────────────────────────────────────────────

/** Returns true if the bbox center is within Latin America */
function isLatam(minLat: number, minLon: number, maxLat: number, maxLon: number): boolean {
  const centerLat = (minLat + maxLat) / 2;
  const centerLon = (minLon + maxLon) / 2;
  return centerLat >= -60 && centerLat <= 35 && centerLon >= -120 && centerLon <= -30;
}

function pruneCache() {
  if (bboxCache.size <= MAX_CACHE_ENTRIES) return;
  const oldest = [...bboxCache.entries()]
    .sort((a, b) => a[1].timestamp - b[1].timestamp)
    .slice(0, bboxCache.size - MAX_CACHE_ENTRIES);
  oldest.forEach(([k]) => bboxCache.delete(k));
}

function normalizeBbox(raw: string): string {
  return raw.split(',').map(v => parseFloat(v).toFixed(1)).join(',');
}

function bboxToCenterRadius(minLat: number, minLon: number, maxLat: number, maxLon: number) {
  const centerLat = (minLat + maxLat) / 2;
  const centerLon = (minLon + maxLon) / 2;
  const dLat = (maxLat - minLat) / 2;
  const dLon = (maxLon - minLon) / 2;
  const a = Math.sin((dLat * Math.PI / 180) / 2) ** 2
          + Math.cos(centerLat * Math.PI / 180) * Math.cos(maxLat * Math.PI / 180)
          * Math.sin((dLon * Math.PI / 180) / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distNm = 3440.065 * c;
  return { centerLat, centerLon, radiusNm: Math.min(Math.ceil(distNm), 250) };
}

/** Merge multiple source results, deduplicate by icao24, prefer richer data */
function mergeAircraft(results: SourceResult[]): { aircraft: NormalizedAircraft[]; sourceNames: string[] } {
  const map = new Map<string, NormalizedAircraft>();
  const sourceNames: string[] = [];

  results.forEach(({ name, status, aircraft: list }) => {
    if (status !== 'ok' || !list) return;
    sourceNames.push(name);
    list.forEach(ac => {
      const key = ac.icao24.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, ac);
      } else {
        // Merge: prefer non-null / richer values
        map.set(key, {
          ...existing,
          registration:  ac.registration  ?? existing.registration,
          aircraftType:  ac.aircraftType   ?? existing.aircraftType,
          callsign:      ac.callsign !== ac.icao24 ? ac.callsign : existing.callsign,
          originCountry: ac.originCountry || existing.originCountry,
          velocity:      ac.velocity       ?? existing.velocity,
          trueTrack:     ac.trueTrack      ?? existing.trueTrack,
          baroAltitude:  ac.baroAltitude   ?? existing.baroAltitude,
          squawk:        ac.squawk         ?? existing.squawk,
        });
      }
    });
  });

  return { aircraft: [...map.values()], sourceNames };
}

function errorStatus(err: unknown): SourceStatus {
  const name = (err as { name?: string })?.name;
  return name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'error';
}

// ─── Sources 1-3: readsb-format APIs (ADSB.lol, adsb.fi, Airplanes.live) ──

async function fetchReadsb(
  name: string,
  url: string,
  backoff: { get: () => number; set: (until: number) => void },
  extraHeaders: Record<string, string> = {},
): Promise<SourceResult> {
  const now = Date.now();
  if (now < backoff.get()) return { name, status: 'backoff', aircraft: null };
  try {
    const response = await fetch(url, {
      headers: { 'Accept': 'application/json', 'User-Agent': USER_AGENT, ...extraHeaders },
      signal: AbortSignal.timeout(8_000),
      cache: 'no-store',
    });
    if (response.status === 429) { backoff.set(now + BACKOFF_TTL_MS); return { name, status: 'http_429', aircraft: null }; }
    if (!response.ok) return { name, status: `http_${response.status}`, aircraft: null };
    const raw = await response.json() as { ac?: ReadsbAircraft[]; aircraft?: ReadsbAircraft[] };
    return { name, status: 'ok', aircraft: normalizeReadsb(raw) };
  } catch (err) {
    console.warn(`[ADS-B] ${name} failed:`, err);
    return { name, status: errorStatus(err), aircraft: null };
  }
}

function fetchFromAdsbLol(lat: number, lon: number, nm: number) {
  return fetchReadsb('adsb.lol',
    `https://api.adsb.lol/v2/lat/${lat.toFixed(4)}/lon/${lon.toFixed(4)}/dist/${nm}`,
    { get: () => adsbLolBackoffUntil, set: v => { adsbLolBackoffUntil = v; } });
}

function fetchFromAdsbFi(lat: number, lon: number, nm: number) {
  return fetchReadsb('adsb.fi',
    `https://opendata.adsb.fi/api/v2/lat/${lat.toFixed(4)}/lon/${lon.toFixed(4)}/dist/${nm}`,
    { get: () => adsbFiBackoffUntil, set: v => { adsbFiBackoffUntil = v; } });
}

async function fetchFromAirplanesLive(lat: number, lon: number, nm: number): Promise<SourceResult> {
  // Airplanes.live now answers "Missing or invalid API key" without a key.
  const key = process.env.AIRPLANES_LIVE_API_KEY;
  if (!key) return { name: 'airplanes.live', status: 'skipped', aircraft: null };
  return fetchReadsb('airplanes.live',
    `https://api.airplanes.live/v2/point/${lat.toFixed(4)}/${lon.toFixed(4)}/${nm}`,
    { get: () => airTrafficBackoffUntil, set: v => { airTrafficBackoffUntil = v; } },
    { 'api-auth': key });
}

// ─── Source 3: AviationStack ───────────────────────────────────────

async function fetchFromAviationStack(minLat: number, minLon: number, maxLat: number, maxLon: number): Promise<SourceResult> {
  const name = 'aviationstack';
  const now = Date.now();
  if (now < aviationStackBackoffUntil) return { name, status: 'backoff', aircraft: null };
  const apiKey = process.env.AVIATIONSTACK_API_KEY;
  if (!apiKey) return { name, status: 'skipped', aircraft: null };

  // Return cached global data filtered to bbox — avoids burning quota on every map move
  if (aviationStackCache && (now - aviationStackCache.fetchedAt) < AVIATIONSTACK_CACHE_MS) {
    return { name, status: 'ok', aircraft: aviationStackCache.aircraft.filter(a =>
      a.lat >= minLat && a.lat <= maxLat && a.lon >= minLon && a.lon <= maxLon
    ) };
  }

  try {
    console.log('[ADS-B] AviationStack — making API call (cached 2h)');
    // Free plan only supports HTTP and returns up to 100 global flights
    const url = `http://api.aviationstack.com/v1/flights?access_key=${apiKey}&limit=100&flight_status=active`;
    const response = await fetch(url, { headers: { 'Accept': 'application/json' }, signal: AbortSignal.timeout(10_000) });
    if (response.status === 429) { aviationStackBackoffUntil = now + BACKOFF_TTL_MS; return { name, status: 'http_429', aircraft: null }; }
    if (!response.ok) { console.warn(`[ADS-B] AviationStack ${response.status}`); return { name, status: `http_${response.status}`, aircraft: null }; }

    const raw = await response.json() as { data?: AviationStackFlight[] };
    const flights = raw.data ?? [];

    const allAircraft: NormalizedAircraft[] = flights
      .filter((f): f is AviationStackFlight & { live: AviationStackLive & { latitude: number; longitude: number } } => {
        const live = f.live;
        return !!live && typeof live.latitude === 'number' && typeof live.longitude === 'number' && !live.is_ground;
      })
      .map((f) => ({
        icao24: (f.aircraft?.icao24 ?? f.flight?.icao ?? '').toLowerCase(),
        callsign: f.flight?.icao ?? f.flight?.iata ?? '',
        originCountry: f.airline?.country_name ?? '',
        lat: f.live.latitude, lon: f.live.longitude,
        baroAltitude: f.live.altitude ?? null,
        geoAltitude: null, onGround: false,
        velocity: f.live.speed_horizontal != null ? f.live.speed_horizontal / 3.6 : null,
        trueTrack: f.live.direction ?? null, verticalRate: f.live.speed_vertical ?? null,
        squawk: null, category: null,
        registration: f.aircraft?.registration ?? null,
        aircraftType: f.aircraft?.iata ?? null,
      }))
      .filter((a: NormalizedAircraft) => a.icao24);

    // Store globally with timestamp
    aviationStackCache = { aircraft: allAircraft, fetchedAt: now };

    return { name, status: 'ok', aircraft: allAircraft.filter(a =>
      a.lat >= minLat && a.lat <= maxLat && a.lon >= minLon && a.lon <= maxLon
    ) };
  } catch (err) {
    console.error('[ADS-B] AviationStack error:', err);
    return { name, status: errorStatus(err), aircraft: null };
  }
}

// ─── Source 4: OpenSky ─────────────────────────────────────────────

type OpenSkyState = [
  string, string | null, string, string | null, number,
  number | null, number | null, number | null, boolean,
  number | null, number | null, number | null, unknown,
  number | null, string | null, boolean, number, number,
];

async function fetchFromOpenSky(minLat: number, minLon: number, maxLat: number, maxLon: number): Promise<SourceResult> {
  const name = 'opensky';
  const now = Date.now();
  if (now < openSkyBackoffUntil) return { name, status: 'backoff', aircraft: null };
  try {
    const url = `https://opensky-network.org/api/states/all?lamin=${minLat}&lomin=${minLon}&lamax=${maxLat}&lomax=${maxLon}`;
    const response = await fetch(url, { headers: { 'Accept': 'application/json', 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(10_000), cache: 'no-store' });
    if (response.status === 429) { openSkyBackoffUntil = now + BACKOFF_TTL_MS; return { name, status: 'http_429', aircraft: null }; }
    if (!response.ok) return { name, status: `http_${response.status}`, aircraft: null };
    const raw = await response.json();
    const states: OpenSkyState[] = raw.states ?? [];
    const aircraft = states
      .filter(s => s[5] != null && s[6] != null && !s[8])
      .map(s => ({
        icao24: s[0], callsign: (s[1] ?? '').trim() || s[0], originCountry: s[2],
        lat: s[6] as number, lon: s[5] as number,
        baroAltitude: s[7], geoAltitude: s[13], onGround: s[8],
        velocity: s[9], trueTrack: s[10], verticalRate: s[11], squawk: s[14],
        category: s[17], registration: null, aircraftType: null,
      }));
    return { name, status: 'ok', aircraft };
  } catch (err) {
    return { name, status: errorStatus(err), aircraft: null };
  }
}

// ─── Main Handler ──────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawBbox = searchParams.get('bbox');

  if (!rawBbox) {
    return NextResponse.json({ error: 'bbox required. Format: minLat,minLon,maxLat,maxLon' }, { status: 400 });
  }

  const parts = rawBbox.split(',').map(Number);
  if (parts.length !== 4 || parts.some(isNaN)) {
    return NextResponse.json({ error: 'Invalid bbox' }, { status: 400 });
  }

  const [minLat, minLon, maxLat, maxLon] = parts;
  const cacheKey = normalizeBbox(rawBbox);
  const now = Date.now();

  // ─── Cache check ─────────────────────────────────────────────────
  const cached = bboxCache.get(cacheKey);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({ ...cached.data, source: 'cache' }, {
      headers: { 'X-Cache': 'HIT', 'X-Cache-Age': `${Math.floor((now - cached.timestamp) / 1000)}s`, 'Cache-Control': 'public, max-age=15' },
    });
  }

  // ─── Fetch ALL sources in parallel ───────────────────────────────
  const { centerLat, centerLon, radiusNm } = bboxToCenterRadius(minLat, minLon, maxLat, maxLon);

  // AviationStack solo se consulta si el usuario está en LatAm (donde las otras fuentes son débiles)
  const inLatam = isLatam(minLat, minLon, maxLat, maxLon);

  const results = await Promise.all([
    fetchFromAdsbLol(centerLat, centerLon, radiusNm),
    fetchFromAdsbFi(centerLat, centerLon, radiusNm),
    fetchFromAirplanesLive(centerLat, centerLon, radiusNm),
    inLatam
      ? fetchFromAviationStack(minLat, minLon, maxLat, maxLon)
      : Promise.resolve<SourceResult>({ name: 'aviationstack', status: 'skipped', aircraft: null }),
    fetchFromOpenSky(minLat, minLon, maxLat, maxLon),
  ]);
  const sources = Object.fromEntries(results.map(r => [r.name, r.status])) as Record<string, SourceStatus>;

  // ─── Merge results ───────────────────────────────────────────────
  // Keep only aircraft that are really inside the requested box: the
  // radius-based sources return a circle that is larger than the box.
  const merged = mergeAircraft(results);
  const aircraft = merged.aircraft.filter(a =>
    a.lat >= minLat - 0.5 && a.lat <= maxLat + 0.5 && a.lon >= minLon - 0.5 && a.lon <= maxLon + 0.5);
  const { sourceNames } = merged;

  if (sourceNames.length === 0) {
    console.warn('[ADS-B] every source failed', sources);
    if (cached) {
      return NextResponse.json({ ...cached.data, stale: true, rateLimited: true, sources }, {
        headers: { 'X-Cache': 'STALE', 'Retry-After': '60' },
      });
    }
    return NextResponse.json({
      error: 'Todas las fuentes ADS-B no disponibles. Reintentando pronto.',
      aircraft: [], count: 0, source: 'none', rateLimited: true, sources,
    }, { status: 503 });
  }

  const source = sourceNames.join('+') || 'empty';
  const payload: AdsbPayload = {
    aircraft,
    count: aircraft.length,
    time: Math.floor(now / 1000),
    bbox: { minLat, minLon, maxLat, maxLon },
    source,
    sources,
  };

  bboxCache.set(cacheKey, { data: payload, timestamp: now });
  pruneCache();

  return NextResponse.json(payload, {
    headers: { 'X-Cache': 'MISS', 'X-Source': source, 'Cache-Control': 'public, max-age=15' },
  });
}

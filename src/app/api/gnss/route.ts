import { NextResponse } from 'next/server';
import { parseTle, visibleByHour, type Sat } from '@/lib/gnss';

// Satellites in view per hour for the next 24 hours. Orbits come from
// CelesTrak's public GNSS list; GNSS orbits drift slowly, so 6 h is plenty.
const TLE_URL = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=gnss&FORMAT=tle';
const TTL_MS = 6 * 3_600_000;
let cache: { at: number; sats: Sat[] } | null = null;

async function loadSats(): Promise<Sat[] | null> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.sats;
  try {
    const res = await fetch(TLE_URL, {
      headers: { 'User-Agent': 'ZefyrioApp/1.0' },
      // Not in Next's data cache: a 200 error page would stick for hours.
      // The module cache above keeps the good list instead.
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return cache?.sats ?? null;
    const sats = parseTle(await res.text());
    // CelesTrak answers some errors with a 200 text page: keep the old list.
    if (sats.length < 40) return cache?.sats ?? null;
    cache = { at: Date.now(), sats };
    return sats;
  } catch {
    return cache?.sats ?? null;
  }
}

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const lat = Number(p.get('lat'));
  const lon = Number(p.get('lon'));
  const mask = Number(p.get('mask') ?? 5);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180
    || !Number.isFinite(mask) || mask < 0 || mask > 45) {
    return NextResponse.json({ error: 'bad_params' }, { status: 400 });
  }
  const sats = await loadSats();
  if (!sats) {
    return NextResponse.json({ hours: [], error: 'unavailable' }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const start = new Date();
  start.setUTCMinutes(0, 0, 0);
  const hours = visibleByHour(sats, lat, lon, mask, start, 24);
  return NextResponse.json(
    { hours, mask, source: 'CelesTrak' },
    { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=600' } },
  );
}

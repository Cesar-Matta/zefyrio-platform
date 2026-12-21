import { NextResponse } from 'next/server';
import { validPoint, type MissionPoint, type MissionWind } from '@/lib/missionPlanner';

const numeric = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  let points: MissionPoint[];
  try { points = JSON.parse(params.get('points') ?? 'null'); } catch { return NextResponse.json({ error: 'Invalid points' }, { status: 400 }); }
  const height = Number(params.get('height'));
  if (!Array.isArray(points) || points.length < 1 || points.length > 24 || points.some(p => !validPoint(p)) || ![10, 80, 120].includes(height)) {
    return NextResponse.json({ error: 'Invalid points or height' }, { status: 400 });
  }
  const speed = `wind_speed_${height}m`, direction = `wind_direction_${height}m`;
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: points.map(p => p.lat.toFixed(4)).join(','), longitude: points.map(p => p.lon.toFixed(4)).join(','),
    hourly: `${speed},${direction},wind_gusts_10m`, wind_speed_unit: 'kmh', timezone: 'GMT', timeformat: 'unixtime', forecast_hours: '2',
  }).toString();
  try {
    const response = await fetch(url, { next: { revalidate: 300 }, signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`Weather HTTP ${response.status}`);
    const body: unknown = await response.json();
    const rows = Array.isArray(body) ? body : [body];
    const now = Date.now();
    const samples: (MissionWind | null)[] = points.map((_, i) => {
      const row = rows[i] as { hourly?: Record<string, unknown[]>; hourly_units?: Record<string, string> } | undefined;
      const h = row?.hourly;
      if (!h || !Array.isArray(h.time) || row?.hourly_units?.[speed] !== 'km/h' || row?.hourly_units?.[direction] !== '°') return null;
      let index = -1;
      h.time.forEach((t, j) => { if (numeric(t) && t * 1000 <= now && now - t * 1000 <= 90 * 60_000 && (index < 0 || Number(t) > Number(h.time[index]))) index = j; });
      const v = h[speed]?.[index], d = h[direction]?.[index], g = h.wind_gusts_10m?.[index];
      if (index < 0 || !numeric(v) || v < 0 || v > 400 || !numeric(d) || d < 0 || d > 360) return null;
      return { speedKmh: v, directionDeg: d, gustKmh: numeric(g) && g >= 0 ? g : null, time: Number(h.time[index]) * 1000 };
    });
    return NextResponse.json({ samples, heightM: height, source: 'Open-Meteo', fetchedAt: now }, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
  } catch {
    return NextResponse.json({ samples: points.map(() => null), error: 'Wind unavailable' }, { status: 503 });
  }
}

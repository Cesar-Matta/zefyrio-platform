// /api/weather — server-side weather with real backup sources.
// The app first asks Open-Meteo from the browser. When that fails (for
// example a per-connection daily limit), it asks here: Open-Meteo again from
// the server, then MET Norway, then the nearest METAR (a real airport
// observation). METAR also fills what MET Norway lacks (visibility, gusts).
// Nothing is invented: a value no source gives stays null.
import { NextRequest, NextResponse } from 'next/server';
import { openMeteoUrl, parseOpenMeteo, parseMetNo, type WeatherNow } from '@/lib/weather/sources';
import { metarUrl, nearestMetar, fillFromMetar, weatherFromMetar, metarLabel } from '@/lib/weather/metar';
import { fetchMilitaryReports, mergeSimfac, simfacInBox } from '@/lib/weather/simfac';

// MET Norway asks every client to identify itself with a site or contact.
const MET_NO_UA = 'Zefyrio/1.0 https://zefyrio.vercel.app';

async function getJson(url: string, init: RequestInit & { next?: { revalidate: number } }, ms: number) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { ...init, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') ?? '');
  const lon = parseFloat(searchParams.get('lon') ?? '');
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return NextResponse.json({ weather: null, error: 'lat/lon inválidos' }, { status: 400 });
  }
  // Round to ~1 km so nearby requests share the cache.
  const la = Math.round(lat * 100) / 100;
  const lo = Math.round(lon * 100) / 100;
  const tried: Record<string, string> = {};

  let weather: WeatherNow | null = null;
  try {
    weather = parseOpenMeteo(await getJson(openMeteoUrl(la, lo), { next: { revalidate: 600 } }, 6000));
    tried['Open-Meteo'] = weather ? 'ok' : 'malformed';
  } catch (e) {
    tried['Open-Meteo'] = e instanceof Error ? e.message : 'error';
  }

  if (!weather) {
    try {
      const url = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${la}&lon=${lo}`;
      weather = parseMetNo(await getJson(url, { headers: { 'User-Agent': MET_NO_UA }, next: { revalidate: 600 } }, 6000));
      tried['MET Norway'] = weather ? 'ok' : 'malformed';
    } catch (e) {
      tried['MET Norway'] = e instanceof Error ? e.message : 'error';
    }
  }

  // Third source: the nearest METAR, for gaps or for the whole reading.
  const hasGaps = (x: WeatherNow) =>
    x.gustKmh === null || x.visM === null || x.dewC === null || x.cloudPct === null || x.precipMm === null;
  if (!weather || hasGaps(weather)) {
    try {
      const bbox = `${lat - 1},${lon - 1},${lat + 1},${lon + 1}`;
      const [awc, military] = await Promise.all([
        getJson(metarUrl(lat, lon), { next: { revalidate: 300 } }, 6000).catch(() => []),
        simfacInBox(bbox) ? fetchMilitaryReports(bbox) : Promise.resolve([]),
      ]);
      const obs = nearestMetar(mergeSimfac(Array.isArray(awc) ? awc : [], military, bbox), lat, lon);
      if (obs) {
        tried['METAR'] = metarLabel(obs);
        weather = weather ? fillFromMetar(weather, obs) : weatherFromMetar(obs);
      } else {
        tried['METAR'] = 'ninguna estación cerca con reporte reciente';
      }
    } catch (e) {
      tried['METAR'] = e instanceof Error ? e.message : 'error';
    }
  }

  return NextResponse.json(
    { weather, sources: tried },
    { headers: { 'Cache-Control': weather ? 'public, s-maxage=300' : 'no-store' } },
  );
}

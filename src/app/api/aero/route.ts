import { NextResponse } from 'next/server';
import { cloudsFromRaw, flightCategory } from '@/lib/weather/metar';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = searchParams.get('lat');
  const lon = searchParams.get('lon');
  const bboxParam = searchParams.get('bbox');

  if (!bboxParam && (!lat || !lon)) {
    return NextResponse.json({ error: 'Faltan coordenadas o el BoundingBox de visualización' }, { status: 400 });
  }

  let finalBbox = bboxParam;

  if (finalBbox) {
    // Expand tight zoom boxes to at least ±1.5° so nearby reporting airports still appear.
    const parts = finalBbox.split(',').map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      const [s, w, n, e] = parts;
      const cLat = (s + n) / 2;
      const cLon = (w + e) / 2;
      const halfLat = Math.max((n - s) / 2, 1.5);
      const halfLon = Math.max((e - w) / 2, 1.5);
      finalBbox = `${(cLat - halfLat).toFixed(2)},${(cLon - halfLon).toFixed(2)},${(cLat + halfLat).toFixed(2)},${(cLon + halfLon).toFixed(2)}`;
    }
  } else {
    // AWC (Aviation Weather Center) actualizó sus endpoints. En vez de "radialdistance", pide un "Bounding Box" (BBOX).
    // ±1.5° (~90 NM) around the pilot. ±0.5° left many places in Central
    // America with no reporting station at all.
    const latNum = parseFloat(lat!);
    const lonNum = parseFloat(lon!);
    const R = 1.5;

    const minLon = (lonNum - R).toFixed(2);
    const minLat = (latNum - R).toFixed(2);
    const maxLon = (lonNum + R).toFixed(2);
    const maxLat = (latNum + R).toFixed(2);
    
    // ¡CUIDADO! AviationWeather.gov usa [minLat, minLon, maxLat, maxLon] a diferencia del estándar GIS (Lon,Lat).
    finalBbox = `${minLat},${minLon},${maxLat},${maxLon}`;
  }

  const fetchJsonSafe = async (url: string): Promise<unknown[]> => {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': 'Zefyrio/1.0 (https://zefyrio.nodyt.com)' },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) return [];
      const text = await r.text();
      if (!text.trim()) return [];
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  try {
    let metarAll = (await fetchJsonSafe(
      `https://aviationweather.gov/api/data/metar?bbox=${finalBbox}&format=json&hours=3`,
    )) as Array<{ icaoId?: string; obsTime?: number }>;

    // ZEF-03: If a point query returned 0 stations within ±1.5°, widen once to ±2.5° so
    // airports like SKBO are always found consistently between the Flight card and the Map.
    if (metarAll.length === 0 && !bboxParam && lat && lon) {
      const latNum = parseFloat(lat);
      const lonNum = parseFloat(lon);
      const wideBbox = `${(latNum - 2.5).toFixed(2)},${(lonNum - 2.5).toFixed(2)},${(latNum + 2.5).toFixed(2)},${(lonNum + 2.5).toFixed(2)}`;
      metarAll = (await fetchJsonSafe(
        `https://aviationweather.gov/api/data/metar?bbox=${wideBbox}&format=json&hours=3`,
      )) as Array<{ icaoId?: string; obsTime?: number }>;
    }

    // hours=3 can return multiple reports per station: keep only the newest one.
    const metarData = [...metarAll]
      .sort((a, b) => (b.obsTime ?? 0) - (a.obsTime ?? 0))
      .filter((m, i, arr) => arr.findIndex(x => x.icaoId === m.icaoId) === i)
      // Same names for every screen: flight category and cloud layers are
      // filled from the report itself when AWC leaves them out.
      .map((m: Record<string, unknown>) => {
        const raw = typeof m.rawOb === 'string' ? m.rawOb : '';
        const clouds = Array.isArray(m.clouds) && m.clouds.length ? m.clouds : (cloudsFromRaw(raw) ?? m.clouds);
        return { ...m, clouds, fltcat: flightCategory({ ...m, clouds }) ?? undefined };
      });

    // Fetch TAF independently so a TAF hiccup never wipes out METAR data.
    const tafData = await fetchJsonSafe(
      `https://aviationweather.gov/api/data/taf?bbox=${finalBbox}&format=json`,
    );

    return NextResponse.json({
      metar: metarData,
      taf: tafData,
      notams: [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

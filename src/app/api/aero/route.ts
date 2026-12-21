import { NextResponse } from 'next/server';
import { cloudsFromRaw, flightCategory } from '@/lib/weather/metar';
import { fetchSimfac, fetchMilitaryReports, mergeSimfac, SIMFAC_STATIONS, simfacInBox } from '@/lib/weather/simfac';
import { decodeNoaaFile, recentReportTime } from '@/lib/weather/rawMetar';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const icaoParam = (searchParams.get('icao') ?? searchParams.get('ids') ?? '').trim().toUpperCase();
  const lat = searchParams.get('lat');
  const lon = searchParams.get('lon');
  const bboxParam = searchParams.get('bbox');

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

  const fetchTextSafe = async (url: string): Promise<string | null> => {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': 'Zefyrio/1.0 (https://zefyrio.nodyt.com)' },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) return null;
      const text = (await r.text()).trim();
      return text || null;
    } catch {
      return null;
    }
  };

  // Direct single-station ICAO lookup (primary: FAA/NOAA AviationWeather,
  // backup #1: NOAA TGFTP raw file, backup #2: nearest reporting METAR station for military bases/aerodromes)
  if (icaoParam) {
    if (!/^[A-Z0-9]{3,5}$/.test(icaoParam)) {
      return NextResponse.json({ error: 'Código ICAO inválido' }, { status: 400 });
    }
    const station = SIMFAC_STATIONS.find(s => s.icaoId === icaoParam);
    const [awcMetar, awcTaf, simfac] = await Promise.all([
      fetchJsonSafe(`https://aviationweather.gov/api/data/metar?ids=${encodeURIComponent(icaoParam)}&format=json&hours=3`),
      fetchJsonSafe(`https://aviationweather.gov/api/data/taf?ids=${encodeURIComponent(icaoParam)}&format=json`),
      station ? fetchSimfac() : Promise.resolve([]),
    ]);

    const primary = simfac.find(s => s.icaoId === icaoParam);
    let metarList: Array<Record<string, unknown>> = (primary ? [primary] : awcMetar as Array<Record<string, unknown>>)
      .filter(m => m.icaoId === icaoParam && recentReportTime(Number(m.obsTime) * 1000))
      .sort((a, b) => Number(b.obsTime ?? 0) - Number(a.obsTime ?? 0))
      .slice(0, 1)
      .map((m) => {
        const raw = typeof m.rawOb === 'string' ? m.rawOb : '';
        const clouds = Array.isArray(m.clouds) && m.clouds.length ? m.clouds : (cloudsFromRaw(raw) ?? m.clouds);
        return { ...m, source: m.source ?? 'AviationWeather', clouds, fltcat: flightCategory({ ...m, clouds }) ?? undefined };
      });

    // Backup #1: NOAA TGFTP raw station METAR if AviationWeather JSON returned empty
    if (metarList.length === 0) {
      const rawTxt = await fetchTextSafe(`https://tgftp.nws.noaa.gov/data/observations/metar/stations/${encodeURIComponent(icaoParam)}.TXT`);
      if (rawTxt) {
        const decoded = decodeNoaaFile(rawTxt, station ?? { icaoId: icaoParam });
        if (decoded) metarList = [decoded];
      }
    }

    let tafList = awcTaf as Array<Record<string, unknown>>;
    if (tafList.length === 0) {
      const rawTafTxt = await fetchTextSafe(`https://tgftp.nws.noaa.gov/data/forecasts/taf/stations/${encodeURIComponent(icaoParam)}.TXT`);
      if (rawTafTxt) {
        const lines = rawTafTxt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const rawTAF = lines.length > 1 ? lines.slice(1).join(' ') : rawTafTxt;
        tafList = [{ icaoId: icaoParam, rawTAF }];
      }
    }

    // Backup #2: For military bases & non-METAR aerodromes (e.g. SKPQ), find nearest reporting METAR station
    const latNum = lat ? parseFloat(lat) : NaN;
    const lonNum = lon ? parseFloat(lon) : NaN;
    if (metarList.length === 0 && Number.isFinite(latNum) && Number.isFinite(lonNum)) {
      const haversineKm = (aLat: number, aLon: number, bLat: number, bLon: number) => {
        const R = 6371;
        const dLat = ((bLat - aLat) * Math.PI) / 180;
        const dLon = ((bLon - aLon) * Math.PI) / 180;
        const s1 = Math.sin(dLat / 2);
        const s2 = Math.sin(dLon / 2);
        const h = s1 * s1 + Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * s2 * s2;
        return Math.round(2 * R * Math.asin(Math.sqrt(h)));
      };

      let nearby: Array<Record<string, unknown>> = [];
      for (const radiusDeg of [1.5, 2.8]) {
        const nb = `${(latNum - radiusDeg).toFixed(2)},${(lonNum - radiusDeg).toFixed(2)},${(latNum + radiusDeg).toFixed(2)},${(lonNum + radiusDeg).toFixed(2)}`;
        const awcNearby = (await fetchJsonSafe(`https://aviationweather.gov/api/data/metar?bbox=${nb}&format=json&hours=3`)) as Array<Record<string, unknown>>;
        nearby = mergeSimfac(awcNearby, simfac, nb) as Array<Record<string, unknown>>;
        nearby = nearby.filter(m => recentReportTime(Number(m.obsTime) * 1000));
        if (nearby.length > 0) break;
      }

      if (nearby.length > 0) {
        // Deduplicate by newest per station, then pick closest
        const newestByIcao = new Map<string, Record<string, unknown>>();
        for (const m of nearby.sort((a, b) => Number(b.obsTime ?? 0) - Number(a.obsTime ?? 0))) {
          const id = typeof m.icaoId === 'string' ? m.icaoId : '';
          if (id && !newestByIcao.has(id)) newestByIcao.set(id, m);
        }
        let best: { m: Record<string, unknown>; distKm: number } | null = null;
        for (const m of newestByIcao.values()) {
          const mLat = Number(m.lat), mLon = Number(m.lon);
          if (!Number.isFinite(mLat) || !Number.isFinite(mLon)) continue;
          const distKm = haversineKm(latNum, lonNum, mLat, mLon);
          if (!best || distKm < best.distKm) best = { m, distKm };
        }
        if (best) {
          const raw = typeof best.m.rawOb === 'string' ? best.m.rawOb : '';
          const clouds = Array.isArray(best.m.clouds) && best.m.clouds.length ? best.m.clouds : (cloudsFromRaw(raw) ?? best.m.clouds);
          const stationIcao = String(best.m.icaoId ?? '');
          metarList = [{
            ...best.m,
            clouds,
            fltcat: flightCategory({ ...best.m, clouds }) ?? undefined,
            nearbyStationIcao: stationIcao,
            nearbyDistanceKm: best.distKm,
          }];
          if (tafList.length === 0 && stationIcao) {
            tafList = (await fetchJsonSafe(`https://aviationweather.gov/api/data/taf?ids=${encodeURIComponent(stationIcao)}&format=json`)) as Array<Record<string, unknown>>;
          }
        }
      }
    }

    return NextResponse.json({ metar: metarList, taf: tafList, notams: [] });
  }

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

  try {
    const [awcReports, simfac] = await Promise.all([
      fetchJsonSafe(`https://aviationweather.gov/api/data/metar?bbox=${finalBbox}&format=json&hours=3`),
      simfacInBox(finalBbox) ? fetchMilitaryReports(finalBbox) : Promise.resolve([]),
    ]);
    let metarAll = mergeSimfac(awcReports as Array<{ icaoId?: string; obsTime?: number }>, simfac, finalBbox);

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
      .filter(m => recentReportTime(Number(m.obsTime) * 1000))
      .sort((a, b) => (b.obsTime ?? 0) - (a.obsTime ?? 0))
      .filter((m, i, arr) => arr.findIndex(x => x.icaoId === m.icaoId) === i)
      // Same names for every screen: flight category and cloud layers are
      // filled from the report itself when AWC leaves them out.
      .map((m: Record<string, unknown>) => {
        const raw = typeof m.rawOb === 'string' ? m.rawOb : '';
        const clouds = Array.isArray(m.clouds) && m.clouds.length ? m.clouds : (cloudsFromRaw(raw) ?? m.clouds);
        return { ...m, source: m.source ?? 'AviationWeather', clouds, fltcat: flightCategory({ ...m, clouds }) ?? undefined };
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

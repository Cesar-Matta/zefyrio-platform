// Proxy to aviationweather.gov airport endpoint — avoids browser CORS.
// GET /api/airport?icao=SKBO  →  { icaoId, name, lat, lon, ... }
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { normalizeRunways, type SourceRunway } from '@/lib/airportRunways';
import militaryDirectory from '../../../../public/data/co-military-airports.json';

/** Fields read from public/data/co_airports.geojson. */
interface LocalAirport {
  properties?: { icaoCode?: string; name?: string; elevation?: { value?: number }; country?: string; runways?: SourceRunway[]; military?: boolean };
  geometry?: { coordinates?: number[] };
}

interface AwcRunway {
  id?: string;
  dimension?: string;
  surface?: string;
  alignment?: number;
}

export async function GET(req: NextRequest) {
  const icao = req.nextUrl.searchParams.get('icao')?.toUpperCase().trim();
  if (!icao || !/^[A-Z0-9]{3,4}$/.test(icao)) {
    return NextResponse.json({ error: 'Invalid ICAO code' }, { status: 400 });
  }
  const military = (militaryDirectory.airports as Record<string, { name: string; lat: number; lon: number; elevationM: number; military: boolean; runways: SourceRunway[] }>)[icao];
  if (military) {
    return NextResponse.json({
      icao, name: military.name, lat: military.lat, lon: military.lon, elevation: military.elevationM,
      country: 'CO', military: true, runways: normalizeRunways(military.runways),
      runwaySource: 'OurAirports', runwaySourceDate: militaryDirectory.metadata.retrievedAt,
    });
  }

  let airport: {
    icaoId?: string;
    name?: string;
    lat?: number;
    lon?: number;
    elev?: number;
    country?: string;
    runways?: AwcRunway[];
  } | null = null;

  try {
    const res = await fetch(
      `https://aviationweather.gov/api/data/airport?ids=${icao}&format=json`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(7000) }
    );
    if (res.ok) {
      const text = await res.text();
      const data = text ? JSON.parse(text) : [];
      if (Array.isArray(data) && data.length > 0) {
        airport = data[0];
      }
    }
  } catch (err) {
    console.error("AWC Airport API failed:", err);
  }

  let local: LocalAirport | undefined;
  // The local directory also fills missing runways, even when AWC knows the airport.
  {
    try {
      const geojsonPath = path.join(process.cwd(), 'public', 'data', 'co_airports.geojson');
      const fileData = fs.readFileSync(geojsonPath, 'utf8');
      const parsed = JSON.parse(fileData);
      const feature = (parsed.features as LocalAirport[]).find((f) => f.properties?.icaoCode?.toUpperCase() === icao);
      local = feature;
      if ((!Number.isFinite(airport?.lat) || !Number.isFinite(airport?.lon)) && feature?.properties && feature.geometry?.coordinates) {
        airport = {
          icaoId: feature.properties.icaoCode,
          name: feature.properties.name,
          lat: feature.geometry.coordinates[1],
          lon: feature.geometry.coordinates[0],
          elev: feature.properties.elevation?.value,
          country: feature.properties.country
        };
      }
    } catch (err) {
      console.error("Local GeoJSON fallback failed:", err);
    }
  }

  if (!Number.isFinite(airport?.lat) || !Number.isFinite(airport?.lon)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const awcRunways = Array.isArray(airport!.runways)
    ? airport!.runways
        .filter((r) => typeof r?.id === 'string' && r.id.trim().length > 0)
        .map((r) => ({
          designator: String(r.id).trim(),
          trueHeading: typeof r.alignment === 'number' && Number.isFinite(r.alignment) ? r.alignment : undefined,
        }))
    : [];

  const runways = normalizeRunways(awcRunways.length ? awcRunways : local?.properties?.runways ?? []);
  return NextResponse.json({
    icao: airport!.icaoId || icao,
    name: airport!.name || icao,
    lat: airport!.lat,
    lon: airport!.lon,
    elevation: airport!.elev,
    country: airport!.country,
    military: local?.properties?.military ?? null,
    runways,
    runwaySource: awcRunways.length ? 'AviationWeather' : 'OpenAIP (local)',
  });
}

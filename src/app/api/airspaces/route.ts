// Airspaces API — Live OpenAIP connection for global map rendering.
// OpenAIP is asked for the zones of the map's country (see openaipCountry.ts:
// searches by area are blocked) and only those touching the visible area are kept.
// When OpenAIP fails: FAA (USA) or the local Colombia file, plus the zones of
// the official AIPs we have loaded (each one keeps its authority and AIRAC date).
import { NextRequest, NextResponse } from "next/server";
import fs from 'fs/promises';
import path from 'path';
import type { AirspaceFeature } from '@/lib/types/api';
import { normalizeAirspaceProps } from '@/lib/openaip';
import { fetchOpenAipCountry } from '@/lib/openaipCountry';
import { loadAerodromeZones, loadAllAipFeatures, loadExtraDroneZones, loadRunwayCorridors } from '@/lib/aipBackup';
import { fetchAerocivil } from '@/lib/aerocivil';

// 'zoom' past 3° because the viewer caps answers at 2000 zones per layer;
// 'unavailable' so the map can say the official zones are missing.
async function getAerocivil(south: string, west: string, north: string, east: string) {
  const box = { s: parseFloat(south), w: parseFloat(west), n: parseFloat(north), e: parseFloat(east) };
  const span = Math.max(box.n - box.s, box.e - box.w);
  // Zoomed far out the no-fly list passes the server's 2000-zone cap.
  if (!(span > 0) || span > 3) return 'zoom' as const;
  const ac = await fetchAerocivil(box, Math.max(0.00005, span / 3000));
  if (!ac.ok) return 'unavailable' as const;
  return ac.zones.map((z) => ({
    type: 'Feature',
    properties: {
      _id: `ac-${z.code}-${z.name}`,
      name: z.name,
      type: z.code,
      typeLabel: z.kindLabel,
      ...(z.military ? { activity: 'MIL' } : {}),
      aerocivil: { lower: z.lower, upper: z.upper, remarks: z.remarks, editedAt: ac.editedAt },
    },
    geometry: z.geometry,
  }));
}


/** Fields read from the FAA airspace layers (class airspace and special use). */
interface FaaFeature {
  properties: { CLASS?: string; NAME?: string; IDENT?: string; TYPE_CODE?: string; LOWER_VAL?: number; UPPER_VAL?: number };
  geometry: unknown;
}
async function getLocalFallback(south: string, west: string, north: string, east: string) {
  try {
    const filePath = path.join(process.cwd(), 'public', 'data', 'co_asp.geojson');
    const raw = await fs.readFile(filePath, 'utf-8');
    const geojson = JSON.parse(raw) as { features: AirspaceFeature[] };

    const s = parseFloat(south); const w = parseFloat(west);
    const n = parseFloat(north); const e = parseFloat(east);
    const PAD = 0.5;
    
    const features = geojson.features.filter((f) => {
      if (!f.geometry) return false;
      const ring: number[][] =
        f.geometry.type === 'Polygon'      ? (f.geometry.coordinates[0] as number[][]) ?? [] :
        f.geometry.type === 'MultiPolygon' ? ((f.geometry.coordinates[0] as number[][][])?.[0]) ?? [] : [];
      return ring.some(([lon, lat]) =>
        lat >= s - PAD && lat <= n + PAD &&
        lon >= w - PAD && lon <= e + PAD
      );
    }).map(f => ({ ...f, properties: normalizeAirspaceProps(f.properties as unknown as Record<string, unknown>) }));
    return { type: "FeatureCollection", features, total: features.length, source: "local-colombia" };
  } catch (err) {
    console.error(err);
    return { type: "FeatureCollection", features: [], error: "Local fallback failed." };
  }
}

/** True when a Polygon or MultiPolygon bounding box intersects the visible area (plus a margin). */
function touchesBox(geometry: unknown, south: string, west: string, north: string, east: string, pad = 0.5): boolean {
  const g = geometry as { type?: string; coordinates?: unknown } | null;
  if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) return false;
  const s = parseFloat(south); const w = parseFloat(west);
  const n = parseFloat(north); const e = parseFloat(east);
  const rings: number[][][] =
    g.type === 'Polygon'
      ? [((g.coordinates as number[][][])?.[0]) ?? []]
      : ((g.coordinates as number[][][][]) ?? []).map((p) => p?.[0] ?? []);
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  for (const ring of rings) {
    for (const [lon, lat] of ring) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    }
  }
  if (!Number.isFinite(minLat)) return false;
  return maxLat >= s - pad && minLat <= n + pad && maxLon >= w - pad && minLon <= e + pad;
}

async function getDroneZonesInBox(south: string, west: string, north: string, east: string) {
  const [ads, extra, runways] = await Promise.all([loadAerodromeZones(), loadExtraDroneZones(), loadRunwayCorridors()]);
  const span = Math.max(parseFloat(north) - parseFloat(south), parseFloat(east) - parseFloat(west));
  const all = [...(ads ?? []), ...(extra ?? []), ...runways];
  return all
    .filter((f) => {
      const t = f.properties?.type;
      const isSmallSensitive = t === 135;
      // Sensitive site circles (~100 m) are invisible sub-pixel dots when zoomed out past ~2.5°.
      if (isSmallSensitive && span > 2.5) return false;
      // Minor private aerodromes (131) & heliports (132) are sub-pixel when viewing an entire country (> 5°).
      if ((t === 131 || t === 132) && span > 5) return false;
      return touchesBox(f.geometry, south, west, north, east, isSmallSensitive ? 0.15 : 0.5);
    })
    .map(f => ({ ...f, properties: normalizeAirspaceProps(f.properties as unknown as Record<string, unknown>) }));
}

/** Official AIP zones that touch the visible map area. */
async function getAipInBox(south: string, west: string, north: string, east: string) {
  const all = await loadAllAipFeatures();
  return all.filter((f) => touchesBox(f.geometry, south, west, north, east)).map(f => ({ ...f, properties: normalizeAirspaceProps(f.properties as unknown as Record<string, unknown>) }));
}

async function getFAAAirspaces(south: string, west: string, north: string, east: string) {
  try {
    const geom = encodeURIComponent(JSON.stringify({
      xmin: parseFloat(west),
      ymin: parseFloat(south),
      xmax: parseFloat(east),
      ymax: parseFloat(north),
      spatialReference: { wkid: 4326 }
    }));
    
    const baseUrl = 'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services';
    // Shapes simplified to ~50 m and without class E: the full answer for a big
    // city weighs several MB and did not arrive in time, so nothing was drawn.
    const params = `f=geojson&geometryType=esriGeometryEnvelope&geometry=${geom}&inSR=4326&outSR=4326&maxAllowableOffset=0.0005&geometryPrecision=5`;
    const controlled = encodeURIComponent("CLASS IN ('B','C','D')");
    const query = (url: string) => fetch(url, { signal: AbortSignal.timeout(12_000), cache: 'no-store' }).catch(() => null);

    const [classRes, suaRes] = await Promise.all([
      query(`${baseUrl}/Class_Airspace/FeatureServer/0/query?${params}&where=${controlled}&outFields=NAME,IDENT,CLASS,LOWER_VAL,UPPER_VAL`),
      query(`${baseUrl}/Special_Use_Airspace/FeatureServer/0/query?${params}&where=1%3D1&outFields=NAME,TYPE_CODE,LOWER_VAL,UPPER_VAL`),
    ]);
    
    let features: AirspaceFeature[] = [];
    
    if (classRes && classRes.ok) {
      const classData = await classRes.json();
      if (classData.features) {
        const mapped = (classData.features as FaaFeature[]).map((f) => {
          let t = '';
          let c = '';
          if (f.properties.CLASS === 'B' || f.properties.CLASS === 'C') t = 'TMA';
          else if (f.properties.CLASS === 'D') t = 'CTR';
          else if (f.properties.CLASS === 'E') c = 'E';
          
          return {
            type: 'Feature',
            properties: {
              name: f.properties.NAME || f.properties.IDENT,
              type: t,
              icaoClass: c,
              lowerLimit: { value: f.properties.LOWER_VAL || 0 },
              upperLimit: { value: f.properties.UPPER_VAL || 0 }
            },
            geometry: f.geometry
          };
        });
        // FAA layers use text labels for type and class; the map reads both forms.
        features = [...features, ...(mapped as unknown as AirspaceFeature[])];
      }
    }
    
    if (suaRes && suaRes.ok) {
      const suaData = await suaRes.json();
      if (suaData.features) {
        const mapped = (suaData.features as FaaFeature[]).map((f) => {
          let t = '';
          const tc = f.properties.TYPE_CODE;
          if (tc === 'R') t = 'R';
          else if (tc === 'P') t = 'P';
          else if (tc === 'D' || tc === 'W' || tc === 'A') t = 'D';
          else if (tc === 'MOA') t = 'SUA';
          
          return {
            type: 'Feature',
            properties: {
              name: f.properties.NAME,
              type: t,
              lowerLimit: { value: f.properties.LOWER_VAL || 0 },
              upperLimit: { value: f.properties.UPPER_VAL || 0 }
            },
            geometry: f.geometry
          };
        });
        // FAA layers use text labels for type and class; the map reads both forms.
        features = [...features, ...(mapped as unknown as AirspaceFeature[])];
      }
    }
    
    return features.length > 0 ? { type: "FeatureCollection", features, total: features.length, source: "faa" } : null;
  } catch (err) {
    console.error("FAA API fallback failed:", err);
    return null;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const south = searchParams.get("south") ?? "-5";
  const west  = searchParams.get("west")  ?? "-80";
  const north = searchParams.get("north") ?? "15";
  const east  = searchParams.get("east")  ?? "-65";

  // ISO code of the map centre's country, sent by the map.
  const country = searchParams.get("country");

  // Started now so it runs alongside OpenAIP; awaited where it is used.
  const acPromise = country === 'CO' ? getAerocivil(south, west, north, east) : Promise.resolve(null);
  // Not tied to `country`: near a border the map shows both sides.
  const adPromise = getDroneZonesInBox(south, west, north, east);

  // `openaip` tells us (and anyone checking the response) why a fallback was used.
  const tryFallback = async (openaip: string) => {
    const [faa, aip] = await Promise.all([
      getFAAAirspaces(south, west, north, east),
      getAipInBox(south, west, north, east),
    ]);
    const base = faa ?? (country === 'CO' ? await getLocalFallback(south, west, north, east) : { type: 'FeatureCollection', features: [], total: 0, source: 'unavailable' });
    const ac = await acPromise;
    const aerocivil = Array.isArray(ac) ? ac : null;
    // With the Aerocivil's zones, drop the old local file's R/D/P copies.
    const baseFeatures = (base.features as AirspaceFeature[])
      .filter((f) => !aerocivil || !['R', 'D', 'P'].includes(String(f.properties?.type)));
    const droneZones = await adPromise;
    const features = [...(aerocivil ?? []), ...droneZones, ...aip, ...baseFeatures];
    const source = base.source !== 'unavailable'
      ? base.source
      : aerocivil
        ? 'aerocivil'
        : (aip.length > 0 || droneZones.length > 0)
          ? 'aip-oficial'
          : 'unavailable';
    return NextResponse.json({ ...base, source, features, total: features.length, aipZones: aip.length, openaip, aerocivil: aerocivil ? aerocivil.length : null, aerocivilError: typeof ac === 'string' ? ac : undefined });
  };

  try {
    const live = await fetchOpenAipCountry(country);
    if (live.status !== 'ok') {
      if (live.status.startsWith('http_') || live.status === 'error') {
        console.warn(`OpenAIP ${live.status} for country ${country}. Using FAA/Local fallback.`);
      }
      return await tryFallback(live.status);
    }

    // Colombia (Aerocivil) and countries with official ENR 5.1 AIPs (HN, MX):
    // official prohibited, restricted and danger areas replace OpenAIP's copies;
    // OpenAIP still gives CTR, TMA and the rest.
    const [ac, aipZones] = await Promise.all([
      acPromise,
      getAipInBox(south, west, north, east),
    ]);
    const aerocivil = Array.isArray(ac) ? ac : null;
    const hasOfficialRdp = Boolean(aerocivil) || aipZones.length > 0;
    const features = live.items
      .filter((item) => touchesBox(item.geometry, south, west, north, east))
      .filter((item) => !hasOfficialRdp || ![1, 2, 3].includes((item as { type?: number }).type ?? -1))
      .map((item) => ({
        type: "Feature",
        properties: normalizeAirspaceProps({
          _id: item._id,
          name: item.name,
          type: item.type,
          icaoClass: item.icaoClass,
          activity: item.activity,
          upperLimit: item.upperLimit,
          lowerLimit: item.lowerLimit
        }),
        geometry: item.geometry
      }));

    const all = [...(aerocivil ?? []), ...(await adPromise), ...aipZones, ...features];
    return NextResponse.json({ type: "FeatureCollection", features: all, total: all.length, aipZones: aipZones.length, source: aerocivil ? "aerocivil+openaip" : aipZones.length > 0 ? "aip+openaip" : "openaip", openaip: "ok", aerocivil: aerocivil ? aerocivil.length : null, aerocivilError: typeof ac === 'string' ? ac : undefined });
  } catch (err) {
    console.error("Airspaces API error:", err);
    return await tryFallback("error");
  }
}

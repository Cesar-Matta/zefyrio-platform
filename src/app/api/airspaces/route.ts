// Airspaces API — Live OpenAIP connection for global map rendering.
// When OpenAIP fails: FAA (USA) or the local Colombia file, plus the zones of
// the official AIPs we have loaded (each one keeps its authority and AIRAC date).
import { NextRequest, NextResponse } from "next/server";
import fs from 'fs/promises';
import path from 'path';
import type { AirspaceFeature } from '@/lib/types/api';
import { normalizeAirspaceProps } from '@/lib/openaip';
import { loadAllAipFeatures } from '@/lib/aipBackup';


/** Fields read from the FAA airspace layers (class airspace and special use). */
interface FaaFeature {
  properties: { CLASS?: string; NAME?: string; IDENT?: string; TYPE_CODE?: string; LOWER_VAL?: number; UPPER_VAL?: number };
  geometry: unknown;
}
/** Fields read from an OpenAIP airspace item. */
interface OpenAipItem {
  _id?: string; name?: string; type?: number; icaoClass?: number; activity?: number;
  upperLimit?: unknown; lowerLimit?: unknown; geometry?: unknown;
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

/** Official AIP zones that touch the visible map area. */
async function getAipInBox(south: string, west: string, north: string, east: string) {
  const s = parseFloat(south); const w = parseFloat(west);
  const n = parseFloat(north); const e = parseFloat(east);
  const PAD = 0.5;
  const all = await loadAllAipFeatures();
  return all.filter((f) => {
    if (!f.geometry || f.geometry.type !== 'Polygon') return false;
    const ring = (f.geometry.coordinates[0] as number[][]) ?? [];
    return ring.some(([lon, lat]) => lat >= s - PAD && lat <= n + PAD && lon >= w - PAD && lon <= e + PAD);
  }).map(f => ({ ...f, properties: normalizeAirspaceProps(f.properties as unknown as Record<string, unknown>) }));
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
    const params = `f=geojson&geometryType=esriGeometryEnvelope&geometry=${geom}&inSR=4326&outSR=4326&outFields=*`;
    
    const [classRes, suaRes] = await Promise.all([
      fetch(`${baseUrl}/Class_Airspace/FeatureServer/0/query?${params}`).catch(() => null),
      fetch(`${baseUrl}/Special_Use_Airspace/FeatureServer/0/query?${params}`).catch(() => null)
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

  const bbox = `${west},${south},${east},${north}`;
  const apiKey = process.env.OPENAIP_API_KEY;

  // `openaip` tells us (and anyone checking the response) why a fallback was used.
  const tryFallback = async (openaip: string) => {
    const [faa, aip] = await Promise.all([
      getFAAAirspaces(south, west, north, east),
      getAipInBox(south, west, north, east),
    ]);
    const base = faa ?? await getLocalFallback(south, west, north, east);
    const features = [...aip, ...(base.features as AirspaceFeature[])];
    return NextResponse.json({ ...base, features, total: features.length, aipZones: aip.length, openaip });
  };

  if (!apiKey) {
    console.warn("OPENAIP_API_KEY is not defined. Using FAA/Local fallback.");
    return await tryFallback("no_key");
  }

  try {
    // OpenAIP v2 reads the key from `x-openaip-api-key`; the old
    // `x-openaip-client-id` header is kept for older accounts.
    const url = `https://api.core.openaip.net/api/airspaces?bbox=${bbox}&limit=1000`;
    const response = await fetch(url, {
      headers: {
        'x-openaip-api-key': apiKey,
        'x-openaip-client-id': apiKey,
        'Accept': 'application/json'
      },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      console.warn(`OpenAIP API error: ${response.status} ${response.statusText}. Using FAA/Local fallback.`);
      return await tryFallback(`http_${response.status}`);
    }

    const data = await response.json();
    const features = ((data.items as OpenAipItem[] | undefined) || [])
      .filter((item) => item?.geometry)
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

    return NextResponse.json({ type: "FeatureCollection", features, total: features.length, source: "openaip", openaip: "ok" });
  } catch (err) {
    console.error("Airspaces API error:", err);
    return await tryFallback("error");
  }
}

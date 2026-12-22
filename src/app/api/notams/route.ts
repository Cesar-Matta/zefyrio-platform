// NOTAMs API Route
//   1) Real operational NOTAMs from the FAA NOTAM API (when credentials are
//      configured) — covers Colombian ICAO stations (SK..).
//   2) Fallback: nearby restricted/danger/prohibited airspaces from OpenAIP,
//      so the widget still shows real restrictions before the FAA key is set.
//   3) When OpenAIP is not available: the official AIP (ENR 5.1) of the
//      pilot's country, with its authority and AIRAC date (see aipBackup.ts),
//      plus the older local Colombia file.
import { NextRequest, NextResponse } from "next/server";
import fs from 'fs/promises';
import path from 'path';
import type { AirspaceFeature, GeoPolygon, NotamItem } from '@/lib/types/api';
import { AIP_COUNTRIES, aipSourceFor, distanceToZoneNm, formatAirac, loadAerodromeZones, loadAllAipFeatures, loadExtraDroneZones } from '@/lib/aipBackup';
import { EDGE_NM, aipFloorAtGround, openAipFloorAtGround } from '@/lib/airspaceDecision';
import { fetchOpenAipCountry } from '@/lib/openaipCountry';
import { AC, AEROCIVIL_VIEWER, boxAround, fetchAerocivil, type AerocivilZone } from '@/lib/aerocivil';
import type { AipBackupInfo } from '@/lib/airac';

// Haversine distance in nautical miles
function getDistanceNm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3440.065;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function extractFirstRing(geom: GeoPolygon | null | undefined): number[][] {
  if (!geom) return [];
  if (geom.type === 'Polygon') return (geom.coordinates[0] as number[][]) ?? [];
  if (geom.type === 'MultiPolygon') return ((geom.coordinates[0] as number[][][])?.[0]) ?? [];
  return [];
}

function getCentroid(geom: GeoPolygon | null | undefined): [number, number] | null {
  try {
    const coords = extractFirstRing(geom);
    if (coords.length === 0) return null;
    let sumLon = 0, sumLat = 0;
    for (const [lon, lat] of coords) { sumLon += lon; sumLat += lat; }
    return [sumLat / coords.length, sumLon / coords.length];
  } catch {
    return null;
  }
}

// Real distance to the zone: 0 when the point is inside it, otherwise the
// distance to its edge. (The centre of a big zone can be far away while the
// pilot is standing inside it.)
function zoneDistanceNm(geom: GeoPolygon | null | undefined, lat: number, lon: number): number | null {
  const d = distanceToZoneNm(geom, lat, lon);
  if (d !== null) return d;
  const c = getCentroid(geom);
  return c ? getDistanceNm(lat, lon, c[0], c[1]) : null;
}

// ─── Official FAA ArcGIS Airspace (Class B/C/D + Special Use P/R/D/W/A) ─────
// Free, authoritative, commercial-safe US airspace source (no API key needed).
interface FaaArcGisFeature {
  properties?: {
    CLASS?: string;
    NAME?: string;
    IDENT?: string;
    TYPE_CODE?: string;
    LOWER_VAL?: number | string | null;
    UPPER_VAL?: number | string | null;
  };
  geometry?: GeoPolygon | null;
}

async function fetchFaaArcGisZones(lat: number, lon: number, radiusNm: number): Promise<AirspaceFeature[] | null> {
  try {
    const degLat = Math.max(0.25, radiusNm / 60);
    const degLon = degLat / Math.max(0.25, Math.cos((lat * Math.PI) / 180));
    const geom = encodeURIComponent(JSON.stringify({
      xmin: lon - degLon,
      ymin: lat - degLat,
      xmax: lon + degLon,
      ymax: lat + degLat,
      spatialReference: { wkid: 4326 },
    }));
    const baseUrl = 'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services';
    const params = `f=geojson&geometryType=esriGeometryEnvelope&geometry=${geom}&inSR=4326&outSR=4326&geometryPrecision=5`;
    // Each layer has its own fields: asking the special-use layer for CLASS made
    // it answer an error, so restricted and prohibited areas were never read.
    // Class E is never a drone limit here and made the answer several MB.
    const classQuery = `&where=${encodeURIComponent("CLASS IN ('B','C','D')")}&outFields=CLASS,NAME,IDENT,LOWER_VAL,UPPER_VAL`;
    const suaQuery = '&where=1%3D1&outFields=NAME,TYPE_CODE,LOWER_VAL,UPPER_VAL';

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6500);
    const [classRes, suaRes] = await Promise.all([
      fetch(`${baseUrl}/Class_Airspace/FeatureServer/0/query?${params}${classQuery}`, { signal: ctrl.signal }).catch(() => null),
      fetch(`${baseUrl}/Special_Use_Airspace/FeatureServer/0/query?${params}${suaQuery}`, { signal: ctrl.signal }).catch(() => null),
    ]);
    // Both lists or none: with only one, a restricted zone could be missing
    // from an answer marked as verified.
    if (!classRes?.ok || !suaRes?.ok) { clearTimeout(timer); return null; }
    const [classJson, suaJson] = await Promise.all([
      classRes.json() as Promise<{ features?: FaaArcGisFeature[] }>,
      suaRes.json() as Promise<{ features?: FaaArcGisFeature[] }>,
    ]);
    clearTimeout(timer);
    // ArcGIS answers errors with status 200 and no feature list.
    if (!Array.isArray(classJson.features) || !Array.isArray(suaJson.features)) return null;

    const out: AirspaceFeature[] = [];
    const parseFeet = (v: unknown): number | undefined => {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      if (typeof v === 'string') {
        const n = parseFloat(v);
        if (Number.isFinite(n)) return n;
      }
      return undefined;
    };

    {
      for (const f of classJson.features) {
        const cls = f.properties?.CLASS;
        const type = cls === 'B' || cls === 'C' ? 7 : cls === 'D' ? 4 : null;
        if (!type || !f.geometry) continue;
        const lowerVal = parseFeet(f.properties?.LOWER_VAL);
        out.push({
          type: 'Feature',
          properties: {
            name: f.properties?.NAME || f.properties?.IDENT || `Class ${cls}`,
            type,
            country: 'US',
            lowerLimit: lowerVal !== undefined ? { value: lowerVal, unit: 1, referenceDatum: 0 } : undefined,
          } as AirspaceFeature['properties'],
          geometry: f.geometry,
        });
      }
    }

    {
      for (const f of suaJson.features) {
        const tc = f.properties?.TYPE_CODE;
        const type = tc === 'P' ? 3 : tc === 'R' ? 1 : (tc === 'D' || tc === 'W' || tc === 'A') ? 2 : null;
        if (!type || !f.geometry) continue;
        const lowerVal = parseFeet(f.properties?.LOWER_VAL);
        out.push({
          type: 'Feature',
          properties: {
            name: f.properties?.NAME || f.properties?.IDENT || `SUA ${tc}`,
            type,
            country: 'US',
            lowerLimit: lowerVal !== undefined ? { value: lowerVal, unit: 1, referenceDatum: 0 } : undefined,
          } as AirspaceFeature['properties'],
          geometry: f.geometry,
        });
      }
    }

    return out;
  } catch {
    return null;
  }
}

// ─── FAA NOTAM API ───────────────────────────────────────────────────────────
// Docs: https://api.faa.gov/s/ → "NOTAM API". Register (free) for client_id /
// client_secret and set FAA_NOTAM_CLIENT_ID / FAA_NOTAM_CLIENT_SECRET.
interface FaaNotamRecord {
  number?: string;
  id?: string;
  type?: string;
  classification?: string;
  location?: string;
  icaoLocation?: string;
  effectiveStart?: string;
  effectiveEnd?: string;
  text?: string;
}
interface FaaItem {
  properties?: {
    coreNOTAMData?: {
      notam?: FaaNotamRecord;
      notamTranslation?: Array<{ type?: string; formattedText?: string; simpleText?: string }>;
    };
  };
}

function mapFaaItem(item: FaaItem): NotamItem | null {
  const core = item?.properties?.coreNOTAMData;
  const notam = core?.notam;
  if (!notam) return null;

  const translations = core?.notamTranslation ?? [];
  const body =
    notam.text ||
    translations.find(t => t?.formattedText)?.formattedText ||
    translations.find(t => t?.simpleText)?.simpleText ||
    'NOTAM sin texto disponible.';

  // "PERM" (permanent) is not a date — leave end blank so the UI shows nothing.
  const end = notam.effectiveEnd && notam.effectiveEnd !== 'PERM' ? notam.effectiveEnd : '';

  return {
    properties: {
      notamNumber: notam.number || notam.id || 'NOTAM',
      typeLabel: 'NOTAM',
      distanceNm: null, // FAA already filtered by radius
      notamEvent: {
        id: notam.id || notam.number || '',
        type: notam.type || 'N',
        classification: notam.classification || 'INTL',
        location: notam.icaoLocation || notam.location || '',
        effectiveStart: notam.effectiveStart || '',
        effectiveEnd: end,
        text: body,
        icaoLocation: notam.icaoLocation,
      },
      startDate: notam.effectiveStart,
    },
  };
}

// Returns mapped NOTAMs on success, or null when unavailable (so the caller
// can fall back to the airspace data).
async function fetchFaaNotams(lat: number, lon: number, radiusNm: number): Promise<NotamItem[] | null> {
  const clientId = process.env.FAA_NOTAM_CLIENT_ID;
  const clientSecret = process.env.FAA_NOTAM_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  try {
    const r = Math.min(Math.max(Math.round(radiusNm), 1), 100); // API caps at 100 nm
    const url =
      `https://external-api.faa.gov/notamapi/v1/notams` +
      `?locationLongitude=${lon}&locationLatitude=${lat}&locationRadius=${r}` +
      `&pageSize=50&pageNum=1&sortBy=effectiveStartDate&sortOrder=Desc`;

    const res = await fetch(url, {
      headers: { client_id: clientId, client_secret: clientSecret, Accept: 'application/json' },
      next: { revalidate: 600 }, // refresh ≤10 min
    });
    if (!res.ok) {
      console.warn(`[NOTAMs] FAA API error: ${res.status} ${res.statusText}`);
      return null;
    }
    const data = await res.json() as { items?: FaaItem[] };
    const items = Array.isArray(data.items) ? data.items : [];
    return items.map(mapFaaItem).filter((x): x is NotamItem => x !== null);
  } catch (err) {
    console.error('[NOTAMs] FAA fetch failed:', err);
    return null;
  }
}

// True when (lat, lon) falls inside the bounding box of the local airspace
// data, i.e. the offline file actually describes this area.
function localCovers(features: AirspaceFeature[], lat: number, lon: number): boolean {
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  const visit = (c: unknown): void => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === 'number' && typeof c[1] === 'number') {
      const [x, y] = c as [number, number];
      if (x < minLon) minLon = x; if (x > maxLon) maxLon = x;
      if (y < minLat) minLat = y; if (y > maxLat) maxLat = y;
      return;
    }
    for (const child of c) visit(child);
  };
  for (const f of features) visit((f.geometry as { coordinates?: unknown } | null)?.coordinates);
  if (!isFinite(minLat)) return false;
  return lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon;
}

async function loadLocalFeatures(): Promise<AirspaceFeature[]> {
  try {
    const filePath = path.join(process.cwd(), 'public', 'data', 'co_asp.geojson');
    const raw = await fs.readFile(filePath, 'utf-8');
    const geojson = JSON.parse(raw) as { features: AirspaceFeature[] };
    return geojson.features;
  } catch {
    return [];
  }
}

type ControlZone = { _id?: string; type?: number; name?: string; lowerLimit?: { value?: number; unit?: number; referenceDatum?: number }; geometry: GeoPolygon | null };

// 0 only when really inside; outside, two decimals and never 0, so a pilot
// 70 m from a small no-fly polygon is not told they are in it.
const nmOut = (d: number) => (d === 0 ? 0 : Math.max(0.01, Math.round(d * 100) / 100));

// Null when the viewer fails, so the caller falls back to OpenAIP instead of
// answering "clear" from a partial list.
async function aerocivilItems(lat: number, lon: number, radius: number) {
  const [ac, live] = await Promise.all([fetchAerocivil(boxAround(lat, lon, radius)), fetchOpenAipCountry('CO')]);
  if (!ac.ok) return null;
  const near = ac.zones
    .map((z) => ({ z, d: zoneDistanceNm(z.geometry, lat, lon) }))
    .filter((x): x is { z: AerocivilZone; d: number } => x.d !== null && x.d <= radius);
  // The 6 km circle only when you are in it or near its edge (the 9 km ring
  // already covers the rest). Inside it, the same airport's 9 km ring is
  // dropped (paired by ICAO code; without one, both stay).
  const in6 = new Set(near.filter((x) => x.z.type === AC.AD6 && x.d === 0 && x.z.airport).map((x) => x.z.airport));
  const kept = near.filter((x) =>
    x.z.type === AC.AD6 ? x.d <= EDGE_NM : x.z.type === AC.AD9 ? !(x.z.airport && in6.has(x.z.airport)) : true);

  const items = kept.map(({ z, d }) => ({
    properties: {
      notamNumber: z.name,
      airspaceType: z.type,
      typeLabel: z.kindLabel,
      distanceNm: nmOut(d),
      zoneName: z.name,
      floorAtGround: z.lower ? aipFloorAtGround(z.lower) : true,
      notamEvent: {
        id: z.name,
        type: 'AEROCIVIL',
        classification: 'AEROCIVIL',
        location: 'CO',
        effectiveStart: ac.editedAt ?? '',
        effectiveEnd: '',
        text: [
          `${z.kindLabel}: ${z.name}.`,
          z.lower || z.upper ? `Límites verticales: ${z.lower ?? '?'} a ${z.upper ?? '?'}.` : '',
          z.remarks,
        ].filter(Boolean).join(' '),
      },
      // No geometry: the app only reads names and distances here (the map
      // has its own route), and 300 Bogotá polygons would weigh ~280 KB.
    },
  }));

  // Control zones and TFRs: the viewer does not have them (its AIP layer
  // replaces OpenAIP's R/D/P). OpenAIP live, else the offline file, so a down
  // OpenAIP never hides a CTR behind verified=true.
  const control: ControlZone[] = live.status === 'ok'
    ? (live.items as unknown as ControlZone[])
    : (await loadLocalFeatures()).map((f) => ({ ...(f.properties as Omit<ControlZone, 'geometry'>), geometry: f.geometry }));
  // No control-zone source at all: the answer cannot be called verified.
  const controlChecked = control.length > 0;
  for (const item of control) {
    const type = item.type;
    if (type !== 4 && type !== 7 && type !== 31) continue;
    const d = zoneDistanceNm(item.geometry, lat, lon);
    if (d === null || d > radius) continue;
    const name = item.name || 'Zona sin nombre';
    items.push({
      properties: {
        notamNumber: name,
        airspaceType: type,
        typeLabel: type === 4 ? 'CTR — CONTROL ZONE' : type === 7 ? 'TMA — TERMINAL MANEUVERING AREA' : 'TFR — RESTRICCIÓN TEMPORAL',
        distanceNm: nmOut(d),
        zoneName: name,
        floorAtGround: openAipFloorAtGround(item.lowerLimit),
        notamEvent: {
          id: item._id ?? name, type: 'OPENAIP', classification: 'DOM', location: 'CO',
          effectiveStart: '', effectiveEnd: '', text: `${type === 4 ? 'Zona de control (CTR)' : type === 7 ? 'Área terminal (TMA)' : 'Restricción temporal (TFR)'}: ${name}.`,
        },
      },
    });
  }
  items.sort((a, b) => (a.properties.distanceNm ?? 9999) - (b.properties.distanceNm ?? 9999));

  const backup: AipBackupInfo = {
    country: 'CO',
    countryName: 'Colombia',
    authority: 'Aerocivil',
    airac: (ac.editedAt ?? '').slice(0, 10),
    url: AEROCIVIL_VIEWER,
    label: `Aerocivil · Visor UAS${ac.editedAt ? `, actualizado el ${formatAirac(ac.editedAt)}` : ''}`,
  };
  return { items, backup, verified: controlChecked };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "4.6");
  const lon = parseFloat(searchParams.get("lon") ?? "-74.0");
  const radius = parseFloat(searchParams.get("radius") ?? "50"); // nm
  // ISO country code of the pilot's position (from the client's reverse
  // geocoding). Only used to know whether the official AIP covers this area.
  const country = (searchParams.get("country") ?? "").trim().toUpperCase().slice(0, 2);

  // ── 1) Colombia: the Aerocivil's official drone zones, plus OpenAIP's
  //       CTR/TMA (the Aerocivil viewer has no control zones).
  //       Real NOTAMs from the FAA are added when its keys are set.
  let extraFaa: NotamItem[] = [];
  if (country === 'CO') {
    const [official, faa] = await Promise.all([
      // A surprise in the viewer's data must not cost the OpenAIP fallback below.
      aerocivilItems(lat, lon, radius).catch((err) => { console.error('[NOTAMs] Aerocivil', err); return null; }),
      fetchFaaNotams(lat, lon, radius),
    ]);
    extraFaa = faa ?? [];
    if (official) {
      return NextResponse.json(
        { items: [...(faa ?? []), ...official.items], source: 'aerocivil', verified: official.verified, backup: official.backup, fetchedAt: Date.now() },
        { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=300' } },
      );
    }
    console.warn('[NOTAMs] Aerocivil viewer unavailable. Falling back to OpenAIP.');
  }

  // ── 2) Real NOTAMs (FAA) ──────────────────────────────────────────────────
  // Not for Colombia: there the FAA list (usually empty) would read as "clear"
  // and skip the zone fallback below. Same for countries with official data
  // loaded: their NOTAMs are added to the zones instead of replacing them.
  const faaItems = country === 'CO' ? null : await fetchFaaNotams(lat, lon, radius);
  if (faaItems && AIP_COUNTRIES[country]) extraFaa = faaItems;
  else if (faaItems) {
    return NextResponse.json(
      { items: faaItems, source: 'faa', verified: true, fetchedAt: Date.now() },
      { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=300' } }
    );
  }

  // ── 3) Official US FAA ArcGIS Airspace (fast, free, authoritative for USA) ─
  let features: AirspaceFeature[] = [];
  let usedFaaOfficial = false;
  const inUsBounds = country === 'US' || (lat >= 18 && lat <= 72 && lon >= -170 && lon <= -65 && !country);

  try {
    let usedLive = false;
    if (inUsBounds) {
      const faaZones = await fetchFaaArcGisZones(lat, lon, radius);
      if (faaZones !== null) {
        features = faaZones;
        usedFaaOfficial = true;
        usedLive = true;
      }
    }

    // OpenAIP only counts when it has zones for the pilot's country: an empty
    // country (e.g. Honduras) means "no data", never "clear".
    if (!usedLive) {
      const live = await fetchOpenAipCountry(country);
      if (live.status === 'ok') {
        features = live.items.map((item) => ({
          type: "Feature" as const,
          properties: item as AirspaceFeature['properties'],
          geometry: item.geometry as GeoPolygon | null,
        }));
        usedLive = true;
      } else if (live.status.startsWith('http_') || live.status === 'error') {
        console.warn(`[NOTAMs] OpenAIP ${live.status} for country ${country}. Falling back to official AIP / local data.`);
      }
    }

    // Backup when OpenAIP is not available.
    let localFeatures: AirspaceFeature[] = [];
    let backup: Awaited<ReturnType<typeof aipSourceFor>> = null;
    if (!usedLive) {
      const [local, aip, src] = await Promise.all([loadLocalFeatures(), loadAllAipFeatures(), aipSourceFor(country)]);
      localFeatures = local;
      backup = src;
      features = [...aip, ...local];
    }
    // Aerodrome circles, protected areas and sensitive sites apply whichever source gave the rest.
    const [adZones, extraZones] = await Promise.all([loadAerodromeZones(), loadExtraDroneZones()]);
    if (adZones) features = [...features, ...adZones];
    if (extraZones) features = [...features, ...extraZones];

    // OpenAIP v2 airspace type codes (1 = Restricted, 2 = Danger, 3 = Prohibited,
    // 4 = CTR, 7 = TMA, 31 = TFR). Code 0 means "Other" and is not a restriction.
    // The official AIP files use the same codes.
    const TYPE_LABELS: Record<number, string> = {
      1: "RESTRICTED AREA",
      2: "DANGER AREA",
      3: "PROHIBITED AREA",
      4: "CTR — CONTROL ZONE",
      7: "TMA — TERMINAL MANEUVERING AREA",
      31: "TFR — TEMPORARY FLIGHT RESTRICTION",
      130: "AEROPUERTO — 5 KM SIN DRONES",
      131: "AERÓDROMO — 3 KM SIN DRONES",
      132: "HELIPUERTO — 1 KM SIN DRONES",
      133: "RESERVA BIOLÓGICA — NO VUELO DRONES",
      134: "ÁREA PROTEGIDA — PRECAUCIÓN",
      135: "SITIO SENSIBLE — NO VUELO DRONES",
    };
    const TYPE_ES: Record<number, string> = {
      1: "Zona restringida",
      2: "Zona peligrosa",
      3: "Zona prohibida",
      130: "Zona de no vuelo para drones",
      131: "Zona de no vuelo para drones",
      132: "Zona de no vuelo para drones",
      133: "Reserva biológica",
      134: "Área protegida",
      135: "Sitio sensible",
    };

    const nearby: { f: AirspaceFeature; d: number | null }[] = [];
    for (const f of features) {
      const type = f.properties?.type;
      if (typeof type !== 'number' || !(type in TYPE_LABELS)) continue;
      // Cap sensitive sites to 2 NM so distant hospitals/buildings across town do not flood the list.
      const maxD = type === 135 ? Math.min(radius, 2) : radius;
      const d = zoneDistanceNm(f.geometry, lat, lon);
      if (d !== null && d <= maxD) nearby.push({ f, d });
    }

    const items = nearby.map(({ f, d }) => {
      const airspaceType = f.properties?.type ?? -1;
      const typeLabel = TYPE_LABELS[airspaceType] ?? "RESTRICTED AIRSPACE";
      const distanceNm = d === null ? null : nmOut(d);
      const aip = f.properties.aip;
      if (aip) {
        const kind = TYPE_ES[airspaceType] ?? 'Zona';
        const text = [
          `${kind}: ${f.properties.name}.`,
          aip.upper ? `Límites verticales: desde ${aip.lower} hasta ${aip.upper}.` : '',
          aip.remarks ? `Observaciones: ${aip.remarks}.` : '',
        ].filter(Boolean).join(' ');
        return {
          properties: {
            notamNumber: f.properties.name || aip.id,
            airspaceType,
            typeLabel,
            distanceNm,
            zoneName: f.properties.name || aip.id,
            floorAtGround: aipFloorAtGround(aip.lower),
            notamEvent: {
              id: aip.id,
              type: "AIP",
              classification: "AIP",
              location: f.properties.country || "",
              // Noon UTC so the date shows the same day in every American time zone.
              effectiveStart: `${aip.airac}T12:00:00Z`,
              effectiveEnd: "",
              text,
            },
            ...(airspaceType >= 133 && airspaceType <= 135 ? {} : { geometry: f.geometry }),
          },
        };
      }
      return {
        properties: {
          notamNumber: f.properties.name || "UNNAMED AIRSPACE",
          airspaceType,
          typeLabel,
          distanceNm,
          zoneName: f.properties.name || 'Zona sin nombre',
          floorAtGround: openAipFloorAtGround(f.properties.lowerLimit),
          notamEvent: {
            id: f.properties._id || String(f.id ?? ''),
            type: "TFR",
            classification: "DOM",
            location: f.properties.country || "GLOBAL",
            effectiveStart: f.properties.createdAt || new Date().toISOString(),
            effectiveEnd: new Date(Date.now() + 86400000 * 365).toISOString(),
            text: `${typeLabel}: ${f.properties.name || 'Airspace'} is active. Operations require authorization.`,
          },
          geometry: f.geometry,
        },
      };
    });

    items.sort((a, b) => (a.properties.distanceNm ?? 9999) - (b.properties.distanceNm ?? 9999));

    // "verified" tells the client whether an empty list really means "no
    // restricted airspace here". Only OpenAIP, the official AIP of the
    // pilot's own country, or the local file's area can confirm that.
    // Anywhere else an empty result means "we don't know", not "clear".
    const verified = adZones !== null && extraZones !== null && (usedLive || backup !== null || localCovers(localFeatures, lat, lon));
    const source = usedFaaOfficial ? 'faa-official' : usedLive ? 'airspace-live' : backup ? 'aip-oficial' : 'airspace-cache';

    // Honduras ENR 5.6: seasonal bird migration advisory (no polygons published).
    const birdNotices: NotamItem[] = [];
    if (country === 'HN') {
      try {
        const raw = await fs.readFile(path.join(process.cwd(), 'public', 'data', 'aip', 'hn-birds.json'), 'utf-8');
        const birds = JSON.parse(raw) as {
          metadata: { airac: string };
          season: { months: number[]; peakMonths: number[]; summary: string; maxAltitudeFt?: number };
        };
        const month = new Date().getUTCMonth() + 1;
        if (birds.season.months.includes(month)) {
          const isPeak = birds.season.peakMonths.includes(month);
          birdNotices.push({
            properties: {
              notamNumber: 'ENR 5.6 · AVES',
              typeLabel: isPeak ? 'MIGRACIÓN DE AVES (PICO)' : 'MIGRACIÓN DE AVES',
              distanceNm: null,
              notamEvent: {
                id: 'hn-enr-5-6-birds',
                type: 'BIRD',
                classification: 'AIP',
                location: 'HN',
                effectiveStart: `${birds.metadata.airac}T12:00:00Z`,
                effectiveEnd: '',
                text: `${birds.season.summary}${birds.season.maxAltitudeFt ? ` Altura referenciada hasta ${birds.season.maxAltitudeFt} ft.` : ''}`,
              },
            },
          });
        }
      } catch {
        // Non-critical seasonal advisory.
      }
    }

    return NextResponse.json({ items: [...extraFaa, ...birdNotices, ...items], source, verified, backup, fetchedAt: Date.now() });
  } catch (err) {
    console.error("[NOTAMs API]", err);
    return NextResponse.json(
      { items: [], source: 'error-fallback', verified: false, fetchedAt: Date.now(), error: String(err) },
      { status: 200 }
    );
  }
}

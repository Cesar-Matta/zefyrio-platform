// Obstáculos, sitios de vuelo libre y radioayudas de OpenAIP, por país.
//   ?kind=obstacles|hang-glidings|navaids&country=CO
//   y una de dos: &south=&west=&north=&east= (mapa) o &lat=&lon=&radiusKm= (cerca del piloto).
// La copia local (public/data, junio 2026) solo cubre Colombia: allí se suma
// siempre, porque OpenAIP en vivo tiene menos (diciembre 2026, obstáculos:
// 11 en vivo, 56 en la copia), y se usa sola cuando OpenAIP falla.
// Fuera de Colombia, un fallo es "no se pudo revisar", nunca "no hay".
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { fetchOpenAipCountry } from '@/lib/openaipCountry';
import { POINT_KINDS, distanceM, toPointProps, type PointKind, type PointsResponse } from '@/lib/openaipPoints';

const LOCAL_FILE: Record<PointKind, string> = {
  obstacles: 'obstaculos.geojson',
  'hang-glidings': 'hang_gliding.geojson',
  navaids: 'navaids.geojson',
};
/** Official authority point datasets stored under public/data/aip/ (commercial-safe, zero OpenAIP dependency). */
const OFFICIAL_POINT_FILES: Partial<Record<string, Partial<Record<PointKind, string>>>> = {
  CO: { navaids: 'co-navaids.geojson', obstacles: 'co-obstacles.geojson' },
  BR: { navaids: 'br-navaids.geojson', obstacles: 'br-obstacles.geojson' },
  HN: { navaids: 'hn-navaids.geojson', obstacles: 'hn-obstacles.geojson' },
};
const LOCAL_COUNTRY = 'CO';
// Colombia's extent: when the country lookup failed (map centre over the sea),
// the map still gets the copy. Not for the pilot's obstacle check: the box also
// covers Quito or Caracas, where "none in the copy" would read as "none".
const CO_BOUNDS = { s: -4.3, w: -79.1, n: 13.5, e: -66.8 };
const BR_BOUNDS = { s: -34.0, w: -74.0, n: 5.5, e: -34.5 };
const HN_BOUNDS = { s: 12.9, w: -89.4, n: 17.6, e: -82.4 };
const inColombia = (lat: number, lon: number) =>
  lat >= CO_BOUNDS.s && lat <= CO_BOUNDS.n && lon >= CO_BOUNDS.w && lon <= CO_BOUNDS.e;
const inBrazil = (lat: number, lon: number) =>
  lat >= BR_BOUNDS.s && lat <= BR_BOUNDS.n && lon >= BR_BOUNDS.w && lon <= BR_BOUNDS.e;
const inHonduras = (lat: number, lon: number) =>
  lat >= HN_BOUNDS.s && lat <= HN_BOUNDS.n && lon >= HN_BOUNDS.w && lon <= HN_BOUNDS.e;
const MAX_RADIUS_KM = 50;
// Points just outside the screen still show while panning.
const PAD = 0.2;

interface RawPoint { record: Record<string, unknown>; lon: number; lat: number; fromCopy?: boolean }

const localCache = new Map<string, Promise<RawPoint[] | null>>();

function loadGeoJsonPoints(relPath: string, fromCopy: boolean): Promise<RawPoint[] | null> {
  let p = localCache.get(relPath);
  if (!p) {
    p = fs.readFile(path.join(process.cwd(), 'public', 'data', relPath), 'utf-8')
      .then((raw) => {
        const fc = JSON.parse(raw) as { features: { properties: Record<string, unknown>; geometry?: { coordinates?: number[] } }[] };
        return fc.features.flatMap((f) => {
          const [lon, lat] = f.geometry?.coordinates ?? [];
          return Number.isFinite(lon) && Number.isFinite(lat) ? [{ record: f.properties, lon, lat, fromCopy }] : [];
        });
      })
      .catch(() => { localCache.delete(relPath); return null; });
    localCache.set(relPath, p);
  }
  return p;
}

/** The local copy, or null when it could not be read (never "no points"). */
function loadLocal(kind: PointKind): Promise<RawPoint[] | null> {
  return loadGeoJsonPoints(LOCAL_FILE[kind], true);
}

// Answers built while something failed are not kept: it may be back in a minute.
// A country too big for one page (too_big) will not change, so that one is kept.
const json = (body: PointsResponse, cacheable: boolean) =>
  NextResponse.json(body, {
    headers: { 'Cache-Control': cacheable ? 'public, s-maxage=3600, stale-while-revalidate=600' : 'no-store' },
  });

export async function GET(req: NextRequest) {
  const q = new URL(req.url).searchParams;
  const kind = q.get('kind') as PointKind;
  if (!POINT_KINDS.includes(kind)) return NextResponse.json({ error: 'kind' }, { status: 400 });

  const n = (k: string) => (q.has(k) ? Number(q.get(k)) : NaN);
  const lat = n('lat'), lon = n('lon');
  const near = Number.isFinite(lat) && Number.isFinite(lon);
  const radiusKm = Number.isFinite(n('radiusKm')) ? n('radiusKm') : 1;
  if (radiusKm <= 0) return NextResponse.json({ error: 'radiusKm' }, { status: 400 });
  const radiusM = Math.min(radiusKm, MAX_RADIUS_KM) * 1000;
  const s = n('south'), w = n('west'), no = n('north'), e = n('east');
  const box = [s, w, no, e].every(Number.isFinite);
  if (!near && !box) return NextResponse.json({ error: 'lat/lon o south/west/north/east' }, { status: 400 });

  const country = (q.get('country') ?? '').trim().toUpperCase();
  const effectiveCountry = country
    || (!near && inColombia((s + no) / 2, (w + e) / 2) ? 'CO'
      : !near && inBrazil((s + no) / 2, (w + e) / 2) ? 'BR'
      : !near && inHonduras((s + no) / 2, (w + e) / 2) ? 'HN' : '');

  // Prefer official authority dataset when available (CO Aerocivil navaids, BR DECEA navaids & obstacles)
  const officialFile = OFFICIAL_POINT_FILES[effectiveCountry]?.[kind];
  let points: RawPoint[];
  let source: PointsResponse['source'];
  let cacheable = true;

  if (officialFile) {
    const official = await loadGeoJsonPoints(path.join('aip', officialFile), false);
    points = official ?? [];
    source = official ? 'file' : 'unavailable';
    if (!official) cacheable = false;
  } else {
    const localCovers = effectiveCountry === LOCAL_COUNTRY;
    const live = await fetchOpenAipCountry(country, kind);
    cacheable = live.status === 'ok' || live.status === 'empty' || live.status === 'too_big';
    if (live.status === 'ok') {
      points = live.items.flatMap((i) => {
        const [plon, plat] = ((i.geometry as { coordinates?: number[] } | undefined)?.coordinates) ?? [];
        return Number.isFinite(plon) && Number.isFinite(plat) ? [{ record: i, lon: plon, lat: plat }] : [];
      });
      source = 'live';
      if (localCovers) {
        const keys = (p: RawPoint) => [String(p.record._id), `osm:${p.record.osmId ?? ''}`, `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`];
        const seen = new Set(points.flatMap(keys));
        seen.delete('osm:');
        const local = await loadLocal(kind);
        if (!local) {
          console.warn(`[openaip-points] ${kind}: local copy unreadable; live list only.`);
          cacheable = false;
        }
        const extra = (local ?? []).filter((p) => !keys(p).some((k) => seen.has(k)));
        points.push(...extra);
      }
    } else if (localCovers) {
      if (live.status !== 'empty') console.warn(`[openaip-points] ${kind}: OpenAIP ${live.status}. Using local file.`);
      const local = await loadLocal(kind);
      points = local ?? [];
      source = local ? 'file' : 'unavailable';
      if (!local) cacheable = false;
    } else {
      if (live.status.startsWith('http_') || live.status === 'error') {
        console.warn(`[openaip-points] ${kind}: OpenAIP ${live.status} for ${country}.`);
      }
      points = [];
      source = live.status === 'empty' ? 'none' : 'unavailable';
    }
  }

  const features: PointsResponse['features'] = [];
  let copyShown = false;
  for (const p of points) {
    let d: number | undefined;
    if (near) {
      d = distanceM(lat, lon, p.lat, p.lon);
      if (d > radiusM) continue;
    } else if (p.lat < s - PAD || p.lat > no + PAD || p.lon < w - PAD || p.lon > e + PAD) continue;
    if (p.fromCopy) copyShown = true;
    features.push({
      type: 'Feature',
      properties: { ...toPointProps(kind, p.record), ...(d !== undefined ? { distanceM: Math.round(d) } : {}) },
      geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    });
  }
  const withCopy = source === 'live' && copyShown;
  if (near) features.sort((a, b) => (a.properties.distanceM ?? 0) - (b.properties.distanceM ?? 0));
  return json({ type: 'FeatureCollection', features, source, ...(withCopy ? { withCopy } : {}) }, cacheable);
}

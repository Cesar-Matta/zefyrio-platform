// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Respaldo del espacio aéreo con el AIP oficial (solo servidor)
//
// Cuando OpenAIP no responde, las rutas de espacio aéreo usan las zonas
// prohibidas, restringidas y peligrosas (ENR 5.1) publicadas por la
// autoridad de cada país. Los archivos public/data/aip/<pais>.geojson se
// generan con scripts/aip/build-aip.mjs a partir del texto oficial, y cada
// zona lleva su fuente y su fecha AIRAC.
//
// Países: solo los que tienen archivo aquí. Los demás quedan "sin
// verificar"; nunca se rellenan con datos inventados.
// ═══════════════════════════════════════════════════════════════════
import fs from 'fs/promises';
import path from 'path';
import type { AirspaceFeature, GeoPolygon } from '@/lib/types/api';
import type { AipBackupInfo } from '@/lib/airac';

export type AipSource = AipBackupInfo;
export { formatAirac } from '@/lib/airac';

/** Países con datos oficiales cargados. */
export const AIP_COUNTRIES: Record<string, { file: string; countryName: string; aerodromes?: string; extraZones?: string[] }> = {
  HN: {
    file: 'hn.geojson',
    countryName: 'Honduras',
    aerodromes: 'hn-ad.geojson',
    extraZones: ['hn-pa.geojson', 'hn-ctl.geojson', 'hn-sensitive.geojson'],
  },
  MX: {
    file: 'mx.geojson',
    countryName: 'México',
    aerodromes: 'mx-ad.geojson',
    extraZones: ['mx-pa.geojson', 'mx-sensitive.geojson'],
  },
  BR: {
    file: 'br.geojson',
    countryName: 'Brasil',
    aerodromes: 'br-ad.geojson',
    extraZones: ['br-pa.geojson', 'br-ctl.geojson', 'br-sensitive.geojson'],
  },
};

/** Official extra drone/protected-area layers for countries whose main airspace comes live (e.g. CO Aerocivil). */
const STANDALONE_EXTRA_FILES = ['co-pa.geojson'];

interface AipCollection {
  metadata: { country: string; authority: string; airac: string; url: string };
  features: AirspaceFeature[];
}

const cache = new Map<string, Promise<AipCollection | null>>();

function loadFile(file: string): Promise<AipCollection | null> {
  let p = cache.get(file);
  if (!p) {
    p = fs.readFile(path.join(process.cwd(), 'public', 'data', 'aip', file), 'utf-8')
      .then((raw) => JSON.parse(raw) as AipCollection)
      .catch((err) => {
        console.error(`[AIP] No se pudo leer ${file}`, err);
        cache.delete(file);
        return null;
      });
    cache.set(file, p);
  }
  return p;
}

function loadCountry(code: string): Promise<AipCollection | null> {
  const entry = AIP_COUNTRIES[code];
  return entry ? loadFile(entry.file) : Promise.resolve(null);
}

/** Fuente oficial del país, o null si ese país no tiene datos cargados. */
export async function aipSourceFor(country: string | null | undefined): Promise<AipSource | null> {
  const code = (country ?? '').toUpperCase();
  const col = await loadCountry(code);
  if (!col) return null;
  const { authority, airac, url } = col.metadata;
  return { country: code, countryName: AIP_COUNTRIES[code].countryName, authority, airac, url };
}

/** Todas las zonas oficiales cargadas (de todos los países). */
export async function loadAllAipFeatures(): Promise<AirspaceFeature[]> {
  const cols = await Promise.all(Object.keys(AIP_COUNTRIES).map(loadCountry));
  return cols.flatMap((c) => c?.features ?? []);
}

/** No-fly circles around every listed aerodrome and heliport (types 130–132),
 *  from the country's AD 1.3 list and its drone rule. They apply whatever
 *  source gives the rest of the airspace, so the routes always add them.
 *  Returns null if any file fails to load so callers never treat it as clear. */
export async function loadAerodromeZones(): Promise<AirspaceFeature[] | null> {
  const files = Object.values(AIP_COUNTRIES).flatMap((c) => (c.aerodromes ? [c.aerodromes] : []));
  const cols = await Promise.all(files.map(loadFile));
  const features: AirspaceFeature[] = [];
  for (const col of cols) {
    if (!col) return null;
    features.push(...col.features);
  }
  return features;
}

/** Protected areas (133–134) and sensitive sites (135) for countries that define them.
 *  Returns null if any file fails to load so callers never treat it as clear. */
export async function loadExtraDroneZones(): Promise<AirspaceFeature[] | null> {
  const files = [
    ...Object.values(AIP_COUNTRIES).flatMap((c) => c.extraZones ?? []),
    ...STANDALONE_EXTRA_FILES,
  ];
  const cols = await Promise.all(files.map(loadFile));
  const features: AirspaceFeature[] = [];
  for (const col of cols) {
    if (!col) return null;
    features.push(...col.features);
  }
  return features;
}

const RUNWAY_CORRIDOR_FILES = ['hn-runways.geojson'];

/** Visual runway-aligned approach/departure corridors ("bow-ties") per country. */
export async function loadRunwayCorridors(): Promise<AirspaceFeature[]> {
  const cols = await Promise.all(RUNWAY_CORRIDOR_FILES.map(loadFile));
  const features: AirspaceFeature[] = [];
  for (const col of cols) {
    if (col) features.push(...col.features);
  }
  return features;
}

// ─── Geometría: distancia real a una zona ────────────────────────────────────
// La distancia a una zona grande no es la distancia a su centro: si el piloto
// está dentro, la distancia es 0; si está fuera, es la distancia al borde.

const NM_PER_DEG_LAT = 60;

function rings(geom: GeoPolygon | null | undefined): number[][][] {
  if (!geom) return [];
  if (geom.type === 'Polygon') return [(geom.coordinates[0] as number[][]) ?? []];
  if (geom.type === 'MultiPolygon') return (geom.coordinates as number[][][][]).map((p) => p[0] ?? []);
  return [];
}

function insideRing(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distancia en NM desde el punto al borde de la zona; 0 si está dentro. */
export function distanceToZoneNm(geom: GeoPolygon | null | undefined, lat: number, lon: number): number | null {
  const rs = rings(geom).filter((r) => r.length >= 3);
  if (rs.length === 0) return null;
  if (rs.some((r) => insideRing(r, lon, lat))) return 0;
  // Proyección local plana: suficiente a las distancias de un dron.
  const kx = NM_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  for (const r of rs) {
    for (let i = 1; i < r.length; i++) {
      const ax = (r[i - 1][0] - lon) * kx, ay = (r[i - 1][1] - lat) * NM_PER_DEG_LAT;
      const bx = (r[i][0] - lon) * kx, by = (r[i][1] - lat) * NM_PER_DEG_LAT;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
      const px = ax + t * dx, py = ay + t * dy;
      best = Math.min(best, Math.hypot(px, py));
    }
  }
  return Number.isFinite(best) ? best : null;
}

// Official drone zones of Colombia: the Aerocivil "Visor Geográfico UAS"
// (ArcGIS, public FeatureServer). Each layer carries the rule the Aerocivil
// itself publishes in its OBSERVACIONES field:
//  - Zona de No Vuelo Dron (ZNVD): overflight restricted without authorization.
//  - Airports: no drone flight within 6 km of the ARP; between 6 and 9 km it is
//    allowed below 200 ft (61 m) above the lowest threshold.
//  - Heliports: no open-category flight within 3 km of the HRP.
//  - Sport aviation zones: coordinate with the ATS unit first.
//  - AIP areas (prohibited, restricted, danger, military, training).
import type { GeoPolygon } from '@/lib/types/api';

const BASE = 'https://services7.arcgis.com/oJtolNh5k8HxCVtB/arcgis/rest/services/UAS_WEBLAYER/FeatureServer';
export const AEROCIVIL_VIEWER = 'https://www.arcgis.com/apps/instant/media/index.html?appid=b4be4d501c8d4bcabd0c35297521c16e';

/** Our own type codes for the Aerocivil layers (OpenAIP uses 0–36). */
export const AC = { ZNVD: 110, AD6: 120, AD9: 121, HEL: 122, DEP: 123 } as const;

export interface AerocivilZone {
  /** OpenAIP code for AIP areas (1 R, 2 D, 3 P) or one of AC. */
  type: number;
  /** Short code the map filters on. */
  code: 'ZNVD' | 'AD6' | 'AD9' | 'HEL' | 'DEP' | 'R' | 'D' | 'P';
  name: string;
  kindLabel: string;
  lower: string | null;
  upper: string | null;
  remarks: string;
  military: boolean;
  /** ICAO code of the airport (AD6 / AD9), to pair its 6 and 9 km zones. */
  airport?: string | null;
  geometry: GeoPolygon;
}

export type AerocivilResult =
  | { ok: true; zones: AerocivilZone[]; editedAt: string | null }
  | { ok: false };

export interface Box { w: number; s: number; e: number; n: number }

type Attrs = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
// The layer stores 'í' as its UTF-8 bytes read one by one: U+FFFD then a soft hyphen.
const clean = (v: unknown) => (str(v) ?? '').replace(/\r/g, '').replace(/\uFFFD\u00AD/g, 'í').trim();

async function layer(id: number, box: Box, simplifyDeg: number): Promise<{ attrs: Attrs; geometry: GeoPolygon }[] | null> {
  const q = new URLSearchParams({
    where: '1=1',
    geometry: `${box.w},${box.s},${box.e},${box.n}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: '*',
    outSR: '4326',
    geometryPrecision: '6',
    maxAllowableOffset: String(simplifyDeg),
    f: 'geojson',
  });
  try {
    const res = await fetch(`${BASE}/${id}/query?${q}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const d = await res.json() as {
      features?: { properties?: Attrs; geometry?: GeoPolygon | null }[];
      error?: unknown;
      properties?: { exceededTransferLimit?: boolean };
    };
    // A cut list could hide the zone the pilot is in: treat it as a failure.
    if (d.error || !Array.isArray(d.features) || d.properties?.exceededTransferLimit) return null;
    return d.features
      .filter((f) => f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'))
      .map((f) => ({ attrs: f.properties ?? {}, geometry: f.geometry as GeoPolygon }));
  } catch {
    return null;
  }
}

async function editedAt(): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}/110?f=json`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) });
    const d = await res.json() as { editingInfo?: { lastEditDate?: number } };
    const t = d.editingInfo?.lastEditDate;
    return typeof t === 'number' ? new Date(t).toISOString() : null;
  } catch {
    return null;
  }
}

const AIP_CLASS: Record<string, { type: number; code: AerocivilZone['code']; label: string; military?: boolean }> = {
  PROHIBIDA: { type: 3, code: 'P', label: 'Zona prohibida' },
  RESTRINGIDA: { type: 1, code: 'R', label: 'Zona restringida' },
  MILITAR: { type: 1, code: 'R', label: 'Zona militar', military: true },
  PELIGROSA: { type: 2, code: 'D', label: 'Zona peligrosa' },
  ENTRENAMIENTO: { type: 2, code: 'D', label: 'Zona de entrenamiento' },
};

// All layers or nothing: a partial list would look like "no zone here".
export async function fetchAerocivil(box: Box, simplifyDeg = 0.00005): Promise<AerocivilResult> {
  const [znvd, aip, ad6, ad9, hel, helBog, dep, edited] = await Promise.all([
    layer(110, box, simplifyDeg), layer(80, box, simplifyDeg), layer(40, box, simplifyDeg), layer(50, box, simplifyDeg),
    layer(60, box, simplifyDeg), layer(70, box, simplifyDeg), layer(90, box, simplifyDeg), editedAt(),
  ]);
  if (!znvd || !aip || !ad6 || !ad9 || !hel || !helBog || !dep) return { ok: false };

  const zones: AerocivilZone[] = [];
  for (const { attrs: a, geometry } of znvd) {
    const name = [str(a['ENTIDAD']), str(a['UBICACIÓN'])].filter(Boolean).join(' · ') || 'Zona de no vuelo';
    zones.push({ type: AC.ZNVD, code: 'ZNVD', name, kindLabel: 'Zona de no vuelo para drones', lower: null, upper: null, remarks: clean(a['OBSERVACIONES']), military: false, geometry });
  }
  for (const { attrs: a, geometry } of aip) {
    const cls = AIP_CLASS[(str(a['CLASIFICACIÓN']) ?? '').toUpperCase()];
    if (!cls) continue;
    const [lower, upper] = (str(a['LIMITES_VERTICALES']) ?? '').split('/').map((s) => s.trim() || null);
    const name = [str(a['DESIGNADOR']), str(a['UBICACIÓN'])].filter(Boolean).join(' · ') || cls.label;
    zones.push({ type: cls.type, code: cls.code, name, kindLabel: cls.label, lower: lower ?? null, upper: upper ?? null, remarks: clean(a['OBSERVACIONES']), military: !!cls.military, geometry });
  }
  // The 6 km layer has only the ICAO code: names and rules come from the 9 km one.
  const adInfo = new Map(ad9.map(({ attrs: a }) => [str(a['DESIGNADOR_OACI']), a]));
  const adName = (icao: string | null) => {
    const a = adInfo.get(icao);
    const n = a ? str(a['NOMBRE_DEL_AD']) : null;
    const city = a ? str(a['CIUDAD']) : null;
    return [n ? `Aeropuerto ${n}` : 'Aeropuerto', city, icao].filter(Boolean).join(' · ');
  };
  for (const { attrs: a, geometry } of ad6) {
    const icao = str(a['DESIGNADOR_OACI']);
    zones.push({ type: AC.AD6, code: 'AD6', name: adName(icao), kindLabel: 'Aeropuerto · radio de 6 km', lower: null, upper: null, remarks: clean(adInfo.get(icao)?.['OBSERVACIONES']), military: false, airport: icao, geometry });
  }
  for (const { attrs: a, geometry } of ad9) {
    const icao = str(a['DESIGNADOR_OACI']);
    zones.push({ type: AC.AD9, code: 'AD9', name: adName(icao), kindLabel: 'Aeropuerto · entre 6 y 9 km (máx. 200 ft)', lower: null, upper: null, remarks: clean(a['OBSERVACIONES']), military: false, airport: icao, geometry });
  }
  for (const { attrs: a, geometry } of [...hel, ...helBog]) {
    const name = [str(a['NOMBRE']) ?? str(a['NOMBRE_DEL_EXPLOTADOR']), str(a['MUNICIPIO']), str(a['DESIGNADOR_OACI'])].filter(Boolean).join(' · ') || 'Helipuerto';
    zones.push({ type: AC.HEL, code: 'HEL', name: `Helipuerto ${name}`, kindLabel: 'Helipuerto · radio de 3 km', lower: null, upper: null, remarks: clean(a['OBSERVACIONES']), military: false, geometry });
  }
  for (const { attrs: a, geometry } of dep) {
    const [lower, upper] = (str(a['LIMITES_VERTICALES']) ?? '').split('/').map((s) => s.trim() || null);
    const name = [str(a['DESIGNADOR']), str(a['UBICACIÓN']), str(a['CLASIFICACIÓN'])].filter(Boolean).join(' · ') || 'Aviación deportiva';
    zones.push({ type: AC.DEP, code: 'DEP', name, kindLabel: 'Zona de aviación deportiva', lower: lower ?? null, upper: upper ?? null, remarks: clean(a['OBSERVACIONES']), military: false, geometry });
  }
  return { ok: true, zones, editedAt: edited };
}

export function boxAround(lat: number, lon: number, radiusNm: number): Box {
  const dLat = radiusNm / 60;
  const dLon = radiusNm / (60 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { w: r(lon - dLon), s: r(lat - dLat), e: r(lon + dLon), n: r(lat + dLat) };
}

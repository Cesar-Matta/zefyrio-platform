// Puntos de OpenAIP (obstáculos, sitios de vuelo libre, radioayudas) con los
// códigos ya traducidos. Lo usan /api/openaip-points y la pantalla.

export type PointKind = 'obstacles' | 'hang-glidings' | 'navaids';
export const POINT_KINDS: readonly PointKind[] = ['obstacles', 'hang-glidings', 'navaids'];

/** Propiedades de cada punto tal como las devuelve /api/openaip-points. */
export interface PointProps {
  id: string;
  name: string;
  /** "Torre", "Despegue · parapente", "VOR-DME"… */
  typeLabel: string;
  /** Metros sobre el nivel del mar. */
  elevationM: number | null;
  /** Altura sobre el suelo (solo obstáculos, y no siempre). */
  heightM: number | null;
  /** Distancia al punto pedido, cuando se pide por posición. */
  distanceM?: number;
  /** Sitios de vuelo libre: direcciones de viento aptas ("N, NE"). */
  windDirs?: string;
  /** Radioayudas. */
  identifier?: string;
  frequency?: string;
}

export interface PointsResponse {
  type: 'FeatureCollection';
  features: { type: 'Feature'; properties: PointProps; geometry: { type: 'Point'; coordinates: [number, number] } }[];
  /**
   * live: OpenAIP del país. file: copia local de Colombia.
   * none: OpenAIP no tiene datos de este tipo para el país.
   * unavailable: no se pudo revisar (OpenAIP falló, no entrega países tan grandes o no se sabe el país).
   */
  source: 'live' | 'file' | 'none' | 'unavailable';
  /** Obstáculos de Colombia: la lista en vivo lleva sumada la copia de junio de 2026. */
  withCopy?: boolean;
}

const OBSTACLE_TYPE: Record<number, string> = { 0: 'Obstáculo', 1: 'Chimenea', 2: 'Edificio', 3: 'Aerogenerador', 4: 'Torre' };
const SITE_TYPE: Record<number, string> = { 0: 'Despegue', 1: 'Aterrizaje' };
const SITE_CATEGORY: Record<number, string> = { 0: 'parapente', 1: 'ala delta' };
const WIND_DIR = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const NAVAID_TYPE: Record<number, string> = {
  0: 'DME', 1: 'TACAN', 2: 'NDB', 3: 'VOR', 4: 'VOR-DME', 5: 'VORTAC', 6: 'DVOR', 7: 'DVOR-DME', 8: 'DVORTAC',
};

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const valueOf = (v: unknown): number | null => num((v as { value?: unknown } | null)?.value);

/** OpenAIP marks most obstacles as type 0; the OpenStreetMap tags say what they are. */
function obstacleKind(type: number | null, tags: Record<string, unknown>): string {
  if (type && OBSTACLE_TYPE[type]) return OBSTACLE_TYPE[type];
  if (tags['generator:source'] === 'wind' || tags.value === 'wind_turbine') return 'Aerogenerador';
  const manMade = tags.man_made ?? (tags.key === 'man_made' ? tags.value : undefined);
  if (manMade === 'chimney') return 'Chimenea';
  if (manMade === 'tower' || manMade === 'mast' || manMade === 'communications_tower' || tags['tower:type']) return 'Torre';
  if (tags.building || tags.key === 'building') return 'Edificio';
  return OBSTACLE_TYPE[0];
}

/** Height above ground: OpenAIP's field, or the OpenStreetMap `height` tag ("70", "70 m"). */
function obstacleHeight(r: Record<string, unknown>, tags: Record<string, unknown>): number | null {
  const h = valueOf(r.height);
  if (h != null) return h;
  const raw = tags.height ?? (tags.key === 'height' ? tags.value : undefined);
  const m = typeof raw === 'string' ? /^\s*(\d+(?:\.\d+)?)\s*m?\s*$/.exec(raw) : null;
  return m ? Number(m[1]) : null;
}

/** Traduce un registro de OpenAIP (en vivo o de la copia local) a PointProps. */
export function toPointProps(kind: PointKind, r: Record<string, unknown>): PointProps {
  const type = num(r.type);
  const base = { id: String(r._id ?? ''), elevationM: valueOf(r.elevation), heightM: null };
  if (kind === 'obstacles') {
    const tags = (r.osmTags ?? {}) as Record<string, unknown>;
    const label = obstacleKind(type, tags);
    const name = typeof r.name === 'string' && r.name !== 'Obstacle' ? r.name : label;
    return { ...base, heightM: obstacleHeight(r, tags), name, typeLabel: label };
  }
  if (kind === 'hang-glidings') {
    const cats = (Array.isArray(r.category) ? r.category : []).map((c) => SITE_CATEGORY[c as number]).filter(Boolean);
    const dirs = (Array.isArray(r.suitableWindDirection) ? r.suitableWindDirection : []).map((d) => WIND_DIR[d as number]).filter(Boolean);
    return {
      ...base,
      name: String(r.name ?? 'Sitio de vuelo libre'),
      typeLabel: [SITE_TYPE[type ?? -1] ?? 'Sitio', cats.join(' y ')].filter(Boolean).join(' · '),
      ...(dirs.length ? { windDirs: dirs.join(', ') } : {}),
    };
  }
  const f = r.frequency as { value?: unknown; unit?: unknown } | undefined;
  return {
    ...base,
    name: String(r.name ?? r.identifier ?? 'Radioayuda'),
    typeLabel: NAVAID_TYPE[type ?? -1] ?? 'Radioayuda',
    ...(typeof r.identifier === 'string' ? { identifier: r.identifier } : {}),
    ...(f?.value != null ? { frequency: `${f.value} ${f.unit === 1 ? 'kHz' : 'MHz'}` } : {}),
  };
}

export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** "menos de 10 m", "350 m" o "1,2 km". */
export function formatMeters(m: number): string {
  if (m < 10) return 'menos de 10 m';
  const r = Math.round(m / 10) * 10;
  return r < 1000 ? `${r} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

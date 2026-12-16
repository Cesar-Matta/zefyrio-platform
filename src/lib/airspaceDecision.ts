// Airspace part of the GO / CAUTION / NO-GO decision.
//
// The weather engine (lib/api/telemetry.ts) only looks at the weather, so on
// its own it could say "DESPEGUE AUTORIZADO" with the pilot standing inside a
// restricted zone. This module turns the zones around the pilot into a cap on
// that status, and the Vuelo panel shows the worse of the two.
//
// Rules (ICAO Annex 2 / Annex 11 meaning of each zone, as the AIPs use it):
//  - Prohibited (P), Restricted (R) and TFR: flight is banned or allowed only
//    under the authority's conditions. Inside one → NO-GO, naming the zone.
//    Within EDGE_NM of its edge → CAUTION (GPS error and drift can carry a
//    drone across a line that close).
//  - Danger (D): the AIP says activity dangerous to flight may exist there;
//    entry is not forbidden. Inside one → CAUTION, unless the AIP gives a floor
//    above the ground (for example 10000FT AMSL), which a drone never reaches.
//  - CTR: controlled airspace from the ground up; drones need ATC permission.
//    Inside → CAUTION. TMA usually starts well above a drone's height, so it
//    only counts when its floor is at the ground.
//  - Colombia (Aerocivil, Visor Geográfico UAS, with the rule it publishes):
//    drone no-fly zone (110), 6 km around an airport (120) and 3 km around a
//    heliport (122) → like a restricted zone. Between 6 and 9 km of an airport
//    (121) → CAUTION, max 200 ft. Sport aviation zone (123) → CAUTION.
//  - Honduras (drone rule of the AHAC): within 5 km of an airport (130),
//    3 km of an aerodrome (131), 1 km of a heliport (132), biological
//    reserves (133) and sensitive sites (135) → like a restricted zone.
//    Other declared protected areas (134) → CAUTION.
//  - Airspace not checked (no location, still loading, service down, or no
//    source covers the spot) → never GO: CAUTION at most.

import { aipLabel, type AipBackupInfo } from '@/lib/airac';

export type DecisionStatus = 'GO' | 'CAUTION' | 'NO-GO';

export interface ZoneHit {
  /** OpenAIP type code: 1 R, 2 D, 3 P, 4 CTR, 7 TMA, 31 TFR; Aerocivil 110–123; Honduras 130–135. */
  type: number;
  name: string;
  /** 0 = inside; otherwise distance to the edge in NM; null = unknown. */
  distanceNm: number | null;
  /** true when the zone starts at the ground, false when it starts higher, null if unknown. */
  floorAtGround: boolean | null;
}

export type AirspaceInput =
  | { kind: 'no-location' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; verified: boolean; zones: ZoneHit[] };

export interface AirspaceVerdict {
  level: DecisionStatus;
  /** True while the airspace is still being checked. */
  pending: boolean;
  /** Sentence for the status card; empty when the airspace does not limit the flight. */
  message: string;
  /** A few words for the factor table. */
  short: string;
}

/** Distance to a P/R/TFR edge that still calls for caution, NM. */
export const EDGE_NM = 0.5;
/** Same for the small Colombian no-fly polygons and heliport circles: Bogotá
 *  alone has ~300, so 0.5 NM would flag almost every spot in the city. */
const EDGE_SMALL_NM = 0.1;
const SMALL = new Set([110, 122, 132, 135]);

const BANNED = new Set([1, 3, 31, 110, 120, 122, 130, 131, 132, 133, 135]);
const KIND: Record<number, string> = {
  1: 'la zona restringida',
  2: 'la zona peligrosa',
  3: 'la zona prohibida',
  4: 'la zona de control (CTR)',
  7: 'el área terminal (TMA)',
  31: 'la restricción temporal (TFR)',
  110: 'la zona de no vuelo para drones',
  120: 'la zona de 6 km alrededor del',
  121: 'la zona de 6 a 9 km alrededor del',
  122: 'la zona de 3 km alrededor del',
  123: 'la zona de aviación deportiva',
  130: 'la zona de 5 km alrededor del',
  131: 'la zona de 3 km alrededor del',
  132: 'la zona de 1 km alrededor del',
  133: 'la zona de no vuelo',
  134: 'la zona protegida',
  135: 'la zona del sitio sensible',
};
const RANK: Record<DecisionStatus, number> = { GO: 0, CAUTION: 1, 'NO-GO': 2 };

export function worseStatus(a: DecisionStatus, b: DecisionStatus): DecisionStatus {
  return RANK[b] > RANK[a] ? b : a;
}

function kindOf(z: ZoneHit): string {
  return KIND[z.type] ?? 'la zona';
}

function nm(d: number): string {
  return d < 0.1 ? 'menos de 0.1' : d.toFixed(1);
}

export function airspaceVerdict(input: AirspaceInput, bufferKm = 0): AirspaceVerdict {
  if (input.kind === 'no-location') {
    return { level: 'CAUTION', pending: false, short: 'Sin ubicación',
      message: 'Sin tu ubicación no podemos revisar el espacio aéreo. Revisa el mapa oficial antes de volar.' };
  }
  if (input.kind === 'loading') {
    return { level: 'CAUTION', pending: true, short: 'Revisando',
      message: 'Revisando las zonas restringidas cerca de ti…' };
  }
  if (input.kind === 'error') {
    return { level: 'CAUTION', pending: false, short: 'Sin verificar',
      message: 'El servicio de espacio aéreo no respondió. Revisa el mapa oficial de tu país antes de volar.' };
  }

  const zones = input.zones;
  const inside = zones.filter((z) => z.distanceNm === 0);

  // 1. Inside a prohibited / restricted / TFR zone.
  const banned = inside.filter((z) => BANNED.has(z.type))
    .sort((a, b) => (a.type === 3 ? -1 : 0) - (b.type === 3 ? -1 : 0))[0];
  if (banned) {
    return { level: 'NO-GO', pending: false, short: `Dentro de ${banned.name}`,
      message: `Estás dentro de ${kindOf(banned)} ${banned.name}. No se puede volar aquí sin permiso de la autoridad.` };
  }

  // 2. Close to the edge of one, or near one whose distance is unknown.
  const bufferNm = Math.max(0, bufferKm) / 1.852;
  const edge = zones
    .filter((z) => BANNED.has(z.type) && (z.distanceNm === null || z.distanceNm <= Math.max(SMALL.has(z.type) ? EDGE_SMALL_NM : EDGE_NM, bufferNm)))
    .sort((a, b) => (a.distanceNm ?? 0) - (b.distanceNm ?? 0))[0];
  if (edge) {
    const where = edge.distanceNm === null ? 'cerca de' : `a ${nm(edge.distanceNm)} NM de`;
    return { level: 'CAUTION', pending: false, short: `Cerca de ${edge.name}`,
      message: `Estás ${where} ${kindOf(edge)} ${edge.name}. Mantente fuera de su límite.` };
  }

  // 3. Colombia: 6–9 km from an airport, or a sport aviation zone.
  const ctr = inside.find((z) => (z.type === 4 && z.floorAtGround !== false) || (z.type === 7 && z.floorAtGround === true));
  // Any danger zone, CTR or sport zone the pilot is also in goes into the same message.
  const danger = inside.find((z) => z.type === 2 && z.floorAtGround !== false);
  const ring = inside.find((z) => z.type === 121);
  const sport = inside.find((z) => z.type === 123);
  const also = [
    danger ? ` También estás dentro de ${kindOf(danger)} ${danger.name}: consulta con la autoridad.` : '',
    ctr ? ` También estás dentro de ${kindOf(ctr)} ${ctr.name}: necesitas autorización del control de tránsito aéreo.` : '',
  ].join('');
  if (ring) {
    const sportToo = sport ? ` También estás en ${kindOf(sport)} ${sport.name}: coordina con la torre de control.` : '';
    return { level: 'CAUTION', pending: false, short: 'Entre 6 y 9 km de un aeropuerto',
      message: `Estás en ${kindOf(ring)} ${ring.name}: puedes volar sin pasar de 200 ft (61 m) sobre el umbral más bajo de la pista.${sportToo}${also}` };
  }
  if (sport) {
    return { level: 'CAUTION', pending: false, short: `Dentro de ${sport.name}`,
      message: `Estás en ${kindOf(sport)} ${sport.name}. Coordina con la torre de control antes de volar.${also}` };
  }

  // 4. Inside a danger zone, CTR, ground-level TMA or protected area.
  const protectedArea = inside.find((z) => z.type === 134);
  if (danger) {
    return { level: 'CAUTION', pending: false, short: `Dentro de ${danger.name}`,
      message: `Estás dentro de ${kindOf(danger)} ${danger.name}: puede haber actividad peligrosa para el vuelo. Consulta con la autoridad antes de despegar.` };
  }
  if (ctr) {
    return { level: 'CAUTION', pending: false, short: `Dentro de ${ctr.name}`,
      message: `Estás dentro de ${kindOf(ctr)} ${ctr.name}: necesitas autorización del control de tránsito aéreo para volar.` };
  }
  if (protectedArea) {
    return { level: 'CAUTION', pending: false, short: `Dentro de ${protectedArea.name}`,
      message: `Estás dentro de ${kindOf(protectedArea)} ${protectedArea.name}: verifica permisos y evita perturbar la fauna.` };
  }

  // 5. Nothing limits the flight, but only if a source really covers the spot.
  if (!input.verified) {
    return { level: 'CAUTION', pending: false, short: 'Sin verificar',
      message: 'No pudimos confirmar el espacio aéreo aquí. Revisa el mapa oficial de tu país antes de volar.' };
  }
  return { level: 'GO', pending: false, short: zones.length ? 'Fuera de zonas' : 'Libre', message: '' };
}

/** The airspace as it was checked when a flight was saved to the log. */
export interface SavedAirspace {
  level: DecisionStatus;
  short: string;
  message: string;
  verified: boolean;
  /** "OpenAIP", "AIP Honduras · AIRAC 20 mar 2025" or "Sin verificar". */
  source: string;
  /** Nearest zones, closest first (at most 5). */
  zones: { name: string; type: number; distanceNm: number | null }[];
  /** When the check was made (ISO). For a flight entered later it is not the flight's time. */
  checkedAt: string;
}

/** Snapshot for the flight log. Null while the airspace is still being checked. */
export function airspaceSnapshot(
  input: AirspaceInput,
  backup: AipBackupInfo | null,
  checkedAt: Date = new Date(),
  bufferKm = 0,
): SavedAirspace | null {
  const v = airspaceVerdict(input, bufferKm);
  if (v.pending) return null;
  const ready = input.kind === 'ready';
  const verified = ready && input.verified;
  const zones = ready
    ? [...input.zones]
        .sort((a, b) => (a.distanceNm ?? Infinity) - (b.distanceNm ?? Infinity))
        .slice(0, 5)
        .map((z) => ({ name: z.name, type: z.type, distanceNm: z.distanceNm }))
    : [];
  return {
    level: v.level,
    short: v.short,
    message: v.message,
    verified,
    source: backup ? aipLabel(backup) : verified ? 'OpenAIP' : 'Sin verificar',
    zones,
    checkedAt: checkedAt.toISOString(),
  };
}

/** True when a published floor ("GND", "SFC", "0 FT", "500FT AGL") lets a drone reach the zone. */
export function aipFloorAtGround(lower: string | undefined | null): boolean | null {
  if (!lower) return null;
  const s = lower.trim().toUpperCase();
  if (/^(GND|SFC|SURFACE)\b/.test(s)) return true;
  const m = s.match(/^(\d+)\s*(FT|M)?\s*(AGL|AMSL|MSL)?/);
  if (m) {
    const ft = m[2] === 'M' ? Number(m[1]) * 3.281 : Number(m[1]);
    return ft <= 500;
  }
  if (/^FL\s*\d+/.test(s)) return false;
  return null;
}

/** Same for an OpenAIP lowerLimit {value, unit (0 m, 1 ft, 6 FL), referenceDatum (0 GND, 1 MSL, 2 STD)}. */
export function openAipFloorAtGround(limit: { value?: number; unit?: number; referenceDatum?: number } | undefined | null): boolean | null {
  if (!limit || typeof limit.value !== 'number') return null;
  if (limit.unit === 6 || limit.referenceDatum === 2) return limit.value === 0;
  const ft = limit.unit === 0 ? limit.value * 3.281 : limit.value;
  return ft <= 500;
}

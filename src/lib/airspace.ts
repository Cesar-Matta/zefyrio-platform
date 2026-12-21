// How dangerous each OpenAIP airspace type is for a drone, shared by the
// airspace list and the airspace summary card. Keys are OpenAIP v2 type codes
// (see /api/notams). Lower priority = more dangerous.
export type AirspaceTone = 'red' | 'orange' | 'amber' | 'yellow';

export const AIRSPACE_SEVERITY: Record<number, { tone: AirspaceTone; label: string; priority: number }> = {
  3:  { tone: 'red',    label: 'PROHIBIDO',   priority: 1 }, // Prohibited
  1:  { tone: 'red',    label: 'RESTRINGIDO', priority: 2 }, // Restricted
  31: { tone: 'red',    label: 'TFR',         priority: 2 }, // Temporary flight restriction
  2:  { tone: 'orange', label: 'PELIGRO',     priority: 3 }, // Danger
  4:  { tone: 'amber',  label: 'CTR',         priority: 4 }, // Control Zone
  7:  { tone: 'yellow', label: 'TMA',         priority: 6 }, // Terminal Maneuvering
  // Colombia, Aerocivil (lib/aerocivil.ts)
  110: { tone: 'red',    label: 'NO VUELO DRON', priority: 1 },
  120: { tone: 'red',    label: 'AEROPUERTO 6 KM', priority: 2 },
  122: { tone: 'red',    label: 'HELIPUERTO 3 KM', priority: 2 },
  121: { tone: 'amber',  label: 'AEROPUERTO 9 KM', priority: 4 },
  123: { tone: 'amber',  label: 'AVIACIÓN DEPORTIVA', priority: 5 },
  // Honduras: aerodromes, protected areas and sensitive sites (lib/aipBackup.ts)
  130: { tone: 'red',    label: 'AEROPUERTO 5 KM',    priority: 2 },
  131: { tone: 'red',    label: 'AERÓDROMO 3 KM',     priority: 2 },
  132: { tone: 'red',    label: 'HELIPUERTO 1 KM',    priority: 2 },
  133: { tone: 'red',    label: 'RESERVA BIOLÓGICA',  priority: 1 },
  134: { tone: 'amber',  label: 'ÁREA PROTEGIDA',     priority: 5 },
  135: { tone: 'red',    label: 'SITIO SENSIBLE',     priority: 2 },
};

/** Drone-relevant search radius around the pilot, in nautical miles. */
export const DRONE_AIRSPACE_RADIUS_NM = 15;

/** Zones this dangerous or more (prohibited, restricted, TFR, danger) are "critical". */
export const CRITICAL_PRIORITY = 3;

/**
 * The zones the app counts and lists, nearest first: those inside the radius,
 * once each. Official lists repeat a zone (one polygon per sector or source),
 * and every screen must give the same number. NOTAMs have no zone type and are
 * not zones.
 */
/**
 * Real NOTAMs among the items, once each: official AIP and Aerocivil rows are
 * zones, not NOTAMs, even without a zone type.
 */
export function realNotices<T extends { properties: { airspaceType?: number; notamNumber?: string; notamEvent?: { type?: string; text?: string } } }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((it) => {
    const p = it.properties;
    if (typeof p.airspaceType === 'number' || !p.notamEvent?.text) return false;
    if (p.notamEvent.type === 'AIP' || p.notamEvent.type === 'AEROCIVIL') return false;
    const key = (p.notamNumber || p.notamEvent.text).trim().toUpperCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function uniqueZones<T extends { properties: { airspaceType?: number; distanceNm?: number | null; notamNumber?: string; notamEvent?: { location?: string } } }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items
    .filter((z) => typeof z.properties.airspaceType === 'number' && (z.properties.distanceNm == null || z.properties.distanceNm <= DRONE_AIRSPACE_RADIUS_NM))
    .sort((a, b) => (a.properties.distanceNm ?? 9999) - (b.properties.distanceNm ?? 9999)
      || (AIRSPACE_SEVERITY[a.properties.airspaceType!]?.priority ?? 99) - (AIRSPACE_SEVERITY[b.properties.airspaceType!]?.priority ?? 99))
    .filter((z) => {
      const p = z.properties;
      const key = [p.notamNumber, p.airspaceType, p.notamEvent?.location].map((v) => String(v ?? '').trim().toUpperCase()).join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

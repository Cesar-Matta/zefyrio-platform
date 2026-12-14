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

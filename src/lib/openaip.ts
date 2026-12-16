// OpenAIP v2 numeric codes → the short codes the map filters use.
// Reference: OpenAIP core API (airspace `type` 0–36, `icaoClass` 0–8).

/** Map layer codes used by InteractiveMapView */
const TYPE_CODE: Record<number, string> = {
  1: 'R',    // Restricted
  2: 'D',    // Danger
  3: 'P',    // Prohibited
  4: 'CTR',  // Control zone
  7: 'TMA',  // Terminal manoeuvring area
  8: 'SUA',  // TRA (temporary reserved)
  9: 'SUA',  // TSA (temporary segregated)
  13: 'CTR', // ATZ (aerodrome traffic zone)
  14: 'CTR', // MATZ (military ATZ)
  17: 'SUA', // Alert area
  18: 'D',   // Warning area
  19: 'R',   // Protected area
  26: 'TMA', // CTA (control area)
  31: 'R',   // TFR (temporary flight restriction)
  36: 'CTR', // MCTR (military CTR)
  // Not OpenAIP: Honduras drone zones (lib/aipBackup.ts)
  130: 'HN_CTL',
  131: 'HN_AD',
  132: 'HN_HEL',
  133: 'HN_BIO',
  134: 'HN_PA',
  135: 'HN_SENS',
};

/** Human readable label for the tooltip */
const TYPE_LABEL: Record<number, string> = {
  0: 'Espacio aéreo', 1: 'Área restringida', 2: 'Área de peligro', 3: 'Área prohibida',
  4: 'CTR', 5: 'TMZ', 6: 'RMZ', 7: 'TMA', 8: 'TRA', 9: 'TSA', 10: 'FIR', 11: 'UIR',
  12: 'ADIZ', 13: 'ATZ', 14: 'MATZ', 15: 'Aerovía', 16: 'Ruta militar', 17: 'Área de alerta',
  18: 'Área de advertencia', 19: 'Área protegida', 20: 'HTZ', 21: 'Sector de planeo',
  22: 'TRP', 23: 'TIZ', 24: 'TIA', 25: 'Área de entrenamiento militar', 26: 'CTA', 27: 'ACC',
  28: 'Actividad deportiva o recreativa', 29: 'Restricción de sobrevuelo bajo', 30: 'MRT',
  31: 'TFR', 32: 'Sector VFR', 33: 'Sector FIS', 34: 'LTA', 35: 'UTA', 36: 'MCTR',
  130: 'No vuelo drones · aeropuerto', 131: 'No vuelo drones · aeródromo',
  132: 'No vuelo drones · helipuerto', 133: 'Reserva biológica · no vuelo drones',
  134: 'Zona de precaución / Área protegida', 135: 'Sitio sensible · no vuelo drones',
};

const MILITARY_TYPES = new Set([14, 16, 25, 36]);
const CLASS_CODE: Record<number, string> = { 0: 'A', 1: 'B', 2: 'C', 3: 'D', 4: 'E', 5: 'F', 6: 'G' };
/** Only parachuting is used by the map today */
const ACTIVITY_CODE: Record<number, string> = { 1: 'PAR' };

export interface NormalizedAirspaceProps {
  type?: string | number;
  typeLabel?: string;
  icaoClass?: string | number;
  activity?: string | number;
  [key: string]: unknown;
}

/**
 * Converts OpenAIP numeric codes into the string codes the map filters on.
 * Values that are already strings (FAA fallback) pass through unchanged.
 */
export function normalizeAirspaceProps<P extends Record<string, unknown>>(p: P): P & NormalizedAirspaceProps {
  const out: Record<string, unknown> = { ...p };
  const t = p.type;
  if (typeof t === 'number') {
    out.type = TYPE_CODE[t] ?? 'OTHER';
    out.typeLabel = TYPE_LABEL[t] ?? 'Espacio aéreo';
    if (MILITARY_TYPES.has(t)) out.activity = 'MIL';
  }
  // OpenAIP contributors sometimes file TMAs/CTRs under generic type=0 ("OTHER");
  // promote them by name so the TMA/CTR map layers actually display them.
  if (out.type === 'OTHER' && typeof out.name === 'string') {
    if (/\b(TMA|CTA)\b/i.test(out.name)) {
      out.type = 'TMA';
      out.typeLabel = 'TMA';
    } else if (/\b(CTR|ATZ)\b/i.test(out.name)) {
      out.type = 'CTR';
      out.typeLabel = 'CTR';
    }
  }
  const c = p.icaoClass;
  if (typeof c === 'number') out.icaoClass = CLASS_CODE[c] ?? 'SC'; // 8 = no ICAO class
  const a = p.activity;
  if (typeof a === 'number' && out.activity !== 'MIL') out.activity = ACTIVITY_CODE[a] ?? undefined;
  return out as P & NormalizedAirspaceProps;
}

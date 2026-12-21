// Unit conversions shared across the app.
// All internal calculations and limits stay in metric (km/h, °C, km, m) and are
// converted only at display time according to the pilot's settings.

export type WindUnit = 'kt' | 'kmh' | 'ms' | 'mph' | 'bft';
export type TempUnit = 'c' | 'f';
export type DistanceUnit = 'km' | 'mi';

export const KMH_PER_KT = 1.852;
export const KMH_PER_MPH = 1.609344;
export const KM_PER_MI = 1.609344;

export const kmhToKt = (kmh: number): number => kmh / KMH_PER_KT;

/** Rounded knots for display, e.g. 30 km/h -> 16. */
export const kt = (kmh: number): number => Math.round(kmh / KMH_PER_KT);

/** Beaufort wind scale (0–12) from km/h (WMO thresholds). */
const BEAUFORT_MAX_KMH = [1, 5, 11, 19, 28, 38, 49, 61, 74, 88, 102, 117];
const BEAUFORT_MID_KMH = [0, 3, 8, 15, 24, 33, 44, 55, 68, 81, 95, 110, 125];

export function kmhToBeaufort(kmh: number): number {
  const v = Math.max(0, kmh);
  for (let i = 0; i < BEAUFORT_MAX_KMH.length; i++) {
    if (v <= BEAUFORT_MAX_KMH[i]) return i;
  }
  return 12;
}

export function beaufortToKmh(bft: number): number {
  const idx = Math.max(0, Math.min(12, Math.round(bft)));
  return BEAUFORT_MID_KMH[idx];
}

export const WIND_UNIT_LABEL: Record<WindUnit, string> = {
  kt: 'kt',
  kmh: 'km/h',
  ms: 'm/s',
  mph: 'mph',
  bft: 'Bft',
};

export function fromKmh(kmh: number, unit: WindUnit = 'kt'): number {
  switch (unit) {
    case 'kmh': return Math.round(kmh);
    case 'ms':  return Math.round((kmh / 3.6) * 10) / 10;
    case 'mph': return Math.round(kmh / KMH_PER_MPH);
    case 'bft': return kmhToBeaufort(kmh);
    case 'kt':
    default:    return Math.round(kmh / KMH_PER_KT);
  }
}

export function toKmh(val: number, unit: WindUnit = 'kt'): number {
  switch (unit) {
    case 'kmh': return Math.round(val);
    case 'ms':  return Math.round(val * 3.6);
    case 'mph': return Math.round(val * KMH_PER_MPH);
    case 'bft': return beaufortToKmh(val);
    case 'kt':
    default:    return Math.round(val * KMH_PER_KT);
  }
}

export function formatWind(kmh: number, unit: WindUnit = 'kt'): string {
  return `${fromKmh(kmh, unit)} ${WIND_UNIT_LABEL[unit]}`;
}

export function fromC(c: number, unit: TempUnit = 'c'): number {
  return unit === 'f' ? Math.round((c * 9) / 5 + 32) : Math.round(c);
}

export function tempUnitLabel(unit: TempUnit = 'c'): string {
  return unit === 'f' ? '°F' : '°C';
}

export function formatDistKm(km: number, unit: DistanceUnit = 'km'): string {
  if (unit === 'mi') return `${(km / KM_PER_MI).toFixed(km >= 16 ? 0 : 1)} mi`;
  return `${km >= 10 ? Math.round(km) : km.toFixed(1)} km`;
}

/** Visibility, capped like the official reports: models give 35 km where a METAR says "10 km or more". */
export function formatVisibility(km: number, unit: DistanceUnit = 'km'): string {
  if (km >= 10) return unit === 'mi' ? '6+ mi' : '10+ km';
  return unit === 'mi' ? `${(km / KM_PER_MI).toFixed(1)} mi` : `${km.toFixed(1)} km`;
}

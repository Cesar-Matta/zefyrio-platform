// Unit conversions shared across the app.
// All internal calculations and limits stay in metric (km/h, °C, km, m) and are
// converted only at display time according to the pilot's settings.

export type WindUnit = 'kt' | 'kmh' | 'ms' | 'mph';
export type TempUnit = 'c' | 'f';
export type DistanceUnit = 'km' | 'mi';

export const KMH_PER_KT = 1.852;
export const KMH_PER_MPH = 1.609344;
export const KM_PER_MI = 1.609344;

export const kmhToKt = (kmh: number): number => kmh / KMH_PER_KT;

/** Rounded knots for display, e.g. 30 km/h -> 16. */
export const kt = (kmh: number): number => Math.round(kmh / KMH_PER_KT);

export const WIND_UNIT_LABEL: Record<WindUnit, string> = {
  kt: 'kt',
  kmh: 'km/h',
  ms: 'm/s',
  mph: 'mph',
};

export function fromKmh(kmh: number, unit: WindUnit = 'kt'): number {
  switch (unit) {
    case 'kmh': return Math.round(kmh);
    case 'ms':  return Math.round((kmh / 3.6) * 10) / 10;
    case 'mph': return Math.round(kmh / KMH_PER_MPH);
    case 'kt':
    default:    return Math.round(kmh / KMH_PER_KT);
  }
}

export function toKmh(val: number, unit: WindUnit = 'kt'): number {
  switch (unit) {
    case 'kmh': return Math.round(val);
    case 'ms':  return Math.round(val * 3.6);
    case 'mph': return Math.round(val * KMH_PER_MPH);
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

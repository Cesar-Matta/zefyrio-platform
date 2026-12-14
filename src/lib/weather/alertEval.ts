// GO / CAUTION / NO-GO for the daily push alert. Same limits and the same
// order as the app's decision engine (src/lib/api/telemetry.ts), so an alert
// never says GO while the app says otherwise. A missing value is never "fine".
import { DRONE_LIMITS } from '@/lib/limits';
import { kt } from '@/lib/units';

export type FlightStatus = 'GO' | 'CAUTION' | 'NO-GO';

export interface AlertInput {
  precipMm: number | null;
  gustsKmh: number | null;
  windKmh: number | null;
  wind120Kmh: number | null;
  visM: number | null;
  kp: number | null;
}

export interface AlertEval {
  status: FlightStatus;
  reason: string;
}

/** Open-Meteo "current" values for one place. Speeds come back in km/h. */
export function alertWeatherUrl(lat: number, lon: number): string {
  const vars = 'precipitation,wind_speed_10m,wind_gusts_10m,wind_speed_120m,visibility';
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=${vars}&wind_speed_unit=kmh&timezone=auto`;
}

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/** Reads Open-Meteo's "current" block; a field it doesn't give stays null. */
export function parseAlertWeather(json: unknown): Omit<AlertInput, 'kp'> | null {
  const c = (json as { current?: Record<string, unknown> })?.current;
  if (!c || typeof c !== 'object') return null;
  return {
    precipMm: num(c.precipitation),
    windKmh: num(c.wind_speed_10m),
    gustsKmh: num(c.wind_gusts_10m),
    wind120Kmh: num(c.wind_speed_120m),
    visM: num(c.visibility),
  };
}

export function evaluateForAlert(i: AlertInput): AlertEval {
  const L = DRONE_LIMITS;
  if (i.precipMm !== null && i.precipMm > 0) {
    return { status: 'NO-GO', reason: 'Está lloviendo en tu zona.' };
  }
  if (i.gustsKmh !== null && i.gustsKmh > L.gustsKmh) {
    return { status: 'NO-GO', reason: `Ráfagas de ${kt(i.gustsKmh)} kt.` };
  }
  if (i.wind120Kmh !== null && i.wind120Kmh > L.wind120mKmh) {
    return { status: 'CAUTION', reason: `Viento de ${kt(i.wind120Kmh)} kt a 400 ft.` };
  }
  if (i.kp !== null && i.kp > L.kpStorm) {
    return { status: 'CAUTION', reason: `Kp alto (${i.kp.toFixed(1)}): el GPS puede fallar.` };
  }
  if (i.gustsKmh !== null && i.gustsKmh > L.gustsCautionKmh) {
    return { status: 'CAUTION', reason: `Ráfagas de ${kt(i.gustsKmh)} kt.` };
  }
  if (i.visM !== null && i.visM < L.visCautionM) {
    return { status: 'CAUTION', reason: 'Visibilidad reducida.' };
  }
  const missing: string[] = [];
  if (i.gustsKmh === null) missing.push('ráfagas');
  if (i.wind120Kmh === null) missing.push('viento a 400 ft');
  if (i.visM === null) missing.push('visibilidad');
  if (i.precipMm === null) missing.push('lluvia');
  if (missing.length > 0) {
    return { status: 'CAUTION', reason: `No tenemos dato de ${missing.join(', ')}.` };
  }
  if (i.kp === null) {
    return { status: 'CAUTION', reason: 'No pudimos leer el índice Kp.' };
  }
  const wind = i.windKmh !== null ? ` Viento ${kt(i.windKmh)} kt, ráfagas ${kt(i.gustsKmh as number)} kt.` : '';
  return { status: 'GO', reason: `Condiciones dentro de los límites.${wind}` };
}

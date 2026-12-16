// GO / CAUTION / NO-GO for the daily push alert. Same limits and the same
// order as the app's decision engine (src/lib/api/telemetry.ts), so an alert
// never says GO while the app says otherwise. A missing value is never "fine".
import { DRONE_LIMITS, type DroneLimits } from '@/lib/limits';
import { kt } from '@/lib/units';

export type FlightStatus = 'GO' | 'CAUTION' | 'NO-GO';

export interface AlertInput {
  precipMm: number | null;
  gustsKmh: number | null;
  windKmh: number | null;
  wind120Kmh: number | null;
  visM: number | null;
  kp: number | null;
  tempC?: number | null;
  cloudPct?: number | null;
  wind80Kmh?: number | null;
}

export interface AlertEval {
  status: FlightStatus;
  reason: string;
}

/** Open-Meteo "current" values for one place. Speeds come back in km/h. */
export function alertWeatherUrl(lat: number, lon: number): string {
  const vars = 'precipitation,wind_speed_10m,wind_gusts_10m,wind_speed_80m,wind_speed_120m,visibility,temperature_2m,cloud_cover';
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
    tempC: num(c.temperature_2m),
    cloudPct: num(c.cloud_cover),
    wind80Kmh: num(c.wind_speed_80m),
  };
}

export function evaluateForAlert(i: AlertInput, L: DroneLimits = DRONE_LIMITS): AlertEval {
  const aloft = L.windAltitudeM === 10 ? i.windKmh : L.windAltitudeM === 80 ? i.wind80Kmh ?? null : i.wind120Kmh;
  if (i.precipMm !== null && i.precipMm > L.maxPrecipMm) {
    return { status: 'NO-GO', reason: 'Está lloviendo en tu zona.' };
  }
  if (i.gustsKmh !== null && i.gustsKmh > L.gustsKmh) {
    return { status: 'NO-GO', reason: `Ráfagas de ${kt(i.gustsKmh)} kt.` };
  }
  if (i.precipMm !== null && i.precipMm > 0) {
    return { status: 'CAUTION', reason: 'Está lloviendo en tu zona.' };
  }
  if (aloft !== null && aloft > L.wind120mKmh && L.windAltitudeM !== 10) {
    return { status: 'CAUTION', reason: `Viento de ${kt(aloft)} kt a ${L.windAltitudeM} m.` };
  }
  if (i.windKmh !== null && i.windKmh > L.windSfcKmh) {
    return { status: 'CAUTION', reason: `Viento sostenido de ${kt(i.windKmh)} kt.` };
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
  if (i.tempC != null && (i.tempC < L.minTempC || i.tempC > L.maxTempC)) {
    return { status: 'CAUTION', reason: 'Temperatura fuera de tus límites.' };
  }
  if (L.maxCloudCoverPct < 100 && i.cloudPct != null && i.cloudPct > L.maxCloudCoverPct) {
    return { status: 'CAUTION', reason: 'Nubosidad fuera de tus límites.' };
  }
  if (i.tempC == null) missing.push('temperatura');
  if (L.maxCloudCoverPct < 100 && i.cloudPct == null) missing.push('nubosidad');
  if (i.windKmh === null) missing.push('viento de superficie');
  if (i.gustsKmh === null) missing.push('ráfagas');
  if (aloft === null) missing.push('viento a la altura configurada');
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

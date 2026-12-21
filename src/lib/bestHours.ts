// Hour-by-hour GO / CAUTION / NO-GO for the next 24 hours, with the same
// rules and order as the decision engine in fetchLiveTelemetry, so an hour
// here never looks better than "now" would with the same numbers.
import type { WindForecastHour, KpForecastHour } from '@/store/useStore';
import type { DroneLimits } from '@/lib/limits';
import { kt } from '@/lib/units';

export type HourStatus = 'GO' | 'CAUTION' | 'NO-GO';

export interface HourVerdict {
  time: string;          // ISO, UTC
  status: HourStatus;
  reason: string;        // the rule that decided it, in plain words
  night: boolean;
  daylight: boolean;     // the sun is up for the whole hour
  dataGap: boolean;      // CAUTION only because a value is missing
}

const RAD = Math.PI / 180;

/** Sun height above the horizon in degrees (NOAA approximation, ±0.5°). */
export function sunElevation(date: Date, lat: number, lon: number): number {
  const jd = date.getTime() / 86_400_000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  const ha = (gmst * 15 + lon) * RAD - ra;
  const latR = lat * RAD;
  const sinAlt = Math.sin(latR) * Math.sin(dec) + Math.cos(latR) * Math.cos(dec) * Math.cos(ha);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) / RAD;
}

function kpAt(time: string, blocks: KpForecastHour[]): number | null {
  const t = Date.parse(time);
  const b = blocks.find(k => {
    const s = Date.parse(k.time);
    return t >= s && t < s + 3 * 3_600_000;
  });
  return b ? b.kp : null;
}

export function judgeHours(
  hours: WindForecastHour[],
  kpBlocks: KpForecastHour[],
  limits: DroneLimits,
  lat: number,
  lon: number,
): HourVerdict[] {
  return hours.slice(0, 24).map(h => {
    // Civil twilight ends at −6°: darker than that is night flying.
    const night = sunElevation(new Date(h.time), lat, lon) < -6;
    const start = Date.parse(h.time);
    // 0°, not the −0.833° of sunrise: the margin keeps the window from ever
    // starting a minute before the sunrise printed next to it.
    const daylight = [start, start + 3_600_000].every(t => sunElevation(new Date(t), lat, lon) >= 0);
    const kp = kpAt(h.time, kpBlocks);
    const precip = h.precipMm ?? null;
    const prob = h.precipProb ?? null;
    const vis = h.visM ?? null;
    const aloft = limits.windAltitudeM === 10 ? h.speed10m : limits.windAltitudeM === 80 ? null : h.speed120m;
    const missing: string[] = [];
    if (h.gusts === null) missing.push('ráfagas');
    if (aloft === null) missing.push('viento a la altura configurada');
    if (!Number.isFinite(h.speed10m)) missing.push('viento de superficie');
    if (vis === null) missing.push('visibilidad');
    if (precip === null) missing.push('lluvia');
    if (kp === null) missing.push('Kp');

    let status: HourStatus = 'GO';
    let reason = 'Todo dentro de los límites';
    if (precip !== null && precip > limits.maxPrecipMm) {
      status = 'NO-GO'; reason = `Lluvia (${precip.toFixed(1)} mm)`;
    } else if (h.gusts !== null && h.gusts > limits.gustsKmh) {
      status = 'NO-GO'; reason = `Ráfagas de ${kt(h.gusts)} kt`;
    } else if (precip !== null && precip > 0) {
      status = 'CAUTION'; reason = `Lluvia (${precip.toFixed(1)} mm)`;
    } else if (aloft !== null && aloft > limits.wind120mKmh && limits.windAltitudeM !== 10) {
      status = 'CAUTION'; reason = `Viento a 400 ft de ${kt(aloft)} kt`;
    } else if (h.speed10m > limits.windSfcKmh) {
      status = 'CAUTION'; reason = `Viento sostenido de ${kt(h.speed10m)} kt`;
    } else if (kp !== null && kp > limits.kpStorm) {
      status = 'CAUTION'; reason = `Kp ${kp.toFixed(1)} (tormenta geomagnética)`;
    } else if (h.gusts !== null && h.gusts > limits.gustsCautionKmh) {
      status = 'CAUTION'; reason = `Ráfagas marginales de ${kt(h.gusts)} kt`;
    } else if (prob !== null && prob >= 50) {
      status = 'CAUTION'; reason = `${Math.round(prob)} % de probabilidad de lluvia`;
    } else if (vis !== null && vis < limits.visCautionM) {
      status = 'CAUTION'; reason = `Visibilidad de ${(vis / 1000).toFixed(1)} km`;
    } else if (missing.length > 0) {
      status = 'CAUTION'; reason = `Sin dato de ${missing.join(', ')}`;
    }
    return { time: h.time, status, reason, night, daylight, dataGap: status === 'CAUTION' && reason.startsWith('Sin dato') };
  });
}

/** Longest run of consecutive GO hours between sunrise and sunset, or null when there is none. */
export function bestWindow(v: HourVerdict[]): { start: number; end: number } | null {
  let best: { start: number; end: number } | null = null;
  let start = -1;
  v.forEach((h, i) => {
    const ok = h.status === 'GO' && h.daylight;
    if (ok && start < 0) start = i;
    if ((!ok || i === v.length - 1) && start >= 0) {
      const end = ok ? i : i - 1;
      if (!best || end - start > best.end - best.start) best = { start, end };
      start = -1;
    }
  });
  return best;
}

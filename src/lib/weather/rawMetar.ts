import { cloudsFromRaw, flightCategory } from './metar';

export const REPORT_MAX_AGE_MS = 120 * 60_000;
export function recentReportTime(time: number, now = Date.now()): boolean {
  return Number.isFinite(time) && now - time <= REPORT_MAX_AGE_MS && time - now <= 5 * 60_000;
}

/** METAR omits month/year. Only accept a nearby UTC date, never an old file's day. */
export function rawReportTime(raw: string, now = Date.now()): number | null {
  const match = raw.match(/^(?:(?:METAR|SPECI)\s+)?[A-Z0-9]{3,5}\s+(?:COR\s+)?(\d{2})(\d{2})(\d{2})Z\b/);
  if (!match) return null;
  const day = Number(match[1]), hour = Number(match[2]), minute = Number(match[3]);
  if (day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const date = new Date(now);
  const candidates = [-1, 0, 1].map(offset => Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, day, hour, minute))
    .filter(t => new Date(t).getUTCDate() === day && recentReportTime(t, now));
  return candidates.sort((a, b) => Math.abs(now - a) - Math.abs(now - b))[0] ?? null;
}

export interface RawMetarStation { icaoId: string; name?: string; lat?: number; lon?: number }
export function decodeRawMetar(rawOb: string, station: RawMetarStation, source: string, now = Date.now(), explicitTime?: number) {
  const raw = rawOb.trim();
  const id = raw.match(/^(?:(?:METAR|SPECI)\s+)?([A-Z0-9]{3,5})\s/);
  if (id?.[1] !== station.icaoId || /\bNIL\b/.test(raw)) return null;
  const inferred = rawReportTime(raw, now);
  if (inferred === null || (explicitTime !== undefined && (!recentReportTime(explicitTime, now) || Math.abs(explicitTime - inferred) > 60_000))) return null;
  const wind = raw.match(/\b(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)\b/);
  const factor = wind?.[4] === 'MPS' ? 1.943844 : 1;
  const temp = raw.match(/\s(M?\d{2}|\/\/)\/(M?\d{2}|\/\/)(?=\s|$)/);
  const temperature = (v?: string) => !v || v === '//' ? undefined : Number(v.replace('M', '-'));
  const metric = raw.match(/(?:KT|MPS)\s+(?:\d{3}V\d{3}\s+)?(\d{4})(?:NDV)?\b/);
  const sm = raw.match(/\s(P|M)?(?:(\d+)\s+)?(\d+)(?:\/(\d+))?SM\b/);
  let visib: number | undefined;
  if (/\bCAVOK\b/.test(raw)) visib = 10000 / 1609.344;
  else if (metric) visib = (metric[1] === '9999' ? 10000 : Number(metric[1])) / 1609.344;
  else if (sm) visib = Number(sm[2] ?? 0) + Number(sm[3]) / Number(sm[4] ?? 1);
  const q = raw.match(/\bQ(\d{4})\b/), a = raw.match(/\bA(\d{4})\b/);
  const clouds = cloudsFromRaw(raw) ?? undefined;
  const result = {
    ...station, rawOb: raw, obsTime: (explicitTime ?? inferred) / 1000, source,
    wspd: wind ? Number(wind[2]) * factor : undefined,
    wgst: wind?.[3] ? Number(wind[3]) * factor : undefined,
    wdir: wind ? wind[1] === 'VRB' ? 'VRB' : Number(wind[1]) : undefined,
    temp: temperature(temp?.[1]), dewp: temperature(temp?.[2]), visib,
    altim: q ? Number(q[1]) : a ? Number(a[1]) / 100 * 33.86389 : undefined,
    clouds,
  };
  return { ...result, fltcat: flightCategory(result) ?? undefined };
}

export function decodeNoaaFile(text: string, station: RawMetarStation, now = Date.now()) {
  const lines = text.trim().split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const match = lines[0]?.match(/^(\d{4})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})$/);
  if (!match || lines.length < 2) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]));
  return decodeRawMetar(lines.slice(1).join(' '), station, 'NOAA', now, time);
}

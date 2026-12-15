// Weather sources for the drone HUD, normalized to one shape.
//
// Primary: Open-Meteo (has winds aloft and visibility).
// Backup:  MET Norway (surface only; no visibility or winds aloft).
// Third:   the nearest METAR (real airport observation, see metar.ts). It
//          fills what the forecast lacks, or stands in when both fail.
//
// Rule: a value the source did not give stays null. Nothing here invents a
// number to fill a gap, because the HUD and the GO/NO-GO decision read these.

export type WeatherSource = 'Open-Meteo' | 'MET Norway' | 'METAR';

/** A value that did not come from the main source, and where it came from. */
export type FillField = 'gust' | 'vis' | 'dew' | 'clouds' | 'precip' | 'wind80' | 'wind120' | 'feels' | 'sun';
export interface FieldFill {
  field: FillField;
  label: string;     // shown to the pilot, e.g. "METAR MHTG a 12 km, hace 20 min"
  blocksGo: boolean; // true when the value is old, estimated or far away
}

export interface WeatherHour {
  time: string;            // ISO hour in UTC (ends in Z)
  speed10m: number;        // km/h
  speed120m: number | null;
  direction: number;       // degrees
  gusts: number | null;    // km/h
  precipMm?: number | null;   // rain in that hour
  precipProb?: number | null; // % chance of rain (Open-Meteo, MET Norway)
  visM?: number | null;       // Open-Meteo only
}

export interface WeatherNow {
  source: WeatherSource;
  observedAt: string;          // ISO time of the values
  tempC: number;
  feelsC: number | null;
  dewC: number | null;
  windKmh: number;
  windDir: number;
  gustKmh: number | null;
  precipMm: number | null;     // last/next hour
  cloudPct: number | null;
  visM: number | null;
  fogPct: number | null;       // MET Norway only
  wind80Kmh: number | null;    // ~250 ft
  wind120Kmh: number | null;   // ~400 ft
  sunrise: string | null;      // place's local time, e.g. "2026-12-14T06:12" (Open-Meteo only)
  sunset: string | null;
  utcOffsetSec: number | null; // place's offset from UTC (Open-Meteo only)
  hourly: WeatherHour[];       // from the current hour on
  fills: FieldFill[];          // values taken from another source or calculated
  ageMin: number | null;       // set when the whole reading is an older saved one
  rainNow: boolean | null;     // METAR reports rain/drizzle/storm now (no amount)
  elevationM?: number | null;  // terrain elevation (m MSL)
  pressureHpa?: number | null; // sea-level pressure QNH (hPa)
}

const n = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export const OPEN_METEO_PARAMS =
  'current=temperature_2m,apparent_temperature,dew_point_2m,precipitation,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl' +
  '&hourly=wind_speed_10m,wind_speed_80m,wind_speed_120m,wind_direction_10m,wind_gusts_10m,precipitation,precipitation_probability,visibility' +
  '&daily=sunrise,sunset&timezone=auto&forecast_days=3';

export function openMeteoUrl(lat: number, lon: number): string {
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&${OPEN_METEO_PARAMS}`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseOpenMeteo(d: any): WeatherNow | null {
  const c = d?.current;
  const h = d?.hourly;
  if (!c || !Array.isArray(h?.time)) return null;
  const temp = n(c.temperature_2m);
  const wind = n(c.wind_speed_10m);
  const dir = n(c.wind_direction_10m);
  if (temp === null || wind === null || dir === null) return null;

  // Current hour in the place's local time, e.g. "2026-12-14T09:00".
  const hourStr = String(c.time ?? '').slice(0, 13) + ':00';
  let idx = h.time.indexOf(hourStr);
  if (idx < 0) idx = 0;

  // Open-Meteo gives times in the place's local time plus its UTC offset.
  const offset = n(d.utc_offset_seconds) ?? 0;
  const toUtc = (local: string): string => {
    const ms = Date.parse(local + 'Z') - offset * 1000;
    return Number.isFinite(ms) ? new Date(ms).toISOString() : local;
  };

  const hourly: WeatherHour[] = [];
  for (let i = idx; i < h.time.length; i++) {
    const s = n(h.wind_speed_10m?.[i]);
    const di = n(h.wind_direction_10m?.[i]);
    if (s === null || di === null) continue;
    hourly.push({
      time: toUtc(h.time[i]),
      speed10m: s,
      speed120m: n(h.wind_speed_120m?.[i]),
      direction: di,
      gusts: n(h.wind_gusts_10m?.[i]),
      // Open-Meteo sums rain over the hour BEFORE each time: the hour that
      // starts at time[i] is reported at time[i + 1].
      precipMm: n(h.precipitation?.[i + 1]),
      precipProb: n(h.precipitation_probability?.[i + 1]),
      visM: n(h.visibility?.[i]),
    });
  }

  const sr = d?.daily?.sunrise?.[0];
  const ss = d?.daily?.sunset?.[0];
  return {
    source: 'Open-Meteo',
    observedAt: toUtc(String(c.time ?? '')),
    tempC: temp,
    feelsC: n(c.apparent_temperature),
    dewC: n(c.dew_point_2m),
    windKmh: wind,
    windDir: dir,
    gustKmh: n(c.wind_gusts_10m),
    precipMm: n(c.precipitation),
    cloudPct: n(c.cloud_cover),
    visM: n(c.visibility),
    fogPct: null,
    wind80Kmh: n(h.wind_speed_80m?.[idx]),
    wind120Kmh: n(h.wind_speed_120m?.[idx]),
    sunrise: typeof sr === 'string' && sr.includes('T') ? sr : null,
    sunset: typeof ss === 'string' && ss.includes('T') ? ss : null,
    utcOffsetSec: n(d.utc_offset_seconds),
    hourly,
    fills: [],
    ageMin: null,
    rainNow: null,
    elevationM: n(d?.elevation),
    pressureHpa: n(c.pressure_msl),
  };
}

const MS_TO_KMH = 3.6;

// MET Norway "complete" product. Times are UTC; wind in m/s.
export function parseMetNo(d: any, now: Date = new Date()): WeatherNow | null {
  const ts = d?.properties?.timeseries;
  if (!Array.isArray(ts) || ts.length === 0) return null;
  const nowMs = now.getTime();
  // Entries from the start of the current hour on.
  const fromHour = nowMs - (nowMs % 3_600_000);
  const upcoming = ts.filter((e: any) => Date.parse(e?.time) >= fromHour);
  const first = upcoming[0];
  // A stale forecast (first usable step more than 3 h away) is not "now".
  if (!first || Date.parse(first.time) - nowMs > 3 * 3_600_000) return null;

  const det = first.data?.instant?.details ?? {};
  const temp = n(det.air_temperature);
  const wind = n(det.wind_speed);
  const dir = n(det.wind_from_direction);
  if (temp === null || wind === null || dir === null) return null;
  const gust = n(det.wind_speed_of_gust);

  const hourly: WeatherHour[] = [];
  for (const e of upcoming) {
    const x = e?.data?.instant?.details ?? {};
    const s = n(x.wind_speed);
    const di = n(x.wind_from_direction);
    if (s === null || di === null) continue;
    const g = n(x.wind_speed_of_gust);
    hourly.push({
      time: e.time,
      speed10m: s * MS_TO_KMH,
      speed120m: null,
      direction: di,
      gusts: g === null ? null : g * MS_TO_KMH,
      precipMm: n(e?.data?.next_1_hours?.details?.precipitation_amount),
      precipProb: n(e?.data?.next_1_hours?.details?.probability_of_precipitation),
      visM: null,
    });
  }

  return {
    source: 'MET Norway',
    observedAt: first.time,
    tempC: temp,
    feelsC: n(det.apparent_air_temperature),
    dewC: n(det.dew_point_temperature),
    windKmh: wind * MS_TO_KMH,
    windDir: dir,
    gustKmh: gust === null ? null : gust * MS_TO_KMH,
    precipMm: n(first.data?.next_1_hours?.details?.precipitation_amount),
    cloudPct: n(det.cloud_area_fraction),
    visM: null,
    fogPct: n(det.fog_area_fraction),
    wind80Kmh: null,
    wind120Kmh: null,
    sunrise: null,
    sunset: null,
    utcOffsetSec: null,
    hourly,
    fills: [],
    ageMin: null,
    rainNow: null,
    elevationM: n(d?.geometry?.coordinates?.[2]),
    pressureHpa: n(det.air_pressure_at_sea_level),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

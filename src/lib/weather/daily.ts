// Daily forecast (8 days) from Open-Meteo, with MET Norway as backup.
// Values a source didn't give stay null; nothing is filled in.

export type SkyKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';

export interface DayForecast {
  date: string;             // 'YYYY-MM-DD', the place's day
  max: number | null;       // °C
  min: number | null;
  kind: SkyKind | null;
  windMaxKmh: number | null;
  gustMaxKmh: number | null;
  precipMm: number | null;  // day total
}

export interface DailyResult {
  source: 'Open-Meteo' | 'MET Norway';
  days: DayForecast[];
}

const n = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export function openMeteoDailyUrl(lat: number, lon: number): string {
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_gusts_10m_max,precipitation_sum' +
    '&timezone=auto&forecast_days=8';
}

// WMO weather codes (Open-Meteo docs).
export function wmoToKind(code: number | null): SkyKind | null {
  if (code === null) return null;
  if (code === 0) return 'clear';
  if (code === 1 || code === 2) return 'partly';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95 && code <= 99) return 'storm';
  return null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseOpenMeteoDaily(d: any): DailyResult | null {
  const t = d?.daily?.time;
  if (!Array.isArray(t) || t.length === 0) return null;
  const days: DayForecast[] = t.map((date: string, i: number) => ({
    date,
    max: n(d.daily.temperature_2m_max?.[i]),
    min: n(d.daily.temperature_2m_min?.[i]),
    kind: wmoToKind(n(d.daily.weather_code?.[i])),
    windMaxKmh: n(d.daily.wind_speed_10m_max?.[i]),
    gustMaxKmh: n(d.daily.wind_gusts_10m_max?.[i]),
    precipMm: n(d.daily.precipitation_sum?.[i]),
  }));
  // A day with no temperature at all is not a forecast.
  const usable = days.filter(x => x.max !== null || x.min !== null);
  return usable.length ? { source: 'Open-Meteo', days: usable.slice(0, 8) } : null;
}

// MET Norway symbol codes, e.g. "lightrainshowers_day", "heavyrainandthunder".
export function metSymbolToKind(code: unknown): SkyKind | null {
  if (typeof code !== 'string' || !code) return null;
  const c = code.replace(/_(day|night|polartwilight)$/, '');
  if (c.includes('thunder')) return 'storm';
  if (c.includes('snow') || c.includes('sleet')) return 'snow';
  if (c.startsWith('light') && c.includes('rain')) return 'drizzle';
  if (c.includes('rain')) return 'rain';
  if (c === 'fog') return 'fog';
  if (c === 'cloudy') return 'cloudy';
  if (c === 'partlycloudy' || c === 'fair') return 'partly';
  if (c === 'clearsky') return 'clear';
  return null;
}

const SEVERITY: SkyKind[] = ['clear', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'snow', 'storm'];

// MET Norway gives UTC steps with no time zone for the place. Days are grouped
// by solar time from the longitude (about 1 h per 15°), which can differ from
// the official local time by an hour or so. Only used when Open-Meteo failed.
export function parseMetNoDaily(d: any, lon: number, now: Date = new Date()): DailyResult | null {
  const ts = d?.properties?.timeseries;
  if (!Array.isArray(ts) || ts.length === 0) return null;
  const offsetMs = Math.round(lon / 15) * 3_600_000;
  const startHour = now.getTime() - (now.getTime() % 3_600_000);

  const byDay = new Map<string, { temps: number[]; winds: number[]; gusts: number[]; precip: number | null; kinds: SkyKind[]; steps: number }>();
  for (const e of ts) {
    const t = Date.parse(e?.time);
    if (!Number.isFinite(t) || t < startHour) continue;
    const day = new Date(t + offsetMs).toISOString().slice(0, 10);
    const b = byDay.get(day) ?? { temps: [], winds: [], gusts: [], precip: null, kinds: [], steps: 0 };
    b.steps++;
    const inst = e.data?.instant?.details ?? {};
    const h1 = e.data?.next_1_hours;
    const h6 = e.data?.next_6_hours;
    for (const v of [inst.air_temperature, h6?.details?.air_temperature_max, h6?.details?.air_temperature_min]) {
      const x = n(v); if (x !== null) b.temps.push(x);
    }
    const w = n(inst.wind_speed); if (w !== null) b.winds.push(w * 3.6);
    const g = n(inst.wind_speed_of_gust); if (g !== null) b.gusts.push(g * 3.6);
    // Hourly steps carry the next hour's rain; later 6-hour steps the next six.
    const p = h1 ? n(h1.details?.precipitation_amount) : n(h6?.details?.precipitation_amount);
    if (p !== null) b.precip = (b.precip ?? 0) + p;
    const k = metSymbolToKind((h1 ?? h6)?.summary?.symbol_code);
    if (k) b.kinds.push(k);
    byDay.set(day, b);
  }

  const days: DayForecast[] = [];
  for (const [date, b] of [...byDay.entries()].sort()) {
    if (b.steps < 2 || b.temps.length === 0) continue; // a lone step is not a day
    days.push({
      date,
      max: Math.max(...b.temps),
      min: Math.min(...b.temps),
      kind: b.kinds.length ? b.kinds.reduce((a, k) => (SEVERITY.indexOf(k) > SEVERITY.indexOf(a) ? k : a)) : null,
      windMaxKmh: b.winds.length ? Math.max(...b.winds) : null,
      gustMaxKmh: b.gusts.length ? Math.max(...b.gusts) : null,
      precipMm: b.precip === null ? null : Math.round(b.precip * 10) / 10,
    });
  }
  return days.length ? { source: 'MET Norway', days: days.slice(0, 8) } : null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

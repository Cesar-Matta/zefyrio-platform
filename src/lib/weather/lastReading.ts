// The last real weather reading, kept on the device. When every source fails
// (no connection, all three down), the panel shows this reading with its age
// instead of an empty screen, and never says GO on it.
import type { FieldFill, FillField, WeatherNow } from './sources';
import { distanceKm } from './metar';

const KEY = 'zefyrio:lastWeather:v1';
/** A saved reading is used only this close to where it was taken... */
export const LAST_MAX_KM = 15;
/** ...and only if it is at most this old. */
export const LAST_MAX_AGE_MIN = 6 * 60;

interface Saved { lat: number; lon: number; savedAt: number; w: WeatherNow }

const ago = (min: number) => (min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h ${min % 60} min`);

export function saveReading(w: WeatherNow, lat: number, lon: number): void {
  // Only live readings are saved, never an old one passed along again.
  if (typeof window === 'undefined' || w.ageMin !== null) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ lat, lon, savedAt: Date.now(), w } satisfies Saved));
  } catch {
    // storage full or blocked: nothing to do
  }
}

function load(lat: number, lon: number, now: number): (Saved & { ageMin: number }) | null {
  if (typeof window === 'undefined') return null;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (!s?.w || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) return null;
    const obs = Date.parse(s.w.observedAt);
    const ageMin = Math.max(0, Math.round((now - (Number.isFinite(obs) ? obs : s.savedAt)) / 60000));
    if (ageMin > LAST_MAX_AGE_MIN || distanceKm(lat, lon, s.lat, s.lon) > LAST_MAX_KM) return null;
    return { ...s, ageMin };
  } catch {
    return null;
  }
}

/** The whole saved reading, marked with its age, when no source answered. */
export function lastReading(lat: number, lon: number, now: number = Date.now()): WeatherNow | null {
  const s = load(lat, lon, now);
  if (!s) return null;
  return {
    ...s.w,
    ageMin: s.ageMin,
    // Hours already past are dropped from the forecast part.
    hourly: s.w.hourly.filter(h => Date.parse(h.time) + 3_600_000 > now),
  };
}

/**
 * Fill fields that the live source did not give with the same fields from the
 * saved reading, labelled with its source and age. Used only for values that
 * change slowly enough for an hour-old reading to still be useful.
 */
export function fillFromLast(w: WeatherNow, lat: number, lon: number, now: number = Date.now()): WeatherNow {
  const s = load(lat, lon, now);
  if (!s || s.ageMin > 180) return w;
  const out: WeatherNow = { ...w, fills: [...w.fills] };
  const label = `${s.w.source}, ${ago(s.ageMin)}`;
  const take = (field: FillField, key: 'gustKmh' | 'visM' | 'wind80Kmh' | 'wind120Kmh' | 'cloudPct' | 'dewC') => {
    const v = s.w[key];
    if (out[key] === null && v !== null) {
      out[key] = v;
      const f: FieldFill = { field, label, blocksGo: true };
      out.fills.push(f);
    }
  };
  take('wind120', 'wind120Kmh');
  take('wind80', 'wind80Kmh');
  take('vis', 'visM');
  take('gust', 'gustKmh');
  take('clouds', 'cloudPct');
  take('dew', 'dewC');
  return out;
}

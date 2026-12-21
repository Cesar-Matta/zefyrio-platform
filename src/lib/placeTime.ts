// Local time of the place on screen. Every hour the pilot reads (best window,
// hourly tables, Kp blocks, sun, satellites) goes through here, so none of them
// is shown in the browser's time zone when the place is in another one.
import type { Locale } from '@/store/useStore';

type Tr = (es: string, en: string, pt: string) => string;
const trFor = (locale: Locale): Tr => (es, en, pt) => (locale === 'en' ? en : locale === 'pt' ? pt : es);

export interface PlaceClock {
  /** Seconds east of UTC. */
  offsetSec: number;
  /** True when no source gave the zone and it was worked out from the longitude. */
  approx: boolean;
}

/** The source's offset, or the nearest whole hour by longitude, marked approximate. */
export function placeClock(utcOffsetSec: number | null | undefined, lon: number): PlaceClock {
  return typeof utcOffsetSec === 'number' && Number.isFinite(utcOffsetSec)
    ? { offsetSec: utcOffsetSec, approx: false }
    : { offsetSec: Math.round(lon / 15) * 3600, approx: true };
}

/** A date whose UTC getters read as the place's wall clock. */
function shifted(time: string | number, c: PlaceClock): Date {
  return new Date((typeof time === 'number' ? time : Date.parse(time)) + c.offsetSec * 1000);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Hour 0–23 at the place. */
export function placeHour(time: string | number, c: PlaceClock): number {
  return shifted(time, c).getUTCHours();
}

/** "06:05" at the place. */
export function placeHm(time: string | number, c: PlaceClock): string {
  const d = shifted(time, c);
  return Number.isNaN(d.getTime()) ? '—' : `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "6am" at the place, for narrow hour strips. */
export function placeHour12(time: string | number, c: PlaceClock): string {
  const h = placeHour(time, c);
  return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
}

/** "UTC−5", "UTC+5:30"; "≈" in front when the zone is approximate. */
export function zoneLabel(c: PlaceClock): string {
  const min = Math.round(Math.abs(c.offsetSec) / 60);
  const rest = min % 60;
  const sign = c.offsetSec < 0 ? '−' : '+';
  return `${c.approx ? '≈' : ''}UTC${min === 0 ? '' : `${sign}${Math.floor(min / 60)}${rest ? `:${pad(rest)}` : ''}`}`;
}

/** Whole days between two moments on the place's calendar (1 = tomorrow). */
export function placeDayDiff(time: string | number, now: number, c: PlaceClock): number {
  const day = (t: string | number) => Math.floor(shifted(t, c).getTime() / 86_400_000);
  return day(time) - day(now);
}

const INTL: Record<Locale, string> = { es: 'es', en: 'en-US', pt: 'pt-BR' };

/** "Hoy", "Mañana", "Ayer" or a short weekday, on the place's calendar. */
export function placeDayWord(time: string | number, c: PlaceClock, locale: Locale, now = Date.now()): string {
  const tr = trFor(locale);
  const diff = placeDayDiff(time, now, c);
  if (diff === 0) return tr('Hoy', 'Today', 'Hoje');
  if (diff === 1) return tr('Mañana', 'Tomorrow', 'Amanhã');
  if (diff === -1) return tr('Ayer', 'Yesterday', 'Ontem');
  return shifted(time, c).toLocaleDateString(INTL[locale], { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
}

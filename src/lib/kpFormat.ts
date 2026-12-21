import type { Locale } from '@/store/useStore';
import { placeDayWord, placeHm, zoneLabel, type PlaceClock } from '@/lib/placeTime';

/** The 3-hour Kp block in the place's local time, e.g. "Hoy 15:00–18:00 · UTC−5". */
export function formatKpBlock(iso: string, clock: PlaceClock, locale: Locale, now: number = Date.now()): string {
  const start = Date.parse(iso);
  if (Number.isNaN(start)) return '';
  return `${placeDayWord(start, clock, locale, now)} ${placeHm(start, clock)}–${placeHm(start + 3 * 3_600_000, clock)} · ${zoneLabel(clock)}`;
}

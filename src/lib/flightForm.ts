// Rules for the flight form that don't need React, so they can be tested.

import type { Locale } from '@/lib/i18n/useTranslation';

/** Attach the weather on screen to a flight only when it is that flight's weather. */
export const WEATHER_MAX_AGE_H = 3;
export const WEATHER_MAX_KM = 25;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/**
 * Whether the current reading belongs to this flight: it ended in the last few
 * hours and near the place the reading is for. Otherwise the log keeps no
 * weather rather than someone else's weather.
 */
export function weatherFits(args: {
  endIso: string; flightLat: number | null; flightLon: number | null;
  readingLat: number | null; readingLon: number | null; isSample: boolean; now?: Date;
}): { ok: boolean; reason?: 'sample' | 'old' | 'far' | 'future' } {
  if (args.isSample) return { ok: false, reason: 'sample' };
  if (![args.flightLat, args.flightLon, args.readingLat, args.readingLon].every(v => typeof v === 'number' && Number.isFinite(v))) return { ok: false, reason: 'far' };
  const now = (args.now ?? new Date()).getTime();
  const end = Date.parse(args.endIso);
  if (!Number.isFinite(end)) return { ok: false, reason: 'old' };
  if (end - now > 15 * 60000) return { ok: false, reason: 'future' };
  if (now - end > WEATHER_MAX_AGE_H * 3600000) return { ok: false, reason: 'old' };
  if (args.flightLat != null && args.flightLon != null && args.readingLat != null && args.readingLon != null) {
    if (haversineKm(args.flightLat, args.flightLon, args.readingLat, args.readingLon) > WEATHER_MAX_KM) return { ok: false, reason: 'far' };
  }
  return { ok: true };
}

/** <input type="datetime-local"> value for a Date, in the device's time zone. */
export function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function fromLocalInput(v: string): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const FT_PER_M = 3.28084;
export const toFt = (v: number, unit: 'ft' | 'm') => Math.round(unit === 'm' ? v * FT_PER_M : v);
export const fromFt = (ft: number, unit: 'ft' | 'm') => Math.round(unit === 'm' ? ft / FT_PER_M : ft);

export const OPERATION_TYPES = [
  { value: 'recreativo', label: 'Recreativo', en: 'Recreational', pt: 'Recreativo' },
  { value: 'foto_video', label: 'Foto o video', en: 'Photo or video', pt: 'Foto ou vídeo' },
  { value: 'inspeccion', label: 'Inspección', en: 'Inspection', pt: 'Inspeção' },
  { value: 'mapeo', label: 'Mapeo o topografía', en: 'Mapping or surveying', pt: 'Mapeamento ou topografia' },
  { value: 'agricola', label: 'Agrícola', en: 'Agricultural', pt: 'Agrícola' },
  { value: 'entrenamiento', label: 'Entrenamiento o instrucción', en: 'Training or instruction', pt: 'Treinamento ou instrução' },
  { value: 'busqueda', label: 'Búsqueda y rescate', en: 'Search and rescue', pt: 'Busca e resgate' },
  { value: 'otro', label: 'Otro', en: 'Other', pt: 'Outro' },
] as const;

export const CREW_ROLES = [
  { value: 'piloto', label: 'Piloto al mando', en: 'Pilot in command', pt: 'Piloto em comando' },
  { value: 'observador', label: 'Observador', en: 'Observer', pt: 'Observador' },
  { value: 'instructor', label: 'Instructor', en: 'Instructor', pt: 'Instrutor' },
  { value: 'alumno', label: 'Alumno', en: 'Student', pt: 'Aluno' },
] as const;

export const AUTHORITIES = ['Aerocivil (Colombia)', 'AHAC (Honduras)', 'FAA (Estados Unidos)', 'Otra autoridad'] as const;

interface ListItem { value: string; label: string; en: string; pt: string }
const inLocale = (x: ListItem, locale: Locale) => (locale === 'en' ? x.en : locale === 'pt' ? x.pt : x.label);

export function labelOf(list: readonly ListItem[], v: string | null | undefined, locale: Locale): string {
  const item = list.find((x) => x.value === v);
  return item ? inLocale(item, locale) : (v || '');
}

export function optionsOf(list: readonly ListItem[], locale: Locale): { value: string; label: string }[] {
  return list.map((x) => ({ value: x.value, label: inLocale(x, locale) }));
}

// Which satellite constellations each drone uses, so the GNSS view counts only
// the satellites the pilot's drone can really track (a DJI Mini 1 sees GPS and
// GLONASS only, so 44 satellites in the sky can be about 20 for it).
//
// Presets come only from the maker's own spec pages, checked on 14 Dec 2026.
// A model that is not here is left for the pilot to pick: no guessing.

export type Gnss = 'GPS' | 'GLONASS' | 'Galileo' | 'BeiDou';
export const ALL_GNSS: Gnss[] = ['GPS', 'GLONASS', 'Galileo', 'BeiDou'];

export interface GnssPreset {
  model: string;
  list: Gnss[];
  source: string;
  /** Extra line when the list depends on the firmware. */
  note?: string;
}

// Order matters: the more specific name first ("Mini 2 SE" before "Mini 2").
const PRESETS: { re: RegExp; preset: GnssPreset }[] = [
  { re: /\bmini\s*4\s*pro\b/, preset: { model: 'DJI Mini 4 Pro', list: ['GPS', 'Galileo', 'BeiDou'], source: 'dji.com/mini-4-pro/specs' } },
  { re: /\bmini\s*3\b(?!\s*pro)/, preset: { model: 'DJI Mini 3', list: ['GPS', 'GLONASS', 'Galileo'], source: 'dji.com/mini-3/specs' } },
  { re: /\bmini\s*2\s*se\b/, preset: { model: 'DJI Mini 2 SE', list: ['GPS', 'GLONASS', 'Galileo'], source: 'dji.com/mini-2-se/specs' } },
  {
    re: /\bmini\s*2\b/,
    preset: {
      model: 'DJI Mini 2', list: ['GPS', 'GLONASS', 'Galileo'], source: 'dji.com/support/product/mini-2',
      note: 'Con el firmware de fábrica usa solo GPS y GLONASS; Galileo se suma con la actualización U1.',
    },
  },
  { re: /\bmini\s*se\b/, preset: { model: 'DJI Mini SE', list: ['GPS', 'GLONASS'], source: 'dji.com/support/product/mini-se' } },
  { re: /\bmavic\s*mini\b|\bmini\s*1\b/, preset: { model: 'DJI Mavic Mini', list: ['GPS', 'GLONASS'], source: 'dji.com/support/product/mavic-mini' } },
  { re: /\bair\s*3\b(?!\s*s)/, preset: { model: 'DJI Air 3', list: ['GPS', 'Galileo', 'BeiDou'], source: 'dji.com/air-3/specs' } },
  { re: /\bmavic\s*3\s*pro\b/, preset: { model: 'DJI Mavic 3 Pro', list: ['GPS', 'Galileo', 'BeiDou'], source: 'dji.com/mavic-3-pro/specs' } },
];

/** The maker's list for this drone, or null when the model is not confirmed. */
export function presetFor(manufacturer: string | null | undefined, model: string | null | undefined): GnssPreset | null {
  const text = `${manufacturer ?? ''} ${model ?? ''}`.toLowerCase().replace(/[-_]/g, ' ');
  // Every preset is a DJI model: another maker with a similar name is not matched.
  if (manufacturer && !/dji/i.test(manufacturer)) return null;
  for (const { re, preset } of PRESETS) if (re.test(text)) return preset;
  return null;
}

export type GnssOrigin = 'saved' | 'preset' | 'manual' | 'all';

export interface DroneGnss {
  list: Gnss[];
  origin: GnssOrigin;
  preset: GnssPreset | null;
}

/**
 * Constellations to count. With a drone: what the pilot saved for it, else the
 * maker's list, else all four. Without one: the manual choice in Configuración.
 */
export function constellationsFor(
  drone: { id: string; manufacturer: string | null; model: string } | null,
  settings: { droneGnss?: Record<string, Gnss[]>; gnssConstellations?: Gnss[] },
): DroneGnss {
  const clean = (l?: Gnss[]) => (l ? ALL_GNSS.filter((c) => l.includes(c)) : []);
  if (drone) {
    const preset = presetFor(drone.manufacturer, drone.model);
    const saved = clean(settings.droneGnss?.[drone.id]);
    if (saved.length) return { list: saved, origin: 'saved', preset };
    if (preset) return { list: [...preset.list], origin: 'preset', preset };
    return { list: [...ALL_GNSS], origin: 'all', preset: null };
  }
  const manual = clean(settings.gnssConstellations);
  return manual.length ? { list: manual, origin: 'manual', preset: null } : { list: [...ALL_GNSS], origin: 'all', preset: null };
}

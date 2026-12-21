// How a METAR is shown, the same on every screen that quotes one.

export interface MetarFields {
  visib?: number | string | null;
  rawOb?: string;
  clouds?: Array<{ cover?: string; base?: number | null }>;
}

/** Reported visibility in km; 10 means "10 km or more". Null when not reported. */
export function metarVisKm(m: MetarFields): number | null {
  // "6+" is how the feed writes 9999 (10 km or more) and "10+" 10 miles or more.
  if (typeof m.visib === 'string' && m.visib.trim().endsWith('+')) return 10;
  const miles = m.visib == null || m.visib === '' ? NaN : Number(m.visib);
  if (Number.isFinite(miles)) return miles * 1.609344;
  return /\b(CAVOK|9999)\b/.test(m.rawOb ?? '') ? 10 : null;
}

/**
 * Lowest layer that counts as a ceiling (BKN, OVC or VV), ft. 'none' only when
 * the report says so (few, scattered or no clouds); null when it is not known.
 */
export function metarCeilingFt(m: MetarFields): number | 'none' | null {
  const clouds = m.clouds ?? [];
  if (clouds.length === 0) return /\b(CAVOK|SKC|CLR|NSC|NCD)\b/.test(m.rawOb ?? '') ? 'none' : null;
  const layers = clouds.filter((c) => /^(BKN|OVC|OVX|VV)$/i.test(c.cover ?? ''));
  if (layers.length === 0) return 'none';
  const bases = layers.map((c) => c.base).filter((b): b is number => typeof b === 'number' && Number.isFinite(b));
  return bases.length === layers.length ? Math.min(...bases) : null;
}

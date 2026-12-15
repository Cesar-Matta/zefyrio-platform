// Colour and label of each zone kind on the airspace mini map (Vuelo ›
// Espacio aéreo). Same colours as the layers of the main Mapa tab, as hex
// because Leaflet draws SVG and SVG attributes do not read CSS variables.
// Only zones that matter to a drone near the ground are kept: wide upper
// airspace (TMA, classes E–G) would cover the whole little map.

export type Lang = 'es' | 'en' | 'pt';

export interface ZoneStyle {
  color: string;
  label: Record<Lang, string>;
  /** Lower = more serious; used to sort zones at the same distance. */
  rank: number;
}

const BY_CODE: Record<string, ZoneStyle> = {
  P:       { color: '#CC0000', label: { es: 'Zona prohibida', en: 'Prohibited area', pt: 'Área proibida' }, rank: 0 },
  R:       { color: '#DC2626', label: { es: 'Zona restringida', en: 'Restricted area', pt: 'Área restrita' }, rank: 1 },
  ZNVD:    { color: '#DC2626', label: { es: 'No vuelo drones', en: 'No-drone zone', pt: 'Proibido drones' }, rank: 1 },
  HN_SENS: { color: '#E11D48', label: { es: 'Sitio sensible', en: 'Sensitive site', pt: 'Local sensível' }, rank: 1 },
  HN_BIO:  { color: '#B91C1C', label: { es: 'Reserva biológica', en: 'Biological reserve', pt: 'Reserva biológica' }, rank: 1 },
  HN_CTL:  { color: '#F97316', label: { es: 'Aeropuerto · no vuelo drones', en: 'Airport · no drones', pt: 'Aeroporto · proibido drones' }, rank: 2 },
  AD6:     { color: '#F97316', label: { es: 'Aeropuerto · no vuelo drones', en: 'Airport · no drones', pt: 'Aeroporto · proibido drones' }, rank: 2 },
  HN_AD:   { color: '#FB923C', label: { es: 'Aeródromo · no vuelo drones', en: 'Aerodrome · no drones', pt: 'Aeródromo · proibido drones' }, rank: 2 },
  HN_HEL:  { color: '#EC4899', label: { es: 'Helipuerto · no vuelo drones', en: 'Heliport · no drones', pt: 'Heliponto · proibido drones' }, rank: 2 },
  HEL:     { color: '#EC4899', label: { es: 'Helipuerto', en: 'Heliport', pt: 'Heliponto' }, rank: 2 },
  D:       { color: '#EA580C', label: { es: 'Zona peligrosa', en: 'Danger area', pt: 'Área perigosa' }, rank: 3 },
  SUA:     { color: '#C0392B', label: { es: 'Uso especial', en: 'Special use', pt: 'Uso especial' }, rank: 3 },
  CTR:     { color: '#0088FF', label: { es: 'Zona de control (CTR)', en: 'Control zone (CTR)', pt: 'Zona de controle (CTR)' }, rank: 4 },
  AD9:     { color: '#FBBF24', label: { es: 'Aeropuerto · 6 a 9 km', en: 'Airport · 6 to 9 km', pt: 'Aeroporto · 6 a 9 km' }, rank: 5 },
  HN_PA:   { color: '#10B981', label: { es: 'Área protegida', en: 'Protected area', pt: 'Área protegida' }, rank: 5 },
  DEP:     { color: '#14B8A6', label: { es: 'Aviación deportiva', en: 'Sport aviation', pt: 'Aviação desportiva' }, rank: 6 },
};

/** Style for a zone from /api/airspaces, or null when it is not drawn on the mini map. */
export function zoneStyle(p: { type?: unknown; activity?: unknown }): ZoneStyle | null {
  if (p.activity === 'MIL' && (p.type === 'TMA' || p.type === undefined)) return { color: '#808000', label: { es: 'Área militar', en: 'Military area', pt: 'Área militar' }, rank: 3 };
  return typeof p.type === 'string' ? BY_CODE[p.type] ?? null : null;
}

/** "Estás dentro", "a 0.4 NM (700 m)", "a 2.3 NM (4.3 km)", in the app's language. */
export function distanceText(distanceNm: number, inside: boolean, lang: Lang = 'es'): string {
  if (inside) return { es: 'Estás dentro', en: "You're inside", pt: 'Você está dentro' }[lang];
  const m = distanceNm * 1852;
  const metric = m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
  const less = { es: 'menos de 0.1', en: 'less than 0.1', pt: 'menos de 0.1' }[lang];
  const at = { es: 'a ', en: '', pt: 'a ' }[lang];
  return `${at}${distanceNm < 0.1 ? less : distanceNm.toFixed(1)} NM (${metric})`;
}

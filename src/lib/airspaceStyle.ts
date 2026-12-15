// Colour and label of each zone kind on the airspace mini map (Vuelo ›
// Espacio aéreo). Same colours as the layers of the main Mapa tab, as hex
// because Leaflet draws SVG and SVG attributes do not read CSS variables.
// Only zones that matter to a drone near the ground are kept: wide upper
// airspace (TMA, classes E–G) would cover the whole little map.

export interface ZoneStyle {
  color: string;
  label: string;
  /** Lower = more serious; used to sort zones at the same distance. */
  rank: number;
}

const BY_CODE: Record<string, ZoneStyle> = {
  P:       { color: '#CC0000', label: 'Zona prohibida', rank: 0 },
  R:       { color: '#DC2626', label: 'Zona restringida', rank: 1 },
  ZNVD:    { color: '#DC2626', label: 'No vuelo drones', rank: 1 },
  HN_SENS: { color: '#E11D48', label: 'Sitio sensible', rank: 1 },
  HN_BIO:  { color: '#B91C1C', label: 'Reserva biológica', rank: 1 },
  HN_CTL:  { color: '#F97316', label: 'Aeropuerto · no vuelo drones', rank: 2 },
  AD6:     { color: '#F97316', label: 'Aeropuerto · no vuelo drones', rank: 2 },
  HN_AD:   { color: '#FB923C', label: 'Aeródromo · no vuelo drones', rank: 2 },
  HN_HEL:  { color: '#EC4899', label: 'Helipuerto · no vuelo drones', rank: 2 },
  HEL:     { color: '#EC4899', label: 'Helipuerto', rank: 2 },
  D:       { color: '#EA580C', label: 'Zona peligrosa', rank: 3 },
  SUA:     { color: '#C0392B', label: 'Uso especial', rank: 3 },
  CTR:     { color: '#0088FF', label: 'Zona de control (CTR)', rank: 4 },
  AD9:     { color: '#FBBF24', label: 'Aeropuerto · 6 a 9 km', rank: 5 },
  HN_PA:   { color: '#10B981', label: 'Área protegida', rank: 5 },
  DEP:     { color: '#14B8A6', label: 'Aviación deportiva', rank: 6 },
};

/** Style for a zone from /api/airspaces, or null when it is not drawn on the mini map. */
export function zoneStyle(p: { type?: unknown; activity?: unknown }): ZoneStyle | null {
  if (p.activity === 'MIL' && (p.type === 'TMA' || p.type === undefined)) return { color: '#808000', label: 'Área militar', rank: 3 };
  return typeof p.type === 'string' ? BY_CODE[p.type] ?? null : null;
}

/** "Estás dentro", "a 0.4 NM (700 m)", "a 2.3 NM (4.3 km)". */
export function distanceText(distanceNm: number, inside: boolean): string {
  if (inside) return 'Estás dentro';
  const m = distanceNm * 1852;
  const metric = m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
  return `a ${distanceNm < 0.1 ? 'menos de 0.1' : distanceNm.toFixed(1)} NM (${metric})`;
}

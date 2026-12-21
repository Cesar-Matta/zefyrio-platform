import { decodeNoaaFile, decodeRawMetar, recentReportTime } from './rawMetar';

export const SIMFAC_URL = 'https://simfac.fac.mil.co/modules_simfac/tiempoactual/metaresTA_D10.php';
// Airport reference positions: OurAirports public directory, checked 2026-12-20.
export const SIMFAC_STATIONS = [
  { icaoId: 'SKAP', name: 'Apiay', lat: 4.07607, lon: -73.5627 },
  { icaoId: 'SKGB', name: 'Guabito · Marco Fidel Suárez', lat: 3.45899, lon: -76.4966 },
  { icaoId: 'SKMA', name: 'Madrid', lat: 4.727953, lon: -74.2756 },
  { icaoId: 'SKME', name: 'Melgar', lat: 4.21644, lon: -74.635 },
  { icaoId: 'SKPQ', name: 'Palanquero', lat: 5.48361, lon: -74.6574 },
  { icaoId: 'SKTI', name: 'Tolemaida', lat: 4.2448, lon: -74.649901 },
  { icaoId: 'SKTQ', name: 'Tres Esquinas', lat: 0.7459, lon: -75.234 },
  { icaoId: 'SKUA', name: 'Marandúa', lat: 5.52448, lon: -68.6856 },
] as const;
export type DecodedMetar = NonNullable<ReturnType<typeof decodeRawMetar>>;

export function parseSimfac(html: string, now = Date.now()): DecodedMetar[] {
  const latest = new Map<string, DecodedMetar>();
  const cells = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '\n').replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/gi, '&');
  for (const candidate of cells.split(/\r?\n/)) {
    const raw = candidate.trim().replace(/\s+/g, ' ');
    const id = raw.match(/^(?:METAR|SPECI)\s+(SK[A-Z]{2})\s/)?.[1];
    const station = SIMFAC_STATIONS.find(s => s.icaoId === id);
    if (!station) continue;
    const decoded = decodeRawMetar(raw, station, 'SIMFAC', now);
    if (decoded && (!latest.has(station.icaoId) || latest.get(station.icaoId)!.obsTime <= decoded.obsTime)) latest.set(station.icaoId, decoded);
  }
  return [...latest.values()];
}
export async function fetchSimfac(): Promise<DecodedMetar[]> {
  try {
    const r = await fetch(SIMFAC_URL, { next: { revalidate: 300 }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return [];
    const text = await r.text();
    if (text.length > 1_000_000) return [];
    return parseSimfac(text);
  } catch { return []; }
}
export async function fetchMilitaryReports(bbox: string | null): Promise<DecodedMetar[]> {
  const primary = await fetchSimfac();
  const bounds = bbox?.split(',').map(Number);
  const stations = SIMFAC_STATIONS.filter(p => !bounds || (p.lat >= bounds[0] && p.lon >= bounds[1] && p.lat <= bounds[2] && p.lon <= bounds[3]));
  const backup = await Promise.all(stations.filter(s => !primary.some(p => p.icaoId === s.icaoId)).map(async station => {
    try {
      const r = await fetch(`https://tgftp.nws.noaa.gov/data/observations/metar/stations/${station.icaoId}.TXT`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(4000) });
      if (!r.ok) return null;
      return decodeNoaaFile(await r.text(), station);
    } catch { return null; }
  }));
  return [...primary, ...backup.filter((m): m is DecodedMetar => m !== null)];
}
export function simfacInBox(bbox: string | null): boolean {
  const parts = bbox?.split(',').map(Number);
  if (!parts || parts.length !== 4 || !parts.every(Number.isFinite)) return false;
  const [s, w, n, e] = parts;
  return SIMFAC_STATIONS.some(p => p.lat >= s && p.lat <= n && p.lon >= w && p.lon <= e);
}
export function mergeSimfac<T extends { icaoId?: unknown }>(existing: T[], preferred: DecodedMetar[], bbox: string | null): (T | DecodedMetar)[] {
  const bounds = bbox?.split(',').map(Number);
  const inside = preferred.filter(p => recentReportTime(p.obsTime * 1000) && (!bounds || (p.lat! >= bounds[0] && p.lon! >= bounds[1] && p.lat! <= bounds[2] && p.lon! <= bounds[3])));
  const ids = new Set(inside.map(p => p.icaoId));
  return [...existing.filter(p => !ids.has(String(p.icaoId))), ...inside];
}

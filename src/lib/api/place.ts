// Name and time zone of a point, from its coordinates (runs in the browser).
import { fetchWithTimeout } from './fetchWithTimeout';

export interface PlaceInfo {
  name: string;
  /** Seconds east of UTC right now; null when the service gave no time zone. */
  utcOffsetSec: number | null;
}

const NO_NAME = 'Mi ubicación';

// Labels such as "Estados Unidos contiguos" are regions, not a place name.
const isMacroRegion = (s: string) =>
  !s.trim() || /estados unidos contiguos|contiguous united states|central america|américa central|north america|américa del norte|south america|américa del sur|latin america/i.test(s);

const firstName = (candidates: unknown[]): string | null =>
  candidates.find((v): v is string => typeof v === 'string' && !isMacroRegion(v)) ?? null;

/** Offset of an IANA zone now ("America/Bogota" -> -18000), or null when it is not one. */
export function zoneOffsetSec(zone: string, at: Date = new Date()): number | null {
  if (!/^[A-Z][A-Za-z_]+\/[A-Za-z_/+-]+$/.test(zone)) return null;
  try {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
      }).formatToParts(at).map((x) => [x.type, Number(x.value)]),
    );
    const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    return Math.round((wall - at.getTime()) / 60_000) * 60;
  } catch {
    return null;
  }
}

/** Never rejects: an unknown place is "Mi ubicación" with no time zone. */
export async function describePlace(lat: number, lon: number): Promise<PlaceInfo> {
  let utcOffsetSec: number | null = null;
  try {
    const r = await fetchWithTimeout(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=es`, {}, 3000);
    if (r.ok) {
      const d = await r.json() as {
        city?: string; locality?: string; principalSubdivision?: string; countryName?: string;
        localityInfo?: { informative?: Array<{ name?: string }> };
      };
      for (const x of d.localityInfo?.informative ?? []) {
        utcOffsetSec ??= zoneOffsetSec(x.name ?? '');
      }
      const name = firstName([d.city, d.locality, d.principalSubdivision, d.countryName]);
      if (name) return { name, utcOffsetSec };
    }
  } catch { /* try the next service */ }
  try {
    const r = await fetchWithTimeout(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=es`, {}, 3000);
    if (r.ok) {
      const a = (await r.json() as { address?: Record<string, string> }).address ?? {};
      const name = firstName([a.city, a.town, a.village, a.municipality, a.county, a.state, a.country]);
      if (name) return { name, utcOffsetSec };
    }
  } catch { /* no name */ }
  return { name: NO_NAME, utcOffsetSec };
}

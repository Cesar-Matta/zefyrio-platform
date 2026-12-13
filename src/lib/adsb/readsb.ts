// Shared helpers for ADS-B data in the readsb / tar1090 JSON format
// (used by ADSB.lol, adsb.fi and Airplanes.live).

export interface NormalizedAircraft {
  icao24: string;
  callsign: string;
  originCountry: string;
  lat: number;
  lon: number;
  baroAltitude: number | null;
  geoAltitude: number | null;
  onGround: boolean;
  velocity: number | null;
  trueTrack: number | null;
  verticalRate: number | null;
  squawk: string | null;
  category: string | number | null;
  registration: string | null;
  aircraftType: string | null;
}

export interface ReadsbAircraft {
  hex: string; flight?: string; r?: string; t?: string;
  lat?: number; lon?: number; alt_baro?: number | string; alt_geom?: number;
  gs?: number; track?: number; baro_rate?: number; squawk?: string; category?: string;
}

/** Normalizes a readsb/tar1090 JSON payload. adsb.lol uses `ac`, adsb.fi uses `aircraft`. */
export function normalizeReadsb(raw: { ac?: ReadsbAircraft[]; aircraft?: ReadsbAircraft[] }): NormalizedAircraft[] {
  return (raw.ac ?? raw.aircraft ?? [])
    .filter(a => a.hex && a.lat != null && a.lon != null && a.alt_baro !== 'ground')
    .map(a => ({
      icao24: a.hex.replace(/^~/, ''), callsign: (a.flight ?? '').trim() || a.hex, originCountry: '',
      lat: a.lat!, lon: a.lon!,
      baroAltitude: typeof a.alt_baro === 'number' ? a.alt_baro * 0.3048 : null,
      geoAltitude:  a.alt_geom != null ? a.alt_geom * 0.3048 : null,
      onGround: false, velocity: a.gs != null ? a.gs * 0.514444 : null,
      trueTrack: a.track ?? null, verticalRate: a.baro_rate != null ? a.baro_rate * 0.00508 : null,
      squawk: a.squawk ?? null, category: a.category ?? null, registration: a.r ?? null, aircraftType: a.t ?? null,
    }));
}


// The place the pilot picked in the search (or a saved spot). Kept on this
// device so a reload shows the same place instead of going back to the GPS.
export interface ChosenPlace { icao: string; name: string; lat: number; lon: number }

const KEY = 'zefyrio:place:v1';

export function loadChosenPlace(): ChosenPlace | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<ChosenPlace> | null;
    return p && typeof p.icao === 'string' && typeof p.name === 'string'
      && Number.isFinite(p.lat) && Math.abs(p.lat!) <= 90 && Number.isFinite(p.lon) && Math.abs(p.lon!) <= 180
      ? { icao: p.icao, name: p.name, lat: p.lat!, lon: p.lon! }
      : null;
  } catch {
    return null;
  }
}

export function saveChosenPlace(place: ChosenPlace | null): void {
  try {
    if (place) localStorage.setItem(KEY, JSON.stringify(place));
    else localStorage.removeItem(KEY);
  } catch { /* storage blocked: the place lasts until the reload */ }
}

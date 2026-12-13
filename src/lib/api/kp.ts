// Shared Kp helpers (used by /api/telemetry/kp and its tests).

export interface KpNow {
  kp: number | null;
  time: string | null;      // ISO start of the 3-hour UTC block
  kind: 'estimated' | null; // recent Kp is always an estimate, not definitive
  source: 'NOAA SWPC' | 'GFZ Potsdam' | null;
}

const MAX_AGE_MS = 12 * 3600 * 1000; // older than this is not "current"

export function isFreshKp(iso: string, now = Date.now()): boolean {
  const t = Date.parse(iso);
  return Number.isFinite(t) && now - t <= MAX_AGE_MS;
}

// Parses the GFZ Potsdam JSON web service payload
// ({ datetime: [...], Kp: [...], status?: [...] }); returns the latest value.
export function parseGfz(payload: unknown, now = Date.now()): KpNow | null {
  const p = payload as { datetime?: unknown; Kp?: unknown };
  if (!Array.isArray(p?.datetime) || !Array.isArray(p?.Kp)) return null;
  for (let i = p.Kp.length - 1; i >= 0; i--) {
    const kp = Number(p.Kp[i]);
    const dt = p.datetime[i];
    if (typeof dt !== 'string' || !Number.isFinite(kp) || kp < 0) continue;
    const t = Date.parse(dt);
    if (!Number.isFinite(t)) continue;
    const time = new Date(t).toISOString();
    if (!isFreshKp(time, now)) return null;
    return { kp, time, kind: 'estimated', source: 'GFZ Potsdam' };
  }
  return null;
}

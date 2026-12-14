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

// ─── Live sources (server side: the Kp route and the alert job) ───────────

async function fromNoaa(): Promise<KpNow | null> {
  try {
    const res = await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', {
      headers: { 'User-Agent': 'ZefyrioApp/1.0', Accept: 'application/json' },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const rows = await res.json() as Array<{ time_tag?: string; Kp?: number | string }>;
    if (!Array.isArray(rows)) return null;
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      const kp = Number(r?.Kp);
      if (!r?.time_tag || !Number.isFinite(kp)) continue;
      const time = new Date(r.time_tag.endsWith('Z') ? r.time_tag : `${r.time_tag}Z`).toISOString();
      if (!isFreshKp(time)) return null;
      return { kp, time, kind: 'estimated', source: 'NOAA SWPC' };
    }
    return null;
  } catch {
    return null;
  }
}

async function fromGfz(): Promise<KpNow | null> {
  try {
    const end = new Date();
    const start = new Date(end.getTime() - 24 * 3600 * 1000);
    const fmt = (d: Date) => d.toISOString().slice(0, 19) + 'Z';
    const url = `https://kp.gfz.de/app/json/?start=${fmt(start)}&end=${fmt(end)}&index=Kp`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ZefyrioApp/1.0', Accept: 'application/json' },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return parseGfz(await res.json());
  } catch {
    return null;
  }
}

/** NOAA first, GFZ as backup; kp is null when neither answers (never invented). */
export async function fetchCurrentKp(): Promise<KpNow> {
  return (await fromNoaa()) ?? (await fromGfz()) ?? { kp: null, time: null, kind: null, source: null };
}

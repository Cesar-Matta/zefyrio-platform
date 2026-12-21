// The planetary Kp index right now. One answer for the whole app: the home
// card, the GO / NO-GO decision, the Kp detail screen and the alert job.
//
// Several official readings describe "now" and they do not always agree, so the
// current value is the HIGHEST of the recent ones: a drone pilot must not be
// told the field is calm because the calmest source was the one that answered.
// Nothing is invented: a source that fails is listed as not available, and kp
// is null when none of them answers.

export type KpSourceId = 'noaa-1m' | 'gfz-kp' | 'noaa-3h' | 'noaa-now';

export interface KpReading {
  id: KpSourceId;
  kp: number | null;
  /** ISO time the reading describes (start of its block for 3-hour ones). */
  time: string | null;
}

export interface KpNow {
  kp: number | null;
  /** ISO start of the 3-hour UTC block the value belongs to. */
  time: string | null;
  /** Organisation behind the value, for the saved report. */
  source: string | null;
  sources: KpReading[];
  /** Highest minus lowest recent reading; null with fewer than two. */
  spread: number | null;
}

const BLOCK_MS = 3 * 3_600_000;
// The block in progress and the one that just ended. Older ones are history.
const MAX_AGE_MS = 2 * BLOCK_MS;

/** True for a reading about now: not older than the previous block, not a future one. */
export function isFreshKp(iso: string, now = Date.now()): boolean {
  const t = Date.parse(iso);
  return Number.isFinite(t) && t <= now && now - t <= MAX_AGE_MS;
}

const utc = (tag: string): string | null => {
  const t = Date.parse(/Z$|[+-]\d\d:\d\d$/.test(tag) ? tag : `${tag.replace(' ', 'T')}Z`);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Combine the readings into the value the app uses. */
export function worstKp(readings: KpReading[], now = Date.now()): KpNow {
  const fresh = readings.filter((r): r is KpReading & { kp: number; time: string } =>
    r.kp !== null && r.time !== null && isFreshKp(r.time, now));
  const sources = readings.map((r) => (fresh.includes(r as never) ? r : { ...r, kp: null, time: null }));
  if (fresh.length === 0) return { kp: null, time: null, source: null, sources, spread: null };
  const worst = fresh.reduce((a, b) => (b.kp > a.kp || (b.kp === a.kp && b.time > a.time) ? b : a));
  const vals = fresh.map((r) => r.kp);
  return {
    kp: worst.kp,
    time: new Date(Math.floor(Date.parse(worst.time) / BLOCK_MS) * BLOCK_MS).toISOString(),
    source: worst.id === 'gfz-kp' ? 'GFZ Potsdam' : 'NOAA SWPC',
    sources,
    spread: fresh.length > 1 ? round1(Math.max(...vals) - Math.min(...vals)) : null,
  };
}

/** Latest value of the GFZ Potsdam payload ({ datetime: [...], Kp: [...] }). */
export function parseGfz(payload: unknown): KpReading {
  const none: KpReading = { id: 'gfz-kp', kp: null, time: null };
  const p = payload as { datetime?: unknown; Kp?: unknown } | null;
  if (!Array.isArray(p?.datetime) || !Array.isArray(p?.Kp)) return none;
  for (let i = p.Kp.length - 1; i >= 0; i--) {
    const kp = p.Kp[i];
    const time = typeof p.datetime[i] === 'string' ? utc(p.datetime[i]) : null;
    if (typeof kp === 'number' && Number.isFinite(kp) && kp >= 0 && time) return { id: 'gfz-kp', kp: round1(kp), time };
  }
  return none;
}

/** Last measured block and the block in progress, from NOAA's observed + forecast list. */
export function parseNoaaBlocks(payload: unknown, now = Date.now()): [KpReading, KpReading] {
  let last: KpReading = { id: 'noaa-3h', kp: null, time: null };
  let current: KpReading = { id: 'noaa-now', kp: null, time: null };
  if (!Array.isArray(payload)) return [last, current];
  for (const row of payload as Array<{ time_tag?: unknown; kp?: unknown; observed?: unknown } | null>) {
    const kp = Number(row?.kp);
    const time = typeof row?.time_tag === 'string' ? utc(row.time_tag) : null;
    if (!time || row?.kp == null || !Number.isFinite(kp)) continue;
    const t = Date.parse(time);
    // "estimated" rows also cover blocks that have not started yet: those are a
    // forecast, never the current value.
    if (t > now) continue;
    if (t + BLOCK_MS > now) current = { id: 'noaa-now', kp: round1(kp), time };
    else if (row.observed !== 'predicted') last = { id: 'noaa-3h', kp: round1(kp), time };
  }
  return [last, current];
}

async function getJson(url: string): Promise<unknown> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ZefyrioApp/1.0', Accept: 'application/json' },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

function parseNoaa1m(payload: unknown): KpReading {
  const last = Array.isArray(payload) ? payload[payload.length - 1] as { time_tag?: unknown; estimated_kp?: unknown; kp_index?: unknown } : null;
  const kp = typeof last?.estimated_kp === 'number' ? last.estimated_kp : last?.kp_index;
  const time = typeof last?.time_tag === 'string' ? utc(last.time_tag) : null;
  return typeof kp === 'number' && Number.isFinite(kp) && time
    ? { id: 'noaa-1m', kp: round1(kp), time }
    : { id: 'noaa-1m', kp: null, time: null };
}

/** Current Kp with every reading behind it (server side: the Kp route and the alert job). */
export async function fetchCurrentKp(): Promise<KpNow> {
  // Rounded to 10 minutes so the address, and with it the cache, is reused.
  const now = Math.floor(Date.now() / 600_000) * 600_000;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 19) + 'Z';
  const [minute, gfz, blocks] = await Promise.all([
    getJson('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json'),
    getJson(`https://kp.gfz.de/app/json/?start=${iso(now - 24 * 3_600_000)}&end=${iso(now + BLOCK_MS)}&index=Kp`),
    getJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json'),
  ]);
  const [last, current] = parseNoaaBlocks(blocks);
  return worstKp([parseNoaa1m(minute), current, last, parseGfz(gfz)]);
}

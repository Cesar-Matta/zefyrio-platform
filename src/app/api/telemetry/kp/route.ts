import { NextResponse } from 'next/server';
import { type KpNow, isFreshKp, parseGfz } from '@/lib/api/kp';

// Current planetary Kp index.
//
// Primary source: NOAA SWPC estimated planetary Kp (3-hour blocks, 8
// real-time magnetometers). Backup: GFZ Potsdam nowcast Kp (the official
// Kp producer, 13 observatories). Both are preliminary for recent hours.
//
// The response always says where the value came from and which 3-hour
// block it describes. When neither source answers, kp is null — the app
// must show "no data", never an invented number.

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

export async function GET() {
  const result: KpNow =
    (await fromNoaa()) ??
    (await fromGfz()) ??
    { kp: null, time: null, kind: null, source: null };
  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=300' },
  });
}

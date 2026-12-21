import { NextResponse } from 'next/server';

// NOAA SWPC 3-day Kp forecast, normalised.
// Each entry is one 3-hour UTC block. `kind` keeps NOAA's own label so the
// app can tell the pilot whether a value is observed, estimated or a
// forecast. On any failure the list is empty — never invented values.

export interface KpBlock {
  time: string; // ISO start of the 3-hour UTC block
  kp: number;
  kind: 'observed' | 'estimated' | 'predicted';
}

export async function GET() {
  let blocks: KpBlock[] = [];
  try {
    const res = await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json', {
      headers: { 'User-Agent': 'ZefyrioApp/1.0', Accept: 'application/json' },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const rows = await res.json() as Array<{ time_tag?: string; kp?: number | string; observed?: string }>;
      if (Array.isArray(rows)) {
        blocks = rows
          .filter(r => r && typeof r.time_tag === 'string' && Number.isFinite(Number(r.kp)))
          .map(r => {
            const tag = r.time_tag as string;
            const k = (r.observed ?? '').toLowerCase();
            const kind: KpBlock['kind'] = k === 'observed' ? 'observed' : k === 'predicted' ? 'predicted' : 'estimated';
            return {
              time: new Date(tag.endsWith('Z') ? tag : `${tag}Z`).toISOString(),
              kp: Number(r.kp),
              kind,
            };
          });
      }
    }
  } catch (error) {
    console.error('Error fetching NOAA Kp Forecast:', error);
  }
  return NextResponse.json({ source: 'NOAA SWPC', blocks }, {
    headers: { 'Cache-Control': blocks.length ? 'public, s-maxage=600, stale-while-revalidate=300' : 'no-store' },
  });
}

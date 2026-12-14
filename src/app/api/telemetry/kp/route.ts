import { NextResponse } from 'next/server';
import { type KpNow, fetchCurrentKp } from '@/lib/api/kp';

// Current planetary Kp index.
//
// Primary source: NOAA SWPC estimated planetary Kp (3-hour blocks, 8
// real-time magnetometers). Backup: GFZ Potsdam nowcast Kp (the official
// Kp producer, 13 observatories). Both are preliminary for recent hours.
//
// The response always says where the value came from and which 3-hour
// block it describes. When neither source answers, kp is null — the app
// must show "no data", never an invented number.

export async function GET() {
  const result: KpNow = await fetchCurrentKp();
  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=300' },
  });
}

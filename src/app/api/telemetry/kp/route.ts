import { NextResponse } from 'next/server';
import { fetchCurrentKp } from '@/lib/api/kp';

// Current planetary Kp and the readings it was taken from (see lib/api/kp.ts).
// When no source answers, kp is null: the app shows "no data", never a guess.
export async function GET() {
  const result = await fetchCurrentKp();
  return NextResponse.json(result, {
    headers: {
      'Cache-Control': result.kp === null ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=120',
    },
  });
}

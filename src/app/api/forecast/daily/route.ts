// /api/forecast/daily — 8-day forecast with a real backup source.
// Open-Meteo from the server first, then MET Norway. When neither answers,
// days is empty and the app says so instead of showing nothing or made-up days.
import { NextRequest, NextResponse } from 'next/server';
import { openMeteoDailyUrl, parseOpenMeteoDaily, parseMetNoDaily, type DailyResult } from '@/lib/weather/daily';

const MET_NO_UA = 'Zefyrio/1.0 https://zefyrio.vercel.app';

async function getJson(url: string, init: RequestInit & { next?: { revalidate: number } }) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(url, { ...init, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') ?? '');
  const lon = parseFloat(searchParams.get('lon') ?? '');
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return NextResponse.json({ source: null, days: [], error: 'lat/lon inválidos' }, { status: 400 });
  }
  const la = Math.round(lat * 100) / 100;
  const lo = Math.round(lon * 100) / 100;
  const tried: Record<string, string> = {};

  let result: DailyResult | null = null;
  try {
    result = parseOpenMeteoDaily(await getJson(openMeteoDailyUrl(la, lo), { next: { revalidate: 1800 } }));
    tried['Open-Meteo'] = result ? 'ok' : 'malformed';
  } catch (e) {
    tried['Open-Meteo'] = e instanceof Error ? e.message : 'error';
  }
  if (!result) {
    try {
      const url = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${la}&lon=${lo}`;
      result = parseMetNoDaily(await getJson(url, { headers: { 'User-Agent': MET_NO_UA }, next: { revalidate: 1800 } }), lo);
      tried['MET Norway'] = result ? 'ok' : 'malformed';
    } catch (e) {
      tried['MET Norway'] = e instanceof Error ? e.message : 'error';
    }
  }

  return NextResponse.json(
    { source: result?.source ?? null, days: result?.days ?? [], sources: tried },
    { headers: { 'Cache-Control': result ? 'public, s-maxage=900' : 'no-store' } },
  );
}

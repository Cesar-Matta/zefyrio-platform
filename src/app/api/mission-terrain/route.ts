import { NextResponse } from 'next/server';
import { validPoint, type MissionPoint } from '@/lib/missionPlanner';
import { hitDurable, ipBucket, tooManyRequests } from '@/lib/rateLimit';

const inUsCoverage = (p: MissionPoint) => p.lat >= 24.396308 && p.lat <= 49.384358 && p.lon >= -124.848974 && p.lon <= -66.885444;
const numeric = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) && n > -500 && n < 9000 ? n : null;
};
const resolutionMeters = (v: unknown, latitude: number): number | null => {
  const n = numeric(v);
  if (n === null || n <= 0) return null;
  return n < 0.01 ? n * 111_320 * Math.cos(latitude * Math.PI / 180) : n;
};

export async function POST(request: Request) {
  if (!(await hitDurable(ipBucket(request, 'mission-terrain'), 12, 3600))) return tooManyRequests(3600);
  let points: MissionPoint[];
  try {
    const raw = await request.text();
    if (raw.length > 12_000) return NextResponse.json({ error: 'Request too large' }, { status: 413 });
    const body = JSON.parse(raw) as { points?: unknown };
    if (!Array.isArray(body.points)) return NextResponse.json({ error: 'Invalid points' }, { status: 400 });
    points = body.points as MissionPoint[];
  } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  if (points.length < 2 || points.length > 24 || points.some(p => !validPoint(p))) return NextResponse.json({ error: 'Invalid points' }, { status: 400 });

  const checkedAt = Date.now();
  if (points.some(p => !inUsCoverage(p))) {
    try {
      if (!(await hitDurable(ipBucket(request, 'mission-terrain-global'), 1, 1))) return tooManyRequests(1);
      const apiBase = process.env.OPENTOPO_API_BASE_URL ?? 'https://api.opentopodata.org';
      const datasetId = process.env.OPENTOPO_DATASET_ID ?? 'srtm30m';
      const url = new URL(`/v1/${datasetId}`, apiBase);
      url.searchParams.set('locations', points.map(point => `${point.lat},${point.lon}`).join('|'));
      const headers = process.env.OPENTOPO_API_TOKEN ? { 'X-Terrain-Token': process.env.OPENTOPO_API_TOKEN } : undefined;
      const response = await fetch(url, { cache: 'no-store', headers, signal: AbortSignal.timeout(8_000) });
      if (!response.ok) throw new Error('Global terrain request failed');
      const data = await response.json() as { status?: string; results?: { elevation?: unknown; dataset?: unknown }[] };
      if (data.status !== 'OK' || !Array.isArray(data.results) || data.results.length !== points.length) throw new Error('Invalid global terrain response');
      const samples = points.map((point, i) => {
        const elevationM = numeric(data.results![i]?.elevation);
        const dataSource = datasetId === 'mapzen' ? 'Mapzen Terrain (~30 m; fuentes abiertas combinadas)' : 'SRTM (~30 m) · USGS · OpenTopoData';
        return { point, elevationM, resolutionM: elevationM === null ? null : 30, dataSource: elevationM === null ? null : dataSource, acquisitionDate: null };
      });
      const resolved = samples.filter(sample => sample.elevationM !== null).length;
      const coverage = resolved === 0 ? 'unavailable' : resolved === samples.length ? 'available' : 'partial';
      const source = datasetId === 'mapzen' ? 'OpenTopoData · Mapzen Terrain (~30 m)' : 'OpenTopoData · SRTM (~30 m)';
      return NextResponse.json({ source, checkedAt, coverage, samples }, { headers: { 'Cache-Control': 'no-store' } });
    } catch {
      const source = process.env.OPENTOPO_DATASET_ID === 'mapzen' ? 'OpenTopoData · Mapzen Terrain (~30 m)' : 'OpenTopoData · SRTM (~30 m)';
      return NextResponse.json({ source, checkedAt, coverage: 'unavailable', samples: points.map(point => ({ point, elevationM: null, resolutionM: null, dataSource: null, acquisitionDate: null })) }, { headers: { 'Cache-Control': 'no-store' } });
    }
  }
  const samples = await Promise.all(points.map(async point => {
    try {
      const url = new URL('https://epqs.nationalmap.gov/v1/json');
      url.search = new URLSearchParams({ x: String(point.lon), y: String(point.lat), units: 'Meters', wkid: '4326', includeDate: 'true' }).toString();
      const response = await fetch(url, { next: { revalidate: 86_400 }, signal: AbortSignal.timeout(8_000) });
      if (!response.ok) return { point, elevationM: null, resolutionM: null };
      const data = await response.json() as { value?: unknown; resolution?: unknown; attributes?: Record<string, unknown> };
      const attrs = data.attributes ?? {};
      const dataSource = [attrs.Data_Source, attrs.Dataset, attrs.Source].find((v): v is string => typeof v === 'string' && !!v.trim()) ?? null;
      const acquisitionDate = [attrs.AcquisitionDate, attrs.Acquisition_Date].find((v): v is string => typeof v === 'string' && !!v.trim()) ?? null;
      return { point, elevationM: numeric(data.value), resolutionM: resolutionMeters(data.resolution, point.lat), dataSource, acquisitionDate };
    } catch { return { point, elevationM: null, resolutionM: null, dataSource: null, acquisitionDate: null }; }
  }));
  const resolved = samples.filter(s => s.elevationM !== null).length;
  const coverage = resolved === 0 ? 'unavailable' : resolved === samples.length ? 'available' : 'partial';
  return NextResponse.json({ source: 'USGS 3DEP EPQS', checkedAt, coverage, samples }, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600' } });
}

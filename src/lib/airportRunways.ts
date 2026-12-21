export interface RunwayAxis {
  designator: string;
  trueHeading?: number;
  headingEstimated?: boolean;
  lengthM?: number | null;
  widthM?: number | null;
  surface?: string;
}
export interface SourceRunway {
  designator?: string;
  trueHeading?: number | null;
  alignedTrueNorth?: boolean;
  headingEstimated?: boolean;
  endA?: { lat: number | null; lon: number | null };
  endB?: { lat: number | null; lon: number | null };
  lengthM?: number | null;
  widthM?: number | null;
  surface?: string | { mainComposite?: number };
  dimension?: { length?: { value?: number }; width?: { value?: number } };
}
const end = (s: string) => /^(0[1-9]|[12]\d|3[0-6])([LRC]?)$/.exec(s);
function reciprocal(value: string): string | null {
  const match = end(value);
  if (!match) return null;
  const n = (Number(match[1]) + 17) % 36 + 1;
  const suffix: Record<string, string> = { L: 'R', R: 'L', C: 'C', '': '' };
  return String(n).padStart(2, '0') + suffix[match[2]];
}
export function normalizeRunways(rows: SourceRunway[]): RunwayAxis[] {
  const seen = new Set<string>();
  const result: RunwayAxis[] = [];
  for (const row of rows) {
    const parts = row.designator?.toUpperCase().split('/').map(s => s.trim()) ?? [];
    const a = parts[0];
    if (!a || !end(a)) continue;
    const b = parts[1] || reciprocal(a);
    if (!b || !end(b)) continue;
    const key = [a, b].sort().join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    let heading: number | undefined;
    if (typeof row.trueHeading === 'number' && Number.isFinite(row.trueHeading) && row.alignedTrueNorth !== false) heading = (row.trueHeading + 360) % 360;
    const pa = row.endA, pb = row.endB;
    if (heading === undefined && pa && pb && [pa.lat, pa.lon, pb.lat, pb.lon].every(v => typeof v === 'number' && Number.isFinite(v))) {
      const rad = Math.PI / 180;
      const delta = (pb.lon! - pa.lon!) * rad;
      heading = (Math.atan2(Math.sin(delta) * Math.cos(pb.lat! * rad), Math.cos(pa.lat! * rad) * Math.sin(pb.lat! * rad) - Math.sin(pa.lat! * rad) * Math.cos(pb.lat! * rad) * Math.cos(delta)) / rad + 360) % 360;
    }
    const estimated = row.headingEstimated === true || heading === undefined;
    const surf = row.surface;
    result.push({
      designator: `${a}/${b}`, trueHeading: heading ?? Number(a.slice(0, 2)) * 10 % 360, headingEstimated: estimated,
      lengthM: row.lengthM ?? row.dimension?.length?.value, widthM: row.widthM ?? row.dimension?.width?.value,
      surface: typeof surf === 'string' ? surf : surf?.mainComposite === 0 ? 'ASP' : surf?.mainComposite === 1 ? 'CON' : undefined,
    });
  }
  return result.sort((a, b) => (b.lengthM ?? 0) - (a.lengthM ?? 0));
}

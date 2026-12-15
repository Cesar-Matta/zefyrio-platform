// Distance from a point to an airspace zone, for the server and the browser.
// The distance to a big zone is not the distance to its centre: inside it the
// distance is 0; outside, it is the distance to the nearest edge.
import type { GeoPolygon } from '@/lib/types/api';

const NM_PER_DEG_LAT = 60;

function rings(geom: GeoPolygon | null | undefined): number[][][] {
  if (!geom) return [];
  if (geom.type === 'Polygon') return [(geom.coordinates[0] as number[][]) ?? []];
  if (geom.type === 'MultiPolygon') return (geom.coordinates as number[][][][]).map((p) => p[0] ?? []);
  return [];
}

function insideRing(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export interface EdgeHit {
  /** NM to the nearest edge; 0 when the point is inside. */
  distanceNm: number;
  inside: boolean;
  /** Nearest point of the edge, [lat, lon]. */
  edge: [number, number];
}

/** Nearest edge of the zone, or null when it has no usable outline. */
export function nearestEdge(geom: GeoPolygon | null | undefined, lat: number, lon: number): EdgeHit | null {
  const rs = rings(geom).filter((r) => r.length >= 3);
  if (rs.length === 0) return null;
  const inside = rs.some((r) => insideRing(r, lon, lat));
  // Local flat projection: good enough at drone distances.
  const kx = NM_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  let bx0 = 0, by0 = 0;
  for (const r of rs) {
    for (let i = 1; i < r.length; i++) {
      const ax = (r[i - 1][0] - lon) * kx, ay = (r[i - 1][1] - lat) * NM_PER_DEG_LAT;
      const bx = (r[i][0] - lon) * kx, by = (r[i][1] - lat) * NM_PER_DEG_LAT;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
      const px = ax + t * dx, py = ay + t * dy;
      const d = Math.hypot(px, py);
      if (d < best) { best = d; bx0 = px; by0 = py; }
    }
  }
  if (!Number.isFinite(best)) return null;
  return {
    distanceNm: inside ? 0 : best,
    inside,
    edge: [lat + by0 / NM_PER_DEG_LAT, lon + (kx ? bx0 / kx : 0)],
  };
}

/** Distance in NM from the point to the zone's edge; 0 if inside. */
export function distanceToZoneNm(geom: GeoPolygon | null | undefined, lat: number, lon: number): number | null {
  const hit = nearestEdge(geom, lat, lon);
  return hit ? hit.distanceNm : null;
}

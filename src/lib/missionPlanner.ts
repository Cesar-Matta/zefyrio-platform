export interface MissionPoint { lat: number; lon: number; heightM?: number }
export interface MissionWind {
  speedKmh: number;
  directionDeg: number;
  gustKmh: number | null;
  time: number;
}
export interface MissionSettings {
  enduranceMin: number;
  airspeedKmh: number;
  batteryPct: number;
  reservePct: number;
  workMin: number;
  overheadMin: number;
  heightM: 10 | 80 | 120;
  rthHeightM: number | null;
}
export const MAX_MISSION_POINTS = 200;
export const MAX_MISSION_RADIUS_KM = 20;
export const DEFAULT_MISSION_SETTINGS: MissionSettings = {
  enduranceMin: 0, airspeedKmh: 0, batteryPct: 100, reservePct: 25,
  workMin: 0, overheadMin: 2, heightM: 80, rthHeightM: null,
};

export function validPoint(p: unknown): p is MissionPoint {
  if (!p || typeof p !== 'object') return false;
  const v = p as MissionPoint;
  return Number.isFinite(v.lat) && Number.isFinite(v.lon) && Math.abs(v.lat) <= 85 && Math.abs(v.lon) <= 180
    && (v.heightM === undefined || Number.isFinite(v.heightM) && v.heightM >= 10 && v.heightM <= 500);
}
export function missionDistance(a: MissionPoint, b: MissionPoint): number {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function missionBearing(a: MissionPoint, b: MissionPoint): number {
  const rad = Math.PI / 180;
  const dl = (b.lon - a.lon) * rad;
  return (Math.atan2(Math.sin(dl) * Math.cos(b.lat * rad), Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(dl)) / rad + 360) % 360;
}
export function routeProblem(points: MissionPoint[]): 'points' | 'radius' | null {
  if (points.length > MAX_MISSION_POINTS || points.some(p => !validPoint(p))) return 'points';
  if (points.some(p => missionDistance(points[0], p) > MAX_MISSION_RADIUS_KM || Math.abs(p.lon - points[0].lon) > 180)) return 'radius';
  return null;
}
export function closedMission(points: MissionPoint[]): MissionPoint[] {
  return points.length < 2 ? points : [...points, points[0]];
}
const midpoint = (a: MissionPoint, b: MissionPoint): MissionPoint => ({ lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 });

// The first N samples describe the closed route. The rest describe an immediate
// direct return from each waypoint, including one that is not on the planned path.
export function missionWindPoints(points: MissionPoint[]): MissionPoint[] {
  const closed = closedMission(points);
  return [...closed.slice(1).map((p, i) => midpoint(closed[i], p)), ...points.slice(1).map(p => midpoint(p, points[0]))];
}

/** Limit model queries while preserving the imported path and its crossings. */
export function missionWeatherSamples(points: MissionPoint[]) {
  const targets = missionWindPoints(points);
  if (targets.length <= 24) return { samples: targets, indices: targets.map((_, i) => i) };
  const samples = [targets[0]];
  const nearest = targets.map(p => missionDistance(p, samples[0]));
  while (samples.length < 24) {
    const farthest = nearest.reduce((best, distance, i) => distance > nearest[best] ? i : best, 0);
    if (nearest[farthest] < 0.25) break;
    const next = targets[farthest];
    samples.push(next);
    targets.forEach((p, i) => { nearest[i] = Math.min(nearest[i], missionDistance(p, next)); });
  }
  return { samples, indices: targets.map(p => samples.reduce((best, q, i) => missionDistance(p, q) < missionDistance(p, samples[best]) ? i : best, 0)) };
}
export function settingsValid(s: MissionSettings): boolean {
  return [s.enduranceMin, s.airspeedKmh, s.batteryPct, s.reservePct, s.workMin, s.overheadMin].every(Number.isFinite)
    && s.enduranceMin > 0 && s.enduranceMin <= 180 && s.airspeedKmh > 0 && s.airspeedKmh <= 160
    && s.batteryPct > 0 && s.batteryPct <= 100 && s.reservePct >= 20 && s.reservePct < s.batteryPct
    && s.workMin >= 0 && s.workMin <= 180 && s.overheadMin >= 2 && s.overheadMin <= 60
    && [10, 80, 120].includes(s.heightM)
    && (s.rthHeightM === null || s.rthHeightM === undefined || Number.isFinite(s.rthHeightM) && s.rthHeightM >= 10 && s.rthHeightM <= 500);
}

export function windAlongTrack(airspeed: number, bearing: number, wind: MissionWind) {
  const angle = (wind.directionDeg - bearing) * Math.PI / 180;
  const headwindKmh = wind.speedKmh * Math.cos(angle);
  const crosswindKmh = wind.speedKmh * Math.sin(angle);
  const alongAir = Math.sqrt(Math.max(0, airspeed ** 2 - crosswindKmh ** 2));
  const groundKmh = Math.abs(crosswindKmh) >= airspeed ? 0 : Math.max(0, alongAir - headwindKmh);
  return { headwindKmh, crosswindKmh, groundKmh };
}
export function usableWind(w: MissionWind | null | undefined, now: number): w is MissionWind {
  return !!w && Number.isFinite(w.speedKmh) && w.speedKmh >= 0 && w.speedKmh <= 400
    && Number.isFinite(w.directionDeg) && w.directionDeg >= 0 && w.directionDeg <= 360
    && Number.isFinite(w.time) && now - w.time <= 90 * 60_000 && w.time - now <= 5 * 60_000;
}

export function evaluateMission(points: MissionPoint[], s: MissionSettings, winds: (MissionWind | null)[], now: number) {
  const path = closedMission(points);
  const valid = settingsValid(s) && routeProblem(points) === null && points.length >= 2;
  const legs = path.slice(1).map((to, i) => {
    const from = path[i];
    const distanceKm = missionDistance(from, to);
    const bearing = missionBearing(from, to);
    const wind = usableWind(winds[i], now) ? winds[i] : null;
    const components = wind && valid ? windAlongTrack(s.airspeedKmh, bearing, wind) : null;
    const minutes = distanceKm < 0.001 ? 0 : components && components.groundKmh > 0.1 ? distanceKm / components.groundKmh * 60 : null;
    return { from, to, distanceKm, bearing, wind, ...components, minutes, returning: i === path.length - 2 };
  });
  let prefixMin: number | null = 0;
  let worstRequiredMin = 0;
  let returnBlocked = false;
  let missing = false;
  const returns = points.slice(1).map((p, i) => {
    const leg = legs[i];
    if (leg?.minutes == null) { prefixMin = null; } else if (prefixMin !== null) { prefixMin += leg.minutes; }
    const sample = winds[legs.length + i];
    const wind = usableWind(sample, now) ? sample : null;
    const distanceKm = missionDistance(p, points[0]);
    const components = valid && wind ? windAlongTrack(s.airspeedKmh, missionBearing(p, points[0]), wind) : null;
    const minutes = distanceKm < 0.001 ? 0 : components && components.groundKmh > 0.1 ? distanceKm / components.groundKmh * 60 : null;
    if (!components) missing = true;
    else if (minutes === null) returnBlocked = true;
    // Work is planned at the destination. An early return skips work not started.
    const workMin = i === points.length - 2 ? s.workMin : 0;
    const requiredMin = valid && minutes !== null && prefixMin !== null ? prefixMin + minutes + workMin + s.overheadMin : null;
    if (requiredMin !== null) worstRequiredMin = Math.max(worstRequiredMin, requiredMin);
    const remainingPct = requiredMin !== null ? s.batteryPct - requiredMin / s.enduranceMin * 100 : null;
    return { waypoint: i + 1, minutes, requiredMin, distanceKm, wind, groundKmh: components?.groundKmh ?? null,
      consumedPct: minutes !== null && valid ? minutes / s.enduranceMin * 100 : null,
      remainingPct, marginPct: remainingPct !== null ? remainingPct - s.reservePct : null };
  });
  const blocked = returnBlocked || legs.some(l => l.wind && l.minutes === null && valid);
  const routeComplete = valid && legs.every(l => l.wind && l.minutes !== null);
  const returnsComplete = valid && !missing && !returnBlocked && returns.every(r => r.requiredMin !== null);
  const transitMin = routeComplete ? legs.reduce((sum, l) => sum + l.minutes!, 0) : null;
  const totalMin = transitMin !== null ? transitMin + s.workMin + s.overheadMin : null;
  const complete = routeComplete && returnsComplete && totalMin !== null && totalMin <= 60;
  const requiredMin = totalMin !== null && returnsComplete ? Math.max(totalMin, worstRequiredMin) : null;
  const availableMin = valid ? s.enduranceMin * (s.batteryPct - s.reservePct) / 100 : null;
  let elapsedMin: number | null = 0;
  const timeline = legs.map((leg, i) => {
    const extraMin = (i === 0 ? s.overheadMin / 2 : 0) + (leg.returning ? s.workMin + s.overheadMin / 2 : 0);
    if (!valid || leg.minutes === null) elapsedMin = null;
    else if (elapsedMin !== null) elapsedMin += leg.minutes + extraMin;
    return { waypoint: leg.returning ? 0 : i + 1, elapsedMin,
      consumedPct: leg.minutes !== null && valid ? (leg.minutes + extraMin) / s.enduranceMin * 100 : null,
      remainingPct: elapsedMin !== null ? s.batteryPct - elapsedMin / s.enduranceMin * 100 : null };
  });
  const phases = [
    { id: 'launch' as const, minutes: valid ? s.overheadMin / 2 : null },
    { id: 'outbound' as const, minutes: valid && legs.filter(l => !l.returning).every(l => l.minutes !== null) ? legs.filter(l => !l.returning).reduce((sum, l) => sum + l.minutes!, 0) : null },
    { id: 'work' as const, minutes: valid ? s.workMin : null },
    { id: 'return' as const, minutes: valid ? legs.at(-1)?.minutes ?? null : null },
    { id: 'landing' as const, minutes: valid ? s.overheadMin / 2 : null },
  ].map(phase => ({ ...phase, consumedPct: phase.minutes !== null ? phase.minutes / s.enduranceMin * 100 : null }));
  return {
    legs, returns, timeline, phases, blocked, complete, routeComplete, returnsComplete,
    distanceKm: legs.reduce((sum, l) => sum + l.distanceKm, 0),
    totalMin, requiredMin, availableMin, transitMin,
    consumedPct: totalMin !== null ? totalMin / s.enduranceMin * 100 : null,
    remainingPct: totalMin !== null ? s.batteryPct - totalMin / s.enduranceMin * 100 : null,
    marginMin: requiredMin !== null && availableMin !== null ? availableMin - requiredMin : null,
  };
}

export interface MissionZone {
  type: 'Feature';
  geometry: { type: string; coordinates: unknown[] };
  properties: {
    _id?: string; name?: string; type?: string | number; typeLabel?: string;
    icaoClass?: string | number; activity?: string | number;
    lowerLimit?: { value?: number; unit?: number; referenceDatum?: number };
    upperLimit?: { value?: number; unit?: number; referenceDatum?: number };
    aip?: { lower?: string; upper?: string; authority?: string; airac?: string; remarks?: string };
    aerocivil?: { lower?: string | null; upper?: string | null; remarks?: string; editedAt?: string | null };
  };
}
type XY = number[];
function onSegment(p: XY, a: XY, b: XY): boolean {
  const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  return Math.abs(cross) < 1e-10 && p[0] >= Math.min(a[0], b[0]) - 1e-10 && p[0] <= Math.max(a[0], b[0]) + 1e-10
    && p[1] >= Math.min(a[1], b[1]) - 1e-10 && p[1] <= Math.max(a[1], b[1]) + 1e-10;
}
function segmentsTouch(a: XY, b: XY, c: XY, d: XY): boolean {
  if (onSegment(a, c, d) || onSegment(b, c, d) || onSegment(c, a, b) || onSegment(d, a, b)) return true;
  const orient = (p: XY, q: XY, r: XY) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0;
}
function insideRing(p: XY, ring: XY[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (onSegment(p, a, b)) return true;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
export function validZoneGeometry(g: MissionZone['geometry']): boolean {
  if (!g || !['Polygon', 'MultiPolygon'].includes(g.type) || !Array.isArray(g.coordinates)) return false;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.length > 0 && polys.every(poly => Array.isArray(poly) && poly.length > 0 && poly.every(ring =>
    Array.isArray(ring) && ring.length >= 4 && ring.every(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))));
}
function segmentInGeometry(a: XY, b: XY, g: MissionZone['geometry']): boolean {
  const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as XY[][][];
  return polys.some(poly => {
    const inside = (p: XY) => insideRing(p, poly[0]) && !poly.slice(1).some(hole => insideRing(p, hole));
    if (inside(a) || inside(b)) return true;
    return poly.some(ring => ring.some((p, i) => segmentsTouch(a, b, p, ring[(i + 1) % ring.length])));
  });
}
export function missionZoneCrossings(points: MissionPoint[], zones: MissionZone[]) {
  const path = closedMission(points);
  const seen = new Set<string>();
  return zones.flatMap(zone => {
    if (!validZoneGeometry(zone.geometry)) return [];
    const legs: number[] = [];
    for (let i = 1; i < path.length; i++) {
      if (segmentInGeometry([path[i - 1].lon, path[i - 1].lat], [path[i].lon, path[i].lat], zone.geometry)) legs.push(i);
    }
    const key = JSON.stringify([zone.properties._id, zone.properties.name, zone.properties.type, zone.geometry]);
    if (!legs.length || seen.has(key)) return [];
    seen.add(key);
    return [{ zone, legs }];
  });
}

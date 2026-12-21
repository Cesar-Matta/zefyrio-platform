import { closedMission, missionDistance, validPoint, type MissionPoint } from './missionPlanner';

export function missionTerrainSamples(points: MissionPoint[], maxSamples = 24): { points: MissionPoint[]; spacingKm: number } {
  const path = closedMission(points);
  if (path.length < 2 || !Number.isInteger(maxSamples) || maxSamples < 2) return { points: [], spacingKm: 0 };
  const legs = path.slice(1).map((to, index) => ({ from: path[index], to, length: missionDistance(path[index], to) }));
  const totalKm = legs.reduce((sum, leg) => sum + leg.length, 0);
  if (!Number.isFinite(totalKm) || totalKm <= 0) return { points: [], spacingKm: 0 };
  const count = Math.min(maxSamples, Math.max(2, Math.ceil(totalKm / 2) + 1));
  const samples = Array.from({ length: count }, (_, i) => {
    const distance = totalKm * i / (count - 1);
    let remaining = distance;
    for (const leg of legs) {
      if (remaining <= leg.length || leg === legs.at(-1)) {
        const fraction = leg.length ? Math.min(1, remaining / leg.length) : 0;
        return { lat: leg.from.lat + (leg.to.lat - leg.from.lat) * fraction, lon: leg.from.lon + (leg.to.lon - leg.from.lon) * fraction };
      }
      remaining -= leg.length;
    }
    return path[path.length - 1];
  });
  return { points: samples.filter(validPoint), spacingKm: totalKm / (count - 1) };
}

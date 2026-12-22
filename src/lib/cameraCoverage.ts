import type { MissionCameraPlan } from './operationFile';

export interface CameraCoverageEstimate {
  footprintWidthM: number; footprintLengthM: number; gsdCmPerPixel: number;
  usableSwathM: number; lineAreaKm2: number; plannedSpacingM: number;
  targetSpacingM: number; estimatedCaptures: number; achievedFrontalOverlapPct: number;
  targetSideSpacingM: number; achievedSideOverlapPct: number | null;
  captureDurationMin: number; batteryUsePct: number | null; batteryRemainingPct: number | null; patternAreaKm2: number | null;
}

/** Flat-ground route estimate. Pattern area is a rectangular envelope, not polygon coverage. */
export function estimateCameraCoverage(camera: MissionCameraPlan, heightM: number, speedKmh: number, routeDistanceKm: number, enduranceMin?: number, batteryPct?: number): CameraCoverageEstimate | null {
  if (![heightM, speedKmh, routeDistanceKm].every(Number.isFinite) || heightM <= 0 || speedKmh <= 0 || routeDistanceKm < 0) return null;
  const footprintWidthM = camera.sensorWidthMm * heightM / camera.focalLengthMm;
  const footprintLengthM = camera.sensorHeightMm * heightM / camera.focalLengthMm;
  const speedMps = speedKmh / 3.6;
  const plannedSpacingM = speedMps * camera.intervalSec;
  const targetSpacingM = footprintLengthM * (1 - camera.frontalOverlapPct / 100);
  const distanceM = routeDistanceKm * 1000;
  const lines = camera.parallelLines ?? 1;
  const sideSpacing = camera.lineSpacingM;
  const patternWidth = lines === 1 ? footprintWidthM : sideSpacing === undefined ? null : footprintWidthM + (lines - 1) * sideSpacing;
  const captureDurationMin = distanceM / speedMps / 60;
  return {
    footprintWidthM, footprintLengthM,
    gsdCmPerPixel: footprintWidthM * 100 / camera.imageWidthPx,
    usableSwathM: footprintWidthM,
    lineAreaKm2: distanceM * footprintWidthM / 1_000_000,
    plannedSpacingM, targetSpacingM,
    estimatedCaptures: Math.max(1, Math.ceil(distanceM / Math.max(0.01, plannedSpacingM)) + 1),
    achievedFrontalOverlapPct: Math.max(0, (1 - plannedSpacingM / footprintLengthM) * 100),
    targetSideSpacingM: footprintWidthM * (1 - camera.sideOverlapPct / 100),
    achievedSideOverlapPct: sideSpacing === undefined ? null : Math.max(0, (1 - sideSpacing / footprintWidthM) * 100),
    captureDurationMin,
    batteryUsePct: enduranceMin && enduranceMin > 0 ? captureDurationMin / enduranceMin * 100 : null,
    batteryRemainingPct: enduranceMin && enduranceMin > 0 && batteryPct !== undefined ? batteryPct - captureDurationMin / enduranceMin * 100 : null,
    patternAreaKm2: patternWidth === null ? null : patternWidth * (distanceM / lines) / 1_000_000,
  };
}

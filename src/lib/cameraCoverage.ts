import type { MissionCameraPlan } from './operationFile';

export interface CameraCoverageEstimate {
  footprintWidthM: number; footprintLengthM: number; gsdCmPerPixel: number;
  usableSwathM: number; lineAreaKm2: number; plannedSpacingM: number;
  targetSpacingM: number; estimatedCaptures: number; achievedFrontalOverlapPct: number;
}

/** Flat-ground line estimate. It does not model terrain, turns, shutter blur or image quality. */
export function estimateCameraCoverage(camera: MissionCameraPlan, heightM: number, speedKmh: number, routeDistanceKm: number): CameraCoverageEstimate | null {
  if (![heightM, speedKmh, routeDistanceKm].every(Number.isFinite) || heightM <= 0 || speedKmh <= 0 || routeDistanceKm < 0) return null;
  const footprintWidthM = camera.sensorWidthMm * heightM / camera.focalLengthMm;
  const footprintLengthM = camera.sensorHeightMm * heightM / camera.focalLengthMm;
  const speedMps = speedKmh / 3.6;
  const plannedSpacingM = speedMps * camera.intervalSec;
  const targetSpacingM = footprintLengthM * (1 - camera.frontalOverlapPct / 100);
  const distanceM = routeDistanceKm * 1000;
  return {
    footprintWidthM, footprintLengthM,
    gsdCmPerPixel: footprintWidthM * 100 / camera.imageWidthPx,
    usableSwathM: footprintWidthM * (1 - camera.sideOverlapPct / 100),
    lineAreaKm2: distanceM * footprintWidthM * (1 - camera.sideOverlapPct / 100) / 1_000_000,
    plannedSpacingM, targetSpacingM,
    estimatedCaptures: Math.max(1, Math.ceil(distanceM / Math.max(0.01, plannedSpacingM)) + 1),
    achievedFrontalOverlapPct: (1 - plannedSpacingM / footprintLengthM) * 100,
  };
}

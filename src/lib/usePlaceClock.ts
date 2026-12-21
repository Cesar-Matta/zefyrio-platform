import { useMemo } from 'react';
import { useStore } from '@/store/useStore';
import { placeClock, type PlaceClock } from '@/lib/placeTime';

/** Clock of the place on screen (see placeTime.ts). */
export function usePlaceClock(): PlaceClock {
  const offset = useStore((s) => s.telemetryData?.utcOffsetSec ?? null);
  const lon = useStore((s) => s.telemetryData?.gps?.lon ?? null);
  return useMemo(
    // No place yet: nothing with an hour is on screen, the device's zone is fine.
    () => (lon === null ? { offsetSec: -new Date().getTimezoneOffset() * 60, approx: true } : placeClock(offset, lon)),
    [offset, lon],
  );
}

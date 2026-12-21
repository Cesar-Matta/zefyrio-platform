import { DRONE_CATALOG } from './droneCatalog';
import { DEFAULT_MISSION_SETTINGS, type MissionSettings } from './missionPlanner';
import type { Drone } from './api/pilot';

const normalized = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export function missionDroneSettings(drone: Drone | null): MissionSettings {
  return missionDroneProfile(drone).settings;
}

export function missionDroneProfile(drone: Drone | null) {
  const manufacturer = normalized(drone?.manufacturer ?? '');
  const name = normalized(drone?.model ?? '');
  const model = manufacturer && name.startsWith(manufacturer) ? name.slice(manufacturer.length) : name;
  const catalog = DRONE_CATALOG.find(c => normalized(c.model) === model && (!manufacturer || normalized(c.manufacturer) === manufacturer));
  const settings = {
    ...DEFAULT_MISSION_SETTINGS,
    enduranceMin: drone?.flight_time_min ?? catalog?.flightTimeMin ?? 0,
    airspeedKmh: drone?.cruise_speed_kmh ?? catalog?.cruiseSpeedKmh ?? 0,
  };
  return { settings,
    enduranceReference: drone?.flight_time_min != null ? 'saved' : catalog ? 'catalog' : 'missing',
    speedReference: drone?.cruise_speed_kmh != null ? 'saved' : catalog ? 'catalog' : 'missing',
    windLimitKmh: drone?.max_wind120_kmh ?? catalog?.maxWindKmh ?? null,
    gustLimitKmh: drone?.max_gust_kmh ?? null,
    radioRangeKm: drone?.radio_range_km ?? catalog?.radioRangeKm ?? null,
  };
}

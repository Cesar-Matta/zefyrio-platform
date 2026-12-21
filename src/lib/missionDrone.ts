import { DRONE_CATALOG } from './droneCatalog';
import { DEFAULT_MISSION_SETTINGS, type MissionSettings } from './missionPlanner';
import type { Drone } from './api/pilot';

const normalized = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export function missionDroneSettings(drone: Drone | null): MissionSettings {
  if (!drone) return { ...DEFAULT_MISSION_SETTINGS };
  const manufacturer = normalized(drone.manufacturer ?? '');
  const name = normalized(drone.model);
  const model = manufacturer && name.startsWith(manufacturer) ? name.slice(manufacturer.length) : name;
  const catalog = DRONE_CATALOG.find(c => normalized(c.model) === model && (!manufacturer || normalized(c.manufacturer) === manufacturer));
  return {
    ...DEFAULT_MISSION_SETTINGS,
    enduranceMin: drone.flight_time_min ?? catalog?.flightTimeMin ?? 0,
    airspeedKmh: drone.cruise_speed_kmh ?? catalog?.cruiseSpeedKmh ?? 0,
  };
}

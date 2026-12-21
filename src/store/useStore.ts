import { create } from 'zustand'
import type { DroneLimits } from '@/lib/limits';
import type { KpReading } from '@/lib/api/kp';

// Drone-only HUD — single profile for now. Type kept for future expansion.
export type PilotProfile = 'dron';
export type Locale = 'en' | 'es' | 'pt';

export type FlightStatus = 'GO' | 'CAUTION' | 'NO-GO';

export interface SurfaceWind {
  speedStr: string;
  direction: string;
  angle: number;
}

// Times are "HH:MM" in the place's local time; null when no source gave them.
export interface SunData {
  sunrise: string | null;
  sunset: string | null;
  progressPercent: number | null;
}

export interface WindLayer {
  alt: string;
  speed: number;
  state: 'ok' | 'warn' | 'critical' | 'calm';
}

export interface GpsCoords {
  lat: number;
  lon: number;
}

export interface WindForecastHour {
  time: string;              // ISO, UTC
  speed10m: number;          // km/h
  speed120m: number | null;  // km/h, null when the source has no winds aloft
  direction: number;
  gusts: number | null;      // km/h
  precipMm?: number | null;
  precipProb?: number | null;
  visM?: number | null;
}

export interface KpForecastHour {
  time: string;  // ISO start of the 3-hour UTC block
  kp: number;
  // NOAA label: measured, estimated from live stations, or a forecast.
  kind?: 'observed' | 'estimated' | 'predicted';
}

export interface TelemetryData {
  timestamp: string;
  status: FlightStatus;
  aiMessage: string;
  surfaceWind: SurfaceWind;   // km/h
  // Every weather value below is null when no source gave it. Never fill a
  // gap with a made-up number: the GO/NO-GO decision reads these.
  maxGusts: string | null;    // km/h
  // Horizontal accuracy of the device's GPS fix, in meters. null when the
  // location came from the IP address or a search (no GPS fix). Browsers
  // don't expose the number of satellites, so we don't show one.
  gpsAccuracyM: number | null;
  // null when no Kp source answered — never replace it with a made-up value.
  kpIndex: number | null;
  kpTime?: string | null;    // ISO start of the 3-hour block kpIndex describes
  kpSource?: string | null;  // 'NOAA SWPC' or 'GFZ Potsdam'
  /** kpIndex is the last value saved on this device: no source answered now. */
  kpSaved?: boolean;
  /** Every official reading kpIndex was chosen from (the highest one wins). */
  kpReadings?: KpReading[];
  kpSpread?: number | null;
  /** Seconds east of UTC at the place; null when no source gave its time zone. */
  utcOffsetSec?: number | null;
  /** ISO time of the weather values. */
  observedAt?: string | null;
  visibility: string | null;  // km
  temperature: number;
  feelsLike: number | null;
  dewPoint: number | null;    // °C — fog/condensation risk
  cloudBase: number | null;   // ft AGL, ESTIMATED from temp/dew point (Espy), not observed
  elevationM?: number | null; // terrain elevation (m MSL)
  pressureHpa?: number | null;// sea-level pressure QNH (hPa)
  densityAltitudeFt?: number | null; // calculated ISA density altitude (ft)
  precipMm: number | null;    // rain amount in the current hour, mm
  clouds: number | null;      // % sky covered
  weatherSource?: string | null; // 'Open-Meteo' | 'MET Norway' | 'METAR'
  /** Set when every source failed and this is the last saved reading. */
  weatherAgeMin?: number | null;
  /** One line per value that came from another source or was calculated. */
  weatherNotes?: string[];
  /** Short note per field, shown next to the value (e.g. "estimado"). */
  fieldNotes?: Partial<Record<'gust' | 'vis' | 'dew' | 'clouds' | 'precip' | 'wind80' | 'wind120' | 'feels' | 'sun', string>>;
  /** The 400 ft row of the hourly wind table is estimated from the surface wind. */
  aloftEstimated?: boolean;
  sun: SunData;
  verticalProfile: WindLayer[];
  windForecast?: WindForecastHour[];
  kpForecast?: KpForecastHour[];
  /** Limits this reading was judged with (the usual drone's, or the app's). */
  limits?: DroneLimits;
  locationName?: string;
  gps?: GpsCoords;
  // True when these values are placeholders, not real weather for a place.
  // Nothing may show a GO / authorized state from sample data.
  isSample?: boolean;
}

interface AppState {
  activeProfile: PilotProfile;
  setProfile: (profile: PilotProfile) => void;

  telemetryData: TelemetryData | null;
  setTelemetryData: (data: TelemetryData) => void;
  isLoadingTelemetry: boolean;
  /** Zones and notices within drone range of the pilot; null = not known yet. */
  nearbyZones: number | null;
  setNearbyZones: (n: number | null) => void;
  setLoadingTelemetry: (loading: boolean) => void;

  isOfflineMode: boolean;
  setOfflineMode: (status: boolean) => void;

  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export const useStore = create<AppState>((set) => ({
  activeProfile: 'dron',
  setProfile: (profile) => set({ activeProfile: profile }),

  telemetryData: null,
  setTelemetryData: (data) => set({ telemetryData: data }),
  isLoadingTelemetry: true,
  nearbyZones: null,
  setNearbyZones: (n) => set({ nearbyZones: n }),
  setLoadingTelemetry: (loading) => set({ isLoadingTelemetry: loading }),

  isOfflineMode: false,
  setOfflineMode: (status) => set({ isOfflineMode: status }),

  locale: 'es',
  setLocale: (locale) => {
    if (typeof window !== 'undefined') {
      try { window.localStorage.setItem('zefyrio_locale_v1', locale); } catch {}
      document.documentElement.lang = locale;
    }
    set({ locale });
  },
}));

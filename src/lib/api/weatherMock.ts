import type { TelemetryData, FlightStatus } from '@/store/useStore';

// Placeholder telemetry used before (or instead of) real data.
// It is NEVER a GO: status is NO-GO and isSample is true, so the UI shows
// "no live data" instead of an authorization.
export const getMockTelemetry = (_profile: 'dron', reason?: string): TelemetryData => {
  const status: FlightStatus = 'NO-GO';
  const message = reason ?? "Todavía no hay datos reales del clima para tu ubicación. No decidas el vuelo con esta pantalla.";

  return {
    timestamp: new Date().toISOString(),
    isSample: true,
    status,
    aiMessage: message,
    gps: undefined,
    // Placeholder only: the HUD hides weather numbers while isSample is true.
    surfaceWind: {
      speedStr: "0",
      direction: "N",
      angle: 0,
    },
    maxGusts: null,
    gpsAccuracyM: null,
    kpIndex: null,
    kpForecast: [],
    visibility: null,
    temperature: 0,
    feelsLike: null,
    dewPoint: null,
    cloudBase: null,
    precipMm: null,
    clouds: null,
    weatherSource: null,
    sun: {
      sunrise: null,
      sunset: null,
      progressPercent: null,
    },
    verticalProfile: [],
  };
};

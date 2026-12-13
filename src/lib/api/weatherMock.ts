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
    surfaceWind: {
      speedStr: "12",
      direction: "SW",
      angle: 210,
    },
    maxGusts: "18",
    satellites: 18,
    kpIndex: null,
    kpForecast: [],
    visibility: "10.0",      // string — matches TelemetryData.visibility
    temperature: 24,
    feelsLike: 26,
    dewPoint: 18,
    cloudBase: 2460,
    rainChance: 0,
    clouds: 10,
    sun: {
      sunrise: "06:45",
      sunset: "18:30",
      progressPercent: 65,
    },
    verticalProfile: [
      { alt: '600ft+', speed: 18, state: 'ok' },
      { alt: '400ft',  speed: 14, state: 'ok' },
      { alt: '200ft',  speed: 10, state: 'calm' },
      { alt: 'SFC',    speed: 8,  state: 'calm' },
    ],
  };
};

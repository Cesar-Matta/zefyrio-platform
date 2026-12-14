import { PilotProfile, TelemetryData, KpForecastHour } from "@/store/useStore";
import { fetchWithTimeout } from "./fetchWithTimeout";
import { openMeteoUrl, parseOpenMeteo, type WeatherNow } from "@/lib/weather/sources";

// Utils
function degToCompass(num: number): string {
    const arr = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    if (!Number.isFinite(num)) return arr[0];
    const val = Math.floor((num / 22.5) + 0.5);
    const idx = ((val % 16) + 16) % 16; // handle negatives safely
    return arr[idx] ?? arr[0];
}

// Drone safety thresholds — tuned for sub-25 kg multirotors.
const DRONE_LIMITS = {
  gustsKmh: 30,        // Surface gust ceiling — abort takeoff above this
  gustsCautionKmh: 22, // Marginal gusts
  wind120mKmh: 25,     // Wind at 400 ft (typical hover ceiling)
  kpStorm: 4.5,        // Geomagnetic Kp — fly-away risk above
};

/**
 * Real weather for a place, from the first source that answers:
 *   1. Open-Meteo, called from the user's browser.
 *   2. Our /api/weather route, which tries Open-Meteo from the server and
 *      then MET Norway (different provider, different network path).
 * Returns null when no source answers. Never returns made-up values.
 */
export async function fetchWeather(lat: number, lon: number): Promise<WeatherNow | null> {
  try {
    const r = await fetchWithTimeout(openMeteoUrl(lat, lon), {}, 6000);
    if (r.ok) {
      const w = parseOpenMeteo(await r.json());
      if (w) return w;
    }
  } catch {
    // fall through to the server-side backup
  }
  try {
    const r = await fetchWithTimeout(`/api/weather?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`, {}, 14000);
    if (r.ok) {
      const d = await r.json() as { weather?: WeatherNow | null };
      if (d.weather) return d.weather;
    }
  } catch {
    // no source answered
  }
  return null;
}

// "2026-12-14T06:12" (place's local time) -> "06:12"
const hhmm = (local: string | null): string | null =>
  local && local.includes('T') ? local.split('T')[1].slice(0, 5) : null;

const windState = (kmh: number, warn: number, crit: number): 'ok' | 'warn' | 'critical' =>
  kmh > crit ? 'critical' : kmh > warn ? 'warn' : 'ok';

/**
 * @param accuracy GPS accuracy in meters, or null when the location did not
 *   come from a GPS fix (IP address or a searched place).
 */
export async function fetchLiveTelemetry(profile: PilotProfile, lat: number, lon: number, accuracy: number | null): Promise<TelemetryData | null> {
  // `profile` is reserved for future multi-profile expansion; locked to 'dron' today.
  void profile;
  try {
    const w = await fetchWeather(lat, lon);
    if (!w) throw new Error('No weather source answered (Open-Meteo, MET Norway)');

    // 2. Fetch NOAA Kp Index and Forecast through our backend proxy to avoid CORS
    // No invented fallback: when no source answers, Kp stays null and the
    // UI says so.
    let kp: number | null = null;
    let kpTime: string | null = null;
    let kpSource: string | null = null;
    let kpForecast: KpForecastHour[] = [];
    try {
        const kpReq = await fetchWithTimeout('/api/telemetry/kp', {}, 8000);
        if (kpReq.ok) {
          const d = await kpReq.json() as { kp?: number | null; time?: string | null; source?: string | null };
          if (typeof d.kp === 'number' && Number.isFinite(d.kp)) {
            kp = d.kp;
            kpTime = d.time ?? null;
            kpSource = d.source ?? null;
          }
        }
    } catch {
        console.warn("Kp unavailable");
    }
    try {
        const fcstReq = await fetchWithTimeout('/api/telemetry/kp-forecast', {}, 8000);
        if (fcstReq.ok) {
          const d = await fcstReq.json() as { blocks?: KpForecastHour[] };
          if (Array.isArray(d.blocks)) {
            // Current 3-hour block plus the next 7 (24 hours).
            const nowUTC = Date.now();
            kpForecast = d.blocks
              .filter(b => new Date(b.time).getTime() + 3 * 3600 * 1000 > nowUTC)
              .slice(0, 8);
          }
        }
    } catch {
        console.warn("Kp forecast unavailable");
    }

    const sfcWind = w.windKmh;
    const gusts = w.gustKmh;
    const wind80 = w.wind80Kmh;
    const wind120 = w.wind120Kmh;
    const precip = w.precipMm;
    const visM = w.visM;

    // Cloud base ESTIMATE (Espy): ~125 m per 1 °C of temperature/dew-point
    // spread, in ft AGL, capped at 10,000 ft. Only when the dew point is real.
    const cloudBaseFt = w.dewC === null
      ? null
      : Math.min(10000, Math.round(Math.max(0, w.tempC - w.dewC) * 125 * 3.281));

    // ─── GO / CAUTION / NO-GO Decision Engine (Drone) ─────────────────────────
    // A value no source gave can never count as "fine": missing data → CAUTION.
    const missing: string[] = [];
    if (gusts === null) missing.push('ráfagas');
    if (wind120 === null) missing.push('viento a 400 ft');
    if (visM === null) missing.push('visibilidad');
    if (precip === null) missing.push('lluvia');

    let status: 'GO' | 'CAUTION' | 'NO-GO' = 'GO';
    let message = "Condiciones dentro de los límites: viento, lluvia, visibilidad y Kp en rango.";

    if (precip !== null && precip > 0) {
        status = 'NO-GO';
        message = "Precipitación detectada. Drones IP54+ requeridos. Riesgo de daño en motores y electrónica.";
    } else if (gusts !== null && gusts > DRONE_LIMITS.gustsKmh) {
        status = 'NO-GO';
        message = `Ráfagas extremas (${Math.round(gusts)} km/h) en superficie. Abortar despegue — riesgo de fly-away.`;
    } else if (wind120 !== null && wind120 > DRONE_LIMITS.wind120mKmh) {
        status = 'CAUTION';
        message = `Vientos altos a 400 ft (${Math.round(wind120)} km/h). Posible drift al ganar altitud — limitar a < 200 ft.`;
    } else if (kp !== null && kp > DRONE_LIMITS.kpStorm) {
        status = 'CAUTION';
        message = "Tormenta geomagnética (Kp alto). Riesgo de pérdida de enlace GPS o fly-away — usar Mode ATTI.";
    } else if (gusts !== null && gusts > DRONE_LIMITS.gustsCautionKmh) {
        status = 'CAUTION';
        message = `Ráfagas marginales (${Math.round(gusts)} km/h). Pilotos novatos aterricen.`;
    } else if (visM !== null && visM < 3000) {
        status = 'CAUTION';
        message = "Visibilidad reducida. Mantener línea visual directa y no superar 120 m AGL.";
    } else if (missing.length > 0) {
        status = 'CAUTION';
        message = `Datos incompletos: ${w.source} no da ${missing.join(', ')}. Revisa esas condiciones en el sitio antes de volar.`;
    } else if (kp === null) {
        // Weather is fine but we could not read the geomagnetic index:
        // don't authorize without it.
        status = 'CAUTION';
        message = "No pudimos obtener el índice Kp (NOAA y GFZ sin respuesta). Verifica la actividad geomagnética antes de volar.";
    }

    // Solar window, only when the source gave sunrise/sunset. The progress
    // uses the place's UTC offset, so it is right even when the browser is
    // in another time zone.
    let solarProgress: number | null = null;
    if (w.sunrise && w.sunset && w.utcOffsetSec !== null) {
      const off = w.utcOffsetSec * 1000;
      const rise = Date.parse(w.sunrise + 'Z') - off;
      const set = Date.parse(w.sunset + 'Z') - off;
      const total = set - rise;
      if (Number.isFinite(total) && total > 0) {
        solarProgress = Math.max(0, Math.min(100, Math.round(((Date.now() - rise) / total) * 100)));
      }
    }

    // Only the browser's real GPS accuracy, rounded. No satellite count:
    // the browser does not expose it, and estimating one would be made up.
    const gpsAccuracyM = accuracy !== null && Number.isFinite(accuracy) && accuracy > 0
      ? Math.round(accuracy)
      : null;

    // Winds by height: only layers the source actually gave.
    const verticalProfile: TelemetryData['verticalProfile'] = [];
    if (wind120 !== null) verticalProfile.push({ alt: '400ft', speed: Math.round(wind120), state: windState(wind120, 15, 25) });
    if (wind80 !== null) verticalProfile.push({ alt: '250ft', speed: Math.round(wind80), state: windState(wind80, 15, 20) });
    verticalProfile.push({ alt: 'SFC', speed: Math.round(sfcWind), state: sfcWind > 15 ? 'warn' : 'calm' });

    // Reverse Geocoding
    let locationName = "Ubicación Desconocida";
    try {
      const geoReq = await fetchWithTimeout(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=es`, {}, 3000);
      if (geoReq.ok) {
        const geoData = await geoReq.json();
        locationName = geoData.locality || geoData.city || geoData.principalSubdivision || "Ubicación Actual";
      } else {
        throw new Error("BigDataCloud returned non-OK");
      }
    } catch (e) {
      console.warn("Geocoding fallback to Nominatim", e);
      try {
        const nomReq = await fetchWithTimeout(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`, {}, 3000);
        if (nomReq.ok) {
          const nomData = await nomReq.json();
          const addr = nomData.address || {};
          locationName = addr.city || addr.town || addr.village || addr.municipality || addr.state || "Ubicación Actual";
        }
      } catch (e2) {
        console.warn("Nominatim fallback failed", e2);
      }
    }

    return {
      timestamp: new Date().toISOString(),
      gps: { lat, lon },
      status,
      aiMessage: message,
      surfaceWind: {
        speedStr: sfcWind.toFixed(1),
        direction: degToCompass(w.windDir),
        angle: w.windDir,
      },
      maxGusts: gusts === null ? null : gusts.toFixed(1),
      gpsAccuracyM,
      kpIndex: kp,
      kpTime,
      kpSource,
      visibility: visM === null ? null : (visM / 1000).toFixed(1), // km
      temperature: w.tempC,
      feelsLike: w.feelsC,
      dewPoint: w.dewC,
      cloudBase: cloudBaseFt,
      precipMm: precip,
      clouds: w.cloudPct,
      weatherSource: w.source,
      sun: {
        sunrise: hhmm(w.sunrise),
        sunset: hhmm(w.sunset),
        progressPercent: solarProgress,
      },
      verticalProfile,
      windForecast: w.hourly,
      kpForecast,
      locationName,
    };

  } catch (error) {
    console.error("API Telemetry Error", error);
    return null;
  }
}

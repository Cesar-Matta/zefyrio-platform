import { PilotProfile, TelemetryData, KpForecastHour } from "@/store/useStore";
import { fetchWithTimeout } from "./fetchWithTimeout";
import { openMeteoUrl, parseOpenMeteo, type WeatherNow } from "@/lib/weather/sources";
import { DRONE_LIMITS, type DroneLimits } from '@/lib/limits';
import { kt } from "@/lib/units";
import { lastReading, saveReading, fillFromLast } from "@/lib/weather/lastReading";
import { feelsLike, sunTimes, windAtHeight, densityAltitudeFt } from "@/lib/weather/derive";

// Utils
function degToCompass(num: number): string {
    const arr = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    if (!Number.isFinite(num)) return arr[0];
    const val = Math.floor((num / 22.5) + 0.5);
    const idx = ((val % 16) + 16) % 16; // handle negatives safely
    return arr[idx] ?? arr[0];
}

// Drone safety thresholds — tuned for sub-25 kg multirotors. Kept in km/h
// (what the sources give); shown to the pilot in knots: 30 ≈ 16 kt,
// 22 ≈ 12 kt, 25 ≈ 13.5 kt.

/**
 * Real weather for a place, from the first source that answers:
 *   1. Open-Meteo, called from the user's browser.
 *   2. Our /api/weather route, which tries Open-Meteo from the server,
 *      then MET Norway, then the nearest METAR.
 *   3. The last real reading saved on this device (same area, up to 6 h
 *      old), marked with its age.
 * Returns null only when none of these exists. Never returns made-up values.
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
  return lastReading(lat, lon);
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
export async function fetchLiveTelemetry(
  profile: PilotProfile, lat: number, lon: number, accuracy: number | null,
  // The pilot's usual drone's limits (limitsFor); the app's when there is none.
  limits: DroneLimits = DRONE_LIMITS,
): Promise<TelemetryData | null> {
  // `profile` is reserved for future multi-profile expansion; locked to 'dron' today.
  void profile;
  try {
    const live = await fetchWeather(lat, lon);
    if (!live) throw new Error('No weather source answered and no recent saved reading');
    // Gaps the live source left: same field from the last saved reading
    // (read before this reading replaces it).
    let w = live.ageMin === null ? fillFromLast(live, lat, lon) : live;
    if (live.ageMin === null) saveReading(live, lat, lon);
    w = { ...w, fills: [...w.fills] };

    // Calculated from real values when the source does not give them.
    if (w.feelsC === null) {
      w.feelsC = Math.round(feelsLike(w.tempC, w.windKmh, w.dewC) * 10) / 10;
      w.fills.push({ field: 'feels', label: 'calculada con temperatura, viento y humedad', blocksGo: false });
    }
    let aloftEstimated = false;
    if (w.wind120Kmh === null) {
      w.wind120Kmh = windAtHeight(w.windKmh, 120);
      w.fills.push({ field: 'wind120', label: 'estimado con el viento de superficie', blocksGo: true });
    }
    if (w.wind80Kmh === null) {
      w.wind80Kmh = windAtHeight(w.windKmh, 80);
      w.fills.push({ field: 'wind80', label: 'estimado con el viento de superficie', blocksGo: false });
    }
    if (w.hourly.length > 0 && w.hourly.every(h => h.speed120m === null)) {
      w.hourly = w.hourly.map(h => ({ ...h, speed120m: windAtHeight(h.speed10m, 120) }));
      aloftEstimated = true;
    }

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
    // Kp moves in 3-hour blocks: keep the last real value on the device and
    // fall back to it (up to 6 h old, with its time) when NOAA and GFZ fail.
    let kpFromSaved = false;
    try {
      if (kp !== null) {
        localStorage.setItem('zefyrio:lastKp:v1', JSON.stringify({ kp, time: kpTime, source: kpSource }));
      } else {
        const s = JSON.parse(localStorage.getItem('zefyrio:lastKp:v1') ?? 'null') as { kp?: number; time?: string | null; source?: string | null } | null;
        const t = s?.time ? Date.parse(s.time) : NaN;
        if (s && typeof s.kp === 'number' && Number.isFinite(t) && Date.now() - t <= 6 * 3_600_000) {
          kp = s.kp;
          kpTime = s.time ?? null;
          kpSource = `${s.source ?? 'NOAA'} (última lectura guardada)`;
          kpFromSaved = true;
        }
      }
    } catch {
      // storage blocked: nothing to do
    }
    try {
        const fcstReq = await fetchWithTimeout('/api/telemetry/kp-forecast', {}, 8000);
        if (fcstReq.ok) {
          const d = await fcstReq.json() as { blocks?: KpForecastHour[] };
          if (Array.isArray(d.blocks)) {
            // Current 3-hour block plus the next 8, so the hourly strip's
            // last hours (up to now + 24 h) still have a Kp.
            const nowUTC = Date.now();
            kpForecast = d.blocks
              .filter(b => new Date(b.time).getTime() + 3 * 3600 * 1000 > nowUTC)
              .slice(0, 9);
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
    const refAloft = limits.windAltitudeM === 80 ? wind80 : limits.windAltitudeM === 10 ? sfcWind : wind120;
    const refAloftLabel = limits.windAltitudeM === 80 ? '250 ft' : limits.windAltitudeM === 10 ? 'superficie' : '400 ft';
    if (refAloft === null) missing.push(`viento a ${refAloftLabel}`);
    if (visM === null) missing.push('visibilidad');
    if (precip === null && w.rainNow === null) missing.push('lluvia');

    let status: 'GO' | 'CAUTION' | 'NO-GO' = 'GO';
    let message = "Condiciones dentro de tus límites: viento, lluvia, visibilidad, temperatura y Kp en rango.";

    // rainNow comes from the airport report only when the model has no amount
    // (lib/weather/metar.ts), so its intensity is unknown: treat it as NO-GO.
    if ((precip !== null && precip > limits.maxPrecipMm) || w.rainNow === true) {
        status = 'NO-GO';
        message = w.rainNow === true && !(precip !== null && precip > limits.maxPrecipMm)
          ? "Precipitación o tormenta reportada en el aeropuerto más cercano. Riesgo de daño en motores y electrónica."
          : `Precipitación detectada (${precip?.toFixed(1)} mm/h). Supera tu límite de lluvia.`;
    } else if (gusts !== null && gusts > limits.gustsKmh) {
        status = 'NO-GO';
        message = `Ráfagas extremas (${kt(gusts)} kt) en superficie. Superan tu límite configurado (${kt(limits.gustsKmh)} kt).`;
    } else if (precip !== null && precip > 0) {
        status = 'CAUTION';
        message = `Llovizna ligera detectada dentro de tu tolerancia (${limits.maxPrecipMm} mm/h). Requiere dron sellado IP54+.`;
    } else if (refAloft !== null && refAloft > limits.wind120mKmh && limits.windAltitudeM !== 10) {
        status = 'CAUTION';
        message = `Vientos altos a ${refAloftLabel} (${kt(refAloft)} kt). Superan tu límite en altura (${kt(limits.wind120mKmh)} kt).`;
    } else if (sfcWind > limits.windSfcKmh) {
        status = 'CAUTION';
        message = `Viento sostenido en superficie (${kt(sfcWind)} kt) por encima de tu límite (${kt(limits.windSfcKmh)} kt).`;
    } else if (kp !== null && kp > limits.kpStorm) {
        status = 'CAUTION';
        message = `Índice Kp alto (${kp.toFixed(1)} > ${limits.kpStorm.toFixed(1)}). Riesgo de deriva de GPS y brújula.`;
    } else if (gusts !== null && gusts > limits.gustsCautionKmh) {
        status = 'CAUTION';
        message = `Ráfagas marginales (${kt(gusts)} kt). Vuela con precaución.`;
    } else if (visM !== null && visM < limits.visCautionM) {
        status = 'CAUTION';
        message = `Visibilidad reducida (${(visM / 1000).toFixed(1)} km < ${(limits.visCautionM / 1000).toFixed(1)} km). Mantén línea visual directa.`;
    } else if (w.tempC < limits.minTempC || w.tempC > limits.maxTempC) {
        status = 'CAUTION';
        message = w.tempC < limits.minTempC
          ? `Temperatura baja (${Math.round(w.tempC)} °C < ${limits.minTempC} °C). Precalienta las baterías antes de volar.`
          : `Temperatura alta (${Math.round(w.tempC)} °C > ${limits.maxTempC} °C). Vigila el calentamiento de baterías.`;
    } else if (w.cloudPct !== null && limits.maxCloudCoverPct < 100 && w.cloudPct > limits.maxCloudCoverPct) {
        status = 'CAUTION';
        message = `Cobertura de nubes (${Math.round(w.cloudPct)}%) por encima de tu límite (${limits.maxCloudCoverPct}%).`;
    } else if (missing.length > 0) {
        status = 'CAUTION';
        message = `Datos incompletos: falta ${missing.join(', ')}. Revisa esas condiciones en el sitio antes de volar.`;
    } else if (kp === null) {
        status = 'CAUTION';
        message = "No pudimos obtener el índice Kp. Verifica la actividad geomagnética antes de volar.";
    }

    // Old, estimated or far-away values are shown, but never authorize a flight.
    const FIELD_NAME: Record<string, string> = {
      gust: 'Ráfagas', vis: 'Visibilidad', dew: 'Punto de rocío', clouds: 'Nubes', precip: 'Lluvia',
      wind80: 'Viento a 250 ft', wind120: 'Viento a 400 ft', feels: 'Sensación térmica', sun: 'Salida y puesta del sol',
    };
    const ago = (min: number) => (min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h ${min % 60} min`);
    if (kpFromSaved && status === 'GO') {
      status = 'CAUTION';
      message = "Condiciones en rango, pero el Kp es la última lectura guardada. Revisa la hora del Kp antes de volar.";
    }
    if (w.ageMin !== null) {
      const note = `Sin datos de clima nuevos ahora: es la última lectura, ${ago(w.ageMin)}.`;
      if (status === 'GO') {
        status = 'CAUTION';
        message = `${note} Confirma el clima en el sitio antes de volar.`;
      } else {
        message = `${message} (${note})`;
      }
    } else if (status === 'GO') {
      const blocking = w.fills.filter(f => f.blocksGo);
      if (blocking.length > 0) {
        status = 'CAUTION';
        message = `Condiciones en rango, pero ${blocking.map(f => `${FIELD_NAME[f.field].toLowerCase()} (${f.label})`).join('; ')}. Confírmalo en el sitio antes de volar.`;
      }
    }

    // Solar window. From the source when it gives sunrise/sunset (with the
    // place's UTC offset); otherwise calculated for the place.
    let solarProgress: number | null = null;
    let sunriseStr = hhmm(w.sunrise);
    let sunsetStr = hhmm(w.sunset);
    if (!w.sunrise || !w.sunset || w.utcOffsetSec === null) {
      // Calculated (NOAA solar equations); shown in this device's time zone.
      // Date at the place's solar time, so the evening doesn't roll to tomorrow.
      const st = sunTimes(lat, lon, new Date(Date.now() + (lon / 15) * 3_600_000));
      if (st) {
        const fmt = (ms: number) => new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });
        sunriseStr = fmt(st.rise);
        sunsetStr = fmt(st.set);
        solarProgress = Math.max(0, Math.min(100, Math.round(((Date.now() - st.rise) / (st.set - st.rise)) * 100)));
        w.fills.push({ field: 'sun', label: 'calculada para esta ubicación', blocksGo: false });
      }
    } else {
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

    // Winds by height (estimated layers are labelled in fieldNotes).
    const verticalProfile: TelemetryData['verticalProfile'] = [];
    if (wind120 !== null) verticalProfile.push({ alt: '400ft', speed: Math.round(wind120), state: windState(wind120, 15, 25) });
    if (wind80 !== null) verticalProfile.push({ alt: '250ft', speed: Math.round(wind80), state: windState(wind80, 15, 20) });
    verticalProfile.push({ alt: 'SFC', speed: Math.round(sfcWind), state: sfcWind > 15 ? 'warn' : 'calm' });

    // Reverse Geocoding — prefer real city/town names and reject macro-region labels
    // like BigDataCloud's "Estados Unidos contiguos" / "Contiguous United States".
    const isMacroRegion = (s?: string | null) =>
      !s || !s.trim() || /estados unidos contiguos|contiguous united states|central america|américa central|north america|américa del norte|south america|américa del sur|latin america/i.test(s);

    let locationName = "Mi ubicación";
    try {
      const geoReq = await fetchWithTimeout(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=es`, {}, 3000);
      if (geoReq.ok) {
        const geoData = await geoReq.json();
        const picked = [geoData.city, geoData.locality, geoData.principalSubdivision, geoData.countryName]
          .find((v: unknown) => typeof v === 'string' && !isMacroRegion(v));
        if (picked) {
          locationName = picked;
        } else {
          throw new Error("BigDataCloud returned generic macro-region");
        }
      } else {
        throw new Error("BigDataCloud returned non-OK");
      }
    } catch (e) {
      console.warn("Geocoding fallback to Nominatim", e);
      try {
        const nomReq = await fetchWithTimeout(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=es`, {}, 3000);
        if (nomReq.ok) {
          const nomData = await nomReq.json();
          const addr = nomData.address || {};
          const picked = [addr.city, addr.town, addr.village, addr.municipality, addr.county, addr.state, addr.country]
            .find((v: unknown) => typeof v === 'string' && !isMacroRegion(v));
          locationName = picked || "Mi ubicación";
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
      elevationM: w.elevationM ?? null,
      pressureHpa: w.pressureHpa ?? null,
      densityAltitudeFt: w.elevationM != null ? densityAltitudeFt(w.elevationM, w.tempC, w.pressureHpa ?? null) : null,
      precipMm: precip,
      clouds: w.cloudPct,
      weatherSource: w.source,
      weatherAgeMin: w.ageMin,
      weatherNotes: w.fills.map(f => `${FIELD_NAME[f.field]}: ${f.label}`),
      fieldNotes: Object.fromEntries(w.fills.map(f => [f.field, f.label])),
      aloftEstimated,
      sun: {
        sunrise: sunriseStr,
        sunset: sunsetStr,
        progressPercent: solarProgress,
      },
      verticalProfile,
      windForecast: w.hourly,
      limits,
      kpForecast,
      locationName,
    };

  } catch (error) {
    console.error("API Telemetry Error", error);
    return null;
  }
}

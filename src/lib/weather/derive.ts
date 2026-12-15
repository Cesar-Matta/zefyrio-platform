// Values calculated from real readings when a source does not give them.
// Each is a standard formula, and the panel labels it as calculated.

const rad = Math.PI / 180;

/**
 * Sunrise and sunset for a date, as UTC milliseconds (NOAA solar equations,
 * accurate to about a minute). Null in polar day or night.
 */
export function sunTimes(lat: number, lon: number, date: Date = new Date()): { rise: number; set: number } | null {
  const day0 = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  // Day of year and fractional year (radians), at local solar noon.
  const doy = Math.floor((day0 - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000) + 1;
  const g = (2 * Math.PI / 365) * (doy - 1 + (12 - lon / 15 - 12) / 24);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g)
    + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosHa = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  if (cosHa < -1 || cosHa > 1) return null;
  const ha = Math.acos(cosHa) / rad; // degrees
  const riseMin = 720 - 4 * (lon + ha) - eqTime;
  const setMin = 720 - 4 * (lon - ha) - eqTime;
  return { rise: day0 + riseMin * 60000, set: day0 + setMin * 60000 };
}

/** Relative humidity (%) from temperature and dew point (Magnus formula). */
export function relHumidity(tempC: number, dewC: number): number {
  const f = (t: number) => Math.exp((17.625 * t) / (243.04 + t));
  return Math.max(0, Math.min(100, (100 * f(dewC)) / f(tempC)));
}

/**
 * Feels-like temperature: wind chill when cold and windy, heat index when
 * hot and humid, otherwise the air temperature (the usual NWS rules).
 */
export function feelsLike(tempC: number, windKmh: number, dewC: number | null): number {
  if (tempC <= 10 && windKmh > 4.8) {
    const v = Math.pow(windKmh, 0.16);
    return 13.12 + 0.6215 * tempC - 11.37 * v + 0.3965 * tempC * v;
  }
  if (tempC >= 27 && dewC !== null) {
    const T = tempC * 9 / 5 + 32;
    const R = relHumidity(tempC, dewC);
    const hi = -42.379 + 2.04901523 * T + 10.14333127 * R - 0.22475541 * T * R - 0.00683783 * T * T
      - 0.05481717 * R * R + 0.00122874 * T * T * R + 0.00085282 * T * R * R - 0.00000199 * T * T * R * R;
    return (hi - 32) * 5 / 9;
  }
  return tempC;
}

/**
 * Wind at a height estimated from the 10 m wind (power law). The exponent
 * 0.2 is on the high side for open land, so the estimate leans toward more
 * wind, not less.
 */
export const WIND_ALOFT_EXPONENT = 0.2;
export function windAtHeight(wind10Kmh: number, heightM: number): number {
  return wind10Kmh * Math.pow(heightM / 10, WIND_ALOFT_EXPONENT);
}

/**
 * Standard aviation ISA Density Altitude (ft) from terrain elevation (m MSL),
 * outside air temperature (°C) and sea-level pressure QNH (hPa).
 */
export function densityAltitudeFt(elevationM: number, tempC: number, pressureHpa: number | null): number {
  const elevFt = elevationM * 3.28084;
  const paFt = pressureHpa != null ? elevFt + (1013.25 - pressureHpa) * 30 : elevFt;
  const isaTempC = 15 - 1.98 * (paFt / 1000);
  return Math.round(paFt + 120 * (tempC - isaTempC));
}

/** Optical fog / lens & propeller condensation risk from temperature - dew point spread. */
export function condensationRisk(tempC: number, dewC: number | null): {
  spreadC: number;
  level: 'high' | 'moderate' | 'low';
  label: string;
  tip: string;
} | null {
  if (dewC === null) return null;
  const spreadC = Math.round((tempC - dewC) * 10) / 10;
  if (spreadC <= 1.5) {
    return {
      spreadC,
      level: 'high',
      label: tempC <= 4 ? 'Riesgo de hielo / niebla' : 'Alto riesgo de condensación',
      tip: tempC <= 4
        ? 'Riesgo de escarcha en hélices y niebla repentina.'
        : 'Probable empañamiento en cámara/sensores y neblina baja.',
    };
  }
  if (spreadC <= 3.0) {
    return {
      spreadC,
      level: 'moderate',
      label: 'Condensación moderada',
      tip: 'Aclimata el dron 2–3 min antes de volar para evitar empañamiento.',
    };
  }
  return {
    spreadC,
    level: 'low',
    label: 'Aire seco para óptica',
    tip: 'Sin riesgo de empañamiento en cámara ni hélices.',
  };
}

/**
 * Practical usable flight time per battery (minutes) after:
 *  - 20% mandatory RTH battery reserve
 *  - ~2.8% rotor efficiency loss per 1,000 ft of positive density altitude
 *  - Wind-fighting penalty when wind/gusts exceed 14 km/h
 */
export function estimatedFlightMinutes(
  nominalMin: number,
  daFt: number | null,
  windKmh: number,
): { usableMin: number; lossPct: number; reason: string } {
  const daPenalty = daFt != null && daFt > 0 ? Math.min(0.28, (daFt / 1000) * 0.028) : 0;
  const windPenalty = windKmh > 14 ? Math.min(0.25, ((windKmh - 14) / 30) * 0.22) : 0;
  const totalEnvLoss = Math.min(0.45, daPenalty + windPenalty);
  // 0.80 keeps 20% RTH landing reserve.
  const usableMin = Math.max(5, Math.round(nominalMin * 0.8 * (1 - totalEnvLoss)));
  const lossPct = Math.round(totalEnvLoss * 100);
  const parts: string[] = [];
  if (daPenalty >= 0.05) parts.push('aire menos denso por altura/calor');
  if (windPenalty >= 0.05) parts.push('viento en contra');
  const reason = parts.length
    ? `Incluye 20% de reserva RTH y ~${lossPct}% de consumo extra por ${parts.join(' y ')}.`
    : 'Incluye 20% de reserva de batería para retorno seguro (RTH).';
  return { usableMin, lossPct, reason };
}

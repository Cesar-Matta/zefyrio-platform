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

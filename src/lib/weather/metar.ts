// Third weather source: the nearest METAR, a real observation from an
// airport, from the Aviation Weather Center (aviationweather.gov, free, no key).
//
// It is used two ways:
//   1. To fill what the forecast source did not give (gusts, visibility,
//      dew point, clouds), always labelled with the station, distance and age.
//   2. As the whole reading when Open-Meteo and MET Norway both fail.
// METAR is an observation at the airport, not at the pilot's spot, so a
// station far away or an old report never lets the panel say GO by itself.
import type { WeatherNow } from './sources';

const KT_TO_KMH = 1.852;
const SM_TO_M = 1609.34;

/** Stations farther than this are not used at all. */
export const METAR_MAX_KM = 60;
/** Reports older than this are not used at all. */
export const METAR_MAX_AGE_MIN = 120;
/** Beyond these, a value is shown but the panel can't say GO on it. */
const NEAR_KM = 25;
const FRESH_MIN = 75;

export function metarUrl(lat: number, lon: number, r = 1): string {
  // AWC bbox order is minLat,minLon,maxLat,maxLon.
  const b = [lat - r, lon - r, lat + r, lon + r].map(v => v.toFixed(2)).join(',');
  return `https://aviationweather.gov/api/data/metar?bbox=${b}&format=json&hours=2`;
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface MetarObs {
  station: string;
  distKm: number;
  ageMin: number;
  observedAt: string;          // ISO UTC
  tempC: number | null;
  dewC: number | null;
  windKmh: number | null;
  windDir: number | null;      // null when variable (VRB)
  gustKmh: number | null;      // reported gust, or the sustained wind when no gust group
  gustReported: boolean;
  visM: number | null;
  cloudPct: number | null;     // from the most covered layer
  rainNow: boolean | null;     // rain, drizzle, showers or thunderstorm in the report
}

const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};

// Okta-based cover to an approximate percentage (FEW 1-2/8, SCT 3-4/8, ...).
const COVER_PCT: Record<string, number> = { SKC: 0, CLR: 0, NSC: 0, NCD: 0, CAVOK: 0, FEW: 19, SCT: 44, BKN: 75, OVC: 100, OVX: 100, VV: 100 };

/* eslint-disable @typescript-eslint/no-explicit-any */
function parseOne(m: any, lat: number, lon: number, nowMs: number): MetarObs | null {
  const mLat = num(m?.lat);
  const mLon = num(m?.lon);
  const obsSec = num(m?.obsTime);
  if (mLat === null || mLon === null || obsSec === null) return null;
  const distKm = distanceKm(lat, lon, mLat, mLon);
  const ageMin = Math.max(0, Math.round((nowMs - obsSec * 1000) / 60000));
  if (distKm > METAR_MAX_KM || ageMin > METAR_MAX_AGE_MIN) return null;

  const raw = typeof m?.rawOb === 'string' ? m.rawOb : '';
  // Wind group in the raw report, e.g. 05012G22KT or VRB03KT.
  const wg = raw.match(/\b(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT\b/);
  const wspdKt = num(m?.wspd) ?? (wg ? Number(wg[2]) : null);
  const wgstKt = num(m?.wgst) ?? (wg && wg[3] ? Number(wg[3]) : null);
  const dirRaw = m?.wdir ?? (wg ? wg[1] : null);
  const windDir = dirRaw === 'VRB' ? null : num(dirRaw);

  // Visibility comes in statute miles, as a number or a string like "10+".
  let visM: number | null = null;
  const vis = m?.visib;
  if (typeof vis === 'number') visM = vis * SM_TO_M;
  else if (typeof vis === 'string') {
    const v = parseFloat(vis.replace('+', ''));
    if (Number.isFinite(v)) visM = v * SM_TO_M;
  }
  if (visM === null && /\bCAVOK\b/.test(raw)) visM = 10000;

  let cloudPct: number | null = null;
  if (Array.isArray(m?.clouds)) {
    for (const c of m.clouds) {
      const p = COVER_PCT[String(c?.cover ?? '').toUpperCase()];
      if (p !== undefined) cloudPct = Math.max(cloudPct ?? 0, p);
    }
  }
  if (cloudPct === null && /\b(CAVOK|SKC|CLR|NSC|NCD)\b/.test(raw)) cloudPct = 0;

  // Present weather at the station: precipitation or a thunderstorm.
  // Tokens like -RA, +SHRA, TSRA, DZ, TS. "VC" (in the vicinity) is not counted.
  const WX = /^[+-]?(MI|PR|BC|DR|BL|SH|TS|FZ)?((DZ|RA|SN|SG|IC|PL|GR|GS|UP)+)$|^[+-]?TS$/;
  const wxSrc = typeof m?.wxString === 'string' && m.wxString.trim() !== ''
    ? m.wxString
    : raw.split(' RMK')[0].split(/\s+/).slice(2).join(' ');
  const rainNow = raw || typeof m?.wxString === 'string'
    ? wxSrc.split(/\s+/).some((t: string) => WX.test(t))
    : null;

  return {
    station: String(m?.icaoId ?? '').toUpperCase() || 'METAR',
    distKm: Math.round(distKm),
    ageMin,
    observedAt: new Date(obsSec * 1000).toISOString(),
    tempC: num(m?.temp),
    dewC: num(m?.dewp),
    windKmh: wspdKt === null ? null : wspdKt * KT_TO_KMH,
    windDir,
    // No gust group means no significant gusts were observed: the peak
    // stays within 10 kt of the sustained wind. We show the sustained wind
    // and say so in the label.
    gustKmh: wgstKt !== null ? wgstKt * KT_TO_KMH : wspdKt === null ? null : wspdKt * KT_TO_KMH,
    gustReported: wgstKt !== null,
    visM,
    cloudPct,
    rainNow,
  };
}

/** The nearest usable report, or null. `list` is AWC's JSON array. */
export function nearestMetar(list: any, lat: number, lon: number, now: Date = new Date()): MetarObs | null {
  if (!Array.isArray(list)) return null;
  let best: MetarObs | null = null;
  for (const m of list) {
    const o = parseOne(m, lat, lon, now.getTime());
    if (!o) continue;
    if (!best || o.distKm < best.distKm || (o.distKm === best.distKm && o.ageMin < best.ageMin)) best = o;
  }
  return best;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const ago = (min: number) => (min < 1 ? 'ahora' : min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h ${min % 60} min`);

export function metarLabel(o: MetarObs): string {
  return `METAR ${o.station} a ${o.distKm} km, ${ago(o.ageMin)}`;
}

const blocks = (o: MetarObs) => o.distKm > NEAR_KM || o.ageMin > FRESH_MIN;

/** Fill what the forecast left empty with the station's observation. */
export function fillFromMetar(w: WeatherNow, o: MetarObs): WeatherNow {
  const out: WeatherNow = { ...w, fills: [...w.fills] };
  const label = metarLabel(o);
  if (out.gustKmh === null && o.gustKmh !== null) {
    out.gustKmh = o.gustKmh;
    out.fills.push({ field: 'gust', label: o.gustReported ? label : `${label}, sin ráfagas reportadas`, blocksGo: blocks(o) });
  }
  if (out.visM === null && o.visM !== null) {
    out.visM = o.visM;
    out.fills.push({ field: 'vis', label, blocksGo: blocks(o) });
  }
  if (out.dewC === null && o.dewC !== null) {
    out.dewC = o.dewC;
    out.fills.push({ field: 'dew', label, blocksGo: false });
  }
  if (out.cloudPct === null && o.cloudPct !== null) {
    out.cloudPct = o.cloudPct;
    out.fills.push({ field: 'clouds', label, blocksGo: false });
  }
  if (out.precipMm === null && o.rainNow !== null) {
    out.rainNow = o.rainNow;
    if (!o.rainNow) out.precipMm = 0;
    out.fills.push({ field: 'precip', label, blocksGo: blocks(o) });
  }
  return out;
}

/** A whole reading from the station, when both forecast sources failed. */
export function weatherFromMetar(o: MetarObs): WeatherNow | null {
  if (o.tempC === null || o.windKmh === null) return null;
  return {
    source: 'METAR',
    observedAt: o.observedAt,
    tempC: o.tempC,
    feelsC: null,
    dewC: o.dewC,
    windKmh: o.windKmh,
    windDir: o.windDir ?? 0,
    gustKmh: o.gustKmh,
    precipMm: o.rainNow === false ? 0 : null,
    cloudPct: o.cloudPct,
    visM: o.visM,
    fogPct: null,
    wind80Kmh: null,
    wind120Kmh: null,
    sunrise: null,
    sunset: null,
    utcOffsetSec: null,
    hourly: [],
    // The whole reading is one airport's observation: label it, and don't
    // let it say GO when the station is far or the report is old.
    fills: [{ field: 'gust', label: o.gustReported ? metarLabel(o) : `${metarLabel(o)}, sin ráfagas reportadas`, blocksGo: blocks(o) }],
    ageMin: null,
    rainNow: o.rainNow,
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Cloud layers from the raw report when the JSON has none, e.g. "BKN030" -> {cover: 'BKN', base: 3000}. */
export function cloudsFromRaw(raw: string): { cover: string; base: number | null }[] | null {
  if (!raw) return null;
  const body = raw.split(' RMK')[0];
  if (/\b(CAVOK|SKC|CLR|NSC|NCD)\b/.test(body)) return [];
  const out: { cover: string; base: number | null }[] = [];
  for (const m of body.matchAll(/\b(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)/g)) {
    out.push({ cover: m[1], base: m[2] === '///' ? null : Number(m[2]) * 100 });
  }
  return out.length ? out : null;
}

/**
 * Flight category (FAA rules): AWC's own when present (either spelling),
 * otherwise worked out from the ceiling and visibility in the report.
 */
export function flightCategory(m: any): 'VFR' | 'MVFR' | 'IFR' | 'LIFR' | null {
  const given = String(m?.fltcat ?? m?.fltCat ?? '').toUpperCase();
  if (given === 'VFR' || given === 'MVFR' || given === 'IFR' || given === 'LIFR') return given;
  const raw = typeof m?.rawOb === 'string' ? m.rawOb : '';
  const layers = Array.isArray(m?.clouds) && m.clouds.length ? m.clouds : cloudsFromRaw(raw);
  let ceiling: number | null = null;
  let ceilingKnown = false;
  if (Array.isArray(layers)) {
    ceilingKnown = true;
    for (const c of layers) {
      const cover = String(c?.cover ?? '').toUpperCase();
      const base = cover === 'VV' ? (num(m?.vertVis) ?? num(c?.base)) : num(c?.base);
      if ((cover === 'BKN' || cover === 'OVC' || cover === 'OVX' || cover === 'VV') && base !== null) {
        ceiling = ceiling === null ? base : Math.min(ceiling, base);
      }
    }
  }
  let visSm: number | null = null;
  if (typeof m?.visib === 'number') visSm = m.visib;
  else if (typeof m?.visib === 'string') {
    const v = parseFloat(m.visib.replace('+', ''));
    if (Number.isFinite(v)) visSm = v;
  }
  if (visSm === null && /\b(CAVOK|9999)\b/.test(raw)) visSm = 6.2;
  if (visSm === null && !ceilingKnown) return null;
  const c = ceiling ?? Infinity;
  const v = visSm ?? Infinity;
  if (c < 500 || v < 1) return 'LIFR';
  if (c < 1000 || v < 3) return 'IFR';
  if (c <= 3000 || v <= 5) return 'MVFR';
  // VFR only when both are known to be good.
  return visSm !== null && ceilingKnown ? 'VFR' : null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Genera espacios aéreos controlados de Honduras (CTR y TMA)
// desde las páginas oficiales del eAIP de AHAC/COCESNA ya guardadas:
//   - scripts/aip/sources/hn/raw/ENR-2.1.html → 4 TMA (tipo 7)
//   - scripts/aip/sources/hn/raw/ENR-2.2.html → 5 CTR (tipo 4)
// Salida: public/data/aip/hn-ctl.geojson
//
// Uso: node scripts/aip/build-hn-ctl.mjs
// ═══════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const RAW_DIR = path.join(HERE, 'sources', 'hn', 'raw');
const OUT_FILE = path.join(ROOT, 'public', 'data', 'aip', 'hn-ctl.geojson');

const NM_TO_M = 1852;
const EARTH_M = 6371008.8;
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

const AUTHORITY = 'AHAC (Honduras)';
const SOURCE_BASE_URL = 'https://www.cocesna.org/aipca/AIPMH/AIP_2632/Eurocontrol/HONDURAS/2026-11-26-AIRAC/html/eAIP';
const CLASS_CODE = { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5, G: 6 };

function cleanHtml(s) {
  return s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseDmsCoord(latStr, lonStr) {
  const latM = latStr.trim().match(/^(\d{2})(\d{2})(\d{2}(?:\.\d+)?)([NS])$/i);
  const lonM = lonStr.trim().match(/^(\d{3})(\d{2})(\d{2}(?:\.\d+)?)([EW])$/i);
  if (!latM || !lonM) throw new Error(`Coordenada inválida: ${latStr} ${lonStr}`);
  const lat = (Number(latM[1]) + Number(latM[2]) / 60 + Number(latM[3]) / 3600) * (latM[4].toUpperCase() === 'S' ? -1 : 1);
  const lon = (Number(lonM[1]) + Number(lonM[2]) / 60 + Number(lonM[3]) / 3600) * (lonM[4].toUpperCase() === 'W' ? -1 : 1);
  return [r5(lon), r5(lat)];
}

function extractCoords(text) {
  const re = /(\d{6}(?:\.\d+)?[NS])\s+(\d{7}(?:\.\d+)?[EW])/gi;
  return [...text.matchAll(re)].map((m) => parseDmsCoord(m[1], m[2]));
}

function bearingDeg(from, to) {
  const lat1 = toRad(from[1]);
  const lat2 = toRad(to[1]);
  const dLon = toRad(to[0] - from[0]);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function destPoint(center, radiusM, brgDeg) {
  const d = radiusM / EARTH_M;
  const b = toRad(brgDeg);
  const lat1 = toRad(center[1]);
  const lon1 = toRad(center[0]);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const lon2 = lon1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return [r5(((toDeg(lon2) + 540) % 360) - 180), r5(toDeg(lat2))];
}

function distNm(a, b) {
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return (2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)))) / NM_TO_M;
}

/** Generate geodesic circle ring centered at [lon, lat]. */
function circleRing(center, radiusNm, steps = 48) {
  const pts = [];
  for (let i = 0; i < steps; i++) pts.push(destPoint(center, radiusNm * NM_TO_M, (360 * i) / steps));
  pts.push(pts[0]);
  return pts;
}

/** Generate geodesic arc from startPt to endPt around center with radiusNm. */
function arcPoints(center, radiusNm, startPt, endPt, anticlockwise, stepDeg = 4) {
  const b1 = bearingDeg(center, startPt);
  const b2 = bearingDeg(center, endPt);
  let delta = anticlockwise ? (b1 - b2 + 360) % 360 : (b2 - b1 + 360) % 360;
  // Treat 0° / 360° (opposite-pole or full semicircle edge cases) explicitly as 180° if points differ.
  if (delta < 0.01 && distNm(startPt, endPt) > 0.1) delta = 180;
  const steps = Math.max(2, Math.ceil(delta / stepDeg));
  const pts = [];
  for (let i = 1; i < steps; i++) {
    const brg = anticlockwise ? (b1 - (delta * i) / steps + 360) % 360 : (b1 + (delta * i) / steps) % 360;
    pts.push(destPoint(center, radiusNm * NM_TO_M, brg));
  }
  return { pts, delta: Math.round(delta * 10) / 10, b1: Math.round(b1 * 10) / 10, b2: Math.round(b2 * 10) / 10 };
}

function samePt(a, b) {
  return Math.abs(a[0] - b[0]) < 1e-4 && Math.abs(a[1] - b[1]) < 1e-4;
}

/**
 * Parse the lateral-limits cell text into a closed GeoJSON Polygon ring.
 * Handles plain polygons, full circles ("Circle of X NM..."), and arcs
 * ("Along the arc [anticlockwise] of X NM of radius with center in ... (lat lon) until: lat lon").
 */
function parseLateralRing(name, rawLimits) {
  const circleM = rawLimits.match(/Circle of\s+(\d+(?:\.\d+)?)\s*NM\s+of\s+radius\s+with\s+center\s+in\b[^()]*\(\s*(\d{6}(?:\.\d+)?[NS])\s+(\d{7}(?:\.\d+)?[EW])\s*\)/i);
  if (circleM) {
    const radiusNm = Number(circleM[1]);
    const center = parseDmsCoord(circleM[2], circleM[3]);
    console.log(`  ${name}: círculo R=${radiusNm} NM centro=[${center}]`);
    return circleRing(center, radiusNm, 48);
  }

  // Split around "Along the arc ... until:" directives while preserving sequence.
  const arcRe = /Along the arc\s+(?:(anticlockwise|clockwise)\s+)?of\s+(\d+(?:\.\d+)?)\s*NM\s+of\s+radius\s+with\s+center\s+in\b[^()]*\(\s*(\d{6}(?:\.\d+)?[NS])\s+(\d{7}(?:\.\d+)?[EW])\s*\)\s+until:\s*(\d{6}(?:\.\d+)?[NS])\s+(\d{7}(?:\.\d+)?[EW])/gi;
  const ring = [];
  let lastIndex = 0;
  let m;
  while ((m = arcRe.exec(rawLimits)) !== null) {
    const before = rawLimits.slice(lastIndex, m.index);
    for (const pt of extractCoords(before)) {
      if (!ring.length || !samePt(ring[ring.length - 1], pt)) ring.push(pt);
    }
    const dir = (m[1] || 'clockwise').toLowerCase();
    const anticlockwise = dir === 'anticlockwise';
    const radiusNm = Number(m[2]);
    const center = parseDmsCoord(m[3], m[4]);
    const endPt = parseDmsCoord(m[5], m[6]);
    const startPt = ring[ring.length - 1];
    if (!startPt) throw new Error(`${name}: arco sin punto inicial`);
    const rStart = Math.round(distNm(center, startPt) * 100) / 100;
    const rEnd = Math.round(distNm(center, endPt) * 100) / 100;
    const arc = arcPoints(center, radiusNm, startPt, endPt, anticlockwise, 4);
    console.log(`  ${name}: arco ${dir} R=${radiusNm} NM (rStart=${rStart}, rEnd=${rEnd}) brg ${arc.b1}°→${arc.b2}° (Δ=${arc.delta}°, +${arc.pts.length} pts)`);
    ring.push(...arc.pts);
    if (!samePt(ring[ring.length - 1], endPt)) ring.push(endPt);
    lastIndex = m.index + m[0].length;
  }
  const tail = rawLimits.slice(lastIndex);
  for (const pt of extractCoords(tail)) {
    if (!ring.length || !samePt(ring[ring.length - 1], pt)) ring.push(pt);
  }
  if (ring.length < 3) throw new Error(`${name}: muy pocos vértices (${ring.length})`);
  if (!samePt(ring[0], ring[ring.length - 1])) ring.push(ring[0]);
  return ring;
}

function parseVerticalLimit(str) {
  const s = str.trim().toUpperCase();
  if (/^(GND|SFC|SURFACE)\b/.test(s)) return { raw: s, value: 0, unit: 0, referenceDatum: 0 };
  const ftM = s.match(/^(\d+(?:\.\d+)?)\s*FT\s*(AMSL|MSL|AGL)?/);
  if (ftM) {
    const val = Number(ftM[1]);
    const ref = ftM[2] === 'AGL' ? 0 : 1;
    return { raw: s, value: val, unit: 1, referenceDatum: ref };
  }
  const flM = s.match(/^FL\s*(\d+)/);
  if (flM) return { raw: s, value: Number(flM[1]), unit: 6, referenceDatum: 2 };
  throw new Error(`Límite vertical no reconocido: ${str}`);
}

function extractEffectiveDate(html) {
  return html.match(/name="EM\.effectiveDateStart"\s+content="([^"]+)"/i)?.[1] ?? '2026-11-26';
}

function parseEnrSection(filename, prefix, typeCode, typeLabel) {
  const html = fs.readFileSync(path.join(RAW_DIR, filename), 'utf8');
  const airac = extractEffectiveDate(html);
  const tbody = html.match(/<tbody[\s\S]*?<\/tbody>/i)?.[0] || '';
  const rows = [...tbody.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((m) => m[0]);
  const features = [];

  for (const row of rows) {
    const tds = [...row.matchAll(/<td[\s\S]*?<\/td>/gi)].map((m) => cleanHtml(m[0]));
    if (tds.length < 2) continue;
    const cell = tds[0];
    if (!cell.startsWith(prefix + ' ')) continue;

    // Extract title, lateral limits, vertical limits, ICAO class.
    const m = cell.match(/^((?:TMA|CTR)\s+[A-Z0-9\s]+?)\s+((?:\d{6}|Circle of)[\s\S]*?)\s+(\d+FT\s+(?:AMSL|MSL|AGL)|FL\s*\d+)\s*-+\s*(GND|SFC|\d+FT\s+(?:AMSL|MSL|AGL)|FL\s*\d+)\s+CLASE\/CLASS\s+([A-G])\b/i);
    if (!m) {
      console.warn(`  [SKIP] No se pudo parsear: ${cell.slice(0, 120)}`);
      continue;
    }

    const name = m[1].replace(/\s+/g, ' ').trim();
    const lateralText = m[2].trim();
    const upper = parseVerticalLimit(m[3]);
    const lower = parseVerticalLimit(m[4]);
    const classLetter = m[5].toUpperCase();
    const unit = tds[1] || '';
    const callsign = (tds[2] || '').replace(/\s+Spanish\/English$/i, '').trim();
    const ring = parseLateralRing(name, lateralText);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const remarksParts = [
      `Espacio controlado oficial ${AUTHORITY} (${typeLabel}, Clase ${classLetter})`,
      `${lower.raw} – ${upper.raw}`,
    ];
    if (callsign) remarksParts.push(callsign);
    if (unit) remarksParts.push(`Unidad: ${unit}`);

    features.push({
      type: 'Feature',
      properties: {
        _id: `hn-${slug}`,
        name,
        code: name,
        type: typeCode,
        typeLabel,
        icaoClass: CLASS_CODE[classLetter] ?? 8,
        country: 'HN',
        lowerLimit: { value: lower.value, unit: lower.unit, referenceDatum: lower.referenceDatum },
        upperLimit: { value: upper.value, unit: upper.unit, referenceDatum: upper.referenceDatum },
        aip: {
          id: name,
          country: 'HN',
          authority: AUTHORITY,
          airac,
          lower: lower.raw,
          upper: upper.raw,
          remarks: remarksParts.join(' · '),
        },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [ring],
      },
    });
  }

  return { airac, features };
}

console.log('Parseando ENR-2.1.html (TMA)...');
const tma = parseEnrSection('ENR-2.1.html', 'TMA', 7, 'TMA');
console.log(`→ ${tma.features.length} TMA`);

console.log('Parseando ENR-2.2.html (CTR)...');
const ctr = parseEnrSection('ENR-2.2.html', 'CTR', 4, 'CTR');
console.log(`→ ${ctr.features.length} CTR`);

const features = [...ctr.features, ...tma.features];
const out = {
  type: 'FeatureCollection',
  metadata: {
    country: 'HN',
    authority: AUTHORITY,
    airac: tma.airac,
    url: `${SOURCE_BASE_URL}/ES-MH-ENR-2.1-es-ES.html`,
    section: 'ENR 2.1 / ENR 2.2',
    ctr: ctr.features.length,
    tma: tma.features.length,
    zones: features.length,
  },
  features,
};

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(out));
console.log(`\nGuardado ${path.relative(ROOT, OUT_FILE)}: ${features.length} zonas (${Math.round(fs.statSync(OUT_FILE).size / 1024)} KB)`);

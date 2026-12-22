#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Genera radioayudas y obstáculos oficiales de Honduras
// desde las páginas del eAIP de AHAC/COCESNA guardadas en
// scripts/aip/sources/hn/raw/:
//   - ENR-4.1.html             → public/data/aip/hn-navaids.geojson (5 radioayudas)
//   - ENR-5.4.html             → obstáculos en ruta ≥ 100 m AGL (35)
//   - AD-2.{MHLC,MHLM,MHRO,MHTG,MHPR}.html (AD 2.10) → obstáculos de aeródromo (114)
//   - ENR-4.5.html             → luces aeronáuticas / de obstáculo (9)
//                                → public/data/aip/hn-obstacles.geojson
//
// Uso: node scripts/aip/build-hn-points.mjs
// ═══════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const RAW_DIR = path.join(HERE, 'sources', 'hn', 'raw');
const OUT_DIR = path.join(ROOT, 'public', 'data', 'aip');

const FT_TO_M = 0.3048;
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const clean = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function parseDmsCoord(latStr, lonStr) {
  const latM = latStr.trim().match(/^(\d{2})(\d{2})(\d{2}(?:\.\d+)?)([NS])$/i);
  const lonM = lonStr.trim().match(/^(\d{3})(\d{2})(\d{2}(?:\.\d+)?)([EW])$/i);
  if (!latM || !lonM) return null;
  const lat = (Number(latM[1]) + Number(latM[2]) / 60 + Number(latM[3]) / 3600) * (latM[4].toUpperCase() === 'S' ? -1 : 1);
  const lon = (Number(lonM[1]) + Number(lonM[2]) / 60 + Number(lonM[3]) / 3600) * (lonM[4].toUpperCase() === 'W' ? -1 : 1);
  return [r5(lon), r5(lat)];
}

function findCoord(text) {
  const m = text.match(/(\d{6}(?:\.\d+)?)\s*([NS])\s*(\d{7}(?:\.\d+)?)\s*([EW])/i);
  if (!m) return null;
  return parseDmsCoord(m[1] + m[2], m[3] + m[4]);
}

function parseMeters(raw) {
  if (!raw || /\bNIL\b/i.test(raw)) return null;
  const m = raw.match(/(\d+(?:\.\d+)?)\s*(M|FT)\b/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val)) return null;
  return Math.round(m[2].toUpperCase() === 'FT' ? val * FT_TO_M : val);
}

function extractEffectiveDate(html) {
  return html.match(/name="EM\.effectiveDateStart"\s+content="([^"]+)"/i)?.[1] ?? '2026-11-26';
}

function extractRows(html) {
  return [...html.matchAll(/<tr[\s\S]*?<\/tr>/gi)]
    .map((m) => [...m[0].matchAll(/<td[\s\S]*?<\/td>/gi)].map((td) => clean(td[0])))
    .filter((r) => r.length > 0 && r.some((c) => /\d{6}/.test(c)));
}

// 1. Navaids (ENR 4.1)
// OpenAIP NAVAID_TYPE: 0 DME, 1 TACAN, 2 NDB, 3 VOR, 4 VOR-DME, 5 VORTAC, 6 DVOR, 7 DVOR-DME, 8 DVORTAC
function navaidTypeCode(name) {
  const u = name.toUpperCase();
  if (u.includes('DVOR/DME')) return 7;
  if (u.includes('DVOR')) return 6;
  if (u.includes('VOR/TAC') || u.includes('VORTAC')) return 5;
  if (u.includes('VOR/DME')) return 4;
  if (u.includes('VOR')) return 3;
  if (u.includes('NDB')) return 2;
  if (u.includes('TACAN')) return 1;
  return 0;
}

function buildNavaids() {
  const html = fs.readFileSync(path.join(RAW_DIR, 'ENR-4.1.html'), 'utf8');
  const airac = extractEffectiveDate(html);
  const rows = extractRows(html);
  const features = [];

  for (const r of rows) {
    const rawName = r[0] || '';
    const ident = (r[1] || '').trim();
    const freqRaw = r[2] || '';
    const coord = findCoord(r[4] || '');
    if (!coord) continue;
    const elevM = parseMeters(r[5] || '');
    const freqM = freqRaw.match(/(\d+(?:\.\d+)?)\s*(MHZ|KHZ)/i);
    const name = rawName.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+\d+°[EW]\b/gi, '').replace(/\s+/g, ' ').trim();

    features.push({
      type: 'Feature',
      properties: {
        _id: `hn-nav-${(ident || features.length).toLowerCase()}`,
        name: name || ident || 'Radioayuda',
        identifier: ident || undefined,
        type: navaidTypeCode(rawName),
        ...(freqM ? { frequency: { value: Number(freqM[1]), unit: freqM[2].toUpperCase() === 'KHZ' ? 1 : 2 } } : {}),
        ...(elevM != null ? { elevation: { value: elevM } } : {}),
      },
      geometry: { type: 'Point', coordinates: coord },
    });
  }

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'HN',
      authority: 'AHAC (Honduras)',
      airac,
      section: 'ENR 4.1',
      url: 'https://www.cocesna.org/aipca/AIPMH/AIP_2632/Eurocontrol/HONDURAS/2026-11-26-AIRAC/html/eAIP/ES-MH-ENR-4.1-es-ES.html',
      count: features.length,
    },
    features,
  };
  const outFile = path.join(OUT_DIR, 'hn-navaids.geojson');
  fs.writeFileSync(outFile, JSON.stringify(out));
  console.log(`hn-navaids.geojson: ${features.length} radioayudas (${Math.round(fs.statSync(outFile).size / 1024)} KB)`);
}

// 2. Obstacles (ENR 5.4 + AD 2.10 + ENR 4.5)
// OpenAIP OBSTACLE_TYPE: 0 Obstáculo, 1 Chimenea, 2 Edificio, 3 Aerogenerador, 4 Torre
function obstacleTypeCode(rawType) {
  const u = (rawType || '').toUpperCase();
  if (u.includes('WINDMILL') || u.includes('TURBINE') || u.includes('AEROGENERADOR')) return 3;
  if (u.includes('ANTENA') || u.includes('ANTENNA') || u.includes('TOWER') || u.includes('TORRE') || u.includes('MAST')) return 4;
  if (u.includes('EDIFICIO') || u.includes('BUILDING')) return 2;
  if (u.includes('CHIMNEY') || u.includes('CHIMENEA') || u.includes('STACK')) return 1;
  return 0;
}

function obstacleLabelSuffix(rawType) {
  const u = (rawType || '').toUpperCase();
  if (u.includes('WINDMILL')) return 'Aerogenerador';
  if (u.includes('ANTENA') || u.includes('ANTENNA')) return 'Antena';
  if (u.includes('EDIFICIO') || u.includes('BUILDING')) return 'Edificio';
  if (u.includes('NATURAL HIGHPOINT')) return 'Elevación natural';
  if (u.includes('FOREST')) return 'Bosque';
  if (u.includes('INDUSTRIAL')) return 'Instalación industrial';
  if (u.includes('TANK')) return 'Tanque';
  return rawType.trim() || 'Obstáculo';
}

function buildObstacles() {
  const features = [];
  const seen = new Set();
  const pushUnique = (id, name, type, coord, elevM, heightM) => {
    const key = `${coord[1].toFixed(5)},${coord[0].toFixed(5)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    features.push({
      type: 'Feature',
      properties: {
        _id: id,
        name,
        type,
        ...(elevM != null ? { elevation: { value: elevM } } : {}),
        ...(heightM != null ? { height: { value: heightM } } : {}),
      },
      geometry: { type: 'Point', coordinates: coord },
    });
    return true;
  };

  // A) ENR 5.4 — Obstáculos en ruta ≥ 100 m AGL
  const enr54Html = fs.readFileSync(path.join(RAW_DIR, 'ENR-5.4.html'), 'utf8');
  const airac = extractEffectiveDate(enr54Html);
  let enr54Count = 0;
  for (const r of extractRows(enr54Html)) {
    const id = (r[0] || '').trim();
    const rawType = (r[1] || '').trim();
    const coord = findCoord(r[2] || '');
    if (!coord) continue;
    const [elevPart, hgtPart] = (r[3] || '').split('/');
    const elevM = parseMeters(elevPart);
    const heightM = parseMeters(hgtPart);
    const name = `${obstacleLabelSuffix(rawType)} ${id}`.trim();
    if (pushUnique(`hn-enr54-${id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, obstacleTypeCode(rawType), coord, elevM, heightM)) {
      enr54Count++;
    }
  }

  // B) AD 2.10 — Obstáculos de aeródromo (5 aeropuertos internacionales)
  let ad210Count = 0;
  for (const icao of ['MHLC', 'MHLM', 'MHRO', 'MHTG', 'MHPR']) {
    const html = fs.readFileSync(path.join(RAW_DIR, `AD-2.${icao}.html`), 'utf8');
    const sec = html.match(/id="[^"]*AD-2\.10[\s\S]*?(?=id="[^"]*AD-2\.11|$)/i)?.[0] || '';
    for (const r of extractRows(sec)) {
      const id = (r[0] || '').trim();
      const rawType = (r[1] || '').trim();
      const coord = findCoord(r[2] || '');
      if (!coord) continue;
      const [elevPart, hgtPart] = (r[3] || '').split('/');
      const elevM = parseMeters(elevPart);
      const heightM = parseMeters(hgtPart);
      const name = `${obstacleLabelSuffix(rawType)} ${id} (${icao})`.trim();
      if (pushUnique(`hn-ad210-${id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, obstacleTypeCode(rawType), coord, elevM, heightM)) {
        ad210Count++;
      }
    }
  }

  // C) ENR 4.5 — Luces aeronáuticas de superficie / de obstáculo (zona Toncontín)
  const enr45Html = fs.readFileSync(path.join(RAW_DIR, 'ENR-4.5.html'), 'utf8');
  let enr45Count = 0;
  for (const r of extractRows(enr45Html)) {
    const col0 = r[0] || '';
    const coord = findCoord(col0);
    if (!coord) continue;
    const elevM = parseMeters((col0.match(/ELEV\s*(\d+(?:\.\d+)?)\s*M?/i)?.[1] ?? '') + ' M');
    const kind = (r[2] || '').toUpperCase().includes('OBST') ? 'Luz de obstáculo' : 'Luz de aproximación';
    const rawName = col0.split(/\d{6}/)[0].replace(/\(.*$/, '').trim();
    const name = `${kind} · ${rawName}`;
    if (pushUnique(`hn-enr45-${enr45Count + 1}`, name, 0, coord, elevM, null)) {
      enr45Count++;
    }
  }

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'HN',
      authority: 'AHAC (Honduras)',
      airac,
      sections: ['ENR 5.4', 'AD 2.10', 'ENR 4.5'],
      counts: { enr54: enr54Count, ad210: ad210Count, enr45: enr45Count },
      count: features.length,
    },
    features,
  };
  const outFile = path.join(OUT_DIR, 'hn-obstacles.geojson');
  fs.writeFileSync(outFile, JSON.stringify(out));
  console.log(`hn-obstacles.geojson: ${features.length} obstáculos (ENR 5.4=${enr54Count}, AD 2.10=${ad210Count}, ENR 4.5=${enr45Count}, ${Math.round(fs.statSync(outFile).size / 1024)} KB)`);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
buildNavaids();
buildObstacles();

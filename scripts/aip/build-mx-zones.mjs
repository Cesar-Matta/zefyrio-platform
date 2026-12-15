#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Genera las capas oficiales de espacio aéreo de México (NOM-107-SCT3-2019):
//   1) public/data/aip/mx.geojson     — ENR 5.1 SENEAM (zonas MMP / MMR / MMD)
//   2) public/data/aip/mx-ad.geojson  — AFAC aeródromos vigentes (9.2 km, tipo 131),
//                                       helipuertos vigentes (900 m, tipo 132),
//                                       aeropuertos principales AD 2 (9.2 km, tipo 130)
//                                       + anillo de precaución 9.2–18.5 km (máx. 100 m, tipo 134)
//   3) public/data/aip/mx-pa.geojson  — CONANP 2024 (232 Áreas Naturales Protegidas,
//                                       simplificadas de 20 MB a ~1 MB, tipo 134)
//
// Uso: node scripts/aip/build-mx-zones.mjs
// ═══════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const SRC_MX = path.join(HERE, 'sources', 'mx');
const RAW_MX = path.join(SRC_MX, 'raw');
const OUT_DIR = path.join(ROOT, 'public', 'data', 'aip');

const r5 = (n) => Math.round(n * 1e5) / 1e5;
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;
const EARTH_M = 6371000;
const NM_M = 1852;

function distMeters(lon1, lat1, lon2, lat2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function circleRing(lon, lat, radiusM, steps = 36, ccw = false) {
  const d = radiusM / EARTH_M;
  const lat1 = toRad(lat);
  const lon1 = toRad(lon);
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const idx = ccw ? (steps - i) % steps : i;
    const b = toRad((360 * idx) / steps);
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
    const lon2 =
      lon1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
    pts.push([r5(((toDeg(lon2) + 540) % 360) - 180), r5(toDeg(lat2))]);
  }
  pts.push(pts[0]);
  return pts;
}

function simplifyLine(pts, tol) {
  if (pts.length <= 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const tol2 = tol * tol;

  while (stack.length > 0) {
    const [first, last] = stack.pop();
    let maxDist2 = 0;
    let index = -1;
    const [ax, ay] = pts[first];
    const [bx, by] = pts[last];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;

    for (let i = first + 1; i < last; i++) {
      const [px, py] = pts[i];
      let d2;
      if (len2 === 0) {
        d2 = (px - ax) ** 2 + (py - ay) ** 2;
      } else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d2 = (px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2;
      }
      if (d2 > maxDist2) {
        maxDist2 = d2;
        index = i;
      }
    }
    if (maxDist2 > tol2 && index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push([r5(pts[i][0]), r5(pts[i][1])]);
  return out;
}

function simplifyRing(ring, tol) {
  if (!Array.isArray(ring) || ring.length < 4) return null;
  const open = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.slice(0, -1)
    : ring;
  if (open.length < 3) return null;
  const simp = simplifyLine(open, tol);
  if (simp.length < 3) return null;
  simp.push(simp[0]);
  return simp;
}

// RFC-4180 CSV parser supporting quoted multiline cells
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function dmsToDec(d, m, s, hem) {
  const dec = Number(d) + Number(m) / 60 + Number(s) / 3600;
  if (!Number.isFinite(dec)) return null;
  return hem === 'S' || hem === 'W' ? -dec : dec;
}

// Parse compact DMS like "164525.5512N 0994513.7525W"
function parseCompactArp(str) {
  const m = str.match(/(\d{2})(\d{2})(\d{2}(?:\.\d+)?)([NS])\s+(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)([EW])/);
  if (!m) return null;
  const lat = dmsToDec(m[1], m[2], m[3], m[4]);
  const lon = dmsToDec(m[5], m[6], m[7], m[8]);
  if (lat === null || lon === null) return null;
  return { lat, lon };
}

// ─── 1. ENR 5.1 (MMP / MMR / MMD) ───────────────────────────────────────────
function buildEnr51() {
  const txt = fs.readFileSync(path.join(RAW_MX, 'mx-enr-5.1_AIRAC0925.layout.txt'), 'utf-8');
  const lines = txt.split(/\r?\n/);

  // Identify zone header lines: e.g. "MMP-1 MARTE", "MMR-8 XOCHIMILCO", "MMD-3 ..."
  const headerRe = /^\s*(MM[PRD][-\s]?\d+[A-Z]?)\b(.*)$/;
  const blocks = [];
  let cur = null;

  for (const rawLine of lines) {
    // Strip right-hand table columns (after wide column ~44+ chars) for cleaner geometry parsing,
    // while keeping full line for altitude extraction.
    const left = rawLine.slice(0, 46);
    const hm = left.match(headerRe);
    if (hm) {
      if (cur) blocks.push(cur);
      const id = hm[1].replace(/\s+/g, '-').toUpperCase();
      const namePart = hm[2].trim();
      cur = { id, name: namePart ? `${id} ${namePart}` : id, leftLines: [left], fullLines: [rawLine] };
    } else if (cur) {
      if (/^\s*AIP DE M|^\s*ENR 5\.1|^\s*SCT-|^\s*SICT-|^\s*IDENTIFICACI/i.test(rawLine)) continue;
      cur.leftLines.push(left);
      cur.fullLines.push(rawLine);
    }
  }
  if (cur) blocks.push(cur);

  // Coordinate matcher in ENR 5.1: "19 25 29N 099 11 50W" or "19°25'29"N ..."
  const coordRe = /(\d{2})\s*[°\s]\s*(\d{2})\s*['\s]\s*(\d{2}(?:\.\d+)?)\s*"?\s*([NS])\s*[,\s/-]*\s*(\d{2,3})\s*[°\s]\s*(\d{2})\s*['\s]\s*(\d{2}(?:\.\d+)?)\s*"?\s*([EW])/g;

  const features = [];
  const skipped = [];

  for (const b of blocks) {
    const textLeft = b.leftLines.join(' ');
    const textFull = b.fullLines.join(' ');
    const pts = [];
    let m;
    coordRe.lastIndex = 0;
    while ((m = coordRe.exec(textLeft)) !== null) {
      const lat = dmsToDec(m[1], m[2], m[3], m[4]);
      const lon = dmsToDec(m[5], m[6], m[7], m[8]);
      if (lat !== null && lon !== null && lat >= 13 && lat <= 34 && lon <= -85 && lon >= -120) {
        pts.push([r5(lon), r5(lat)]);
      }
    }

    // Check if circular zone
    let radiusM = null;
    const radFrac = textLeft.match(/(\d+)\s*\/\s*(\d+)\s*(NM|MN|KM|M)\b/i);
    const radDec = textLeft.match(/(\d+(?:\.\d+)?)\s*(NM|MN|KM|METROS|M)\b/i);
    if (/CIRCULAR|RADIO/i.test(textLeft)) {
      if (radFrac) {
        const val = Number(radFrac[1]) / Number(radFrac[2]);
        const unit = radFrac[3].toUpperCase();
        radiusM = unit === 'KM' ? val * 1000 : unit === 'M' ? val : val * NM_M;
      } else if (radDec) {
        const val = Number(radDec[1]);
        const unit = radDec[2].toUpperCase();
        radiusM = unit === 'KM' ? val * 1000 : unit.startsWith('M') && unit !== 'MN' ? val : val * NM_M;
      } else {
        radiusM = 0.5 * NM_M; // safe fallback if radius unreadable
      }
    }

    let ring = null;
    if (radiusM !== null && pts.length >= 1) {
      ring = circleRing(pts[0][0], pts[0][1], Math.max(150, radiusM), 32);
    } else if (pts.length >= 3) {
      ring = [...pts];
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
    }

    if (!ring) {
      skipped.push(b.id);
      continue;
    }

    const kindChar = b.id.charAt(2);
    const type = kindChar === 'P' ? 3 : kindChar === 'R' ? 1 : 2;
    const upperMatch = textFull.match(/\b(\d{3,5}\s*FT\s*(?:AMSL|AGL)|FL\s*\d{2,3}|UNL)\b/i);
    const lowerMatch = textFull.match(/\b(GND|SFC|\d{3,5}\s*FT\s*(?:AMSL|AGL))\b/i);

    features.push({
      type: 'Feature',
      properties: {
        name: b.name.replace(/\s+/g, ' ').trim(),
        type,
        country: 'MX',
        aip: {
          id: b.id,
          upper: upperMatch ? upperMatch[1].replace(/\s+/g, ' ').toUpperCase() : '',
          lower: lowerMatch ? lowerMatch[1].replace(/\s+/g, ' ').toUpperCase() : 'GND',
          remarks: kindChar === 'P'
            ? 'Zona prohibida (AIP México ENR 5.1 · SENEAM)'
            : kindChar === 'R'
              ? 'Zona restringida (AIP México ENR 5.1 · SENEAM)'
              : 'Zona peligrosa (AIP México ENR 5.1 · SENEAM)',
          authority: 'SICT-AFAC / SENEAM',
          airac: '2025-09-04',
          url: 'https://aipmexico.seneam.gob.mx/',
        },
      },
      geometry: { type: 'Polygon', coordinates: [ring] },
    });
  }

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'MX',
      authority: 'SICT-AFAC / SENEAM',
      airac: '2025-09-04',
      url: 'https://aipmexico.seneam.gob.mx/',
      section: 'ENR 5.1',
      zones: features.length,
      skipped,
    },
    features,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'mx.geojson'), JSON.stringify(out));
  console.log(`[MX ENR 5.1] ${features.length} zonas escritas (omitidas: ${skipped.length})`);
}

// ─── 2. Aeropuertos AD 2 + AFAC Vigentes (NOM-107-SCT3-2019) ────────────────
function buildAerodromes() {
  const features = [];
  const mainAirports = [];

  // 2a. 69 main airports from mx-ad2-arp.txt
  const arpTxt = fs.readFileSync(path.join(SRC_MX, 'mx-ad2-arp.txt'), 'utf-8');
  for (const line of arpTxt.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [icaoRaw, coordRaw] = trimmed.split('|').map((s) => s.trim());
    if (!icaoRaw || !coordRaw) continue;
    const pt = parseCompactArp(coordRaw);
    if (!pt) continue;
    mainAirports.push({ icao: icaoRaw, ...pt });

    // Inner 9.2 km NO-GO circle (type 130)
    features.push({
      type: 'Feature',
      properties: {
        name: `Aeropuerto ${icaoRaw} · Zona 9.2 km`,
        type: 130,
        country: 'MX',
        aip: {
          id: icaoRaw,
          upper: '',
          lower: 'GND',
          remarks: 'No se permite volar drones a menos de 9.2 km (5 MN) de un aeródromo (NOM-107-SCT3-2019)',
          authority: 'SICT-AFAC / SENEAM',
          airac: '2025-09-04',
          url: 'https://www.gob.mx/afac',
        },
      },
      geometry: { type: 'Polygon', coordinates: [circleRing(pt.lon, pt.lat, 9200, 40)] },
    });

    // Outer 9.2–18.5 km PRECAUCIÓN donut ring (type 134, max 100 m AGL)
    features.push({
      type: 'Feature',
      properties: {
        name: `Aeropuerto ${icaoRaw} · Anillo 9.2–18.5 km (máx. 100 m)`,
        type: 134,
        country: 'MX',
        aip: {
          id: `${icaoRaw}-18KM`,
          upper: '100 m AGL',
          lower: 'GND',
          remarks: 'PRECAUCIÓN: entre 9.2 y 18.5 km de un aeropuerto principal la altura máxima es 100 m AGL (NOM-107-SCT3-2019)',
          authority: 'SICT-AFAC / SENEAM',
          airac: '2025-09-04',
          url: 'https://www.gob.mx/afac',
        },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          circleRing(pt.lon, pt.lat, 18500, 44, false),
          circleRing(pt.lon, pt.lat, 9200, 40, true),
        ],
      },
    });
  }

  // 2b. AFAC Excel/CSV — ONLY VIGENTE aerodromes (9.2 km) & heliports (900 m)
  const csvTxt = fs.readFileSync(path.join(RAW_MX, 'afac-aerodromos-helipuertos_2026-09-28.csv'), 'utf-8');
  const rows = parseCsv(csvTxt);
  let afacAdCount = 0;
  let afacHeliCount = 0;

  for (let i = 2; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 31) continue;
    const tipo = (r[1] || '').trim().toUpperCase();
    const desig = (r[2] || '').trim();
    const nombre = (r[3] || '').trim();
    const estado = (r[4] || '').trim();
    const sistema = (r[12] || '').trim();
    const vigenteFlag = (r[29] || '').trim().toUpperCase();
    const situacion = (r[30] || '').trim().toUpperCase();

    if (vigenteFlag !== 'SI' && !situacion.includes('VIGENTE')) continue;

    const lat = dmsToDec(r[13], r[14], r[15], 'N');
    const lon = dmsToDec(r[16], r[17], r[18], 'W');
    if (lat === null || lon === null || lat < 13 || lat > 34 || lon > -85 || lon < -120) continue;

    const isHeli = tipo.includes('HELI') || tipo.includes('PLATAFORMA') || tipo.includes('BARCO');
    if (!isHeli) {
      // Skip if duplicates an AD 2 main airport within 2.5 km
      const dup = mainAirports.some((a) => distMeters(a.lon, a.lat, lon, lat) < 2500);
      if (dup) continue;
    }

    const radiusM = isHeli ? 900 : 9200;
    const type = isHeli ? 132 : 131;
    const datumNote = /NAD/i.test(sistema) ? ' (coordenadas AFAC en NAD 27, ±200 m)' : '';
    const label = `${isHeli ? 'Helipuerto' : 'Aeródromo'} ${nombre || desig}${desig ? ` (${desig})` : ''}${estado ? ` · ${estado}` : ''}`;

    features.push({
      type: 'Feature',
      properties: {
        name: label,
        type,
        country: 'MX',
        aip: {
          id: desig || `AFAC-${i}`,
          upper: '',
          lower: 'GND',
          remarks: isHeli
            ? `No se permite volar drones a menos de 900 m de un helipuerto vigente (NOM-107-SCT3-2019)${datumNote}`
            : `No se permite volar drones a menos de 9.2 km de un aeródromo vigente (NOM-107-SCT3-2019)${datumNote}`,
          authority: 'AFAC México',
          airac: '2026-09-28',
          url: 'https://www.gob.mx/afac',
        },
      },
      geometry: { type: 'Polygon', coordinates: [circleRing(lon, lat, radiusM, isHeli ? 20 : 32)] },
    });

    if (isHeli) afacHeliCount++;
    else afacAdCount++;
  }

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'MX',
      authority: 'SICT-AFAC / SENEAM',
      airac: '2026-09-28',
      url: 'https://www.gob.mx/afac',
      section: 'NOM-107-SCT3-2019 (AD 2 + AFAC Vigentes)',
      zones: features.length,
    },
    features,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'mx-ad.geojson'), JSON.stringify(out));
  console.log(`[MX AD] ${mainAirports.length} aeropuertos AD2 (+anillos 18.5km), ${afacAdCount} aeródromos vigentes, ${afacHeliCount} helipuertos vigentes -> ${features.length} zonas`);
}

// ─── 3. CONANP Áreas Naturales Protegidas 2024 (20 MB → ~1 MB) ───────────────
function buildProtectedAreas() {
  const raw = JSON.parse(fs.readFileSync(path.join(RAW_MX, 'conanp-anp-federales_2024.geojson'), 'utf-8'));
  const features = [];

  for (const f of raw.features ?? []) {
    const g = f.geometry;
    if (!g) continue;
    const p = f.properties ?? {};
    const nombre = String(p.NOMBRE || 'Área Natural Protegida').trim();
    const cat = String(p.CAT_MANEJO || 'ANP').trim();
    const estados = String(p.ESTADOS || '').trim();

    let polygons = [];
    if (g.type === 'Polygon') {
      const s = simplifyRing(g.coordinates[0], 0.004);
      if (s) polygons.push([s]);
    } else if (g.type === 'MultiPolygon') {
      for (const poly of g.coordinates) {
        const s = simplifyRing(poly[0], 0.004);
        if (s) polygons.push([s]);
      }
    }
    if (!polygons.length) continue;

    // Limit extreme multi-island polygons to largest 8 rings by vertex count to stay lightweight
    if (polygons.length > 8) {
      polygons.sort((a, b) => b[0].length - a[0].length);
      polygons = polygons.slice(0, 8);
    }

    const geometry = polygons.length === 1
      ? { type: 'Polygon', coordinates: polygons[0] }
      : { type: 'MultiPolygon', coordinates: polygons };

    features.push({
      type: 'Feature',
      properties: {
        name: `ANP ${nombre} (${cat})${estados ? ` · ${estados}` : ''}`,
        type: 134,
        country: 'MX',
        aip: {
          id: `CONANP-${f.id || features.length + 1}`,
          upper: '',
          lower: 'GND',
          remarks: `Área Natural Protegida federal (${cat} · CONANP 2024). Verifica permiso previo para operar drones.`,
          authority: 'CONANP México',
          airac: '2024-09-26',
          url: 'https://sig.conanp.gob.mx/',
        },
      },
      geometry,
    });
  }

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'MX',
      authority: 'CONANP',
      airac: '2024-09-26',
      url: 'https://sig.conanp.gob.mx/',
      section: 'ANP Federales 2024',
      zones: features.length,
    },
    features,
  };
  const outPath = path.join(OUT_DIR, 'mx-pa.geojson');
  fs.writeFileSync(outPath, JSON.stringify(out));
  const kb = Math.round(fs.statSync(outPath).size / 1024);
  console.log(`[MX PA] ${features.length} Áreas Naturales Protegidas -> ${kb} KB`);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
buildEnr51();
buildAerodromes();
buildProtectedAreas();

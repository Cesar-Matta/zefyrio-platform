// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Generador de zonas oficiales de Brasil (DECEA + ANAC + CNUC)
//
// Lee las fuentes oficiales locales en scripts/aip/sources/br/raw/ y genera:
//   1. public/data/aip/br.geojson     (DECEA eAIP ENR 5.1: SBP, SBR, SBD)
//   2. public/data/aip/br-ad.geojson  (ANAC públicos, privados y helipontos · ICA 100-40/2026)
//   3. public/data/aip/br-pa.geojson  (CNUC/MMA 2025 Protección Integral · CC-BY)
//
// Uso: node scripts/aip/build-br-zones.mjs
// ═══════════════════════════════════════════════════════════════════
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const RAW_DIR = path.join(process.cwd(), 'scripts', 'aip', 'sources', 'br', 'raw');
const OUT_DIR = path.join(process.cwd(), 'public', 'data', 'aip');
fs.mkdirSync(OUT_DIR, { recursive: true });

const round4 = (n) => Math.round(n * 10000) / 10000;

/** Circle polygon (lon, lat) in WGS84. */
function makeCircle(lat, lon, radiusM, sides = 16) {
  const latRad = (lat * Math.PI) / 180;
  const dLat = radiusM / 111320;
  const dLon = radiusM / (111320 * Math.max(0.15, Math.cos(latRad)));
  const ring = [];
  for (let i = 0; i < sides; i++) {
    const a = (2 * Math.PI * i) / sides;
    ring.push([round4(lon + dLon * Math.cos(a)), round4(lat + dLat * Math.sin(a))]);
  }
  ring.push(ring[0]);
  return [ring];
}

/** Donut ring polygon (outer CCW + inner CW) for ZEA caution ring. */
function makeDonut(lat, lon, innerM, outerM, sides = 20) {
  const outer = makeCircle(lat, lon, outerM, sides)[0];
  const inner = makeCircle(lat, lon, innerM, sides)[0].reverse();
  return [outer, inner];
}

/** Parse DMS like 013419S or 0484355W or 13°51'59"S or 045°09'51"W */
function parseDmsToken(str) {
  if (!str) return null;
  const s = str.trim().replace(/,/g, '.');
  // Compact: DDMMSS[NS] or DDDMMSS[EW] (optionally with decimals on seconds)
  let m = s.match(/^(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)([NSEW])$/i);
  if (!m) {
    // Symbols: 13°51'59"S or 13°51'59,4"S
    m = s.match(/^(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(\d{1,2}(?:\.\d+)?)\s*["”″]?\s*([NSEW])$/i);
  }
  if (!m) return null;
  const deg = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const hemi = m[4].toUpperCase();
  let val = deg + min / 60 + sec / 3600;
  if (hemi === 'S' || hemi === 'W') val = -val;
  return Number.isFinite(val) ? val : null;
}

/** Parse numeric coordinate with comma or dot decimal */
function parseNumCoord(str) {
  if (!str) return null;
  const v = Number(str.trim().replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

function stripTags(html) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Sample a circular arc between two points around a center. */
function sampleArc(cLat, cLon, p1Lat, p1Lon, p2Lat, p2Lon, clockwise, steps = 10) {
  const cosLat = Math.max(0.15, Math.cos((cLat * Math.PI) / 180));
  const a1 = Math.atan2(p1Lat - cLat, (p1Lon - cLon) * cosLat);
  const a2 = Math.atan2(p2Lat - cLat, (p2Lon - cLon) * cosLat);
  const r1 = Math.hypot(p1Lat - cLat, (p1Lon - cLon) * cosLat);
  const r2 = Math.hypot(p2Lat - cLat, (p2Lon - cLon) * cosLat);
  const r = (r1 + r2) / 2;
  let delta = a2 - a1;
  if (clockwise) {
    if (delta >= 0) delta -= 2 * Math.PI;
  } else {
    if (delta <= 0) delta += 2 * Math.PI;
  }
  const pts = [];
  for (let i = 1; i < steps; i++) {
    const a = a1 + (delta * i) / steps;
    pts.push([round4(cLon + (r * Math.cos(a)) / cosLat), round4(cLat + r * Math.sin(a))]);
  }
  return pts;
}

// ─── 1. DECEA eAIP ENR 5.1 (br.geojson) ─────────────────────────────
function buildEnr51() {
  const htmlPath = path.join(RAW_DIR, 'br-enr-5.1_AMDT23-2026_2026-11-26.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  const features = [];
  const seen = new Set();

  // Split by main table rows that contain SBP / SBR / SBD designators
  const rowRegex = /<tr\b[^>]*>[\s\S]*?<\/tr>/gi;
  let m;
  while ((m = rowRegex.exec(html)) !== null) {
    const rowHtml = m[0];
    // Extract top-level <td> blocks (ignore nested IndSubTable rows by checking for SBP/SBR/SBD in strong)
    const idMatch = rowHtml.match(/<strong[^>]*>[\s\S]*?\b(SB[PRD]\d+[A-Z]?)\b([^<]*)<\/span>/i);
    if (!idMatch) continue;

    const code = idMatch[1].toUpperCase();
    if (seen.has(code)) continue;
    const rawName = stripTags(idMatch[2] || '').trim();
    const fullName = rawName ? `${code} ${rawName}` : code;

    const kind = code.startsWith('SBP') ? 3 : code.startsWith('SBD') ? 2 : 1;
    const kindLabel = kind === 3 ? 'Zona prohibida (SBP)' : kind === 2 ? 'Zona peligrosa (SBD)' : 'Zona restringida (SBR)';

    const text = stripTags(rowHtml);

    // Extract vertical limits (e.g. "FL150", "5500 FT AMSL", "UNL", "GND", "MSL")
    const altMatches = text.match(/\b(UNL|FL\s*\d{2,3}|\d{3,5}\s*FT\s*(?:AMSL|AGL|MSL)?|GND|SFC|MSL)\b/gi) || [];
    const upper = altMatches[0] ? altMatches[0].toUpperCase() : '';
    const lower = altMatches[1] ? altMatches[1].toUpperCase() : 'GND';

    let geometry = null;

    // Case A: Circular area
    const circMatch = text.match(
      /(\d{6}(?:\.\d+)?[NS])\s+(\d{7}(?:\.\d+)?[EW])[\s\S]{0,80}?(\d+(?:[.,]\d+)?)\s*(NM|KM|M)\s*radius/i
    ) || text.match(
      /centered on\s+(\d{6}(?:\.\d+)?[NS])\s+(\d{7}(?:\.\d+)?[EW])[\s\S]{0,80}?(\d+(?:[.,]\d+)?)\s*(NM|KM|M)/i
    );
    if (circMatch) {
      const lat = parseDmsToken(circMatch[1]);
      const lon = parseDmsToken(circMatch[2]);
      const rVal = Number(circMatch[3].replace(',', '.'));
      const unit = circMatch[4].toUpperCase();
      const radiusM = unit === 'NM' ? rVal * 1852 : unit === 'KM' ? rVal * 1000 : rVal;
      if (lat !== null && lon !== null && Number.isFinite(radiusM) && radiusM > 0) {
        geometry = { type: 'Polygon', coordinates: makeCircle(lat, lon, Math.max(radiusM, 150), 20) };
      }
    }

    // Case B: Polygon (with optional clockwise / counter-clockwise arcs)
    if (!geometry) {
      // Find all coordinate pairs in the geometry text (before vertical limit table)
      const geomEnd = rowHtml.indexOf('IndSubTable');
      const geomText = stripTags(geomEnd > 0 ? rowHtml.slice(0, geomEnd) : rowHtml);

      // Parse tokens: either coord pair or arc directive
      const coordRe = /(\d{6}(?:\.\d+)?[NS])\s+(\d{7}(?:\.\d+)?[EW])/gi;
      const coords = [];
      let cm;
      while ((cm = coordRe.exec(geomText)) !== null) {
        const lat = parseDmsToken(cm[1]);
        const lon = parseDmsToken(cm[2]);
        if (lat !== null && lon !== null) {
          coords.push({ lat, lon, index: cm.index, end: cm.index + cm[0].length });
        }
      }

      // Detect arc center points: "centred on <lat lon> to <lat lon>"
      const ring = [];
      for (let i = 0; i < coords.length; i++) {
        const cur = coords[i];
        const prevSlice = i > 0 ? geomText.slice(coords[i - 1].end, cur.index) : '';
        if (/centred on|centro em/i.test(prevSlice) && i > 0 && i + 1 < coords.length) {
          // cur is the arc center; coords[i-1] is arc start, coords[i+1] is arc end
          const cw = !/counter\s*-?\s*clockwise|anti-horário/i.test(prevSlice);
          const arcPts = sampleArc(cur.lat, cur.lon, coords[i - 1].lat, coords[i - 1].lon, coords[i + 1].lat, coords[i + 1].lon, cw, 10);
          ring.push(...arcPts);
          continue;
        }
        ring.push([round4(cur.lon), round4(cur.lat)]);
      }

      if (ring.length >= 3) {
        const first = ring[0];
        const last = ring[ring.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
        geometry = { type: 'Polygon', coordinates: [ring] };
      }
    }

    if (!geometry) continue;
    seen.add(code);
    features.push({
      type: 'Feature',
      properties: {
        name: fullName,
        type: kind,
        country: 'BR',
        aip: {
          id: code,
          upper,
          lower,
          remarks: `${kindLabel} · DECEA eAIP Brasil ENR 5.1 (AMDT 23/2026)`,
          authority: 'DECEA Brasil',
          airac: '2026-11-26',
          url: 'https://aisweb.decea.mil.br/eaip/',
        },
      },
      geometry,
    });
  }

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'BR',
      authority: 'DECEA Brasil (eAIP ENR 5.1)',
      airac: '2026-11-26',
      url: 'https://aisweb.decea.mil.br/eaip/',
    },
    features,
  };
  const outPath = path.join(OUT_DIR, 'br.geojson');
  fs.writeFileSync(outPath, JSON.stringify(out));
  console.log(`br.geojson: ${features.length} zones (${(fs.statSync(outPath).size / 1024).toFixed(0)} KB)`);
}

// ─── 2. ANAC Aerodromes & Heliports (br-ad.geojson · ICA 100-40/2026) ─
function buildAerodromes() {
  const features = [];
  const publicPins = [];
  const seenPublic = new Set();

  // 2a. Public aerodromes (Cadastrado)
  const pubLines = fs.readFileSync(path.join(RAW_DIR, 'anac-publicos_2026-12-15.csv'), 'latin1').split(/\r?\n/);
  let pubCount = 0;
  for (let i = 2; i < pubLines.length; i++) {
    const cols = pubLines[i].split(';');
    if (cols.length < 15) continue;
    const situacao = (cols[14] || '').trim().toLowerCase();
    if (situacao.includes('interditado')) continue;
    const icao = (cols[0] || '').trim().toUpperCase();
    const name = (cols[2] || icao).trim();
    const city = (cols[3] || '').trim();
    const uf = (cols[4] || '').trim();
    const lat = parseNumCoord(cols[7]) ?? parseDmsToken(cols[9]);
    const lon = parseNumCoord(cols[8]) ?? parseDmsToken(cols[10]);
    if (!icao || lat === null || lon === null) continue;
    seenPublic.add(icao);
    pubCount++;
    publicPins.push({ icao, name: `${name}${city ? ` (${city})` : ''}`, lat: round4(lat), lon: round4(lon) });

    const label = `${icao} · ${name}${city ? ` (${city})` : ''}`;
    // Sector A: 0 – 1,740 m (0 ft prohibited without SARPAS)
    features.push({
      type: 'Feature',
      properties: {
        name: `${label} · ZEA 1.74 km`,
        type: 130,
        country: 'BR',
        aip: {
          id: icao,
          upper: '',
          lower: 'GND',
          remarks: `No vuelo drones 0–1,740 m sin autorización SARPAS (DECEA ICA 100-40/2026 · ANAC ${uf})`,
          authority: 'ANAC / DECEA Brasil',
          airac: '2026-12-15',
          url: 'https://sistemas.anac.gov.br/dadosabertos/Aerodromos/',
        },
      },
      geometry: { type: 'Polygon', coordinates: makeCircle(lat, lon, 1740, 16) },
    });

    // Sectors B–E caution ring: 1,740 m – 3,570 m (height limit 100–300 ft AGL / SARPAS)
    features.push({
      type: 'Feature',
      properties: {
        name: `${label} · ZEA 1.74–3.57 km (100–300 ft)`,
        type: 134,
        country: 'BR',
        aip: {
          id: `${icao}-ZEA`,
          upper: '300 FT AGL',
          lower: 'GND',
          remarks: 'Zona de aproximación escalonada ZEA (100–300 ft AGL máx., requiere solicitud SARPAS · ICA 100-40/2026)',
          authority: 'ANAC / DECEA Brasil',
          airac: '2026-12-15',
          url: 'https://publicacoes.decea.mil.br/publicacao/ica-100-40',
        },
      },
      geometry: { type: 'Polygon', coordinates: makeDonut(lat, lon, 1740, 3570, 18) },
    });
  }

  // 2b. Private aerodromes
  const privLines = fs.readFileSync(path.join(RAW_DIR, 'anac-privados_2026-12-15.csv'), 'latin1').split(/\r?\n/);
  let privCount = 0;
  for (let i = 2; i < privLines.length; i++) {
    const cols = privLines[i].split(';');
    if (cols.length < 7) continue;
    const icao = (cols[0] || '').trim().toUpperCase();
    if (!icao || seenPublic.has(icao)) continue;
    const name = (cols[2] || icao).trim();
    const city = (cols[3] || '').trim();
    const lon = parseDmsToken(cols[5]) ?? parseNumCoord(cols[5]);
    const lat = parseDmsToken(cols[6]) ?? parseNumCoord(cols[6]);
    if (lat === null || lon === null) continue;
    privCount++;
    features.push({
      type: 'Feature',
      properties: {
        name: `${icao} · ${name}${city ? ` (${city})` : ''}`,
        type: 131,
        country: 'BR',
        aip: {
          id: icao,
          upper: '',
          lower: 'GND',
          remarks: 'Aeródromo privado ANAC · ZEA 1,740 m (0 ft sin autorización SARPAS · ICA 100-40/2026)',
          authority: 'ANAC / DECEA Brasil',
          airac: '2026-12-15',
          url: 'https://sistemas.anac.gov.br/dadosabertos/Aerodromos/',
        },
      },
      geometry: { type: 'Polygon', coordinates: makeCircle(lat, lon, 1740, 12) },
    });
  }

  // 2c. Heliports (ZEH Sector A: 1,130 m VFR / 1,740 m IFR)
  const helLines = fs.readFileSync(path.join(RAW_DIR, 'anac-helipontos_2026-12-15.csv'), 'latin1').split(/\r?\n/);
  let helCount = 0;
  for (let i = 2; i < helLines.length; i++) {
    const cols = helLines[i].split(';');
    if (cols.length < 10) continue;
    const icao = (cols[0] || '').trim().toUpperCase();
    const name = (cols[2] || icao).trim();
    const city = (cols[3] || '').trim();
    const lat = parseNumCoord(cols[6]) ?? parseDmsToken(cols[8]);
    const lon = parseNumCoord(cols[7]) ?? parseDmsToken(cols[9]);
    if (!icao || lat === null || lon === null) continue;
    helCount++;
    features.push({
      type: 'Feature',
      properties: {
        name: `Heliponto ${icao} · ${name}${city ? ` (${city})` : ''}`,
        type: 132,
        country: 'BR',
        aip: {
          id: icao,
          upper: '',
          lower: 'GND',
          remarks: 'Heliponto ANAC · ZEH 1,130 m VFR / 1,740 m IFR sin autorización SARPAS (ICA 100-40/2026)',
          authority: 'ANAC / DECEA Brasil',
          airac: '2026-12-15',
          url: 'https://sistemas.anac.gov.br/dadosabertos/Aerodromos/',
        },
      },
      geometry: { type: 'Polygon', coordinates: makeCircle(lat, lon, 1130, 12) },
    });
  }

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'BR',
      authority: 'ANAC / DECEA Brasil (ICA 100-40/2026)',
      airac: '2026-12-15',
      url: 'https://sistemas.anac.gov.br/dadosabertos/Aerodromos/',
    },
    features,
  };
  const outPath = path.join(OUT_DIR, 'br-ad.geojson');
  fs.writeFileSync(outPath, JSON.stringify(out));
  const pinsPath = path.join(OUT_DIR, 'br-airports.json');
  fs.writeFileSync(pinsPath, JSON.stringify(publicPins));
  console.log(
    `br-ad.geojson: ${features.length} features (${pubCount} pub + ${pubCount} rings + ${privCount} priv + ${helCount} hel) (${(fs.statSync(outPath).size / 1024).toFixed(0)} KB) | br-airports.json: ${publicPins.length} pins (${(fs.statSync(pinsPath).size / 1024).toFixed(0)} KB)`
  );
}

// ─── 3. CNUC/MMA Protected Areas — Proteção Integral (br-pa.geojson) ─
function simplifyRing(ring, maxPts = 28) {
  if (ring.length <= maxPts) return ring.map(([x, y]) => [round4(x), round4(y)]);
  const step = Math.ceil((ring.length - 1) / (maxPts - 1));
  const out = [];
  for (let i = 0; i < ring.length - 1; i += step) {
    out.push([round4(ring[i][0]), round4(ring[i][1])]);
  }
  out.push(out[0]);
  return out;
}

function buildProtectedAreas() {
  const zipPath = path.join(RAW_DIR, 'shp_cnuc_2025_08.zip');
  const tmpDir = path.join(RAW_DIR, 'cnuc_tmp');
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    execSync(
      `powershell -NoProfile -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${tmpDir}' -Force"`,
      { stdio: 'pipe' }
    );

    const dbfBuf = fs.readFileSync(path.join(tmpDir, 'cnuc_2025_08.dbf'));
    const shpBuf = fs.readFileSync(path.join(tmpDir, 'cnuc_2025_08.shp'));

    // Parse DBF header
    const numRecords = dbfBuf.readUInt32LE(4);
    const headerLen = dbfBuf.readUInt16LE(8);
    const recordLen = dbfBuf.readUInt16LE(10);
    const fields = [];
    let offset = 32;
    while (offset < headerLen && dbfBuf[offset] !== 0x0d) {
      const name = dbfBuf.toString('ascii', offset, offset + 11).replace(/\0/g, '').trim();
      const len = dbfBuf[offset + 16];
      fields.push({ name, len });
      offset += 32;
    }

    const readDbfRow = (idx) => {
      let pos = headerLen + idx * recordLen + 1;
      const row = {};
      for (const f of fields) {
        row[f.name] = dbfBuf.toString('utf8', pos, pos + f.len).trim();
        pos += f.len;
      }
      return row;
    };

    // Parse SHP records
    const features = [];
    let shpPos = 100;
    let recIdx = 0;
    while (shpPos < shpBuf.length && recIdx < numRecords) {
      const contentWords = shpBuf.readInt32BE(shpPos + 4);
      const contentStart = shpPos + 8;
      const contentEnd = contentStart + contentWords * 2;
      const shapeType = shpBuf.readInt32LE(contentStart);

      const attrs = readDbfRow(recIdx);
      recIdx++;
      shpPos = contentEnd;

      // Filter to Proteção Integral (Parques Nacionais, REBIO, ESEC, MONA, REVIS)
      const grupo = (attrs.grupo || attrs.GRUPO || '').toLowerCase();
      if (!grupo.includes('integral')) continue;
      if (shapeType !== 5 && shapeType !== 15 && shapeType !== 25) continue;

      const numParts = shpBuf.readInt32LE(contentStart + 36);
      const numPoints = shpBuf.readInt32LE(contentStart + 40);
      if (numParts <= 0 || numPoints < 3) continue;

      const parts = [];
      for (let p = 0; p < numParts; p++) {
        parts.push(shpBuf.readInt32LE(contentStart + 44 + p * 4));
      }
      const ptsStart = contentStart + 44 + numParts * 4;

      // Keep the largest ring (main perimeter) simplified to <= 26 vertices for fast map rendering
      let bestRing = null;
      for (let p = 0; p < numParts; p++) {
        const start = parts[p];
        const end = p + 1 < numParts ? parts[p + 1] : numPoints;
        if (end - start < 4) continue;
        if (!bestRing || end - start > bestRing.end - bestRing.start) {
          bestRing = { start, end };
        }
      }
      if (!bestRing) continue;

      const rawRing = [];
      for (let i = bestRing.start; i < bestRing.end; i++) {
        const x = shpBuf.readDoubleLE(ptsStart + i * 16);
        const y = shpBuf.readDoubleLE(ptsStart + i * 16 + 8);
        rawRing.push([x, y]);
      }
      const ring = simplifyRing(rawRing, 24);
      if (ring.length < 4) continue;

      const nome = attrs.nome_uc || attrs.NOME_UC || 'Unidade de Conservação';
      const cat = attrs.sigla_cate || attrs.SIGLA_CATE || attrs.categoria || '';
      const uf = attrs.uf || attrs.UF || '';
      const isStrictBio = /^(REBIO|ESEC)$/i.test(cat);

      features.push({
        type: 'Feature',
        properties: {
          name: `${nome}${cat ? ` (${cat})` : ''}${uf ? ` · ${uf}` : ''}`,
          type: isStrictBio ? 133 : 134,
          country: 'BR',
          aip: {
            id: attrs.cd_cnuc || `CNUC-${recIdx}`,
            upper: '',
            lower: 'GND',
            remarks: `Unidade de Conservação de Proteção Integral (${cat || 'CNUC/MMA 2025'}). Requiere autorización del órgano ambiental (ICMBio / estatal).`,
            authority: 'CNUC / MMA Brasil (CC-BY)',
            airac: '2025-08-01',
            url: 'https://dados.mma.gov.br/dataset/unidadesdeconservacao',
          },
        },
        geometry: { type: 'Polygon', coordinates: [ring] },
      });
    }

    const out = {
      type: 'FeatureCollection',
      metadata: {
        country: 'BR',
        authority: 'CNUC / MMA Brasil (CC-BY)',
        airac: '2025-08-01',
        url: 'https://dados.mma.gov.br/dataset/unidadesdeconservacao',
      },
      features,
    };
    const outPath = path.join(OUT_DIR, 'br-pa.geojson');
    fs.writeFileSync(outPath, JSON.stringify(out));
    console.log(`br-pa.geojson: ${features.length} Proteção Integral UCs (${(fs.statSync(outPath).size / 1024).toFixed(0)} KB)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

buildEnr51();
buildAerodromes();
buildProtectedAreas();

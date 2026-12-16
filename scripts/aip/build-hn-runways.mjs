#!/usr/bin/env node
// Generates public/data/aip/hn-runways.geojson with authentic runway-aligned
// approach/departure "bow-tie" corridors for Honduras from OurAirports (Public Domain).
import fs from 'node:fs/promises';
import path from 'node:path';

const AIRPORTS_URL = 'https://davidmegginson.github.io/ourairports-data/airports.csv';
const RUNWAYS_URL = 'https://davidmegginson.github.io/ourairports-data/runways.csv';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const R_EARTH_M = 6_371_000;

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = parseCsvLine(line);
    const obj = {};
    for (let i = 0; i < headers.length; i++) obj[headers[i]] = vals[i] ?? '';
    return obj;
  });
}

function bearingDeg(lat1, lon1, lat2, lon2) {
  const p1 = lat1 * DEG, p2 = lat2 * DEG;
  const dl = (lon2 - lon1) * DEG;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) * RAD + 360) % 360;
}

function destPoint(lat, lon, brgDeg, distM) {
  const d = distM / R_EARTH_M;
  const b = brgDeg * DEG;
  const p1 = lat * DEG;
  const l1 = lon * DEG;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [Number((l2 * RAD).toFixed(6)), Number((p2 * RAD).toFixed(6))];
}

function circleRing(lat, lon, radiusM, steps = 28) {
  const ring = [];
  for (let i = 0; i <= steps; i++) {
    ring.push(destPoint(lat, lon, (i * 360) / steps, radiusM));
  }
  return ring;
}

function buildApproachCone(thrLat, thrLon, outBrgDeg, innerDistM, outerDistM, innerHalfW, outerHalfW) {
  const [c1Lon, c1Lat] = destPoint(thrLat, thrLon, outBrgDeg, innerDistM);
  const [c2Lon, c2Lat] = destPoint(thrLat, thrLon, outBrgDeg, outerDistM);
  const left = (outBrgDeg + 270) % 360;
  const right = (outBrgDeg + 90) % 360;
  const p1 = destPoint(c1Lat, c1Lon, left, innerHalfW);
  const p2 = destPoint(c2Lat, c2Lon, left, outerHalfW);
  const p3 = destPoint(c2Lat, c2Lon, right, outerHalfW);
  const p4 = destPoint(c1Lat, c1Lon, right, innerHalfW);
  return [p1, p2, p3, p4, p1];
}

async function main() {
  const [apRes, rwRes] = await Promise.all([fetch(AIRPORTS_URL), fetch(RUNWAYS_URL)]);
  if (!apRes.ok || !rwRes.ok) throw new Error(`Download failed: ${apRes.status} / ${rwRes.status}`);
  const airports = parseCsv(await apRes.text()).filter(
    (a) => a.iso_country === 'HN' && a.type !== 'closed' && a.type !== 'heliport',
  );
  const apByIdent = new Map(airports.map((a) => [a.ident, a]));
  const runways = parseCsv(await rwRes.text()).filter(
    (r) => apByIdent.has(r.airport_ident) && r.closed !== '1',
  );

  const features = [];
  let countAirports = 0;
  const seenAirports = new Set();

  for (const r of runways) {
    const ap = apByIdent.get(r.airport_ident);
    if (!ap) continue;
    const leLat = parseFloat(r.le_latitude_deg);
    const leLon = parseFloat(r.le_longitude_deg);
    const heLat = parseFloat(r.he_latitude_deg);
    const heLon = parseFloat(r.he_longitude_deg);
    const lenFt = parseFloat(r.length_ft) || 0;

    // Require both threshold coordinates or fall back to airport center + heading
    let lat1 = leLat, lon1 = leLon, lat2 = heLat, lon2 = heLon;
    if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) {
      const cLat = parseFloat(ap.latitude_deg);
      const cLon = parseFloat(ap.longitude_deg);
      const hdg = parseFloat(r.le_heading_degT);
      if (!Number.isFinite(cLat) || !Number.isFinite(cLon) || !Number.isFinite(hdg)) continue;
      const halfLenM = Math.max(400, (lenFt * 0.3048) / 2);
      const [pLon1, pLat1] = destPoint(cLat, cLon, (hdg + 180) % 360, halfLenM);
      const [pLon2, pLat2] = destPoint(cLat, cLon, hdg, halfLenM);
      lat1 = pLat1; lon1 = pLon1; lat2 = pLat2; lon2 = pLon2;
    }

    const isMajor = ap.type === 'large_airport' || ap.type === 'medium_airport' || lenFt >= 4500;
    const coreRadiusM = isMajor ? 2200 : 1200;
    const coneInnerM = isMajor ? 600 : 300;
    const coneOuterM = isMajor ? 7500 : 4000;
    const innerHalfW = isMajor ? 700 : 420;
    const outerHalfW = isMajor ? 1650 : 950;

    const brg12 = bearingDeg(lat1, lon1, lat2, lon2);
    const brg21 = (brg12 + 180) % 360;
    const midLat = (lat1 + lat2) / 2;
    const midLon = (lon1 + lon2) / 2;
    const rwyLabel = [r.le_ident, r.he_ident].filter(Boolean).join('/') || 'RWY';
    const lenM = lenFt > 0 ? Math.round(lenFt * 0.3048) : null;
    const apName = ap.name.replace(/\s+/g, ' ').trim();

    if (!seenAirports.has(ap.ident)) {
      seenAirports.add(ap.ident);
      countAirports++;
      // Central runway safety circle (orange core, like DJI Authorization/Warning core)
      features.push({
        type: 'Feature',
        properties: {
          _id: `hn-rwy-core-${ap.ident}`,
          name: `${ap.ident} · ${apName} (Núcleo de pista ${rwyLabel})`,
          type: 'RWY_CORE',
          country: 'HN',
          aip: {
            id: ap.ident,
            lower: 'GND',
            upper: isMajor ? '1,500 ft AGL' : '1,000 ft AGL',
            remarks: `Núcleo de seguridad de pista ${rwyLabel}${lenM ? ` (${lenM} m)` : ''}. Zona crítica de despegue y aterrizaje.`,
            authority: 'AHAC Honduras · OurAirports (Pistas)',
          },
        },
        geometry: {
          type: 'Polygon',
          coordinates: [circleRing(midLat, midLon, coreRadiusM)],
        },
      });
    }

    // Two approach/departure bow-tie cones aligned with the runway axis
    const coneA = buildApproachCone(lat1, lon1, brg21, coneInnerM, coneOuterM, innerHalfW, outerHalfW);
    const coneB = buildApproachCone(lat2, lon2, brg12, coneInnerM, coneOuterM, innerHalfW, outerHalfW);

    features.push({
      type: 'Feature',
      properties: {
        _id: `hn-rwy-cone-${ap.ident}-${rwyLabel}-a`,
        name: `${ap.ident} · ${apName} · Aproximación pista ${r.le_ident || rwyLabel}`,
        type: 'RWY_CONE',
        country: 'HN',
        aip: {
          id: `${ap.ident}-${r.le_ident || 'A'}`,
          lower: 'GND',
          upper: isMajor ? '1,500 ft AGL' : '1,000 ft AGL',
          remarks: `Corredor de aproximación/despegue alineado a pista ${rwyLabel} (rumbo ${Math.round(brg21)}° · ${(coneOuterM / 1000).toFixed(1)} km). Evite operar drones en la trayectoria de aeronaves.`,
          authority: 'AHAC Honduras · OurAirports (Pistas)',
        },
      },
      geometry: { type: 'Polygon', coordinates: [coneA] },
    });

    features.push({
      type: 'Feature',
      properties: {
        _id: `hn-rwy-cone-${ap.ident}-${rwyLabel}-b`,
        name: `${ap.ident} · ${apName} · Aproximación pista ${r.he_ident || rwyLabel}`,
        type: 'RWY_CONE',
        country: 'HN',
        aip: {
          id: `${ap.ident}-${r.he_ident || 'B'}`,
          lower: 'GND',
          upper: isMajor ? '1,500 ft AGL' : '1,000 ft AGL',
          remarks: `Corredor de aproximación/despegue alineado a pista ${rwyLabel} (rumbo ${Math.round(brg12)}° · ${(coneOuterM / 1000).toFixed(1)} km). Evite operar drones en la trayectoria de aeronaves.`,
          authority: 'AHAC Honduras · OurAirports (Pistas)',
        },
      },
      geometry: { type: 'Polygon', coordinates: [coneB] },
    });
  }

  const outPath = path.join(process.cwd(), 'public', 'data', 'aip', 'hn-runways.geojson');
  await fs.writeFile(outPath, JSON.stringify({ type: 'FeatureCollection', features }), 'utf8');
  console.log(`Generated ${outPath}: ${countAirports} Honduras airports, ${features.length} corridor polygons.`);
}

main().catch((err) => { console.error(err); process.exit(1); });

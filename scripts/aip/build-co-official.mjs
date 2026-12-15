// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Build official Colombia layers from Aerocivil ArcGIS REST
//
// Sources (official Aerocivil public FeatureServers from CAPAS_EXTRA.md):
//   - VOR/FeatureServer/0 (51) + ILS/FeatureServer/0 (49) + RADARES/FeatureServer/0 (16)
//     → public/data/aip/co-navaids.geojson (replaces non-commercial OpenAIP navaids!)
//   - parques_nacionales_naturales_de_colombia/0 (58) + RUNAP (1,837)
//     → public/data/aip/co-pa.geojson (Colombia official Protected Areas!)
// ═══════════════════════════════════════════════════════════════════
import fs from 'fs';
import path from 'path';

const BASE = 'https://services7.arcgis.com/oJtolNh5k8HxCVtB/arcgis/rest/services';
const OUT = path.join(process.cwd(), 'public', 'data', 'aip');
fs.mkdirSync(OUT, { recursive: true });

const round4 = (n) => Math.round(n * 10000) / 10000;
function simplifyRing(ring, minStep = 0.002) {
  if (!Array.isArray(ring) || ring.length < 4) return ring;
  const out = [[round4(ring[0][0]), round4(ring[0][1])]];
  for (let i = 1; i < ring.length - 1; i++) {
    const [x, y] = ring[i];
    const [px, py] = out[out.length - 1];
    if (Math.abs(x - px) >= minStep || Math.abs(y - py) >= minStep) {
      out.push([round4(x), round4(y)]);
    }
  }
  out.push(out[0]);
  return out.length >= 4 ? out : ring.map(([x, y]) => [round4(x), round4(y)]);
}
function simplifyGeom(geom, minStep = 0.002) {
  if (!geom) return null;
  if (geom.type === 'Polygon') {
    return { type: 'Polygon', coordinates: geom.coordinates.map((r) => simplifyRing(r, minStep)) };
  }
  if (geom.type === 'MultiPolygon') {
    return { type: 'MultiPolygon', coordinates: geom.coordinates.map((p) => p.map((r) => simplifyRing(r, minStep))) };
  }
  return geom;
}

async function fetchArcGisAll(servicePath, extraParams = '') {
  const all = [];
  let offset = 0;
  const pageSize = 500;
  while (offset < 5000) {
    const url = `${BASE}/${servicePath}/query?where=1%3D1&outFields=*&outSR=4326&f=geojson&resultOffset=${offset}&resultRecordCount=${pageSize}${extraParams}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Zefyrio/1.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} on ${servicePath}`);
    const data = await res.json();
    const feats = Array.isArray(data.features) ? data.features : [];
    all.push(...feats);
    if (feats.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

// 1. Colombia Navaids (VOR + ILS + RADARES)
const coNavaids = [];
const navSources = [
  { service: 'VOR/FeatureServer/0', typeCode: 3, fallbackLabel: 'VOR' },
  { service: 'ILS/FeatureServer/0', typeCode: 0, fallbackLabel: 'ILS' },
  { service: 'RADARES/FeatureServer/0', typeCode: 0, fallbackLabel: 'Radar' },
];
for (const src of navSources) {
  try {
    const feats = await fetchArcGisAll(src.service);
    for (const f of feats) {
      const p = f.properties ?? {};
      const coords = f.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const lon = round4(Number(coords[0]));
      const lat = round4(Number(coords[1]));
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
      const ident = String(p.IDENTIFICADOR || p.IDENT || p.CODIGO || p.SIGLA || '').trim();
      const name = String(p.NOMBRE || p.ESTACION || p.AEROPUERTO || p.DESCRIPCION || ident || src.fallbackLabel).trim();
      const freqRaw = Number(p.FRECUENCIA || p.FREQ || p.MHZ);
      const elevRaw = Number(p.ELEVACION || p.ALTITUD || p.ELEV);
      coNavaids.push({
        type: 'Feature',
        properties: {
          _id: `co-ac-${src.fallbackLabel.toLowerCase()}-${p.OBJECTID ?? p.FID ?? coNavaids.length}`,
          name: `${src.fallbackLabel} ${name}`.trim(),
          identifier: ident || undefined,
          type: src.typeCode,
          ...(Number.isFinite(freqRaw) && freqRaw > 0 ? { frequency: { value: freqRaw, unit: 2 } } : {}),
          ...(Number.isFinite(elevRaw) ? { elevation: { value: Math.round(elevRaw) } } : {}),
        },
        geometry: { type: 'Point', coordinates: [lon, lat] },
      });
    }
    console.log(`CO ${src.service}: ${feats.length} features`);
  } catch (err) {
    console.warn(`WARN ${src.service}:`, err.message);
  }
}
fs.writeFileSync(path.join(OUT, 'co-navaids.geojson'), JSON.stringify({ type: 'FeatureCollection', features: coNavaids }));
console.log(`co-navaids.geojson: ${coNavaids.length} features (${Math.round(fs.statSync(path.join(OUT, 'co-navaids.geojson')).size / 1024)} KB)`);

// 2. Colombia Protected Areas (Parques Nacionales Naturales + RUNAP)
const coPa = [];
const paSeen = new Set();
const paSources = [
  { service: 'parques_nacionales_naturales_de_colombia/FeatureServer/0', kindCode: 133, label: 'PARQUE NACIONAL NATURAL' },
  { service: `${encodeURIComponent('Registro_único_Nacional_de_Áreas_Protegidas_')}/FeatureServer/0`, kindCode: 134, label: 'ÁREA PROTEGIDA (RUNAP)' },
];
for (const src of paSources) {
  try {
    const feats = await fetchArcGisAll(src.service, '&maxAllowableOffset=0.002');
    for (const f of feats) {
      const p = f.properties ?? {};
      const geom = simplifyGeom(f.geometry, 0.002);
      if (!geom) continue;
      const name = String(p.nombre || p.NOMBRE || p.Nom_Area || p.NOM_AREA || p.ap_nombre || 'Área Protegida').trim();
      const cat = String(p.categoria || p.CATEGORIA || p.Cat_Manejo || src.label).trim();
      const dedup = name.toUpperCase();
      if (paSeen.has(dedup)) continue;
      paSeen.add(dedup);
      coPa.push({
        type: 'Feature',
        properties: {
          _id: `co-pa-${p.OBJECTID ?? p.FID ?? coPa.length}`,
          name,
          code: name,
          type: src.kindCode,
          typeLabel: src.label,
          country: 'CO',
          aip: {
            country: 'CO',
            authority: 'Aerocivil / RUNAP (Colombia)',
            airac: '2026-12-15',
            lower: 'SFC',
            upper: 'UNL',
            remarks: `${cat} · Área protegida oficial. Verifica permisos ambientales y de Aerocivil antes de volar drones.`,
          },
        },
        geometry: geom,
      });
    }
    console.log(`CO ${src.label}: ${feats.length} fetched`);
  } catch (err) {
    console.warn(`WARN ${src.label}:`, err.message);
  }
}
const paOut = {
  type: 'FeatureCollection',
  metadata: {
    country: 'CO',
    authority: 'Aerocivil / RUNAP (Colombia)',
    airac: '2026-12-15',
    url: 'https://www.aerocivil.gov.co/',
  },
  features: coPa,
};
fs.writeFileSync(path.join(OUT, 'co-pa.geojson'), JSON.stringify(paOut));
console.log(`co-pa.geojson: ${coPa.length} features (${Math.round(fs.statSync(path.join(OUT, 'co-pa.geojson')).size / 1024)} KB)`);

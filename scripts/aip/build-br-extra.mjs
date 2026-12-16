// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Build official Brazil extra layers from DECEA GeoServer
//
// Inputs (already downloaded in scripts/aip/sources/br/raw/decea-geoserver/):
//   - CTR.geojson (66), TMA.geojson (62), ATZ.geojson (20)  → public/data/aip/br-ctl.geojson
//   - vor.geojson (76), ndb.geojson (23), dme.geojson (173) → public/data/aip/br-navaids.geojson
//   - opea.geojson (224,975 obstacles; filter altura >= 100 m) → public/data/aip/br-obstacles.geojson
// ═══════════════════════════════════════════════════════════════════
import fs from 'fs';
import path from 'path';

const RAW = path.join(process.cwd(), 'scripts', 'aip', 'sources', 'br', 'raw', 'decea-geoserver');
const OUT = path.join(process.cwd(), 'public', 'data', 'aip');
fs.mkdirSync(OUT, { recursive: true });

const round4 = (n) => Math.round(n * 10000) / 10000;
function simplifyRing(ring, minStep = 0.0005) {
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
function simplifyGeom(geom) {
  if (!geom) return null;
  if (geom.type === 'Polygon') {
    return { type: 'Polygon', coordinates: geom.coordinates.map((r) => simplifyRing(r)) };
  }
  if (geom.type === 'MultiPolygon') {
    return { type: 'MultiPolygon', coordinates: geom.coordinates.map((p) => p.map((r) => simplifyRing(r))) };
  }
  return geom;
}

// 1. Controlled Airspace: CTR (type 4), TMA (type 7), ATZ (type 4)
const ctlFeatures = [];
const ctlSpecs = [
  { file: 'CTR.geojson', typeCode: 4, label: 'CTR' },
  { file: 'TMA.geojson', typeCode: 7, label: 'TMA' },
  { file: 'ATZ.geojson', typeCode: 4, label: 'ATZ' },
];
for (const spec of ctlSpecs) {
  const fc = JSON.parse(fs.readFileSync(path.join(RAW, spec.file), 'utf8'));
  for (const f of fc.features ?? []) {
    const p = f.properties ?? {};
    const geom = simplifyGeom(f.geometry);
    if (!geom) continue;
    const lowerVal = Number(p.lowerlimi1 ?? 0);
    const lowerRef = String(p.codedistv1 || '').toUpperCase();
    const upperVal = p.upperlimit ?? '';
    const upperUnit = p.uplimituni || 'FT';
    const upperRef = p.codedistve || 'MSL';
    const lowerStr = lowerRef === 'SFC' || lowerVal === 0 ? 'SFC' : `${lowerVal} ${p.lowerlimit || 'FT'} ${lowerRef}`;
    const upperStr = upperUnit === 'FL' ? `FL${upperVal}` : `${upperVal} ${upperUnit} ${upperRef}`;
    const ident = (p.ident || '').trim();
    const nam = (p.nam || '').trim();
    const title = [spec.label, nam || ident].filter(Boolean).join(' ');
    ctlFeatures.push({
      type: 'Feature',
      properties: {
        _id: `br-${spec.label.toLowerCase()}-${p.gid ?? ctlFeatures.length}`,
        name: title,
        code: ident || title,
        type: spec.typeCode,
        typeLabel: spec.label,
        country: 'BR',
        lowerLimit: { value: lowerRef === 'SFC' ? 0 : lowerVal, unit: lowerRef === 'SFC' ? 0 : 1 },
        upperLimit: { value: Number(upperVal) || 0, unit: upperUnit === 'FL' ? 6 : 1 },
        aip: {
          country: 'BR',
          authority: 'DECEA (Brasil)',
          airac: (p.emenda || '2026-11-26').slice(0, 10),
          lower: lowerStr,
          upper: upperStr,
          remarks: `Espacio controlado oficial DECEA (${spec.label}) · ${lowerStr} – ${upperStr}.`,
        },
      },
      geometry: geom,
    });
  }
}
const ctlOut = {
  type: 'FeatureCollection',
  metadata: {
    country: 'BR',
    authority: 'DECEA (Brasil)',
    airac: '2026-11-26',
    url: 'https://geoaisweb.decea.mil.br/',
  },
  features: ctlFeatures,
};
fs.writeFileSync(path.join(OUT, 'br-ctl.geojson'), JSON.stringify(ctlOut));
console.log(`br-ctl.geojson: ${ctlFeatures.length} features (${Math.round(fs.statSync(path.join(OUT, 'br-ctl.geojson')).size / 1024)} KB)`);

// 2. Navaids: VOR (type 3), NDB (type 2), DME (type 0)
const navFeatures = [];
const navSeen = new Set();
const navSpecs = [
  { file: 'vor.geojson', typeCode: 3, unit: 2, freqKey: 'frequency', idKey: 'ident', elevKey: 'elevation' },
  { file: 'ndb.geojson', typeCode: 2, unit: 1, freqKey: 'valfreq', idKey: 'codeid', elevKey: 'valelev' },
  { file: 'dme.geojson', typeCode: 0, unit: 2, freqKey: 'valghostfr', idKey: 'codeid', elevKey: 'valelev' },
];
for (const spec of navSpecs) {
  const fc = JSON.parse(fs.readFileSync(path.join(RAW, spec.file), 'utf8'));
  for (const f of fc.features ?? []) {
    const p = f.properties ?? {};
    const coords = f.geometry?.type === 'MultiPoint' ? f.geometry.coordinates?.[0] : f.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lon = round4(Number(coords[0]));
    const lat = round4(Number(coords[1]));
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    const ident = String(p[spec.idKey] || '').trim();
    const name = String(p.txtname || ident || 'Radioayuda').trim();
    const dedup = `${spec.typeCode}|${ident}|${lat.toFixed(3)},${lon.toFixed(3)}`;
    if (navSeen.has(dedup)) continue;
    navSeen.add(dedup);
    const freqVal = Number(p[spec.freqKey]);
    const elevVal = Number(p[spec.elevKey]);
    navFeatures.push({
      type: 'Feature',
      properties: {
        _id: `br-nav-${spec.typeCode}-${p.gid ?? navFeatures.length}`,
        name,
        identifier: ident || undefined,
        type: spec.typeCode,
        ...(Number.isFinite(freqVal) && freqVal > 0 ? { frequency: { value: freqVal, unit: spec.unit } } : {}),
        ...(Number.isFinite(elevVal) ? { elevation: { value: Math.round(elevVal) } } : {}),
      },
      geometry: { type: 'Point', coordinates: [lon, lat] },
    });
  }
}
fs.writeFileSync(path.join(OUT, 'br-navaids.geojson'), JSON.stringify({ type: 'FeatureCollection', features: navFeatures }));
console.log(`br-navaids.geojson: ${navFeatures.length} features (${Math.round(fs.statSync(path.join(OUT, 'br-navaids.geojson')).size / 1024)} KB)`);

// 3. Obstacles >= 100 m from opea.geojson (194 MB) — stream-scan line/object safely
const AIXM_TO_TYPE = {
  CHIMNEY: 1,
  STACK: 1,
  BUILDING: 2,
  WIND_TURBINE: 3,
  TURBINE: 3,
  TOWER: 4,
  ANTENNA: 4,
  MAST: 4,
  TRANSMISSION_LINE: 4,
  POLE: 4,
};
const opeaPath = path.join(RAW, 'opea.geojson');
const opeaRaw = fs.readFileSync(opeaPath, 'utf8');
// Fast regex scan over each feature block in opea.geojson to extract >= 100 m obstacles cleanly
const obsFeatures = [];
const re = /"id":(\d+),"objectid":"([^"]*)","aixm_code":"([^"]*)","latitude":([-\d.]+),"longitude":([-\d.]+),"altitude_topo":([-\d.]+|null),"altitude_base":([-\d.]+|null),"altura":([-\d.]+|null)/g;
let m;
while ((m = re.exec(opeaRaw)) !== null) {
  const height = m[8] === 'null' ? NaN : Number(m[8]);
  if (!Number.isFinite(height) || height < 100) continue;
  const lat = round4(Number(m[4]));
  const lon = round4(Number(m[5]));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  const aixm = m[3].toUpperCase();
  const type = AIXM_TO_TYPE[aixm] ?? 0;
  const elev = m[6] === 'null' ? null : Math.round(Number(m[6]));
  obsFeatures.push({
    type: 'Feature',
    properties: {
      _id: `br-opea-${m[1]}`,
      name: aixm.replace(/_/g, ' '),
      type,
      height: { value: Math.round(height) },
      ...(elev != null && Number.isFinite(elev) ? { elevation: { value: elev } } : {}),
    },
    geometry: { type: 'Point', coordinates: [lon, lat] },
  });
}
fs.writeFileSync(path.join(OUT, 'br-obstacles.geojson'), JSON.stringify({ type: 'FeatureCollection', features: obsFeatures }));
console.log(`br-obstacles.geojson: ${obsFeatures.length} features (${Math.round(fs.statSync(path.join(OUT, 'br-obstacles.geojson')).size / 1024)} KB)`);

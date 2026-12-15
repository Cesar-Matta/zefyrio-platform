// Builds commercial-safe Colombia obstacles (OpenStreetMap ODbL) and merges
// Aerocivil's official INFRAESTRUCTURA_AERONAUTICA (layer 100) into co-navaids.geojson.
// Replaces non-commercial OpenAIP obstacles in Colombia.
import fs from 'fs';
import path from 'path';

const OUT_DIR = path.join(process.cwd(), 'public', 'data', 'aip');
const OBSTACLES_OUT = path.join(OUT_DIR, 'co-obstacles.geojson');
const NAVAIDS_PATH = path.join(OUT_DIR, 'co-navaids.geojson');

const OVERPASS_ENDPOINTS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

// Colombia bounding box (south, west, north, east)
const CO_BBOX = '-4.3,-79.1,13.5,-66.8';

function parseHeightMeters(tags) {
  const raw = tags?.height || tags?.['est_height'] || tags?.['building:height'];
  if (raw) {
    const str = String(raw).trim().toLowerCase().replace(',', '.');
    const m = str.match(/^([\d.]+)\s*(m|ft|'|meters?)?/);
    if (m) {
      const val = Number(m[1]);
      if (Number.isFinite(val) && val > 0) {
        if (m[2] === 'ft' || m[2] === "'") return Math.round(val * 0.3048);
        return Math.round(val);
      }
    }
  }
  const levels = Number(tags?.['building:levels']);
  if (Number.isFinite(levels) && levels >= 30) {
    return Math.round(levels * 3.3);
  }
  return null;
}

function classifyObstacle(tags) {
  if (tags?.man_made === 'chimney') return { type: 3, label: 'Chimenea' };
  if (tags?.man_made === 'communications_tower' || tags?.['tower:type'] === 'communication') return { type: 1, label: 'Torre de comunicaciones' };
  if (tags?.man_made === 'mast') return { type: 1, label: 'Mástil / Antena' };
  if (tags?.man_made === 'tower') return { type: 1, label: 'Torre' };
  if (tags?.power === 'tower') return { type: 5, label: 'Torre de alta tensión' };
  if (tags?.generator_source === 'wind' || tags?.['generator:source'] === 'wind') return { type: 4, label: 'Aerogenerador' };
  if (tags?.building) return { type: 2, label: 'Edificio alto' };
  return { type: 0, label: 'Obstáculo' };
}

async function fetchOverpass(query) {
  let lastErr = null;
  for (const url of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Zefyrio/1.0' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const txt = await res.text();
      if (!txt.trim().startsWith('{')) throw new Error('Non-JSON response: ' + txt.slice(0, 120));
      return JSON.parse(txt);
    } catch (e) {
      lastErr = e;
      console.warn(`[overpass] ${url} failed:`, e.message);
    }
  }
  throw lastErr;
}

async function buildColombiaObstacles() {
  const query = `[out:json][timeout:90];
area["ISO3166-1"="CO"]->.co;
(
  nwr["man_made"="communications_tower"](area.co);
  nwr["man_made"="tower"]["height"](area.co);
  nwr["man_made"="mast"]["height"](area.co);
  nwr["man_made"="chimney"]["height"](area.co);
  nwr["generator:source"="wind"](area.co);
  nwr["building"]["building:levels"~"^([3-9][0-9]|[1-9][0-9]{2})$"](area.co);
);
out center tags;`;

  console.log('[co-obstacles] Querying OpenStreetMap Overpass for Colombia...');
  const data = await fetchOverpass(query);
  const elements = Array.isArray(data?.elements) ? data.elements : [];
  console.log(`[co-obstacles] Raw OSM elements: ${elements.length}`);

  const seen = new Set();
  const features = [];

  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const tags = el.tags || {};
    const h = parseHeightMeters(tags);
    const isWind = tags['generator:source'] === 'wind';
    const isCommTower = tags.man_made === 'communications_tower';

    // Thresholds: buildings >= 100 m; towers/masts/chimneys >= 60 m; communications_tower (even without height tag) or wind turbines
    if (tags.building && !tags.man_made) {
      if (h == null || h < 100) continue;
    } else if (!isWind && !isCommTower) {
      if (h == null || h < 60) continue;
    } else if (h != null && h < 45) {
      continue;
    }

    const dedupKey = `${lat.toFixed(4)},${lon.toFixed(4)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const cls = classifyObstacle(tags);
    const rawName = (tags.name || tags.operator || '').trim();
    const name = rawName ? `${rawName} (${cls.label})` : cls.label;
    const props = {
      _id: `co-osm-${el.type}-${el.id}`,
      name,
      type: cls.type,
      source: 'OpenStreetMap (ODbL)',
      ...(h != null ? { height: { value: h } } : {}),
    };
    features.push({
      type: 'Feature',
      properties: props,
      geometry: { type: 'Point', coordinates: [Number(lon.toFixed(5)), Number(lat.toFixed(5))] },
    });
  }

  const fc = {
    type: 'FeatureCollection',
    metadata: {
      country: 'CO',
      source: 'OpenStreetMap (ODbL)',
      generatedAt: new Date().toISOString(),
      count: features.length,
    },
    features,
  };
  fs.writeFileSync(OBSTACLES_OUT, JSON.stringify(fc));
  console.log(`[co-obstacles] Wrote ${features.length} commercial-safe obstacles -> ${OBSTACLES_OUT}`);
  return features.length;
}

async function mergeAerocivilInfra() {
  const url = 'https://services7.arcgis.com/oJtolNh5k8HxCVtB/arcgis/rest/services/UAS_WEBLAYER/FeatureServer/100/query?where=1%3D1&outFields=*&outSR=4326&f=geojson';
  console.log('[co-infra] Fetching Aerocivil INFRAESTRUCTURA_AERONAUTICA (layer 100)...');
  const res = await fetch(url, { headers: { 'User-Agent': 'Zefyrio/1.0' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Aerocivil HTTP ${res.status}`);
  const geo = await res.json();
  const rawFeatures = Array.isArray(geo?.features) ? geo.features : [];
  console.log(`[co-infra] Fetched ${rawFeatures.length} Aerocivil infrastructure features.`);

  const existing = JSON.parse(fs.readFileSync(NAVAIDS_PATH, 'utf8'));
  const kept = (existing.features || []).filter((f) => !String(f.properties?._id || '').startsWith('co-ac-infra-'));
  const seenCoords = new Set(kept.map((f) => {
    const [lon, lat] = f.geometry?.coordinates || [];
    return Number.isFinite(lon) && Number.isFinite(lat) ? `${lat.toFixed(3)},${lon.toFixed(3)}` : '';
  }));

  let added = 0;
  rawFeatures.forEach((f, idx) => {
    const geom = f.geometry;
    let lon, lat;
    if (geom?.type === 'Point') {
      [lon, lat] = geom.coordinates || [];
    } else if (geom?.type === 'Polygon' && geom.coordinates?.[0]?.length) {
      const ring = geom.coordinates[0];
      lon = ring.reduce((s, p) => s + p[0], 0) / ring.length;
      lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    } else if (geom?.type === 'MultiPolygon' && geom.coordinates?.[0]?.[0]?.length) {
      const ring = geom.coordinates[0][0];
      lon = ring.reduce((s, p) => s + p[0], 0) / ring.length;
      lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    }
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
    const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    if (seenCoords.has(key)) return;
    seenCoords.add(key);

    const p = f.properties || {};
    const name = String(p.NOMBRE || p.Nombre || p.ESTACION || p.DESCRIPCION || p.Name || `Infraestructura Aeronáutica ${idx + 1}`).trim();
    const id = String(p.INDICADOR || p.CODIGO || p.OACI || p.OBJECTID || idx + 1).trim();
    kept.push({
      type: 'Feature',
      properties: {
        _id: `co-ac-infra-${idx + 1}`,
        name: `${name} (Aerocivil)`,
        identifier: id.slice(0, 8),
        type: 3,
      },
      geometry: { type: 'Point', coordinates: [Number(lon.toFixed(5)), Number(lat.toFixed(5))] },
    });
    added++;
  });

  existing.features = kept;
  existing.metadata = {
    ...(existing.metadata || {}),
    country: 'CO',
    authority: 'Aerocivil',
    infraAdded: added,
    total: kept.length,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(NAVAIDS_PATH, JSON.stringify(existing));
  console.log(`[co-infra] Merged +${added} Aerocivil infrastructure stations (total ${kept.length}) -> ${NAVAIDS_PATH}`);
  return { added, total: kept.length };
}

(async () => {
  await buildColombiaObstacles();
  await mergeAerocivilInfra();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});

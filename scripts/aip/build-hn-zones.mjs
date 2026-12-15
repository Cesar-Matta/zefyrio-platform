#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Genera zonas de Honduras (Circular AHAC COC-ATL-002-2018, regla 11):
//   1) Áreas protegidas declaradas (ICF / SINAPH WFS oficial) → public/data/aip/hn-pa.geojson
//      - Reserva Biológica → tipo 133 (NO-GO)
//      - Resto de áreas protegidas → tipo 134 (PRECAUCIÓN)
//   2) Sitios sensibles (OpenStreetMap ODbL vía Overpass) → public/data/aip/hn-sensitive.geojson
//      - Hospitales, cárceles, embajadas, plantas/subestaciones, represas,
//        puertos, instalaciones militares y sedes de gobierno → tipo 135 (NO-GO)
//
// Uso:  node scripts/aip/build-hn-zones.mjs           (ambos)
//       node scripts/aip/build-hn-zones.mjs pa        (solo áreas protegidas)
//       node scripts/aip/build-hn-zones.mjs sensitive (solo sitios sensibles)
// ═══════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_DIR = path.join(ROOT, 'public', 'data', 'aip');

const ICF_WFS_URL =
  'https://geoserver.icf.gob.hn/icfpub/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=icfpub:areas_protegidas_declarada_gp&outputFormat=application/json&srsName=EPSG:4326';
const ICF_PORTAL_URL = 'https://geoportal.icf.gob.hn/';

const OVERPASS_MIRRORS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const r5 = (n) => Math.round(n * 1e5) / 1e5;
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;
const EARTH_M = 6371000;

function distMeters(a, b) {
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function circleRing(lon, lat, radiusM, steps = 24) {
  const d = radiusM / EARTH_M;
  const lat1 = toRad(lat);
  const lon1 = toRad(lon);
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const b = toRad((360 * i) / steps);
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
    const lon2 =
      lon1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
    pts.push([r5(((toDeg(lon2) + 540) % 360) - 180), r5(toDeg(lat2))]);
  }
  pts.push(pts[0]);
  return pts;
}

// Iterative Douglas-Peucker simplification in degrees.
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

function extractOuterRings(geom) {
  if (!geom) return [];
  if (geom.type === 'Polygon') return geom.coordinates?.[0] ? [geom.coordinates[0]] : [];
  if (geom.type === 'MultiPolygon') return (geom.coordinates ?? []).map((p) => p?.[0]).filter(Boolean);
  return [];
}

function formatProtectedName(category, rawName) {
  const cat = (category || 'Área Protegida').trim();
  const name = (rawName || '').trim();
  if (!name) return cat;
  if (name.toLowerCase().startsWith(cat.toLowerCase())) return name;
  return `${cat} ${name}`;
}

async function buildProtectedAreas() {
  console.log('Descargando áreas protegidas declaradas del ICF (SINAPH)...');
  const res = await fetch(ICF_WFS_URL);
  if (!res.ok) throw new Error(`ICF WFS respondió HTTP ${res.status}`);
  const raw = await res.json();
  if (!Array.isArray(raw.features) || raw.features.length === 0) {
    throw new Error('ICF WFS devolvió una lista vacía');
  }

  // Group sub-zones belonging to the same declared protected area.
  const groups = new Map();
  for (const f of raw.features) {
    const p = f.properties ?? {};
    const category = String(p.categoria ?? 'Área Protegida').trim();
    const name = String(p.nomb_ap ?? '').trim() || 'Sin nombre';
    const key = `${category}::${name}`;
    let g = groups.get(key);
    if (!g) {
      g = { category, name, decree: String(p.inst_decla ?? '').trim(), rings: [] };
      groups.set(key, g);
    }
    for (const ring of extractOuterRings(f.geometry)) {
      const simplified = simplifyRing(ring, 0.0008);
      if (simplified) g.rings.push(simplified);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const features = [];
  let bioCount = 0;
  let otherCount = 0;

  for (const g of groups.values()) {
    if (g.rings.length === 0) continue;
    const isBio = /^reserva biol[oó]gica$/i.test(g.category);
    const type = isBio ? 133 : 134;
    if (isBio) bioCount++;
    else otherCount++;

    const fullName = formatProtectedName(g.category, g.name);
    const remarks = isBio
      ? 'No se permite volar drones sobre reservas biológicas sin autorización especial'
      : 'Área protegida declarada: verifica permisos y evita perturbar la fauna';
    const id = `HN-PA-${features.length + 1}`;
    const geometry =
      g.rings.length === 1
        ? { type: 'Polygon', coordinates: [g.rings[0]] }
        : { type: 'MultiPolygon', coordinates: g.rings.map((ring) => [ring]) };

    features.push({
      type: 'Feature',
      properties: {
        name: fullName,
        type,
        country: 'HN',
        aip: {
          id,
          upper: '',
          lower: 'GND',
          remarks: g.decree ? `${remarks} (${g.decree})` : remarks,
          authority: 'ICF',
          airac: today,
          url: ICF_PORTAL_URL,
        },
      },
      geometry,
    });
  }

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'HN',
      authority: 'ICF',
      airac: today,
      url: ICF_PORTAL_URL,
      section: 'SINAPH',
      bioReserves: bioCount,
      otherProtected: otherCount,
      zones: features.length,
    },
    features,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, 'hn-pa.geojson');
  const json = JSON.stringify(out) + '\n';
  fs.writeFileSync(outFile, json);
  console.log(
    `HN Áreas protegidas: ${features.length} (${bioCount} reservas biológicas, ${otherCount} otras), ${(json.length / 1024).toFixed(0)} KB → ${path.relative(ROOT, outFile)}`
  );
}

// ─── Sitios sensibles (OpenStreetMap ODbL) ─────────────────────────────────
const OVERPASS_QUERY = `[out:json][timeout:90];
area["ISO3166-1"="HN"]->.hn;
(
  nwr["amenity"="hospital"](area.hn);
  nwr["amenity"="prison"](area.hn);
  nwr["office"="diplomatic"](area.hn);
  nwr["amenity"="embassy"](area.hn);
  nwr["power"="plant"](area.hn);
  nwr["power"="substation"](area.hn);
  nwr["waterway"="dam"](area.hn);
  nwr["landuse"="port"](area.hn);
  nwr["industrial"="port"](area.hn);
  nwr["harbour"="yes"]["name"](area.hn);
  nwr["landuse"="military"](area.hn);
  nwr["military"~"^(base|barracks|airfield|naval_base|danger_area|office)$"](area.hn);
  nwr["amenity"="courthouse"](area.hn);
  nwr["government"~"^(parliament|president|ministry|judiciary|state|central_government)$"](area.hn);
  nwr["building"="government"]["name"](area.hn);
);
out geom tags;`;

function classifySensitive(tags) {
  if (!tags) return null;
  if (tags.amenity === 'prison') return { cat: 'Centro penitenciario', radiusM: 150, priority: 1 };
  if (tags.landuse === 'military' || tags.military) return { cat: 'Instalación militar', radiusM: 150, priority: 1 };
  if (tags.office === 'diplomatic' || tags.amenity === 'embassy') return { cat: 'Sede diplomática', radiusM: 100, priority: 2 };
  if (tags.waterway === 'dam') return { cat: 'Represa', radiusM: 150, priority: 2 };
  if (tags.power === 'plant') return { cat: 'Planta eléctrica', radiusM: 150, priority: 2 };
  if (tags.power === 'substation') return { cat: 'Subestación eléctrica', radiusM: 100, priority: 3 };
  if (tags.landuse === 'port' || tags.industrial === 'port' || tags.harbour === 'yes') return { cat: 'Puerto', radiusM: 200, priority: 2 };
  if (tags.amenity === 'hospital') return { cat: 'Hospital', radiusM: 100, priority: 2 };
  if (tags.amenity === 'courthouse' || tags.government || tags.building === 'government') return { cat: 'Sede de gobierno', radiusM: 100, priority: 3 };
  return null;
}

function elementToRingAndCenter(el, fallbackRadiusM) {
  if (el.type === 'node' && Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
    return { center: [el.lon, el.lat], ring: circleRing(el.lon, el.lat, fallbackRadiusM), isFootprint: false };
  }
  if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2) {
    const pts = el.geometry.map((p) => [p.lon, p.lat]);
    const cLon = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cLat = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const first = pts[0];
    const last = pts[pts.length - 1];
    const closed = pts.length >= 4 && distMeters(first, last) < 15;
    let maxSpan = 0;
    for (const p of pts) maxSpan = Math.max(maxSpan, distMeters([cLon, cLat], p));
    if (closed && maxSpan >= 60) {
      const simp = simplifyRing(pts, 0.00015);
      if (simp) return { center: [cLon, cLat], ring: simp, isFootprint: true };
    }
    return { center: [cLon, cLat], ring: circleRing(cLon, cLat, Math.max(fallbackRadiusM, Math.min(maxSpan + 40, 250))), isFootprint: false };
  }
  if (el.type === 'relation' && Array.isArray(el.members)) {
    const ways = el.members
      .filter((m) => m.role !== 'inner' && Array.isArray(m.geometry) && m.geometry.length >= 2)
      .map((m) => m.geometry.map((p) => [p.lon, p.lat]));
    const outerPts = ways.flat();
    if (outerPts.length === 0) return null;
    const cLon = outerPts.reduce((s, p) => s + p[0], 0) / outerPts.length;
    const cLat = outerPts.reduce((s, p) => s + p[1], 0) / outerPts.length;
    let maxSpan = 0;
    for (const p of outerPts) maxSpan = Math.max(maxSpan, distMeters([cLon, cLat], p));
    if (maxSpan < 60) {
      return { center: [cLon, cLat], ring: circleRing(cLon, cLat, Math.max(fallbackRadiusM, maxSpan + 40)), isFootprint: false };
    }
    // Large sites (military areas, ports, prisons) keep their real outlines:
    // a capped circle would leave most of the area out of the no-fly data.
    // Each part becomes its own zone (one hull over parts km apart would cover
    // everything between them). A chain that never closed is covered by its own
    // convex hull. Outlines are not simplified: that could cut inside them.
    const { rings, open } = assembleRings(ways);
    const parts = [...rings, ...open.filter((c) => c.length >= 3).map(convexHull)].filter((r) => r.length >= 4);
    if (parts.length) {
      return parts.map((ring) => {
        const lon = ring.reduce((s, p) => s + p[0], 0) / ring.length;
        const lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
        return { center: [lon, lat], ring: ring.map((p) => [r5(p[0]), r5(p[1])]), isFootprint: true };
      });
    }
    return { center: [cLon, cLat], ring: circleRing(cLon, cLat, Math.max(fallbackRadiusM, Math.min(maxSpan, 500))), isFootprint: false };
  }
  return null;
}

const samePt = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;

/** Joins a relation's outer ways end to end: closed rings, plus the chains that never closed. */
function assembleRings(ways) {
  const pool = ways.map((w) => [...w]);
  const rings = [];
  const open = [];
  while (pool.length) {
    let ring = pool.shift();
    let grew = true;
    while (!samePt(ring[0], ring[ring.length - 1]) && grew) {
      grew = false;
      for (let i = 0; i < pool.length; i++) {
        const w = pool[i];
        const end = ring[ring.length - 1];
        if (samePt(end, w[0])) ring = ring.concat(w.slice(1));
        else if (samePt(end, w[w.length - 1])) ring = ring.concat([...w].reverse().slice(1));
        else continue;
        pool.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (ring.length >= 4 && samePt(ring[0], ring[ring.length - 1])) rings.push(ring);
    else open.push(ring);
  }
  return { rings, open };
}

/** Convex hull (monotone chain), closed ring. */
function convexHull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  hull.push(hull[0]);
  return hull;
}

function formatSensitiveName(cat, rawName) {
  const n = (rawName || '').trim();
  if (!n) return cat;
  const low = n.toLowerCase();
  if (
    low.includes(cat.toLowerCase()) ||
    (cat === 'Sede diplomática' && /embajada|consulado|embassy/i.test(n)) ||
    (cat === 'Centro penitenciario' && /c[aá]rcel|penal|penitenciar|prisi[oó]n/i.test(n)) ||
    (cat === 'Represa' && /represa|presa|embalse|hidroel/i.test(n)) ||
    (cat === 'Planta eléctrica' && /planta|central|hidroel|t[eé]rmica|solar|e[oó]lica|geot/i.test(n)) ||
    (cat === 'Subestación eléctrica' && /subestaci[oó]n|s\/e/i.test(n)) ||
    (cat === 'Instalación militar' && /batall[oó]n|base|cuartel|militar|fuerza|brigada|escuela militar/i.test(n)) ||
    (cat === 'Sede de gobierno' && /corte|juzgado|tribunal|ministerio|secretar[ií]a|congreso|casa presidencial|palacio/i.test(n))
  ) {
    return n;
  }
  return `${cat} ${n}`;
}

async function fetchOverpass() {
  let lastErr = null;
  for (const url of OVERPASS_MIRRORS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Zefyrio/1.0' },
        body: 'data=' + encodeURIComponent(OVERPASS_QUERY),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const txt = await res.text();
      if (!txt.trim().startsWith('{')) throw new Error('Respuesta no JSON');
      return JSON.parse(txt);
    } catch (err) {
      lastErr = err;
      console.warn(`Overpass ${url} falló: ${err.message}`);
    }
  }
  throw new Error(`No respondió ningún servidor de Overpass: ${lastErr?.message}`);
}

async function buildSensitiveSites() {
  console.log('Descargando sitios sensibles de Honduras (OpenStreetMap)...');
  const data = await fetchOverpass();
  const candidates = [];

  for (const el of data.elements ?? []) {
    const info = classifySensitive(el.tags);
    if (!info) continue;
    const geoms = elementToRingAndCenter(el, info.radiusM);
    if (!geoms) continue;
    const rawName = el.tags?.['name:es'] || el.tags?.name || '';
    const list = Array.isArray(geoms) ? geoms : [geoms];
    list.forEach((geom, i) => {
      candidates.push({
        osmId: `${el.type[0]}${el.id}${list.length > 1 ? `-${i + 1}` : ''}`,
        cat: info.cat,
        name: formatSensitiveName(info.cat, rawName),
        hasName: Boolean(rawName.trim()),
        center: geom.center,
        ring: geom.ring,
        isFootprint: geom.isFootprint,
      });
    });
  }

  // Prefer named footprints over unnamed nodes when deduplicating nearby entries of the same category.
  candidates.sort((a, b) => Number(b.isFootprint) - Number(a.isFootprint) || Number(b.hasName) - Number(a.hasName));
  const kept = [];
  // Only point/circle entries are dropped as duplicates: an outline may be one
  // part of a larger site, and overlapping zones do no harm.
  for (const c of candidates) {
    const dup = !c.isFootprint && kept.some((k) => k.cat === c.cat && distMeters(k.center, c.center) < 120);
    if (!dup) kept.push(c);
  }

  const today = new Date().toISOString().slice(0, 10);
  const byCat = {};
  const features = kept.map((k) => {
    byCat[k.cat] = (byCat[k.cat] || 0) + 1;
    return {
      type: 'Feature',
      properties: {
        name: k.name,
        type: 135,
        country: 'HN',
        category: k.cat,
        aip: {
          id: `HN-S-${k.osmId}`,
          upper: '',
          lower: 'GND',
          remarks: `${k.cat}: no se permite volar drones sobre este sitio sensible sin autorización especial. La cobertura puede estar incompleta`,
          authority: 'AHAC',
          airac: today,
          url: 'https://www.openstreetmap.org/copyright',
        },
      },
      geometry: { type: 'Polygon', coordinates: [k.ring] },
    };
  });

  const out = {
    type: 'FeatureCollection',
    metadata: {
      country: 'HN',
      authority: 'AHAC',
      airac: today,
      url: 'https://www.openstreetmap.org/copyright',
      section: 'Sitios sensibles',
      license: 'ODbL',
      attribution: '© OpenStreetMap',
      incomplete: true,
      zones: features.length,
      byCategory: byCat,
    },
    features,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, 'hn-sensitive.geojson');
  const json = JSON.stringify(out) + '\n';
  fs.writeFileSync(outFile, json);
  console.log(
    `HN Sitios sensibles: ${features.length} (${(json.length / 1024).toFixed(0)} KB) → ${path.relative(ROOT, outFile)}`,
    byCat
  );
}

const mode = process.argv[2] ?? 'all';
if (!['all', 'pa', 'sensitive'].includes(mode)) {
  throw new Error(`Modo desconocido: "${mode}". Usa all, pa o sensitive.`);
}
if (mode === 'all' || mode === 'pa') await buildProtectedAreas();
if (mode === 'all' || mode === 'sensitive') await buildSensitiveSites();

#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Convierte el texto oficial del AIP (ENR 5.1) en GeoJSON.
//
// Uso:  node scripts/aip/build-aip.mjs            (todos los países)
//       node scripts/aip/build-aip.mjs hn         (solo uno)
//
// Lee scripts/aip/sources/<pais>-enr-5.1.txt, copiado tal cual de la
// publicación oficial, y escribe public/data/aip/<pais>.geojson.
// No inventa nada: si una línea no se entiende, o un arco no cuadra con
// su radio, el script se detiene con error en vez de adivinar.
// ═══════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const SRC_DIR = path.join(HERE, 'sources');
const OUT_DIR = path.join(ROOT, 'public', 'data', 'aip');

const EARTH_NM = 3440.065;
const TYPE_CODE = { R: 1, D: 2, P: 3 }; // mismos códigos que OpenAIP
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

// "135400.00N" (DDMMSS.ss) o "0870800.00W" (DDDMMSS.ss); decimales opcionales.
export function parseDms(token) {
  const m = /^(\d{6,7})(?:\.(\d+))?([NSEW])$/.exec(token.trim());
  if (!m) throw new Error(`Coordenada que no se entiende: "${token}"`);
  const digits = m[1];
  const isLat = m[3] === 'N' || m[3] === 'S';
  if (isLat !== (digits.length === 6)) throw new Error(`Coordenada mal formada: "${token}"`);
  const degLen = isLat ? 2 : 3;
  const deg = Number(digits.slice(0, degLen));
  const min = Number(digits.slice(degLen, degLen + 2));
  const sec = Number(`${digits.slice(degLen + 2)}.${m[2] ?? '0'}`);
  if (min >= 60 || sec >= 60) throw new Error(`Minutos o segundos fuera de rango: "${token}"`);
  const v = deg + min / 60 + sec / 3600;
  return m[3] === 'S' || m[3] === 'W' ? -v : v;
}

function parsePoint(text) {
  const m = /(\d{6}(?:\.\d+)?[NS])\s+(\d{7}(?:\.\d+)?[EW])/.exec(text);
  if (!m) throw new Error(`No encuentro un punto en: "${text}"`);
  return { lat: parseDms(m[1]), lon: parseDms(m[2]) };
}

export function distanceNm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function bearing(from, to) {
  const y = Math.sin(toRad(to.lon - from.lon)) * Math.cos(toRad(to.lat));
  const x = Math.cos(toRad(from.lat)) * Math.sin(toRad(to.lat)) -
    Math.sin(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.cos(toRad(to.lon - from.lon));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function destination(center, brgDeg, distNm) {
  const d = distNm / EARTH_NM;
  const b = toRad(brgDeg);
  const lat1 = toRad(center.lat);
  const lon1 = toRad(center.lon);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const lon2 = lon1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: toDeg(lat2), lon: ((toDeg(lon2) + 540) % 360) - 180 };
}

const STEP_DEG = 3;

function circle(center, radiusNm) {
  const pts = [];
  for (let b = 0; b < 360; b += STEP_DEG) pts.push(destination(center, b, radiusNm));
  pts.push(pts[0]);
  return pts;
}

// Puntos intermedios de un arco, sin incluir el inicio ni el final.
function arcPoints(center, radiusNm, from, to, clockwise) {
  const b0 = bearing(center, from);
  const b1 = bearing(center, to);
  let sweep = clockwise ? (b1 - b0 + 360) % 360 : -((b0 - b1 + 360) % 360);
  const n = Math.max(1, Math.ceil(Math.abs(sweep) / STEP_DEG));
  const pts = [];
  for (let i = 1; i < n; i++) pts.push(destination(center, b0 + (sweep * i) / n, radiusNm));
  return pts;
}

function radiusToNm(value, unit) {
  const v = Number(value);
  if (unit === 'NM') return v;
  if (unit === 'KM') return v / 1.852;
  if (unit === 'M') return v / 1852;
  if (unit === 'FT') return v / 6076.12;
  throw new Error(`Unidad de radio desconocida: ${unit}`);
}

// Tolerancia al comprobar que el inicio y el final de un arco están a la
// distancia del radio publicado: 3 % o 0,3 NM, lo que sea mayor.
const arcTolerance = (r) => Math.max(0.3, r * 0.03);

export function parseLateralLimits(text, id) {
  const circ = /Circle of ([\d.]+) (NM|KM|M|FT) of radius with center in \(([^)]+)\)/i.exec(text);
  if (circ) {
    return circle(parsePoint(circ[3]), radiusToNm(circ[1], circ[2].toUpperCase()));
  }
  const parts = text.split(/\s+-\s+/).map((s) => s.trim()).filter(Boolean);
  const ring = [];
  for (const part of parts) {
    const arc = /^Along the arc( anticlockwise| clockwise)? of ([\d.]+) (NM|KM|M) of radius with center in \(([^)]+)\) until:\s*(.+)$/i.exec(part);
    if (arc) {
      if (ring.length === 0) throw new Error(`${id}: un arco no puede ser lo primero`);
      const clockwise = !/anticlockwise/i.test(arc[1] ?? '');
      const r = radiusToNm(arc[2], arc[3].toUpperCase());
      const center = parsePoint(arc[4]);
      const end = parsePoint(arc[5]);
      const start = ring[ring.length - 1];
      for (const [label, p] of [['inicio', start], ['final', end]]) {
        const d = distanceNm(center, p);
        if (Math.abs(d - r) > arcTolerance(r)) {
          throw new Error(`${id}: el ${label} del arco está a ${d.toFixed(2)} NM del centro, pero el radio publicado es ${r} NM`);
        }
      }
      ring.push(...arcPoints(center, r, start, end, clockwise), end);
      continue;
    }
    ring.push(parsePoint(part));
  }
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (distanceNm(first, last) > 0.01) ring.push(first);
  if (ring.length < 4) throw new Error(`${id}: el polígono tiene muy pocos puntos`);
  return ring;
}

function parseSource(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const header = {};
  const blocks = [];
  let current = null;
  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith('#')) {
      const kv = /^#\s*(Autoridad|Edición|Página):\s*(.+)$/.exec(line);
      if (kv) header[kv[1]] = kv[2].trim();
      continue;
    }
    if (!line.trim()) { current = null; continue; }
    if (current === null) {
      const cols = line.split('|').map((s) => s.trim());
      if (cols.length !== 6) throw new Error(`Encabezado de zona mal formado: "${line}"`);
      current = { id: cols[0], name: cols[1], kind: cols[2], upper: cols[3], lower: cols[4], remarks: cols[5], lateral: '' };
      blocks.push(current);
    } else {
      current.lateral += (current.lateral ? ' ' : '') + line.trim();
    }
  }
  const airac = /(\d{4}-\d{2}-\d{2})/.exec(header['Edición'] ?? '')?.[1];
  if (!header['Autoridad'] || !airac || !header['Página']) {
    throw new Error(`${path.basename(file)}: faltan Autoridad, Edición (con fecha AAAA-MM-DD) o Página en el encabezado`);
  }
  return { header, airac, blocks };
}

function build(country) {
  const file = path.join(SRC_DIR, `${country}-enr-5.1.txt`);
  const { header, airac, blocks } = parseSource(file);
  const authority = header['Autoridad'].split(/\s+\(/)[0];
  const ids = new Set();
  const features = blocks.map((b) => {
    if (ids.has(b.id)) throw new Error(`Zona repetida: ${b.id}`);
    ids.add(b.id);
    const type = TYPE_CODE[b.kind];
    if (!type) throw new Error(`${b.id}: tipo "${b.kind}" no es P, R ni D`);
    const ring = parseLateralLimits(b.lateral, b.id);
    const r6 = (n) => Math.round(n * 1e6) / 1e6;
    return {
      type: 'Feature',
      properties: {
        name: `${b.id} ${b.name}`,
        type,
        country: country.toUpperCase(),
        aip: {
          id: b.id,
          upper: b.upper,
          lower: b.lower,
          remarks: b.remarks,
          authority,
          airac,
          url: header['Página'],
        },
      },
      geometry: { type: 'Polygon', coordinates: [ring.map((p) => [r6(p.lon), r6(p.lat)])] },
    };
  });
  const out = {
    type: 'FeatureCollection',
    metadata: { country: country.toUpperCase(), authority, airac, url: header['Página'], section: 'ENR 5.1', zones: features.length },
    features,
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, `${country}.geojson`);
  fs.writeFileSync(outFile, JSON.stringify(out) + '\n');
  console.log(`${country.toUpperCase()}: ${features.length} zonas, AIRAC ${airac} → ${path.relative(ROOT, outFile)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wanted = process.argv.slice(2);
  const all = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith('-enr-5.1.txt')).map((f) => f.split('-')[0]);
  for (const c of wanted.length ? wanted : all) build(c);
}

#!/usr/bin/env node
// Builds public/data/aip/mx-sensitive.geojson and public/data/aip/br-sensitive.geojson
// with critical no-fly sensitive sites (prisons, military/air/naval bases, nuclear/power plants,
// embassies, and major ports) from Wikidata SPARQL (100% CC0 Public Domain, fast & commercial-safe).
import fs from 'node:fs/promises';
import path from 'node:path';

const SPARQL_URL = 'https://query.wikidata.org/sparql';
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const R_EARTH_M = 6_371_000;

function circleRing(lat, lon, radiusM, steps = 16) {
  const ring = [];
  const d = radiusM / R_EARTH_M;
  const p1 = lat * DEG;
  const l1 = lon * DEG;
  for (let i = 0; i <= steps; i++) {
    const b = ((i * 360) / steps) * DEG;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    ring.push([Number((l2 * RAD).toFixed(5)), Number((p2 * RAD).toFixed(5))]);
  }
  return ring;
}

const CATEGORIES = [
  { qids: ['wd:Q40357', 'wd:Q17379835'], category: 'Centro penitenciario', radiusM: 300 },
  { qids: ['wd:Q245016', 'wd:Q695850', 'wd:Q1324633', 'wd:Q131263', 'wd:Q18691599'], category: 'Instalación militar', radiusM: 350 },
  { qids: ['wd:Q134447', 'wd:Q15911738', 'wd:Q159719', 'wd:Q6558431', 'wd:Q1003207'], category: 'Planta eléctrica', radiusM: 300 },
  { qids: ['wd:Q3917681'], category: 'Sede diplomática', radiusM: 150 },
  { qids: ['wd:Q44782', 'wd:Q283202'], category: 'Puerto', radiusM: 300 },
];

async function runSparql(query) {
  const res = await fetch(`${SPARQL_URL}?query=${encodeURIComponent(query)}&format=json`, {
    headers: {
      Accept: 'application/sparql-results+json',
      'User-Agent': 'ZefyrioAIP/1.0 (https://zefyrio.nodyt.com)',
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Wikidata HTTP ${res.status}`);
  return await res.json();
}

async function buildCountry({ iso, countryQid, lang, authority, outFile }) {
  const seen = new Set();
  const features = [];
  const counts = {};

  for (const cat of CATEGORIES) {
    const values = cat.qids.join(' ');
    const sparql = `
SELECT DISTINCT ?item ?itemLabel ?coord WHERE {
  VALUES ?cls { ${values} }
  ?item wdt:P31 ?cls ;
        wdt:P17 ${countryQid} ;
        wdt:P625 ?coord .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "${lang},es,pt,en". }
} LIMIT 800
`;
    try {
      const json = await runSparql(sparql);
      let added = 0;
      for (const row of json.results?.bindings ?? []) {
        const name = String(row.itemLabel?.value ?? '').trim();
        if (!name || /^Q\d+$/.test(name)) continue;
        const m = String(row.coord?.value ?? '').match(/Point\(([-\d.]+)\s+([-\d.]+)\)/i);
        if (!m) continue;
        const lon = parseFloat(m[1]);
        const lat = parseFloat(m[2]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        const dedupKey = `${cat.category}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);
        const qid = String(row.item?.value ?? '').split('/').pop() || `${added}`;
        added++;
        counts[cat.category] = (counts[cat.category] ?? 0) + 1;
        features.push({
          type: 'Feature',
          properties: {
            name,
            type: 135,
            country: iso,
            category: cat.category,
            aip: {
              id: `${iso}-S-${qid}`,
              upper: '',
              lower: 'GND',
              remarks: `${cat.category}: no se permite volar drones sobre este sitio sensible sin autorización especial. La cobertura puede estar incompleta`,
              authority,
              airac: '2026-12-16',
              url: 'https://www.wikidata.org/',
            },
          },
          geometry: {
            type: 'Polygon',
            coordinates: [circleRing(lat, lon, cat.radiusM)],
          },
        });
      }
      console.log(`  [${iso}] ${cat.category}: +${added}`);
    } catch (err) {
      console.warn(`  [${iso}] ${cat.category} failed:`, err.message);
    }
  }

  const outPath = path.join(process.cwd(), 'public', 'data', 'aip', outFile);
  const raw = JSON.stringify({ type: 'FeatureCollection', features });
  await fs.writeFile(outPath, raw, 'utf8');
  console.log(`Saved ${outFile}: ${features.length} critical sites (${(raw.length / 1024).toFixed(0)} KB) ->`, counts);
}

async function main() {
  await buildCountry({ iso: 'MX', countryQid: 'wd:Q96', lang: 'es', authority: 'SICT-AFAC · Wikidata', outFile: 'mx-sensitive.geojson' });
  await buildCountry({ iso: 'BR', countryQid: 'wd:Q155', lang: 'pt', authority: 'DECEA · Wikidata', outFile: 'br-sensitive.geojson' });
}

main().catch((err) => { console.error(err); process.exit(1); });

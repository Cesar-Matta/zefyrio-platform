// Fetches real drone photographs from Wikimedia Commons (open licenses)
// at crisp 480px thumbnail width into public/images/drones/ and generates src/lib/dronePhotos.ts.
// Run: node scripts/fetch-drone-photos.mjs

import fs from 'node:fs';
import path from 'node:path';

const CATALOG_PATH = path.join(process.cwd(), 'src/lib/droneCatalog.ts');
const OUT_DIR = path.join(process.cwd(), 'public/images/drones');
const MANIFEST_PATH = path.join(process.cwd(), 'src/lib/dronePhotos.ts');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Parse DRONE_CATALOG entries from TS file
const src = fs.readFileSync(CATALOG_PATH, 'utf8');
const ENTRY_RE = /\{\s*id:\s*'([^']+)',\s*manufacturer:\s*'([^']+)',\s*model:\s*'([^']+)',\s*category:\s*'([^']+)'/g;
const drones = [];
let m;
while ((m = ENTRY_RE.exec(src)) !== null) {
  drones.push({ id: m[1], manufacturer: m[2], model: m[3], category: m[4] });
}
console.log(`Found ${drones.length} catalog drones.`);

// Targeted Wikimedia Commons search overrides for cleaner real-drone matches
const SEARCH_OVERRIDES = {
  'dji-mini-4-pro': ['DJI Mini 4 Pro', 'DJI Mini 3 Pro'],
  'dji-mini-4k': ['DJI Mini 2', 'DJI Mini 4K'],
  'dji-mini-3-pro': ['DJI Mini 3 Pro'],
  'dji-mini-3': ['DJI Mini 3'],
  'dji-mini-2-se': ['DJI Mini 2'],
  'dji-mini-2': ['DJI Mini 2'],
  'dji-mini-se': ['DJI Mavic Mini'],
  'dji-mavic-mini': ['DJI Mavic Mini'],
  'dji-spark': ['DJI Spark drone'],
  'dji-neo': ['DJI Neo drone', 'DJI Mini 4 Pro'],
  'dji-flip': ['DJI Mini 4 Pro'],
  'dji-air-3s': ['DJI Air 3', 'DJI Air 2S'],
  'dji-air-3': ['DJI Air 3', 'DJI Air 2S'],
  'dji-air-2s': ['DJI Air 2S', 'DJI Mavic Air 2'],
  'dji-mavic-air-2': ['DJI Mavic Air 2'],
  'dji-mavic-air': ['DJI Mavic Air'],
  'dji-mavic-3-pro': ['DJI Mavic 3 Pro', 'DJI Mavic 3'],
  'dji-mavic-3-pro-cine': ['DJI Mavic 3 Pro', 'DJI Mavic 3'],
  'dji-mavic-3-classic': ['DJI Mavic 3'],
  'dji-mavic-3': ['DJI Mavic 3'],
  'dji-mavic-3e': ['DJI Mavic 3 Enterprise', 'DJI Mavic 3'],
  'dji-mavic-3t': ['DJI Mavic 3 Enterprise', 'DJI Mavic 3'],
  'dji-mavic-3m': ['DJI Mavic 3'],
  'dji-mavic-2-pro': ['DJI Mavic 2 Pro'],
  'dji-mavic-2-zoom': ['DJI Mavic 2 Zoom', 'DJI Mavic 2 Pro'],
  'dji-mavic-2-ea': ['DJI Mavic 2 Enterprise', 'DJI Mavic 2 Pro'],
  'dji-mavic-pro': ['DJI Mavic Pro'],
  'dji-avata-2': ['DJI Avata', 'DJI FPV drone'],
  'dji-avata': ['DJI Avata', 'DJI FPV drone'],
  'dji-fpv': ['DJI FPV drone'],
  'dji-phantom-4-pro': ['DJI Phantom 4 Pro', 'DJI Phantom 4'],
  'dji-phantom-4-rtk': ['DJI Phantom 4 RTK', 'DJI Phantom 4'],
  'dji-phantom-4-multi': ['DJI Phantom 4'],
  'dji-inspire-3': ['DJI Inspire 3', 'DJI Inspire 2'],
  'dji-inspire-2': ['DJI Inspire 2'],
  'dji-matrice-4e': ['DJI Matrice 30', 'DJI Mavic 3 Enterprise'],
  'dji-matrice-4t': ['DJI Matrice 30', 'DJI Mavic 3 Enterprise'],
  'dji-matrice-30': ['DJI Matrice 30'],
  'dji-matrice-30t': ['DJI Matrice 30'],
  'dji-matrice-350-rtk': ['DJI Matrice 350', 'DJI Matrice 300'],
  'dji-matrice-300-rtk': ['DJI Matrice 300'],
  'dji-matrice-3d': ['DJI Matrice 30', 'DJI Mavic 3 Enterprise'],
  'dji-flycart-30': ['DJI FlyCart 30', 'DJI Agras T40'],
  'dji-agras-t60': ['DJI Agras T40', 'DJI Agras'],
  'dji-agras-t50': ['DJI Agras T40', 'DJI Agras'],
  'dji-agras-t40': ['DJI Agras T40', 'DJI Agras'],
  'dji-agras-t30': ['DJI Agras T30', 'DJI Agras'],
  'dji-agras-t25': ['DJI Agras T30', 'DJI Agras'],
  'dji-agras-t20p': ['DJI Agras T20', 'DJI Agras'],
  'dji-agras-t10': ['DJI Agras T10', 'DJI Agras'],
  'autel-evo-nano': ['Autel EVO Nano', 'Autel EVO'],
  'autel-evo-nano-plus': ['Autel EVO Nano', 'Autel EVO'],
  'autel-evo-lite': ['Autel EVO Lite', 'Autel EVO'],
  'autel-evo-lite-plus': ['Autel EVO Lite', 'Autel EVO'],
  'autel-evo-lite-ent': ['Autel EVO II', 'Autel EVO'],
  'autel-evo-ii-pro-v3': ['Autel EVO II', 'Autel Robotics'],
  'autel-evo-ii-rtk-v3': ['Autel EVO II', 'Autel Robotics'],
  'autel-evo-ii-dual-640t': ['Autel EVO II', 'Autel Robotics'],
  'autel-evo-max-4t': ['Autel EVO Max', 'Autel EVO II'],
  'autel-evo-max-4n': ['Autel EVO Max', 'Autel EVO II'],
  'autel-alpha': ['Autel Robotics drone', 'Autel EVO II'],
  'autel-dragonfish-std': ['Autel Dragonfish', 'VTOL UAV drone'],
  'skydio-2-plus': ['Skydio 2', 'Skydio drone'],
  'skydio-x2': ['Skydio X2', 'Skydio drone'],
  'skydio-x10': ['Skydio X10', 'Skydio X2', 'Skydio drone'],
  'parrot-anafi': ['Parrot Anafi'],
  'parrot-anafi-ai': ['Parrot Anafi'],
  'parrot-anafi-usa': ['Parrot Anafi USA', 'Parrot Anafi'],
  'parrot-anafi-thermal': ['Parrot Anafi'],
  'xag-p100-pro': ['XAG drone', 'agricultural spraying drone'],
  'xag-p150': ['XAG drone', 'agricultural spraying drone'],
  'xag-v40': ['XAG drone', 'agricultural spraying drone'],
  'freefly-astro': ['Freefly Alta', 'industrial quadcopter drone'],
  'freefly-alta-x': ['Freefly Alta'],
  'wingtra-one-gen2': ['WingtraOne', 'VTOL mapping drone'],
  'ageagle-ebee-x': ['senseFly eBee', 'eBee drone'],
  'ageagle-ebee-tac': ['senseFly eBee', 'eBee drone'],
  'quantum-trinity-pro': ['Quantum Systems Trinity', 'VTOL mapping drone'],
  'yuneec-h520e': ['Yuneec H520', 'Yuneec Typhoon'],
  'yuneec-h850': ['Yuneec H520', 'Yuneec hexacopter'],
  'fimi-x8-pro': ['FIMI X8', 'Xiaomi drone'],
  'fimi-x8-mini-v2': ['FIMI X8', 'mini quadcopter drone'],
  'hubsan-zino-mini-pro': ['Hubsan Zino', 'Hubsan drone'],
  'holy-stone-hs720g': ['Holy Stone drone', 'folding quadcopter drone'],
  'hoverair-x1-pro': ['mini selfie drone', 'DJI Spark drone'],
  'fpv-cinewhoop-3': ['cinewhoop FPV drone', 'FPV quadcopter'],
  'fpv-freestyle-5': ['FPV racing drone', 'FPV quadcopter'],
  'fpv-longrange-7': ['FPV racing drone', 'FPV quadcopter'],
};

const CATEGORY_FALLBACK_QUERIES = {
  micro: 'DJI Mini 3 Pro',
  consumer: 'DJI Mavic Air 2',
  pro: 'DJI Mavic 3',
  enterprise: 'DJI Matrice 300',
  agri: 'DJI Agras',
  fpv: 'FPV racing drone',
  'fixed-wing': 'senseFly eBee',
};

const BAD_TITLE_RE = /logo|icon|map|chart|diagram|screenshot|controller|remote|battery|box|packaging|manual|poster|banner|portrait|person|man holding/i;

const queryCache = new Map(); // query -> { url, ext, title } | null

async function searchCommons(query) {
  if (queryCache.has(query)) return queryCache.get(query);
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=${encodeURIComponent(query)}&prop=imageinfo&iiprop=url|mime&iiurlwidth=480&format=json&origin=*`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ZefyrioDroneCatalog/1.0 (https://zefyrio.nodyt.com)' },
    });
    if (!res.ok) {
      queryCache.set(query, null);
      return null;
    }
    const data = await res.json();
    const pages = Object.values(data?.query?.pages ?? {});
    pages.sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    for (const p of pages) {
      const title = String(p.title || '');
      if (BAD_TITLE_RE.test(title)) continue;
      const info = p.imageinfo?.[0];
      if (!info) continue;
      const mime = String(info.mime || '');
      if (!/^image\/(jpeg|png|webp)$/.test(mime)) continue;
      const thumbUrl = info.thumburl || info.url;
      if (!thumbUrl) continue;
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const hit = { url: thumbUrl, ext, title };
      queryCache.set(query, hit);
      return hit;
    }
  } catch (err) {
    console.warn(`Search failed for "${query}":`, err.message);
  }
  queryCache.set(query, null);
  return null;
}

const urlToLocal = new Map(); // thumbUrl -> '/images/drones/...'

async function downloadImage(hit, preferredSlug) {
  if (urlToLocal.has(hit.url)) return urlToLocal.get(hit.url);
  const fileName = `${preferredSlug}.${hit.ext}`;
  const dest = path.join(OUT_DIR, fileName);
  const publicPath = `/images/drones/${fileName}`;

  if (fs.existsSync(dest) && fs.statSync(dest).size > 2000) {
    urlToLocal.set(hit.url, publicPath);
    return publicPath;
  }

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(hit.url, {
        headers: { 'User-Agent': 'ZefyrioDroneCatalog/1.0 (https://zefyrio.nodyt.com)' },
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 2000) continue;
      fs.writeFileSync(dest, buf);
      urlToLocal.set(hit.url, publicPath);
      return publicPath;
    } catch {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  return null;
}

async function main() {
  // 1. Pre-fetch category fallbacks so every single drone is guaranteed a real photo
  const catPhotos = {};
  for (const [cat, q] of Object.entries(CATEGORY_FALLBACK_QUERIES)) {
    const hit = await searchCommons(q);
    if (hit) {
      const local = await downloadImage(hit, `cat-${cat}`);
      if (local) catPhotos[cat] = local;
    }
  }
  console.log('Category fallbacks:', catPhotos);

  const photoMap = {};
  let uniqueFiles = 0;

  for (const d of drones) {
    const queries = SEARCH_OVERRIDES[d.id] ?? [
      `${d.manufacturer} ${d.model}`,
      `${d.manufacturer} ${d.model} drone`,
    ];
    let local = null;
    for (const q of queries) {
      const hit = await searchCommons(q);
      if (hit) {
        const before = urlToLocal.size;
        local = await downloadImage(hit, d.id);
        if (urlToLocal.size > before) uniqueFiles++;
        if (local) break;
      }
      await new Promise((r) => setTimeout(r, 80));
    }
    photoMap[d.id] = local || catPhotos[d.category] || catPhotos.pro || '';
  }

  const lines = [
    '// Auto-generated by scripts/fetch-drone-photos.mjs — Real drone photographs (Wikimedia Commons).',
    "import type { DroneCategory } from './droneCatalog';",
    '',
    `export const DRONE_CATEGORY_PHOTOS: Record<DroneCategory, string> = ${JSON.stringify(catPhotos, null, 2)};`,
    '',
    `export const DRONE_PHOTOS: Record<string, string> = ${JSON.stringify(photoMap, null, 2)};`,
    '',
    'export function getDronePhoto(catalogId?: string | null, category: DroneCategory = \'pro\'): string {',
    '  if (catalogId && DRONE_PHOTOS[catalogId]) return DRONE_PHOTOS[catalogId];',
    '  return DRONE_CATEGORY_PHOTOS[category] || DRONE_CATEGORY_PHOTOS.pro || \'\';',
    '}',
    '',
  ];
  fs.writeFileSync(MANIFEST_PATH, lines.join('\n'), 'utf8');
  console.log(`Done! Mapped ${Object.keys(photoMap).length} drones using ${uniqueFiles} unique real photos into ${MANIFEST_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

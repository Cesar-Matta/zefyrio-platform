// Verified per-model drone photographs only — never assigns unrelated generic photos.
// Models without a dedicated verified photo return '' so the UI shows a clean minimalist spec card.

export const DRONE_PHOTOS: Record<string, string> = {
  'dji-mini-4k': '/images/drones/dji-mini-4k.jpg',
  'dji-mini-se': '/images/drones/dji-mini-se.jpg',
  'dji-mavic-mini': '/images/drones/dji-mini-se.jpg',
  'dji-spark': '/images/drones/dji-spark.jpg',
  'dji-mavic-pro': '/images/drones/dji-mavic-pro.jpg',
  'dji-avata-2': '/images/drones/dji-avata-2.jpg',
  'dji-phantom-4-pro': '/images/drones/dji-phantom-4-pro.jpg',
  'dji-phantom-4-rtk': '/images/drones/dji-phantom-4-rtk.jpg',
  'dji-inspire-3': '/images/drones/dji-inspire-3.jpg',
  'dji-matrice-350-rtk': '/images/drones/dji-matrice-350-rtk.jpg',
  'dji-agras-t30': '/images/drones/dji-agras-t30.jpg',
  'dji-agras-t20p': '/images/drones/dji-agras-t20p.jpg',
  'dji-agras-t10': '/images/drones/dji-agras-t10.jpg',
  'autel-evo-nano': '/images/drones/autel-evo-nano.jpg',
  'autel-evo-nano-plus': '/images/drones/autel-evo-nano.jpg',
  'autel-evo-lite': '/images/drones/autel-evo-lite.jpg',
  'autel-evo-lite-plus': '/images/drones/autel-evo-lite.jpg',
  'autel-evo-max-4t': '/images/drones/autel-evo-max-4t.jpg',
  'autel-evo-max-4n': '/images/drones/autel-evo-max-4t.jpg',
  'autel-alpha': '/images/drones/autel-alpha.jpg',
  'autel-dragonfish-std': '/images/drones/autel-dragonfish-std.jpg',
  'skydio-2-plus': '/images/drones/skydio-2-plus.jpg',
  'skydio-x2': '/images/drones/skydio-x2.jpg',
  'skydio-x10': '/images/drones/skydio-x10.jpg',
  'potensic-atom-se': '/images/drones/potensic-atom-se.jpg',
  'parrot-anafi': '/images/drones/parrot-anafi.jpg',
  'xag-p100-pro': '/images/drones/xag-p100-pro.jpg',
  'freefly-astro': '/images/drones/freefly-astro.jpg',
  'wingtra-one-gen2': '/images/drones/wingtra-one-gen2.jpg',
  'quantum-trinity-pro': '/images/drones/quantum-trinity-pro.jpg',
  'yuneec-h520e': '/images/drones/yuneec-h520e.jpg',
  'fimi-x8-pro': '/images/drones/fimi-x8-pro.jpg',
  'fimi-x8-mini-v2': '/images/drones/fimi-x8-mini-v2.jpg',
  'hubsan-zino-mini-pro': '/images/drones/hubsan-zino-mini-pro.jpg',
  'hoverair-x1-pro': '/images/drones/hoverair-x1-pro.jpg',
  'fpv-cinewhoop-3': '/images/drones/fpv-cinewhoop-3.png',
  'fpv-freestyle-5': '/images/drones/fpv-freestyle-5.jpg',
};

/** Returns the verified photo path for a specific model, or '' if none exists yet. */
export function getDronePhoto(catalogId?: string | null): string {
  if (catalogId && DRONE_PHOTOS[catalogId]) return DRONE_PHOTOS[catalogId];
  return '';
}

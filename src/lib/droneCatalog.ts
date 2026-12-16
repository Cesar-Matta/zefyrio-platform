// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Catálogo de 92 modelos de drones (DJI, Autel, Skydio,
// Potensic, Parrot, Freefly, FIMI, Wingtra, FPV y Agro)
//
// Valores de referencia del fabricante (MTOW, viento máximo, tiempo
// de vuelo, velocidad crucero y alcance). El piloto siempre puede
// ajustarlos manualmente en "Mis drones".
// ═══════════════════════════════════════════════════════════════════

export type DroneCategory = 'micro' | 'consumer' | 'pro' | 'enterprise' | 'agri' | 'fpv' | 'fixed-wing';

export interface CatalogDrone {
  id: string;
  manufacturer: string;
  model: string;
  category: DroneCategory;
  mtowG: number;
  maxWindKmh: number;
  flightTimeMin: number;
  cruiseSpeedKmh: number;
  radioRangeKm: number;
}

export const DRONE_CATALOG: CatalogDrone[] = [
  // ── DJI Micro / Neo / Flip / Mini ──
  { id: 'dji-neo', manufacturer: 'DJI', model: 'Neo', category: 'micro', mtowG: 135, maxWindKmh: 29, flightTimeMin: 18, cruiseSpeedKmh: 28, radioRangeKm: 7 },
  { id: 'dji-flip', manufacturer: 'DJI', model: 'Flip', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 43, radioRangeKm: 13 },
  { id: 'dji-mini-4-pro', manufacturer: 'DJI', model: 'Mini 4 Pro', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 34, cruiseSpeedKmh: 57, radioRangeKm: 20 },
  { id: 'dji-mini-4k', manufacturer: 'DJI', model: 'Mini 4K', category: 'micro', mtowG: 246, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 57, radioRangeKm: 10 },
  { id: 'dji-mini-3-pro', manufacturer: 'DJI', model: 'Mini 3 Pro', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 34, cruiseSpeedKmh: 57, radioRangeKm: 12 },
  { id: 'dji-mini-3', manufacturer: 'DJI', model: 'Mini 3', category: 'micro', mtowG: 248, maxWindKmh: 38, flightTimeMin: 38, cruiseSpeedKmh: 57, radioRangeKm: 10 },
  { id: 'dji-mini-2-se', manufacturer: 'DJI', model: 'Mini 2 SE', category: 'micro', mtowG: 246, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 57, radioRangeKm: 10 },
  { id: 'dji-mini-2', manufacturer: 'DJI', model: 'Mini 2', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 57, radioRangeKm: 10 },
  { id: 'dji-mini-se', manufacturer: 'DJI', model: 'Mini SE', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 30, cruiseSpeedKmh: 46, radioRangeKm: 4 },
  { id: 'dji-mavic-mini', manufacturer: 'DJI', model: 'Mavic Mini', category: 'micro', mtowG: 249, maxWindKmh: 29, flightTimeMin: 30, cruiseSpeedKmh: 46, radioRangeKm: 4 },
  { id: 'dji-spark', manufacturer: 'DJI', model: 'Spark', category: 'consumer', mtowG: 300, maxWindKmh: 29, flightTimeMin: 16, cruiseSpeedKmh: 50, radioRangeKm: 2 },

  // ── DJI Air ──
  { id: 'dji-air-3s', manufacturer: 'DJI', model: 'Air 3S', category: 'pro', mtowG: 724, maxWindKmh: 43, flightTimeMin: 45, cruiseSpeedKmh: 75, radioRangeKm: 20 },
  { id: 'dji-air-3', manufacturer: 'DJI', model: 'Air 3', category: 'pro', mtowG: 720, maxWindKmh: 43, flightTimeMin: 46, cruiseSpeedKmh: 75, radioRangeKm: 20 },
  { id: 'dji-air-2s', manufacturer: 'DJI', model: 'Air 2S', category: 'pro', mtowG: 595, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 68, radioRangeKm: 12 },
  { id: 'dji-mavic-air-2', manufacturer: 'DJI', model: 'Mavic Air 2', category: 'consumer', mtowG: 570, maxWindKmh: 38, flightTimeMin: 34, cruiseSpeedKmh: 68, radioRangeKm: 10 },
  { id: 'dji-mavic-air', manufacturer: 'DJI', model: 'Mavic Air', category: 'consumer', mtowG: 430, maxWindKmh: 36, flightTimeMin: 21, cruiseSpeedKmh: 68, radioRangeKm: 4 },

  // ── DJI Mavic ──
  { id: 'dji-mavic-3-pro', manufacturer: 'DJI', model: 'Mavic 3 Pro', category: 'pro', mtowG: 958, maxWindKmh: 43, flightTimeMin: 43, cruiseSpeedKmh: 75, radioRangeKm: 15 },
  { id: 'dji-mavic-3-pro-cine', manufacturer: 'DJI', model: 'Mavic 3 Pro Cine', category: 'pro', mtowG: 963, maxWindKmh: 43, flightTimeMin: 43, cruiseSpeedKmh: 75, radioRangeKm: 15 },
  { id: 'dji-mavic-3-classic', manufacturer: 'DJI', model: 'Mavic 3 Classic', category: 'pro', mtowG: 895, maxWindKmh: 43, flightTimeMin: 46, cruiseSpeedKmh: 75, radioRangeKm: 15 },
  { id: 'dji-mavic-3', manufacturer: 'DJI', model: 'Mavic 3', category: 'pro', mtowG: 895, maxWindKmh: 43, flightTimeMin: 46, cruiseSpeedKmh: 75, radioRangeKm: 15 },
  { id: 'dji-mavic-3e', manufacturer: 'DJI', model: 'Mavic 3 Enterprise (3E)', category: 'enterprise', mtowG: 915, maxWindKmh: 43, flightTimeMin: 45, cruiseSpeedKmh: 75, radioRangeKm: 15 },
  { id: 'dji-mavic-3t', manufacturer: 'DJI', model: 'Mavic 3 Thermal (3T)', category: 'enterprise', mtowG: 920, maxWindKmh: 43, flightTimeMin: 45, cruiseSpeedKmh: 75, radioRangeKm: 15 },
  { id: 'dji-mavic-3m', manufacturer: 'DJI', model: 'Mavic 3 Multispectral (3M)', category: 'agri', mtowG: 951, maxWindKmh: 43, flightTimeMin: 43, cruiseSpeedKmh: 75, radioRangeKm: 15 },
  { id: 'dji-mavic-2-pro', manufacturer: 'DJI', model: 'Mavic 2 Pro', category: 'pro', mtowG: 907, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 72, radioRangeKm: 10 },
  { id: 'dji-mavic-2-zoom', manufacturer: 'DJI', model: 'Mavic 2 Zoom', category: 'pro', mtowG: 905, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 72, radioRangeKm: 10 },
  { id: 'dji-mavic-2-ea', manufacturer: 'DJI', model: 'Mavic 2 Enterprise Advanced', category: 'enterprise', mtowG: 909, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 72, radioRangeKm: 10 },
  { id: 'dji-mavic-pro', manufacturer: 'DJI', model: 'Mavic Pro / Platinum', category: 'consumer', mtowG: 734, maxWindKmh: 36, flightTimeMin: 27, cruiseSpeedKmh: 65, radioRangeKm: 7 },

  // ── DJI FPV / Avata ──
  { id: 'dji-avata-2', manufacturer: 'DJI', model: 'Avata 2', category: 'fpv', mtowG: 377, maxWindKmh: 38, flightTimeMin: 23, cruiseSpeedKmh: 97, radioRangeKm: 13 },
  { id: 'dji-avata', manufacturer: 'DJI', model: 'Avata', category: 'fpv', mtowG: 410, maxWindKmh: 38, flightTimeMin: 18, cruiseSpeedKmh: 97, radioRangeKm: 10 },
  { id: 'dji-fpv', manufacturer: 'DJI', model: 'FPV Combo', category: 'fpv', mtowG: 795, maxWindKmh: 49, flightTimeMin: 20, cruiseSpeedKmh: 140, radioRangeKm: 10 },

  // ── DJI Phantom / Inspire ──
  { id: 'dji-phantom-4-pro', manufacturer: 'DJI', model: 'Phantom 4 Pro V2.0', category: 'pro', mtowG: 1375, maxWindKmh: 36, flightTimeMin: 30, cruiseSpeedKmh: 72, radioRangeKm: 10 },
  { id: 'dji-phantom-4-rtk', manufacturer: 'DJI', model: 'Phantom 4 RTK', category: 'enterprise', mtowG: 1391, maxWindKmh: 36, flightTimeMin: 30, cruiseSpeedKmh: 58, radioRangeKm: 7 },
  { id: 'dji-phantom-4-multi', manufacturer: 'DJI', model: 'P4 Multispectral', category: 'agri', mtowG: 1487, maxWindKmh: 36, flightTimeMin: 27, cruiseSpeedKmh: 58, radioRangeKm: 7 },
  { id: 'dji-inspire-3', manufacturer: 'DJI', model: 'Inspire 3', category: 'pro', mtowG: 3995, maxWindKmh: 50, flightTimeMin: 28, cruiseSpeedKmh: 94, radioRangeKm: 15 },
  { id: 'dji-inspire-2', manufacturer: 'DJI', model: 'Inspire 2', category: 'pro', mtowG: 3440, maxWindKmh: 36, flightTimeMin: 27, cruiseSpeedKmh: 94, radioRangeKm: 7 },

  // ── DJI Matrice Enterprise ──
  { id: 'dji-matrice-4e', manufacturer: 'DJI', model: 'Matrice 4E', category: 'enterprise', mtowG: 1219, maxWindKmh: 43, flightTimeMin: 49, cruiseSpeedKmh: 75, radioRangeKm: 25 },
  { id: 'dji-matrice-4t', manufacturer: 'DJI', model: 'Matrice 4T', category: 'enterprise', mtowG: 1219, maxWindKmh: 43, flightTimeMin: 49, cruiseSpeedKmh: 75, radioRangeKm: 25 },
  { id: 'dji-matrice-30', manufacturer: 'DJI', model: 'Matrice 30', category: 'enterprise', mtowG: 3770, maxWindKmh: 43, flightTimeMin: 41, cruiseSpeedKmh: 82, radioRangeKm: 15 },
  { id: 'dji-matrice-30t', manufacturer: 'DJI', model: 'Matrice 30T', category: 'enterprise', mtowG: 3770, maxWindKmh: 43, flightTimeMin: 41, cruiseSpeedKmh: 82, radioRangeKm: 15 },
  { id: 'dji-matrice-350-rtk', manufacturer: 'DJI', model: 'Matrice 350 RTK', category: 'enterprise', mtowG: 9200, maxWindKmh: 43, flightTimeMin: 55, cruiseSpeedKmh: 82, radioRangeKm: 20 },
  { id: 'dji-matrice-300-rtk', manufacturer: 'DJI', model: 'Matrice 300 RTK', category: 'enterprise', mtowG: 9000, maxWindKmh: 43, flightTimeMin: 55, cruiseSpeedKmh: 82, radioRangeKm: 15 },
  { id: 'dji-matrice-3d', manufacturer: 'DJI', model: 'Matrice 3D / 3TD (Dock 2)', category: 'enterprise', mtowG: 1410, maxWindKmh: 43, flightTimeMin: 50, cruiseSpeedKmh: 75, radioRangeKm: 10 },
  { id: 'dji-flycart-30', manufacturer: 'DJI', model: 'FlyCart 30', category: 'enterprise', mtowG: 95000, maxWindKmh: 43, flightTimeMin: 28, cruiseSpeedKmh: 72, radioRangeKm: 20 },

  // ── DJI Agras (Fumigación / Agro) ──
  { id: 'dji-agras-t60', manufacturer: 'DJI', model: 'Agras T60', category: 'agri', mtowG: 103000, maxWindKmh: 29, flightTimeMin: 14, cruiseSpeedKmh: 36, radioRangeKm: 2 },
  { id: 'dji-agras-t50', manufacturer: 'DJI', model: 'Agras T50', category: 'agri', mtowG: 92000, maxWindKmh: 29, flightTimeMin: 15, cruiseSpeedKmh: 36, radioRangeKm: 2 },
  { id: 'dji-agras-t40', manufacturer: 'DJI', model: 'Agras T40', category: 'agri', mtowG: 90000, maxWindKmh: 29, flightTimeMin: 14, cruiseSpeedKmh: 36, radioRangeKm: 2 },
  { id: 'dji-agras-t30', manufacturer: 'DJI', model: 'Agras T30', category: 'agri', mtowG: 66500, maxWindKmh: 29, flightTimeMin: 12, cruiseSpeedKmh: 36, radioRangeKm: 2 },
  { id: 'dji-agras-t25', manufacturer: 'DJI', model: 'Agras T25', category: 'agri', mtowG: 52000, maxWindKmh: 29, flightTimeMin: 15, cruiseSpeedKmh: 36, radioRangeKm: 2 },
  { id: 'dji-agras-t20p', manufacturer: 'DJI', model: 'Agras T20P', category: 'agri', mtowG: 52000, maxWindKmh: 29, flightTimeMin: 14, cruiseSpeedKmh: 36, radioRangeKm: 2 },
  { id: 'dji-agras-t10', manufacturer: 'DJI', model: 'Agras T10', category: 'agri', mtowG: 24800, maxWindKmh: 29, flightTimeMin: 12, cruiseSpeedKmh: 36, radioRangeKm: 2 },

  // ── Autel Robotics ──
  { id: 'autel-evo-nano', manufacturer: 'Autel', model: 'EVO Nano', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 28, cruiseSpeedKmh: 54, radioRangeKm: 10 },
  { id: 'autel-evo-nano-plus', manufacturer: 'Autel', model: 'EVO Nano+', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 28, cruiseSpeedKmh: 54, radioRangeKm: 10 },
  { id: 'autel-evo-lite', manufacturer: 'Autel', model: 'EVO Lite', category: 'pro', mtowG: 835, maxWindKmh: 43, flightTimeMin: 40, cruiseSpeedKmh: 65, radioRangeKm: 12 },
  { id: 'autel-evo-lite-plus', manufacturer: 'Autel', model: 'EVO Lite+', category: 'pro', mtowG: 835, maxWindKmh: 43, flightTimeMin: 40, cruiseSpeedKmh: 65, radioRangeKm: 12 },
  { id: 'autel-evo-lite-ent', manufacturer: 'Autel', model: 'EVO Lite 640T Enterprise', category: 'enterprise', mtowG: 866, maxWindKmh: 43, flightTimeMin: 40, cruiseSpeedKmh: 65, radioRangeKm: 12 },
  { id: 'autel-evo-ii-pro-v3', manufacturer: 'Autel', model: 'EVO II Pro V3', category: 'pro', mtowG: 1191, maxWindKmh: 43, flightTimeMin: 40, cruiseSpeedKmh: 72, radioRangeKm: 15 },
  { id: 'autel-evo-ii-rtk-v3', manufacturer: 'Autel', model: 'EVO II Pro RTK V3', category: 'enterprise', mtowG: 1237, maxWindKmh: 43, flightTimeMin: 38, cruiseSpeedKmh: 72, radioRangeKm: 15 },
  { id: 'autel-evo-ii-dual-640t', manufacturer: 'Autel', model: 'EVO II Dual 640T V3', category: 'enterprise', mtowG: 1209, maxWindKmh: 43, flightTimeMin: 38, cruiseSpeedKmh: 72, radioRangeKm: 15 },
  { id: 'autel-evo-max-4t', manufacturer: 'Autel', model: 'EVO Max 4T', category: 'enterprise', mtowG: 1620, maxWindKmh: 43, flightTimeMin: 42, cruiseSpeedKmh: 82, radioRangeKm: 20 },
  { id: 'autel-evo-max-4n', manufacturer: 'Autel', model: 'EVO Max 4N', category: 'enterprise', mtowG: 1665, maxWindKmh: 43, flightTimeMin: 42, cruiseSpeedKmh: 82, radioRangeKm: 20 },
  { id: 'autel-alpha', manufacturer: 'Autel', model: 'Autel Alpha', category: 'enterprise', mtowG: 6480, maxWindKmh: 43, flightTimeMin: 40, cruiseSpeedKmh: 90, radioRangeKm: 30 },
  { id: 'autel-dragonfish-std', manufacturer: 'Autel', model: 'Dragonfish Standard', category: 'fixed-wing', mtowG: 7500, maxWindKmh: 43, flightTimeMin: 120, cruiseSpeedKmh: 108, radioRangeKm: 30 },

  // ── Skydio ──
  { id: 'skydio-2-plus', manufacturer: 'Skydio', model: 'Skydio 2+', category: 'pro', mtowG: 800, maxWindKmh: 40, flightTimeMin: 27, cruiseSpeedKmh: 58, radioRangeKm: 6 },
  { id: 'skydio-x2', manufacturer: 'Skydio', model: 'Skydio X2D / X2E', category: 'enterprise', mtowG: 1325, maxWindKmh: 37, flightTimeMin: 35, cruiseSpeedKmh: 58, radioRangeKm: 10 },
  { id: 'skydio-x10', manufacturer: 'Skydio', model: 'Skydio X10', category: 'enterprise', mtowG: 2110, maxWindKmh: 46, flightTimeMin: 40, cruiseSpeedKmh: 72, radioRangeKm: 12 },

  // ── Potensic ──
  { id: 'potensic-atom-2', manufacturer: 'Potensic', model: 'ATOM 2', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 32, cruiseSpeedKmh: 57, radioRangeKm: 10 },
  { id: 'potensic-atom', manufacturer: 'Potensic', model: 'ATOM (3-Axis)', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 32, cruiseSpeedKmh: 57, radioRangeKm: 6 },
  { id: 'potensic-atom-se', manufacturer: 'Potensic', model: 'ATOM SE', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 57, radioRangeKm: 4 },
  { id: 'potensic-atom-lt', manufacturer: 'Potensic', model: 'ATOM LT', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 40, cruiseSpeedKmh: 54, radioRangeKm: 4 },

  // ── Parrot ──
  { id: 'parrot-anafi', manufacturer: 'Parrot', model: 'ANAFI', category: 'consumer', mtowG: 320, maxWindKmh: 50, flightTimeMin: 25, cruiseSpeedKmh: 55, radioRangeKm: 4 },
  { id: 'parrot-anafi-ai', manufacturer: 'Parrot', model: 'ANAFI Ai', category: 'enterprise', mtowG: 898, maxWindKmh: 50, flightTimeMin: 32, cruiseSpeedKmh: 61, radioRangeKm: 10 },
  { id: 'parrot-anafi-usa', manufacturer: 'Parrot', model: 'ANAFI USA', category: 'enterprise', mtowG: 500, maxWindKmh: 53, flightTimeMin: 32, cruiseSpeedKmh: 53, radioRangeKm: 4 },
  { id: 'parrot-anafi-thermal', manufacturer: 'Parrot', model: 'ANAFI Thermal', category: 'enterprise', mtowG: 315, maxWindKmh: 50, flightTimeMin: 26, cruiseSpeedKmh: 55, radioRangeKm: 4 },

  // ── XAG (Agro) ──
  { id: 'xag-p100-pro', manufacturer: 'XAG', model: 'P100 Pro', category: 'agri', mtowG: 110000, maxWindKmh: 29, flightTimeMin: 14, cruiseSpeedKmh: 48, radioRangeKm: 2 },
  { id: 'xag-p150', manufacturer: 'XAG', model: 'P150', category: 'agri', mtowG: 135000, maxWindKmh: 29, flightTimeMin: 15, cruiseSpeedKmh: 50, radioRangeKm: 2 },
  { id: 'xag-v40', manufacturer: 'XAG', model: 'V40', category: 'agri', mtowG: 48000, maxWindKmh: 29, flightTimeMin: 13, cruiseSpeedKmh: 36, radioRangeKm: 2 },

  // ── Freefly / Enterprise / Fixed-Wing ──
  { id: 'freefly-astro', manufacturer: 'Freefly', model: 'Astro', category: 'enterprise', mtowG: 8700, maxWindKmh: 43, flightTimeMin: 37, cruiseSpeedKmh: 54, radioRangeKm: 10 },
  { id: 'freefly-alta-x', manufacturer: 'Freefly', model: 'Alta X', category: 'enterprise', mtowG: 34800, maxWindKmh: 45, flightTimeMin: 35, cruiseSpeedKmh: 95, radioRangeKm: 10 },
  { id: 'wingtra-one-gen2', manufacturer: 'Wingtra', model: 'WingtraOne GEN II', category: 'fixed-wing', mtowG: 4500, maxWindKmh: 45, flightTimeMin: 59, cruiseSpeedKmh: 58, radioRangeKm: 10 },
  { id: 'ageagle-ebee-x', manufacturer: 'AgEagle', model: 'eBee X', category: 'fixed-wing', mtowG: 1600, maxWindKmh: 46, flightTimeMin: 90, cruiseSpeedKmh: 65, radioRangeKm: 8 },
  { id: 'ageagle-ebee-tac', manufacturer: 'AgEagle', model: 'eBee TAC', category: 'fixed-wing', mtowG: 1600, maxWindKmh: 46, flightTimeMin: 90, cruiseSpeedKmh: 65, radioRangeKm: 8 },
  { id: 'quantum-trinity-pro', manufacturer: 'Quantum Systems', model: 'Trinity Pro', category: 'fixed-wing', mtowG: 5750, maxWindKmh: 40, flightTimeMin: 90, cruiseSpeedKmh: 65, radioRangeKm: 10 },
  { id: 'yuneec-h520e', manufacturer: 'Yuneec', model: 'H520E', category: 'enterprise', mtowG: 1860, maxWindKmh: 45, flightTimeMin: 28, cruiseSpeedKmh: 72, radioRangeKm: 6 },
  { id: 'yuneec-h850', manufacturer: 'Yuneec', model: 'H850 RTK', category: 'enterprise', mtowG: 8800, maxWindKmh: 45, flightTimeMin: 55, cruiseSpeedKmh: 72, radioRangeKm: 15 },

  // ── FIMI / Hubsan / Holy Stone / HoverAir / BetaFPV / Custom FPV ──
  { id: 'fimi-x8-pro', manufacturer: 'FIMI', model: 'X8 Pro', category: 'consumer', mtowG: 780, maxWindKmh: 45, flightTimeMin: 40, cruiseSpeedKmh: 65, radioRangeKm: 15 },
  { id: 'fimi-x8-mini-v2', manufacturer: 'FIMI', model: 'X8 Mini V2', category: 'micro', mtowG: 245, maxWindKmh: 38, flightTimeMin: 31, cruiseSpeedKmh: 57, radioRangeKm: 9 },
  { id: 'hubsan-zino-mini-pro', manufacturer: 'Hubsan', model: 'Zino Mini Pro', category: 'micro', mtowG: 249, maxWindKmh: 38, flightTimeMin: 40, cruiseSpeedKmh: 57, radioRangeKm: 10 },
  { id: 'holy-stone-hs720g', manufacturer: 'Holy Stone', model: 'HS720G', category: 'consumer', mtowG: 377, maxWindKmh: 30, flightTimeMin: 26, cruiseSpeedKmh: 40, radioRangeKm: 1 },
  { id: 'hoverair-x1-pro', manufacturer: 'ZeroZero', model: 'HOVERAir X1 PRO / PROMAX', category: 'micro', mtowG: 192, maxWindKmh: 38, flightTimeMin: 16, cruiseSpeedKmh: 42, radioRangeKm: 1 },
  { id: 'fpv-cinewhoop-3', manufacturer: 'Custom FPV', model: 'Cinewhoop 3" (Sub-250g)', category: 'fpv', mtowG: 248, maxWindKmh: 32, flightTimeMin: 7, cruiseSpeedKmh: 70, radioRangeKm: 3 },
  { id: 'fpv-freestyle-5', manufacturer: 'Custom FPV', model: 'FPV 5" Freestyle / Cine', category: 'fpv', mtowG: 680, maxWindKmh: 50, flightTimeMin: 8, cruiseSpeedKmh: 130, radioRangeKm: 5 },
  { id: 'fpv-longrange-7', manufacturer: 'Custom FPV', model: 'FPV 7" Long Range', category: 'fpv', mtowG: 1150, maxWindKmh: 52, flightTimeMin: 22, cruiseSpeedKmh: 110, radioRangeKm: 15 },
];

/** Filter catalog by free text (manufacturer, model, category). Returns all matching models (no 12-item cap). */
export function searchDroneCatalog(query: string): CatalogDrone[] {
  const q = query.trim().toLowerCase();
  if (!q) return DRONE_CATALOG;
  const terms = q.split(/\s+/).filter(Boolean);
  return DRONE_CATALOG.filter((d) => {
    const hay = `${d.manufacturer} ${d.model} ${d.category}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

/** Matches a pilot's saved drone to its closest catalog entry for real photo lookup. */
export function matchCatalogDrone(drone: { manufacturer?: string | null; model?: string | null }): CatalogDrone | null {
  const model = (drone.model ?? '').trim().toLowerCase();
  const mfg = (drone.manufacturer ?? '').trim().toLowerCase();
  if (!model) return null;
  const exact = DRONE_CATALOG.find(
    (c) => c.model.toLowerCase() === model && (!mfg || c.manufacturer.toLowerCase() === mfg),
  );
  if (exact) return exact;
  const partial = DRONE_CATALOG.find(
    (c) => model.includes(c.model.toLowerCase()) || c.model.toLowerCase().includes(model),
  );
  return partial ?? null;
}

// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — País de una posición (navegador)
//
// Se usa para saber si el AIP oficial de respaldo cubre el lugar del piloto.
// Fuentes, en orden: BigDataCloud (la misma que ya da el nombre del lugar)
// y, si falla, Nominatim (OpenStreetMap). Si ninguna responde, devuelve null
// y la app no da el espacio aéreo por verificado. Nunca se adivina el país.
// ═══════════════════════════════════════════════════════════════════
import { fetchWithTimeout } from '@/lib/api/fetchWithTimeout';

const cache = new Map<string, Promise<string | null>>();

// ~1 km de rejilla: el país no cambia al moverse unos metros.
const keyFor = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`;

async function lookup(lat: number, lon: number): Promise<string | null> {
  try {
    const r = await fetchWithTimeout(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=es`,
      {}, 3000,
    );
    if (r.ok) {
      const d = await r.json() as { countryCode?: string };
      if (d.countryCode && /^[A-Za-z]{2}$/.test(d.countryCode)) return d.countryCode.toUpperCase();
    }
  } catch { /* probar la siguiente fuente */ }
  try {
    const r = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=3`,
      {}, 3000,
    );
    if (r.ok) {
      const d = await r.json() as { address?: { country_code?: string } };
      const cc = d.address?.country_code;
      if (cc && /^[A-Za-z]{2}$/.test(cc)) return cc.toUpperCase();
    }
  } catch { /* sin país */ }
  return null;
}

/** Código ISO de dos letras del país en esa posición, o null si no se sabe. */
export function countryCodeAt(lat: number, lon: number): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return Promise.resolve(null);
  const k = keyFor(lat, lon);
  let p = cache.get(k);
  if (!p) {
    p = lookup(lat, lon).then((cc) => {
      if (cc === null) cache.delete(k); // reintentar la próxima vez
      return cc;
    });
    cache.set(k, p);
  }
  return p;
}

/** URL de /api/notams con el país, cuando se conoce. */
export async function notamsUrl(lat: number, lon: number, radiusNm: number): Promise<string> {
  const cc = await countryCodeAt(lat, lon);
  return `/api/notams?lat=${lat}&lon=${lon}&radius=${radiusNm}${cc ? `&country=${cc}` : ''}`;
}

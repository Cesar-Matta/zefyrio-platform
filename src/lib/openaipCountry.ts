// OpenAIP: datos de un país (zonas, obstáculos, sitios de vuelo libre,
// radioayudas). Solo en el servidor.
//
// Por qué por país: Cloudflare, delante de api.core.openaip.net, bloquea con
// un 403 en HTML toda búsqueda por ubicación (`bbox` o `pos`), con clave o sin
// ella. La búsqueda por `country` sí responde. Se pide el país entero y cada
// ruta elige después las zonas que le sirven.

/** Campos que usamos de cada zona de OpenAIP. */
export interface OpenAipItem {
  _id?: string; name?: string; type?: number; icaoClass?: number; activity?: number;
  upperLimit?: unknown; lowerLimit?: unknown; geometry?: unknown; country?: string;
  [k: string]: unknown;
}

export type OpenAipResult =
  | { status: 'ok'; items: OpenAipItem[] }
  // empty: OpenAIP no tiene zonas de ese país (p. ej. Honduras). No es "libre".
  // too_big: el país no cabe en una página (EE. UU.: miles de zonas).
  | { status: 'no_key' | 'no_country' | 'empty' | 'too_big' | 'error' | `http_${number}` };

export type OpenAipEndpoint = 'airspaces' | 'obstacles' | 'hang-glidings' | 'navaids';

// Las zonas pesan (Colombia: ~350 KB con 109): 500 mantiene la respuesta bajo
// el límite de 2 MB de la caché de fetch de Next. Los puntos pesan ~0,6 KB.
const MAX_ITEMS: Record<OpenAipEndpoint, number> = {
  airspaces: 500, obstacles: 1000, 'hang-glidings': 1000, navaids: 1000,
};

export async function fetchOpenAipCountry(
  country: string | null | undefined,
  endpoint: OpenAipEndpoint = 'airspaces',
): Promise<OpenAipResult> {
  const max = MAX_ITEMS[endpoint];
  const apiKey = process.env.OPENAIP_API_KEY;
  if (!apiKey) return { status: 'no_key' };
  const cc = (country ?? '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return { status: 'no_country' };
  try {
    const res = await fetch(`https://api.core.openaip.net/api/${endpoint}?country=${cc}&limit=${max}`, {
      headers: { 'x-openaip-api-key': apiKey, Accept: 'application/json' },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { status: `http_${res.status}` };
    const data = await res.json() as { items?: OpenAipItem[]; totalCount?: number };
    const items = (data.items ?? []).filter((i) => i?.geometry);
    if ((data.totalCount ?? 0) > max) return { status: 'too_big' };
    if (items.length === 0) return { status: 'empty' };
    return { status: 'ok', items };
  } catch {
    return { status: 'error' };
  }
}

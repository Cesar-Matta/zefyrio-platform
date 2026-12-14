// OpenAIP: zonas de espacio aéreo de un país (solo en el servidor).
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

// Colombia ocupa ~350 KB con 109 zonas. 500 zonas mantiene la respuesta bajo
// el límite de 2 MB de la caché de fetch de Next.
const MAX_ITEMS = 500;

export async function fetchOpenAipCountry(country: string | null | undefined): Promise<OpenAipResult> {
  const apiKey = process.env.OPENAIP_API_KEY;
  if (!apiKey) return { status: 'no_key' };
  const cc = (country ?? '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return { status: 'no_country' };
  try {
    const res = await fetch(`https://api.core.openaip.net/api/airspaces?country=${cc}&limit=${MAX_ITEMS}`, {
      headers: { 'x-openaip-api-key': apiKey, Accept: 'application/json' },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { status: `http_${res.status}` };
    const data = await res.json() as { items?: OpenAipItem[]; totalCount?: number };
    const items = (data.items ?? []).filter((i) => i?.geometry);
    if ((data.totalCount ?? 0) > MAX_ITEMS) return { status: 'too_big' };
    if (items.length === 0) return { status: 'empty' };
    return { status: 'ok', items };
  } catch {
    return { status: 'error' };
  }
}

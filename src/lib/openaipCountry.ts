// OpenAIP: datos de un país (zonas, obstáculos, sitios de vuelo libre,
// radioayudas). Solo en el servidor.
//
// Por qué por país: Cloudflare, delante de api.core.openaip.net, bloquea con
// un 403 en HTML toda búsqueda por ubicación (`bbox` o `pos`), con clave o sin
// ella. La búsqueda por `country` sí responde. Paginamos el país entero (hasta
// 6,000 zonas / 5,000 puntos) con caché en memoria de 1 hora en el servidor,
// evitando el tope de 2 MB de la caché de fetch de Next.js.

/** Campos que usamos de cada zona/punto de OpenAIP. */
export interface OpenAipItem {
  _id?: string; name?: string; type?: number; icaoClass?: number; activity?: number;
  upperLimit?: unknown; lowerLimit?: unknown; geometry?: unknown; country?: string;
  [k: string]: unknown;
}

export type OpenAipResult =
  | { status: 'ok'; items: OpenAipItem[] }
  // empty: OpenAIP no tiene zonas de ese país (p. ej. Honduras). No es "libre".
  // too_big: el país excede el tope de paginación (p. ej. EE. UU. -> usa FAA oficial).
  | { status: 'no_key' | 'no_country' | 'empty' | 'too_big' | 'error' | `http_${number}` };

export type OpenAipEndpoint = 'airspaces' | 'obstacles' | 'hang-glidings' | 'navaids';

const PAGE_LIMIT = 1000;
const MAX_PAGES: Record<OpenAipEndpoint, number> = {
  airspaces: 6,       // hasta 6,000 zonas (cubre BR, ES, FR, DE, UK, CA, AR, CL, etc.)
  obstacles: 5,       // hasta 5,000 obstáculos
  'hang-glidings': 5, // hasta 5,000 sitios de vuelo libre
  navaids: 5,         // hasta 5,000 radioayudas
};

const TTL_MS = 60 * 60 * 1000; // 1 hora
const MAX_CACHE_ENTRIES = 40;

const memCache = new Map<string, { result: OpenAipResult; expiresAt: number }>();
const inFlight = new Map<string, Promise<OpenAipResult>>();

function slimItem(item: OpenAipItem, endpoint: OpenAipEndpoint): OpenAipItem {
  if (endpoint === 'airspaces') {
    return {
      _id: item._id,
      name: item.name,
      type: item.type,
      icaoClass: item.icaoClass,
      activity: item.activity,
      upperLimit: item.upperLimit,
      lowerLimit: item.lowerLimit,
      country: item.country,
      geometry: item.geometry,
    };
  }
  return item;
}

async function fetchPage(
  cc: string,
  endpoint: OpenAipEndpoint,
  page: number,
  apiKey: string,
): Promise<{ ok: true; items: OpenAipItem[]; totalCount: number; totalPages: number } | { ok: false; status: `http_${number}` | 'error' }> {
  try {
    const res = await fetch(
      `https://api.core.openaip.net/api/${endpoint}?country=${cc}&limit=${PAGE_LIMIT}&page=${page}`,
      {
        headers: { 'x-openaip-api-key': apiKey, Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) return { ok: false, status: `http_${res.status}` };
    const data = (await res.json()) as { items?: OpenAipItem[]; totalCount?: number; totalPages?: number };
    const items = (data.items ?? []).filter((i) => i?.geometry).map((i) => slimItem(i, endpoint));
    const totalCount = data.totalCount ?? items.length;
    const totalPages = data.totalPages ?? Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));
    return { ok: true, items, totalCount, totalPages };
  } catch {
    return { ok: false, status: 'error' };
  }
}

async function loadCountry(cc: string, endpoint: OpenAipEndpoint, apiKey: string): Promise<OpenAipResult> {
  const maxPages = MAX_PAGES[endpoint];
  const first = await fetchPage(cc, endpoint, 1, apiKey);
  if (!first.ok) return { status: first.status };
  if (first.totalCount === 0 || first.items.length === 0) return { status: 'empty' };
  if (first.totalPages > maxPages) return { status: 'too_big' };

  const all: OpenAipItem[] = [...first.items];
  if (first.totalPages > 1) {
    const restPages = Array.from({ length: first.totalPages - 1 }, (_, i) => i + 2);
    const results = await Promise.all(restPages.map((p) => fetchPage(cc, endpoint, p, apiKey)));
    for (const r of results) {
      if (!r.ok) return { status: r.status };
      all.push(...r.items);
    }
  }
  return { status: 'ok', items: all };
}

export async function fetchOpenAipCountry(
  country: string | null | undefined,
  endpoint: OpenAipEndpoint = 'airspaces',
): Promise<OpenAipResult> {
  const apiKey = process.env.OPENAIP_API_KEY;
  if (!apiKey) return { status: 'no_key' };
  const cc = (country ?? '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return { status: 'no_country' };

  const key = `${endpoint}:${cc}`;
  const now = Date.now();
  const cached = memCache.get(key);
  if (cached && cached.expiresAt > now) return cached.result;

  let p = inFlight.get(key);
  if (!p) {
    p = loadCountry(cc, endpoint, apiKey)
      .then((result) => {
        if (result.status === 'ok' || result.status === 'empty' || result.status === 'too_big') {
          if (memCache.size >= MAX_CACHE_ENTRIES) {
            const oldestKey = memCache.keys().next().value;
            if (oldestKey) memCache.delete(oldestKey);
          }
          memCache.set(key, { result, expiresAt: Date.now() + TTL_MS });
        }
        return result;
      })
      .finally(() => {
        inFlight.delete(key);
      });
    inFlight.set(key, p);
  }
  return p;
}

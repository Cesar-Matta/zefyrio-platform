'use client';
// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Buscador interactivo de lugares y aeropuertos (estilo Meteoblue)
//
// Muestra resultados en vivo mientras el piloto escribe: bandera del país,
// nombre, región/distrito, elevación (m s.n.m.) y coordenadas (Lat/Lon),
// con paginación y detección directa de códigos OACI de 4 letras.
// ═══════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { Search, Loader2, MapPin, Plane, X, ChevronLeft, ChevronRight } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface SearchCandidate {
  id: string;
  kind: 'airport' | 'place';
  icao?: string;
  name: string;
  region: string;
  country: string;
  countryCode: string;
  elevationM: number | null;
  lat: number;
  lon: number;
}

interface LocationSearchSheetProps {
  open: boolean;
  onClose: () => void;
  hasCustomLocation: boolean;
  onSelect: (pick: { icao: string; name: string; lat: number; lon: number }) => void;
  onReturnToMyLocation: () => void;
}

const PAGE_SIZE = 8;

/** Parses decimal ("4.6097, -74.0817") or DMS ("14°05'27\"N 87°12'38\"W") coordinates. */
function parseCoordinates(raw: string): { lat: number; lon: number } | null {
  const s = raw.trim();
  // Decimal: lat, lon or lat lon
  const dec = s.match(/^([+-]?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/);
  if (dec) {
    const lat = Number(dec[1]);
    const lon = Number(dec[2]);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { lat, lon };
    }
  }
  // DMS: e.g. 14°05'27"N 87°12'38"W
  const dms = s.match(
    /^(\d{1,2})[°\s]+(\d{1,2})['′\s]+(\d{1,2}(?:\.\d+)?)["″\s]*([NSns])[\s,]+(\d{1,3})[°\s]+(\d{1,2})['′\s]+(\d{1,2}(?:\.\d+)?)["″\s]*([EWew])$/,
  );
  if (dms) {
    const lat = (Number(dms[1]) + Number(dms[2]) / 60 + Number(dms[3]) / 3600) * (dms[4].toUpperCase() === 'S' ? -1 : 1);
    const lon = (Number(dms[5]) + Number(dms[6]) / 60 + Number(dms[7]) / 3600) * (dms[8].toUpperCase() === 'W' ? -1 : 1);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  }
  return null;
}

/** Converts an ISO-3166 alpha-2 country code (e.g. "MX") into its emoji flag ("🇲🇽"). */
function countryFlag(code: string): string {
  const c = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '🌍';
  return String.fromCodePoint(0x1f1e6 + (c.charCodeAt(0) - 65), 0x1f1e6 + (c.charCodeAt(1) - 65));
}

interface OpenMeteoGeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  country_code?: string;
  country?: string;
  admin1?: string;
  admin2?: string;
}

export default function LocationSearchSheet({
  open,
  onClose,
  hasCustomLocation,
  onSelect,
  onReturnToMyLocation,
}: LocationSearchSheetProps) {
  const { tr, locale } = useTranslation();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorKind, setErrorKind] = useState<'none' | 'empty' | 'network'>('none');
  const [page, setPage] = useState(1);
  const seqRef = useRef(0);

  // Live debounced search as user types (2+ chars)
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    const mySeq = ++seqRef.current;

    const timer = setTimeout(async () => {
      if (mySeq !== seqRef.current) return;
      setLoading(true);
      setErrorKind('none');
      try {
        const items: SearchCandidate[] = [];

        // ZEF-12: Direct decimal or DMS coordinates ("4.6097, -74.0817")
        const directCoords = parseCoordinates(trimmed);
        if (directCoords) {
          items.push({
            id: `coords-${directCoords.lat.toFixed(5)}-${directCoords.lon.toFixed(5)}`,
            kind: 'place',
            name: `${directCoords.lat.toFixed(4)}°, ${directCoords.lon.toFixed(4)}°`,
            region: locale === 'en' ? 'Exact coordinates' : locale === 'pt' ? 'Coordenadas exatas' : 'Coordenadas exactas',
            country: '',
            countryCode: '',
            elevationM: null,
            lat: directCoords.lat,
            lon: directCoords.lon,
          });
          setResults(items);
          setLoading(false);
          return;
        }

        // 1. If 4 chars, also look up exact ICAO airport in parallel
        const icaoPromise = /^[a-zA-Z0-9]{4}$/.test(trimmed)
          ? fetch(`/api/airport?icao=${encodeURIComponent(trimmed.toUpperCase())}`)
              .then(async (r) => (r.ok ? (await r.json() as { icao: string; name: string; lat: number; lon: number; country?: string; elevation?: number }) : null))
              .catch(() => null)
          : Promise.resolve(null);

        // 2. Open-Meteo geocoding (up to 30 places with elevation, region, country code, lat/lon)
        const geoLang = locale === 'en' ? 'en' : locale === 'pt' ? 'pt' : 'es';
        const geoPromise = fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=30&language=${geoLang}&format=json`
        )
          .then(async (r) => (r.ok ? (await r.json() as { results?: OpenMeteoGeoResult[] }) : null))
          .catch(() => null);

        const [airport, geo] = await Promise.all([icaoPromise, geoPromise]);
        if (mySeq !== seqRef.current) return;

        if (airport && Number.isFinite(airport.lat) && Number.isFinite(airport.lon)) {
          items.push({
            id: `icao-${airport.icao}`,
            kind: 'airport',
            icao: airport.icao.toUpperCase(),
            name: airport.name || airport.icao.toUpperCase(),
            region: locale === 'en' ? 'ICAO Airport' : locale === 'pt' ? 'Aeroporto OACI' : 'Aeropuerto OACI',
            country: airport.country || '',
            countryCode: airport.country || '',
            elevationM: typeof airport.elevation === 'number' ? Math.round(airport.elevation) : null,
            lat: airport.lat,
            lon: airport.lon,
          });
        }

        if (Array.isArray(geo?.results)) {
          for (const c of geo.results) {
            const regionParts = [c.admin1, c.admin2].filter((v): v is string => !!v && v !== c.name);
            // ZEF-11: Filter out sentinel elevations like -9999 from Open-Meteo
            const rawElev = typeof c.elevation === 'number' && c.elevation > -500 && c.elevation < 9000
              ? Math.round(c.elevation)
              : null;
            // The directory lists some towns twice (town and its municipality, a few km apart).
            const twin = items.some((x) => x.kind === 'place' && x.countryCode === (c.country_code || '')
              && x.name.toLowerCase() === c.name.toLowerCase()
              && Math.abs(x.lat - c.latitude) < 0.1 && Math.abs(x.lon - c.longitude) < 0.1);
            if (twin) continue;
            items.push({
              id: `geo-${c.id}`,
              kind: 'place',
              name: c.name,
              region: regionParts.join(', ') || c.country || '',
              country: c.country || '',
              countryCode: c.country_code || '',
              elevationM: rawElev,
              lat: c.latitude,
              lon: c.longitude,
            });
          }
        }

        setResults(items);
        if (items.length === 0) setErrorKind('empty');
      } catch {
        if (mySeq !== seqRef.current) return;
        setErrorKind('network');
      } finally {
        if (mySeq === seqRef.current) setLoading(false);
      }
    }, 240);

    return () => clearTimeout(timer);
  }, [query, open, locale]);

  const error =
    errorKind === 'empty'
      ? tr(
          `No se encontraron lugares para «${query.trim()}».`,
          `No places found for “${query.trim()}”.`,
          `Nenhum local encontrado para «${query.trim()}».`
        )
      : errorKind === 'network'
        ? tr('Error de red. Intenta de nuevo.', 'Network error. Try again.', 'Erro de rede. Tente novamente.')
        : '';

  const handleQueryChange = (next: string) => {
    setQuery(next);
    setPage(1);
    setErrorKind('none');
    if (next.trim().length < 2) {
      seqRef.current++;
      setResults([]);
      setLoading(false);
    }
  };

  const handlePick = (item: SearchCandidate) => {
    const label =
      item.kind === 'airport'
        ? item.name
        : [item.name, item.region || item.country].filter(Boolean).join(', ');
    onSelect({
      icao: item.kind === 'airport' && item.icao ? item.icao : 'MAPA',
      name: label,
      lat: item.lat,
      lon: item.lon,
    });
    setQuery('');
    setResults([]);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (results.length > 0) {
      handlePick(results[0]);
    }
  };

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      fullScreen
      title={tr('Buscar lugar', 'Search place', 'Buscar local')}
      subtitle={tr(
        'Escribe una ciudad, municipio o código OACI y elige de la lista',
        'Type a city, town or ICAO code and choose from the list',
        'Digite uma cidade ou código OACI e escolha na lista'
      )}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {/* Search input */}
        <div
          className="flex items-center gap-2 rounded-[14px] px-3 py-2.5"
          style={{
            background: 'var(--z-card)',
            border: `1px solid ${error ? 'var(--color-system-red)' : 'var(--z-border)'}`,
          }}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 shrink-0 animate-spin" style={{ color: 'var(--z-cyan)' }} />
          ) : (
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
          )}
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={tr('Ej: La Palma, Monterrey, SKBO, MMMY…', 'e.g. La Palma, Miami, KJFK…', 'Ex: São Paulo, Curitiba, SBGR…')}
            className="flex-1 bg-transparent outline-none text-[15px]"
            style={{ color: 'var(--z-text)' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => handleQueryChange('')}
              className="w-6 h-6 rounded-full flex items-center justify-center"
              style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}
              aria-label={tr('Limpiar', 'Clear', 'Limpar')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {error && (
          <p className="text-[12px] px-1" style={{ color: 'var(--color-system-red)' }}>
            {error}
          </p>
        )}

        {/* Meteoblue-style interactive results table */}
        {visible.length > 0 && (
          <div
            className="rounded-[16px] overflow-hidden"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
          >
            {/* Column header */}
            <div
              className="grid grid-cols-[1.6fr_1.3fr_auto] gap-2 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--z-muted)', borderBottom: '1px solid var(--z-border)' }}
            >
              <span>{tr('Lugar', 'Place', 'Local')}</span>
              <span>{tr('Región / País', 'Region / Country', 'Região / País')}</span>
              <span className="text-right">{tr('m s.n.m. · Coord.', 'Elev. · Coord.', 'Alt. · Coord.')}</span>
            </div>

            {/* Rows */}
            <div className="divide-y" style={{ borderColor: 'var(--z-border)' }}>
              {visible.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePick(item)}
                  className="w-full grid grid-cols-[1.6fr_1.3fr_auto] gap-2 items-center px-3 py-2.5 text-left transition active:scale-[0.99] hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ borderColor: 'var(--z-border)' }}
                >
                  {/* Flag + Name */}
                  <div className="flex items-center gap-2 min-w-0">
                    {item.kind === 'airport' ? (
                      <Plane className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
                    ) : /^[A-Za-z]{2}$/.test(item.countryCode) ? (
                      // Real PNG flag so Windows Chrome renders crisp color flags instead of "CO"/"MX" letters
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://flagcdn.com/w40/${item.countryCode.toLowerCase()}.png`}
                        alt={item.countryCode.toUpperCase()}
                        width={22}
                        height={15}
                        className="w-[22px] h-[15px] object-cover rounded-[2px] shrink-0 shadow-xs border border-black/10"
                        loading="lazy"
                      />
                    ) : (
                      <span className="text-[15px] leading-none shrink-0" aria-hidden="true">
                        {countryFlag(item.countryCode)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>
                          {item.name}
                        </span>
                        {item.kind === 'airport' && item.icao && (
                          <span
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
                            style={{ background: 'var(--z-cyan-soft)', color: 'var(--z-cyan)' }}
                          >
                            {item.icao}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Region / Country */}
                  <div className="min-w-0">
                    <p className="text-[11px] leading-tight truncate" style={{ color: 'var(--z-text)' }}>
                      {item.region || item.country || '—'}
                    </p>
                    {item.country && item.region && item.region !== item.country && (
                      <p className="text-[10px] truncate" style={{ color: 'var(--z-muted)' }}>
                        {item.country}
                      </p>
                    )}
                  </div>

                  {/* Elevation + Lat/Lon */}
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-[11px] font-semibold" style={{ color: 'var(--z-text)' }}>
                      {item.elevationM !== null ? `${item.elevationM.toLocaleString()} m` : '—'}
                    </p>
                    <p className="text-[9px]" style={{ color: 'var(--z-muted)' }}>
                      {item.lat.toFixed(3)}, {item.lon.toFixed(3)}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {/* Pagination bar (when > 8 matches, just like Meteoblue) */}
            {totalPages > 1 && (
              <div
                className="flex items-center justify-between px-3 py-2 text-[11px]"
                style={{ borderTop: '1px solid var(--z-border)', color: 'var(--z-muted)' }}
              >
                <span>
                  {tr(
                    `${results.length} resultados`,
                    `${results.length} results`,
                    `${results.length} resultados`
                  )}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-30"
                    style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}
                    aria-label={tr('Anterior', 'Previous', 'Anterior')}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPage(n)}
                      className="w-7 h-7 rounded-lg text-[11px] font-semibold"
                      style={{
                        background: n === safePage ? 'var(--z-cyan)' : 'var(--z-surface)',
                        color: n === safePage ? '#ffffff' : 'var(--z-text)',
                      }}
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-30"
                    style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}
                    aria-label={tr('Siguiente', 'Next', 'Próxima')}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick tip when input is empty */}
        {!loading && query.trim().length < 2 && (
          <div className="flex items-center gap-2 px-1 text-[12px]" style={{ color: 'var(--z-muted)' }}>
            <Plane className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tr(
                'Al escribir verás todos los lugares con su bandera, región, altura y coordenadas.',
                'As you type you will see matching places with flag, region, elevation and coordinates.',
                'Ao digitar você verá todos os locais com bandeira, região, altitude e coordenadas.'
              )}
            </span>
          </div>
        )}

        {/* Return to GPS location */}
        {hasCustomLocation && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onReturnToMyLocation();
            }}
            className="w-full py-3 rounded-[14px] text-[14px] font-medium flex items-center justify-center gap-2"
            style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
          >
            <MapPin className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
            {tr('Volver a mi ubicación', 'Back to my location', 'Voltar à minha localização')}
          </button>
        )}
      </form>
    </Sheet>
  );
}

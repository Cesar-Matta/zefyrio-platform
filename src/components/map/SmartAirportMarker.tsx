"use client";
import { useState, useCallback, useMemo } from 'react';
import { Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import { CloudRain, Wind, AlertTriangle, FileText, Radio, RadioTower, MapPin, ShieldAlert, Copy, Check } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { notamsUrl } from '@/lib/countryCode';
import { realNotices, uniqueZones } from '@/lib/airspace';
import { formatVisibility } from '@/lib/units';
import type { NotamItem } from '@/lib/types/api';
import { placeDayWord, placeHm, zoneLabel } from '@/lib/placeTime';
import { metarVisKm } from '@/lib/weather/metarView';
import { usePlaceClock } from '@/lib/usePlaceClock';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeMapRemark, localizeMapText } from '@/lib/i18n/mapText';
import { localizeNotamText } from '@/lib/i18n/localizeDynamic';
import AirportAvionicsPanel, { type AvionicsCloudLayer } from './AirportAvionicsPanel';
import { kt } from '@/lib/units';
import { normalizeRunways, type RunwayAxis, type SourceRunway } from '@/lib/airportRunways';

interface MetarData {
  icaoId: string;
  name?: string;
  lat: number;
  lon: number;
  temp?: number;
  dewp?: number;
  wspd?: number;
  wgst?: number;
  wdir?: number;
  visib?: number;
  altim?: number;
  clouds?: AvionicsCloudLayer[];
  rawOb: string;
  fltcat?: string;
  nearbyStationIcao?: string;
  nearbyDistanceKm?: number;
}

interface AirportInfo {
  name?: string;
  iataCode?: string;
  isMajor?: boolean;
  country?: string;
  aipRemarks?: string;
  aipAuthority?: string;
  aipAirac?: string;
  elevation?: { value?: number; unit?: number };
  runways?: SourceRunway[];
  military?: boolean;
  frequencies?: Array<{ value?: number; name?: string; type?: number }>;
  private?: boolean;
  ppr?: boolean;
}

interface LocalWeatherSnapshot {
  windKmh: number | null;
  gustKmh: number | null;
  windDir: number | null;
  tempC: number | null;
  dewC: number | null;
  visM: number | null;
  cloudPct: number | null;
  elevation?: number | null;
}

const HUD_COLORS = {
  vfr:     'var(--color-system-green)',
  mvfr:    'var(--color-system-blue)',
  ifr:     'var(--color-system-red)',
  lifr:    '#8B5CF6',
  unknown: '#94a3b8'
};

const getCategoryColor = (cat?: string) => {
  if (!cat) return HUD_COLORS.unknown;
  const c = cat.toUpperCase();
  if (c === 'VFR')  return HUD_COLORS.vfr;
  if (c === 'MVFR') return HUD_COLORS.mvfr;
  if (c === 'IFR')  return HUD_COLORS.ifr;
  if (c === 'LIFR') return HUD_COLORS.lifr;
  return HUD_COLORS.unknown;
};

function toDms(val: number, pos: string, neg: string): string {
  const hem = val >= 0 ? pos : neg;
  const abs = Math.abs(val);
  const d = Math.floor(abs);
  const mFull = (abs - d) * 60;
  const m = Math.floor(mFull);
  const s = Math.round((mFull - m) * 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d}°${pad(m)}'${pad(s)}"${hem}`;
}

interface TafShape { rawTAF?: string }
interface NotamShape { id?: string; content?: string }
interface NearZones { items: NotamItem[]; notices: NotamShape[]; failed: boolean; fetchedAt: number | null }

export default function SmartAirportMarker({
  metar, taf, notams, airportInfo
}: {
  metar: MetarData;
  taf?: TafShape;
  notams?: NotamShape[];
  airportInfo?: AirportInfo;
}) {
  const { tr, locale } = useTranslation();
  const clock = usePlaceClock();
  const [open, setOpen] = useState(false);
  const [near, setNear] = useState<NearZones | null>(null);
  const [liveAirport, setLiveAirport] = useState<{
    name?: string;
    elevation?: number;
    runways?: RunwayAxis[];
    military?: boolean | null;
    runwaySource?: string;
    runwaySourceDate?: string;
  } | null>(null);
  const [liveMetar, setLiveMetar] = useState<MetarData | null>(null);
  const [liveTaf, setLiveTaf] = useState<TafShape | null>(null);
  const [localWx, setLocalWx] = useState<LocalWeatherSnapshot | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [copiedArp, setCopiedArp] = useState(false);

  const activeMetar = liveMetar ?? metar;
  const activeTaf = liveTaf ?? taf;
  const hasMetar = Boolean(activeMetar.rawOb && activeMetar.rawOb.trim());
  const color = hasMetar ? getCategoryColor(activeMetar.fltcat) : HUD_COLORS.unknown;

  const surfaceLabel = (code?: number) => {
    const m: Record<number, string> = {
      0: tr('Asfalto', 'Asphalt', 'Asfalto'),
      1: tr('Concreto', 'Concrete', 'Concreto'),
      2: tr('Grama', 'Grass', 'Grama'),
      3: tr('Tierra', 'Dirt', 'Terra'),
      4: tr('Gravilla', 'Gravel', 'Cascalho'),
    };
    return code != null ? (m[code] ?? tr('Otro', 'Other', 'Outro')) : '—';
  };

  // Visible ICAO pill badge so airports stand out above airspace polygons and are easy to tap on mobile.
  const badgeIcon = useMemo(() => {
    const code = (metar.icaoId || '').replace(/[^A-Z0-9]/gi, '').slice(0, 5);
    return L.divIcon({
      className: 'airport-badge-icon',
      html: `<div style="
        display:flex;align-items:center;justify-content:center;gap:4px;
        width:56px;height:22px;border-radius:999px;
        background:${hasMetar ? 'rgba(15,23,42,0.88)' : 'rgba(15,23,42,0.72)'};
        border:1.5px solid ${color};
        color:#fff;font-size:10px;font-weight:800;letter-spacing:0.03em;
        box-shadow:0 2px 8px rgba(0,0,0,0.45);
        white-space:nowrap;
      "><span style="width:7px;height:7px;border-radius:50%;background:${color};flex-shrink:0;"></span>${code}</div>`,
      iconSize: [56, 22],
      iconAnchor: [28, 11],
    });
  }, [metar.icaoId, color, hasMetar]);

  const handleOpen = useCallback(() => {
    setOpen(true);
    if ((near !== null && !near.failed) || loadingDetails) return;
    setLoadingDetails(true);
    const reqs: Promise<void>[] = [];

    // Zones and real NOTAMs right around this airport: two different lists.
    reqs.push(
      notamsUrl(metar.lat, metar.lon, 3)
        .then((u) => fetch(u))
        .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then((d: { items?: NotamItem[]; fetchedAt?: number; source?: string }) => {
          if (!Array.isArray(d.items) || d.source === 'error-fallback') throw new Error('Invalid airspace response');
          setNear({
            items: uniqueZones(d.items),
            notices: realNotices(d.items)
              .map((it) => ({ id: it.properties.notamNumber || 'NOTAM', content: it.properties.notamEvent.text })),
            failed: false,
            fetchedAt: d.fetchedAt ?? null,
          });
        })
        .catch(() => setNear({ items: [], notices: [], failed: true, fetchedAt: null }))
    );

    if (!liveAirport) {
      reqs.push(
        fetch(`/api/airport?icao=${encodeURIComponent(metar.icaoId)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { name?: string; elevation?: number; runways?: RunwayAxis[]; military?: boolean | null; runwaySource?: string; runwaySourceDate?: string } | null) => {
            if (d) setLiveAirport(d);
          })
          .catch(() => {})
      );
    }

    // Query direct ICAO METAR + TAF on demand (FAA/NOAA AviationWeather + NOAA TGFTP + nearest METAR station for military bases)
    if ((!hasMetar || !activeTaf?.rawTAF) && /^[A-Z0-9]{4}$/i.test(metar.icaoId)) {
      reqs.push(
        fetch(`/api/aero?icao=${encodeURIComponent(metar.icaoId)}&lat=${metar.lat.toFixed(4)}&lon=${metar.lon.toFixed(4)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { metar?: MetarData[]; taf?: TafShape[] } | null) => {
            if (d?.metar?.[0]?.rawOb) {
              setLiveMetar({ ...metar, ...d.metar[0], lat: metar.lat, lon: metar.lon, icaoId: metar.icaoId });
            }
            if (d?.taf?.[0]?.rawTAF) {
              setLiveTaf(d.taf[0]);
            }
          })
          .catch(() => {})
      );
    }

    // For non-METAR aerodromes, fetch live local weather at the ARP coordinates so the card is genuinely useful
    if (!hasMetar && !localWx) {
      reqs.push(
        fetch(`/api/weather?lat=${metar.lat.toFixed(4)}&lon=${metar.lon.toFixed(4)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { weather?: LocalWeatherSnapshot } | null) => {
            if (d?.weather) setLocalWx(d.weather);
          })
          .catch(() => {})
      );
    }

    Promise.all(reqs).finally(() => setLoadingDetails(false));
  }, [near, loadingDetails, metar, activeTaf?.rawTAF, airportInfo?.elevation, airportInfo?.runways?.length, liveAirport, hasMetar, localWx]);

  const displayName = airportInfo?.name || liveAirport?.name || activeMetar.name || activeMetar.icaoId;
  const military = airportInfo?.military ?? liveAirport?.military;
  const militaryLabel = military === true ? tr('Aeródromo militar', 'Military aerodrome', 'Aeródromo militar') : military === false ? tr('Aeródromo civil', 'Civil aerodrome', 'Aeródromo civil') : tr('Uso militar sin confirmar', 'Military use unconfirmed', 'Uso militar não confirmado');
  // The live list has the right headings but often no sizes; the directory has them.
  const runways = (() => {
    const known = normalizeRunways(airportInfo?.runways ?? []);
    if (!liveAirport?.runways?.length) return known;
    const key = (d: string) => d.split('/').sort().join('/');
    const sized = new Map(known.map((r) => [key(r.designator), r]));
    return liveAirport.runways.map((r) => {
      const k = sized.get(key(r.designator));
      return k ? { ...r, lengthM: r.lengthM ?? k.lengthM, widthM: r.widthM ?? k.widthM, surface: r.surface ?? k.surface } : r;
    });
  })();
  const elevationM = liveAirport?.elevation ?? airportInfo?.elevation?.value ?? localWx?.elevation ?? null;
  const activeNotams = [...(notams ?? []), ...(near?.notices ?? [])];
  const arpDms = `${toDms(metar.lat, 'N', 'S')} ${toDms(metar.lon, 'E', 'W')}`;
  const arpDec = `${metar.lat.toFixed(5)}, ${metar.lon.toFixed(5)}`;

  const subtitleParts = [
    displayName !== metar.icaoId ? displayName : null,
    militaryLabel,
    airportInfo?.iataCode ? `IATA ${airportInfo.iataCode}` : null,
    hasMetar && activeMetar.fltcat ? activeMetar.fltcat : (!hasMetar ? tr('Aeródromo AIP (sin METAR)', 'AIP Aerodrome (no METAR)', 'Aeródromo AIP (sem METAR)') : null),
  ].filter(Boolean);

  const windDisplay = hasMetar
    ? `${activeMetar.wspd ?? 0} kt · ${activeMetar.wdir ?? 0}°`
    : localWx?.windKmh != null
      ? `${kt(localWx.windKmh)} kt${localWx.gustKmh != null ? ` (G${kt(localWx.gustKmh)})` : ''}${localWx.windDir != null ? ` · ${Math.round(localWx.windDir)}°` : ''}`
      : (loadingDetails ? '…' : '—');

  const visDisplay = hasMetar
    ? (metarVisKm(activeMetar) != null ? formatVisibility(metarVisKm(activeMetar)!) : '—')
    : localWx?.visM != null
      ? `${formatVisibility(localWx.visM / 1000)}`
      : (loadingDetails ? '…' : '—');

  const tempDisplay = hasMetar
    ? `${metar.temp != null ? `${metar.temp}°C` : '—'} / ${metar.dewp != null ? `${metar.dewp}°C` : '—'}`
    : localWx?.tempC != null
      ? `${Math.round(localWx.tempC)}°C / ${localWx.dewC != null ? `${Math.round(localWx.dewC)}°C` : '—'}`
      : (loadingDetails ? '…' : '—');

  return (
    <>
      <Marker
        position={[metar.lat, metar.lon]}
        icon={badgeIcon}
        zIndexOffset={hasMetar ? 600 : 520}
        eventHandlers={{ click: handleOpen }}
      >
        {/* Desktop hover preview */}
        <Tooltip direction="top" offset={[0, -14]} opacity={1}>
          <div style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
            className="p-2 rounded-lg font-medium text-[10px] min-w-[150px] shadow-xl">
            <div className="flex justify-between items-center border-b pb-1 mb-1 gap-2" style={{ borderColor: 'var(--z-border)' }}>
              <span className="font-black tracking-wider text-[11px]" style={{ color }}>{metar.icaoId}</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ backgroundColor: `${color}25`, color }}>
                {hasMetar ? (metar.fltcat || 'METAR') : 'AIP'}
              </span>
            </div>
            <div className="text-[9px] mb-1.5 opacity-80 truncate max-w-[180px]">{displayName}</div>
            {hasMetar ? (
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between">
                  <span className="opacity-70 flex items-center gap-1"><Wind className="w-3 h-3"/>{tr('Viento', 'Wind', 'Vento')}</span>
                  <span className="font-semibold">{metar.wspd ?? 0}KT / {metar.wdir ?? 0}°</span>
                </div>
                <div className="flex justify-between">
                  <span className="opacity-70">{tr('Temp/Rocío', 'Temp/Dew', 'Temp/Orvalho')}</span>
                  <span className="font-semibold">{metar.temp ?? '--'}° / {metar.dewp ?? '--'}°</span>
                </div>
              </div>
            ) : (
              <div className="text-[9px] opacity-75">
                {tr('Toca para ver ARP, elevación, regla AIP y clima local', 'Tap for ARP, elevation, AIP rule & local weather', 'Toque para ver ARP, elevação, regra AIP e clima local')}
              </div>
            )}
          </div>
        </Tooltip>
      </Marker>

      {/* Full-screen sheet on click */}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        fullScreen
        title={metar.icaoId}
        subtitle={subtitleParts.join(' · ') || tr('Estación Aeronáutica', 'Aviation Station', 'Estação Aeronáutica')}
        accent={color}
        icon={
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${color}1f`, color }}>
            <RadioTower className="w-5 h-5" />
          </div>
        }
      >
        {/* Cockpit-style Avionics METAR Panel (or non-METAR local weather fallback) */}
        {hasMetar ? (
          <AirportAvionicsPanel
            metar={activeMetar}
            runways={runways}
          />
        ) : (
          <>
            <div
              className="rounded-2xl px-3.5 py-2.5 text-[12px] flex items-start gap-2"
              style={{ background: 'rgba(10,132,255,0.1)', border: '1px solid rgba(10,132,255,0.25)', color: 'var(--z-text)' }}
            >
              <CloudRain className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-system-blue)' }} />
              <span>
                {loadingDetails
                  ? tr('Buscando estación METAR más cercana…', 'Searching nearest METAR station…', 'Buscando estação METAR mais próxima…')
                  : tr(
                      'Este aeródromo no transmite METAR/TAF automático. Mostramos sus datos oficiales AIP y el clima local estimado en sus coordenadas.',
                      'This aerodrome does not broadcast automated METAR/TAF. Showing official AIP data and live estimated weather at its coordinates.',
                      'Este aeródromo não transmite METAR/TAF automático. Exibimos seus dados oficiais AIP e o clima local estimado nas coordenadas.'
                    )}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  label: tr('Nubosidad est.', 'Est. clouds', 'Nebulosidade est.'),
                  value: localWx?.cloudPct != null ? `${Math.round(localWx.cloudPct)}%` : (loadingDetails ? '…' : '—'),
                },
                { label: tr('Viento local est.', 'Est. local wind', 'Vento local est.'), value: windDisplay },
                { label: tr('Visibilidad', 'Visibility', 'Visibilidade'), value: visDisplay },
                { label: tr('Temp / Rocío', 'Temp / Dew', 'Temp / Orvalho'), value: tempDisplay },
              ].map(({ label, value }) => (
                <div key={label} className="p-3 rounded-2xl border"
                  style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
                  <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--z-muted)' }}>{label}</div>
                  <div className="text-[15px] font-bold font-data" style={{ color: 'var(--z-text)' }}>{value}</div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Always-present AIP & Aerodrome Reference Card (ARP, Elevation, Restriction, Runways, Frequencies) */}
        <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <div className="px-4 py-2.5 text-[11px] font-bold tracking-wider uppercase flex items-center justify-between gap-1.5 border-b"
            style={{ borderColor: 'var(--z-border)', color: 'var(--z-muted)' }}>
            <span className="flex items-center gap-1.5">
              <RadioTower className="w-3.5 h-3.5" /> {tr('Ficha del aeródromo (ARP / AIP)', 'Aerodrome Info (ARP / AIP)', 'Ficha do aeródromo (ARP / AIP)')}
            </span>
            {airportInfo?.aipAuthority && (
              <span className="text-[10px] font-data" style={{ color: 'var(--z-cyan)' }}>
                {airportInfo.aipAuthority}{airportInfo.aipAirac ? ` · ${airportInfo.aipAirac}` : ''}
              </span>
            )}
          </div>
          <div className="p-4 flex flex-col gap-3">
            {/* ARP Coordinates */}
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
                <MapPin className="w-3.5 h-3.5" /> {tr('Coordenadas ARP', 'ARP Coordinates', 'Coordenadas ARP')}
              </span>
              <div className="flex items-center gap-1.5">
                <div className="text-right">
                  <div className="font-semibold font-data text-[12px]" style={{ color: 'var(--z-text)' }}>{arpDms}</div>
                  <div className="font-data text-[10px]" style={{ color: 'var(--z-muted)' }}>{arpDec}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(arpDec).then(() => {
                      setCopiedArp(true);
                      setTimeout(() => setCopiedArp(false), 1800);
                    }).catch(() => {});
                  }}
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'var(--z-surface)', color: copiedArp ? 'var(--color-system-green)' : 'var(--z-muted)', border: '1px solid var(--z-border)' }}
                  aria-label={tr('Copiar coordenadas ARP', 'Copy ARP coordinates', 'Copiar coordenadas ARP')}
                >
                  {copiedArp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Aerodrome type */}
            <div className="flex justify-between text-[13px]">
              <span style={{ color: 'var(--z-muted)' }}>{tr('Tipo', 'Type', 'Tipo')}</span>
              <span className="font-semibold" style={{ color: 'var(--z-text)' }}>
                {airportInfo?.isMajor
                  ? tr('Aeropuerto principal', 'Major airport', 'Aeroporto principal')
                  : tr('Aeródromo / Pista regional', 'Regional aerodrome / airstrip', 'Aeródromo / Pista regional')}
              </span>
            </div>

            {/* Elevation */}
            <div className="flex justify-between gap-3 text-[13px]">
              <span style={{ color: 'var(--z-muted)' }}>{tr('Uso militar', 'Military use', 'Uso militar')}</span>
              <span className="font-semibold" style={{ color: 'var(--z-text)' }}>{military === true ? tr('Sí · base militar', 'Yes · military base', 'Sim · base militar') : military === false ? tr('No · civil', 'No · civil', 'Não · civil') : tr('Sin confirmar', 'Unconfirmed', 'Não confirmado')}</span>
            </div>
            {elevationM != null && (
              <div className="flex justify-between text-[13px]">
                <span style={{ color: 'var(--z-muted)' }}>{tr('Elevación', 'Elevation', 'Elevação')}</span>
                <span className="font-semibold font-data" style={{ color: 'var(--z-text)' }}>
                  {Math.round(elevationM)} m MSL ({Math.round(elevationM * 3.28084)} ft)
                </span>
              </div>
            )}

            {/* AIP Drone Rule / Operational Remark */}
            {airportInfo?.aipRemarks && (
              <div className="text-[12px] font-medium px-3 py-2 rounded-xl flex items-start gap-2"
                style={{ background: 'rgba(255,149,0,0.12)', border: '1px solid rgba(255,149,0,0.28)', color: 'var(--color-system-orange)' }}>
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{localizeMapRemark(airportInfo.aipRemarks, locale)}{locale !== 'es' && localizeMapRemark(airportInfo.aipRemarks, locale) === airportInfo.aipRemarks ? ` (${tr('Texto original', 'Original text', 'Texto original')})` : ''}</span>
              </div>
            )}

            {airportInfo?.ppr && (
              <div className="text-[12px] font-semibold px-3 py-1.5 rounded-xl" style={{ background: 'rgba(251,146,60,0.15)', color: '#fb923c' }}>
                ⚠ PPR — {tr('Permiso previo requerido', 'Prior permission required', 'Permissão prévia necessária')}
              </div>
            )}

            {runways.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--z-muted)' }}>{tr('Pistas', 'Runways', 'Pistas')}</div>
                <div className="flex flex-col gap-1.5">
                  {runways.map((rwy, i) => (
                    <div key={i} className="flex justify-between text-[13px] py-1 border-b last:border-b-0" style={{ borderColor: 'var(--z-border)' }}>
                      <span className="font-bold font-data" style={{ color: 'var(--z-text)' }}>{rwy.designator ?? '—'}</span>
                      <span style={{ color: 'var(--z-muted)' }}>
                        {rwy.lengthM != null ? Math.round(rwy.lengthM) : '?'}×{rwy.widthM != null ? Math.round(rwy.widthM) : '?'} m · {rwy.surface ?? '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {airportInfo?.frequencies && airportInfo.frequencies.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1" style={{ color: 'var(--z-muted)' }}>
                  <Radio className="w-3.5 h-3.5" /> {tr('Frecuencias', 'Frequencies', 'Frequências')}
                </div>
                <div className="flex flex-col gap-1.5">
                  {airportInfo.frequencies.map((f, i) => (
                    <div key={i} className="flex justify-between text-[13px] py-1 border-b last:border-b-0" style={{ borderColor: 'var(--z-border)' }}>
                      <span style={{ color: 'var(--z-muted)' }}>{f.name ? localizeMapText(f.name, locale) : `${tr('Frecuencia', 'Frequency', 'Frequência')} ${i + 1}`}</span>
                      <span className="font-bold font-data" style={{ color }}>{f.value} MHz</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* TAF forecast (METAR raw text is already displayed inside AirportAvionicsPanel) */}
        {(hasMetar || activeTaf?.rawTAF) && (
          <div className="rounded-2xl border p-4 flex flex-col gap-2" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
            <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
              <FileText className="w-4 h-4" style={{ color: 'var(--color-system-green)' }} /> {tr('TAF pronóstico', 'TAF forecast', 'TAF previsão')}
            </div>
            <div className="p-3 rounded-xl font-mono text-[12px] leading-relaxed break-words"
              style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
              {activeTaf?.rawTAF || tr('Sin TAF disponible para esta estación.', 'No TAF available for this station.', 'Sem TAF disponível para esta estação.')}
            </div>
          </div>
        )}

        {/* Zones around the aerodrome: the same list as in Vuelo, for 3 nm */}
        <div className="rounded-2xl border p-4 flex flex-col gap-2.5" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <div className="text-[12px] font-bold flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
            <ShieldAlert className="w-4 h-4" style={{ color: 'var(--color-system-orange)' }} />
            {tr('Zonas a menos de 3 nm del aeropuerto', 'Zones within 3 nm of the airport', 'Zonas a menos de 3 nm do aeroporto')}{near && !near.failed ? ` · ${near.items.length}` : ''}
          </div>
          {near?.failed ? (
            <p className="text-[12px]" style={{ color: 'var(--color-system-orange)' }}>{tr('No se pudieron consultar. Cierra la ficha y ábrela de nuevo.', 'Could not be checked. Close this sheet and open it again.', 'Não foi possível consultar. Feche a ficha e abra novamente.')}</p>
          ) : !near ? (
            <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>{tr('Consultando zonas…', 'Checking zones…', 'Consultando zonas…')}</p>
          ) : near.items.length === 0 ? (
            <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>{tr('Ninguna zona registrada en nuestra fuente.', 'No zones on record in our source.', 'Nenhuma zona registrada em nossa fonte.')}</p>
          ) : near.items.map((z, i) => (
            <div key={i} className="text-[13px] leading-snug" style={{ color: 'var(--z-text)' }}>
              <span className="font-semibold">{localizeNotamText(z.properties.notamNumber, locale)}</span>
              {z.properties.notamEvent?.text && <span className="block text-[12px]" style={{ color: 'var(--z-muted)' }}>{localizeNotamText(z.properties.notamEvent.text, locale)}</span>}
            </div>
          ))}
          {near?.fetchedAt && (
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
              {tr('Consultado', 'Checked', 'Consultado')}: {placeDayWord(near.fetchedAt, clock, locale)} {placeHm(near.fetchedAt, clock)} {zoneLabel(clock)}
            </p>
          )}
        </div>

        {/* Real NOTAMs only */}
        <div className="rounded-2xl border p-4 flex flex-col gap-2.5" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
            <AlertTriangle className="w-4 h-4" style={{ color: 'var(--color-system-orange)' }} /> {'NOTAM'}
          </div>
          {loadingDetails && activeNotams.length === 0 ? (
            <div className="p-3 rounded-xl text-[12px] animate-pulse"
              style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
              {tr('Consultando NOTAM…', 'Checking NOTAMs…', 'Consultando NOTAM…')}
            </div>
          ) : activeNotams.length > 0 ? (
            <div className="flex flex-col gap-2">
              {activeNotams.map((n, i) => (
                <div key={i} className="p-3 rounded-xl border text-[12px] leading-relaxed"
                  style={{ background: 'rgba(251,146,60,0.08)', borderColor: 'rgba(251,146,60,0.25)', color: 'var(--z-text)' }}>
                  <span className="font-bold mr-1" style={{ color: 'var(--color-system-orange)' }}>{localizeNotamText(n.id, locale)}:</span>
                  {localizeNotamText(n.content, locale)}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-xl text-[12px]"
              style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
              {tr('No tenemos NOTAM publicados para este aeropuerto. Consulta la fuente oficial antes de volar.', 'We have no published NOTAMs for this airport. Check the official source before flying.', 'Não temos NOTAM publicados para este aeroporto. Consulte a fonte oficial antes de voar.')}
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}

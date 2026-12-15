"use client";
import { useState, useCallback, useMemo } from 'react';
import { Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import { CloudRain, Wind, AlertTriangle, FileText, Radio, RadioTower } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { notamsUrl } from '@/lib/countryCode';
import { useTranslation } from '@/lib/i18n/useTranslation';

interface MetarData {
  icaoId: string;
  name?: string;
  lat: number;
  lon: number;
  temp?: number;
  dewp?: number;
  wspd?: number;
  wdir?: number;
  visib?: number;
  rawOb: string;
  fltcat?: string;
}

interface AirportInfo {
  name?: string;
  iataCode?: string;
  elevation?: { value?: number; unit?: number };
  runways?: Array<{ designator?: string; dimension?: { length?: { value?: number }; width?: { value?: number } }; surface?: { mainComposite?: number } }>;
  frequencies?: Array<{ value?: number; name?: string; type?: number }>;
  private?: boolean;
  ppr?: boolean;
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

const surfaceLabel = (code?: number) => {
  const m: Record<number, string> = { 0: 'Asfalto', 1: 'Concreto', 2: 'Grama', 3: 'Tierra', 4: 'Gravilla' };
  return code != null ? (m[code] ?? 'Desconocido') : '—';
};

interface TafShape { rawTAF?: string }
interface NotamShape { id?: string; content?: string }

export default function SmartAirportMarker({
  metar, taf, notams, airportInfo
}: {
  metar: MetarData;
  taf?: TafShape;
  notams?: NotamShape[];
  airportInfo?: AirportInfo;
}) {
  const { tr } = useTranslation();
  const [open, setOpen] = useState(false);
  const [liveNotams, setLiveNotams] = useState<NotamShape[] | null>(null);
  const [liveAirport, setLiveAirport] = useState<{ name?: string; elevation?: number } | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const color = getCategoryColor(metar.fltcat);

  // Visible ICAO pill badge so airports stand out above airspace polygons and are easy to tap on mobile.
  const badgeIcon = useMemo(() => {
    const code = (metar.icaoId || '').replace(/[^A-Z0-9]/gi, '').slice(0, 5);
    return L.divIcon({
      className: 'airport-badge-icon',
      html: `<div style="
        display:flex;align-items:center;justify-content:center;gap:4px;
        width:56px;height:22px;border-radius:999px;
        background:rgba(15,23,42,0.88);
        border:1.5px solid ${color};
        color:#fff;font-size:10px;font-weight:800;letter-spacing:0.03em;
        box-shadow:0 2px 8px rgba(0,0,0,0.45);
        white-space:nowrap;
      "><span style="width:7px;height:7px;border-radius:50%;background:${color};flex-shrink:0;"></span>${code}</div>`,
      iconSize: [56, 22],
      iconAnchor: [28, 11],
    });
  }, [metar.icaoId, color]);

  const handleOpen = useCallback(() => {
    setOpen(true);
    if (liveNotams !== null || loadingDetails) return;
    setLoadingDetails(true);
    const reqs: Promise<void>[] = [];

    // Fetch live NOTAMs / airspace restrictions right around this airport.
    reqs.push(
      notamsUrl(metar.lat, metar.lon, 3)
        .then((u) => fetch(u))
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { items?: Array<{ properties?: { notamNumber?: string; notamEvent?: { id?: string; text?: string } } }> } | null) => {
          const mapped = (d?.items ?? [])
            .slice(0, 8)
            .map((it) => ({
              id: it.properties?.notamNumber || it.properties?.notamEvent?.id || 'AVISO',
              content: it.properties?.notamEvent?.text || '',
            }))
            .filter((x) => x.content);
          setLiveNotams(mapped);
        })
        .catch(() => setLiveNotams([]))
    );

    if (!airportInfo?.elevation && !liveAirport) {
      reqs.push(
        fetch(`/api/airport?icao=${encodeURIComponent(metar.icaoId)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { name?: string; elevation?: number } | null) => {
            if (d) setLiveAirport({ name: d.name, elevation: d.elevation });
          })
          .catch(() => {})
      );
    }

    Promise.all(reqs).finally(() => setLoadingDetails(false));
  }, [liveNotams, loadingDetails, metar.lat, metar.lon, metar.icaoId, airportInfo?.elevation, liveAirport]);

  const displayName = airportInfo?.name || liveAirport?.name || metar.name || metar.icaoId;
  const elevationM = airportInfo?.elevation?.value ?? liveAirport?.elevation ?? null;
  const activeNotams = (notams && notams.length > 0) ? notams : (liveNotams ?? []);
  const subtitleParts = [
    displayName !== metar.icaoId ? displayName : null,
    airportInfo?.iataCode ? `IATA ${airportInfo.iataCode}` : null,
    metar.fltcat ? metar.fltcat : null,
  ].filter(Boolean);

  return (
    <>
      <Marker
        position={[metar.lat, metar.lon]}
        icon={badgeIcon}
        zIndexOffset={600}
        eventHandlers={{ click: handleOpen }}
      >
        {/* Desktop hover preview */}
        <Tooltip direction="top" offset={[0, -14]} opacity={1}>
          <div style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
            className="p-2 rounded-lg font-medium text-[10px] min-w-[140px] shadow-xl">
            <div className="flex justify-between items-center border-b pb-1 mb-1" style={{ borderColor: 'var(--z-border)' }}>
              <span className="font-black tracking-wider text-[11px]" style={{ color }}>{metar.icaoId}</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ backgroundColor: `${color}25`, color }}>{metar.fltcat || 'S/D'}</span>
            </div>
            <div className="text-[9px] mb-1.5 opacity-75 truncate max-w-[160px]">{displayName}</div>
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
          </div>
        </Tooltip>
      </Marker>

      {/* Full-screen sheet on click so every section (METAR, TAF, NOTAMs, runways, frequencies) scrolls cleanly on mobile */}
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
        {/* Flight category + quick weather grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { label: tr('Categoría', 'Category', 'Categoria'), value: metar.fltcat || tr('Sin dato', 'No data', 'Sem dado'), accent: true },
            { label: tr('Viento', 'Wind', 'Vento'), value: `${metar.wspd ?? 0} kt · ${metar.wdir ?? 0}°` },
            { label: tr('Visibilidad', 'Visibility', 'Visibilidade'), value: metar.visib ? `${metar.visib} SM` : 'N/D' },
            { label: tr('Temp / Rocío', 'Temp / Dew', 'Temp / Orvalho'), value: `${metar.temp != null ? `${metar.temp}°C` : 'N/D'} / ${metar.dewp != null ? `${metar.dewp}°C` : 'N/D'}` },
          ].map(({ label, value, accent }) => (
            <div key={label} className="p-3 rounded-2xl border"
              style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
              <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--z-muted)' }}>{label}</div>
              <div className="text-[15px] font-bold font-data" style={{ color: accent ? color : 'var(--z-text)' }}>{value}</div>
            </div>
          ))}
        </div>

        {/* Airport extra info */}
        {(elevationM != null || airportInfo?.ppr || (airportInfo?.runways && airportInfo.runways.length > 0) || (airportInfo?.frequencies && airportInfo.frequencies.length > 0)) && (
          <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
            <div className="px-4 py-2.5 text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 border-b"
              style={{ borderColor: 'var(--z-border)', color: 'var(--z-muted)' }}>
              <RadioTower className="w-3.5 h-3.5" /> {tr('Datos del aeródromo', 'Aerodrome Info', 'Dados do aeródromo')}
            </div>
            <div className="p-4 flex flex-col gap-3">
              {elevationM != null && (
                <div className="flex justify-between text-[13px]">
                  <span style={{ color: 'var(--z-muted)' }}>{tr('Elevación', 'Elevation', 'Elevação')}</span>
                  <span className="font-semibold font-data" style={{ color: 'var(--z-text)' }}>{Math.round(elevationM)} m MSL</span>
                </div>
              )}
              {airportInfo?.ppr && (
                <div className="text-[12px] font-semibold px-3 py-1.5 rounded-xl" style={{ background: 'rgba(251,146,60,0.15)', color: '#fb923c' }}>
                  ⚠ PPR — {tr('Permiso previo requerido', 'Prior permission required', 'Permissão prévia necessária')}
                </div>
              )}
              {airportInfo?.runways && airportInfo.runways.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--z-muted)' }}>{tr('Pistas', 'Runways', 'Pistas')}</div>
                  <div className="flex flex-col gap-1.5">
                    {airportInfo.runways.map((rwy, i) => (
                      <div key={i} className="flex justify-between text-[13px] py-1 border-b last:border-b-0" style={{ borderColor: 'var(--z-border)' }}>
                        <span className="font-bold font-data" style={{ color: 'var(--z-text)' }}>{rwy.designator ?? '—'}</span>
                        <span style={{ color: 'var(--z-muted)' }}>
                          {rwy.dimension?.length?.value ?? '?'}×{rwy.dimension?.width?.value ?? '?'} m · {surfaceLabel(rwy.surface?.mainComposite)}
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
                        <span style={{ color: 'var(--z-muted)' }}>{f.name ?? `${tr('Frecuencia', 'Frequency', 'Frequência')} ${i + 1}`}</span>
                        <span className="font-bold font-data" style={{ color }}>{f.value} MHz</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* METAR */}
        <div className="rounded-2xl border p-4 flex flex-col gap-2" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
            <CloudRain className="w-4 h-4" style={{ color: 'var(--color-system-blue)' }} /> {tr('METAR actual', 'Current METAR', 'METAR atual')}
          </div>
          <div className="p-3 rounded-xl font-mono text-[12px] leading-relaxed break-words"
            style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
            {metar.rawOb || 'Sin METAR disponible para esta estación.'}
          </div>
        </div>

        {/* TAF */}
        <div className="rounded-2xl border p-4 flex flex-col gap-2" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
            <FileText className="w-4 h-4" style={{ color: 'var(--color-system-green)' }} /> TAF pronóstico
          </div>
          <div className="p-3 rounded-xl font-mono text-[12px] leading-relaxed break-words"
            style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
            {taf?.rawTAF || 'Sin TAF disponible para esta estación.'}
          </div>
        </div>

        {/* NOTAMs & active restrictions */}
        <div className="rounded-2xl border p-4 flex flex-col gap-2.5" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
            <AlertTriangle className="w-4 h-4" style={{ color: 'var(--color-system-orange)' }} /> NOTAMs y restricciones cercanas
          </div>
          {loadingDetails && activeNotams.length === 0 ? (
            <div className="p-3 rounded-xl text-[12px] animate-pulse"
              style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
              Consultando NOTAMs y zonas activas…
            </div>
          ) : activeNotams.length > 0 ? (
            <div className="flex flex-col gap-2">
              {activeNotams.map((n, i) => (
                <div key={i} className="p-3 rounded-xl border text-[12px] leading-relaxed"
                  style={{ background: 'rgba(251,146,60,0.08)', borderColor: 'rgba(251,146,60,0.25)', color: 'var(--z-text)' }}>
                  <span className="font-bold mr-1" style={{ color: 'var(--color-system-orange)' }}>{n.id}:</span>
                  {n.content}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-xl text-[12px]"
              style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
              Sin NOTAMs activos reportados aquí.
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}

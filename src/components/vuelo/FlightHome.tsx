"use client";
// FlightHome — the "Vuelo" tab. One screen: the GO / caution / no-go card on
// top and six summary cards under it. Tapping any card opens its full detail
// in a sheet from the bottom (Apple Weather style), instead of one long page.

import { useEffect, useState } from 'react';
import {
  ShieldCheck, ShieldAlert, ShieldX, ChevronRight,
  Wind, Activity, RadioTower, ShieldAlert as AirspaceIcon, Thermometer, Sunrise,
} from 'lucide-react';
import { useStore, type TelemetryData } from '@/store/useStore';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { kt } from '@/lib/units';
import { DRONE_LIMITS } from '@/lib/limits';
import { formatKpBlock } from '@/lib/kpFormat';
import Sheet from '@/components/ui/Sheet';
import SummaryCard, { type Tone, TONE_COLOR } from './SummaryCard';
import { useNearbyMetar, useAirspaceSummary, useNearbyObstacles, OBSTACLE_RADIUS_KM, type MetarStation, type NearbyObstacles } from './useNearby';
import { formatMeters, type PointProps } from '@/lib/openaipPoints';
import { AIRSPACE_SEVERITY } from '@/lib/airspace';
import { airspaceVerdict, worseStatus, type AirspaceVerdict, type AirspaceInput } from '@/lib/airspaceDecision';
import type { FlightStatus } from '@/store/useStore';
import StatusFactorsModal from '@/components/telemetry/StatusFactorsModal';
import TacticalTopBar from '@/components/telemetry/TacticalTopBar';
import OfficialMaps from './OfficialMaps';
import VerticalWindProfile from '@/components/telemetry/VerticalWindProfile';
import WindForecastTable from '@/components/weather/WindForecastTable';
import KpTimelineScrubber from '@/components/weather/KpTimelineScrubber';
import NoFlyZones from '@/components/telemetry/NoFlyZones';
import NotamAlert from '@/components/telemetry/NotamAlert';
import WeatherCards from '@/components/telemetry/WeatherCards';
import AtmosphereCards from '@/components/telemetry/AtmosphereCards';
import FlightWindow from '@/components/telemetry/FlightWindow';

type SheetId = 'status' | 'wind' | 'kp' | 'metar' | 'airspace' | 'conditions' | 'sun' | null;

interface FlightHomeProps {
  data: TelemetryData;
  lat: number | null;
  lon: number | null;
  profileLabel: string;
  online: boolean;
}

const AIRSPACE_TONE: Record<string, Tone> = { red: 'bad', orange: 'warn', amber: 'warn', yellow: 'warn' };

function fltcatTone(cat?: string): Tone {
  if (cat === 'VFR') return 'good';
  if (cat === 'MVFR') return 'warn';
  if (cat === 'IFR' || cat === 'LIFR') return 'bad';
  return 'neutral';
}

function ageText(min: number): string {
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

export default function FlightHome({ data, lat, lon, profileLabel, online }: FlightHomeProps) {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<SheetId>(null);
  const close = () => setSheet(null);
  const metar = useNearbyMetar(lat, lon);
  const airspace = useAirspaceSummary(lat, lon);
  const obstacles = useNearbyObstacles(lat, lon);
  const sample = !!data.isSample;

  // The Mapa button shows how many zones or notices are near; unknown = no badge.
  const setNearbyZones = useStore(s => s.setNearbyZones);
  const zoneCount = sample || airspace.loading || airspace.error ? null : airspace.summary?.count ?? null;
  useEffect(() => { setNearbyZones(zoneCount); }, [zoneCount, setNearbyZones]);

  const L = data.limits ?? DRONE_LIMITS;
  // ── Wind ──
  const windKmh = parseFloat(data.surfaceWind.speedStr);
  const gustKmh = data.maxGusts === null ? null : parseFloat(data.maxGusts);
  const windKnown = !sample && Number.isFinite(windKmh);
  const gustKnown = !sample && gustKmh !== null && Number.isFinite(gustKmh);
  const windTone: Tone = !windKnown ? 'neutral'
    : gustKnown && (gustKmh as number) > L.gustsKmh ? 'bad'
    : !gustKnown || (gustKmh as number) > L.gustsCautionKmh ? 'warn'
    : 'good';

  // ── Kp ──
  const kp = data.kpIndex;
  const kpTone: Tone = kp === null ? 'warn' : kp > L.kpWarn ? 'warn' : 'good';

  // ── METAR ──
  const nearest: MetarStation | null = metar.stations[0] ?? null;

  // ── Airspace ──
  const as = airspace.summary;
  let airValue = '…';
  let airDetail = 'Revisando zonas cercanas';
  let airTone: Tone = 'neutral';
  if (lat === null) { airValue = '—'; airDetail = 'Falta tu ubicación'; }
  else if (airspace.error) { airValue = 'Sin verificar'; airDetail = 'No respondió el servicio'; airTone = 'warn'; }
  else if (as) {
    // When OpenAIP is down the server answers from the country's official
    // AIP; say so, with the edition date, so the pilot knows what "Libre" rests on.
    // A zone the pilot is inside comes first, even if a worse one is farther away.
    const insideZone = as.zones
      .filter((z) => z.distanceNm === 0 && AIRSPACE_SEVERITY[z.type])
      .sort((a, b) => AIRSPACE_SEVERITY[a.type].priority - AIRSPACE_SEVERITY[b.type].priority)[0];
    if (insideZone) {
      const sev = AIRSPACE_SEVERITY[insideZone.type];
      // "Dentro" fits the card; the zone and its kind go in the line under it.
      airValue = 'Dentro';
      airDetail = `${insideZone.name} (${sev.label.toLowerCase()})`;
      airTone = AIRSPACE_TONE[sev.tone] ?? 'warn';
    }
    else if (!as.verified) { airValue = 'Sin verificar'; airDetail = 'Revisa el mapa oficial de tu país'; airTone = 'warn'; }
    else if (as.count === 0 || !as.worst) { airValue = 'Libre'; airDetail = 'Sin zonas a 15 NM'; airTone = 'good'; }
    else {
      airValue = as.worst.label;
      airDetail = `${as.count} zona${as.count === 1 ? '' : 's'} cerca${as.worst.distanceNm != null ? ` · ${as.worst.distanceNm === 0 ? 'estás dentro' : as.worst.distanceNm < 0.1 ? 'a menos de 0.1 NM' : `${as.worst.distanceNm.toFixed(1)} NM`}` : ''}`;
      airTone = AIRSPACE_TONE[as.worst.tone] ?? 'warn';
    }
  }
  // The nearest registered obstacle is a heads-up only: OpenAIP's list is
  // incomplete, so it never changes the takeoff decision.
  const nearObstacle = obstacles.summary?.items[0];
  if (nearObstacle?.distanceM != null && as && !airspace.error) {
    airDetail += ` · ${nearObstacle.typeLabel.toLowerCase()} a ${formatMeters(nearObstacle.distanceM)}`;
  }

  // ── Takeoff decision: the weather status, capped by the airspace ──
  const airInput: AirspaceInput = lat === null || lon === null ? { kind: 'no-location' }
    : airspace.error ? { kind: 'error' }
    : as ? { kind: 'ready', verified: as.verified, zones: as.zones }
    : { kind: 'loading' };
  const verdict = airspaceVerdict(airInput);
  const finalStatus: FlightStatus = worseStatus(data.status, verdict.level);

  // ── Conditions ──
  const visKm = data.visibility === null ? null : parseFloat(data.visibility);
  const condDetail = [
    visKm !== null && Number.isFinite(visKm) ? `Visibilidad ${visKm} km` : 'Visibilidad sin dato',
    data.clouds !== null ? `nubes ${Math.round(data.clouds)}%` : null,
  ].filter(Boolean).join(' · ');
  const rainNow = data.precipMm !== null && data.precipMm > 0;

  return (
    <div className="flex flex-col gap-3 animate-in fade-in duration-300">
      <StatusCard data={data} status={finalStatus} verdict={verdict} t={t} onOpen={() => setSheet('status')} />

      <div className="grid grid-cols-2 gap-3">
        <SummaryCard
          icon={Wind} title="Viento"
          value={windKnown ? String(kt(windKmh)) : '—'} unit={windKnown ? 'kt' : undefined}
          detail={sample ? 'Buscando…' : gustKnown ? `Ráfagas ${kt(gustKmh as number)} kt · ${data.surfaceWind.direction}` : 'Ráfagas sin dato'}
          tone={windTone} onClick={() => setSheet('wind')}
        />
        <SummaryCard
          icon={Activity} title="Índice Kp"
          value={kp === null ? '—' : kp.toFixed(1)}
          detail={kp === null ? 'Sin dato: revisa antes de volar' : [data.kpSource?.includes('guardada') ? 'Última lectura guardada' : '', data.kpTime ? formatKpBlock(data.kpTime) : ''].filter(Boolean).join(' · ')}
          tone={kpTone} onClick={() => setSheet('kp')}
        />
        <SummaryCard
          icon={RadioTower} title="METAR"
          value={nearest ? nearest.icaoId : lat === null ? '—' : metar.loading ? '…' : 'Ninguno'}
          unit={nearest?.fltcat}
          detail={nearest
            ? (nearest.distanceKm != null ? `A ${Math.round(nearest.distanceKm)} km de ti` : nearest.name ?? '')
            : metar.loading ? 'Buscando estaciones' : metar.error ? 'No respondió el servicio' : 'Sin aeropuerto con METAR cerca'}
          tone={fltcatTone(nearest?.fltcat)} onClick={() => setSheet('metar')}
        />
        <SummaryCard
          icon={AirspaceIcon} title="Espacio aéreo"
          value={airValue} detail={airDetail} tone={airTone}
          onClick={() => setSheet('airspace')}
        />
        <SummaryCard
          icon={Thermometer} title="Condiciones"
          value={sample ? '—' : `${Math.round(data.temperature)}°`}
          detail={sample ? 'Buscando…' : rainNow ? `Lloviendo · ${condDetail}` : condDetail}
          tone={sample ? 'neutral' : rainNow ? 'bad' : 'neutral'}
          onClick={() => setSheet('conditions')}
        />
        <SummaryCard
          icon={Sunrise} title="Luz del día"
          value={!sample && data.sun.sunset ? data.sun.sunset : '—'}
          detail={!sample && data.sun.sunrise ? `Atardecer · amanece ${data.sun.sunrise}` : 'Sin dato de sol'}
          onClick={() => setSheet('sun')}
        />
      </div>

      {/* ── Sheets ───────────────────────────────────────────────────────── */}
      {!sample && (
        <StatusFactorsModal
          open={sheet === 'status'} onClose={close}
          status={finalStatus} aiMessage={statusMessage(data, verdict)} profileLabel={profileLabel} data={data}
          airspace={verdict}
        />
      )}

      <Sheet open={sheet === 'wind'} onClose={close} title="Viento" subtitle="En nudos (kt), en superficie y en altura">
        {sample ? <Searching /> : (
          <>
            <TacticalTopBar
              gpsAccuracyM={data.gpsAccuracyM} kpIndex={data.kpIndex} kpTime={data.kpTime} kpSource={data.kpSource}
              surfaceWind={data.surfaceWind} maxGusts={data.maxGusts} online={online} limits={L}
            />
            {data.verticalProfile?.length > 0 && <VerticalWindProfile verticalProfile={data.verticalProfile} />}
            <WindForecastTable />
          </>
        )}
      </Sheet>

      <Sheet open={sheet === 'kp'} onClose={close} title="Índice Kp" subtitle="Actividad geomagnética">
        <Note>
          El Kp mide qué tan alterado está el campo magnético de la Tierra, de 0 a 9.
          Con Kp alto la brújula y el GPS del dron pueden fallar. Hasta 3 es tranquilo;
          desde 4.5 la app pide precaución.
        </Note>
        {kp === null ? (
          <Note tone="warn">No pudimos obtener el Kp. Revísalo antes de volar.</Note>
        ) : (
          <Note>
            Ahora: <b>{kp.toFixed(1)}</b>{data.kpSource?.includes('guardada') ? ' · última lectura guardada' : ''}{data.kpTime ? ` · ${formatKpBlock(data.kpTime)}` : ''}
          </Note>
        )}
        {data.kpForecast && data.kpForecast.length > 0 && <KpTimelineScrubber kpForecast={data.kpForecast} />}
      </Sheet>

      <Sheet open={sheet === 'metar'} onClose={close} title="METAR cercano" subtitle="Reporte oficial de los aeropuertos más cercanos">
        <MetarDetail stations={metar.stations} loading={metar.loading} error={metar.error} />
      </Sheet>

      <Sheet open={sheet === 'airspace'} onClose={close} title="Espacio aéreo" subtitle="Zonas a 15 NM de tu punto">
        {lat !== null && lon !== null ? (
          <>
            <NoFlyZones lat={lat} lon={lon} />
            <ObstaclesNote {...obstacles} />
            <NotamAlert lat={lat} lon={lon} />
            <OfficialMaps lat={lat} lon={lon} country={airspace.summary?.backup?.country ?? obstacles.summary?.country ?? null} />
          </>
        ) : <Note tone="warn">Necesitamos tu ubicación para revisar las zonas cercanas.</Note>}
      </Sheet>

      <Sheet open={sheet === 'conditions'} onClose={close} title="Condiciones" subtitle="Temperatura, lluvia, nubes y visibilidad">
        {sample ? <Searching /> : (
          <>
            <WeatherCards temperature={data.temperature} feelsLike={data.feelsLike} precipMm={data.precipMm} clouds={data.clouds} />
            <AtmosphereCards visibility={data.visibility} cloudBase={data.cloudBase} />
            <SourceNotes data={data} />
          </>
        )}
      </Sheet>

      <Sheet open={sheet === 'sun'} onClose={close} title="Luz del día" subtitle="Horas de vuelo con luz natural">
        {sample ? <Searching /> : <FlightWindow sun={data.sun} />}
      </Sheet>
    </div>
  );
}

// ─── Status card ────────────────────────────────────────────────────────────
/** The airspace sentence goes first when the airspace limits the flight at least as much as the weather. */
function statusMessage(data: TelemetryData, verdict: AirspaceVerdict): string {
  if (verdict.level === 'GO' || !verdict.message) return data.aiMessage;
  const rank = { GO: 0, CAUTION: 1, 'NO-GO': 2 } as const;
  return rank[verdict.level] >= rank[data.status]
    ? `${verdict.message} ${data.aiMessage}`
    : `${data.aiMessage} ${verdict.message}`;
}

function StatusCard({ data, status, verdict, t, onOpen }: {
  data: TelemetryData;
  status: FlightStatus;
  verdict: AirspaceVerdict;
  t: ReturnType<typeof useTranslation>['t'];
  onOpen: () => void;
}) {
  if (data.isSample) {
    return (
      <div role="status" className="z-card rounded-[22px] px-4 py-3.5" style={{ border: '1px solid var(--z-border)' }}>
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-6 h-6 shrink-0" style={{ color: 'var(--color-system-orange)' }} />
          <h2 className="text-[19px] font-semibold leading-tight" style={{ color: 'var(--color-system-orange)' }}>
            {t('status_nodata')}
          </h2>
        </div>
        <p className="text-[13px] leading-snug mt-1.5 line-clamp-3" style={{ color: 'var(--z-text)' }}>{data.aiMessage}</p>
      </div>
    );
  }
  const cfg = {
    GO:        { Icon: ShieldCheck, tone: 'good' as Tone, key: 'status_go' as const },
    CAUTION:   { Icon: ShieldAlert, tone: 'warn' as Tone, key: 'status_caution' as const },
    'NO-GO':   { Icon: ShieldX,     tone: 'bad' as Tone,  key: 'status_nogo' as const },
  }[status];
  const color = TONE_COLOR[cfg.tone];
  // While the airspace is still being checked, the weather alone can't authorize.
  const heading = verdict.pending && data.status === 'GO' ? 'REVISANDO EL ESPACIO AÉREO' : t(cfg.key);
  return (
    <button
      onClick={onOpen}
      className="z-card rounded-[22px] px-4 py-3.5 text-left w-full active:scale-[0.98] transition theme-transition"
      style={{ border: `1px solid ${color}`, boxShadow: 'var(--z-shadow)' }}
    >
      <div className="flex items-center gap-2.5">
        <cfg.Icon className="w-7 h-7 shrink-0" style={{ color }} strokeWidth={2.2} />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-medium" style={{ color: 'var(--z-muted)' }}>Condiciones de vuelo</p>
          <h2 className="text-[20px] font-semibold leading-tight" style={{ color }}>{heading}</h2>
        </div>
        <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
      </div>
      <p className="text-[13px] leading-snug mt-2 line-clamp-3" style={{ color: 'var(--z-text)' }}>{statusMessage(data, verdict)}</p>
      {data.weatherAgeMin != null && (
        <p className="text-[11px] mt-1.5" style={{ color: 'var(--color-system-orange)' }}>
          Sin conexión con las fuentes: es la última lectura guardada, de hace {ageText(data.weatherAgeMin)}.
        </p>
      )}
    </button>
  );
}

// ─── METAR detail ───────────────────────────────────────────────────────────
function MetarDetail({ stations, loading, error }: { stations: MetarStation[]; loading: boolean; error: boolean }) {
  const [picked, setPicked] = useState<string | null>(null);
  if (loading) return <Searching text="Buscando estaciones METAR cercanas…" />;
  if (error) return <Note tone="warn">El servicio de METAR no respondió. Intenta de nuevo en unos minutos.</Note>;
  if (stations.length === 0) {
    return (
      <Note>
        No hay aeropuertos con reporte METAR cerca de tu punto. El viento y el clima de la app vienen
        de modelos de pronóstico para tu ubicación, no de una observación.
      </Note>
    );
  }
  const sel = stations.find((s) => s.icaoId === picked) ?? stations[0];
  const bases = (sel.clouds ?? []).map((c) => c.base).filter((b): b is number => typeof b === 'number');
  const color = TONE_COLOR[fltcatTone(sel.fltcat)];
  return (
    <>
      <section className="z-card rounded-[20px] p-4 flex flex-col gap-3" style={{ border: '1px solid var(--z-border)' }}>
        <div className="flex items-baseline gap-2">
          <span className="text-[24px] font-bold" style={{ color: 'var(--z-text)' }}>{sel.icaoId}</span>
          <span className="text-[12px] truncate" style={{ color: 'var(--z-muted)' }}>{sel.name ?? ''}</span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Mini label="Categoría" value={sel.fltcat ?? '—'} color={color} />
          <Mini label="Distancia" value={sel.distanceKm != null ? `${Math.round(sel.distanceKm)} km` : '—'} />
          <Mini label="Nubes más bajas" value={bases.length ? `${Math.min(...bases)} ft` : 'Despejado'} />
        </div>
        {sel.rawOb && (
          <p className="text-[12px] leading-snug break-words rounded-xl p-3 font-data"
            style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
            {sel.rawOb}
          </p>
        )}
        <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
          VFR: buena visibilidad · MVFR: algo limitada · IFR / LIFR: mala visibilidad o nubes bajas.
        </p>
      </section>
      {stations.length > 1 && (
        <section className="z-card rounded-[20px] overflow-hidden" style={{ border: '1px solid var(--z-border)' }}>
          {stations.slice(0, 8).map((s, i) => (
            <button
              key={s.icaoId}
              onClick={() => setPicked(s.icaoId)}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-left"
              style={{ borderTop: i === 0 ? 'none' : '1px solid var(--z-border)', background: s.icaoId === sel.icaoId ? 'var(--z-surface)' : 'transparent' }}
            >
              <span className="text-[14px] font-semibold w-14" style={{ color: 'var(--z-text)' }}>{s.icaoId}</span>
              <span className="text-[12px] flex-1 truncate" style={{ color: 'var(--z-muted)' }}>{s.name ?? ''}</span>
              <span className="text-[12px] font-semibold" style={{ color: TONE_COLOR[fltcatTone(s.fltcat)] }}>{s.fltcat ?? '—'}</span>
              <span className="text-[12px] w-14 text-right" style={{ color: 'var(--z-muted)' }}>
                {s.distanceKm != null ? `${Math.round(s.distanceKm)} km` : ''}
              </span>
            </button>
          ))}
        </section>
      )}
    </>
  );
}

// ─── Small pieces ───────────────────────────────────────────────────────────
function Mini({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-xl py-2 px-1" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
      <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>{label}</p>
      <p className="text-[14px] font-semibold" style={{ color: color ?? 'var(--z-text)' }}>{value}</p>
    </div>
  );
}

/** "Colombia", or the code when the browser has no name for it. */
function countryName(cc: string): string {
  try { return new Intl.DisplayNames(['es'], { type: 'region' }).of(cc) ?? cc; } catch { return cc; }
}

function obstacleLine(o: PointProps): string {
  const what = o.name !== o.typeLabel ? `${o.typeLabel} «${o.name}»` : o.typeLabel;
  const height = o.heightM != null ? `altura ${o.heightM} m` : 'altura desconocida';
  return `${what} · a ${formatMeters(o.distanceM ?? 0)} · ${height}`;
}

/** Obstacles near the pilot. Informative: never changes the GO / no-go. */
function ObstaclesNote({ loading, error, summary }: { loading: boolean; error: boolean; summary: NearbyObstacles | null }) {
  const km = `${OBSTACLE_RADIUS_KM} km`;
  if (loading) return <Searching text={`Buscando obstáculos a ${km}…`} />;
  if (error || !summary || summary.source === 'unavailable') {
    return <Note tone="warn">No se pudieron revisar los obstáculos cercanos. Mira bien el lugar antes de volar.</Note>;
  }
  const scope = summary.country ? ` Solo se revisa ${countryName(summary.country)}.` : '';
  if (summary.items.length === 0) {
    return (
      <Note>
        {summary.source === 'none'
          ? 'No hay obstáculos registrados para esta zona.'
          : `Sin obstáculos registrados a ${km}.`}
        {' '}La lista está incompleta: mira bien el lugar antes de volar.{scope}
      </Note>
    );
  }
  return (
    <Note tone="warn">
      <b>Obstáculos registrados a menos de {km}:</b>
      {summary.items.slice(0, 5).map((o, i) => <span key={`${o.id}-${i}`} className="block">{obstacleLine(o)}</span>)}
      <span className="block mt-1 text-[11px]" style={{ color: 'var(--z-muted)' }}>
        La lista está incompleta y no cambia la decisión de vuelo.{scope}
      </span>
    </Note>
  );
}

function Note({ children, tone }: { children: React.ReactNode; tone?: 'warn' }) {
  return (
    <p className="text-[13px] leading-relaxed rounded-2xl px-4 py-3"
      style={{
        background: 'var(--z-card)',
        border: `1px solid ${tone === 'warn' ? 'var(--color-system-orange)' : 'var(--z-border)'}`,
        color: 'var(--z-text)',
      }}>
      {children}
    </p>
  );
}

function Searching({ text }: { text?: string }) {
  if (text) return <p className="text-[13px] text-center py-8 animate-pulse" style={{ color: 'var(--z-muted)' }}>{text}</p>;
  return (
    <div className="text-center py-6 px-2">
      <p className="text-[14px] font-semibold animate-pulse" style={{ color: 'var(--z-text)' }}>Buscando el clima de este lugar</p>
      <p className="text-[12px] mt-1" style={{ color: 'var(--z-muted)' }}>
        Viento, temperatura, visibilidad y techo aparecerán aquí en cuanto responda una de las fuentes
        (Open-Meteo, MET Norway o el METAR más cercano).
      </p>
    </div>
  );
}

function SourceNotes({ data }: { data: TelemetryData }) {
  if (!data.weatherSource) return null;
  return (
    <div className="text-[11px] flex flex-col gap-0.5 px-1" style={{ color: 'var(--z-muted)' }}>
      <p>
        {data.weatherAgeMin != null && (
          <span style={{ color: 'var(--color-system-orange)' }}>Clima: última lectura, hace {ageText(data.weatherAgeMin)}</span>
        )}
      </p>
      {(data.weatherNotes ?? []).map((n, i) => <p key={i}>{n}</p>)}
    </div>
  );
}

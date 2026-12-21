"use client";
// FlightHome — the "Vuelo" tab. One screen: the GO / caution / no-go card on
// top and six summary cards under it. Tapping any card opens its full detail
// in a sheet from the bottom (Apple Weather style), instead of one long page.

import { useEffect, useState } from 'react';
import {
  ShieldCheck, ShieldAlert, ShieldX, ChevronRight, Satellite, Compass, Eye,
  Wind, Activity, RefreshCw, RadioTower, ShieldAlert as AirspaceIcon, Thermometer, Sunrise,
} from 'lucide-react';
import { useStore, type TelemetryData } from '@/store/useStore';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeText } from '@/lib/i18n/localizeDynamic';
import { fromKmh, WIND_UNIT_LABEL, fromC, tempUnitLabel, formatDistKm, formatVisibility, type WindUnit } from '@/lib/units';
import { usePilotData, usePilotSettings, patchPilotData } from '@/components/profile/usePilotData';
import { droneLabel, saveProfile } from '@/lib/api/pilot';
import DroneIcon from '@/components/ui/DroneIcon';
import { DRONE_LIMITS } from '@/lib/limits';
import { formatKpBlock } from '@/lib/kpFormat';
import { placeHm, zoneLabel } from '@/lib/placeTime';
import { usePlaceClock } from '@/lib/usePlaceClock';
import { metarCeilingFt, metarVisKm } from '@/lib/weather/metarView';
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
import KpMultiSourcePanel from './KpMultiSourcePanel';
import VerticalWindProfile from '@/components/telemetry/VerticalWindProfile';
import WindForecastTable from '@/components/weather/WindForecastTable';
import GnssHours from '@/components/weather/GnssHours';
import NoFlyZones from '@/components/telemetry/NoFlyZones';
import NotamAlert from '@/components/telemetry/NotamAlert';
import WeatherCards from '@/components/telemetry/WeatherCards';
import AtmosphereCards from '@/components/telemetry/AtmosphereCards';
import FlightPerformanceCards from '@/components/telemetry/FlightPerformanceCards';
import FlightWindow from '@/components/telemetry/FlightWindow';

type SheetId = 'status' | 'wind' | 'kp' | 'metar' | 'airspace' | 'conditions' | 'sun' | 'gnss' | null;

interface FlightHomeProps {
  data: TelemetryData;
  lat: number | null;
  lon: number | null;
  profileLabel: string;
  online: boolean;
  /** Reads weather and Kp again for the same place; false when it could not. */
  onRefresh: () => Promise<boolean>;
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

export default function FlightHome({ data, lat, lon, profileLabel, online, onRefresh }: FlightHomeProps) {
  const { t, tr, locale } = useTranslation();
  const clock = usePlaceClock();
  const { drones, profile, profileState } = usePilotData();
  const settings = usePilotSettings();
  const activeDrones = drones.filter((d) => !d.retired);
  const currentDroneId = settings.defaultDroneId ?? activeDrones[0]?.id ?? null;
  const switchQuickDrone = (droneId: string) => {
    const nextSettings = { ...settings, defaultDroneId: droneId };
    if (profile && profileState === 'live') {
      patchPilotData({ profile: { ...profile, settings: nextSettings } });
      saveProfile({ ...profile, settings: nextSettings }).catch(() => {});
    } else {
      patchPilotData({ localSettings: nextSettings });
    }
  };
  const windUnit: WindUnit = settings.windUnit ?? 'kt';
  const tempUnit = settings.tempUnit ?? 'c';
  const distUnit = settings.distanceUnit ?? 'km';
  const [sheet, setSheet] = useState<SheetId>(null);
  const close = () => setSheet(null);
  const metar = useNearbyMetar(lat, lon);
  const airspace = useAirspaceSummary(lat, lon);
  const obstacles = useNearbyObstacles(lat, lon);
  const sample = !!data.isSample;

  // The Mapa button shows how many zones or notices are near; unknown = no badge.
  const setNearbyZones = useStore(s => s.setNearbyZones);
  const isLoadingTelemetry = useStore(s => s.isLoadingTelemetry);
  const switchingLocation = isLoadingTelemetry && lat !== null;
  const zoneCount = airspace.summary?.count ?? null;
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
  let airDetail = tr('Revisando zonas cercanas', 'Checking nearby zones', 'Verificando zonas próximas');
  let airTone: Tone = 'neutral';
  if (lat === null) { airValue = '—'; airDetail = tr('Falta tu ubicación', 'Location needed', 'Falta sua localização'); }
  else if (airspace.error) { airValue = tr('Sin verificar', 'Unverified', 'Não verificado'); airDetail = tr('No respondió el servicio', 'Service did not respond', 'Serviço não respondeu'); airTone = 'warn'; }
  else if (as) {
    const insideZone = as.zones
      .filter((z) => z.distanceNm === 0 && AIRSPACE_SEVERITY[z.type])
      .sort((a, b) => AIRSPACE_SEVERITY[a.type].priority - AIRSPACE_SEVERITY[b.type].priority)[0];
    if (insideZone) {
      const sev = AIRSPACE_SEVERITY[insideZone.type];
      airValue = tr('Dentro', 'Inside', 'Dentro');
      airDetail = `${insideZone.name} (${localizeText(sev.label, locale).toLowerCase()})`;
      airTone = AIRSPACE_TONE[sev.tone] ?? 'warn';
    }
    else if (!as.verified) { airValue = tr('Sin verificar', 'Unverified', 'Não verificado'); airDetail = tr('Revisa el mapa oficial de tu país', 'Check your country official map', 'Consulte o mapa oficial do seu país'); airTone = 'warn'; }
    else if (as.count === 0 || !as.worst) { airValue = tr('Libre', 'Clear', 'Livre'); airDetail = tr('Sin zonas a 15 NM', 'No zones within 15 NM', 'Sem zonas em 15 NM'); airTone = 'good'; }
    else {
      airValue = localizeText(as.worst.label, locale);
      airDetail = tr(
        `${as.count} zona${as.count === 1 ? '' : 's'} cerca${as.worst.distanceNm != null ? ` · ${as.worst.distanceNm === 0 ? 'estás dentro' : as.worst.distanceNm < 0.1 ? 'a menos de 0.1 NM' : `${as.worst.distanceNm.toFixed(1)} NM`}` : ''}`,
        `${as.count} zone${as.count === 1 ? '' : 's'} nearby${as.worst.distanceNm != null ? ` · ${as.worst.distanceNm === 0 ? 'inside' : as.worst.distanceNm < 0.1 ? '< 0.1 NM' : `${as.worst.distanceNm.toFixed(1)} NM`}` : ''}`,
        `${as.count} zona${as.count === 1 ? '' : 's'} próxima${as.count === 1 ? '' : 's'}${as.worst.distanceNm != null ? ` · ${as.worst.distanceNm === 0 ? 'você está dentro' : as.worst.distanceNm < 0.1 ? '< 0.1 NM' : `${as.worst.distanceNm.toFixed(1)} NM`}` : ''}`,
      );
      airTone = AIRSPACE_TONE[as.worst.tone] ?? 'warn';
    }
  }
  // The nearest registered obstacle is a heads-up only: OpenAIP's list is
  // incomplete, so it never changes the takeoff decision.
  const nearObstacle = obstacles.summary?.items[0];
  if (nearObstacle?.distanceM != null && as && !airspace.error) {
    airDetail += ` · ${nearObstacle.typeLabel.toLowerCase()} ${formatMeters(nearObstacle.distanceM)}`;
  }

  // ── Takeoff decision: the weather status, capped by the airspace ──
  const airInput: AirspaceInput = lat === null || lon === null ? { kind: 'no-location' }
    : airspace.error ? { kind: 'error' }
    : as ? { kind: 'ready', verified: as.verified, zones: as.zones }
    : { kind: 'loading' };
  const verdict = airspaceVerdict(airInput, settings.airspaceBufferKm ?? 0);
  const finalStatus: FlightStatus = worseStatus(data.status, verdict.level);

  // ── Conditions ──
  const visKm = data.visibility === null ? null : parseFloat(data.visibility);
  const condDetail = [
    visKm !== null && Number.isFinite(visKm) ? `${tr('Visibilidad', 'Visibility', 'Visibilidade')} ${formatVisibility(visKm, distUnit)}` : tr('Visibilidad sin dato', 'Visibility N/A', 'Visibilidade N/D'),
    data.clouds !== null ? `${tr('nubes', 'clouds', 'nuvens')} ${Math.round(data.clouds)}%` : null,
  ].filter(Boolean).join(' · ');
  const rainNow = data.precipMm !== null && data.precipMm > 0;

  return (
    <div className="flex flex-col gap-3 animate-in fade-in duration-300">
      {/* Quick 1-tap drone switcher (when pilot has 2+ active drones) */}
      {activeDrones.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {activeDrones.map((d) => {
            const active = d.id === currentDroneId;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => switchQuickDrone(d.id)}
                className="flex items-center gap-1.5 px-3 h-8 rounded-full text-[12px] font-semibold shrink-0 transition active:scale-95"
                style={{
                  background: active ? 'var(--z-cyan)' : 'var(--z-card)',
                  color: active ? '#ffffff' : 'var(--z-text)',
                  border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                }}
              >
                <DroneIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[140px] truncate">{droneLabel(d)}</span>
              </button>
            );
          })}
        </div>
      )}

      <StatusCard data={data} status={finalStatus} verdict={verdict} t={t} loading={switchingLocation} onOpen={() => setSheet('status')} />
      {airspace.error && !switchingLocation && (
        <button type="button" onClick={airspace.retry}
          className="self-start inline-flex items-center gap-1.5 px-3.5 h-10 rounded-full text-[13px] font-semibold active:scale-[0.98] transition"
          style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
          <RefreshCw className="w-4 h-4" /> {tr('Verificar el espacio aéreo de nuevo', 'Check airspace again', 'Verificar o espaço aéreo de novo')}
        </button>
      )}

      <div className={`grid grid-cols-2 gap-3 transition-opacity duration-200 ${switchingLocation ? 'opacity-45 pointer-events-none' : ''}`}>
        <SummaryCard
          icon={Wind} title={tr('Viento', 'Wind', 'Vento')}
          value={windKnown ? String(fromKmh(windKmh, windUnit)) : '—'} unit={windKnown ? WIND_UNIT_LABEL[windUnit] : undefined}
          detail={sample ? tr('Buscando…', 'Loading…', 'Carregando…') : gustKnown ? `${tr('Ráfagas', 'Gusts', 'Rajadas')} ${fromKmh(gustKmh as number, windUnit)} ${WIND_UNIT_LABEL[windUnit]} · ${data.surfaceWind.direction}` : tr('Ráfagas sin dato', 'Gusts N/A', 'Rajadas N/D')}
          tone={windTone} onClick={() => setSheet('wind')}
        />
        <SummaryCard
          icon={Activity} title={tr('Índice Kp', 'Kp Index', 'Índice Kp')}
          value={kp === null ? '—' : kp.toFixed(1)}
          detail={kp === null ? tr('Sin dato: revisa antes de volar', 'No data: check before flying', 'Sem dado: verifique antes de voar') : [data.kpSaved ? tr('Última lectura guardada', 'Last saved reading', 'Última leitura salva') : '', data.kpTime ? formatKpBlock(data.kpTime, clock, locale) : ''].filter(Boolean).join(' · ')}
          tone={kpTone} onClick={() => setSheet('kp')}
        />
        <SummaryCard
          icon={RadioTower} title="METAR"
          value={nearest ? nearest.icaoId : lat === null ? '—' : metar.loading ? '…' : tr('Ninguno', 'None', 'Nenhum')}
          unit={nearest?.fltcat}
          detail={nearest
            ? (nearest.distanceKm != null ? tr(`A ${formatDistKm(nearest.distanceKm, distUnit)} de ti`, `${formatDistKm(nearest.distanceKm, distUnit)} away`, `A ${formatDistKm(nearest.distanceKm, distUnit)} de você`) : nearest.name ?? '')
            : metar.loading ? tr('Buscando estaciones', 'Searching stations', 'Buscando estações') : metar.error ? tr('No respondió el servicio', 'Service unavailable', 'Serviço indisponível') : tr('Sin aeropuerto con METAR cerca', 'No nearby METAR station', 'Sem aeroporto com METAR próximo')}
          tone={fltcatTone(nearest?.fltcat)} onClick={() => setSheet('metar')}
        />
        <SummaryCard
          icon={AirspaceIcon} title={tr('Espacio aéreo', 'Airspace', 'Espaço aéreo')}
          value={airValue} detail={airDetail} tone={airTone}
          onClick={() => setSheet('airspace')}
        />
        <SummaryCard
          icon={Thermometer} title={tr('Condiciones', 'Conditions', 'Condições')}
          value={sample ? '—' : `${fromC(data.temperature, tempUnit)}${tempUnitLabel(tempUnit)}`}
          detail={sample ? tr('Buscando…', 'Loading…', 'Carregando…') : rainNow ? `${tr('Lloviendo', 'Raining', 'Chovendo')} · ${condDetail}` : condDetail}
          tone={sample ? 'neutral' : rainNow ? 'bad' : 'neutral'}
          onClick={() => setSheet('conditions')}
        />
        <SummaryCard
          icon={Sunrise} title={tr('Luz del día', 'Daylight', 'Luz do dia')}
          value={!sample && data.sun.sunset ? data.sun.sunset : '—'}
          detail={!sample && data.sun.sunrise ? tr(`Atardecer · amanece ${data.sun.sunrise} (${zoneLabel(clock)})`, `Sunset · sunrise ${data.sun.sunrise} (${zoneLabel(clock)})`, `Pôr do sol · nasce ${data.sun.sunrise} (${zoneLabel(clock)})`) : tr('Sin dato de sol', 'Sun data N/A', 'Sem dado solar')}
          onClick={() => setSheet('sun')}
        />
      </div>

      {/* Compact optional GNSS satellites launcher (moved out of Clima without cluttering Vuelo) */}
      {lat !== null && lon !== null && (
        <button
          type="button"
          onClick={() => setSheet('gnss')}
          className="z-card rounded-[18px] px-4 py-3 flex items-center gap-3 text-left w-full active:scale-[0.98] transition"
          style={{ border: '0.5px solid var(--z-border)' }}
        >
          <Satellite className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold leading-tight" style={{ color: 'var(--z-text)' }}>{tr('Satélites GNSS', 'GNSS Satellites', 'Satélites GNSS')}</p>
            <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>{tr('Recepción satelital y señal GPS por horas', 'Hourly satellite reception & GPS lock', 'Recepção de satélites e sinal GPS por hora')}</p>
          </div>
          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
        </button>
      )}

      {/* ── Sheets (Apple full-screen top-to-bottom views) ───────────────── */}
      {!sample && (
        <StatusFactorsModal
          open={sheet === 'status'} onClose={close}
          status={finalStatus} aiMessage={statusMessage(data, verdict)} profileLabel={profileLabel} data={data}
          airspace={verdict}
        />
      )}

      <Sheet open={sheet === 'wind'} onClose={close} fullScreen title={tr('Viento', 'Wind', 'Vento')} subtitle={tr(`Velocidad, ráfagas y perfil vertical en ${WIND_UNIT_LABEL[windUnit]}`, `Speed, gusts and vertical profile in ${WIND_UNIT_LABEL[windUnit]}`, `Velocidade, rajadas e perfil vertical em ${WIND_UNIT_LABEL[windUnit]}`)}>
        {sample ? <Searching /> : (
          <>
            <WindHeroCard
              windKmh={windKnown ? windKmh : null}
              gustKmh={gustKnown ? (gustKmh as number) : null}
              direction={data.surfaceWind.direction}
              angle={data.surfaceWind.angle}
              limitGustKmh={L.gustsKmh}
              tone={windTone}
              windUnit={windUnit}
            />
            <TacticalTopBar
              gpsAccuracyM={data.gpsAccuracyM} kpIndex={data.kpIndex} kpTime={data.kpTime}
              surfaceWind={data.surfaceWind} maxGusts={data.maxGusts} online={online} limits={L}
            />
            {data.verticalProfile?.length > 0 && <VerticalWindProfile verticalProfile={data.verticalProfile} />}
            <WindForecastTable />
          </>
        )}
      </Sheet>

      <Sheet open={sheet === 'kp'} onClose={close} fullScreen title={tr('Índice Kp', 'Kp Index', 'Índice Kp')} subtitle={tr('Verificación geomagnética en varias redes', 'Geomagnetic verification across networks', 'Verificação geomagnética em várias redes')}>
        <KpMultiSourcePanel data={data} limits={L} onRefresh={onRefresh} />
      </Sheet>

      <Sheet open={sheet === 'metar'} onClose={close} fullScreen title={tr('METAR cercano', 'Nearby METAR', 'METAR próximo')} subtitle={tr('Observaciones aeronáuticas oficiales cerca de ti', 'Official aviation observations near you', 'Observações aeronáuticas oficiais perto de você')}>
        <MetarDetail stations={metar.stations} loading={metar.loading} error={metar.error} />
      </Sheet>

      <Sheet open={sheet === 'airspace'} onClose={close} fullScreen title={tr('Espacio aéreo', 'Airspace', 'Espaço aéreo')} subtitle={tr('Zonas y avisos a 15 NM de tu punto', 'Zones and notices within 15 NM', 'Zonas e avisos a 15 NM do seu ponto')}>
        {lat !== null && lon !== null ? (
          <>
            <NoFlyZones key={`${lat},${lon}`} summary={airspace.summary} loading={airspace.loading} error={airspace.error} onRetry={airspace.retry} />
            <ObstaclesNote {...obstacles} locationName={data.locationName} nearestAirportKm={nearest?.distanceKm ?? null} />
            {airspace.summary && <NotamAlert notices={airspace.summary.notices} />}
            <OfficialMaps lat={lat} lon={lon} locationName={data.locationName} country={airspace.summary?.backup?.country ?? obstacles.summary?.country ?? null} />
          </>
        ) : <Note tone="warn">{tr('Necesitamos tu ubicación para revisar las zonas cercanas.', 'Location is needed to check nearby airspace.', 'Precisamos da sua localização para verificar o espaço aéreo.')}</Note>}
      </Sheet>

      <Sheet open={sheet === 'conditions'} onClose={close} fullScreen title={tr('Condiciones', 'Conditions', 'Condições')} subtitle={tr('Temperatura, lluvia, visibilidad, rocío y altitud de densidad', 'Temperature, rain, visibility, dew point & density altitude', 'Temperatura, chuva, visibilidade, orvalho e altitude densidade')}>
        {sample ? <Searching /> : (
          <>
            <WeatherCards temperature={data.temperature} feelsLike={data.feelsLike} precipMm={data.precipMm} clouds={data.clouds} />
            <AtmosphereCards visibility={data.visibility} cloudBase={data.cloudBase} clouds={data.clouds} metar={nearest} observedAt={data.observedAt} weatherSource={data.weatherSource} />
            <FlightPerformanceCards
              temperature={data.temperature}
              dewPoint={data.dewPoint}
              elevationM={data.elevationM ?? null}
              pressureHpa={data.pressureHpa ?? null}
              densityAltitudeFt={data.densityAltitudeFt ?? null}
              windKmh={windKnown ? windKmh : 0}
            />
            <SourceNotes data={data} />
          </>
        )}
      </Sheet>

      <Sheet open={sheet === 'sun'} onClose={close} fullScreen title={tr('Luz del día', 'Daylight', 'Luz do dia')} subtitle={tr('Horas de vuelo con luz natural', 'Daylight flying window', 'Janela de voo com luz natural')}>
        {sample ? <Searching /> : <FlightWindow sun={data.sun} zone={zoneLabel(clock)} />}
      </Sheet>

      <Sheet open={sheet === 'gnss'} onClose={close} fullScreen title={tr('Satélites GNSS', 'GNSS Satellites', 'Satélites GNSS')} subtitle={tr('Calidad de señal satelital y ventanas óptimas', 'Satellite signal quality & optimal windows', 'Qualidade do sinal satelital e janelas ideais')}>
        {lat !== null && lon !== null ? (
          <GnssHours lat={lat} lon={lon} />
        ) : (
          <Note tone="warn">{tr('Necesitamos tu ubicación para calcular la cobertura satelital.', 'We need your location to compute satellite coverage.', 'Precisamos da sua localização para calcular a cobertura satelital.')}</Note>
        )}
      </Sheet>
    </div>
  );
}

// ─── Status card ────────────────────────────────────────────────────────────
/** The airspace sentence goes first when the airspace limits the flight at least as much as the weather. */
function statusMessage(data: TelemetryData, verdict: AirspaceVerdict): string {
  if (verdict.level === 'GO' || !verdict.message) return data.aiMessage;
  // ZEF-05: When airspace is unverified, never append a "dentro de tus límites" phrase that reads like GO.
  if (verdict.short === 'Sin verificar' || verdict.short === 'Sin ubicación') {
    return `${verdict.message} No podemos confirmar la legalidad del vuelo en este punto.`;
  }
  const rank = { GO: 0, CAUTION: 1, 'NO-GO': 2 } as const;
  return rank[verdict.level] >= rank[data.status]
    ? `${verdict.message} ${data.aiMessage}`
    : `${data.aiMessage} ${verdict.message}`;
}

function StatusCard({ data, status, verdict, t, loading, onOpen }: {
  data: TelemetryData;
  status: FlightStatus;
  verdict: AirspaceVerdict;
  t: ReturnType<typeof useTranslation>['t'];
  loading?: boolean;
  onOpen: () => void;
}) {
  const { tr, locale } = useTranslation();
  // ZEF-01: Never show the previous city's GO / NO-GO decision while fetching a new location.
  if (loading) {
    return (
      <div role="status" className="z-card rounded-[22px] px-4 py-3.5 animate-pulse" style={{ border: '1px solid var(--z-cyan)' }}>
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-6 h-6 shrink-0" style={{ color: 'var(--z-cyan)' }} />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-medium" style={{ color: 'var(--z-muted)' }}>
              {tr('Condiciones de vuelo', 'Flight conditions', 'Condições de voo')}
            </p>
            <h2 className="text-[19px] font-semibold leading-tight" style={{ color: 'var(--z-cyan)' }}>
              {tr('ACTUALIZANDO UBICACIÓN…', 'UPDATING LOCATION…', 'ATUALIZANDO LOCALIZAÇÃO…')}
            </h2>
          </div>
        </div>
        <p className="text-[13px] leading-snug mt-1.5" style={{ color: 'var(--z-muted)' }}>
          {tr('Consultando clima y espacio aéreo para este punto…', 'Fetching weather and airspace for this location…', 'Consultando clima e espaço aéreo para este ponto…')}
        </p>
      </div>
    );
  }
  if (data.isSample) {
    return (
      <div role="status" className="z-card rounded-[22px] px-4 py-3.5" style={{ border: '1px solid var(--z-border)' }}>
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-6 h-6 shrink-0" style={{ color: 'var(--color-system-orange)' }} />
          <h2 className="text-[19px] font-semibold leading-tight" style={{ color: 'var(--color-system-orange)' }}>
            {t('status_nodata')}
          </h2>
        </div>
        <p className="text-[13px] leading-snug mt-1.5 line-clamp-3" style={{ color: 'var(--z-text)' }}>
          {localizeText(data.aiMessage, locale)}
        </p>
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
  const heading = verdict.pending && data.status === 'GO'
    ? tr('REVISANDO EL ESPACIO AÉREO', 'CHECKING AIRSPACE', 'VERIFICANDO O ESPAÇO AÉREO')
    : t(cfg.key);
  return (
    <button
      onClick={onOpen}
      className="z-card rounded-[22px] px-4 py-3.5 text-left w-full active:scale-[0.98] transition theme-transition"
      style={{ border: `1px solid ${color}`, boxShadow: 'var(--z-shadow)' }}
    >
      <div className="flex items-center gap-2.5">
        <cfg.Icon className="w-7 h-7 shrink-0" style={{ color }} strokeWidth={2.2} />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-medium" style={{ color: 'var(--z-muted)' }}>
            {tr('Condiciones de vuelo', 'Flight conditions', 'Condições de voo')}
          </p>
          <h2 className="text-[20px] font-semibold leading-tight" style={{ color }}>{heading}</h2>
        </div>
        <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
      </div>
      <p className="text-[13px] leading-snug mt-2 line-clamp-3" style={{ color: 'var(--z-text)' }}>
        {localizeText(statusMessage(data, verdict), locale)}
      </p>
      {data.weatherAgeMin != null && (
        <p className="text-[11px] mt-1.5" style={{ color: 'var(--color-system-orange)' }}>
          {tr(
            `Sin conexión con las fuentes: es la última lectura guardada, de hace ${ageText(data.weatherAgeMin)}.`,
            `Offline from weather sources: last saved reading from ${ageText(data.weatherAgeMin)} ago.`,
            `Sem conexão com as fontes: última leitura salva há ${ageText(data.weatherAgeMin)}.`
          )}
        </p>
      )}
    </button>
  );
}

// ─── Apple-style Wind Hero Card ──────────────────────────────────────────────
function WindHeroCard({
  windKmh, gustKmh, direction, angle, limitGustKmh, tone, windUnit,
}: {
  windKmh: number | null;
  gustKmh: number | null;
  direction: string;
  angle?: number;
  limitGustKmh: number;
  tone: Tone;
  windUnit: WindUnit;
}) {
  const { tr } = useTranslation();
  const color = TONE_COLOR[tone];
  const uLabel = WIND_UNIT_LABEL[windUnit];
  const windDisp = windKmh !== null ? fromKmh(windKmh, windUnit) : null;
  const gustDisp = gustKmh !== null ? fromKmh(gustKmh, windUnit) : null;
  const limitDisp = fromKmh(limitGustKmh, windUnit);
  const ratio = gustKmh !== null && limitGustKmh > 0 ? Math.min(100, Math.round((gustKmh / limitGustKmh) * 100)) : 0;
  const verdictLabel = tone === 'good'
    ? tr('Viento estable para volar', 'Steady wind for flying', 'Vento estável para voar')
    : tone === 'warn'
      ? tr('Ráfagas moderadas · precaución', 'Moderate gusts · caution', 'Rajadas moderadas · atenção')
      : tone === 'bad'
        ? tr('Supera límite seguro de ráfagas', 'Exceeds safe gust limit', 'Acima do limite seguro de rajadas')
        : tr('Sin lectura', 'No reading', 'Sem leitura');

  return (
    <section
      className="rounded-[24px] p-5 flex flex-col gap-4"
      style={{
        background: `linear-gradient(155deg, ${color}18 0%, var(--z-card) 72%)`,
        border: `1px solid ${color}45`,
        boxShadow: 'var(--z-shadow)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
            {tr('Viento en superficie', 'Surface wind', 'Vento na superfície')}
          </p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-[48px] font-bold leading-none tabular-nums tracking-tight" style={{ color: 'var(--z-text)' }}>
              {windDisp ?? '—'}
            </span>
            <span className="text-[16px] font-semibold" style={{ color: 'var(--z-muted)' }}>{uLabel}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Visual Wind Compass */}
          <div className="w-16 h-16 rounded-full relative flex items-center justify-center shrink-0" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
            <span className="absolute top-1 text-[8px] font-bold" style={{ color: 'var(--z-muted)' }}>N</span>
            <span className="absolute bottom-1 text-[8px] font-bold" style={{ color: 'var(--z-muted)' }}>S</span>
            <span className="absolute right-1.5 text-[8px] font-bold" style={{ color: 'var(--z-muted)' }}>E</span>
            <span className="absolute left-1.5 text-[8px] font-bold" style={{ color: 'var(--z-muted)' }}>W</span>
            <svg viewBox="0 0 40 40" className="w-9 h-9" style={{ transform: `rotate(${angle ?? 0}deg)` }}>
              <polygon points="20,5 25,24 20,20 15,24" fill={color} />
              <circle cx="20" cy="20" r="2.5" fill="var(--z-text)" />
            </svg>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span className="px-3 py-1 rounded-full text-[12px] font-semibold" style={{ background: `${color}20`, color }}>
              {verdictLabel}
            </span>
            <span className="flex items-center gap-1 text-[12px] font-medium" style={{ color: 'var(--z-muted)' }}>
              <Compass className="w-3.5 h-3.5" style={{ color: 'var(--z-cyan)' }} /> {tr('Dirección', 'Direction', 'Direção')} {direction || '—'} ({Math.round(angle ?? 0)}°)
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Mini label={tr('Ráfagas', 'Gusts', 'Rajadas')} value={gustDisp !== null ? `${gustDisp} ${uLabel}` : '—'} color={color} />
        <Mini label={tr('Límite dron', 'Drone limit', 'Limite drone')} value={`${limitDisp} ${uLabel}`} />
        <Mini label={tr('Margen', 'Margin', 'Margem')} value={gustDisp !== null ? `${Math.max(0, Math.round((limitDisp - gustDisp) * 10) / 10)} ${uLabel}` : '—'} color={gustDisp !== null && gustDisp <= limitDisp ? 'var(--color-system-green)' : 'var(--color-system-red)'} />
      </div>

      {gustKmh !== null && (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px]" style={{ color: 'var(--z-muted)' }}>
            <span>{tr('Uso del límite de ráfagas', 'Gust limit usage', 'Uso do limite de rajadas')}</span>
            <span className="font-data font-semibold" style={{ color }}>{ratio}%</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(4, ratio)}%`, background: color }} />
          </div>
        </div>
      )}
    </section>
  );
}

// ─── METAR detail (Apple-style decoded card + nearby stations) ───────────────
function parseMetarBits(raw?: string) {
  if (!raw) return { wind: null, qnh: null, tempDew: null };
  const windM = /\b(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT\b/.exec(raw);
  const qnhM = /\b(Q\d{4}|A\d{4})\b/.exec(raw);
  const tdM = /\b(M?\d{2})\/(M?\d{2})\b/.exec(raw);
  const wind = windM
    ? `${windM[1] === 'VRB' ? 'Var' : `${windM[1]}°`} · ${Number(windM[2])}${windM[3] ? `–${Number(windM[3])}` : ''} kt`
    : null;
  const qnh = qnhM
    ? qnhM[1].startsWith('Q') ? `${qnhM[1].slice(1)} hPa` : `${(Number(qnhM[1].slice(1)) / 100).toFixed(2)} inHg`
    : null;
  const fmtT = (s: string) => (s.startsWith('M') ? `-${Number(s.slice(1))}°` : `${Number(s)}°`);
  const tempDew = tdM ? `${fmtT(tdM[1])} / ${fmtT(tdM[2])}` : null;
  return { wind, qnh, tempDew };
}

function MetarDetail({ stations, loading, error }: { stations: MetarStation[]; loading: boolean; error: boolean }) {
  const { tr } = useTranslation();
  const clock = usePlaceClock();
  const [picked, setPicked] = useState<string | null>(null);
  if (loading) return <Searching text={tr('Buscando estaciones METAR cercanas…', 'Searching nearby METAR stations…', 'Buscando estações METAR próximas…')} />;
  if (error) return <Note tone="warn">{tr('El servicio de METAR no respondió. Intenta de nuevo en unos minutos.', 'METAR service did not respond. Try again in a few minutes.', 'O serviço METAR não respondeu. Tente novamente em alguns minutos.')}</Note>;
  if (stations.length === 0) {
    return (
      <Note>
        {tr(
          'No hay aeropuertos con reporte METAR cerca de tu punto. El viento y el clima de la app vienen de pronósticos para tu ubicación.',
          'No airports with METAR reports near your location. Wind and weather come from local forecast models.',
          'Sem aeroportos com reporte METAR próximo. O vento e o clima vêm de modelos de previsão local.'
        )}
      </Note>
    );
  }
  const sel = stations.find((s) => s.icaoId === picked) ?? stations[0];
  const ceiling = metarCeilingFt(sel);
  const visKm = metarVisKm(sel);
  const color = TONE_COLOR[fltcatTone(sel.fltcat)];
  const bits = parseMetarBits(sel.rawOb);

  return (
    <>
      <section
        className="rounded-[24px] p-5 flex flex-col gap-4"
        style={{
          background: `linear-gradient(155deg, ${color}16 0%, var(--z-card) 72%)`,
          border: `1px solid ${color}45`,
          boxShadow: 'var(--z-shadow)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
              {tr('Estación seleccionada', 'Selected station', 'Estação selecionada')}
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-[34px] font-bold leading-none tracking-tight font-data" style={{ color: 'var(--z-text)' }}>{sel.icaoId}</span>
              {sel.distanceKm != null && (
                <span className="text-[12px] font-medium" style={{ color: 'var(--z-muted)' }}>{tr(`a ${Math.round(sel.distanceKm)} km`, `${Math.round(sel.distanceKm)} km away`, `a ${Math.round(sel.distanceKm)} km`)}</span>
              )}
            </div>
            {sel.name && <p className="text-[13px] mt-1 truncate" style={{ color: 'var(--z-muted)' }}>{sel.name}</p>}
          </div>
          <span
            className="px-3 py-1 rounded-full text-[13px] font-bold shrink-0"
            style={{ background: `${color}22`, color }}
          >
            {sel.fltcat ?? '—'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Mini label={tr('Viento observado', 'Observed wind', 'Vento observado')} value={bits.wind ?? '—'} />
          <Mini label={tr('Techo nubes', 'Cloud ceiling', 'Teto de nuvens')} value={ceiling === null ? '—' : ceiling === 'none' ? tr('Sin techo', 'No ceiling', 'Sem teto') : `${ceiling.toLocaleString('en-US')} ft`} />
          <Mini label={tr('Visibilidad', 'Visibility', 'Visibilidade')} value={visKm === null ? '—' : formatVisibility(visKm)} />
          <Mini label={tr('Hora del reporte', 'Report time', 'Hora do reporte')} value={sel.obsTime ? `${placeHm(sel.obsTime * 1000, clock)} ${zoneLabel(clock)}` : '—'} />
          <Mini label={tr('Temp / Rocío', 'Temp / Dew', 'Temp / Orvalho')} value={bits.tempDew ?? '—'} />
          <Mini label={tr('Presión (QNH)', 'Pressure (QNH)', 'Pressão (QNH)')} value={bits.qnh ?? '—'} />
        </div>

        {sel.rawOb && (
          <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Reporte METAR crudo', 'Raw METAR report', 'Reporte METAR original')}</span>
            <p className="text-[12px] leading-relaxed break-words rounded-2xl p-3.5 font-data"
              style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
              {sel.rawOb}
            </p>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5 text-[10px] text-center">
          <span className="rounded-xl py-1.5 px-2" style={{ background: 'var(--z-surface)', color: 'var(--color-system-green)' }}><b>VFR</b> · {tr('buena', 'good', 'boa')}</span>
          <span className="rounded-xl py-1.5 px-2" style={{ background: 'var(--z-surface)', color: 'var(--color-system-orange)' }}><b>MVFR</b> · {tr('limitada', 'limited', 'limitada')}</span>
          <span className="rounded-xl py-1.5 px-2" style={{ background: 'var(--z-surface)', color: 'var(--color-system-red)' }}><b>IFR</b> · {tr('mala', 'poor', 'ruim')}</span>
        </div>
      </section>

      {stations.length > 1 && (
        <section className="flex flex-col gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--z-muted)' }}>
            {tr('Otras estaciones cercanas', 'Other nearby stations', 'Outras estações próximas')} ({stations.length})
          </p>
          <div className="z-card rounded-[22px] overflow-hidden" style={{ border: '1px solid var(--z-border)' }}>
            {stations.slice(0, 10).map((s, i) => {
              const active = s.icaoId === sel.icaoId;
              return (
                <button
                  key={s.icaoId}
                  type="button"
                  onClick={() => setPicked(s.icaoId)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition"
                  style={{
                    borderTop: i === 0 ? 'none' : '1px solid var(--z-border)',
                    background: active ? 'var(--z-surface)' : 'transparent',
                  }}
                >
                  <span className="text-[14px] font-bold font-data w-14" style={{ color: active ? 'var(--z-cyan)' : 'var(--z-text)' }}>{s.icaoId}</span>
                  <span className="text-[12px] flex-1 truncate" style={{ color: 'var(--z-muted)' }}>{s.name ?? ''}</span>
                  <span className="text-[12px] font-bold" style={{ color: TONE_COLOR[fltcatTone(s.fltcat)] }}>{s.fltcat ?? '—'}</span>
                  <span className="text-[12px] w-14 text-right font-data" style={{ color: 'var(--z-muted)' }}>
                    {s.distanceKm != null ? `${Math.round(s.distanceKm)} km` : ''}
                  </span>
                </button>
              );
            })}
          </div>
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
function countryName(cc: string, locale: string): string {
  try { return new Intl.DisplayNames([locale], { type: 'region' }).of(cc) ?? cc; } catch { return cc; }
}

function obstacleLine(o: PointProps, tr: (es: string, en: string, pt?: string) => string): string {
  const what = o.name !== o.typeLabel ? `${o.typeLabel} «${o.name}»` : o.typeLabel;
  const height = o.heightM != null ? `${tr('altura', 'height', 'altura')} ${o.heightM} m` : tr('altura desconocida', 'unknown height', 'altura desconhecida');
  return `${what} · ${formatMeters(o.distanceM ?? 0)} · ${height}`;
}

/** Obstacles reminder tailored to urban vs open/rural surroundings. */
function ObstaclesNote({
  loading, error, summary, locationName, nearestAirportKm,
}: {
  loading: boolean;
  error: boolean;
  summary: NearbyObstacles | null;
  locationName?: string;
  nearestAirportKm: number | null;
}) {
  const { tr, locale } = useTranslation();
  const km = `${OBSTACLE_RADIUS_KM} km`;
  const isUrban = nearestAirportKm !== null && nearestAirportKm <= 20;
  const placeName = locationName && locationName !== 'Mi ubicación' ? locationName : '';
  const contextualTip = isUrban
    ? tr(
        `Recuerda revisar visualmente obstáculos cercanos${placeName ? ` en ${placeName}` : ''}: edificios, grúas, torres, antenas, cables eléctricos y tránsito de personas antes de despegar.`,
        `Remember to visually inspect nearby obstacles${placeName ? ` in ${placeName}` : ''}: buildings, cranes, towers, antennas, power lines and pedestrians before takeoff.`,
        `Lembre-se de verificar visualmente obstáculos próximos${placeName ? ` em ${placeName}` : ''}: prédios, guindastes, torres, antenas, fios elétricos e pedestres antes de decolar.`
      )
    : tr(
        `Recuerda revisar visualmente obstáculos cercanos${placeName ? ` en ${placeName}` : ''}: árboles altos, líneas de alta tensión, torres de comunicaciones, aves y cambios del terreno antes de despegar.`,
        `Remember to visually inspect nearby obstacles${placeName ? ` in ${placeName}` : ''}: tall trees, power lines, communication towers, birds and terrain changes before takeoff.`,
        `Lembre-se de verificar visualmente obstáculos próximos${placeName ? ` em ${placeName}` : ''}: árvores altas, linhas de alta tensão, torres de comunicação, aves e relevo antes de decolar.`
      );

  if (loading) return <Searching text={tr(`Revisando obstáculos a ${km}…`, `Checking obstacles within ${km}…`, `Verificando obstáculos a ${km}…`)} />;
  if (error || !summary || summary.source === 'unavailable' || summary.items.length === 0) {
    return (
      <div
        className="rounded-[20px] p-4 flex gap-3 items-start"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
      >
        <Eye className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--z-cyan)' }} />
        <div className="flex flex-col gap-1">
          <p className="text-[13px] font-semibold" style={{ color: 'var(--z-text)' }}>
            {tr(
              `Revisión visual de obstáculos (${isUrban ? 'zona urbana' : 'zona abierta'})`,
              `Visual obstacle check (${isUrban ? 'urban area' : 'open area'})`,
              `Verificação visual de obstáculos (${isUrban ? 'área urbana' : 'área aberta'})`
            )}
          </p>
          <p className="text-[12px] leading-relaxed" style={{ color: 'var(--z-muted)' }}>
            {contextualTip}
          </p>
        </div>
      </div>
    );
  }
  const scope = summary.country
    ? tr(` Cobertura de ${countryName(summary.country, locale)}.`, ` Coverage for ${countryName(summary.country, locale)}.`, ` Cobertura de ${countryName(summary.country, locale)}.`)
    : '';
  return (
    <Note tone="warn">
      <b>{tr(`Obstáculos registrados a menos de ${km}:`, `Recorded obstacles within ${km}:`, `Obstáculos registrados a menos de ${km}:`)}</b>
      {summary.items.slice(0, 5).map((o, i) => <span key={`${o.id}-${i}`} className="block">{obstacleLine(o, tr)}</span>)}
      <span className="block mt-1.5 text-[11px]" style={{ color: 'var(--z-muted)' }}>
        {contextualTip}{scope}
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
  const { tr } = useTranslation();
  if (text) return <p className="text-[13px] text-center py-8 animate-pulse" style={{ color: 'var(--z-muted)' }}>{text}</p>;
  return (
    <div className="text-center py-6 px-2">
      <p className="text-[14px] font-semibold animate-pulse" style={{ color: 'var(--z-text)' }}>{tr('Buscando el clima de este lugar', 'Fetching weather for this location', 'Buscando o clima deste local')}</p>
      <p className="text-[12px] mt-1" style={{ color: 'var(--z-muted)' }}>
        {tr('Viento, temperatura, visibilidad y techo aparecerán aquí en cuanto respondan las estaciones cercanas.', 'Wind, temperature, visibility and ceiling will appear as nearby stations respond.', 'Vento, temperatura, visibilidade e teto aparecerão assim que as estações responderem.')}
      </p>
    </div>
  );
}

function SourceNotes({ data }: { data: TelemetryData }) {
  const { tr, locale } = useTranslation();
  const clock = usePlaceClock();
  if (!data.weatherSource) return null;
  return (
    <div className="text-[11px] flex flex-col gap-0.5 px-1" style={{ color: 'var(--z-muted)' }}>
      <p>
        {data.weatherSource === 'METAR' ? tr('Reporte METAR', 'METAR report', 'Reporte METAR') : tr('Modelo del tiempo', 'Weather model', 'Modelo do tempo')}
        {data.observedAt ? ` · ${tr('dato de las', 'as of', 'dado das')} ${placeHm(data.observedAt, clock)} ${zoneLabel(clock)}` : ''}
      </p>
      <p>
        {data.weatherAgeMin != null && (
          <span style={{ color: 'var(--color-system-orange)' }}>
            {tr(`Clima: última lectura, hace ${ageText(data.weatherAgeMin)}`, `Weather: last reading, ${ageText(data.weatherAgeMin)} ago`, `Clima: última leitura há ${ageText(data.weatherAgeMin)}`)}
          </span>
        )}
      </p>
      {(data.weatherNotes ?? []).map((n, i) => <p key={i}>{localizeText(n, locale)}</p>)}
    </div>
  );
}

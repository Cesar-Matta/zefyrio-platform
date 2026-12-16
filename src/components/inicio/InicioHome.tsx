"use client";
// InicioHome — New high-impact executive home screen (PLAN_INICIO_VISUAL.md).
// Combines instant flight verdict, real drone selector, embedded compact map,
// best daylight window, airspace & solar Kp shortcuts, GNSS detail sheet, and Logbook access.

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  MapPin, Search, ShieldCheck, ShieldAlert, ShieldX, Wind, Eye,
  Sun, CloudSun, CloudRain, AlertTriangle, ChevronRight, Satellite,
  BookOpen, Plus,
} from 'lucide-react';
import { useStore, type FlightStatus, type TelemetryData } from '@/store/useStore';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { usePilotData, usePilotSettings, patchPilotData } from '@/components/profile/usePilotData';
import { droneLabel, saveProfile } from '@/lib/api/pilot';
import { fromKmh, WIND_UNIT_LABEL, formatDistKm, type WindUnit } from '@/lib/units';
import { DRONE_LIMITS } from '@/lib/limits';
import { judgeHours, bestWindow } from '@/lib/bestHours';
import { useAirspaceSummary } from '@/components/vuelo/useNearby';
import { airspaceVerdict, worseStatus, type AirspaceInput } from '@/lib/airspaceDecision';
import { formatKpBlock } from '@/lib/kpFormat';
import { matchCatalogDrone } from '@/lib/droneCatalog';
import { getDronePhoto } from '@/lib/dronePhotos';
import Sheet from '@/components/ui/Sheet';
import GnssHours from '@/components/weather/GnssHours';
import DroneManager from '@/components/profile/DroneManager';
import type { TabId } from '@/components/ui/UserMenu';

const CompactFlightMap = dynamic(() => import('./CompactFlightMap'), {
  ssr: false,
  loading: () => (
    <div
      className="w-full h-[210px] sm:h-[235px] lg:h-[320px] rounded-[20px] animate-pulse"
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
    />
  ),
});

interface InicioHomeProps {
  data: TelemetryData;
  lat: number | null;
  lon: number | null;
  locationLabel: string;
  onOpenLocationSearch: () => void;
  onNavigate: (tab: TabId) => void;
}

function fmtHour24(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getHours()).padStart(2, '0')}h`;
}

function fmtHourClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getHours()).padStart(2, '0')}:00`;
}

export default function InicioHome({
  data,
  lat,
  lon,
  locationLabel,
  onOpenLocationSearch,
  onNavigate,
}: InicioHomeProps) {
  const { tr } = useTranslation();
  const { drones, profile, profileState } = usePilotData();
  const settings = usePilotSettings();
  const nearbyZones = useStore((s) => s.nearbyZones);
  const isLoadingTelemetry = useStore((s) => s.isLoadingTelemetry);

  const [gnssOpen, setGnssOpen] = useState(false);
  const [droneSheetOpen, setDroneSheetOpen] = useState(false);

  const activeDrones = drones.filter((d) => !d.retired);
  const currentDrone =
    activeDrones.find((d) => d.id === settings.defaultDroneId) ?? activeDrones[0] ?? null;
  const currentCatalogMatch = currentDrone ? matchCatalogDrone(currentDrone) : null;
  const currentDronePhoto = getDronePhoto(currentCatalogMatch?.id, currentCatalogMatch?.category ?? 'pro');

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
  const distUnit = settings.distanceUnit ?? 'km';
  const airspace = useAirspaceSummary(lat, lon);
  const sample = Boolean(data.isSample);

  // Exact same airspace + weather verdict logic as FlightHome
  const as = airspace.summary;
  const airInput: AirspaceInput =
    lat === null || lon === null
      ? { kind: 'no-location' }
      : airspace.error
        ? { kind: 'error' }
        : as
          ? { kind: 'ready', verified: as.verified, zones: as.zones }
          : { kind: 'loading' };
  const airVerdict = airspaceVerdict(airInput, settings.airspaceBufferKm ?? 0);
  const combinedStatus: FlightStatus = worseStatus(data.status, airVerdict.level);

  // Best daylight window (reuses @/lib/bestHours)
  const hourVerdicts = useMemo(
    () =>
      data.windForecast && !data.isSample && lat !== null && lon !== null
        ? judgeHours(data.windForecast, data.kpForecast ?? [], data.limits ?? DRONE_LIMITS, lat, lon)
        : [],
    [data, lat, lon],
  );
  const win = useMemo(() => bestWindow(hourVerdicts), [hourVerdicts]);

  // 5-hour strip centered around the best window or next 5 hours
  const stripHours = useMemo(() => {
    if (!data.windForecast || data.windForecast.length === 0) return [];
    const startIdx = win ? Math.max(0, win.start - 1) : 0;
    const endIdx = Math.min(data.windForecast.length, startIdx + 5);
    const adjustedStart = Math.max(0, endIdx - 5);
    return data.windForecast.slice(adjustedStart, endIdx).map((slot, offset) => {
      const realIdx = adjustedStart + offset;
      const inBest = win ? realIdx >= win.start && realIdx <= win.end : false;
      return { slot, inBest };
    });
  }, [data.windForecast, win]);

  // Status hero styling (matches FlightHome verdicts — never fake green!)
  const heroTone =
    combinedStatus === 'GO'
      ? {
          title: tr('CONDICIONES FAVORABLES', 'FAVORABLE CONDITIONS', 'CONDIÇÕES FAVORÁVEIS'),
          sub: tr('Viento y visibilidad dentro de tus límites', 'Wind & visibility within your limits', 'Vento e visibilidade dentro dos seus limites'),
          bg: 'linear-gradient(135deg, rgba(16, 85, 56, 0.55) 0%, rgba(12, 42, 34, 0.72) 100%)',
          border: 'rgba(52, 199, 89, 0.45)',
          accent: '#34C759',
          Icon: ShieldCheck,
        }
      : combinedStatus === 'NO-GO'
        ? {
            title: tr('NO VOLAR', 'DO NOT FLY', 'NÃO VOAR'),
            sub: tr('Condiciones o espacio aéreo fuera de límites', 'Conditions or airspace outside limits', 'Condições ou espaço aéreo fora dos limites'),
            bg: 'linear-gradient(135deg, rgba(110, 24, 24, 0.58) 0%, rgba(52, 14, 18, 0.76) 100%)',
            border: 'rgba(255, 69, 58, 0.5)',
            accent: '#FF453A',
            Icon: ShieldX,
          }
        : {
            title: tr('VOLAR CON PRECAUCIÓN', 'FLY WITH CAUTION', 'VOAR COM ATENÇÃO'),
            sub: airVerdict.level === 'CAUTION' && as && !as.verified
              ? tr('Revisa restricciones de espacio aéreo antes de despegar', 'Verify airspace restrictions before takeoff', 'Verifique restrições do espaço aéreo antes de decolar')
              : tr('Revisa ráfagas, nubosidad o alertas activas', 'Review gusts, clouds, or active alerts', 'Revise rajadas, nuvens ou alertas ativos'),
            bg: 'linear-gradient(135deg, rgba(112, 68, 12, 0.56) 0%, rgba(50, 32, 10, 0.76) 100%)',
            border: 'rgba(255, 159, 10, 0.5)',
            accent: '#FF9F0A',
            Icon: ShieldAlert,
          };

  const StatusIcon = heroTone.Icon;
  const kp = data.kpIndex;
  const kpLabel = kp === null
    ? tr('Sin dato', 'N/A', 'Sem dado')
    : kp >= 5
      ? tr(`Kp ${kp.toFixed(1)} · Tormenta`, `Kp ${kp.toFixed(1)} · Storm`, `Kp ${kp.toFixed(1)} · Tempestade`)
      : kp >= 4
        ? tr(`Kp ${kp.toFixed(1)} · Moderada`, `Kp ${kp.toFixed(1)} · Moderate`, `Kp ${kp.toFixed(1)} · Moderada`)
        : tr(`Kp ${kp.toFixed(1)} · Baja`, `Kp ${kp.toFixed(1)} · Low`, `Kp ${kp.toFixed(1)} · Baixa`);
  const kpBlockNote = data.kpTime ? formatKpBlock(data.kpTime) : '';

  const windKmh = parseFloat(data.surfaceWind.speedStr);
  const gustKmh = data.maxGusts === null ? null : parseFloat(data.maxGusts);
  const visKm = data.visibility === null ? null : parseFloat(data.visibility);

  const windVal = !sample && Number.isFinite(windKmh)
    ? `${Math.round(fromKmh(windKmh, windUnit))} ${WIND_UNIT_LABEL[windUnit]}`
    : '—';
  const gustVal = !sample && gustKmh !== null && Number.isFinite(gustKmh)
    ? `${Math.round(fromKmh(gustKmh, windUnit))} ${WIND_UNIT_LABEL[windUnit]}`
    : '—';
  const visVal = !sample && visKm !== null && Number.isFinite(visKm)
    ? formatDistKm(visKm, distUnit)
    : '—';

  const airSubtitle = airspace.loading
    ? tr('Verificando zonas…', 'Checking zones…', 'Verificando zonas…')
    : airspace.error
      ? tr('Sin conexión · Revisar', 'Offline · Check', 'Sem conexão · Revisar')
      : airspace.summary && airspace.summary.count > 0
        ? tr(
            `${airspace.summary.count} zonas cercanas`,
            `${airspace.summary.count} nearby zones`,
            `${airspace.summary.count} zonas próximas`
          )
        : tr('Revisar zonas', 'Review zones', 'Revisar zonas');

  const zoneBadge = sample || airspace.loading || airspace.error ? nearbyZones : airspace.summary?.count ?? nearbyZones;

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-3 pb-8">
      {/* Row 1: Location + Drone Selector (2 cols on desktop, stacked on mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        {/* Location Bar */}
        <button
          type="button"
          onClick={onOpenLocationSearch}
          className="w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2.5 text-left transition active:scale-[0.99]"
          style={{
            background: 'var(--z-card)',
            border: '1px solid var(--z-border)',
            boxShadow: 'var(--z-shadow)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="w-4 h-4 shrink-0" style={{ color: '#20DCEB' }} />
            <span className="text-[14px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>
              {locationLabel || tr('Seleccionar ubicación', 'Select location', 'Selecionar localização')}
            </span>
          </div>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
        </button>

        {/* Drone Selector */}
        {activeDrones.length > 0 && currentDrone ? (
          <div
            className="w-full min-h-[46px] px-3 rounded-2xl flex items-center gap-2.5"
            style={{
              background: 'var(--z-card)',
              border: '1px solid var(--z-border)',
              boxShadow: 'var(--z-shadow)',
            }}
          >
            {currentDronePhoto && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentDronePhoto}
                alt={droneLabel(currentDrone)}
                className="w-11 h-7 rounded-lg object-cover shrink-0"
                style={{ background: 'var(--z-surface)' }}
              />
            )}
            <select
              value={currentDrone.id}
              onChange={(e) => switchQuickDrone(e.target.value)}
              aria-label={tr('Dron activo', 'Active drone', 'Drone ativo')}
              className="flex-1 bg-transparent text-[14px] font-semibold outline-none truncate"
              style={{ color: 'var(--z-text)' }}
            >
              {activeDrones.map((d) => (
                <option key={d.id} value={d.id} style={{ background: '#0B1220', color: '#fff' }}>
                  {droneLabel(d)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setDroneSheetOpen(true)}
              className="px-2 h-7 rounded-lg text-[11px] font-semibold shrink-0"
              style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}
            >
              {tr('Cambiar', 'Manage', 'Gerenciar')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setDroneSheetOpen(true)}
            className="w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-left transition active:scale-[0.99]"
            style={{
              background: 'var(--z-card)',
              border: '1px dashed rgba(32, 220, 235, 0.5)',
            }}
          >
            <span className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: '#20DCEB' }}>
              <Plus className="w-4 h-4 shrink-0" />
              {tr('Elige tu dron (92 modelos reales)', 'Choose your drone (92 real models)', 'Escolha seu drone (92 modelos reais)')}
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
          </button>
        )}
      </div>

      {/* Main Content: 1 column mobile, 2 balanced columns desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left Column: Hero Verdict + Best Window */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          {/* Hero Status Card */}
          <button
            type="button"
            onClick={() => onNavigate('vuelo')}
            className="w-full rounded-[20px] p-4 text-left flex flex-col gap-3.5 transition active:scale-[0.99]"
            style={{
              background: heroTone.bg,
              border: `1px solid ${heroTone.border}`,
              boxShadow: 'var(--z-shadow)',
              opacity: isLoadingTelemetry && !sample ? 0.75 : 1,
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5"
                style={{ background: `${heroTone.accent}22`, border: `1px solid ${heroTone.accent}55` }}
              >
                <StatusIcon className="w-6 h-6" style={{ color: heroTone.accent }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[18px] sm:text-[20px] font-extrabold tracking-tight leading-tight text-white">
                  {heroTone.title}
                </p>
                <p className="text-[12px] mt-0.5 leading-snug text-white/85">
                  {heroTone.sub}
                </p>
                <p className="text-[11px] mt-1 text-white/60">
                  {tr('Verifica las restricciones antes de volar.', 'Verify restrictions before flying.', 'Verifique as restrições antes de voar.')}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0 text-white/60 mt-1" />
            </div>

            {/* 3 Key Metrics */}
            <div
              className="grid grid-cols-3 gap-2 pt-3 border-t"
              style={{ borderColor: 'rgba(255,255,255,0.14)' }}
            >
              <MetricCell
                icon={<Wind className="w-3.5 h-3.5" style={{ color: '#20DCEB' }} />}
                label={tr('Viento', 'Wind', 'Vento')}
                value={windVal}
              />
              <MetricCell
                icon={<Wind className="w-3.5 h-3.5" style={{ color: '#20DCEB' }} />}
                label={tr('Ráfagas', 'Gusts', 'Rajadas')}
                value={gustVal}
              />
              <MetricCell
                icon={<Eye className="w-3.5 h-3.5" style={{ color: '#20DCEB' }} />}
                label={tr('Visibilidad', 'Visibility', 'Visibilidade')}
                value={visVal}
              />
            </div>
          </button>

          {/* Best Window Today Card */}
          <button
            type="button"
            onClick={() => onNavigate('clima')}
            className="w-full rounded-[20px] p-4 text-left flex flex-col gap-3 transition active:scale-[0.99]"
            style={{
              background: 'var(--z-card)',
              border: '1px solid var(--z-border)',
              boxShadow: 'var(--z-shadow)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Sun className="w-5 h-5 shrink-0 mt-0.5" style={{ color: '#FFD60A' }} />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
                    {tr('Mejor ventana hoy', 'Best window today', 'Melhor janela hoje')}
                  </p>
                  <p className="text-[20px] font-extrabold font-data leading-tight mt-0.5" style={{ color: 'var(--z-text)' }}>
                    {win && hourVerdicts[win.start] && hourVerdicts[win.end]
                      ? `${fmtHourClock(hourVerdicts[win.start].time)} – ${fmtHourClock(new Date(Date.parse(hourVerdicts[win.end].time) + 3_600_000).toISOString())}`
                      : tr('Ver pronóstico', 'See forecast', 'Ver previsão')}
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
                    {win
                      ? tr('Menor viento · Luz de día', 'Lowest wind · Daylight', 'Menor vento · Luz do dia')
                      : tr('Toca para ver detalle hora a hora', 'Tap for hourly breakdown', 'Toque para ver hora a hora')}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--z-muted)' }} />
            </div>

            {stripHours.length > 0 && (
              <div className="grid grid-cols-5 gap-1.5">
                {stripHours.map(({ slot, inBest }) => {
                  const rain = (slot.precipProb ?? 0) >= 35 || (slot.precipMm ?? 0) > 0.2;
                  const gusty = (slot.gusts ?? 0) >= 28;
                  const Icon = rain ? CloudRain : gusty ? CloudSun : Sun;
                  return (
                    <div
                      key={slot.time}
                      className="rounded-xl py-2 px-1 flex flex-col items-center gap-1"
                      style={{
                        background: inBest ? 'rgba(32, 220, 235, 0.14)' : 'var(--z-surface)',
                        border: `1px solid ${inBest ? 'rgba(32, 220, 235, 0.5)' : 'transparent'}`,
                      }}
                    >
                      <span className="text-[10px] font-data font-semibold" style={{ color: inBest ? '#20DCEB' : 'var(--z-muted)' }}>
                        {fmtHour24(slot.time)}
                      </span>
                      <Icon className="w-4 h-4" style={{ color: rain ? '#64D2FF' : '#FFD60A' }} />
                      <span className="text-[12px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
                        {Math.round(fromKmh(slot.speed10m, windUnit))}
                      </span>
                      <span className="text-[9px]" style={{ color: 'var(--z-muted)' }}>
                        {WIND_UNIT_LABEL[windUnit]}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </button>
        </div>

        {/* Right Column: Compact Map + 2 Quick Cards + GNSS + Bitácora */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          <CompactFlightMap
            lat={lat}
            lon={lon}
            nearbyZones={zoneBadge}
            onOpenFullMap={() => onNavigate('mapa')}
          />

          {/* 2 Quick Cards: Airspace & Solar Activity */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('mapa')}
              className="rounded-[18px] p-3.5 text-left flex items-center justify-between gap-2 transition active:scale-[0.98]"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle
                  className="w-5 h-5 shrink-0"
                  style={{
                    color: airVerdict.level === 'NO-GO'
                      ? 'var(--color-system-red)'
                      : airVerdict.level === 'CAUTION'
                        ? 'var(--color-system-orange)'
                        : 'var(--color-system-green)',
                  }}
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                    {tr('Espacio aéreo', 'Airspace', 'Espaço aéreo')}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>
                    {airSubtitle}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('vuelo')}
              className="rounded-[18px] p-3.5 text-left flex items-center justify-between gap-2 transition active:scale-[0.98]"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Sun
                  className="w-5 h-5 shrink-0"
                  style={{
                    color: (data.kpIndex ?? 0) >= 5
                      ? 'var(--color-system-red)'
                      : (data.kpIndex ?? 0) >= 4
                        ? 'var(--color-system-orange)'
                        : 'var(--color-system-green)',
                  }}
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                    {tr('Actividad solar', 'Solar activity', 'Atividade solar')}
                  </p>
                  <p className="text-[11px] font-data truncate" style={{ color: 'var(--z-muted)' }} title={kpBlockNote}>
                    {kpLabel}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
            </button>
          </div>

          {/* Compact GNSS Satellites Card (scroll item, opens hourly detail) */}
          <button
            type="button"
            onClick={() => setGnssOpen(true)}
            className="w-full rounded-[18px] px-3.5 py-3 text-left flex items-center justify-between gap-3 transition active:scale-[0.99]"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(32, 220, 235, 0.14)' }}
              >
                <Satellite className="w-4 h-4" style={{ color: '#20DCEB' }} />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                  {tr('Satélites GNSS', 'GNSS Satellites', 'Satélites GNSS')}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>
                  {tr('Cobertura GPS/GLONASS/Galileo estimada por horas', 'Estimated hourly GPS/GLONASS/Galileo coverage', 'Cobertura GPS/GLONASS/Galileo estimada por hora')}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
          </button>

          {/* Compact Logbook Quick Card (1-tap access to Bitácora) */}
          <button
            type="button"
            onClick={() => onNavigate('bitacora')}
            className="w-full rounded-[18px] px-3.5 py-3 text-left flex items-center justify-between gap-3 transition active:scale-[0.99]"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(94, 92, 230, 0.16)' }}
              >
                <BookOpen className="w-4 h-4" style={{ color: '#5E5CE6' }} />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                  {tr('Bitácora de vuelos', 'Flight logbook', 'Diário de voos')}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>
                  {tr('Registra misiones y genera reportes PDF con QR', 'Log missions & export QR PDF reports', 'Registre missões e gere relatórios PDF com QR')}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
          </button>
        </div>
      </div>

      {/* GNSS Hourly Detail Sheet */}
      <Sheet
        open={gnssOpen}
        onClose={() => setGnssOpen(false)}
        title={tr('Satélites GNSS (24 h)', 'GNSS Satellites (24 h)', 'Satélites GNSS (24 h)')}
        subtitle={tr('Cobertura orbital estimada para esta ubicación', 'Estimated orbital coverage for this location', 'Cobertura orbital estimada para este local')}
        fullScreen
      >
        {lat !== null && lon !== null ? (
          <GnssHours lat={lat} lon={lon} />
        ) : (
          <p className="text-[13px] p-4" style={{ color: 'var(--z-muted)' }}>
            {tr('Selecciona una ubicación para calcular satélites.', 'Select a location to calculate satellites.', 'Selecione uma localização para calcular satélites.')}
          </p>
        )}
      </Sheet>

      {/* Quick Drone Catalog / Manager Sheet */}
      <Sheet
        open={droneSheetOpen}
        onClose={() => setDroneSheetOpen(false)}
        title={tr('Mis drones', 'My drones', 'Meus drones')}
        subtitle={tr('Catálogo con 92 modelos y fotos reales', 'Catalog with 92 models & real photos', 'Catálogo com 92 modelos e fotos reais')}
      >
        <DroneManager />
      </Sheet>
    </div>
  );
}

function MetricCell({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <div className="flex items-center gap-1 text-[11px] text-white/75">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="text-[16px] sm:text-[18px] font-extrabold font-data text-white truncate">
        {value}
      </p>
    </div>
  );
}

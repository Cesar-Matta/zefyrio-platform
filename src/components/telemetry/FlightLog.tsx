"use client";
// FlightLog — Drone pilot mission log with guided Pre-flight -> Flight -> Post-flight
// checklist gates, stopwatch milestones, PDF mission reports, and offline sync.

import { useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen, Clock, MapPin, Trash2, Download, Plus, CloudOff, Cloud as CloudIcon,
  Play, Pause, Square, Pencil, AlertTriangle, ChevronDown, ShieldAlert, FileText, CheckSquare, CheckCircle2, Share2,
} from "lucide-react";
import DroneIcon from "@/components/ui/DroneIcon";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { localizeText } from "@/lib/i18n/localizeDynamic";
import {
  loadCachedSessions, fetchSessions, deleteSession,
  type FlightSessionRow, type SyncState,
} from "@/lib/api/sessions";
import { createClient } from "@/lib/supabase/client";
import { toast } from '@/lib/toast';
import { kt } from '@/lib/units';
import Sheet from '@/components/ui/Sheet';
import { Group, CheckRow, Button } from '@/components/ui/Form';
import FlightForm, { type ActiveMissionTimer } from '@/components/log/FlightForm';
import DroneManager from '@/components/profile/DroneManager';
import { usePilotData } from '@/components/profile/usePilotData';
import { droneLabel } from '@/lib/api/pilot';
import { hasRealTime, flightSeconds, formatHours } from '@/lib/flightTotals';
import { printLog } from '@/lib/logPrint';
import { printMissionReport } from '@/lib/missionReportPrint';
import { shareOrDownloadFlightStory } from '@/lib/flightStoryCard';
import { PREFLIGHT_ITEMS, POSTFLIGHT_ITEMS, countChecked, localizeChecklistItem, type ChecklistItem } from '@/lib/mission';
import { OPERATION_TYPES, CREW_ROLES, labelOf, fromFt } from '@/lib/flightForm';

const ktStr = (v: string | number | null | undefined): string => {
  const n = typeof v === 'number' ? v : parseFloat(v ?? '');
  return Number.isFinite(n) ? String(kt(n)) : '';
};

const STATUS_LABEL: Record<string, { text: string; color: string }> = {
  GO: { text: 'Se podía volar', color: 'var(--color-system-green)' },
  CAUTION: { text: 'Precaución', color: 'var(--color-system-orange)' },
  'NO-GO': { text: 'No volar', color: 'var(--color-system-red)' },
};

const TIMER_KEY = 'zefyrio_active_flight';
const MISSION_TIMER_KEY = 'zefyrio_active_mission_v1';

function readMissionTimer(): ActiveMissionTimer | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(MISSION_TIMER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ActiveMissionTimer;
      if (Number.isFinite(parsed?.arrivedAt) && parsed.arrivedAt > 0) return parsed;
    }
    const legacy = Number(localStorage.getItem(TIMER_KEY));
    if (Number.isFinite(legacy) && legacy > 0) {
      return { arrivedAt: legacy, checklistStartedAt: null, flightStartedAt: legacy };
    }
    return null;
  } catch { return null; }
}

function writeMissionTimer(v: ActiveMissionTimer | null) {
  try {
    localStorage.removeItem(TIMER_KEY);
    if (v) localStorage.setItem(MISSION_TIMER_KEY, JSON.stringify(v));
    else localStorage.removeItem(MISSION_TIMER_KEY);
  } catch {}
}

function clock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

type Tr = (es: string, en: string, pt: string) => string;
function checksLabel(s: FlightSessionRow, tr: Tr): string | null {
  if (s.preflight_done == null && s.airspace_checked == null) return null;
  const done = [s.preflight_done && tr('dron', 'drone', 'drone'), s.airspace_checked && tr('zonas y avisos', 'zones and notices', 'zonas e avisos')].filter(Boolean);
  return done.length ? `${tr('Revisado', 'Checked', 'Verificado')}: ${done.join(' + ')}` : tr('Sin revisión marcada', 'No check recorded', 'Sem verificação marcada');
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function allMap(items: ChecklistItem[], value: boolean): Record<string, boolean> {
  return Object.fromEntries(items.map((it) => [it.id, value]));
}

export default function FlightLog({ focusId, onFocusDone }: { focusId?: string | null; onFocusDone?: () => void }) {
  const { t, tr, locale } = useTranslation();
  const { drones, profile, documents } = usePilotData();
  const unit = profile?.settings?.altitudeUnit ?? 'ft';
  const [sessions, setSessions] = useState<FlightSessionRow[]>(loadCachedSessions);
  const [expanded, setExpanded] = useState<string | null>(focusId ?? null);
  const [syncState, setSyncState] = useState<SyncState | 'checking'>('checking');
  const [missionTimer, setMissionTimer] = useState<ActiveMissionTimer | null>(readMissionTimer);
  const [now, setNow] = useState(() => Date.now());
  const [form, setForm] = useState<{ editing: FlightSessionRow | null; timer: ActiveMissionTimer | null } | null>(null);
  const [dronesOpen, setDronesOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Guided Pre-flight & Post-flight checklist gates (#33)
  const [preGate, setPreGate] = useState<{ arrivedAt: number; checklistStartedAt: number; checks: Record<string, boolean> } | null>(null);
  const [postGate, setPostGate] = useState<{ timer: ActiveMissionTimer; checks: Record<string, boolean> } | null>(null);

  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const isLive = syncState === 'live';
  const licenseDoc = documents.find((d) => d.kind === 'license');

  const refresh = useCallback(() => {
    fetchSessions().then(({ rows, state }) => {
      setSessions(rows);
      setSyncState(state);
    });
  }, []);

  useEffect(() => {
    refresh();
    const supabase = createClient();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') refresh();
    });
    window.addEventListener('online', refresh);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener('online', refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!missionTimer) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [missionTimer]);

  useEffect(() => {
    if (!focusId) return;
    const el = itemRefs.current[focusId];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    onFocusDone?.();
  }, [focusId, onFocusDone, sessions.length]);

  // Step 1: Opening "Iniciar misión" presents Pre-flight Checklist first
  const openPreFlightGate = () => {
    const ts = Date.now();
    setPreGate({ arrivedAt: ts, checklistStartedAt: ts, checks: {} });
  };

  // Step 2: Once Pre-flight Checklist is complete, launch flight stopwatch
  const launchFlightFromPreGate = () => {
    if (!preGate) return;
    const ts = Date.now();
    const next: ActiveMissionTimer = {
      arrivedAt: preGate.arrivedAt,
      checklistStartedAt: preGate.checklistStartedAt,
      flightStartedAt: ts,
      preflightChecks: preGate.checks,
    };
    writeMissionTimer(next);
    setMissionTimer(next);
    setNow(ts);
    setPreGate(null);
  };

  // Step 3: Finishing flight opens Post-flight Checklist before saving
  const openPostFlightGate = () => {
    if (!missionTimer) return;
    // Finishing while paused: the flight ended when the pause began.
    setPostGate({ timer: { ...missionTimer, landedAt: missionTimer.pausedAt ?? Date.now(), pausedAt: null }, checks: {} });
  };

  const finishPostGateToForm = () => {
    if (!postGate) return;
    const enrichedTimer: ActiveMissionTimer = {
      ...postGate.timer,
      postflightChecks: postGate.checks,
    };
    setPostGate(null);
    setForm({ editing: null, timer: enrichedTimer });
  };

  const cancelTimer = () => {
    setConfirmDiscard(false);
    writeMissionTimer(null);
    setMissionTimer(null);
  };

  const togglePause = () => {
    if (!missionTimer) return;
    const ts = Date.now();
    const next: ActiveMissionTimer = missionTimer.pausedAt
      ? { ...missionTimer, pausedAt: null, pausedMs: (missionTimer.pausedMs ?? 0) + Math.max(0, ts - missionTimer.pausedAt) }
      : { ...missionTimer, pausedAt: ts };
    writeMissionTimer(next);
    setMissionTimer(next);
    setNow(ts);
  };

  const droneName = (s: FlightSessionRow) => {
    const d = s.drone_id ? drones.find((x) => x.id === s.drone_id) : null;
    return d ? droneLabel(d) : s.drone_label ?? null;
  };

  const openMissionPdf = (row: FlightSessionRow) => {
    const droneObj = row.drone_id ? drones.find((x) => x.id === row.drone_id) ?? null : null;
    void printMissionReport({
      session: row,
      pilotName: profile?.full_name ?? null,
      licenseNumber: licenseDoc?.number ?? null,
      licenseAuthority: licenseDoc?.authority ?? null,
      drone: droneObj,
      droneLabel: droneName(row),
      unit,
      locale,
    });
  };

  const [storyId, setStoryId] = useState<string | null>(null);
  const makeStory = async (id: string, opts: Parameters<typeof shareOrDownloadFlightStory>[0]) => {
    setStoryId(id);
    try {
      const how = await shareOrDownloadFlightStory(opts);
      toast(how === 'shared' ? tr('Imagen compartida.', 'Image shared.', 'Imagem compartilhada.') : tr('Imagen guardada en tus descargas.', 'Image saved to your downloads.', 'Imagem salva nos seus downloads.'));
    } catch {
      toast(tr('No se pudo crear la imagen. Inténtalo de nuevo.', 'Could not create the image. Try again.', 'Não foi possível criar a imagem. Tente novamente.'), 'error');
    } finally {
      setStoryId(null);
    }
  };

  const onSaved = (row: FlightSessionRow, openReport = false) => {
    if (row._pending || row._editPending) toast(tr('La nube no respondió: quedó guardado en este equipo y se sube solo después.', 'The cloud did not answer: saved on this device and uploaded later by itself.', 'A nuvem não respondeu: ficou salvo neste aparelho e será enviado depois.'), 'error');
    else toast(tr('Vuelo guardado.', 'Flight saved.', 'Voo salvo.'));
    setSessions((prev) => [row, ...prev.filter((r) => r.id !== row.id)]
      .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at)));
    if (form?.timer) { writeMissionTimer(null); setMissionTimer(null); }
    setForm(null);
    setExpanded(row.id);
    if (openReport) openMissionPdf(row);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    const removed = await deleteSession(id);
    setDeletingId(null);
    setConfirmDeleteId(null);
    setDeleteError(!removed);
    if (removed) toast(tr('Vuelo eliminado.', 'Flight deleted.', 'Voo excluído.'));
    if (removed) setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const exportLog = () => {
    const header = locale === 'en'
      ? [
          'start', 'end', 'duration_min', 'location', 'lat', 'lon', 'drone', 'pilot', 'role', 'operation',
          'max_altitude_ft', 'batteries', 'landing_battery_pct', 'observer', 'client_job', 'drone_checked', 'airspace_checked', 'authority', 'permit', 'status', 'wind_kt', 'gusts_kt', 'kp',
          'visibility_km', 'temp_c', 'rain_mm', 'metar', 'airspace', 'incidents', 'notes',
        ]
      : locale === 'pt'
        ? [
            'inicio', 'fim', 'duracao_min', 'local', 'lat', 'lon', 'drone', 'piloto', 'funcao', 'operacao',
            'altitude_max_ft', 'baterias', 'bateria_final_pct', 'observador', 'cliente_trabalho', 'revisao_drone', 'revisao_espaco_aereo', 'autoridade', 'autorizacao', 'status', 'vento_kt', 'rajadas_kt', 'kp',
            'visibilidade_km', 'temp_c', 'chuva_mm', 'metar', 'espaco_aereo', 'incidentes', 'notas',
          ]
        : [
            'inicio', 'fin', 'duracion_min', 'lugar', 'lat', 'lon', 'dron', 'piloto', 'funcion', 'operacion',
            'altura_max_ft', 'baterias', 'bateria_final_pct', 'observador', 'cliente_trabajo', 'revision_dron', 'revision_zonas', 'autoridad', 'permiso', 'estado', 'viento_kt', 'rafagas_kt', 'kp',
            'visibilidad_km', 'temp_c', 'lluvia_mm', 'metar', 'espacio_aereo', 'incidentes', 'notas',
          ];
    const yesNoLoc = (v: boolean | null | undefined) => (v == null ? '' : v ? tr('sí', 'yes', 'sim') : tr('no', 'no', 'não'));
    const rows = sessions.map((s) => [
      s.started_at, s.ended_at ?? '', hasRealTime(s) ? Math.round(flightSeconds(s) / 60) : '',
      s.place_name, s.latitude, s.longitude, droneName(s), s.pilot_name,
      labelOf(CREW_ROLES, s.crew_role, locale), labelOf(OPERATION_TYPES, s.operation_type, locale),
      s.max_altitude_ft, s.batteries_used, s.battery_end_pct, s.observer_name, s.client_job,
      yesNoLoc(s.preflight_done), yesNoLoc(s.airspace_checked), s.permit_authority, s.permit_number, s.status,
      ktStr(s.conditions.wind), ktStr(s.conditions.gusts), s.conditions.kp, s.conditions.visibility,
      s.conditions.temp, s.conditions.precipMm, s.conditions.metarStation,
      localizeText(s.conditions.airspace?.short, locale), s.incidents, s.notes,
    ].map(csvCell).join(','));
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const prefix = locale === 'en' ? 'zefyrio_flight_log' : locale === 'pt' ? 'zefyrio_diario_voos' : 'zefyrio_bitacora';
    a.download = `${prefix}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const flightStartMs = missionTimer ? (missionTimer.flightStartedAt ?? missionTimer.arrivedAt) : 0;
  const elapsedFlight = missionTimer ? Math.max(0, Math.round(((missionTimer.pausedAt ?? now) - flightStartMs - (missionTimer.pausedMs ?? 0)) / 1000)) : 0;
  const fmtHmMs = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

  const preGateDone = preGate ? countChecked(preGate.checks, PREFLIGHT_ITEMS) : 0;
  const preGateReady = preGateDone === PREFLIGHT_ITEMS.length;
  const postGateDone = postGate ? countChecked(postGate.checks, POSTFLIGHT_ITEMS) : 0;
  const postGateReady = postGateDone === POSTFLIGHT_ITEMS.length;

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-300 pb-6">
      {deleteError && <p role="alert">{tr('No se pudo eliminar el vuelo. Sigue guardado. Vuelve a intentar con conexión.', 'The flight could not be deleted. It is still saved. Retry when connected.', 'Não foi possível excluir o voo. Ele continua salvo. Tente novamente com conexão.')}</p>}
      {/* Clean two-row mobile header — zero overlap (#32) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
            <span className="text-[16px] font-bold tracking-tight truncate" style={{ color: 'var(--z-text)' }}>
              {t('log_title')}
            </span>
          </div>
          <span
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
            style={{
              background: isLive ? 'rgba(52,199,89,0.12)' : 'rgba(255,149,0,0.12)',
              color: isLive ? 'var(--color-system-green)' : 'var(--color-system-orange)',
            }}
            title={
              syncState === 'live' ? tr('Tus vuelos se guardan en tu cuenta', 'Your flights are saved to your account', 'Seus voos são salvos na sua conta')
              : syncState === 'offline' ? tr('Sin conexión: los vuelos quedan en este equipo', 'Offline: flights stay on this device', 'Sem conexão: os voos ficam neste aparelho')
              : syncState === 'checking' ? tr('Revisando la conexión con la nube', 'Checking the cloud connection', 'Verificando a conexão com a nuvem')
              : syncState === 'signed-out' ? tr('No hay sesión iniciada: los vuelos quedan solo en este equipo', 'Not signed in: flights stay on this device only', 'Sem sessão: os voos ficam somente neste aparelho')
              : tr('El servidor respondió con un error: los vuelos quedan en este equipo por ahora', 'The server returned an error: flights stay on this device for now', 'O servidor respondeu com erro: os voos ficam neste aparelho por enquanto')
            }
          >
            {isLive ? <CloudIcon className="w-3 h-3" /> : <CloudOff className="w-3 h-3" />}
            {syncState === 'live' ? tr('En la nube', 'In cloud', 'Na nuvem')
              : syncState === 'checking' ? tr('Revisando', 'Checking', 'Verificando')
              : syncState === 'signed-out' ? tr('Sin sesión', 'Signed out', 'Sem sessão')
              : syncState === 'offline' ? tr('Sin conexión', 'Offline', 'Sem conexão')
              : tr('No sincroniza', 'Sync error', 'Erro de sincronização')}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setDronesOpen(true)}
            className="flex items-center justify-center gap-1.5 h-9 px-2 rounded-xl text-[12px] font-semibold transition active:scale-[0.98]"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          >
            <DroneIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{tr('Mis drones', 'My drones', 'Meus drones')}</span>
          </button>
          <button
            type="button"
            onClick={() => printLog(sessions, { pilotName: profile?.full_name ?? null, droneName, unit, locale })}
            disabled={sessions.length === 0}
            className="flex items-center justify-center gap-1.5 h-9 px-2 rounded-xl text-[12px] font-semibold transition active:scale-[0.98] disabled:opacity-45"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: sessions.length > 0 ? 'var(--z-cyan)' : 'var(--z-muted)' }}
            aria-label={tr('Exportar bitácora en PDF', 'Export logbook PDF', 'Exportar diário em PDF')}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{tr('Exportar PDF', 'Export PDF', 'Exportar PDF')}</span>
          </button>
          <button
            type="button"
            onClick={exportLog}
            disabled={sessions.length === 0}
            className="flex items-center justify-center gap-1.5 h-9 px-2 rounded-xl text-[12px] font-semibold transition active:scale-[0.98] disabled:opacity-45"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}
            aria-label={tr('Exportar a Excel (CSV)', 'Export to Excel (CSV)', 'Exportar para Excel (CSV)')}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">CSV</span>
          </button>
        </div>
      </div>

      {/* Mission stopwatch / guided start */}
      <div className="rounded-[22px] p-4 flex flex-col gap-3" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}>
        {missionTimer ? (
          <>
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full animate-pulse shrink-0" style={{ background: 'var(--color-system-red)' }} />
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-medium" style={{ color: 'var(--color-system-green)' }}>
                  {tr('Pre-vuelo verificado · Despegue', 'Pre-flight verified · Takeoff', 'Pré-voo verificado · Decolagem')} {fmtHmMs(flightStartMs)}
                </p>
                <p className="text-[34px] font-bold tabular-nums leading-tight" style={{ color: 'var(--z-text)' }}>
                  {clock(elapsedFlight)}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                  {tr('Llegada al sitio:', 'Site arrival:', 'Chegada ao local:')} {fmtHmMs(missionTimer.arrivedAt)}
                  {missionTimer.checklistStartedAt ? ` · Checklist: ${fmtHmMs(missionTimer.checklistStartedAt)}` : ''}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmDiscard(true)} className="px-3 h-11 rounded-xl text-[13px] font-medium" style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
                {tr('Descartar', 'Discard', 'Descartar')}
              </button>
              <button type="button" onClick={togglePause} className="px-3 h-11 rounded-xl text-[13px] font-semibold flex items-center gap-1.5" style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
                {missionTimer.pausedAt ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                {missionTimer.pausedAt ? tr('Seguir', 'Resume', 'Continuar') : tr('Pausa', 'Pause', 'Pausa')}
              </button>
              <button
                type="button"
                onClick={openPostFlightGate}
                className="flex-1 flex items-center justify-center gap-1.5 h-11 rounded-xl text-[14px] font-semibold text-white"
                style={{ background: 'var(--color-system-red)' }}
              >
                <Square className="w-4 h-4" fill="currentColor" /> {tr('Terminar y hacer post-vuelo', 'Finish & Post-flight', 'Finalizar e pós-voo')}
              </button>
            </div>
            {confirmDiscard && (
              <div role="alertdialog" className="rounded-xl p-3 flex items-center gap-2" style={{ background: 'var(--z-surface)' }}>
                <p className="flex-1 text-[13px] font-medium" style={{ color: 'var(--z-text)' }}>{tr('¿Descartar la misión? No se guarda nada.', 'Discard the mission? Nothing is saved.', 'Descartar a missão? Nada será salvo.')}</p>
                <button type="button" onClick={() => setConfirmDiscard(false)} className="px-3 h-9 rounded-lg text-[13px]" style={{ color: 'var(--z-text)' }}>{tr('No', 'No', 'Não')}</button>
                <button type="button" onClick={cancelTimer} className="px-3 h-9 rounded-lg text-[13px] font-semibold text-white" style={{ background: 'var(--color-system-red)' }}>{tr('Sí, descartar', 'Yes, discard', 'Sim, descartar')}</button>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={openPreFlightGate}
                className="flex-1 flex items-center justify-center gap-1.5 h-11 rounded-xl text-[14px] font-semibold text-white transition active:scale-[0.98]"
                style={{ background: 'var(--color-system-green)' }}
              >
                <Play className="w-4 h-4" fill="currentColor" /> {tr('Iniciar misión', 'Start mission', 'Iniciar missão')}
              </button>
              <button
                type="button"
                onClick={() => setForm({ editing: null, timer: null })}
                className="flex-1 flex items-center justify-center gap-1.5 h-11 rounded-xl text-[14px] font-semibold transition active:scale-[0.98]"
                style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
              >
                <Plus className="w-4 h-4" /> {tr('Registrar vuelo', 'Log flight', 'Registrar voo')}
              </button>
            </div>
            <p className="text-[11px] text-center" style={{ color: 'var(--z-muted)' }}>
              {tr(
                '«Iniciar misión» guía tu checklist pre-vuelo, cronometra el vuelo y cierra con post-vuelo y Reporte PDF.',
                '“Start mission” guides your pre-flight checklist, times the flight, and closes with post-flight & PDF Report.',
                '«Iniciar missão» guia seu checklist pré-voo, cronometra o voo e fecha com pós-voo e Relatório PDF.'
              )}
            </p>
          </div>
        )}
      </div>

      {(profile?.prior_hours ?? 0) > 0 && (
        <p className="text-[12px] px-1" style={{ color: 'var(--z-muted)' }}>
          {tr(
            `Esta lista tiene ${sessions.length} vuelos registrados en Zefyrio. Las ${profile?.prior_hours} h previas que anotaste en tu perfil suman en los totales, pero no aparecen aquí.`,
            `This list has ${sessions.length} flights logged in Zefyrio. The ${profile?.prior_hours} prior hours you entered in your profile count in the totals but are not listed here.`,
            `Esta lista tem ${sessions.length} voos registrados no Zefyrio. As ${profile?.prior_hours} h anteriores do seu perfil somam nos totais, mas não aparecem aqui.`)}
        </p>
      )}

      {/* Empty state */}
      {sessions.length === 0 && (
        <div className="rounded-[22px] p-8 flex flex-col items-center gap-3 text-center" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <BookOpen className="w-8 h-8" style={{ color: 'var(--z-muted)' }} />
          <p className="text-[14px]" style={{ color: 'var(--z-muted)' }}>
            {tr(
              'Todavía no hay vuelos. Pulsa Iniciar misión para pasar tu checklist pre-vuelo y despegar, o Registrar vuelo para cargar uno anterior.',
              'No flights yet. Tap Start mission for your pre-flight checklist and takeoff, or Log flight to add a past flight.',
              'Ainda não há voos. Toque em Iniciar missão para o checklist pré-voo e decolagem, ou Registrar voo para adicionar um anterior.'
            )}
          </p>
        </div>
      )}

      {/* Flights */}
      {sessions.map((s) => {
        const isExpanded = expanded === s.id;
        const real = hasRealTime(s);
        const st = s.status ? STATUS_LABEL[s.status] : null;
        const drone = droneName(s);
        const hasWx = s.conditions?.wind != null || s.conditions?.gusts != null || s.conditions?.temp != null || s.conditions?.kp != null || s.conditions?.visibility != null || s.conditions?.precipMm != null;
        return (
          <div
            key={s.id}
            ref={(el) => { itemRefs.current[s.id] = el; }}
            className="rounded-[22px] overflow-hidden"
            style={{ background: 'var(--z-card)', border: `1px solid ${isExpanded ? 'var(--z-cyan)' : 'var(--z-border)'}` }}
          >
            <button type="button" className="w-full p-4 flex items-center gap-3 text-left" onClick={() => setExpanded(isExpanded ? null : s.id)}>
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: st?.color ?? 'var(--z-muted)' }} />
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>
                  {s.place_name || (real ? tr('Vuelo', 'Flight', 'Voo') : tr('Registro rápido', 'Quick record', 'Registro rápido'))}
                </p>
                <p className="text-[12px] truncate" style={{ color: 'var(--z-muted)' }}>
                  {formatDate(s.started_at, locale)}{drone ? ` · ${drone}` : ''}
                </p>
              </div>
              <div className="flex flex-col items-end shrink-0">
                {real ? (
                  <span className="flex items-center gap-1 text-[13px] font-semibold tabular-nums" style={{ color: 'var(--z-text)' }}>
                    <Clock className="w-3.5 h-3.5" style={{ color: 'var(--z-muted)' }} /> {formatHours(flightSeconds(s))}
                  </span>
                ) : (
                  <span className="text-[11px]" style={{ color: 'var(--z-muted)' }}>{tr('sin hora de fin', 'no end time', 'sem hora de fim')}</span>
                )}
                {(s._pending || s._editPending) && (
                  <span className="text-[10px] mt-0.5" style={{ color: 'var(--color-system-orange)' }}>{tr('En este equipo · sin subir', 'On this device · not uploaded', 'Neste aparelho · não enviado')}</span>
                )}
              </div>
              <ChevronDown className={`w-4 h-4 shrink-0 transition ${isExpanded ? 'rotate-180' : ''}`} style={{ color: 'var(--z-muted)' }} />
            </button>

            {isExpanded && (
              <div className="px-4 pb-4 flex flex-col gap-3 animate-in fade-in duration-200">
                <div className="h-px" style={{ background: 'var(--z-border)' }} />
                {!real && (
                  <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
                    {tr('Este registro es de la versión anterior: guardó el clima de un momento, pero no la hora real del vuelo. No suma horas.', 'This record is from an older version: it saved the weather of a moment, not the real flight time. It adds no hours.', 'Este registro é da versão anterior: salvou o clima de um momento, mas não a hora real do voo. Não soma horas.')}
                  </p>
                )}
                <Details items={[
                  [tr('Piloto', 'Pilot', 'Piloto'), [s.pilot_name, labelOf(CREW_ROLES, s.crew_role, locale)].filter(Boolean).join(' · ')],
                  [tr('Observador', 'Observer', 'Observador'), s.observer_name ?? null],
                  [tr('Empresa / cliente', 'Company / client', 'Empresa / cliente'), s.conditions?.mission?.company || s.client_job || null],
                  [tr('Ordenado por', 'Ordered by', 'Solicitado por'), s.conditions?.mission?.orderedBy ?? null],
                  [tr('Contrato', 'Contract', 'Contrato'), s.conditions?.mission?.contractNumber ?? null],
                  [tr('Dron', 'Drone', 'Drone'), drone],
                  [tr('Operación', 'Operation', 'Operação'), labelOf(OPERATION_TYPES, s.operation_type, locale)],
                  [tr('Altura máxima', 'Max altitude', 'Altitude máxima'), s.max_altitude_ft != null ? `${fromFt(s.max_altitude_ft, unit)} ${unit}` : null],
                  [tr('Baterías', 'Batteries', 'Baterias'), s.batteries_used != null ? String(s.batteries_used) : null],
                  [tr('Batería al aterrizar', 'Landing battery', 'Bateria ao pousar'), s.battery_end_pct != null ? `${s.battery_end_pct} %` : null],
                  [tr('Capturas', 'Media', 'Capturas'), s.conditions?.mission?.photosCount != null || s.conditions?.mission?.videosCount != null
                    ? `${s.conditions.mission.photosCount ?? 0} ${tr('fotos', 'photos', 'fotos')} · ${s.conditions.mission.videosCount ?? 0} ${tr('videos', 'videos', 'vídeos')}` : null],
                  ['Checklists', s.conditions?.mission?.preflightChecks || s.conditions?.mission?.postflightChecks
                    ? `Pre ${countChecked(s.conditions.mission.preflightChecks, PREFLIGHT_ITEMS)}/${PREFLIGHT_ITEMS.length} · Post ${countChecked(s.conditions.mission.postflightChecks, POSTFLIGHT_ITEMS)}/${POSTFLIGHT_ITEMS.length}`
                    : checksLabel(s, tr)],
                  [tr('Permiso', 'Permit', 'Autorização'), [s.permit_authority, s.permit_number].filter(Boolean).join(' · ')],
                  [tr('Fin', 'Ended', 'Fim'), s.ended_at ? formatDate(s.ended_at, locale) : null],
                ]} />

                {s.weather_attached === false ? (
                  <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>{tr('Vuelo registrado después: no se guardó el clima.', 'Logged afterwards: weather was not saved.', 'Voo registrado depois: clima não salvo.')}</p>
                ) : hasWx && (
                  <>
                    {st && (
                      <p className="text-[12px] font-medium" style={{ color: st.color }}>
                        {tr('Estado al guardar:', 'Status when logged:', 'Status ao salvar:')}{' '}
                        {s.status === 'GO' ? tr('Apto para volar', 'Good to fly', 'Apto para voar')
                          : s.status === 'CAUTION' ? tr('Precaución', 'Caution', 'Atenção')
                          : tr('No volar', 'Do not fly', 'Não voar')}
                      </p>
                    )}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: tr('Viento', 'Wind', 'Vento'), value: ktStr(s.conditions.wind) ? `${ktStr(s.conditions.wind)} kt` : '–' },
                        { label: tr('Ráfagas', 'Gusts', 'Rajadas'), value: ktStr(s.conditions.gusts) ? `${ktStr(s.conditions.gusts)} kt` : '–' },
                        { label: 'Kp', value: s.conditions.kp != null ? s.conditions.kp.toFixed(1) : '–' },
                        { label: tr('Visibilidad', 'Visibility', 'Visibilidade'), value: s.conditions.visibility ? `${s.conditions.visibility} km` : '–' },
                        { label: 'Temp.', value: s.conditions.temp != null ? `${Math.round(s.conditions.temp)}°C` : '–' },
                        { label: tr('Lluvia', 'Rain', 'Chuva'), value: s.conditions.precipMm != null ? `${s.conditions.precipMm} mm` : '–' },
                      ].map((item) => (
                        <div key={item.label} className="rounded-xl p-2 text-center" style={{ background: 'var(--z-surface)' }}>
                          <span className="text-[11px] block" style={{ color: 'var(--z-muted)' }}>{item.label}</span>
                          <span className="text-[14px] font-semibold" style={{ color: 'var(--z-text)' }}>{item.value}</span>
                        </div>
                      ))}
                    </div>
                    {s.conditions.metarRaw && (
                      <p className="text-[11px] font-data leading-snug" style={{ color: 'var(--z-muted)' }}>
                        METAR {s.conditions.metarKm != null ? `(${s.conditions.metarKm} km)` : ''}: {s.conditions.metarRaw}
                      </p>
                    )}
                  </>
                )}

                {s.conditions?.airspace && (() => {
                  const a = s.conditions.airspace;
                  const tone = STATUS_LABEL[a.level];
                  return (
                    <div className="flex gap-2 rounded-xl p-3" style={{ background: 'var(--z-surface)' }}>
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" style={{ color: tone?.color ?? 'var(--z-muted)' }} />
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[13px] font-medium" style={{ color: 'var(--z-text)' }}>{tr('Espacio aéreo:', 'Airspace:', 'Espaço aéreo:')} {localizeText(a.short, locale)}</span>
                        {a.message && <span className="text-[12px] leading-snug" style={{ color: 'var(--z-muted)' }}>{localizeText(a.message, locale)}</span>}
                        <span className="text-[11px]" style={{ color: 'var(--z-muted)' }}>{tr('Revisado', 'Checked', 'Verificado')} {formatDate(a.checkedAt, locale)}</span>
                      </div>
                    </div>
                  );
                })()}

                {s.incidents && (
                  <div className="flex gap-2 rounded-xl p-3" style={{ background: 'rgba(255,149,0,0.1)' }}>
                    <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-system-orange)' }} />
                    <p className="text-[13px]" style={{ color: 'var(--z-text)' }}>{s.incidents}</p>
                  </div>
                )}
                {s.notes && <p className="text-[13px]" style={{ color: 'var(--z-text)' }}>{s.notes}</p>}

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="flex items-center gap-1 text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                    <MapPin className="w-3 h-3" />
                    {s.latitude != null && s.longitude != null ? `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}` : tr('Sin posición', 'No position', 'Sem posição')}
                  </span>
                  <div className="flex gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={storyId !== null}
                      onClick={() => void makeStory(s.id, {
                        session: s,
                        droneName: droneName(s) ?? 'RPAS',
                        pilotName: s.pilot_name || profile?.full_name || 'Piloto RPAS',
                        unit,
                        locale,
                      })}
                      className="flex items-center gap-1 px-2.5 h-8 rounded-lg text-[12px] font-semibold"
                      style={{ background: 'rgba(168,85,247,0.14)', color: '#a855f7', border: '1px solid rgba(168,85,247,0.3)' }}
                    >
                      <Share2 className="w-3.5 h-3.5" /> {storyId === s.id ? tr('Creando imagen…', 'Creating image…', 'Criando imagem…') : 'Story 9:16'}
                    </button>
                    <button type="button" onClick={() => openMissionPdf(s)} className="flex items-center gap-1 px-2.5 h-8 rounded-lg text-[12px] font-semibold text-white"
                      style={{ background: 'var(--z-cyan)' }}>
                      <FileText className="w-3.5 h-3.5" /> {tr('Reporte PDF', 'PDF Report', 'Relatório PDF')}
                    </button>
                    <button type="button" onClick={() => setForm({ editing: s, timer: null })} className="flex items-center gap-1 px-2.5 h-8 rounded-lg text-[12px]"
                      style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)' }}>
                      <Pencil className="w-3.5 h-3.5" /> {tr('Editar', 'Edit', 'Editar')}
                    </button>
                    {confirmDeleteId === s.id ? (
                      <div className="flex items-center gap-1">
                        <button type="button" disabled={deletingId !== null} onClick={() => handleDelete(s.id)} className="px-2.5 h-8 rounded-lg text-[11px] font-bold text-white" style={{ background: 'var(--color-system-red)' }}>
                          {deletingId === s.id ? tr('Eliminando…', 'Deleting…', 'Excluindo…') : tr('Confirmar', 'Confirm', 'Confirmar')}
                        </button>
                        <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 h-8 rounded-lg text-[11px]" style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
                          {tr('No', 'No', 'Não')}
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setConfirmDeleteId(s.id)} className="px-2.5 h-8 rounded-lg" style={{ background: 'rgba(255,59,48,0.1)' }} aria-label={tr('Borrar vuelo', 'Delete flight', 'Excluir voo')}>
                        <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--color-system-red)' }} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Step 1 Gate: Pre-flight Checklist before takeoff (#33) */}
      <Sheet
        open={!!preGate}
        onClose={() => setPreGate(null)}
        fullScreen
        title={tr('Checklist Pre-vuelo', 'Pre-flight Checklist', 'Checklist Pré-voo')}
        subtitle={tr(`Paso 1 de 3 · Completa los ${PREFLIGHT_ITEMS.length} puntos antes de despegar`, `Step 1 of 3 · Complete all ${PREFLIGHT_ITEMS.length} items before takeoff`, `Passo 1 de 3 · Conclua os ${PREFLIGHT_ITEMS.length} itens antes de decolar`)}
      >
        {preGate && (
          <div className="flex flex-col gap-4">
            <div className="rounded-[20px] p-3.5 flex items-center justify-between gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
              <div>
                <p className="text-[13px] font-bold" style={{ color: preGateReady ? 'var(--color-system-green)' : 'var(--z-text)' }}>
                  {preGateReady
                    ? tr('Todo listo para despegar', 'All set for takeoff', 'Tudo pronto para decolar')
                    : tr(`Progreso: ${preGateDone} de ${PREFLIGHT_ITEMS.length}`, `Progress: ${preGateDone} of ${PREFLIGHT_ITEMS.length}`, `Progresso: ${preGateDone} de ${PREFLIGHT_ITEMS.length}`)}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                  {tr('Llegada registrada:', 'Arrival logged:', 'Chegada registrada:')} {fmtHmMs(preGate.arrivedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreGate((p) => p ? { ...p, checks: allMap(PREFLIGHT_ITEMS, !preGateReady) } : null)}
                className="flex items-center gap-1 px-3 h-8 rounded-full text-[12px] font-semibold"
                style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)', border: '1px solid var(--z-border)' }}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                {preGateReady ? tr('Desmarcar', 'Uncheck all', 'Desmarcar') : tr('Marcar todo', 'Check all', 'Marcar tudo')}
              </button>
            </div>

            <Group title={tr('Verificación previa al despegue', 'Pre-takeoff verification', 'Verificação pré-decolagem')}>
              {PREFLIGHT_ITEMS.map((it) => {
                const loc = localizeChecklistItem(it, locale);
                return (
                  <CheckRow
                    key={it.id}
                    label={loc.label}
                    hint={loc.hint}
                    checked={preGate.checks[it.id] === true}
                    onChange={(v) => setPreGate((p) => p ? { ...p, checks: { ...p.checks, [it.id]: v } } : null)}
                  />
                );
              })}
            </Group>

            <div className="flex gap-2">
              <Button tone="plain" onClick={() => setPreGate(null)}>{tr('Cancelar', 'Cancel', 'Cancelar')}</Button>
              <div className="flex-1">
                <button
                  type="button"
                  disabled={!preGateReady}
                  onClick={launchFlightFromPreGate}
                  className="w-full h-11 rounded-xl text-[14px] font-semibold text-white flex items-center justify-center gap-1.5 transition disabled:opacity-45"
                  style={{ background: preGateReady ? 'var(--color-system-green)' : 'var(--z-muted)' }}
                >
                  <Play className="w-4 h-4" fill="currentColor" />
                  {preGateReady
                    ? tr('Despegar · Iniciar vuelo', 'Take off · Start flight', 'Decolar · Iniciar voo')
                    : tr(`Faltan ${PREFLIGHT_ITEMS.length - preGateDone} puntos`, `${PREFLIGHT_ITEMS.length - preGateDone} items left`, `Faltam ${PREFLIGHT_ITEMS.length - preGateDone} itens`)}
                </button>
              </div>
            </div>
          </div>
        )}
      </Sheet>

      {/* Step 3 Gate: Post-flight Checklist before closing and saving (#33) */}
      <Sheet
        open={!!postGate}
        onClose={() => setPostGate(null)}
        fullScreen
        title={tr('Checklist Post-vuelo', 'Post-flight Checklist', 'Checklist Pós-voo')}
        subtitle={tr(`Paso 3 de 3 · Confirma los ${POSTFLIGHT_ITEMS.length} puntos antes de guardar el vuelo`, `Step 3 of 3 · Confirm all ${POSTFLIGHT_ITEMS.length} items before saving`, `Passo 3 de 3 · Confirme os ${POSTFLIGHT_ITEMS.length} itens antes de salvar`)}
      >
        {postGate && (
          <div className="flex flex-col gap-4">
            <div className="rounded-[20px] p-3.5 flex items-center justify-between gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
              <div>
                <p className="text-[13px] font-bold" style={{ color: postGateReady ? 'var(--color-system-green)' : 'var(--z-text)' }}>
                  {postGateReady
                    ? tr('Cierre verificado', 'Closeout verified', 'Fechamento verificado')
                    : tr(`Progreso: ${postGateDone} de ${POSTFLIGHT_ITEMS.length}`, `Progress: ${postGateDone} of ${POSTFLIGHT_ITEMS.length}`, `Progresso: ${postGateDone} de ${POSTFLIGHT_ITEMS.length}`)}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                  {tr('Revisa aeronave, baterías y respaldo antes de guardar.', 'Check aircraft, batteries and media backup before saving.', 'Verifique aeronave, baterias e backup antes de salvar.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPostGate((p) => p ? { ...p, checks: allMap(POSTFLIGHT_ITEMS, !postGateReady) } : null)}
                className="flex items-center gap-1 px-3 h-8 rounded-full text-[12px] font-semibold"
                style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)', border: '1px solid var(--z-border)' }}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                {postGateReady ? tr('Desmarcar', 'Uncheck all', 'Desmarcar') : tr('Marcar todo', 'Check all', 'Marcar tudo')}
              </button>
            </div>

            <Group title={tr('Verificación posterior al aterrizaje', 'Post-landing verification', 'Verificação pós-pouso')}>
              {POSTFLIGHT_ITEMS.map((it) => {
                const loc = localizeChecklistItem(it, locale);
                return (
                  <CheckRow
                    key={it.id}
                    label={loc.label}
                    hint={loc.hint}
                    checked={postGate.checks[it.id] === true}
                    onChange={(v) => setPostGate((p) => p ? { ...p, checks: { ...p.checks, [it.id]: v } } : null)}
                  />
                );
              })}
            </Group>

            <div className="flex gap-2">
              <Button tone="plain" onClick={() => setPostGate(null)}>{tr('Volver al vuelo', 'Back to flight', 'Voltar ao voo')}</Button>
              <div className="flex-1">
                <button
                  type="button"
                  disabled={!postGateReady}
                  onClick={finishPostGateToForm}
                  className="w-full h-11 rounded-xl text-[14px] font-semibold text-white flex items-center justify-center gap-1.5 transition disabled:opacity-45"
                  style={{ background: postGateReady ? 'var(--z-cyan)' : 'var(--z-muted)' }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {postGateReady
                    ? tr('Continuar y guardar misión', 'Continue & save mission', 'Continuar e salvar missão')
                    : tr(`Faltan ${POSTFLIGHT_ITEMS.length - postGateDone} puntos`, `${POSTFLIGHT_ITEMS.length - postGateDone} items left`, `Faltam ${POSTFLIGHT_ITEMS.length - postGateDone} itens`)}
                </button>
              </div>
            </div>
          </div>
        )}
      </Sheet>

      <Sheet
        open={!!form}
        onClose={() => setForm(null)}
        fullScreen
        title={form?.editing ? tr('Editar misión / vuelo', 'Edit mission / flight', 'Editar missão / voo') : tr('Registrar misión', 'Log mission', 'Registrar missão')}
        subtitle={form?.timer
          ? tr('Pre-vuelo y post-vuelo listos · genera tu Reporte PDF', 'Pre-flight & post-flight done · generate PDF Report', 'Pré-voo e pós-voo prontos · gere seu Relatório PDF')
          : tr('Datos del vuelo, checklist y evidencias', 'Flight details, checklist & media', 'Dados do voo, checklist e evidências')}
      >
        {form && <FlightForm editing={form.editing} missionTimer={form.timer} onSaved={onSaved} onCancel={() => setForm(null)} />}
      </Sheet>

      <Sheet open={dronesOpen} onClose={() => setDronesOpen(false)} fullScreen title={tr('Mis drones', 'My drones', 'Meus drones')} subtitle={tr('Los mismos de tu perfil', 'The same as in your profile', 'Os mesmos do seu perfil')}>
        <DroneManager />
      </Sheet>
    </div>
  );
}

function Details({ items }: { items: [string, string | null | undefined][] }) {
  const shown = items.filter(([, v]) => v);
  if (!shown.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {shown.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3 text-[13px]">
          <span style={{ color: 'var(--z-muted)' }}>{k}</span>
          <span className="text-right" style={{ color: 'var(--z-text)' }}>{v}</span>
        </div>
      ))}
    </div>
  );
}

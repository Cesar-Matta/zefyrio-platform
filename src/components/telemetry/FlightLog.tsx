"use client";
// FlightLog — the drone pilot's flight log.
// Start a flight with the timer or enter one afterwards, pick the drone from
// "Mis drones", and the weather of that moment is attached when it fits.
// Saves to Supabase via /api/sessions; this device keeps a copy and anything
// that couldn't be uploaded yet.

import { useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen, Clock, MapPin, Trash2, Download, Plus, CloudOff, Cloud as CloudIcon,
  Play, Square, Pencil, AlertTriangle, ChevronDown, ShieldAlert, FileText,
} from "lucide-react";
import DroneIcon from "@/components/ui/DroneIcon";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  loadCachedSessions, fetchSessions, deleteSession,
  type FlightSessionRow, type SyncState,
} from "@/lib/api/sessions";
import { createClient } from "@/lib/supabase/client";
import { kt } from '@/lib/units';
import Sheet from '@/components/ui/Sheet';
import FlightForm from '@/components/log/FlightForm';
import DroneManager from '@/components/profile/DroneManager';
import { usePilotData } from '@/components/profile/usePilotData';
import { droneLabel } from '@/lib/api/pilot';
import { hasRealTime, flightSeconds, formatHours } from '@/lib/flightTotals';
import { printLog } from '@/lib/logPrint';
import { OPERATION_TYPES, CREW_ROLES, labelOf, fromFt } from '@/lib/flightForm';

// Saved wind is in km/h (what the sources give); the log shows knots.
const ktStr = (v: string | number | null | undefined): string => {
  const n = typeof v === 'number' ? v : parseFloat(v ?? '');
  return Number.isFinite(n) ? String(kt(n)) : '';
};

const SYNC_LABEL: Record<SyncState | 'checking', { text: string; title: string }> = {
  checking:     { text: 'Revisando', title: 'Revisando la conexión con la nube' },
  live:         { text: 'En la nube', title: 'Tus vuelos se guardan en tu cuenta' },
  'signed-out': { text: 'Sin sesión', title: 'No hay sesión iniciada: los vuelos quedan solo en este equipo' },
  offline:      { text: 'Sin conexión', title: 'Sin conexión: los vuelos quedan en este equipo y se suben al volver la conexión' },
  error:        { text: 'No sincroniza', title: 'El servidor respondió con un error: los vuelos quedan en este equipo por ahora' },
};

const STATUS_LABEL: Record<string, { text: string; color: string }> = {
  GO: { text: 'Se podía volar', color: 'var(--color-system-green)' },
  CAUTION: { text: 'Precaución', color: 'var(--color-system-orange)' },
  'NO-GO': { text: 'No volar', color: 'var(--color-system-red)' },
};

const TIMER_KEY = 'zefyrio_active_flight';

function readTimer(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = Number(localStorage.getItem(TIMER_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch { return null; }
}
function writeTimer(v: number | null) {
  try {
    if (v) localStorage.setItem(TIMER_KEY, String(v));
    else localStorage.removeItem(TIMER_KEY);
  } catch {}
}

function clock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

const yesNo = (v: boolean | null | undefined) => (v == null ? '' : v ? 'sí' : 'no');
/** "Dron y zonas revisados", or null for a flight saved before these checks existed. */
function checksLabel(s: FlightSessionRow): string | null {
  if (s.preflight_done == null && s.airspace_checked == null) return null;
  const done = [s.preflight_done && 'dron', s.airspace_checked && 'zonas y avisos'].filter(Boolean);
  return done.length ? `Revisado: ${done.join(' y ')}` : 'Sin revisión marcada';
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export default function FlightLog({ focusId, onFocusDone }: { focusId?: string | null; onFocusDone?: () => void }) {
  const { t } = useTranslation();
  const { drones, profile } = usePilotData();
  const unit = profile?.settings?.altitudeUnit ?? 'ft';
  const [sessions, setSessions] = useState<FlightSessionRow[]>(loadCachedSessions);
  // Opened from the flights map: that flight starts open (this list mounts fresh then).
  const [expanded, setExpanded] = useState<string | null>(focusId ?? null);
  const [syncState, setSyncState] = useState<SyncState | 'checking'>('checking');
  const [timerStart, setTimerStart] = useState<number | null>(readTimer);
  const [now, setNow] = useState(() => Date.now());
  const [form, setForm] = useState<{ editing: FlightSessionRow | null; timer: number | null } | null>(null);
  const [dronesOpen, setDronesOpen] = useState(false);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const isLive = syncState === 'live';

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

  // Tick the timer once a second while a flight is running.
  useEffect(() => {
    if (!timerStart) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timerStart]);

  // Opened from the flights map: scroll to that flight.
  useEffect(() => {
    if (!focusId) return;
    const el = itemRefs.current[focusId];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    onFocusDone?.();
  }, [focusId, onFocusDone, sessions.length]);

  const startTimer = () => {
    const v = Date.now();
    writeTimer(v);
    setTimerStart(v);
    setNow(v);
  };
  const cancelTimer = () => {
    if (!window.confirm('¿Descartar el vuelo en curso? No se guarda nada.')) return;
    writeTimer(null);
    setTimerStart(null);
  };

  const onSaved = (row: FlightSessionRow) => {
    setSessions((prev) => [row, ...prev.filter((r) => r.id !== row.id)]
      .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at)));
    if (form?.timer) { writeTimer(null); setTimerStart(null); }
    setForm(null);
    setExpanded(row.id);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('¿Borrar este vuelo de la bitácora?')) return;
    setSessions((prev) => prev.filter((s) => s.id !== id));
    await deleteSession(id);
  };

  const droneName = (s: FlightSessionRow) => {
    const d = s.drone_id ? drones.find((x) => x.id === s.drone_id) : null;
    return d ? droneLabel(d) : s.drone_label ?? null;
  };

  const exportLog = () => {
    const header = [
      'inicio', 'fin', 'duracion_min', 'lugar', 'lat', 'lon', 'dron', 'piloto', 'funcion', 'operacion',
      'altura_max_ft', 'baterias', 'bateria_final_pct', 'observador', 'cliente_trabajo', 'revision_dron', 'revision_zonas', 'autoridad', 'permiso', 'estado', 'viento_kt', 'rafagas_kt', 'kp',
      'visibilidad_km', 'temp_c', 'lluvia_mm', 'metar', 'espacio_aereo', 'incidentes', 'notas',
    ];
    const rows = sessions.map((s) => [
      s.started_at, s.ended_at ?? '', hasRealTime(s) ? Math.round(flightSeconds(s) / 60) : '',
      s.place_name, s.latitude, s.longitude, droneName(s), s.pilot_name,
      labelOf(CREW_ROLES, s.crew_role), labelOf(OPERATION_TYPES, s.operation_type),
      s.max_altitude_ft, s.batteries_used, s.battery_end_pct, s.observer_name, s.client_job,
      yesNo(s.preflight_done), yesNo(s.airspace_checked), s.permit_authority, s.permit_number, s.status,
      ktStr(s.conditions.wind), ktStr(s.conditions.gusts), s.conditions.kp, s.conditions.visibility,
      s.conditions.temp, s.conditions.precipMm, s.conditions.metarStation,
      s.conditions.airspace?.short, s.incidents, s.notes,
    ].map(csvCell).join(','));
    const csv = '﻿' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zefyrio_bitacora_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const elapsed = timerStart ? Math.max(0, Math.round((now - timerStart) / 1000)) : 0;

  return (
    <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-8 duration-500 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
          <span className="text-[15px] font-semibold" style={{ color: 'var(--z-text)' }}>{t('log_title')}</span>
          <span
            className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
            style={{
              background: isLive ? 'rgba(52,199,89,0.12)' : 'rgba(255,149,0,0.12)',
              color: isLive ? 'var(--color-system-green)' : 'var(--color-system-orange)',
            }}
            title={SYNC_LABEL[syncState].title}
          >
            {isLive ? <CloudIcon className="w-3 h-3" /> : <CloudOff className="w-3 h-3" />}
            {SYNC_LABEL[syncState].text}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          <button onClick={() => setDronesOpen(true)} className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[12px] font-medium"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}>
            <DroneIcon className="w-3.5 h-3.5" /> Mis drones
          </button>
          <button
            onClick={() => printLog(sessions, { pilotName: profile?.full_name ?? null, droneName, unit })}
            disabled={sessions.length === 0}
            className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[12px] font-medium disabled:opacity-45"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: sessions.length > 0 ? 'var(--z-cyan)' : 'var(--z-muted)' }}
            aria-label="Exportar bitácora en PDF"
            title={sessions.length === 0 ? 'Registra al menos un vuelo para exportar' : 'Exportar bitácora en PDF'}
          >
            <FileText className="w-3.5 h-3.5" /> Exportar PDF
          </button>
          {sessions.length > 0 && (
            <button onClick={exportLog} className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[12px] font-medium"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}
              aria-label="Exportar a Excel (CSV)">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          )}
        </div>
      </div>

      {/* Timer / new flight */}
      <div className="rounded-2xl p-4 flex flex-col gap-3" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        {timerStart ? (
          <>
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: 'var(--color-system-red)' }} />
              <div className="flex-1">
                <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>Vuelo en curso desde {new Date(timerStart).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</p>
                <p className="text-[32px] font-semibold tabular-nums leading-tight" style={{ color: 'var(--z-text)' }}>{clock(elapsed)}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={cancelTimer} className="px-4 h-11 rounded-xl text-[15px]" style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>Descartar</button>
              <button onClick={() => setForm({ editing: null, timer: timerStart })}
                className="flex-1 flex items-center justify-center gap-1.5 h-11 rounded-xl text-[15px] font-semibold text-white"
                style={{ background: 'var(--color-system-red)' }}>
                <Square className="w-4 h-4" fill="currentColor" /> Terminar vuelo
              </button>
            </div>
          </>
        ) : (
          <div className="flex gap-2">
            <button onClick={startTimer}
              className="flex-1 flex items-center justify-center gap-1.5 h-11 rounded-xl text-[15px] font-semibold text-white"
              style={{ background: 'var(--color-system-green)' }}>
              <Play className="w-4 h-4" fill="currentColor" /> Iniciar vuelo
            </button>
            <button onClick={() => setForm({ editing: null, timer: null })}
              className="flex-1 flex items-center justify-center gap-1.5 h-11 rounded-xl text-[15px] font-semibold"
              style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}>
              <Plus className="w-4 h-4" /> Registrar vuelo
            </button>
          </div>
        )}
      </div>

      {/* Empty state */}
      {sessions.length === 0 && (
        <div className="rounded-2xl p-8 flex flex-col items-center gap-3 text-center" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <BookOpen className="w-8 h-8" style={{ color: 'var(--z-muted)' }} />
          <p className="text-[14px]" style={{ color: 'var(--z-muted)' }}>
            Todavía no hay vuelos. Pulsa Iniciar vuelo al despegar, o Registrar vuelo para anotar uno que ya hiciste.
          </p>
        </div>
      )}

      {/* Flights */}
      {sessions.map((s) => {
        const isExpanded = expanded === s.id;
        const real = hasRealTime(s);
        const st = s.status ? STATUS_LABEL[s.status] : null;
        const drone = droneName(s);
        return (
          <div
            key={s.id}
            ref={(el) => { itemRefs.current[s.id] = el; }}
            className="rounded-2xl overflow-hidden"
            style={{ background: 'var(--z-card)', border: `1px solid ${isExpanded ? 'var(--z-cyan)' : 'var(--z-border)'}` }}
          >
            <button className="w-full p-4 flex items-center gap-3 text-left" onClick={() => setExpanded(isExpanded ? null : s.id)}>
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: st?.color ?? 'var(--z-muted)' }} />
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium truncate" style={{ color: 'var(--z-text)' }}>
                  {s.place_name || (real ? 'Vuelo' : 'Registro rápido')}
                </p>
                <p className="text-[12px] truncate" style={{ color: 'var(--z-muted)' }}>
                  {formatDate(s.started_at)}{drone ? ` · ${drone}` : ''}
                </p>
              </div>
              <div className="flex flex-col items-end shrink-0">
                {real ? (
                  <span className="flex items-center gap-1 text-[13px] font-semibold tabular-nums" style={{ color: 'var(--z-text)' }}>
                    <Clock className="w-3.5 h-3.5" style={{ color: 'var(--z-muted)' }} /> {formatHours(flightSeconds(s))}
                  </span>
                ) : (
                  <span className="text-[11px]" style={{ color: 'var(--z-muted)' }}>sin hora de fin</span>
                )}
                {(s._pending || s._editPending) && (
                  <span className="text-[10px] mt-0.5" style={{ color: 'var(--color-system-orange)' }}>Sin subir</span>
                )}
              </div>
              <ChevronDown className={`w-4 h-4 shrink-0 transition ${isExpanded ? 'rotate-180' : ''}`} style={{ color: 'var(--z-muted)' }} />
            </button>

            {isExpanded && (
              <div className="px-4 pb-4 flex flex-col gap-3 animate-in fade-in duration-200">
                <div className="h-px" style={{ background: 'var(--z-border)' }} />
                {!real && (
                  <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
                    Este registro es de la versión anterior: guardó el clima de un momento, pero no la hora real del vuelo. No suma horas.
                  </p>
                )}
                <Details items={[
                  ['Piloto', [s.pilot_name, labelOf(CREW_ROLES, s.crew_role)].filter(Boolean).join(' · ')],
                  ['Observador', s.observer_name ?? null],
                  ['Cliente o trabajo', s.client_job ?? null],
                  ['Dron', drone],
                  ['Operación', labelOf(OPERATION_TYPES, s.operation_type)],
                  ['Altura máxima', s.max_altitude_ft != null ? `${fromFt(s.max_altitude_ft, unit)} ${unit}` : null],
                  ['Baterías', s.batteries_used != null ? String(s.batteries_used) : null],
                  ['Batería al aterrizar', s.battery_end_pct != null ? `${s.battery_end_pct} %` : null],
                  ['Antes de volar', checksLabel(s)],
                  ['Permiso', [s.permit_authority, s.permit_number].filter(Boolean).join(' · ')],
                  ['Fin', s.ended_at ? formatDate(s.ended_at) : null],
                ]} />

                {s.weather_attached === false ? (
                  <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>Vuelo registrado después: no se guardó el clima.</p>
                ) : Object.keys(s.conditions ?? {}).length > 0 && (
                  <>
                    {st && <p className="text-[12px] font-medium" style={{ color: st.color }}>Estado al guardar: {st.text}</p>}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Viento', value: ktStr(s.conditions.wind) ? `${ktStr(s.conditions.wind)} kt` : '–' },
                        { label: 'Ráfagas', value: ktStr(s.conditions.gusts) ? `${ktStr(s.conditions.gusts)} kt` : '–' },
                        { label: 'Kp', value: s.conditions.kp != null ? s.conditions.kp.toFixed(1) : '–' },
                        { label: 'Visibilidad', value: s.conditions.visibility ? `${s.conditions.visibility} km` : '–' },
                        { label: 'Temp.', value: s.conditions.temp != null ? `${Math.round(s.conditions.temp)}°C` : '–' },
                        { label: 'Lluvia', value: s.conditions.precipMm != null ? `${s.conditions.precipMm} mm` : '–' },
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
                        <span className="text-[13px] font-medium" style={{ color: 'var(--z-text)' }}>Espacio aéreo: {a.short}</span>
                        {a.message && <span className="text-[12px] leading-snug" style={{ color: 'var(--z-muted)' }}>{a.message}</span>}
                        <span className="text-[11px]" style={{ color: 'var(--z-muted)' }}>Revisado {formatDate(a.checkedAt)}</span>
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

                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                    <MapPin className="w-3 h-3" />
                    {s.latitude != null && s.longitude != null ? `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}` : 'Sin posición'}
                  </span>
                  <div className="flex gap-2">
                    <button onClick={() => setForm({ editing: s, timer: null })} className="flex items-center gap-1 px-3 h-8 rounded-lg text-[13px]"
                      style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)' }}>
                      <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button onClick={() => handleDelete(s.id)} className="px-2.5 h-8 rounded-lg" style={{ background: 'rgba(255,59,48,0.1)' }} aria-label="Borrar vuelo">
                      <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--color-system-red)' }} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <Sheet
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.editing ? 'Editar vuelo' : 'Registrar vuelo'}
        subtitle={form?.timer ? 'Revisa los datos y guarda' : undefined}
      >
        {form && <FlightForm editing={form.editing} timerStart={form.timer} onSaved={onSaved} onCancel={() => setForm(null)} />}
      </Sheet>

      <Sheet open={dronesOpen} onClose={() => setDronesOpen(false)} title="Mis drones" subtitle="Los mismos de tu perfil">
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

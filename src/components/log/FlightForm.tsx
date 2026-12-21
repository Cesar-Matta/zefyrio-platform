"use client";
// Full mission & flight form: drone log/photo importer, flight order & contract,
// mission timings, pre/post-flight checklists, media/incident photos, weather & airspace.

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Crosshair, CloudSun, CloudOff, ShieldAlert, Upload, CheckSquare, FileText } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { createSession, updateSession, type FlightSessionRow, type NewSessionInput } from '@/lib/api/sessions';
import { droneLabel } from '@/lib/api/pilot';
import { usePilotData } from '@/components/profile/usePilotData';
import { useNearbyMetar, useAirspaceSummary } from '@/components/vuelo/useNearby';
import { airspaceSnapshot, worseStatus, type AirspaceInput } from '@/lib/airspaceDecision';
import { Group, TextRow, SelectRow, TextArea, Button, Note, Row, CheckRow } from '@/components/ui/Form';
import Segmented from '@/components/ui/Segmented';
import PhotoStrip from '@/components/profile/PhotoStrip';
import { kt } from '@/lib/units';
import {
  weatherFits, toLocalInput, fromLocalInput, toFt, fromFt,
  OPERATION_TYPES, CREW_ROLES, optionsOf, AUTHORITIES, WEATHER_MAX_AGE_H, WEATHER_MAX_KM,
} from '@/lib/flightForm';
import { formatHours } from '@/lib/flightTotals';
import { PREFLIGHT_ITEMS, POSTFLIGHT_ITEMS, DRONE_CHECKS, countChecked, computeRiskLevel, localizeChecklistItem, type MissionData } from '@/lib/mission';
import { importDroneFiles } from '@/lib/droneImport';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeText } from '@/lib/i18n/localizeDynamic';

const PinPicker = dynamic(() => import('./LogMaps').then((m) => m.PinPicker), { ssr: false });

export interface ActiveMissionTimer {
  arrivedAt: number;
  checklistStartedAt: number | null;
  flightStartedAt: number | null;
  /** When "Terminar" was tapped, so the post-flight checklist doesn't count as flight time. */
  landedAt?: number | null;
  /** When the stopwatch was paused, or null while running. */
  pausedAt?: number | null;
  /** Total paused before that, ms. */
  pausedMs?: number;
  preflightChecks?: Record<string, boolean>;
  postflightChecks?: Record<string, boolean>;
}

export interface FlightFormProps {
  /** A saved flight to change, or null for a new one. */
  editing: FlightSessionRow | null;
  /** Active mission stopwatch milestones, for a new flight. */
  missionTimer?: ActiveMissionTimer | null;
  onSaved: (row: FlightSessionRow, openReport?: boolean) => void;
  onCancel: () => void;
}

const LAST_PILOT_KEY = 'zefyrio_last_pilot';
const AIR_WAIT_MS = 8000;
const LAST_PERMIT_KEY = 'zefyrio_last_permit';

function readLast(key: string): string {
  if (typeof window === 'undefined') return '';
  try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
}

function allMap(items: { id: string }[], value: boolean): Record<string, boolean> {
  return Object.fromEntries(items.map((it) => [it.id, value]));
}

export default function FlightForm({ editing, missionTimer, onSaved, onCancel }: FlightFormProps) {
  const { tr, locale } = useTranslation();
  const { telemetryData, activeProfile } = useStore();
  const { drones, profile, state: pilotState } = usePilotData();
  const unit = profile?.settings?.altitudeUnit ?? 'ft';
  const now = useMemo(() => new Date(), []);
  const existingMission = editing?.conditions?.mission;

  const gpsLat = telemetryData?.gps?.lat ?? null;
  const gpsLon = telemetryData?.gps?.lon ?? null;

  const timerFlightStart = missionTimer?.flightStartedAt ?? missionTimer?.arrivedAt ?? null;
  const pausedSeconds = missionTimer ? Math.round((missionTimer.pausedMs ?? 0) / 1000) : existingMission?.pausedSeconds ?? 0;
  // A flight typed in by hand starts empty: an invented time could be saved as real.
  const [start, setStart] = useState(() =>
    editing ? toLocalInput(new Date(editing.started_at)) : timerFlightStart ? toLocalInput(new Date(timerFlightStart)) : '');
  const [end, setEnd] = useState(() => {
    if (editing?.ended_at) return toLocalInput(new Date(editing.ended_at));
    if (!missionTimer) return '';
    const landed = missionTimer.landedAt ? new Date(missionTimer.landedAt) : now;
    if (timerFlightStart) {
      const startStr = toLocalInput(new Date(timerFlightStart));
      const endStr = toLocalInput(landed);
      if (endStr <= startStr) return toLocalInput(new Date(timerFlightStart + 60_000));
    }
    return toLocalInput(landed);
  });

  // Mission timing milestones
  const [arrivedAt, setArrivedAt] = useState(() =>
    existingMission?.arrivedAt
      ? toLocalInput(new Date(existingMission.arrivedAt))
      : missionTimer?.arrivedAt ? toLocalInput(new Date(missionTimer.arrivedAt)) : ''
  );
  const [checklistAt, setChecklistAt] = useState(() =>
    existingMission?.checklistStartedAt
      ? toLocalInput(new Date(existingMission.checklistStartedAt))
      : missionTimer?.checklistStartedAt ? toLocalInput(new Date(missionTimer.checklistStartedAt)) : ''
  );
  const [missionMin, setMissionMin] = useState(() => {
    if (existingMission?.missionMinutes != null) return String(existingMission.missionMinutes);
    if (missionTimer?.arrivedAt) return String(Math.max(1, Math.round((now.getTime() - missionTimer.arrivedAt) / 60000)));
    return '';
  });

  // Location, crew & drone
  const [place, setPlace] = useState(editing?.place_name ?? (telemetryData && !telemetryData.isSample ? telemetryData.locationName ?? '' : ''));
  const [lat, setLat] = useState<number | null>(editing ? editing.latitude : gpsLat);
  const [lon, setLon] = useState<number | null>(editing ? editing.longitude : gpsLon);
  const [droneId, setDroneId] = useState(editing?.drone_id ?? profile?.settings?.defaultDroneId ?? drones.find((d) => !d.retired)?.id ?? '');
  const [pilot, setPilot] = useState(editing?.pilot_name ?? (readLast(LAST_PILOT_KEY) || profile?.full_name || ''));
  const [role, setRole] = useState(editing?.crew_role ?? 'piloto');
  const [observer, setObserver] = useState(editing?.observer_name ?? '');

  // Flight order & contract
  const [orderedBy, setOrderedBy] = useState(existingMission?.orderedBy ?? '');
  const [clientJob, setClientJob] = useState(existingMission?.company ?? editing?.client_job ?? '');
  const [contractNo, setContractNo] = useState(existingMission?.contractNumber ?? '');
  const [missionSummary, setMissionSummary] = useState(existingMission?.missionSummary ?? '');
  const [flightMethod, setFlightMethod] = useState(existingMission?.flightMethod ?? '');

  // Operation & media counts
  const [operation, setOperation] = useState(editing?.operation_type ?? profile?.settings?.defaultOperation ?? '');
  const [flightsCount, setFlightsCount] = useState(existingMission?.flightsCount != null ? String(existingMission.flightsCount) : '1');
  const [altitude, setAltitude] = useState(editing?.max_altitude_ft != null ? String(fromFt(editing.max_altitude_ft, unit)) : '');
  const [batteries, setBatteries] = useState(editing?.batteries_used != null ? String(editing.batteries_used) : '');
  const [batteryEnd, setBatteryEnd] = useState(editing?.battery_end_pct != null ? String(editing.battery_end_pct) : '');
  const [photosCount, setPhotosCount] = useState(existingMission?.photosCount != null ? String(existingMission.photosCount) : '');
  const [videosCount, setVideosCount] = useState(existingMission?.videosCount != null ? String(existingMission.videosCount) : '');

  // Pre-flight Risk Assessment Matrix & Mission Area Radius
  const [missionRadiusM, setMissionRadiusM] = useState(existingMission?.missionRadiusM != null ? String(existingMission.missionRadiusM) : '');
  const [riskEnv, setRiskEnv] = useState<'rural' | 'suburban' | 'urban'>(existingMission?.riskEnvironment ?? 'suburban');
  const [riskCrowd, setRiskCrowd] = useState<'none' | 'few' | 'crowd'>(existingMission?.riskCrowd ?? 'none');
  const [riskComplexity, setRiskComplexity] = useState<'vlos' | 'obstacles' | 'night'>(existingMission?.riskComplexity ?? 'vlos');
  const riskLevel = computeRiskLevel(riskEnv, riskCrowd, riskComplexity);

  // Pre-flight & post-flight checklists
  const [preChecks, setPreChecks] = useState<Record<string, boolean>>(() => {
    if (existingMission?.preflightChecks) return existingMission.preflightChecks;
    if (missionTimer?.preflightChecks) return missionTimer.preflightChecks;
    // Older flights only stored yes/no: show those answers as ticks. They are
    // only saved as a checklist if the pilot edits it.
    if (editing?.preflight_done || editing?.airspace_checked) {
      return {
        ...(editing.preflight_done ? Object.fromEntries(DRONE_CHECKS.map((id) => [id, true])) : {}),
        ...(editing.airspace_checked ? { airspace: true } : {}),
      };
    }
    return {};
  });
  // A saved flight keeps its stored answers unless the checklist is changed in this edit.
  const [preTouched, setPreTouched] = useState(false);
  const [postChecks, setPostChecks] = useState<Record<string, boolean>>(() =>
    existingMission?.postflightChecks ?? missionTimer?.postflightChecks ?? {}
  );

  // Permits, incidents, photos & notes
  const [permitNo, setPermitNo] = useState(editing?.permit_number ?? '');
  const [authority, setAuthority] = useState(editing?.permit_authority ?? (readLast(LAST_PERMIT_KEY) || ''));
  const [incidents, setIncidents] = useState(editing?.incidents ?? '');
  const [evidencePhotos, setEvidencePhotos] = useState<string[]>(existingMission?.evidencePhotos ?? []);
  const [incidentPhotos, setIncidentPhotos] = useState<string[]>(existingMission?.incidentPhotos ?? []);
  const [notes, setNotes] = useState(editing?.notes ?? '');

  // Drone log/photo import state
  const importInput = useRef<HTMLInputElement>(null);
  const [importedFrom, setImportedFrom] = useState(existingMission?.importedFrom ?? '');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const [showMap, setShowMap] = useState(false);
  const [formTab, setFormTab] = useState<'mision' | 'vuelo' | 'seguridad' | 'evidencia'>('mision');
  const [saving, setSaving] = useState(false);
  const [sessionId] = useState(() => editing?.id ?? crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);

  const startD = fromLocalInput(start);
  const endD = fromLocalInput(end);
  const duration = startD && endD ? Math.round((endD.getTime() - startD.getTime()) / 1000) - pausedSeconds : 0;

  // Weather: only for a new flight, and only when the reading is this flight's.
  const fit = !editing && endD && telemetryData
    ? weatherFits({
        endIso: endD.toISOString(), flightLat: lat, flightLon: lon,
        readingLat: gpsLat, readingLon: gpsLon, isSample: !!telemetryData.isSample,
      })
    : { ok: false as const, reason: editing ? undefined : ('sample' as const) };
  const metar = useNearbyMetar(fit.ok ? lat : null, fit.ok ? lon : null);
  const nearest = metar.stations[0];

  const airLat = editing ? null : lat;
  const airLon = editing ? null : lon;
  const airspace = useAirspaceSummary(airLat, airLon);
  const airKey = airLat !== null && airLon !== null ? `${airLat.toFixed(3)},${airLon.toFixed(3)}` : '';
  const [airTimedOutKey, setAirTimedOutKey] = useState('');
  useEffect(() => {
    if (!airspace.loading || !airKey) return;
    const t = setTimeout(() => setAirTimedOutKey(airKey), AIR_WAIT_MS);
    return () => clearTimeout(t);
  }, [airspace.loading, airKey]);
  const airTimedOut = airspace.loading && airTimedOutKey === airKey;
  const airInput: AirspaceInput = airLat === null || airLon === null ? { kind: 'no-location' }
    : airspace.error || airTimedOut ? { kind: 'error' }
    : airspace.summary ? { kind: 'ready', verified: airspace.summary.verified, zones: airspace.summary.zones }
    : { kind: 'loading' };
  const airSnap = editing ? null : airspaceSnapshot(airInput, airspace.summary?.backup ?? null, new Date(), profile?.settings?.airspaceBufferKm ?? 0);
  const airChecking = !editing && airSnap === null;

  const activeDrones = drones.filter((d) => !d.retired || d.id === droneId);
  const chosenDrone = drones.find((d) => d.id === droneId);
  const canUpload = pilotState === 'live';

  const handleImport = async (files: FileList | null) => {
    if (!files?.length) return;
    setImporting(true);
    setImportMsg(null);
    try {
      const res = await importDroneFiles(files);
      if (!res) {
        setImportMsg(tr('No reconocí datos de vuelo en ese archivo. Prueba con .csv, .srt, .kml, .gpx o fotos .jpg.', 'No flight data found in that file. Try .csv, .srt, .kml, .gpx or .jpg photos.', 'Não reconheci dados de voo nesse arquivo. Tente .csv, .srt, .kml, .gpx ou fotos .jpg.'));
      } else {
        if (res.startedAt) {
          const sDate = new Date(res.startedAt);
          setStart(toLocalInput(sDate));
          if (res.endedAt) {
            setEnd(toLocalInput(new Date(res.endedAt)));
          } else {
            const curEnd = fromLocalInput(end);
            const diffSec = curEnd ? (curEnd.getTime() - sDate.getTime()) / 1000 : -1;
            if (diffSec <= 0 || diffSec > 12 * 3600) {
              setEnd(toLocalInput(new Date(sDate.getTime() + 15 * 60000)));
            }
          }
        } else if (res.endedAt) {
          setEnd(toLocalInput(new Date(res.endedAt)));
        }
        if (res.lat != null && res.lon != null) { setLat(res.lat); setLon(res.lon); }
        if (res.maxAltitudeFt != null) setAltitude(String(fromFt(res.maxAltitudeFt, unit)));
        if (res.batteryEndPct != null) setBatteryEnd(String(res.batteryEndPct));
        if (res.photosCount != null) setPhotosCount(String(res.photosCount));
        if (res.droneHint && !droneId) {
          const hint = res.droneHint.toLowerCase();
          const match = activeDrones.find((d) =>
            (d.model && hint.includes(d.model.toLowerCase())) ||
            (d.manufacturer && d.model && hint.includes(`${d.manufacturer} ${d.model}`.toLowerCase()))
          );
          if (match) setDroneId(match.id);
        }
        setImportedFrom(res.sourceLabel);
        setImportMsg(res.summary);
      }
    } catch {
      setImportMsg(tr('No se pudo leer el archivo del dron.', 'Could not read the drone file.', 'Não foi possível ler o arquivo do drone.'));
    }
    setImporting(false);
    if (importInput.current) importInput.current.value = '';
  };

  const parseIntOpt = (raw: string, label: string, max?: number): { ok: true; val: number | undefined } | { ok: false; err: string } => {
    if (!raw.trim()) return { ok: true, val: undefined };
    const n = Number(raw);
    if (!Number.isInteger(n)) {
      return { ok: false, err: tr(`${label} debe ser un número entero.`, `${label} must be a whole number.`, `${label} deve ser um número inteiro.`) };
    }
    if (n < 0 || (max != null && n > max)) {
      return {
        ok: false,
        err: max != null
          ? tr(`${label} debe estar entre 0 y ${max}.`, `${label} must be between 0 and ${max}.`, `${label} deve estar entre 0 e ${max}.`)
          : tr(`${label} no puede ser negativo.`, `${label} cannot be negative.`, `${label} não pode ser negativo.`),
      };
    }
    return { ok: true, val: n };
  };

  // Why it cannot be saved yet, next to the button and before it is pressed.
  const altBad = altitude.trim() !== '' && !(Number(altitude) >= 0);
  const endPct = batteryEnd.trim() === '' ? null : Number(batteryEnd);
  const blocker = !startD || !endD
    ? tr('Falta la hora de despegue y de aterrizaje (pestaña Misión).', 'Takeoff and landing times are missing (Mission tab).', 'Faltam a hora de decolagem e de pouso (aba Missão).')
    : altBad ? tr('La altura máxima no puede ser negativa (pestaña Vuelo).', 'Max altitude cannot be negative (Flight tab).', 'A altitude máxima não pode ser negativa (aba Voo).')
    : endPct !== null && !(endPct >= 0 && endPct <= 100) ? tr('La batería al aterrizar va de 0 a 100 % (pestaña Vuelo).', 'Landing battery goes from 0 to 100 % (Flight tab).', 'A bateria ao pousar vai de 0 a 100 % (aba Voo).')
    : airChecking ? tr('Revisando el espacio aéreo del lugar; tarda unos segundos…', 'Checking the airspace of this place; it takes a few seconds…', 'Verificando o espaço aéreo do local; leva alguns segundos…')
    : null;

  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!saving) return;
    const t = setTimeout(() => setSlow(true), 4000);
    return () => { clearTimeout(t); setSlow(false); };
  }, [saving]);

  const save = async (openReport = false) => {
    if (!startD || !endD) return;
    if (duration <= 0) { setError(tr('La hora de fin tiene que ser después de la de inicio.', 'End time must be after start time.', 'A hora de fim deve ser posterior à de início.')); return; }
    if (duration > 12 * 3600) { setError(tr('El vuelo dura más de 12 horas. Revisa las fechas.', 'Flight exceeds 12 hours. Check the dates.', 'O voo excede 12 horas. Verifique as datas.')); return; }

    const altN = altitude.trim() ? Number(altitude) : null;
    if (altN != null && (!Number.isFinite(altN) || altN < 0)) { setError(tr('La altura máxima debe ser un valor mayor o igual a 0.', 'Max altitude must be 0 or greater.', 'A altitude máxima deve ser maior ou igual a 0.')); return; }
    const batR = parseIntOpt(batteries, tr('Baterías usadas', 'Batteries used', 'Baterias usadas'));
    if (!batR.ok) { setError(batR.err); return; }
    const endPctR = parseIntOpt(batteryEnd, tr('Batería al aterrizar', 'Landing battery', 'Bateria ao pousar'), 100);
    if (!endPctR.ok) { setError(endPctR.err); return; }
    const fltCntR = parseIntOpt(flightsCount, tr('Cantidad de vuelos', 'Number of flights', 'Quantidade de voos'));
    if (!fltCntR.ok) { setError(fltCntR.err); return; }
    const phoCntR = parseIntOpt(photosCount, tr('Fotos tomadas', 'Photos taken', 'Fotos tiradas'));
    if (!phoCntR.ok) { setError(phoCntR.err); return; }
    const vidCntR = parseIntOpt(videosCount, tr('Videos grabados', 'Videos recorded', 'Vídeos gravados'));
    if (!vidCntR.ok) { setError(vidCntR.err); return; }
    const misMinR = parseIntOpt(missionMin, tr('Total en misión', 'Total mission', 'Total na missão'));
    if (!misMinR.ok) { setError(misMinR.err); return; }

    if (airChecking) return;

    setSaving(true);
    setError(null);
    const t = telemetryData;
    const air = editing ? null : airspaceSnapshot(airInput, airspace.summary?.backup ?? null, new Date(), profile?.settings?.airspaceBufferKm ?? 0);

    const arrivedD = arrivedAt ? fromLocalInput(arrivedAt) : null;
    const checklistD = checklistAt ? fromLocalInput(checklistAt) : null;
    const missionPayload: MissionData = {
      ...(orderedBy.trim() ? { orderedBy: orderedBy.trim() } : {}),
      ...(clientJob.trim() ? { company: clientJob.trim() } : {}),
      ...(contractNo.trim() ? { contractNumber: contractNo.trim() } : {}),
      ...(missionSummary.trim() ? { missionSummary: missionSummary.trim() } : {}),
      ...(flightMethod.trim() ? { flightMethod: flightMethod.trim() } : {}),
      ...(arrivedD ? { arrivedAt: arrivedD.toISOString() } : {}),
      ...(checklistD ? { checklistStartedAt: checklistD.toISOString() } : {}),
      ...(misMinR.val != null ? { missionMinutes: misMinR.val } : {}),
      ...(Object.keys(preChecks).length && (!editing || preTouched || existingMission?.preflightChecks) ? { preflightChecks: preChecks } : {}),
      ...(Object.keys(postChecks).length ? { postflightChecks: postChecks } : {}),
      ...(fltCntR.val != null ? { flightsCount: fltCntR.val } : {}),
      ...(phoCntR.val != null ? { photosCount: phoCntR.val } : {}),
      ...(vidCntR.val != null ? { videosCount: vidCntR.val } : {}),
      ...(evidencePhotos.length ? { evidencePhotos } : {}),
      ...(incidentPhotos.length ? { incidentPhotos } : {}),
      ...(missionRadiusM.trim() && Number.isFinite(Number(missionRadiusM)) && Number(missionRadiusM) > 0 ? { missionRadiusM: Math.round(Number(missionRadiusM)) } : {}),
      ...(pausedSeconds > 0 ? { pausedSeconds } : {}),
      riskEnvironment: riskEnv,
      riskCrowd,
      riskComplexity,
      riskLevel,
      ...(importedFrom ? { importedFrom } : {}),
    };

    const prevConditions = editing ? { ...editing.conditions } : null;
    if (prevConditions) delete prevConditions.mission;
    const baseConditions = prevConditions ?? {
          ...(air ? { airspace: air } : {}),
          ...(fit.ok && t ? {
            temp: t.temperature,
            wind: t.surfaceWind?.speedStr,
            gusts: t.maxGusts ?? undefined,
            precipMm: t.precipMm ?? undefined,
            clouds: t.clouds ?? undefined,
            kp: t.kpIndex ?? undefined,
            visibility: t.visibility ?? undefined,
            weatherSource: t.weatherSource ?? undefined,
            metarStation: nearest?.icaoId,
            metarRaw: nearest?.rawOb,
            metarKm: nearest?.distanceKm != null ? Math.round(nearest.distanceKm) : undefined,
          } : {}),
        };

    const input: NewSessionInput = {
      id: sessionId,
      started_at: startD.toISOString(),
      ended_at: endD.toISOString(),
      duration_seconds: duration,
      profile: editing?.profile ?? activeProfile,
      latitude: lat,
      longitude: lon,
      status: editing ? editing.status : fit.ok && t ? worseStatus(t.status, air?.level ?? 'CAUTION') : null,
      conditions: {
        ...baseConditions,
        ...(Object.keys(missionPayload).length ? { mission: missionPayload } : {}),
      },
      weather_attached: editing ? editing.weather_attached ?? true : fit.ok,
      drone_id: droneId || null,
      drone_label: chosenDrone ? droneLabel(chosenDrone) : editing?.drone_label ?? null,
      place_name: place.trim() || null,
      pilot_name: pilot.trim() || null,
      crew_role: role || null,
      operation_type: operation || null,
      max_altitude_ft: altN != null ? toFt(altN, unit) : null,
      batteries_used: batR.val ?? null,
      permit_number: permitNo.trim() || null,
      permit_authority: authority || null,
      incidents: incidents.trim() || null,
      observer_name: observer.trim() || null,
      client_job: clientJob.trim() || null,
      battery_end_pct: endPctR.val ?? null,
      // "Dron revisado" means every drone item, not any item of the list.
      preflight_done: editing && !preTouched ? editing.preflight_done ?? null : DRONE_CHECKS.every((id) => preChecks[id] === true),
      airspace_checked: editing && !preTouched ? editing.airspace_checked ?? null : preChecks.airspace === true,
      notes: notes.trim() || undefined,
    };
    try {
      if (pilot.trim()) localStorage.setItem(LAST_PILOT_KEY, pilot.trim());
      if (authority) localStorage.setItem(LAST_PERMIT_KEY, authority);
    } catch {}
    try {
      const row = editing ? await updateSession(editing, input) : await createSession(input);
      onSaved(row, openReport);
    } catch {
      setError(tr('No se pudo guardar el vuelo. Conserva este formulario abierto y vuelve a intentar.', 'The flight could not be saved. Keep this form open and try again.', 'Não foi possível salvar o voo. Mantenha este formulário aberto e tente novamente.'));
    } finally {
      setSaving(false);
    }
  };

  const fmtWind = (v: string | null | undefined) => {
    const n = parseFloat(v ?? '');
    return Number.isFinite(n) ? `${kt(n)} kt` : '–';
  };

  const preDone = countChecked(preChecks, PREFLIGHT_ITEMS);
  const postDone = countChecked(postChecks, POSTFLIGHT_ITEMS);

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={formTab}
        onChange={setFormTab}
        options={[
          { id: 'mision', label: tr('Misión', 'Mission', 'Missão') },
          { id: 'vuelo', label: tr('Vuelo', 'Flight', 'Voo') },
          { id: 'seguridad', label: tr('Seguridad', 'Safety', 'Segurança') },
          { id: 'evidencia', label: tr('Evidencia', 'Media', 'Evidência') },
        ]}
      />

      {formTab === 'mision' && (
        <>
          {/* Drone log / photo metadata importer */}
          <div className="rounded-2xl p-3.5 flex flex-col gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold" style={{ color: 'var(--z-text)' }}>{tr('Importar datos del dron', 'Import drone flight data', 'Importar dados do drone')}</p>
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
              {tr('Carga un log (.csv, .srt, .kml, .gpx) o fotos .jpg para rellenar horas, altura, GPS y conteo.', 'Upload a log (.csv, .srt, .kml, .gpx) or .jpg photos to auto-fill time, altitude, GPS & counts.', 'Envie um log (.csv, .srt, .kml, .gpx) ou fotos .jpg para preencher horas, altitude, GPS e contagem.')}
            </p>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={() => importInput.current?.click()}
            className="shrink-0 flex items-center gap-1.5 px-3 h-9 rounded-xl text-[12px] font-semibold text-white"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Upload className="w-3.5 h-3.5" /> {importing ? tr('Leyendo…', 'Reading…', 'Lendo…') : tr('Cargar', 'Upload', 'Enviar')}
          </button>
        </div>
        {importMsg && (
          <p className="text-[12px] px-2.5 py-1.5 rounded-xl" style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}>
            {importMsg}
          </p>
        )}
        <input
          ref={importInput}
          type="file"
          multiple
          accept=".csv,.srt,.kml,.gpx,.txt,image/*"
          className="hidden"
          onChange={(e) => handleImport(e.target.files)}
        />
      </div>

      {/* Flight order & contract */}
      <Group title={tr('Orden de vuelo y cliente', 'Flight order & client', 'Ordem de voo e cliente')}>
        <TextRow label={tr('Empresa / cliente', 'Company / client', 'Empresa / cliente')} value={clientJob} onChange={setClientJob} placeholder={tr('Nombre de la empresa o cliente', 'Company or client name', 'Nome da empresa ou cliente')} />
        <TextRow label={tr('Ordenado por', 'Ordered by', 'Solicitado por')} value={orderedBy} onChange={setOrderedBy} placeholder={tr('Persona que autorizó la misión', 'Person who authorized the mission', 'Pessoa que autorizou a missão')} />
        <TextRow label={tr('N.º de contrato', 'Contract #', 'N.º do contrato')} value={contractNo} onChange={setContractNo} placeholder={tr('Contrato u orden de servicio', 'Contract or work order', 'Contrato ou ordem de serviço')} />
        <SelectRow label={tr('Operación', 'Operation', 'Operação')} value={operation} onChange={setOperation}
          options={[{ value: '', label: tr('Elegir', 'Select', 'Escolher') }, ...optionsOf(OPERATION_TYPES, locale)]} />
      </Group>

      {/* Flight & mission times */}
      <Group title={tr('Tiempos de misión y vuelo', 'Mission & flight times', 'Tempos de missão e voo')} footer={duration > 0 ? `${tr('Tiempo de vuelo:', 'Flight time:', 'Tempo de voo:')} ${formatHours(duration)}` : undefined}>
        <TextRow label={tr('Llegada al sitio', 'Site arrival', 'Chegada ao local')} type="datetime-local" value={arrivedAt} onChange={setArrivedAt} />
        <TextRow label={tr('Inicio checklist', 'Checklist start', 'Início checklist')} type="datetime-local" value={checklistAt} onChange={setChecklistAt} />
        <TextRow label={tr('Despegue', 'Takeoff', 'Decolagem')} type="datetime-local" value={start} onChange={setStart} />
        <TextRow label={tr('Aterrizaje', 'Landing', 'Pouso')} type="datetime-local" value={end} onChange={setEnd} />
        <TextRow label={tr('Total en misión', 'Total mission', 'Total na missão')} hint="min" type="number" inputMode="numeric" value={missionMin} onChange={setMissionMin} placeholder={tr('Minutos invertidos', 'Minutes spent', 'Minutos gastos')} />
      </Group>

      {/* Where */}
      <Group title={tr('Dónde', 'Location', 'Onde')}>
        <TextRow label={tr('Lugar', 'Place', 'Local')} value={place} onChange={setPlace} placeholder={tr('Finca, ciudad o punto', 'Site, city or landmark', 'Fazenda, cidade ou ponto')} />
        <Row label={tr('Coordenadas', 'Coordinates', 'Coordenadas')}>
          <span className="flex-1 text-right text-[14px] font-data" style={{ color: lat != null ? 'var(--z-text)' : 'var(--z-muted)' }}>
            {lat != null && lon != null ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : tr('Sin posición', 'No position', 'Sem posição')}
          </span>
        </Row>
        <div className="flex gap-2 px-3.5 py-2.5 border-t" style={{ borderColor: 'var(--z-border)' }}>
          {gpsLat != null && gpsLon != null && (
            <button type="button" className="flex items-center gap-1 text-[14px]" style={{ color: 'var(--z-cyan)' }}
              onClick={() => { setLat(gpsLat); setLon(gpsLon); }}>
              <Crosshair className="w-4 h-4" /> {tr('Usar mi posición', 'Use my location', 'Usar minha posição')}
            </button>
          )}
          <button type="button" className="ml-auto text-[14px]" style={{ color: 'var(--z-cyan)' }}
            onClick={() => setShowMap((v) => !v)}
            disabled={lat == null && gpsLat == null}>
            {showMap ? tr('Ocultar mapa', 'Hide map', 'Ocultar mapa') : tr('Corregir en el mapa', 'Adjust on map', 'Ajustar no mapa')}
          </button>
        </div>
        {showMap && (lat ?? gpsLat) != null && (
          <>
            <PinPicker
              lat={(lat ?? gpsLat) as number}
              lon={(lon ?? gpsLon) as number}
              onPick={(a, b) => { setLat(a); setLon(b); }}
            />
            <p className="px-3.5 py-2 text-[11px]" style={{ color: 'var(--z-muted)' }}>{tr('Toca el mapa donde despegaste.', 'Tap the map where you took off.', 'Toque no mapa onde decolou.')}</p>
          </>
        )}
      </Group>

      {/* Aircraft & crew */}
      <Group title={tr('Aeronave y tripulación', 'Aircraft & crew', 'Aeronave e tripulação')} footer={drones.length === 0 ? tr('Agrega tus drones en Mis drones para elegirlos aquí.', 'Add your drones in My Drones to pick them here.', 'Adicione seus drones em Meus drones para escolher aqui.') : undefined}>
        <SelectRow
          label={tr('Dron', 'Drone', 'Drone')}
          value={droneId}
          onChange={setDroneId}
          options={[{ value: '', label: drones.length ? tr('Elegir', 'Select', 'Escolher') : tr('Sin drones', 'No drones', 'Sem drones') }, ...activeDrones.map((d) => ({ value: d.id, label: droneLabel(d) }))]}
        />
        <TextRow label={tr('Piloto', 'Pilot', 'Piloto')} value={pilot} onChange={setPilot} placeholder={tr('Nombre', 'Name', 'Nome')} />
        <SelectRow label={tr('Función', 'Role', 'Função')} value={role} onChange={setRole} options={optionsOf(CREW_ROLES, locale)} />
        <TextRow label={tr('Observador', 'Visual observer', 'Observador')} value={observer} onChange={setObserver} placeholder={tr('Si hubo', 'If any', 'Se houver')} />
      </Group>

        </>
      )}

      {formTab === 'vuelo' && (
        <>
      {/* Execution & media */}
      <Group title={tr('Ejecución y capturas', 'Execution & captures', 'Execução e capturas')}>
        <TextRow label={tr('Cantidad de vuelos', 'Number of flights', 'Quantidade de voos')} type="number" inputMode="numeric" value={flightsCount} onChange={setFlightsCount} />
        <TextRow label={tr('Altura máxima', 'Max altitude', 'Altitude máxima')} hint={unit === 'm' ? tr('metros', 'meters', 'metros') : tr('pies', 'feet', 'pés')} type="number" inputMode="numeric" value={altitude} onChange={setAltitude} />
        <TextRow label={tr('Baterías usadas', 'Batteries used', 'Baterias usadas')} type="number" inputMode="numeric" value={batteries} onChange={setBatteries} />
        <TextRow label={tr('Batería al aterrizar', 'Landing battery', 'Bateria ao pousar')} hint="%" type="number" inputMode="numeric" value={batteryEnd} onChange={setBatteryEnd} />
        <TextRow label={tr('Fotos tomadas', 'Photos taken', 'Fotos tiradas')} type="number" inputMode="numeric" value={photosCount} onChange={setPhotosCount} placeholder="0" />
        <TextRow label={tr('Videos grabados', 'Videos recorded', 'Vídeos gravados')} type="number" inputMode="numeric" value={videosCount} onChange={setVideosCount} placeholder="0" />
      </Group>

      {/* What & how */}
      <Group title={tr('Qué se hizo y cómo se voló', 'Mission scope & method', 'O que foi feito e como voou')}>
        <TextArea value={missionSummary} onChange={setMissionSummary} placeholder={tr('Qué se voló / objetivo de la misión (inspección, mapeo, audiovisual…)', 'What was flown / mission goal (inspection, mapping, video…)', 'O que foi voado / objetivo da missão (inspeção, mapeamento, vídeo…)')} />
        <TextRow label={tr('Cómo se voló', 'Flight method', 'Como voou')} value={flightMethod} onChange={setFlightMethod} placeholder={tr('Ej. VLOS manual, grilla automática, 60 m AGL', 'e.g. Manual VLOS, auto grid, 60 m AGL', 'Ex: VLOS manual, grade automática, 60 m AGL')} />
      </Group>

        </>
      )}

      {formTab === 'seguridad' && (
        <>
      {/* Pre-flight Risk Assessment Matrix & Mission Area Radius */}
      <Group
        title={`${tr('Matriz de riesgo y área de misión', 'Risk matrix & mission area', 'Matriz de risco e área da missão')} · ${riskLevel === 'ALTO' ? tr('RIESGO ALTO', 'HIGH RISK', 'RISCO ALTO') : riskLevel === 'MEDIO' ? tr('RIESGO MEDIO', 'MEDIUM RISK', 'RISCO MÉDIO') : tr('RIESGO BAJO', 'LOW RISK', 'RISCO BAIXO')}`}
        footer={tr('Se incluye automáticamente en el Reporte de Misión PDF.', 'Automatically included in your PDF Mission Report.', 'Incluído automaticamente no Relatório de Missão PDF.')}
      >
        <SelectRow
          label={tr('Entorno de operación', 'Operating environment', 'Ambiente de operação')}
          value={riskEnv}
          onChange={(v) => setRiskEnv((v || 'suburban') as 'rural' | 'suburban' | 'urban')}
          options={[
            { value: 'rural', label: tr('Rural / campo abierto', 'Rural / open area', 'Rural / campo aberto') },
            { value: 'suburban', label: tr('Suburbano / semi-poblado', 'Suburban / semi-populated', 'Suburbano / semi-povoado') },
            { value: 'urban', label: tr('Urbano / denso', 'Urban / dense', 'Urbano / denso') },
          ]}
        />
        <SelectRow
          label={tr('Personas en el área', 'People in area', 'Pessoas na área')}
          value={riskCrowd}
          onChange={(v) => setRiskCrowd((v || 'none') as 'none' | 'few' | 'crowd')}
          options={[
            { value: 'none', label: tr('Despejado (sin terceros)', 'Clear (no bystanders)', 'Livre (sem terceiros)') },
            { value: 'few', label: tr('Pocas personas aisladas', 'Few isolated people', 'Poucas pessoas isoladas') },
            { value: 'crowd', label: tr('Concentración / evento', 'Crowd / event', 'Aglomeração / evento') },
          ]}
        />
        <SelectRow
          label={tr('Complejidad de vuelo', 'Flight complexity', 'Complexidade do voo')}
          value={riskComplexity}
          onChange={(v) => setRiskComplexity((v || 'vlos') as 'vlos' | 'obstacles' | 'night')}
          options={[
            { value: 'vlos', label: tr('VLOS estándar diurno', 'Standard daytime VLOS', 'VLOS padrão diurno') },
            { value: 'obstacles', label: tr('Cerca de obstáculos / cables', 'Near obstacles / wires', 'Perto de obstáculos / fios') },
            { value: 'night', label: tr('Nocturno / baja visibilidad', 'Night / low visibility', 'Noturno / baixa visibilidade') },
          ]}
        />
        <TextRow
          label={tr('Radio del área de misión', 'Mission area radius', 'Raio da área da missão')}
          hint="m"
          type="number"
          inputMode="numeric"
          value={missionRadiusM}
          onChange={setMissionRadiusM}
          placeholder="150"
        />
      </Group>

      {/* Full Pre-flight Checklist */}
      <Group
        title={`${tr('Checklist pre-vuelo', 'Pre-flight checklist', 'Checklist pré-voo')} (${preDone}/${PREFLIGHT_ITEMS.length})`}
        footer={tr('Queda registrado en tu bitácora y en el Reporte de Misión PDF.', 'Saved in your logbook and PDF Mission Report.', 'Fica registrado no seu diário e no Relatório de Missão PDF.')}
      >
        <div className="flex justify-end px-3.5 py-2 border-b" style={{ borderColor: 'var(--z-border)' }}>
          <button
            type="button"
            onClick={() => { setPreTouched(true); setPreChecks(allMap(PREFLIGHT_ITEMS, preDone < PREFLIGHT_ITEMS.length)); }}
            className="flex items-center gap-1 text-[12px] font-semibold"
            style={{ color: 'var(--z-cyan)' }}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            {preDone < PREFLIGHT_ITEMS.length ? tr('Marcar todo pre-vuelo', 'Check all pre-flight', 'Marcar todo pré-voo') : tr('Desmarcar todo', 'Uncheck all', 'Desmarcar tudo')}
          </button>
        </div>
        {PREFLIGHT_ITEMS.map((it) => {
          const loc = localizeChecklistItem(it, locale);
          return (
            <CheckRow
              key={it.id}
              label={loc.label}
              hint={loc.hint}
              checked={preChecks[it.id] === true}
              onChange={(v) => { setPreTouched(true); setPreChecks((p) => ({ ...p, [it.id]: v })); }}
            />
          );
        })}
      </Group>

      {/* Full Post-flight Checklist */}
      <Group title={`${tr('Checklist post-vuelo', 'Post-flight checklist', 'Checklist pós-voo')} (${postDone}/${POSTFLIGHT_ITEMS.length})`}>
        <div className="flex justify-end px-3.5 py-2 border-b" style={{ borderColor: 'var(--z-border)' }}>
          <button
            type="button"
            onClick={() => setPostChecks(allMap(POSTFLIGHT_ITEMS, postDone < POSTFLIGHT_ITEMS.length))}
            className="flex items-center gap-1 text-[12px] font-semibold"
            style={{ color: 'var(--z-cyan)' }}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            {postDone < POSTFLIGHT_ITEMS.length ? tr('Marcar todo post-vuelo', 'Check all post-flight', 'Marcar todo pós-voo') : tr('Desmarcar todo', 'Uncheck all', 'Desmarcar tudo')}
          </button>
        </div>
        {POSTFLIGHT_ITEMS.map((it) => {
          const loc = localizeChecklistItem(it, locale);
          return (
            <CheckRow
              key={it.id}
              label={loc.label}
              hint={loc.hint}
              checked={postChecks[it.id] === true}
              onChange={(v) => setPostChecks((p) => ({ ...p, [it.id]: v }))}
            />
          );
        })}
      </Group>

      {/* Permit */}
      <Group title={tr('Permiso o autorización', 'Permit or authorization', 'Permissão ou autorização')}>
        <SelectRow label={tr('Autoridad', 'Authority', 'Autoridade')} value={authority} onChange={setAuthority}
          options={[{ value: '', label: tr('Ninguna', 'None', 'Nenhuma') }, ...AUTHORITIES.map((a) => ({ value: a, label: a }))]} />
        <TextRow label={tr('Número', 'Number', 'Número')} value={permitNo} onChange={setPermitNo} placeholder={tr('Si aplica', 'If applicable', 'Se aplicável')} />
      </Group>

      {/* Weather & airspace snapshots */}
      <Group title={tr('Clima del vuelo', 'Flight weather', 'Clima do voo')}>
        {editing ? (
          <WeatherLine icon={<CloudSun className="w-4 h-4" />} text={editing.weather_attached === false
            ? tr('Este vuelo se guardó sin clima.', 'This flight was saved without weather.', 'Este voo foi salvo sem clima.')
            : tr('Se conserva el clima guardado con el vuelo.', 'Weather saved with this flight is preserved.', 'O clima salvo com este voo é mantido.')} />
        ) : fit.ok && telemetryData ? (
          <>
            <WeatherLine icon={<CloudSun className="w-4 h-4" />} text={tr(
              `Se guarda solo: viento ${fmtWind(telemetryData.surfaceWind?.speedStr)}, ráfagas ${fmtWind(telemetryData.maxGusts)}, Kp ${telemetryData.kpIndex != null ? telemetryData.kpIndex.toFixed(1) : '–'}, visibilidad ${telemetryData.visibility ? `${telemetryData.visibility} km` : '–'}, ${Math.round(telemetryData.temperature)} °C.`,
              `Auto-attached: wind ${fmtWind(telemetryData.surfaceWind?.speedStr)}, gusts ${fmtWind(telemetryData.maxGusts)}, Kp ${telemetryData.kpIndex != null ? telemetryData.kpIndex.toFixed(1) : '–'}, visibility ${telemetryData.visibility ? `${telemetryData.visibility} km` : '–'}, ${Math.round(telemetryData.temperature)} °C.`,
              `Salvo automaticamente: vento ${fmtWind(telemetryData.surfaceWind?.speedStr)}, rajadas ${fmtWind(telemetryData.maxGusts)}, Kp ${telemetryData.kpIndex != null ? telemetryData.kpIndex.toFixed(1) : '–'}, visibilidade ${telemetryData.visibility ? `${telemetryData.visibility} km` : '–'}, ${Math.round(telemetryData.temperature)} °C.`
            )} />
            <WeatherLine icon={<CloudSun className="w-4 h-4" />} text={nearest
              ? tr(`METAR más cercano: ${nearest.icaoId}${nearest.distanceKm != null ? ` a ${Math.round(nearest.distanceKm)} km` : ''}.`, `Nearest METAR: ${nearest.icaoId}${nearest.distanceKm != null ? ` (${Math.round(nearest.distanceKm)} km away)` : ''}.`, `METAR mais próximo: ${nearest.icaoId}${nearest.distanceKm != null ? ` a ${Math.round(nearest.distanceKm)} km` : ''}.`)
              : metar.loading ? tr('Buscando el METAR más cercano…', 'Finding nearest METAR…', 'Buscando METAR mais próximo…') : tr('No hay un METAR cerca de este punto.', 'No METAR station near this point.', 'Sem estação METAR próxima.')} />
          </>
        ) : (
          <WeatherLine icon={<CloudOff className="w-4 h-4" />} text={
            fit.reason === 'old' ? tr(`No se guarda el clima: el vuelo terminó hace más de ${WEATHER_MAX_AGE_H} horas.`, `Weather not attached: flight ended more than ${WEATHER_MAX_AGE_H} hours ago.`, `Clima não anexado: o voo terminou há mais de ${WEATHER_MAX_AGE_H} horas.`)
            : fit.reason === 'far' ? tr(`No se guarda el clima: el lugar está a más de ${WEATHER_MAX_KM} km de la lectura actual.`, `Weather not attached: location is over ${WEATHER_MAX_KM} km from current reading.`, `Clima não anexado: o local está a mais de ${WEATHER_MAX_KM} km da leitura atual.`)
            : fit.reason === 'future' ? tr('No se guarda el clima: la hora de fin está en el futuro.', 'Weather not attached: end time is in the future.', 'Clima não anexado: a hora de término está no futuro.')
            : tr('No se guarda el clima: no hay una lectura real para este lugar.', 'Weather not attached: no live reading for this spot.', 'Clima não anexado: sem leitura ao vivo para este local.')} />
        )}
      </Group>

      <Group title={tr('Espacio aéreo del vuelo', 'Flight airspace', 'Espaço aéreo do voo')}>
        {editing ? (
          <WeatherLine icon={<ShieldAlert className="w-4 h-4" />} text={editing.conditions.airspace
            ? `${tr('Se conserva lo revisado al guardar:', 'Saved airspace check:', 'Verificação salva:')} ${localizeText(editing.conditions.airspace.short, locale)}.`
            : tr('Este vuelo se guardó sin revisar el espacio aéreo.', 'This flight was saved without an airspace check.', 'Este voo foi salvo sem verificação de espaço aéreo.')} />
        ) : airSnap ? (
          <WeatherLine icon={<ShieldAlert className="w-4 h-4" />} text={
            `${tr('Se guarda:', 'Saved:', 'Salvo:')} ${localizeText(airSnap.message || airSnap.short, locale).replace(/\.+$/, '')}.`
            + (fit.ok ? '' : tr(' Revisado ahora, no a la hora del vuelo.', ' Checked now, not at flight time.', ' Verificado agora, não na hora do voo.'))} />
        ) : (
          <WeatherLine icon={<ShieldAlert className="w-4 h-4" />} text={tr('Revisando el espacio aéreo en este punto…', 'Checking airspace at this point…', 'Verificando espaço aéreo neste ponto…')} />
        )}
      </Group>

        </>
      )}

      {formTab === 'evidencia' && (
        <>
      {/* Evidence photos */}
      <Group title={tr('Fotografías de evidencia de la misión', 'Mission evidence photos', 'Fotos de evidência da missão')} footer={canUpload ? tr('Se incluyen en el Reporte de Misión PDF.', 'Included in the PDF Mission Report.', 'Incluídas no Relatório de Missão PDF.') : tr('Inicia sesión con tu cuenta para adjuntar fotos en la nube.', 'Sign in to attach cloud photos.', 'Faça login para anexar fotos na nuvem.')}>
        <PhotoStrip folder="missions" max={6} label={tr('Evidencia', 'Evidence', 'Evidência')} paths={evidencePhotos} onChange={setEvidencePhotos} disabled={!canUpload} />
      </Group>

      {/* Incidents & incident photos */}
      <Group title={tr('Incidentes o accidentes', 'Incidents or accidents', 'Incidentes ou acidentes')} footer={tr('Cualquier pérdida de enlace, aterrizaje forzoso, daño o novedad.', 'Any signal loss, hard landing, damage or issue.', 'Qualquer perda de sinal, pouso forçado, dano ou ocorrência.')}>
        <TextArea value={incidents} onChange={setIncidents} placeholder={tr('Sin incidentes', 'No incidents', 'Sem incidentes')} />
        <PhotoStrip folder="missions" max={4} label={tr('Foto incidente', 'Incident photo', 'Foto incidente')} paths={incidentPhotos} onChange={setIncidentPhotos} disabled={!canUpload} />
      </Group>

      <Group title={tr('Notas adicionales', 'Additional notes', 'Notas adicionais')}>
        <TextArea value={notes} onChange={setNotes} placeholder={tr('Observaciones generales', 'General remarks', 'Observações gerais')} />
      </Group>
        </>
      )}

      {error && <Note tone="error">{error}</Note>}
      {blocker && <Note tone="warn">{blocker}</Note>}
      {slow && <Note>{tr('La nube está tardando. Si no responde, el vuelo queda en este equipo y se sube después, sin duplicarse.', 'The cloud is slow. If it does not answer, the flight stays on this device and is uploaded later, without duplicates.', 'A nuvem está demorando. Se não responder, o voo fica neste aparelho e é enviado depois, sem duplicar.')}</Note>}
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Button tone="plain" onClick={onCancel} disabled={saving}>{tr('Cancelar', 'Cancel', 'Cancelar')}</Button>
          <div className="flex-1">
            <Button full onClick={() => save(false)} disabled={saving || blocker !== null}>
              {saving ? tr('Guardando…', 'Saving…', 'Salvando…') : editing ? tr('Guardar cambios', 'Save changes', 'Salvar alterações') : tr('Guardar misión', 'Save mission', 'Salvar missão')}
            </Button>
          </div>
        </div>
        <Button full tone="plain" onClick={() => save(true)} disabled={saving || blocker !== null}>
          <FileText className="w-4 h-4" /> {tr('Guardar y abrir Reporte de Misión (PDF)', 'Save & open Mission Report (PDF)', 'Salvar e abrir Relatório de Missão (PDF)')}
        </Button>
      </div>
    </div>
  );
}

function WeatherLine({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex gap-2.5 px-3.5 py-3 border-b last:border-b-0 text-[13px] leading-snug" style={{ borderColor: 'var(--z-border)', color: 'var(--z-text)' }}>
      <span className="shrink-0 mt-0.5" style={{ color: 'var(--z-muted)' }}>{icon}</span>
      <span>{text}</span>
    </div>
  );
}

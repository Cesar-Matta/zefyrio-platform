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
import PhotoStrip from '@/components/profile/PhotoStrip';
import { kt } from '@/lib/units';
import {
  weatherFits, toLocalInput, fromLocalInput, toFt, fromFt,
  OPERATION_TYPES, CREW_ROLES, AUTHORITIES, WEATHER_MAX_AGE_H, WEATHER_MAX_KM,
} from '@/lib/flightForm';
import { formatHours } from '@/lib/flightTotals';
import { PREFLIGHT_ITEMS, POSTFLIGHT_ITEMS, DRONE_CHECKS, countChecked, type MissionData } from '@/lib/mission';
import { importDroneFiles } from '@/lib/droneImport';

const PinPicker = dynamic(() => import('./LogMaps').then((m) => m.PinPicker), { ssr: false });

export interface ActiveMissionTimer {
  arrivedAt: number;
  checklistStartedAt: number | null;
  flightStartedAt: number | null;
  /** When "Terminar" was tapped, so the post-flight checklist doesn't count as flight time. */
  landedAt?: number | null;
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
  const { telemetryData, activeProfile } = useStore();
  const { drones, profile, state: pilotState } = usePilotData();
  const unit = profile?.settings?.altitudeUnit ?? 'ft';
  const now = useMemo(() => new Date(), []);
  const existingMission = editing?.conditions?.mission;

  const gpsLat = telemetryData?.gps?.lat ?? null;
  const gpsLon = telemetryData?.gps?.lon ?? null;

  const timerFlightStart = missionTimer?.flightStartedAt ?? missionTimer?.arrivedAt ?? null;
  const [start, setStart] = useState(() => toLocalInput(
    editing ? new Date(editing.started_at) : timerFlightStart ? new Date(timerFlightStart) : new Date(now.getTime() - 20 * 60000),
  ));
  const [end, setEnd] = useState(() => {
    if (editing?.ended_at) return toLocalInput(new Date(editing.ended_at));
    const landed = missionTimer?.landedAt ? new Date(missionTimer.landedAt) : now;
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startD = fromLocalInput(start);
  const endD = fromLocalInput(end);
  const duration = startD && endD ? Math.round((endD.getTime() - startD.getTime()) / 1000) : 0;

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
  const airSnap = editing ? null : airspaceSnapshot(airInput, airspace.summary?.backup ?? null);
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
        setImportMsg('No reconocí datos de vuelo en ese archivo. Prueba con .csv, .srt, .kml, .gpx o fotos .jpg.');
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
      setImportMsg('No se pudo leer el archivo del dron.');
    }
    setImporting(false);
    if (importInput.current) importInput.current.value = '';
  };

  const parseIntOpt = (raw: string, label: string, max?: number): { ok: true; val: number | undefined } | { ok: false; err: string } => {
    if (!raw.trim()) return { ok: true, val: undefined };
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0 || (max != null && n > max)) {
      return { ok: false, err: `${label} no es un número entero válido.` };
    }
    return { ok: true, val: n };
  };

  const save = async (openReport = false) => {
    if (!startD || !endD) { setError('Revisa la hora de inicio y de fin.'); return; }
    if (duration <= 0) { setError('La hora de fin tiene que ser después de la de inicio.'); return; }
    if (duration > 12 * 3600) { setError('El vuelo dura más de 12 horas. Revisa las fechas.'); return; }

    const altN = altitude.trim() ? Number(altitude) : null;
    if (altN != null && (!Number.isFinite(altN) || altN < 0)) { setError('La altura máxima no es un número válido.'); return; }
    const batR = parseIntOpt(batteries, 'Las baterías usadas');
    if (!batR.ok) { setError(batR.err); return; }
    const endPctR = parseIntOpt(batteryEnd, 'La batería al aterrizar', 100);
    if (!endPctR.ok) { setError(endPctR.err); return; }
    const fltCntR = parseIntOpt(flightsCount, 'El número de vuelos');
    if (!fltCntR.ok) { setError(fltCntR.err); return; }
    const phoCntR = parseIntOpt(photosCount, 'El número de fotos');
    if (!phoCntR.ok) { setError(phoCntR.err); return; }
    const vidCntR = parseIntOpt(videosCount, 'El número de videos');
    if (!vidCntR.ok) { setError(vidCntR.err); return; }
    const misMinR = parseIntOpt(missionMin, 'El tiempo total de misión');
    if (!misMinR.ok) { setError(misMinR.err); return; }

    if (airChecking) { setError('Espera a que termine la revisión del espacio aéreo.'); return; }

    setSaving(true);
    setError(null);
    const t = telemetryData;
    const air = editing ? null : airspaceSnapshot(airInput, airspace.summary?.backup ?? null);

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
    const row = editing ? await updateSession(editing, input) : await createSession(input);
    setSaving(false);
    onSaved(row, openReport);
  };

  const fmtWind = (v: string | null | undefined) => {
    const n = parseFloat(v ?? '');
    return Number.isFinite(n) ? `${kt(n)} kt` : '–';
  };

  const preDone = countChecked(preChecks, PREFLIGHT_ITEMS);
  const postDone = countChecked(postChecks, POSTFLIGHT_ITEMS);

  return (
    <div className="flex flex-col gap-4">
      {/* Drone log / photo metadata importer */}
      <div className="rounded-2xl p-3.5 flex flex-col gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold" style={{ color: 'var(--z-text)' }}>Importar datos del dron</p>
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
              Carga un log (.csv, .srt, .kml, .gpx) o fotos .jpg para rellenar horas, altura, GPS y conteo.
            </p>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={() => importInput.current?.click()}
            className="shrink-0 flex items-center gap-1.5 px-3 h-9 rounded-xl text-[12px] font-semibold text-white"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Upload className="w-3.5 h-3.5" /> {importing ? 'Leyendo…' : 'Cargar'}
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
      <Group title="Orden de vuelo y cliente">
        <TextRow label="Empresa / cliente" value={clientJob} onChange={setClientJob} placeholder="Nombre de la empresa o cliente" />
        <TextRow label="Ordenado por" value={orderedBy} onChange={setOrderedBy} placeholder="Persona que autorizó la misión" />
        <TextRow label="N.º de contrato" value={contractNo} onChange={setContractNo} placeholder="Contrato u orden de servicio" />
        <SelectRow label="Operación" value={operation} onChange={setOperation}
          options={[{ value: '', label: 'Elegir' }, ...OPERATION_TYPES.map((o) => ({ value: o.value, label: o.label }))]} />
      </Group>

      {/* Flight & mission times */}
      <Group title="Tiempos de misión y vuelo" footer={duration > 0 ? `Tiempo de vuelo: ${formatHours(duration)}` : undefined}>
        <TextRow label="Llegada al sitio" type="datetime-local" value={arrivedAt} onChange={setArrivedAt} />
        <TextRow label="Inicio checklist" type="datetime-local" value={checklistAt} onChange={setChecklistAt} />
        <TextRow label="Despegue" type="datetime-local" value={start} onChange={setStart} />
        <TextRow label="Aterrizaje" type="datetime-local" value={end} onChange={setEnd} />
        <TextRow label="Total en misión" hint="min" type="number" inputMode="numeric" value={missionMin} onChange={setMissionMin} placeholder="Minutos invertidos" />
      </Group>

      {/* Where */}
      <Group title="Dónde">
        <TextRow label="Lugar" value={place} onChange={setPlace} placeholder="Finca, ciudad o punto" />
        <Row label="Coordenadas">
          <span className="flex-1 text-right text-[14px] font-data" style={{ color: lat != null ? 'var(--z-text)' : 'var(--z-muted)' }}>
            {lat != null && lon != null ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : 'Sin posición'}
          </span>
        </Row>
        <div className="flex gap-2 px-3.5 py-2.5 border-t" style={{ borderColor: 'var(--z-border)' }}>
          {gpsLat != null && gpsLon != null && (
            <button type="button" className="flex items-center gap-1 text-[14px]" style={{ color: 'var(--z-cyan)' }}
              onClick={() => { setLat(gpsLat); setLon(gpsLon); }}>
              <Crosshair className="w-4 h-4" /> Usar mi posición
            </button>
          )}
          <button type="button" className="ml-auto text-[14px]" style={{ color: 'var(--z-cyan)' }}
            onClick={() => setShowMap((v) => !v)}
            disabled={lat == null && gpsLat == null}>
            {showMap ? 'Ocultar mapa' : 'Corregir en el mapa'}
          </button>
        </div>
        {showMap && (lat ?? gpsLat) != null && (
          <>
            <PinPicker
              lat={(lat ?? gpsLat) as number}
              lon={(lon ?? gpsLon) as number}
              onPick={(a, b) => { setLat(a); setLon(b); }}
            />
            <p className="px-3.5 py-2 text-[11px]" style={{ color: 'var(--z-muted)' }}>Toca el mapa donde despegaste.</p>
          </>
        )}
      </Group>

      {/* Aircraft & crew */}
      <Group title="Aeronave y tripulación" footer={drones.length === 0 ? 'Agrega tus drones en Mis drones para elegirlos aquí.' : undefined}>
        <SelectRow
          label="Dron"
          value={droneId}
          onChange={setDroneId}
          options={[{ value: '', label: drones.length ? 'Elegir' : 'Sin drones' }, ...activeDrones.map((d) => ({ value: d.id, label: droneLabel(d) }))]}
        />
        <TextRow label="Piloto" value={pilot} onChange={setPilot} placeholder="Nombre" />
        <SelectRow label="Función" value={role} onChange={setRole} options={CREW_ROLES.map((r) => ({ value: r.value, label: r.label }))} />
        <TextRow label="Observador" value={observer} onChange={setObserver} placeholder="Si hubo" />
      </Group>

      {/* Execution & media */}
      <Group title="Ejecución y capturas">
        <TextRow label="Cantidad de vuelos" type="number" inputMode="numeric" value={flightsCount} onChange={setFlightsCount} />
        <TextRow label="Altura máxima" hint={unit === 'm' ? 'metros' : 'pies'} type="number" inputMode="numeric" value={altitude} onChange={setAltitude} />
        <TextRow label="Baterías usadas" type="number" inputMode="numeric" value={batteries} onChange={setBatteries} />
        <TextRow label="Batería al aterrizar" hint="%" type="number" inputMode="numeric" value={batteryEnd} onChange={setBatteryEnd} />
        <TextRow label="Fotos tomadas" type="number" inputMode="numeric" value={photosCount} onChange={setPhotosCount} placeholder="0" />
        <TextRow label="Videos grabados" type="number" inputMode="numeric" value={videosCount} onChange={setVideosCount} placeholder="0" />
      </Group>

      {/* What & how */}
      <Group title="Qué se hizo y cómo se voló">
        <TextArea value={missionSummary} onChange={setMissionSummary} placeholder="Qué se voló / objetivo de la misión (inspección, mapeo, audiovisual…)" />
        <TextRow label="Cómo se voló" value={flightMethod} onChange={setFlightMethod} placeholder="Ej. VLOS manual, grilla automática, 60 m AGL" />
      </Group>

      {/* Full Pre-flight Checklist */}
      <Group
        title={`Checklist pre-vuelo (${preDone}/${PREFLIGHT_ITEMS.length})`}
        footer="Queda registrado en tu bitácora y en el Reporte de Misión PDF."
      >
        <div className="flex justify-end px-3.5 py-2 border-b" style={{ borderColor: 'var(--z-border)' }}>
          <button
            type="button"
            onClick={() => { setPreTouched(true); setPreChecks(allMap(PREFLIGHT_ITEMS, preDone < PREFLIGHT_ITEMS.length)); }}
            className="flex items-center gap-1 text-[12px] font-semibold"
            style={{ color: 'var(--z-cyan)' }}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            {preDone < PREFLIGHT_ITEMS.length ? 'Marcar todo pre-vuelo' : 'Desmarcar todo'}
          </button>
        </div>
        {PREFLIGHT_ITEMS.map((it) => (
          <CheckRow
            key={it.id}
            label={it.label}
            hint={it.hint}
            checked={preChecks[it.id] === true}
            onChange={(v) => { setPreTouched(true); setPreChecks((p) => ({ ...p, [it.id]: v })); }}
          />
        ))}
      </Group>

      {/* Full Post-flight Checklist */}
      <Group title={`Checklist post-vuelo (${postDone}/${POSTFLIGHT_ITEMS.length})`}>
        <div className="flex justify-end px-3.5 py-2 border-b" style={{ borderColor: 'var(--z-border)' }}>
          <button
            type="button"
            onClick={() => setPostChecks(allMap(POSTFLIGHT_ITEMS, postDone < POSTFLIGHT_ITEMS.length))}
            className="flex items-center gap-1 text-[12px] font-semibold"
            style={{ color: 'var(--z-cyan)' }}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            {postDone < POSTFLIGHT_ITEMS.length ? 'Marcar todo post-vuelo' : 'Desmarcar todo'}
          </button>
        </div>
        {POSTFLIGHT_ITEMS.map((it) => (
          <CheckRow
            key={it.id}
            label={it.label}
            hint={it.hint}
            checked={postChecks[it.id] === true}
            onChange={(v) => setPostChecks((p) => ({ ...p, [it.id]: v }))}
          />
        ))}
      </Group>

      {/* Permit */}
      <Group title="Permiso o autorización">
        <SelectRow label="Autoridad" value={authority} onChange={setAuthority}
          options={[{ value: '', label: 'Ninguna' }, ...AUTHORITIES.map((a) => ({ value: a, label: a }))]} />
        <TextRow label="Número" value={permitNo} onChange={setPermitNo} placeholder="Si aplica" />
      </Group>

      {/* Weather & airspace snapshots */}
      <Group title="Clima del vuelo">
        {editing ? (
          <WeatherLine icon={<CloudSun className="w-4 h-4" />} text={editing.weather_attached === false
            ? 'Este vuelo se guardó sin clima.'
            : 'Se conserva el clima guardado con el vuelo.'} />
        ) : fit.ok && telemetryData ? (
          <>
            <WeatherLine icon={<CloudSun className="w-4 h-4" />} text={`Se guarda solo: viento ${fmtWind(telemetryData.surfaceWind?.speedStr)}, ráfagas ${fmtWind(telemetryData.maxGusts)}, Kp ${telemetryData.kpIndex != null ? telemetryData.kpIndex.toFixed(1) : '–'}, visibilidad ${telemetryData.visibility ? `${telemetryData.visibility} km` : '–'}, ${Math.round(telemetryData.temperature)} °C.`} />
            <WeatherLine icon={<CloudSun className="w-4 h-4" />} text={nearest ? `METAR más cercano: ${nearest.icaoId}${nearest.distanceKm != null ? ` a ${Math.round(nearest.distanceKm)} km` : ''}.` : metar.loading ? 'Buscando el METAR más cercano…' : 'No hay un METAR cerca de este punto.'} />
          </>
        ) : (
          <WeatherLine icon={<CloudOff className="w-4 h-4" />} text={
            fit.reason === 'old' ? `No se guarda el clima: el vuelo terminó hace más de ${WEATHER_MAX_AGE_H} horas y la app no inventa el clima de otro momento.`
            : fit.reason === 'far' ? `No se guarda el clima: el lugar está a más de ${WEATHER_MAX_KM} km de la lectura actual.`
            : fit.reason === 'future' ? 'No se guarda el clima: la hora de fin está en el futuro.'
            : 'No se guarda el clima: no hay una lectura real para este lugar.'} />
        )}
      </Group>

      <Group title="Espacio aéreo del vuelo">
        {editing ? (
          <WeatherLine icon={<ShieldAlert className="w-4 h-4" />} text={editing.conditions.airspace
            ? `Se conserva lo revisado al guardar: ${editing.conditions.airspace.short}.`
            : 'Este vuelo se guardó sin revisar el espacio aéreo.'} />
        ) : airSnap ? (
          <WeatherLine icon={<ShieldAlert className="w-4 h-4" />} text={
            `Se guarda: ${airSnap.message || airSnap.short}.`
            + (fit.ok ? '' : ' Revisado ahora, no a la hora del vuelo.')} />
        ) : (
          <WeatherLine icon={<ShieldAlert className="w-4 h-4" />} text="Revisando el espacio aéreo en este punto…" />
        )}
      </Group>

      {/* Evidence photos */}
      <Group title="Fotografías de evidencia de la misión" footer={canUpload ? 'Se incluyen en el Reporte de Misión PDF.' : 'Inicia sesión con tu cuenta para adjuntar fotos en la nube.'}>
        <PhotoStrip folder="missions" max={6} label="Evidencia" paths={evidencePhotos} onChange={setEvidencePhotos} disabled={!canUpload} />
      </Group>

      {/* Incidents & incident photos */}
      <Group title="Incidentes o accidentes" footer="Cualquier pérdida de enlace, aterrizaje forzoso, daño o novedad.">
        <TextArea value={incidents} onChange={setIncidents} placeholder="Sin incidentes" />
        <PhotoStrip folder="missions" max={4} label="Foto incidente" paths={incidentPhotos} onChange={setIncidentPhotos} disabled={!canUpload} />
      </Group>

      <Group title="Notas adicionales">
        <TextArea value={notes} onChange={setNotes} placeholder="Observaciones generales" />
      </Group>

      {error && <Note tone="error">{error}</Note>}
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Button tone="plain" onClick={onCancel} disabled={saving}>Cancelar</Button>
          <div className="flex-1">
            <Button full onClick={() => save(false)} disabled={saving || airChecking}>
              {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar misión'}
            </Button>
          </div>
        </div>
        <Button full tone="plain" onClick={() => save(true)} disabled={saving || airChecking}>
          <FileText className="w-4 h-4" /> Guardar y abrir Reporte de Misión (PDF)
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

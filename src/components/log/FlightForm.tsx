"use client";
// The form a drone pilot fills in for each flight. The place comes from the GPS
// and can be moved on the map; the weather of that moment is attached by the
// app only when it really is that flight's weather.

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Crosshair, CloudSun, CloudOff, ShieldAlert } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { createSession, updateSession, type FlightSessionRow, type NewSessionInput } from '@/lib/api/sessions';
import { droneLabel } from '@/lib/api/pilot';
import { usePilotData } from '@/components/profile/usePilotData';
import { useNearbyMetar, useAirspaceSummary } from '@/components/vuelo/useNearby';
import { airspaceSnapshot, worseStatus, type AirspaceInput } from '@/lib/airspaceDecision';
import { Group, TextRow, SelectRow, TextArea, Button, Note, Row, CheckRow } from '@/components/ui/Form';
import { kt } from '@/lib/units';
import {
  weatherFits, toLocalInput, fromLocalInput, toFt, fromFt,
  OPERATION_TYPES, CREW_ROLES, AUTHORITIES, WEATHER_MAX_AGE_H, WEATHER_MAX_KM,
} from '@/lib/flightForm';
import { formatHours } from '@/lib/flightTotals';

const PinPicker = dynamic(() => import('./LogMaps').then((m) => m.PinPicker), { ssr: false });

export interface FlightFormProps {
  /** A saved flight to change, or null for a new one. */
  editing: FlightSessionRow | null;
  /** Start time from the running timer, for a new flight. */
  timerStart?: number | null;
  onSaved: (row: FlightSessionRow) => void;
  onCancel: () => void;
}

const LAST_PILOT_KEY = 'zefyrio_last_pilot';
const AIR_WAIT_MS = 8000;
const LAST_PERMIT_KEY = 'zefyrio_last_permit';

function readLast(key: string): string {
  if (typeof window === 'undefined') return '';
  try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
}

export default function FlightForm({ editing, timerStart, onSaved, onCancel }: FlightFormProps) {
  const { telemetryData, activeProfile } = useStore();
  const { drones, profile } = usePilotData();
  const unit = profile?.settings?.altitudeUnit ?? 'ft';
  const now = useMemo(() => new Date(), []);

  const gpsLat = telemetryData?.gps?.lat ?? null;
  const gpsLon = telemetryData?.gps?.lon ?? null;

  const [start, setStart] = useState(() => toLocalInput(
    editing ? new Date(editing.started_at) : timerStart ? new Date(timerStart) : new Date(now.getTime() - 20 * 60000),
  ));
  const [end, setEnd] = useState(() => toLocalInput(editing?.ended_at ? new Date(editing.ended_at) : now));
  const [place, setPlace] = useState(editing?.place_name ?? (telemetryData && !telemetryData.isSample ? telemetryData.locationName ?? '' : ''));
  const [lat, setLat] = useState<number | null>(editing ? editing.latitude : gpsLat);
  const [lon, setLon] = useState<number | null>(editing ? editing.longitude : gpsLon);
  const [droneId, setDroneId] = useState(editing?.drone_id ?? profile?.settings?.defaultDroneId ?? drones.find((d) => !d.retired)?.id ?? '');
  const [pilot, setPilot] = useState(editing?.pilot_name ?? (readLast(LAST_PILOT_KEY) || profile?.full_name || ''));
  const [role, setRole] = useState(editing?.crew_role ?? 'piloto');
  const [operation, setOperation] = useState(editing?.operation_type ?? profile?.settings?.defaultOperation ?? '');
  const [altitude, setAltitude] = useState(editing?.max_altitude_ft != null ? String(fromFt(editing.max_altitude_ft, unit)) : '');
  const [batteries, setBatteries] = useState(editing?.batteries_used != null ? String(editing.batteries_used) : '');
  const [permitNo, setPermitNo] = useState(editing?.permit_number ?? '');
  const [authority, setAuthority] = useState(editing?.permit_authority ?? (readLast(LAST_PERMIT_KEY) || ''));
  const [incidents, setIncidents] = useState(editing?.incidents ?? '');
  const [observer, setObserver] = useState(editing?.observer_name ?? '');
  const [clientJob, setClientJob] = useState(editing?.client_job ?? '');
  const [batteryEnd, setBatteryEnd] = useState(editing?.battery_end_pct != null ? String(editing.battery_end_pct) : '');
  // null = not recorded (flights saved before these checks existed); a new
  // flight starts at false.
  const [preflight, setPreflight] = useState<boolean | null>(editing ? editing.preflight_done ?? null : false);
  const [airChecked, setAirChecked] = useState<boolean | null>(editing ? editing.airspace_checked ?? null : false);
  const [notes, setNotes] = useState(editing?.notes ?? '');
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

  // Airspace at the flight's spot. Zones don't depend on the hour, so it is
  // saved even for a flight entered later, marked with when it was checked.
  const airLat = editing ? null : lat;
  const airLon = editing ? null : lon;
  const airspace = useAirspaceSummary(airLat, airLon);
  // With a weak signal in the field the check must not block saving: after
  // AIR_WAIT_MS the flight is saved with the airspace "sin verificar".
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

  const save = async () => {
    if (!startD || !endD) { setError('Revisa la hora de inicio y de fin.'); return; }
    if (duration <= 0) { setError('La hora de fin tiene que ser después de la de inicio.'); return; }
    if (duration > 12 * 3600) { setError('El vuelo dura más de 12 horas. Revisa las fechas.'); return; }
    const altN = altitude.trim() ? Number(altitude) : null;
    if (altN != null && (!Number.isFinite(altN) || altN < 0)) { setError('La altura máxima no es un número válido.'); return; }
    const batN = batteries.trim() ? Number(batteries) : null;
    if (batN != null && (!Number.isInteger(batN) || batN < 0)) { setError('Las baterías tienen que ser un número entero.'); return; }
    const endPct = batteryEnd.trim() ? Number(batteryEnd) : null;
    if (endPct != null && (!Number.isInteger(endPct) || endPct < 0 || endPct > 100)) { setError('La batería al aterrizar va de 0 a 100 %.'); return; }

    if (airChecking) { setError('Espera a que termine la revisión del espacio aéreo.'); return; }

    setSaving(true);
    setError(null);
    const t = telemetryData;
    // Re-stamp at save time so checkedAt is when the pilot saved, not the last render.
    const air = editing ? null : airspaceSnapshot(airInput, airspace.summary?.backup ?? null);
    const input: NewSessionInput = {
      started_at: startD.toISOString(),
      ended_at: endD.toISOString(),
      duration_seconds: duration,
      profile: editing?.profile ?? activeProfile,
      latitude: lat,
      longitude: lon,
      // Same rule as the Vuelo panel: the worse of the weather and the airspace.
      status: editing ? editing.status : fit.ok && t ? worseStatus(t.status, air?.level ?? 'CAUTION') : null,
      conditions: editing ? editing.conditions : {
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
      },
      weather_attached: editing ? editing.weather_attached ?? true : fit.ok,
      drone_id: droneId || null,
      drone_label: chosenDrone ? droneLabel(chosenDrone) : editing?.drone_label ?? null,
      place_name: place.trim() || null,
      pilot_name: pilot.trim() || null,
      crew_role: role || null,
      operation_type: operation || null,
      max_altitude_ft: altN != null ? toFt(altN, unit) : null,
      batteries_used: batN,
      permit_number: permitNo.trim() || null,
      permit_authority: authority || null,
      incidents: incidents.trim() || null,
      observer_name: observer.trim() || null,
      client_job: clientJob.trim() || null,
      battery_end_pct: endPct,
      preflight_done: preflight,
      airspace_checked: airChecked,
      notes: notes.trim() || undefined,
    };
    try {
      if (pilot.trim()) localStorage.setItem(LAST_PILOT_KEY, pilot.trim());
      if (authority) localStorage.setItem(LAST_PERMIT_KEY, authority);
    } catch {}
    const row = editing ? await updateSession(editing, input) : await createSession(input);
    setSaving(false);
    onSaved(row);
  };

  const fmtWind = (v: string | null | undefined) => {
    const n = parseFloat(v ?? '');
    return Number.isFinite(n) ? `${kt(n)} kt` : '–';
  };

  return (
    <div className="flex flex-col gap-4">
      <Group title="Cuándo" footer={duration > 0 ? `Duración: ${formatHours(duration)}` : undefined}>
        <TextRow label="Inicio" type="datetime-local" value={start} onChange={setStart} />
        <TextRow label="Fin" type="datetime-local" value={end} onChange={setEnd} />
      </Group>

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

      <Group title="Operación">
        <SelectRow label="Tipo" value={operation} onChange={setOperation}
          options={[{ value: '', label: 'Elegir' }, ...OPERATION_TYPES.map((o) => ({ value: o.value, label: o.label }))]} />
        <TextRow label="Altura máxima" hint={unit === 'm' ? 'metros' : 'pies'} type="number" inputMode="numeric" value={altitude} onChange={setAltitude} />
        <TextRow label="Baterías usadas" type="number" inputMode="numeric" value={batteries} onChange={setBatteries} />
        <TextRow label="Batería al aterrizar" hint="%" type="number" inputMode="numeric" value={batteryEnd} onChange={setBatteryEnd} />
        <TextRow label="Cliente o trabajo" value={clientJob} onChange={setClientJob} placeholder="Si aplica" />
      </Group>

      <Group title="Antes de volar" footer="Marca lo que revisaste antes de despegar. Queda en la bitácora.">
        <CheckRow label="Revisé el dron" hint="Hélices, baterías, firmware y brújula" checked={preflight === true} onChange={setPreflight} />
        <CheckRow label="Revisé zonas y avisos" hint="Espacio aéreo y NOTAM del lugar" checked={airChecked === true} onChange={setAirChecked} />
      </Group>

      <Group title="Permiso o autorización">
        <SelectRow label="Autoridad" value={authority} onChange={setAuthority}
          options={[{ value: '', label: 'Ninguna' }, ...AUTHORITIES.map((a) => ({ value: a, label: a }))]} />
        <TextRow label="Número" value={permitNo} onChange={setPermitNo} placeholder="Si aplica" />
      </Group>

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

      <Group title="Incidentes" footer="Cualquier pérdida de enlace, aterrizaje forzoso, daño o reporte a la autoridad.">
        <TextArea value={incidents} onChange={setIncidents} placeholder="Sin incidentes" />
      </Group>
      <Group title="Notas">
        <TextArea value={notes} onChange={setNotes} placeholder="Objetivo del vuelo, observaciones" />
      </Group>

      {error && <Note tone="error">{error}</Note>}
      <div className="flex gap-2">
        <Button tone="plain" onClick={onCancel} disabled={saving}>Cancelar</Button>
        <div className="flex-1"><Button full onClick={save} disabled={saving || airChecking}>{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar vuelo'}</Button></div>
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

"use client";
// "Mis drones": the pilot's aircraft, entered once and used by the flight log.
// Shown inside the profile and from the log, always the same list.

import { useState } from 'react';
import { ChevronRight, Plus, Loader2 } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { saveDrone, deleteDrone, droneLabel, daysUntil, removeFiles, type Drone } from '@/lib/api/pilot';
import { usePilotData, patchPilotData, stateMessage, usePilotSettings, savePilotSettings } from './usePilotData';
import { ALL_GNSS, constellationsFor, type Gnss } from '@/lib/droneGnss';
import { Group, TextRow, Row, TextArea, Button, Note } from '@/components/ui/Form';
import PhotoStrip from './PhotoStrip';
import { DRONE_LIMITS } from '@/lib/limits';
import { KMH_PER_KT, kt } from '@/lib/units';

// Same ranges as the database checks (migration 0005).
type NumField = 'flight_time_min' | 'cruise_speed_kmh' | 'radio_range_km' | 'max_gust_kmh' | 'max_wind120_kmh';
const RANGE: Record<NumField, { min: number; max: number; label: string }> = {
  flight_time_min:  { min: 1,   max: 300, label: 'Tiempo de vuelo: entre 1 y 300 minutos.' },
  cruise_speed_kmh: { min: 1,   max: 300, label: 'Velocidad: entre 1 y 300 km/h.' },
  radio_range_km:   { min: 0.1, max: 200, label: 'Alcance de la radio: entre 0,1 y 200 km.' },
  max_gust_kmh:     { min: 5,   max: 150, label: 'Ráfagas máximas: entre 3 y 81 kt.' },
  max_wind120_kmh:  { min: 5,   max: 150, label: 'Viento máximo a 400 ft: entre 3 y 81 kt.' },
};

/** Text the pilot typed → number, accepting a comma as decimal mark. */
const parseNum = (s: string): number | null => {
  const v = Number(s.trim().replace(',', '.'));
  return s.trim() && Number.isFinite(v) ? v : null;
};

function blankDrone(): Omit<Drone, 'user_id'> {
  return {
    id: crypto.randomUUID(), nickname: null, manufacturer: null, model: '', serial_number: null,
    registration: null, registration_expires: null, mtow_g: null, photo_paths: [], notes: null, retired: false,
    flight_time_min: null, cruise_speed_kmh: null, radio_range_km: null, max_gust_kmh: null, max_wind120_kmh: null,
  };
}

/** Number typed as text so "4," or "0." survive while typing. */
function NumRow({ label, hint, value, onChange, placeholder }: {
  label: string; hint: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return <TextRow label={label} hint={hint} type="text" inputMode="decimal" value={value} onChange={onChange} placeholder={placeholder} maxLength={6} />;
}

export default function DroneManager() {
  const { drones, state } = usePilotData();
  const [editing, setEditing] = useState<Omit<Drone, 'user_id'> | null>(null);
  const blocked = stateMessage(state);
  const canSave = state === 'live';

  if (editing) {
    return <DroneEditor initial={editing} canSave={canSave} onDone={() => setEditing(null)} />;
  }

  const active = drones.filter((d) => !d.retired);
  const retired = drones.filter((d) => d.retired);

  return (
    <div className="flex flex-col gap-4">
      {blocked && <Note tone="warn">{blocked}</Note>}
      {state === 'loading' && drones.length === 0 && (
        <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--z-muted)' }} /></div>
      )}
      {active.length > 0 && (
        <Group title="En uso">
          {active.map((d) => <DroneRow key={d.id} drone={d} onOpen={() => setEditing(d)} />)}
        </Group>
      )}
      {retired.length > 0 && (
        <Group title="Retirados">
          {retired.map((d) => <DroneRow key={d.id} drone={d} onOpen={() => setEditing(d)} />)}
        </Group>
      )}
      {state !== 'loading' && drones.length === 0 && (
        <p className="text-[14px] text-center py-4" style={{ color: 'var(--z-muted)' }}>
          Todavía no hay drones. Agrega el primero para elegirlo al registrar un vuelo.
        </p>
      )}
      <Button full onClick={() => setEditing(blankDrone())} disabled={!canSave}>
        <Plus className="w-4 h-4" /> Agregar dron
      </Button>
    </div>
  );
}

function DroneRow({ drone, onOpen }: { drone: Drone; onOpen: () => void }) {
  const left = drone.registration_expires ? daysUntil(drone.registration_expires) : null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full flex items-center gap-3 px-3.5 py-3 border-b last:border-b-0 text-left"
      style={{ borderColor: 'var(--z-border)' }}
    >
      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--z-surface)' }}>
        <DroneIcon className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[15px] truncate" style={{ color: 'var(--z-text)' }}>{droneLabel(drone) || 'Dron sin nombre'}</p>
        <p className="text-[12px] truncate" style={{ color: left != null && left <= 30 ? 'var(--color-system-orange)' : 'var(--z-muted)' }}>
          {drone.serial_number ? `Serie ${drone.serial_number}` : 'Sin número de serie'}
          {left != null && left < 0 && ' · registro vencido'}
          {left != null && left >= 0 && left <= 30 && ` · registro vence en ${left} días`}
        </p>
      </div>
      <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
    </button>
  );
}

function DroneEditor({ initial, canSave, onDone }: { initial: Omit<Drone, 'user_id'>; canSave: boolean; onDone: () => void }) {
  const { drones } = usePilotData();
  const settings = usePilotSettings();
  const [d, setD] = useState(initial);
  // Satellites this drone uses: null until the pilot taps one, so the maker's
  // list follows the model as it is typed.
  const [gnssPick, setGnssPick] = useState<Gnss[] | null>(null);
  const gnssNow = constellationsFor(d, settings);
  const gnssList = gnssPick ?? gnssNow.list;
  const toggleGnss = (c: Gnss) => {
    const on = gnssList.includes(c);
    if (on && gnssList.length <= 1) return;
    setGnssPick(ALL_GNSS.filter((x) => (x === c ? !on : gnssList.includes(x))));
  };
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !drones.some((x) => x.id === initial.id);
  const up = (patch: Partial<Drone>) => setD((prev) => ({ ...prev, ...patch }));
  const txt = (v: string) => (v.trim() ? v : null);
  // Wind limits are typed in knots (the app shows wind in knots) and kept in km/h.
  const [start] = useState<Record<NumField, string>>(() => ({
    flight_time_min: initial.flight_time_min != null ? String(initial.flight_time_min) : '',
    cruise_speed_kmh: initial.cruise_speed_kmh != null ? String(initial.cruise_speed_kmh) : '',
    radio_range_km: initial.radio_range_km != null ? String(initial.radio_range_km) : '',
    max_gust_kmh: initial.max_gust_kmh != null ? String(kt(initial.max_gust_kmh)) : '',
    max_wind120_kmh: initial.max_wind120_kmh != null ? String(kt(initial.max_wind120_kmh)) : '',
  }));
  const [num, setNum] = useState(start);
  const setField = (k: NumField) => (v: string) => setNum((prev) => ({ ...prev, [k]: v }));

  /** Typed numbers in the database's units, or an error line. */
  const readNumbers = (): { values: Pick<Drone, NumField> } | { error: string } => {
    const values = {} as Pick<Drone, NumField>;
    for (const k of Object.keys(RANGE) as NumField[]) {
      const raw = num[k];
      if (!raw.trim()) { values[k] = null; continue; }
      // Untouched: keep the stored value, not the rounded knots shown.
      if (raw === start[k] && initial[k] != null) { values[k] = initial[k]; continue; }
      let v = parseNum(raw);
      if (v === null) return { error: `${RANGE[k].label.split(':')[0]}: escribe solo un número.` };
      if (k === 'max_gust_kmh' || k === 'max_wind120_kmh') v = Math.round(v * KMH_PER_KT * 10) / 10;
      if (k === 'flight_time_min') v = Math.round(v);
      if (v < RANGE[k].min || v > RANGE[k].max) return { error: RANGE[k].label };
      values[k] = v;
    }
    return { values };
  };

  const save = async () => {
    if (!d.model.trim()) { setError('Escribe el modelo del dron.'); return; }
    const nums = readNumbers();
    if ('error' in nums) { setError(nums.error); return; }
    setSaving(true);
    setError(null);
    const res = await saveDrone({ ...d, ...nums.values, model: d.model.trim() });
    setSaving(false);
    if (res.data) {
      const dropped = initial.photo_paths.filter((p) => !d.photo_paths.includes(p));
      if (dropped.length) removeFiles(dropped);
      patchPilotData({ drones: [...drones.filter((x) => x.id !== res.data!.id), res.data] });
      if (gnssPick) {
        const where = await savePilotSettings({ ...settings, droneGnss: { ...(settings.droneGnss ?? {}), [res.data.id]: gnssPick } });
        if (where === 'not_saved') {
          setError('El dron se guardó, pero los satélites no: no hay conexión con tu cuenta. Vuelve a guardar en un momento.');
          return;
        }
      }
      onDone();
    } else {
      setError(stateMessage(res.state) ?? 'No se pudo guardar el dron.');
    }
  };

  const remove = async () => {
    if (!window.confirm('¿Borrar este dron? Los vuelos ya registrados conservan su nombre.')) return;
    setSaving(true);
    const res = await deleteDrone(d.id);
    setSaving(false);
    if (res.data) {
      const files = Array.from(new Set([...initial.photo_paths, ...d.photo_paths]));
      if (files.length) removeFiles(files);
      patchPilotData({ drones: drones.filter((x) => x.id !== d.id) });
      onDone();
    } else setError(stateMessage(res.state) ?? 'No se pudo borrar el dron.');
  };

  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={onDone} className="self-start text-[15px]" style={{ color: 'var(--z-cyan)' }}>‹ Mis drones</button>
      <Group title="Fotos">
        <PhotoStrip folder="drones" paths={d.photo_paths} onChange={(p) => up({ photo_paths: p })} disabled={!canSave} />
      </Group>
      <Group title="Dron">
        <TextRow label="Fabricante" value={d.manufacturer ?? ''} onChange={(v) => up({ manufacturer: txt(v) })} placeholder="DJI" />
        <TextRow label="Modelo" value={d.model} onChange={(v) => up({ model: v })} placeholder="Mavic 3 Pro" />
        <TextRow label="Nombre corto" value={d.nickname ?? ''} onChange={(v) => up({ nickname: txt(v) })} placeholder="Opcional" />
        <TextRow label="Número de serie" value={d.serial_number ?? ''} onChange={(v) => up({ serial_number: txt(v) })} />
        <TextRow
          label="Peso al despegue" hint="gramos" type="number" inputMode="numeric"
          value={d.mtow_g != null ? String(d.mtow_g) : ''}
          onChange={(v) => up({ mtow_g: v ? Math.max(1, Math.round(Number(v))) || null : null })}
        />
      </Group>
      <Group title="Vuelo y alcance" footer="Para los círculos de alcance del mapa. Pon el tiempo de vuelo real que te dura la batería, no el de la caja.">
        <NumRow label="Tiempo de vuelo" hint="minutos" value={num.flight_time_min} onChange={setField('flight_time_min')} placeholder="25" />
        <NumRow label="Velocidad de crucero" hint="km/h" value={num.cruise_speed_kmh} onChange={setField('cruise_speed_kmh')} placeholder="40" />
        <NumRow label="Alcance de la radio" hint="km" value={num.radio_range_km} onChange={setField('radio_range_km')} placeholder="8" />
      </Group>
      <Group
        title="Tus límites de viento"
        footer={`Si tu dron es el habitual, la decisión de vuelo usa estos límites (las alertas al móvil siguen con los de la app). Vacío = los de la app (${kt(DRONE_LIMITS.gustsKmh)} kt de ráfagas y ${kt(DRONE_LIMITS.wind120mKmh)} kt a 400 ft).`}
      >
        <NumRow label="Ráfagas máximas" hint="nudos" value={num.max_gust_kmh} onChange={setField('max_gust_kmh')} placeholder={String(kt(DRONE_LIMITS.gustsKmh))} />
        <NumRow label="Viento máx. a 400 ft" hint="nudos" value={num.max_wind120_kmh} onChange={setField('max_wind120_kmh')} placeholder={String(kt(DRONE_LIMITS.wind120mKmh))} />
      </Group>
      <Group
        title="Satélites que usa"
        footer={
          gnssPick ? 'Tu elección. La vista de satélites contará solo estas constelaciones.'
          : gnssNow.origin === 'saved' ? 'Tu elección guardada. Toca para cambiarla.'
          : gnssNow.preset ? `Según la ficha del fabricante (${gnssNow.preset.source}).${gnssNow.preset.note ? ` ${gnssNow.preset.note}` : ''}`
          : 'No tenemos confirmado este modelo: marca las que dice el manual de tu dron.'
        }
      >
        <div className="grid grid-cols-4 gap-1.5 p-2" role="group" aria-label="Constelaciones que usa este dron">
          {ALL_GNSS.map((c) => {
            const on = gnssList.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => toggleGnss(c)}
                disabled={!canSave}
                className="h-9 rounded-xl text-[11px] font-bold transition"
                style={{
                  background: on ? 'var(--z-cyan)' : 'var(--z-surface)',
                  color: on ? '#ffffff' : 'var(--z-muted)',
                  border: `1px solid ${on ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                }}
              >
                {c}
              </button>
            );
          })}
        </div>
      </Group>
      <Group title="Registro ante la autoridad" footer="La app te avisa 30 días antes de que venza.">
        <TextRow label="Matrícula o registro" value={d.registration ?? ''} onChange={(v) => up({ registration: txt(v) })} />
        <TextRow label="Vence" type="date" value={d.registration_expires ?? ''} onChange={(v) => up({ registration_expires: v || null })} />
      </Group>
      <Group title="Notas">
        <TextArea value={d.notes ?? ''} onChange={(v) => up({ notes: txt(v) })} placeholder="Mantenimiento, hélices, firmware…" />
      </Group>
      {!isNew && (
        <Group>
          <Row label="Retirado">
            <input type="checkbox" className="ml-auto w-5 h-5" checked={d.retired} onChange={(e) => up({ retired: e.target.checked })} />
          </Row>
        </Group>
      )}
      {error && <Note tone="error">{error}</Note>}
      <Button full onClick={save} disabled={saving || !canSave}>{saving ? 'Guardando…' : 'Guardar dron'}</Button>
      {!isNew && <Button full tone="danger" onClick={remove} disabled={saving || !canSave}>Borrar dron</Button>}
    </div>
  );
}

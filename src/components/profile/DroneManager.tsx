"use client";
// "Mis drones": the pilot's aircraft, entered once and used by the flight log.
// Shown inside the profile and from the log, always the same list.

import { useState } from 'react';
import { ChevronRight, Plus, Plane, Loader2 } from 'lucide-react';
import { saveDrone, deleteDrone, droneLabel, daysUntil, removeFiles, type Drone } from '@/lib/api/pilot';
import { usePilotData, patchPilotData, stateMessage } from './usePilotData';
import { Group, TextRow, Row, TextArea, Button, Note } from '@/components/ui/Form';
import PhotoStrip from './PhotoStrip';

function blankDrone(): Omit<Drone, 'user_id'> {
  return {
    id: crypto.randomUUID(), nickname: null, manufacturer: null, model: '', serial_number: null,
    registration: null, registration_expires: null, mtow_g: null, photo_paths: [], notes: null, retired: false,
  };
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
        <Plane className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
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
  const [d, setD] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !drones.some((x) => x.id === initial.id);
  const up = (patch: Partial<Drone>) => setD((prev) => ({ ...prev, ...patch }));
  const txt = (v: string) => (v.trim() ? v : null);

  const save = async () => {
    if (!d.model.trim()) { setError('Escribe el modelo del dron.'); return; }
    setSaving(true);
    setError(null);
    const res = await saveDrone({ ...d, model: d.model.trim() });
    setSaving(false);
    if (res.data) {
      const dropped = initial.photo_paths.filter((p) => !d.photo_paths.includes(p));
      if (dropped.length) removeFiles(dropped);
      patchPilotData({ drones: [...drones.filter((x) => x.id !== res.data!.id), res.data] });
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

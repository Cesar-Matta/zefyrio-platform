"use client";
// BatteryManager — Apple Battery style LiPo/LiHV cycle tracker & drone maintenance.

import { useMemo, useState } from 'react';
import {
  BatteryCharging, Plus, AlertTriangle, CheckCircle2, Trash2, Wrench, Zap,
} from 'lucide-react';
import { usePilotData, usePilotSettings, patchPilotData } from './usePilotData';
import { droneLabel, saveProfile } from '@/lib/api/pilot';
import {
  batteryAssessment, maintenanceStatus, PROPS_INTERVAL_H, SERVICE_INTERVAL_H,
  type DroneBattery, type MaintenanceRecord,
} from '@/lib/batteries';
import { loadCachedSessions } from '@/lib/api/sessions';
import { computeTotals } from '@/lib/flightTotals';
import { Group, TextRow, SelectRow, Button } from '@/components/ui/Form';

const TONE_COLOR = {
  good: 'var(--color-system-green)',
  warn: 'var(--color-system-orange)',
  bad: 'var(--color-system-red)',
  muted: 'var(--z-muted)',
};

export default function BatteryManager() {
  const { drones, profile, profileState } = usePilotData();
  const settings = usePilotSettings();
  const activeDrones = useMemo(() => drones.filter((d) => !d.retired), [drones]);
  const [selectedDroneId, setSelectedDroneId] = useState<string>(() => activeDrones[0]?.id ?? 'general');

  const batteries: DroneBattery[] = settings.batteries ?? [];
  const maintenanceList: MaintenanceRecord[] = settings.maintenance ?? [];

  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [cycles, setCycles] = useState('0');
  const [maxCycles, setMaxCycles] = useState('200');
  const [serial, setSerial] = useState('');
  const [status, setStatus] = useState<'storage' | 'charged'>('storage');

  const totals = useMemo(() => computeTotals(loadCachedSessions(), {
    droneNames: Object.fromEntries(drones.map((d) => [d.id, droneLabel(d)])),
  }), [drones]);

  const persist = async (nextBatteries: DroneBattery[], nextMaint: MaintenanceRecord[]) => {
    const nextSettings = { ...settings, batteries: nextBatteries, maintenance: nextMaint };
    patchPilotData({ localSettings: nextSettings });
    if (profile && profileState === 'live') {
      const res = await saveProfile({ ...profile, settings: nextSettings });
      if (res.data) patchPilotData({ profile: res.data });
    }
  };

  const addBattery = async () => {
    const cleanLabel = label.trim() || `B${batteries.filter((b) => b.droneId === selectedDroneId).length + 1}`;
    const cyc = Math.max(0, Math.round(Number(cycles) || 0));
    const maxC = Math.max(50, Math.round(Number(maxCycles) || 200));
    const nowIso = new Date().toISOString();
    const item: DroneBattery = {
      id: crypto.randomUUID(),
      droneId: selectedDroneId,
      label: cleanLabel,
      serial: serial.trim() || undefined,
      cycles: cyc,
      maxCycles: maxC,
      status,
      lastUsedAt: cyc > 0 ? nowIso : null,
      lastChargedAt: status === 'charged' ? nowIso : null,
    };
    await persist([...batteries, item], maintenanceList);
    setLabel('');
    setCycles('0');
    setSerial('');
    setAdding(false);
  };

  const bumpCycle = async (id: string) => {
    const nowIso = new Date().toISOString();
    const next = batteries.map((b) =>
      b.id === id ? { ...b, cycles: b.cycles + 1, lastUsedAt: nowIso, status: 'storage' as const } : b
    );
    await persist(next, maintenanceList);
  };

  const toggleCharge = async (id: string) => {
    const nowIso = new Date().toISOString();
    const next = batteries.map((b) => {
      if (b.id !== id) return b;
      const toCharged = b.status !== 'charged';
      return {
        ...b,
        status: toCharged ? ('charged' as const) : ('storage' as const),
        lastChargedAt: toCharged ? nowIso : b.lastChargedAt,
      };
    });
    await persist(next, maintenanceList);
  };

  const removeBattery = async (id: string) => {
    if (!window.confirm('¿Eliminar esta batería del registro?')) return;
    await persist(batteries.filter((b) => b.id !== id), maintenanceList);
  };

  const markMaintenanceDone = async (droneId: string, kind: 'props' | 'service', currentHours: number) => {
    const existing = maintenanceList.find((m) => m.droneId === droneId) ?? {
      droneId,
      propsHoursAtCheck: 0,
      serviceHoursAtCheck: 0,
      lastCheckAt: null,
    };
    const updated: MaintenanceRecord = {
      ...existing,
      ...(kind === 'props' ? { propsHoursAtCheck: currentHours } : { serviceHoursAtCheck: currentHours }),
      lastCheckAt: new Date().toISOString(),
    };
    const nextMaint = [...maintenanceList.filter((m) => m.droneId !== droneId), updated];
    await persist(batteries, nextMaint);
  };

  const shownBatteries = batteries.filter((b) =>
    activeDrones.length === 0 ? true : b.droneId === selectedDroneId
  );

  const selectedDrone = activeDrones.find((d) => d.id === selectedDroneId) ?? null;
  const droneHours = useMemo(() => {
    if (!selectedDrone) return Math.round((totals.seconds / 3600) * 10) / 10;
    const row = totals.byDrone.find((r) => r.key === selectedDrone.id);
    return row ? Math.round((row.seconds / 3600) * 10) / 10 : 0;
  }, [selectedDrone, totals]);

  const maint = maintenanceStatus(droneHours, maintenanceList.find((m) => m.droneId === selectedDroneId));
  const alertCount = batteries.filter((b) => batteryAssessment(b).alert !== null).length;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Drone selector chips */}
      {activeDrones.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {activeDrones.map((d) => {
            const active = d.id === selectedDroneId;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDroneId(d.id)}
                className="px-3.5 h-9 rounded-full text-[12px] font-semibold shrink-0 transition"
                style={{
                  background: active ? 'var(--z-cyan)' : 'var(--z-card)',
                  color: active ? '#ffffff' : 'var(--z-text)',
                  border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                }}
              >
                {droneLabel(d)}
              </button>
            );
          })}
        </div>
      )}

      {/* Summary banner */}
      <div
        className="rounded-[22px] p-4 flex items-center justify-between gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'var(--z-surface)', color: alertCount > 0 ? 'var(--color-system-orange)' : 'var(--color-system-green)' }}>
            <BatteryCharging className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[14px] font-bold" style={{ color: 'var(--z-text)' }}>
              {shownBatteries.length} {shownBatteries.length === 1 ? 'batería registrada' : 'baterías registradas'}
            </p>
            <p className="text-[11px]" style={{ color: alertCount > 0 ? 'var(--color-system-orange)' : 'var(--z-muted)' }}>
              {alertCount > 0
                ? `${alertCount} ${alertCount === 1 ? 'batería requiere' : 'baterías requieren'} atención`
                : 'Todas las baterías en buen estado'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="flex items-center gap-1 px-3 h-9 rounded-full text-[12px] font-semibold text-white shrink-0"
          style={{ background: 'var(--z-cyan)' }}
        >
          <Plus className="w-4 h-4" /> Nueva
        </button>
      </div>

      {/* Add battery form */}
      {adding && (
        <Group title="Registrar batería">
          <TextRow label="Etiqueta" value={label} onChange={setLabel} placeholder={`B${shownBatteries.length + 1}`} />
          <TextRow label="Ciclos actuales" type="number" inputMode="numeric" value={cycles} onChange={setCycles} />
          <TextRow label="Vida útil máx." hint="ciclos" type="number" inputMode="numeric" value={maxCycles} onChange={setMaxCycles} />
          <SelectRow
            label="Estado actual"
            value={status}
            onChange={(v) => setStatus((v || 'storage') as 'storage' | 'charged')}
            options={[
              { value: 'storage', label: 'En almacenamiento (40–60%)' },
              { value: 'charged', label: 'Cargada al 100%' },
            ]}
          />
          <TextRow label="Serie (opcional)" value={serial} onChange={setSerial} placeholder="Opcional" />
          <div className="flex gap-2 p-3">
            <Button tone="plain" onClick={() => setAdding(false)}>Cancelar</Button>
            <div className="flex-1">
              <Button full onClick={addBattery}>Guardar batería</Button>
            </div>
          </div>
        </Group>
      )}

      {/* Batteries list */}
      {shownBatteries.length === 0 && !adding ? (
        <div
          className="rounded-[22px] p-6 text-center flex flex-col items-center gap-2"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <BatteryCharging className="w-8 h-8" style={{ color: 'var(--z-muted)' }} />
          <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>
            Numera tus baterías (B1, B2, B3…) para llevar sus ciclos y recibir avisos si alguna lleva varios días cargada al 100%.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {shownBatteries.map((b) => {
            const a = batteryAssessment(b);
            const color = TONE_COLOR[a.tone];
            return (
              <div
                key={b.id}
                className="rounded-[22px] p-4 flex flex-col gap-3"
                style={{
                  background: 'var(--z-card)',
                  border: `1px solid ${a.alert ? color : 'var(--z-border)'}`,
                  boxShadow: 'var(--z-shadow)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[16px] font-bold" style={{ color: 'var(--z-text)' }}>{b.label}</span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                        style={{
                          background: b.status === 'charged' ? 'rgba(255,149,0,0.16)' : 'rgba(52,199,89,0.14)',
                          color: b.status === 'charged' ? 'var(--color-system-orange)' : 'var(--color-system-green)',
                        }}
                      >
                        {b.status === 'charged' ? 'Cargada 100%' : 'Almacenamiento'}
                      </span>
                    </div>
                    <p className="text-[11px] font-data mt-0.5" style={{ color: 'var(--z-muted)' }}>
                      {b.cycles} / {b.maxCycles} ciclos · Salud est. {a.healthPct}%
                      {b.serial ? ` · ${b.serial}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBattery(b.id)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ background: 'rgba(255,59,48,0.1)', color: 'var(--color-system-red)' }}
                    aria-label={`Eliminar ${b.label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Apple Battery health bar */}
                <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(4, a.healthPct)}%`, background: color }} />
                </div>

                {a.alert && (
                  <div className="flex items-center gap-1.5 text-[12px] font-medium" style={{ color }}>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{a.alert}</span>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => bumpCycle(b.id)}
                    className="flex-1 h-9 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1 text-white"
                    style={{ background: 'var(--z-cyan)' }}
                  >
                    <Plus className="w-3.5 h-3.5" /> +1 ciclo volado
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCharge(b.id)}
                    className="flex-1 h-9 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1"
                    style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {b.status === 'charged' ? 'Pasar a almacén' : 'Marcar cargada'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Drone Preventive Maintenance Card */}
      <section
        className="rounded-[22px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
          <div>
            <h4 className="text-[14px] font-bold" style={{ color: 'var(--z-text)' }}>
              Mantenimiento preventivo {selectedDrone ? `· ${droneLabel(selectedDrone)}` : ''}
            </h4>
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
              Horas acumuladas registradas: <b className="font-data">{droneHours.toFixed(1)} h</b>
            </p>
          </div>
        </div>

        <MaintRow
          title="Revisión / cambio de hélices"
          since={maint.propsSince}
          interval={PROPS_INTERVAL_H}
          due={maint.propsDue}
          onMark={() => markMaintenanceDone(selectedDroneId, 'props', droneHours)}
        />
        <MaintRow
          title="Mantenimiento general (motores, gimbal, IMU)"
          since={maint.serviceSince}
          interval={SERVICE_INTERVAL_H}
          due={maint.serviceDue}
          onMark={() => markMaintenanceDone(selectedDroneId, 'service', droneHours)}
        />
      </section>
    </div>
  );
}

function MaintRow({
  title, since, interval, due, onMark,
}: {
  title: string; since: number; interval: number; due: boolean; onMark: () => void;
}) {
  const pct = Math.min(100, Math.round((since / interval) * 100));
  const color = due ? 'var(--color-system-orange)' : 'var(--color-system-green)';
  return (
    <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: 'var(--z-surface)' }}>
      <div className="flex items-center justify-between gap-2 text-[12px]">
        <span className="font-semibold" style={{ color: 'var(--z-text)' }}>{title}</span>
        <span className="font-data font-bold shrink-0" style={{ color }}>{since.toFixed(1)} / {interval} h</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--z-card)' }}>
        <div className="h-full rounded-full" style={{ width: `${Math.max(4, pct)}%`, background: color }} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px]" style={{ color: due ? color : 'var(--z-muted)' }}>
          {due ? 'Revisión recomendada ahora' : `Faltan ${(interval - since).toFixed(1)} h`}
        </span>
        <button
          type="button"
          onClick={onMark}
          className="flex items-center gap-1 px-2.5 h-7 rounded-full text-[11px] font-semibold"
          style={{ background: 'var(--z-card)', color: 'var(--z-cyan)', border: '1px solid var(--z-border)' }}
        >
          <CheckCircle2 className="w-3 h-3" /> Revisado
        </button>
      </div>
    </div>
  );
}

"use client";
// BatteryManager — LiPo cycle tracker with -1 / +1 cycle controls + fully
// manageable preventive maintenance tasks and service history per drone.
// Fully localized in ES / EN / PT.

import { useMemo, useState } from 'react';
import {
  BatteryCharging, Plus, Minus, AlertTriangle, CheckCircle2, Trash2, Wrench, Zap, History,
} from 'lucide-react';
import { usePilotData, usePilotSettings, patchPilotData } from './usePilotData';
import { droneLabel, saveProfile } from '@/lib/api/pilot';
import {
  batteryAssessment, defaultTasksForDrone, localizeTaskTitle, maintenanceTargetLabel,
  type DroneBattery, type MaintenanceTask, type MaintenanceLogEntry, type MaintenanceTargetType,
} from '@/lib/batteries';
import { loadCachedSessions } from '@/lib/api/sessions';
import { computeTotals } from '@/lib/flightTotals';
import { Group, TextRow, SelectRow, TextArea, Button } from '@/components/ui/Form';
import { useTranslation, type Locale } from '@/lib/i18n/useTranslation';

const TONE_COLOR = {
  good: 'var(--color-system-green)',
  warn: 'var(--color-system-orange)',
  bad: 'var(--color-system-red)',
};

function fmtDate(iso: string | null, locale: Locale, emptyLabel: string): string {
  if (!iso) return emptyLabel;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const intlLocale = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';
  return d.toLocaleDateString(intlLocale, { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function BatteryManager() {
  const { tr, locale } = useTranslation();
  const { drones, profile, profileState } = usePilotData();
  const settings = usePilotSettings();
  const activeDrones = useMemo(() => drones.filter((d) => !d.retired), [drones]);
  const [selectedDroneId, setSelectedDroneId] = useState<string>(() => activeDrones[0]?.id ?? 'general');

  const batteries: DroneBattery[] = settings.batteries ?? [];
  const savedTasks: MaintenanceTask[] = settings.maintenanceTasks ?? [];
  const maintLog: MaintenanceLogEntry[] = settings.maintenanceLog ?? [];
  const legacyMaint = settings.maintenance ?? [];

  // Battery form
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [cycles, setCycles] = useState('0');
  const [maxCycles, setMaxCycles] = useState('200');
  const [serial, setSerial] = useState('');
  const [status, setStatus] = useState<'storage' | 'charged'>('storage');

  // Maintenance forms
  const [addingTask, setAddingTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskInterval, setTaskInterval] = useState('30');
  const [taskTargetType, setTaskTargetType] = useState<MaintenanceTargetType>('drone');
  const [taskBatteryId, setTaskBatteryId] = useState<string>('');
  const [taskCustomTarget, setTaskCustomTarget] = useState('');
  const [loggingTaskId, setLoggingTaskId] = useState<string | null>(null);
  const [logTargetType, setLogTargetType] = useState<MaintenanceTargetType>('drone');
  const [logBatteryId, setLogBatteryId] = useState<string>('');
  const [logCustomTarget, setLogCustomTarget] = useState('');
  const [serviceNote, setServiceNote] = useState('');

  const noRecordsLabel = tr('Sin registros', 'No records', 'Sem registros');

  const totals = useMemo(() => computeTotals(loadCachedSessions(), {
    droneNames: Object.fromEntries(drones.map((d) => [d.id, droneLabel(d)])),
  }), [drones]);

  const persist = (patch: Partial<{
    batteries: DroneBattery[];
    maintenanceTasks: MaintenanceTask[];
    maintenanceLog: MaintenanceLogEntry[];
  }>) => {
    const nextSettings = { ...settings, ...patch };
    patchPilotData({ localSettings: nextSettings });
    if (profile && profileState === 'live') {
      void saveProfile({ ...profile, settings: nextSettings }).then((res) => {
        if (res.data) patchPilotData({ profile: res.data });
      }).catch(() => {});
    }
  };

  // Tasks for currently selected drone (seeds defaults cleanly if none customized yet)
  const droneTasks = useMemo(() => {
    const existing = savedTasks.filter((t) => t.droneId === selectedDroneId);
    if (existing.length > 0) return existing;
    return defaultTasksForDrone(selectedDroneId, legacyMaint.find((m) => m.droneId === selectedDroneId), locale);
  }, [savedTasks, selectedDroneId, legacyMaint, locale]);

  const ensureDroneTasksInStore = (updatedDroneTasks: MaintenanceTask[]) => {
    const others = savedTasks.filter((t) => t.droneId !== selectedDroneId);
    return [...others, ...updatedDroneTasks];
  };

  const addBattery = () => {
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
    persist({ batteries: [...batteries, item] });
    setLabel('');
    setCycles('0');
    setSerial('');
    setAdding(false);
  };

  const adjustCycle = (id: string, delta: 1 | -1) => {
    const nowIso = new Date().toISOString();
    const next = batteries.map((b) => {
      if (b.id !== id) return b;
      const nextCycles = Math.max(0, b.cycles + delta);
      return {
        ...b,
        cycles: nextCycles,
        lastUsedAt: delta > 0 ? nowIso : b.lastUsedAt,
        status: delta > 0 ? ('storage' as const) : b.status,
      };
    });
    persist({ batteries: next });
  };

  const toggleCharge = (id: string) => {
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
    persist({ batteries: next });
  };

  const removeBattery = (id: string) => {
    if (!window.confirm(tr('¿Eliminar esta batería del registro?', 'Remove this battery from the log?', 'Excluir esta bateria do registro?'))) return;
    persist({ batteries: batteries.filter((b) => b.id !== id) });
  };

  const selectedDrone = activeDrones.find((d) => d.id === selectedDroneId) ?? null;
  const droneHours = !selectedDrone
    ? Math.round((totals.seconds / 3600) * 10) / 10
    : (() => {
        const row = totals.byDrone.find((r) => r.key === selectedDrone.id);
        return row ? Math.round((row.seconds / 3600) * 10) / 10 : 0;
      })();

  const targetOptions: { value: MaintenanceTargetType; label: string }[] = [
    { value: 'drone', label: tr('Dron completo', 'Full aircraft', 'Drone completo') },
    { value: 'battery', label: tr('Batería', 'Battery', 'Bateria') },
    { value: 'propellers', label: tr('Hélices', 'Propellers', 'Hélices') },
    { value: 'motors', label: tr('Motores', 'Motors', 'Motores') },
    { value: 'gimbal', label: tr('Cámara / Gimbal', 'Camera / Gimbal', 'Câmera / Gimbal') },
    { value: 'controller', label: tr('Control remoto', 'Remote controller', 'Controle remoto') },
    { value: 'other', label: tr('Otro componente', 'Other component', 'Outro componente') },
  ];

  const shownBatteries = batteries.filter((b) =>
    activeDrones.length === 0 ? true : b.droneId === selectedDroneId
  );

  const batterySelectOptions = [
    { value: '', label: tr('Todas las baterías', 'All batteries', 'Todas as baterias') },
    ...shownBatteries.map((b) => ({
      value: b.id,
      label: b.serial ? `${b.label} (${b.serial})` : b.label,
    })),
  ];

  const resolveTargetMeta = (
    targetType: MaintenanceTargetType,
    batteryId: string,
    customTarget: string,
  ): { targetType: MaintenanceTargetType; batteryId?: string; targetLabel?: string } => {
    if (targetType === 'battery') {
      const bat = shownBatteries.find((b) => b.id === batteryId) ?? batteries.find((b) => b.id === batteryId);
      return {
        targetType: 'battery',
        batteryId: bat?.id,
        targetLabel: bat?.label,
      };
    }
    if (targetType === 'other') {
      return {
        targetType: 'other',
        targetLabel: customTarget.trim() || undefined,
      };
    }
    return { targetType };
  };

  const addCustomTask = () => {
    const title = taskTitle.trim();
    if (!title) return;
    const interval = Math.max(1, Math.round(Number(taskInterval) || 30));
    const targetMeta = resolveTargetMeta(taskTargetType, taskBatteryId, taskCustomTarget);
    const newTask: MaintenanceTask = {
      id: crypto.randomUUID(),
      droneId: selectedDroneId,
      title,
      intervalHours: interval,
      lastDoneAtHours: droneHours,
      lastDoneAt: null,
      ...targetMeta,
    };
    persist({ maintenanceTasks: ensureDroneTasksInStore([...droneTasks, newTask]) });
    setTaskTitle('');
    setTaskInterval('30');
    setTaskTargetType('drone');
    setTaskBatteryId('');
    setTaskCustomTarget('');
    setAddingTask(false);
  };

  const deleteTask = (taskId: string) => {
    if (!window.confirm(tr('¿Eliminar esta tarea de mantenimiento?', 'Delete this maintenance task?', 'Excluir esta tarefa de manutenção?'))) return;
    const nextForDrone = droneTasks.filter((t) => t.id !== taskId);
    persist({ maintenanceTasks: ensureDroneTasksInStore(nextForDrone) });
  };

  const openLogTask = (task: MaintenanceTask) => {
    setLoggingTaskId(task.id);
    setLogTargetType(task.targetType ?? 'drone');
    setLogBatteryId(task.batteryId ?? '');
    setLogCustomTarget(task.targetType === 'other' ? (task.targetLabel ?? '') : '');
    setServiceNote('');
  };

  const completeTask = (task: MaintenanceTask) => {
    const nowIso = new Date().toISOString();
    const targetMeta = resolveTargetMeta(logTargetType, logBatteryId, logCustomTarget);
    const nextForDrone = droneTasks.map((t) =>
      t.id === task.id ? { ...t, lastDoneAtHours: droneHours, lastDoneAt: nowIso } : t
    );
    const entry: MaintenanceLogEntry = {
      id: crypto.randomUUID(),
      droneId: selectedDroneId,
      taskTitle: localizeTaskTitle(task, locale),
      hoursAtService: droneHours,
      date: nowIso,
      notes: serviceNote.trim() || undefined,
      ...targetMeta,
    };
    persist({
      maintenanceTasks: ensureDroneTasksInStore(nextForDrone),
      maintenanceLog: [entry, ...maintLog].slice(0, 100),
    });
    setLoggingTaskId(null);
    setServiceNote('');
  };

  const deleteLogEntry = (id: string) => {
    persist({ maintenanceLog: maintLog.filter((e) => e.id !== id) });
  };

  const droneLog = maintLog.filter((e) => e.droneId === selectedDroneId);
  const alertCount = batteries.filter((b) => batteryAssessment(b, undefined, locale).alert !== null).length;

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

      {/* Batteries Summary banner */}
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
              {shownBatteries.length}{' '}
              {shownBatteries.length === 1
                ? tr('batería registrada', 'battery registered', 'bateria registrada')
                : tr('baterías registradas', 'batteries registered', 'baterias registradas')}
            </p>
            <p className="text-[11px]" style={{ color: alertCount > 0 ? 'var(--color-system-orange)' : 'var(--z-muted)' }}>
              {alertCount > 0
                ? `${alertCount} ${alertCount === 1
                    ? tr('batería requiere atención', 'battery needs attention', 'bateria requer atenção')
                    : tr('baterías requieren atención', 'batteries need attention', 'baterias requerem atenção')}`
                : tr('Todas las baterías en buen estado', 'All batteries in good condition', 'Todas as baterias em bom estado')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="flex items-center gap-1 px-3 h-9 rounded-full text-[12px] font-semibold text-white shrink-0"
          style={{ background: 'var(--z-cyan)' }}
        >
          <Plus className="w-4 h-4" /> {tr('Nueva', 'New', 'Nova')}
        </button>
      </div>

      {/* Add battery form */}
      {adding && (
        <Group title={tr('Registrar batería', 'Register battery', 'Registrar bateria')}>
          <TextRow label={tr('Etiqueta', 'Label', 'Etiqueta')} value={label} onChange={setLabel} placeholder={`B${shownBatteries.length + 1}`} />
          <TextRow label={tr('Ciclos actuales', 'Current cycles', 'Ciclos atuais')} type="number" inputMode="numeric" value={cycles} onChange={setCycles} />
          <TextRow label={tr('Vida útil máx.', 'Max lifespan', 'Vida útil máx.')} hint={tr('ciclos', 'cycles', 'ciclos')} type="number" inputMode="numeric" value={maxCycles} onChange={setMaxCycles} />
          <SelectRow
            label={tr('Estado actual', 'Current status', 'Estado atual')}
            value={status}
            onChange={(v) => setStatus((v || 'storage') as 'storage' | 'charged')}
            options={[
              { value: 'storage', label: tr('En almacenamiento (40–60%)', 'Storage (40–60%)', 'Em armazenamento (40–60%)') },
              { value: 'charged', label: tr('Cargada al 100%', 'Charged 100%', 'Carregada 100%') },
            ]}
          />
          <TextRow label={tr('Serie (opcional)', 'Serial (optional)', 'Série (opcional)')} value={serial} onChange={setSerial} placeholder={tr('Opcional', 'Optional', 'Opcional')} />
          <div className="flex gap-2 p-3">
            <Button tone="plain" onClick={() => setAdding(false)}>{tr('Cancelar', 'Cancel', 'Cancelar')}</Button>
            <div className="flex-1">
              <Button full onClick={addBattery}>{tr('Guardar batería', 'Save battery', 'Salvar bateria')}</Button>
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
            {tr(
              'Numera tus baterías (B1, B2, B3…) para llevar sus ciclos y recibir avisos si alguna lleva varios días cargada al 100%.',
              'Label your batteries (B1, B2, B3…) to track cycles and get alerts if one stays charged at 100% for too long.',
              'Numere suas baterias (B1, B2, B3…) para acompanhar os ciclos e receber avisos se alguma ficar dias carregada a 100%.'
            )}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {shownBatteries.map((b) => {
            const a = batteryAssessment(b, undefined, locale);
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
                        {b.status === 'charged' ? tr('Cargada 100%', 'Charged 100%', 'Carregada 100%') : tr('Almacenamiento', 'Storage', 'Armazenamento')}
                      </span>
                    </div>
                    <p className="text-[11px] font-data mt-0.5" style={{ color: 'var(--z-muted)' }}>
                      {b.cycles} / {b.maxCycles} {tr('ciclos', 'cycles', 'ciclos')} · {tr('Salud est.', 'Est. health', 'Saúde est.')} {a.healthPct}%
                      {b.serial ? ` · ${b.serial}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBattery(b.id)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ background: 'rgba(255,59,48,0.1)', color: 'var(--color-system-red)' }}
                    aria-label={`${tr('Eliminar', 'Delete', 'Excluir')} ${b.label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Health bar */}
                <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(4, a.healthPct)}%`, background: color }} />
                </div>

                {a.alert && (
                  <div className="flex items-center gap-1.5 text-[12px] font-medium" style={{ color }}>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{a.alert}</span>
                  </div>
                )}

                {/* -1 / +1 cycle + Charge state toggle */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => adjustCycle(b.id, -1)}
                    disabled={b.cycles <= 0}
                    className="w-11 h-9 rounded-xl text-[12px] font-bold flex items-center justify-center shrink-0 disabled:opacity-40"
                    style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                    aria-label={`${tr('Restar 1 ciclo a', 'Subtract 1 cycle from', 'Subtrair 1 ciclo de')} ${b.label}`}
                    title={tr('Restar 1 ciclo', 'Subtract 1 cycle', 'Subtrair 1 ciclo')}
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustCycle(b.id, 1)}
                    className="flex-1 h-9 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1 text-white"
                    style={{ background: 'var(--z-cyan)' }}
                  >
                    <Plus className="w-3.5 h-3.5" /> {tr('+1 ciclo', '+1 cycle', '+1 ciclo')}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCharge(b.id)}
                    className="flex-1 h-9 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1"
                    style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {b.status === 'charged' ? tr('Almacén', 'Storage', 'Armazenamento') : tr('Cargada', 'Charged', 'Carregada')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manageable Preventive Maintenance Section */}
      <section
        className="rounded-[22px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Wrench className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
            <div className="min-w-0">
              <h4 className="text-[14px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                {tr('Mantenimiento', 'Maintenance', 'Manutenção')} {selectedDrone ? `· ${droneLabel(selectedDrone)}` : ''}
              </h4>
              <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                {tr('Horas registradas:', 'Logged hours:', 'Horas registradas:')} <b className="font-data">{droneHours.toFixed(1)} h</b>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAddingTask((v) => !v)}
            className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-semibold shrink-0"
            style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)', border: '1px solid var(--z-border)' }}
          >
            <Plus className="w-3.5 h-3.5" /> {tr('Nueva tarea', 'New task', 'Nova tarefa')}
          </button>
        </div>

        {addingTask && (
          <Group title={tr('Agregar tarea de mantenimiento', 'Add maintenance task', 'Adicionar tarefa de manutenção')}>
            <SelectRow
              label={tr('¿A qué aplica?', 'Applies to', 'Aplica-se a')}
              value={taskTargetType}
              onChange={(v) => {
                const next = (v || 'drone') as MaintenanceTargetType;
                setTaskTargetType(next);
                if (next === 'battery' && !taskBatteryId && shownBatteries[0]) {
                  setTaskBatteryId(shownBatteries[0].id);
                }
              }}
              options={targetOptions}
            />
            {taskTargetType === 'battery' && (
              <SelectRow
                label={tr('Batería', 'Battery', 'Bateria')}
                value={taskBatteryId}
                onChange={setTaskBatteryId}
                options={batterySelectOptions}
              />
            )}
            {taskTargetType === 'other' && (
              <TextRow
                label={tr('Componente', 'Component', 'Componente')}
                value={taskCustomTarget}
                onChange={setTaskCustomTarget}
                placeholder={tr('Ej. Tren de aterrizaje / Antena RTK', 'e.g. Landing gear / RTK antenna', 'Ex: Trem de pouso / Antena RTK')}
              />
            )}
            <TextRow label={tr('Tarea', 'Task', 'Tarefa')} value={taskTitle} onChange={setTaskTitle} placeholder={tr('Ej. Balanceo / Limpieza de motores / Firmware', 'e.g. Cell balance / Motor cleaning / Firmware', 'Ex: Balanceamento / Limpeza de motores')} />
            <TextRow label={tr('Cada cuántas h', 'Every X hours', 'A cada quantas h')} type="number" inputMode="numeric" value={taskInterval} onChange={setTaskInterval} />
            <div className="flex gap-2 p-3">
              <Button tone="plain" onClick={() => setAddingTask(false)}>{tr('Cancelar', 'Cancel', 'Cancelar')}</Button>
              <div className="flex-1">
                <Button full disabled={!taskTitle.trim()} onClick={addCustomTask}>{tr('Guardar tarea', 'Save task', 'Salvar tarefa')}</Button>
              </div>
            </div>
          </Group>
        )}

        <div className="flex flex-col gap-2">
          {droneTasks.map((task) => {
            const title = localizeTaskTitle(task, locale);
            const targetBadge = maintenanceTargetLabel(task.targetType, task.targetLabel, locale);
            const since = Math.max(0, Math.round((droneHours - task.lastDoneAtHours) * 10) / 10);
            const due = since >= task.intervalHours;
            const pct = Math.min(100, Math.round((since / Math.max(1, task.intervalHours)) * 100));
            const color = due ? 'var(--color-system-orange)' : 'var(--color-system-green)';
            const isLogging = loggingTaskId === task.id;

            return (
              <div key={task.id} className="rounded-2xl p-3 flex flex-col gap-2" style={{ background: 'var(--z-surface)' }}>
                <div className="flex items-start justify-between gap-2 text-[12px]">
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <p className="font-semibold" style={{ color: 'var(--z-text)' }}>{title}</p>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                        style={{
                          background: task.targetType === 'battery' ? 'rgba(52,199,89,0.14)' : 'rgba(10,132,255,0.12)',
                          color: task.targetType === 'battery' ? 'var(--color-system-green)' : 'var(--z-cyan)',
                        }}
                      >
                        {targetBadge}
                      </span>
                    </div>
                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
                      {tr('Última revisión:', 'Last inspection:', 'Última revisão:')} {fmtDate(task.lastDoneAt, locale, noRecordsLabel)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-data font-bold" style={{ color }}>{since.toFixed(1)} / {task.intervalHours} h</span>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      className="w-6 h-6 rounded-md flex items-center justify-center"
                      style={{ color: 'var(--z-muted)' }}
                      aria-label={`${tr('Eliminar tarea', 'Delete task', 'Excluir tarefa')} ${title}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--z-card)' }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(4, pct)}%`, background: color }} />
                </div>

                {!isLogging ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px]" style={{ color: due ? color : 'var(--z-muted)' }}>
                      {due
                        ? tr('Revisión vencida · toca para registrar', 'Service overdue · tap to log', 'Revisão vencida · toque para registrar')
                        : `${tr('Faltan', 'Remaining:', 'Faltam')} ${(task.intervalHours - since).toFixed(1)} h`}
                    </span>
                    <button
                      type="button"
                      onClick={() => openLogTask(task)}
                      className="flex items-center gap-1 px-3 h-7 rounded-full text-[11px] font-semibold text-white shrink-0"
                      style={{ background: 'var(--z-cyan)' }}
                    >
                      <CheckCircle2 className="w-3 h-3" /> {tr('Registrar revisión', 'Log service', 'Registrar revisão')}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 pt-1">
                    <div className="rounded-xl overflow-hidden" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                      <SelectRow
                        label={tr('Elemento revisado', 'Serviced item', 'Item revisado')}
                        value={logTargetType}
                        onChange={(v) => {
                          const next = (v || 'drone') as MaintenanceTargetType;
                          setLogTargetType(next);
                          if (next === 'battery' && !logBatteryId && shownBatteries[0]) {
                            setLogBatteryId(shownBatteries[0].id);
                          }
                        }}
                        options={targetOptions}
                      />
                      {logTargetType === 'battery' && (
                        <SelectRow
                          label={tr('¿Cuál batería?', 'Which battery?', 'Qual bateria?')}
                          value={logBatteryId}
                          onChange={setLogBatteryId}
                          options={batterySelectOptions}
                        />
                      )}
                      {logTargetType === 'other' && (
                        <TextRow
                          label={tr('Componente', 'Component', 'Componente')}
                          value={logCustomTarget}
                          onChange={setLogCustomTarget}
                          placeholder={tr('Ej. Tren de aterrizaje / Antena RTK', 'e.g. Landing gear / RTK antenna', 'Ex: Trem de pouso / Antena RTK')}
                        />
                      )}
                    </div>
                    <TextArea
                      value={serviceNote}
                      onChange={setServiceNote}
                      placeholder={tr('Nota opcional: ej. Balanceo completo de celdas, cambio de 4 hélices…', 'Optional note: e.g. Full cell balance, replaced 4 propellers…', 'Nota opcional: ex. Balanceamento completo, troca de 4 hélices…')}
                      rows={2}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setLoggingTaskId(null)}
                        className="px-3 h-8 rounded-xl text-[11px] font-semibold"
                        style={{ background: 'var(--z-card)', color: 'var(--z-muted)' }}
                      >
                        {tr('Cancelar', 'Cancel', 'Cancelar')}
                      </button>
                      <button
                        type="button"
                        onClick={() => completeTask(task)}
                        className="flex-1 h-8 rounded-xl text-[11px] font-bold text-white"
                        style={{ background: 'var(--color-system-green)' }}
                      >
                        {tr('Guardar en historial', 'Save to history', 'Salvar no histórico')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Maintenance History */}
        <div className="pt-2 border-t flex flex-col gap-2" style={{ borderColor: 'var(--z-border)' }}>
          <div className="flex items-center gap-1.5 text-[12px] font-bold" style={{ color: 'var(--z-text)' }}>
            <History className="w-3.5 h-3.5" style={{ color: 'var(--z-cyan)' }} />
            {tr('Historial de mantenimientos', 'Maintenance history', 'Histórico de manutenções')} ({droneLog.length})
          </div>
          {droneLog.length === 0 ? (
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
              {tr(
                'Toca «Registrar revisión» en cualquier tarea para guardar fecha, horas y notas en tu historial.',
                'Tap «Log service» on any task to record date, hours and notes in your history.',
                'Toque em «Registrar revisão» em qualquer tarefa para salvar data, horas e notas no histórico.'
              )}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {droneLog.map((e) => {
                const entryTarget = maintenanceTargetLabel(e.targetType, e.targetLabel, locale);
                return (
                <div key={e.id} className="rounded-xl px-3 py-2 flex items-start justify-between gap-2 text-[11px]" style={{ background: 'var(--z-surface)' }}>
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <p className="font-semibold" style={{ color: 'var(--z-text)' }}>{e.taskTitle}</p>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                        style={{
                          background: e.targetType === 'battery' ? 'rgba(52,199,89,0.14)' : 'rgba(10,132,255,0.12)',
                          color: e.targetType === 'battery' ? 'var(--color-system-green)' : 'var(--z-cyan)',
                        }}
                      >
                        {entryTarget}
                      </span>
                    </div>
                    <p className="font-data text-[10px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
                      {fmtDate(e.date, locale, noRecordsLabel)} · {tr('a las', 'at', 'às')} {e.hoursAtService.toFixed(1)} h
                    </p>
                    {e.notes && <p className="mt-0.5" style={{ color: 'var(--z-text)' }}>{e.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteLogEntry(e.id)}
                    className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                    style={{ color: 'var(--z-muted)' }}
                    aria-label={tr('Borrar registro de mantenimiento', 'Delete maintenance entry', 'Excluir registro de manutenção')}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

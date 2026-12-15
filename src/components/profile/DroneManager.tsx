"use client";
// "Mis drones": the pilot's aircraft, entered once and used by the flight log.
// Features a premium visual 92-drone catalog with studio aerospace illustrations by category,
// brand badges, category filter pills, and full ES/EN/PT localization.

import { useMemo, useState } from 'react';
import { ChevronRight, Plus, Loader2, Search, Wind, Clock, Radio, Scale, Check } from 'lucide-react';
import { saveDrone, deleteDrone, droneLabel, daysUntil, removeFiles, type Drone } from '@/lib/api/pilot';
import { usePilotData, patchPilotData, stateMessage } from './usePilotData';
import { Group, TextRow, Row, TextArea, Button, Note } from '@/components/ui/Form';
import PhotoStrip from './PhotoStrip';
import { DRONE_LIMITS } from '@/lib/limits';
import { KMH_PER_KT, kt } from '@/lib/units';
import { searchDroneCatalog, type CatalogDrone, type DroneCategory } from '@/lib/droneCatalog';
import { useTranslation } from '@/lib/i18n/useTranslation';

type NumField = 'flight_time_min' | 'cruise_speed_kmh' | 'radio_range_km' | 'max_gust_kmh' | 'max_wind120_kmh';

const RANGE_LIMITS: Record<NumField, { min: number; max: number }> = {
  flight_time_min:  { min: 1,   max: 300 },
  cruise_speed_kmh: { min: 1,   max: 300 },
  radio_range_km:   { min: 0.1, max: 200 },
  max_gust_kmh:     { min: 5,   max: 150 },
  max_wind120_kmh:  { min: 5,   max: 150 },
};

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

function NumRow({ label, hint, value, onChange, placeholder }: {
  label: string; hint: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return <TextRow label={label} hint={hint} type="text" inputMode="decimal" value={value} onChange={onChange} placeholder={placeholder} maxLength={6} />;
}

const CAT_THEME: Record<DroneCategory, { bg: string; accent: string }> = {
  micro:        { bg: 'linear-gradient(135deg,#0B192C 0%,#123456 100%)', accent: '#38BDF8' },
  consumer:     { bg: 'linear-gradient(135deg,#111827 0%,#1E3A5F 100%)', accent: '#60A5FA' },
  pro:          { bg: 'linear-gradient(135deg,#0F172A 0%,#1E1B4B 100%)', accent: '#818CF8' },
  enterprise:   { bg: 'linear-gradient(135deg,#18181B 0%,#3F2E18 100%)', accent: '#F59E0B' },
  agri:         { bg: 'linear-gradient(135deg,#052E16 0%,#14532D 100%)', accent: '#4ADE80' },
  fpv:          { bg: 'linear-gradient(135deg,#2A0A18 0%,#4C1D95 100%)', accent: '#F472B6' },
  'fixed-wing': { bg: 'linear-gradient(135deg,#0C1A2A 0%,#0E4D64 100%)', accent: '#2DD4BF' },
};

/** Distinct studio-lit vector silhouette per aircraft class so every catalog card looks premium. */
function DroneIllustration({ category, accent, className = 'w-full h-20' }: { category: DroneCategory; accent: string; className?: string }) {
  if (category === 'fixed-wing') {
    return (
      <svg viewBox="0 0 180 76" className={className} fill="none" aria-hidden="true">
        <ellipse cx="90" cy="60" rx="58" ry="6" fill="rgba(0,0,0,0.35)" />
        <path d="M90 14 L162 42 L158 49 L98 37 L95 54 L112 60 L110 64 L90 59 L70 64 L68 60 L85 54 L82 37 L22 49 L18 42 Z" fill="rgba(255,255,255,0.92)" />
        <path d="M90 14 L96 36 L90 54 L84 36 Z" fill={accent} opacity="0.85" />
        <circle cx="90" cy="24" r="3" fill="#0F172A" />
      </svg>
    );
  }
  if (category === 'fpv') {
    return (
      <svg viewBox="0 0 180 76" className={className} fill="none" aria-hidden="true">
        <ellipse cx="90" cy="62" rx="46" ry="5" fill="rgba(0,0,0,0.35)" />
        {/* Cinewhoop ducted guards */}
        <ellipse cx="46" cy="34" rx="22" ry="11" stroke={accent} strokeWidth="3.5" fill="rgba(255,255,255,0.08)" />
        <ellipse cx="134" cy="34" rx="22" ry="11" stroke={accent} strokeWidth="3.5" fill="rgba(255,255,255,0.08)" />
        <ellipse cx="56" cy="48" rx="18" ry="8" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" fill="rgba(255,255,255,0.06)" />
        <ellipse cx="124" cy="48" rx="18" ry="8" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" fill="rgba(255,255,255,0.06)" />
        <rect x="66" y="27" width="48" height="22" rx="9" fill="rgba(255,255,255,0.92)" />
        <circle cx="90" cy="38" r="7" fill="#0F172A" stroke={accent} strokeWidth="2" />
        <circle cx="90" cy="38" r="2.5" fill={accent} />
      </svg>
    );
  }
  if (category === 'agri') {
    return (
      <svg viewBox="0 0 180 76" className={className} fill="none" aria-hidden="true">
        <ellipse cx="90" cy="64" rx="56" ry="5" fill="rgba(0,0,0,0.35)" />
        {/* Heavy coaxial 6/8-rotor agricultural booms */}
        <line x1="22" y1="22" x2="158" y2="22" stroke="rgba(255,255,255,0.75)" strokeWidth="3" strokeLinecap="round" />
        <line x1="40" y1="30" x2="140" y2="30" stroke="rgba(255,255,255,0.55)" strokeWidth="2.5" strokeLinecap="round" />
        <ellipse cx="26" cy="18" rx="18" ry="3.5" fill={accent} opacity="0.7" />
        <ellipse cx="154" cy="18" rx="18" ry="3.5" fill={accent} opacity="0.7" />
        <ellipse cx="56" cy="24" rx="15" ry="3" fill="rgba(255,255,255,0.7)" />
        <ellipse cx="124" cy="24" rx="15" ry="3" fill="rgba(255,255,255,0.7)" />
        {/* Spray tank */}
        <rect x="70" y="24" width="40" height="24" rx="7" fill="rgba(255,255,255,0.94)" />
        <rect x="77" y="31" width="26" height="12" rx="3" fill={accent} opacity="0.85" />
        {/* Landing skids */}
        <path d="M68 48 L60 58 M112 48 L120 58 M52 58 L128 58" stroke="rgba(255,255,255,0.8)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (category === 'enterprise') {
    return (
      <svg viewBox="0 0 180 76" className={className} fill="none" aria-hidden="true">
        <ellipse cx="90" cy="64" rx="50" ry="5" fill="rgba(0,0,0,0.35)" />
        <path d="M30 24 L72 34 L108 34 L150 24" stroke="rgba(255,255,255,0.85)" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="30" cy="19" rx="22" ry="3.5" fill={accent} opacity="0.8" />
        <ellipse cx="150" cy="19" rx="22" ry="3.5" fill={accent} opacity="0.8" />
        <rect x="64" y="25" width="52" height="18" rx="5" fill="rgba(255,255,255,0.94)" />
        {/* RTK dome */}
        <rect x="82" y="18" width="16" height="7" rx="3" fill={accent} />
        {/* Dual thermal/zoom gimbal */}
        <rect x="78" y="43" width="24" height="12" rx="4" fill="#0F172A" stroke={accent} strokeWidth="1.5" />
        <circle cx="85" cy="49" r="3" fill={accent} />
        <circle cx="95" cy="49" r="3" fill="#38BDF8" />
        <path d="M64 43 L56 59 M116 43 L124 59" stroke="rgba(255,255,255,0.7)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  // Micro / Consumer / Pro foldable quadcopter
  const bodyW = category === 'micro' ? 36 : category === 'pro' ? 48 : 42;
  const bodyX = 90 - bodyW / 2;
  return (
    <svg viewBox="0 0 180 76" className={className} fill="none" aria-hidden="true">
      <ellipse cx="90" cy="61" rx="44" ry="5" fill="rgba(0,0,0,0.3)" />
      {/* Foldable arms */}
      <path d="M34 26 L72 36 M146 26 L108 36 M46 46 L72 41 M134 46 L108 41" stroke="rgba(255,255,255,0.85)" strokeWidth="3.5" strokeLinecap="round" />
      {/* Spinning rotor discs */}
      <ellipse cx="34" cy="22" rx="22" ry="3.5" fill={accent} opacity="0.78" />
      <ellipse cx="146" cy="22" rx="22" ry="3.5" fill={accent} opacity="0.78" />
      <ellipse cx="46" cy="43" rx="16" ry="2.8" fill="rgba(255,255,255,0.55)" />
      <ellipse cx="134" cy="43" rx="16" ry="2.8" fill="rgba(255,255,255,0.55)" />
      {/* Sleek fuselage */}
      <rect x={bodyX} y="29" width={bodyW} height="17" rx="8" fill="rgba(255,255,255,0.95)" />
      {/* Gimbal camera */}
      <circle cx="90" cy="47" r="6" fill="#0F172A" stroke={accent} strokeWidth="2" />
      <circle cx="90" cy="47" r="2.2" fill={accent} />
      {category === 'pro' && (
        <>
          <circle cx="82" cy="36" r="2" fill={accent} />
          <circle cx="98" cy="36" r="2" fill={accent} />
        </>
      )}
    </svg>
  );
}

function guessCategory(drone: Drone): DroneCategory {
  const txt = `${drone.manufacturer ?? ''} ${drone.model}`.toLowerCase();
  if (/agras|t40|t50|t30|t25|t20|xag|3m|multispectral/.test(txt)) return 'agri';
  if (/avata|fpv|cinewhoop|o3|nazgul|geprc|iflight/.test(txt)) return 'fpv';
  if (/wingtra|ebee|sensefly|fixed/.test(txt)) return 'fixed-wing';
  if (/matrice|m30|m350|m300|enterprise|thermal|rtk|skydio x|alta|astro/.test(txt)) return 'enterprise';
  if ((drone.mtow_g ?? 500) <= 250 || /mini|neo|flip|atom/.test(txt)) return 'micro';
  if (/mavic 3|air 3|inspire|evo ii|evo max|phantom/.test(txt)) return 'pro';
  return 'consumer';
}

export default function DroneManager() {
  const { tr } = useTranslation();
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
    <div className="flex flex-col gap-4 pb-6">
      {blocked && <Note tone="warn">{blocked}</Note>}
      {state === 'loading' && drones.length === 0 && (
        <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--z-muted)' }} /></div>
      )}
      {active.length > 0 && (
        <Group title={tr('En uso', 'Active fleet', 'Em uso')}>
          {active.map((d) => <DroneRow key={d.id} drone={d} onOpen={() => setEditing(d)} />)}
        </Group>
      )}
      {retired.length > 0 && (
        <Group title={tr('Retirados', 'Retired', 'Aposentados')}>
          {retired.map((d) => <DroneRow key={d.id} drone={d} onOpen={() => setEditing(d)} />)}
        </Group>
      )}
      {state !== 'loading' && drones.length === 0 && (
        <div
          className="rounded-[24px] p-6 text-center flex flex-col items-center gap-2"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <div className="w-28 h-16 rounded-2xl flex items-center justify-center mb-1" style={{ background: CAT_THEME.pro.bg }}>
            <DroneIllustration category="pro" accent={CAT_THEME.pro.accent} className="w-24 h-12" />
          </div>
          <p className="text-[15px] font-bold" style={{ color: 'var(--z-text)' }}>
            {tr('Tu hangar está vacío', 'Your hangar is empty', 'Seu hangar está vazio')}
          </p>
          <p className="text-[13px] max-w-sm" style={{ color: 'var(--z-muted)' }}>
            {tr(
              'Agrega tu primer dron desde nuestro catálogo visual de 92 modelos para configurar automáticamente sus límites de viento y alcance.',
              'Add your first drone from our visual 92-model catalog to auto-fill wind limits, weight and flight range.',
              'Adicione seu primeiro drone do nosso catálogo visual com 92 modelos para preencher automaticamente limites de vento e alcance.'
            )}
          </p>
        </div>
      )}
      <Button full onClick={() => setEditing(blankDrone())} disabled={!canSave}>
        <Plus className="w-4 h-4" /> {tr('Agregar dron', 'Add drone', 'Adicionar drone')}
      </Button>
    </div>
  );
}

function DroneRow({ drone, onOpen }: { drone: Drone; onOpen: () => void }) {
  const { tr } = useTranslation();
  const left = drone.registration_expires ? daysUntil(drone.registration_expires) : null;
  const cat = guessCategory(drone);
  const theme = CAT_THEME[cat];
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full flex items-center gap-3 px-3.5 py-3 border-b last:border-b-0 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
      style={{ borderColor: 'var(--z-border)' }}
    >
      <div className="w-14 h-11 rounded-xl flex items-center justify-center shrink-0 overflow-hidden" style={{ background: theme.bg }}>
        <DroneIllustration category={cat} accent={theme.accent} className="w-12 h-9" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[15px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>
          {droneLabel(drone) || tr('Dron sin nombre', 'Unnamed drone', 'Drone sem nome')}
        </p>
        <p className="text-[12px] truncate" style={{ color: left != null && left <= 30 ? 'var(--color-system-orange)' : 'var(--z-muted)' }}>
          {drone.serial_number
            ? `${tr('Serie', 'Serial', 'Série')} ${drone.serial_number}`
            : tr('Sin número de serie', 'No serial number', 'Sem número de série')}
          {drone.mtow_g ? ` · ${drone.mtow_g >= 1000 ? `${(drone.mtow_g / 1000).toFixed(2)} kg` : `${drone.mtow_g} g`}` : ''}
          {left != null && left < 0 && ` · ${tr('registro vencido', 'registration expired', 'registro vencido')}`}
          {left != null && left >= 0 && left <= 30 && ` · ${tr(`registro vence en ${left} días`, `registration expires in ${left} days`, `registro vence em ${left} dias`)}`}
        </p>
      </div>
      <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
    </button>
  );
}

function DroneEditor({ initial, canSave, onDone }: { initial: Omit<Drone, 'user_id'>; canSave: boolean; onDone: () => void }) {
  const { tr } = useTranslation();
  const { drones } = usePilotData();
  const [d, setD] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !drones.some((x) => x.id === initial.id);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catFilter, setCatFilter] = useState<DroneCategory | 'all'>('all');
  const [showCatalog, setShowCatalog] = useState(isNew);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const up = (patch: Partial<Drone>) => setD((prev) => ({ ...prev, ...patch }));
  const txt = (v: string) => (v.trim() ? v : null);

  const [start] = useState<Record<NumField, string>>(() => ({
    flight_time_min: initial.flight_time_min != null ? String(initial.flight_time_min) : '',
    cruise_speed_kmh: initial.cruise_speed_kmh != null ? String(initial.cruise_speed_kmh) : '',
    radio_range_km: initial.radio_range_km != null ? String(initial.radio_range_km) : '',
    max_gust_kmh: initial.max_gust_kmh != null ? String(kt(initial.max_gust_kmh)) : '',
    max_wind120_kmh: initial.max_wind120_kmh != null ? String(kt(initial.max_wind120_kmh)) : '',
  }));
  const [num, setNum] = useState(start);
  const setField = (k: NumField) => (v: string) => setNum((prev) => ({ ...prev, [k]: v }));

  const catLabels: Record<DroneCategory | 'all', string> = {
    all: tr('Todos', 'All', 'Todos'),
    micro: tr('Micro <250g', 'Micro <250g', 'Micro <250g'),
    consumer: tr('Consumo', 'Consumer', 'Consumo'),
    pro: tr('Pro / Cine', 'Pro / Cine', 'Pro / Cine'),
    enterprise: tr('Enterprise', 'Enterprise', 'Enterprise'),
    agri: tr('Agrícola', 'Agri', 'Agrícola'),
    fpv: 'FPV',
    'fixed-wing': tr('Ala fija', 'Fixed-Wing', 'Asa fixa'),
  };

  const catalogResults = useMemo(() => {
    const base = searchDroneCatalog(catalogQuery);
    return catFilter === 'all' ? base : base.filter((c) => c.category === catFilter);
  }, [catalogQuery, catFilter]);

  const applyCatalogDrone = (c: CatalogDrone) => {
    setPickedId(c.id);
    up({
      manufacturer: c.manufacturer,
      model: c.model,
      mtow_g: c.mtowG,
    });
    setNum({
      flight_time_min: String(c.flightTimeMin),
      cruise_speed_kmh: String(c.cruiseSpeedKmh),
      radio_range_km: String(c.radioRangeKm),
      max_gust_kmh: String(kt(c.maxWindKmh)),
      max_wind120_kmh: String(kt(Math.round(c.maxWindKmh * 1.1))),
    });
    setShowCatalog(false);
    setCatalogQuery('');
  };

  const rangeErrorFor = (k: NumField): string => {
    switch (k) {
      case 'flight_time_min': return tr('Tiempo de vuelo: entre 1 y 300 minutos.', 'Flight time: between 1 and 300 minutes.', 'Tempo de voo: entre 1 e 300 minutos.');
      case 'cruise_speed_kmh': return tr('Velocidad: entre 1 y 300 km/h.', 'Cruise speed: between 1 and 300 km/h.', 'Velocidade: entre 1 e 300 km/h.');
      case 'radio_range_km': return tr('Alcance de la radio: entre 0,1 y 200 km.', 'Radio range: between 0.1 and 200 km.', 'Alcance do rádio: entre 0,1 e 200 km.');
      case 'max_gust_kmh': return tr('Ráfagas máximas: entre 3 y 81 kt.', 'Max gusts: between 3 and 81 kt.', 'Rajadas máximas: entre 3 e 81 kt.');
      case 'max_wind120_kmh': return tr('Viento máximo a 400 ft: entre 3 y 81 kt.', 'Max wind at 400 ft: between 3 and 81 kt.', 'Vento máximo a 400 ft: entre 3 e 81 kt.');
    }
  };

  const readNumbers = (): { values: Pick<Drone, NumField> } | { error: string } => {
    const values = {} as Pick<Drone, NumField>;
    for (const k of Object.keys(RANGE_LIMITS) as NumField[]) {
      const raw = num[k];
      if (!raw.trim()) { values[k] = null; continue; }
      if (raw === start[k] && initial[k] != null) { values[k] = initial[k]; continue; }
      let v = parseNum(raw);
      if (v === null) return { error: `${rangeErrorFor(k).split(':')[0]}: ${tr('escribe solo un número.', 'enter a valid number.', 'digite apenas um número.')}` };
      if (k === 'max_gust_kmh' || k === 'max_wind120_kmh') v = Math.round(v * KMH_PER_KT * 10) / 10;
      if (k === 'flight_time_min') v = Math.round(v);
      if (v < RANGE_LIMITS[k].min || v > RANGE_LIMITS[k].max) return { error: rangeErrorFor(k) };
      values[k] = v;
    }
    return { values };
  };

  const save = async () => {
    if (!d.model.trim()) { setError(tr('Escribe el modelo del dron.', 'Enter the drone model.', 'Informe o modelo do drone.')); return; }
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
      onDone();
    } else {
      setError(stateMessage(res.state) ?? tr('No se pudo guardar el dron.', 'Could not save drone.', 'Não foi possível salvar o drone.'));
    }
  };

  const remove = async () => {
    if (!window.confirm(tr('¿Borrar este dron? Los vuelos ya registrados conservan su nombre.', 'Delete this drone? Previously logged flights keep its name.', 'Excluir este drone? Os voos já registrados mantêm o nome.'))) return;
    setSaving(true);
    const res = await deleteDrone(d.id);
    setSaving(false);
    if (res.data) {
      const files = Array.from(new Set([...initial.photo_paths, ...d.photo_paths]));
      if (files.length) removeFiles(files);
      patchPilotData({ drones: drones.filter((x) => x.id !== d.id) });
      onDone();
    } else setError(stateMessage(res.state) ?? tr('No se pudo borrar el dron.', 'Could not delete drone.', 'Não foi possível excluir o drone.'));
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      <button type="button" onClick={onDone} className="self-start text-[15px]" style={{ color: 'var(--z-cyan)' }}>
        ‹ {tr('Mis drones', 'My drones', 'Meus drones')}
      </button>

      {/* Premium Visual 92-Drone Catalog */}
      <div className="rounded-[24px] p-4 flex flex-col gap-3" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[14px] font-bold" style={{ color: 'var(--z-text)' }}>
              {tr('Catálogo visual de drones (92 modelos)', 'Visual Drone Catalog (92 models)', 'Catálogo visual de drones (92 modelos)')}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
              {tr('Elige tu aeronave para autocompletar peso, viento máximo y alcance.', 'Select your aircraft to auto-fill weight, wind limits and range.', 'Escolha sua aeronave para preencher peso, limite de vento e alcance.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCatalog((v) => !v)}
            className="px-3 h-8 rounded-full text-[11px] font-bold shrink-0"
            style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)', border: '1px solid var(--z-border)' }}
          >
            {showCatalog ? tr('Ocultar', 'Hide', 'Ocultar') : tr('Explorar catálogo', 'Browse catalog', 'Explorar catálogo')}
          </button>
        </div>

        {showCatalog && (
          <>
            <div className="flex items-center gap-2 rounded-xl px-3 h-10" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
              <input
                type="text"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder={tr('Buscar DJI Mini 4 Pro, Air 3S, Matrice, Agras, Autel, Avata…', 'Search DJI Mini 4 Pro, Air 3S, Matrice, Agras, Autel, Avata…', 'Buscar DJI Mini 4 Pro, Air 3S, Matrice, Agras, Autel, Avata…')}
                className="flex-1 bg-transparent outline-none text-[13px]"
                style={{ color: 'var(--z-text)' }}
              />
            </div>

            {/* Category filter pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {(['all', 'micro', 'consumer', 'pro', 'enterprise', 'agri', 'fpv', 'fixed-wing'] as const).map((cat) => {
                const active = catFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatFilter(cat)}
                    className="px-3 py-1 rounded-full text-[11px] font-bold shrink-0 transition"
                    style={{
                      background: active ? 'var(--color-system-blue)' : 'var(--z-surface)',
                      color: active ? '#ffffff' : 'var(--z-text-2)',
                      border: `1px solid ${active ? 'var(--color-system-blue)' : 'var(--z-border)'}`,
                    }}
                  >
                    {catLabels[cat]}
                  </button>
                );
              })}
            </div>

            {/* Visual card grid */}
            <div className="max-h-[420px] overflow-y-auto pr-0.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {catalogResults.map((c) => {
                const theme = CAT_THEME[c.category];
                const selected = pickedId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => applyCatalogDrone(c)}
                    className="group rounded-[20px] overflow-hidden text-left flex flex-col transition-transform active:scale-[0.98]"
                    style={{
                      background: 'var(--z-surface)',
                      border: `1.5px solid ${selected ? 'var(--color-system-blue)' : 'var(--z-border)'}`,
                    }}
                  >
                    <div className="relative px-3 pt-2.5 pb-1.5 flex flex-col" style={{ background: theme.bg }}>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 text-white">
                          {c.manufacturer}
                        </span>
                        <span
                          className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                          style={{ background: `${theme.accent}2A`, color: theme.accent }}
                        >
                          {catLabels[c.category]}
                        </span>
                      </div>
                      <DroneIllustration category={c.category} accent={theme.accent} className="w-full h-16 transition-transform duration-200 group-hover:scale-105" />
                    </div>

                    <div className="p-3 flex flex-col gap-2 flex-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <p className="text-[13px] font-bold leading-snug" style={{ color: 'var(--z-text)' }}>
                          {c.model}
                        </p>
                        {selected && (
                          <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white" style={{ background: 'var(--color-system-blue)' }}>
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[10px] font-data mt-auto" style={{ color: 'var(--z-muted)' }}>
                        <span className="flex items-center gap-1">
                          <Scale className="w-3 h-3 shrink-0" />
                          {c.mtowG >= 1000 ? `${(c.mtowG / 1000).toFixed(2)} kg` : `${c.mtowG} g`}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          {c.flightTimeMin} min
                        </span>
                        <span className="flex items-center gap-1">
                          <Wind className="w-3 h-3 shrink-0" />
                          {kt(c.maxWindKmh)} kt
                        </span>
                        <span className="flex items-center gap-1">
                          <Radio className="w-3 h-3 shrink-0" />
                          {c.radioRangeKm} km
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
              {catalogResults.length === 0 && (
                <p className="col-span-full text-center text-[12px] py-6" style={{ color: 'var(--z-muted)' }}>
                  {tr('No encontramos ese modelo. Puedes llenarlo manualmente abajo.', 'Model not found. You can enter it manually below.', 'Modelo não encontrado. Você pode preencher manualmente abaixo.')}
                </p>
              )}
            </div>
          </>
        )}
      </div>

      <Group title={tr('Fotos', 'Photos', 'Fotos')}>
        <PhotoStrip folder="drones" paths={d.photo_paths} onChange={(p) => up({ photo_paths: p })} disabled={!canSave} />
      </Group>
      <Group title={tr('Dron', 'Drone', 'Drone')}>
        <TextRow label={tr('Fabricante', 'Manufacturer', 'Fabricante')} value={d.manufacturer ?? ''} onChange={(v) => up({ manufacturer: txt(v) })} placeholder="DJI" />
        <TextRow label={tr('Modelo', 'Model', 'Modelo')} value={d.model} onChange={(v) => up({ model: v })} placeholder="Mavic 3 Pro" />
        <TextRow label={tr('Nombre corto', 'Nickname', 'Apelido')} value={d.nickname ?? ''} onChange={(v) => up({ nickname: txt(v) })} placeholder={tr('Opcional', 'Optional', 'Opcional')} />
        <TextRow label={tr('Número de serie', 'Serial number', 'Número de série')} value={d.serial_number ?? ''} onChange={(v) => up({ serial_number: txt(v) })} />
        <TextRow
          label={tr('Peso al despegue', 'Takeoff weight', 'Peso de decolagem')} hint={tr('gramos', 'grams', 'gramas')} type="number" inputMode="numeric"
          value={d.mtow_g != null ? String(d.mtow_g) : ''}
          onChange={(v) => up({ mtow_g: v ? Math.max(1, Math.round(Number(v))) || null : null })}
        />
      </Group>
      <Group title={tr('Vuelo y alcance', 'Flight & range', 'Voo e alcance')} footer={tr('Para los círculos de alcance del mapa. Pon el tiempo real de batería.', 'Used for map range rings. Enter real-world battery duration.', 'Para os círculos de alcance no mapa. Informe o tempo real da bateria.')}>
        <NumRow label={tr('Tiempo de vuelo', 'Flight time', 'Tempo de voo')} hint={tr('minutos', 'minutes', 'minutos')} value={num.flight_time_min} onChange={setField('flight_time_min')} placeholder="25" />
        <NumRow label={tr('Velocidad de crucero', 'Cruise speed', 'Velocidade de cruzeiro')} hint="km/h" value={num.cruise_speed_kmh} onChange={setField('cruise_speed_kmh')} placeholder="40" />
        <NumRow label={tr('Alcance de la radio', 'Radio range', 'Alcance do rádio')} hint="km" value={num.radio_range_km} onChange={setField('radio_range_km')} placeholder="8" />
      </Group>
      <Group
        title={tr('Tus límites de viento', 'Your wind limits', 'Seus limites de vento')}
        footer={tr(`Si tu dron es el habitual, la decisión usa estos límites. Vacío = app (${kt(DRONE_LIMITS.gustsKmh)} kt).`, `Used for GO/NO-GO when this drone is active. Blank = app default (${kt(DRONE_LIMITS.gustsKmh)} kt).`, `Usado na decisão quando este drone está ativo. Vazio = padrão (${kt(DRONE_LIMITS.gustsKmh)} kt).`)}
      >
        <NumRow label={tr('Ráfagas máximas', 'Max gusts', 'Rajadas máximas')} hint={tr('nudos', 'knots', 'nós')} value={num.max_gust_kmh} onChange={setField('max_gust_kmh')} placeholder={String(kt(DRONE_LIMITS.gustsKmh))} />
        <NumRow label={tr('Viento máx. a 400 ft', 'Max wind at 400 ft', 'Vento máx. a 400 ft')} hint={tr('nudos', 'knots', 'nós')} value={num.max_wind120_kmh} onChange={setField('max_wind120_kmh')} placeholder={String(kt(DRONE_LIMITS.wind120mKmh))} />
      </Group>
      <Group title={tr('Registro ante la autoridad', 'Aviation registration', 'Registro aeronáutico')} footer={tr('La app te avisa 30 días antes de que venza.', 'The app alerts you 30 days before expiry.', 'O app avisa 30 dias antes do vencimento.')}>
        <TextRow label={tr('Matrícula o registro', 'Registration #', 'Matrícula ou registro')} value={d.registration ?? ''} onChange={(v) => up({ registration: txt(v) })} />
        <TextRow label={tr('Vence', 'Expires', 'Vencimento')} type="date" value={d.registration_expires ?? ''} onChange={(v) => up({ registration_expires: v || null })} />
      </Group>
      <Group title={tr('Notas', 'Notes', 'Notas')}>
        <TextArea value={d.notes ?? ''} onChange={(v) => up({ notes: txt(v) })} placeholder={tr('Mantenimiento, hélices, firmware…', 'Maintenance, props, firmware…', 'Manutenção, hélices, firmware…')} />
      </Group>
      {!isNew && (
        <Group>
          <Row label={tr('Retirado', 'Retired', 'Aposentado')}>
            <input type="checkbox" className="ml-auto w-5 h-5" checked={d.retired} onChange={(e) => up({ retired: e.target.checked })} />
          </Row>
        </Group>
      )}
      {error && <Note tone="error">{error}</Note>}
      <Button full onClick={save} disabled={saving || !canSave}>{saving ? tr('Guardando…', 'Saving…', 'Salvando…') : tr('Guardar dron', 'Save drone', 'Salvar drone')}</Button>
      {!isNew && <Button full tone="danger" onClick={remove} disabled={saving || !canSave}>{tr('Borrar dron', 'Delete drone', 'Excluir drone')}</Button>}
    </div>
  );
}

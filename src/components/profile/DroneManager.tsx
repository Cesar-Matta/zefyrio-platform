"use client";
// "Mis drones": the pilot's aircraft, entered once and used by the flight log.
// Features a premium visual 92-drone catalog with studio aerospace illustrations by category,
// brand badges, category filter pills, and full ES/EN/PT localization.

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Loader2, Search, Wind, Clock, Radio, Scale, Check } from 'lucide-react';
import { saveDrone, deleteDrone, droneLabel, daysUntil, removeFiles, type Drone } from '@/lib/api/pilot';
import { usePilotData, patchPilotData, stateMessage, usePilotSettings, savePilotSettings } from './usePilotData';
import { ALL_GNSS, constellationsFor, type Gnss } from '@/lib/droneGnss';
import { Group, TextRow, SelectRow, Row, TextArea, Button, Note } from '@/components/ui/Form';
import PhotoStrip from './PhotoStrip';
import { DRONE_LIMITS } from '@/lib/limits';
import { KMH_PER_KT, kt } from '@/lib/units';
import { searchDroneCatalog, matchCatalogDrone, type CatalogDrone, type DroneCategory } from '@/lib/droneCatalog';
import { getDronePhoto } from '@/lib/dronePhotos';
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

/** Verified model photograph — renders nothing if this model has no dedicated photo yet. */
function DronePhoto({
  catalogId,
  alt,
  className = 'w-full h-24',
}: {
  catalogId?: string | null;
  alt: string;
  className?: string;
}) {
  const src = getDronePhoto(catalogId);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`${className} object-cover`}
    />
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

export default function DroneManager({ startAdding = false }: { startAdding?: boolean } = {}) {
  const { tr } = useTranslation();
  const { drones, state } = usePilotData();
  const [editing, setEditing] = useState<Omit<Drone, 'user_id'> | null>(() => (startAdding ? blankDrone() : null));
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
          <div className="w-36 h-24 rounded-2xl overflow-hidden mb-1" style={{ background: CAT_THEME.pro.bg }}>
            <DronePhoto catalogId="dji-mini-4k" alt="DJI Mini 4K" className="w-full h-full" />
          </div>
          <p className="text-[15px] font-bold" style={{ color: 'var(--z-text)' }}>
            {tr('Tu hangar está vacío', 'Your hangar is empty', 'Seu hangar está vazio')}
          </p>
          <p className="text-[13px] max-w-sm" style={{ color: 'var(--z-muted)' }}>
            {tr(
              'Agrega tu dron para conocer sus límites de viento, peso y alcance.',
              'Add your drone to configure its wind limits, weight and flight range.',
              'Adicione seu drone para configurar seus limites de vento, peso e alcance.'
            )}
          </p>
        </div>
      )}
      <Button full onClick={() => setEditing(blankDrone())}>
        <Plus className="w-4 h-4" /> {tr('Agregar dron', 'Add drone', 'Adicionar drone')}
      </Button>
    </div>
  );
}

function DroneRow({ drone, onOpen }: { drone: Drone; onOpen: () => void }) {
  const { tr } = useTranslation();
  const left = drone.registration_expires ? daysUntil(drone.registration_expires) : null;
  const matched = matchCatalogDrone(drone);
  const cat = matched?.category ?? guessCategory(drone);
  const theme = CAT_THEME[cat];
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full flex items-center gap-3 px-3.5 py-3 border-b last:border-b-0 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
      style={{ borderColor: 'var(--z-border)' }}
    >
      <div className="w-16 h-12 rounded-xl shrink-0 overflow-hidden flex items-center justify-center" style={{ background: theme.bg }}>
        {getDronePhoto(matched?.id) ? (
          <DronePhoto catalogId={matched?.id} alt={droneLabel(drone) || 'Drone'} className="w-full h-full" />
        ) : (
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/80">
            {(drone.manufacturer || 'RPAS').slice(0, 5)}
          </span>
        )}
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
  const [editorTab, setEditorTab] = useState<'catalog' | 'datos' | 'vuelo' | 'registro'>(isNew ? 'catalog' : 'datos');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catFilter, setCatFilter] = useState<DroneCategory | 'all'>('all');
  const [catalogPage, setCatalogPage] = useState(1);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customBrand, setCustomBrand] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [customCat, setCustomCat] = useState<DroneCategory>('consumer');
  const PAGE_SIZE = 8;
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

  const totalPages = Math.max(1, Math.ceil(catalogResults.length / PAGE_SIZE));
  const safePage = Math.min(catalogPage, totalPages);
  const pagedCatalog = catalogResults.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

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
    setEditorTab('datos');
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
      if (gnssPick) {
        const where = await savePilotSettings({ ...settings, droneGnss: { ...(settings.droneGnss ?? {}), [res.data.id]: gnssPick } });
        if (where === 'not_saved') {
          setError(tr('El dron se guardó, pero los satélites no: no hay conexión con tu cuenta. Vuelve a guardar en un momento.', 'The drone was saved, but its satellites were not: no connection to your account. Save again in a moment.', 'O drone foi salvo, mas os satélites não: sem conexão com sua conta. Salve novamente em instantes.'));
          return;
        }
      }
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

  const CATEGORY_DEFAULTS: Record<DroneCategory, { mtowG: number; flightTimeMin: number; cruiseSpeedKmh: number; radioRangeKm: number; maxWindKmh: number }> = {
    micro:       { mtowG: 249,  flightTimeMin: 30, cruiseSpeedKmh: 45, radioRangeKm: 10, maxWindKmh: 38 },
    consumer:    { mtowG: 650,  flightTimeMin: 34, cruiseSpeedKmh: 55, radioRangeKm: 12, maxWindKmh: 38 },
    pro:         { mtowG: 950,  flightTimeMin: 40, cruiseSpeedKmh: 65, radioRangeKm: 15, maxWindKmh: 43 },
    enterprise:  { mtowG: 3800, flightTimeMin: 42, cruiseSpeedKmh: 65, radioRangeKm: 15, maxWindKmh: 48 },
    agri:        { mtowG: 25000, flightTimeMin: 18, cruiseSpeedKmh: 36, radioRangeKm: 5,  maxWindKmh: 36 },
    fpv:         { mtowG: 600,  flightTimeMin: 12, cruiseSpeedKmh: 90, radioRangeKm: 4,  maxWindKmh: 45 },
    'fixed-wing':{ mtowG: 1800, flightTimeMin: 60, cruiseSpeedKmh: 70, radioRangeKm: 15, maxWindKmh: 45 },
  };

  const openCustomCreator = () => {
    const q = catalogQuery.trim();
    if (q) {
      const parts = q.split(/\s+/);
      if (parts.length >= 2) {
        setCustomBrand(parts[0]);
        setCustomModel(parts.slice(1).join(' '));
      } else {
        setCustomBrand('');
        setCustomModel(q);
      }
    }
    if (catFilter !== 'all') setCustomCat(catFilter);
    setCustomOpen(true);
  };

  const createCustomDrone = async (saveNow: boolean) => {
    const model = customModel.trim();
    if (!model) {
      setError(tr('Escribe el modelo de tu dron.', 'Enter your drone model.', 'Informe o modelo do seu drone.'));
      return;
    }
    const brand = customBrand.trim() || null;
    const def = CATEGORY_DEFAULTS[customCat];
    const nextDrone: Omit<Drone, 'user_id'> = {
      ...d,
      manufacturer: brand,
      model,
      mtow_g: def.mtowG,
      flight_time_min: def.flightTimeMin,
      cruise_speed_kmh: def.cruiseSpeedKmh,
      radio_range_km: def.radioRangeKm,
      max_gust_kmh: def.maxWindKmh,
      max_wind120_kmh: Math.round(def.maxWindKmh * 1.1),
    };
    setPickedId(null);
    setD(nextDrone);
    setNum({
      flight_time_min: String(def.flightTimeMin),
      cruise_speed_kmh: String(def.cruiseSpeedKmh),
      radio_range_km: String(def.radioRangeKm),
      max_gust_kmh: String(kt(def.maxWindKmh)),
      max_wind120_kmh: String(kt(Math.round(def.maxWindKmh * 1.1))),
    });
    setCustomOpen(false);
    setError(null);

    if (!saveNow || !canSave) {
      setEditorTab('datos');
      return;
    }
    setSaving(true);
    const res = await saveDrone(nextDrone);
    setSaving(false);
    if (res.data) {
      patchPilotData({ drones: [...drones.filter((x) => x.id !== res.data!.id), res.data] });
      onDone();
    } else {
      setError(stateMessage(res.state) ?? tr('No se pudo guardar el dron.', 'Could not save drone.', 'Não foi possível salvar o drone.'));
      setEditorTab('datos');
    }
  };

  const editorTabs: Array<{ id: 'catalog' | 'datos' | 'vuelo' | 'registro'; label: string }> = [
    { id: 'catalog', label: tr('Catálogo', 'Catalog', 'Catálogo') },
    { id: 'datos', label: tr('Datos', 'Details', 'Dados') },
    { id: 'vuelo', label: tr('Vuelo y límites', 'Flight & limits', 'Voo e limites') },
    { id: 'registro', label: tr('Registro', 'Registration', 'Registro') },
  ];

  return (
    <div className="flex flex-col gap-3.5 pb-20">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onDone} className="text-[15px] font-medium" style={{ color: 'var(--z-cyan)' }}>
          ‹ {tr('Mis drones', 'My drones', 'Meus drones')}
        </button>
        {d.model && (
          <span className="text-[12px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
            {[d.manufacturer, d.model].filter(Boolean).join(' ')}
          </span>
        )}
      </div>

      {/* 4-Tab Editor Navigation (zero endless scroll) */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        {editorTabs.map((t) => {
          const active = editorTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setEditorTab(t.id)}
              className="h-9 px-1.5 rounded-xl text-[11px] font-bold truncate transition"
              style={{
                background: active ? 'var(--z-cyan)' : 'transparent',
                color: active ? '#ffffff' : 'var(--z-muted)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Paginated 92-Drone Catalog */}
      {editorTab === 'catalog' && (
        <div className="rounded-[22px] p-3.5 flex flex-col gap-3" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}>
          <div className="flex items-center gap-2 rounded-xl px-3 h-10" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
            <input
              type="text"
              value={catalogQuery}
              onChange={(e) => { setCatalogQuery(e.target.value); setCatalogPage(1); }}
              placeholder={tr('Buscar DJI Mini 4 Pro, Air 3S, Matrice, Agras, Autel…', 'Search DJI Mini 4 Pro, Air 3S, Matrice, Agras, Autel…', 'Buscar DJI Mini 4 Pro, Air 3S, Matrice, Agras, Autel…')}
              className="flex-1 bg-transparent outline-none text-[13px]"
              style={{ color: 'var(--z-text)' }}
            />
          </div>

          {/* Unlisted custom drone trigger */}
          {!customOpen ? (
            <button
              type="button"
              onClick={openCustomCreator}
              className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-left transition active:scale-[0.99]"
              style={{
                background: 'rgba(10,132,255,0.08)',
                border: '1px dashed var(--color-system-blue)',
                color: 'var(--color-system-blue)',
              }}
            >
              <span className="text-[12px] font-bold flex items-center gap-1.5 min-w-0 truncate">
                <Plus className="w-4 h-4 shrink-0" />
                {catalogQuery.trim()
                  ? tr(`¿No está? Crear «${catalogQuery.trim()}» automáticamente`, `Not listed? Create "${catalogQuery.trim()}" automatically`, `Não encontrou? Criar «${catalogQuery.trim()}» automaticamente`)
                  : tr('Mi dron no está en la lista · Crear automáticamente', 'My drone is not listed · Create automatically', 'Meu drone não está na lista · Criar automaticamente')}
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <Group title={tr('Crear dron que no está en la lista', 'Create unlisted drone', 'Criar drone fora da lista')}>
              <TextRow
                label={tr('Marca', 'Brand', 'Marca')}
                value={customBrand}
                onChange={setCustomBrand}
                placeholder={tr('Ej. DJI, Autel, BetaFPV, Propio', 'e.g. DJI, Autel, BetaFPV, Custom', 'Ex: DJI, Autel, BetaFPV, Próprio')}
              />
              <TextRow
                label={tr('Modelo', 'Model', 'Modelo')}
                value={customModel}
                onChange={setCustomModel}
                placeholder={tr('Ej. Phantom 3, Pavo20, Dron armado 5"', 'e.g. Phantom 3, Pavo20, Custom 5"', 'Ex: Phantom 3, Pavo20, Drone 5"')}
              />
              <SelectRow
                label={tr('Tipo de dron', 'Drone type', 'Tipo de drone')}
                value={customCat}
                onChange={(v) => setCustomCat((v || 'consumer') as DroneCategory)}
                options={[
                  { value: 'micro', label: tr('Micro (< 250 g)', 'Micro (< 250 g)', 'Micro (< 250 g)') },
                  { value: 'consumer', label: tr('Consumo / Recreativo', 'Consumer / Recreational', 'Consumo / Recreativo') },
                  { value: 'pro', label: tr('Profesional / Cine', 'Pro / Cinema', 'Profissional / Cinema') },
                  { value: 'enterprise', label: tr('Enterprise / Inspección', 'Enterprise / Inspection', 'Enterprise / Inspeção') },
                  { value: 'agri', label: tr('Agrícola / Fumigación', 'Agriculture / Spraying', 'Agrícola / Pulverização') },
                  { value: 'fpv', label: 'FPV' },
                  { value: 'fixed-wing', label: tr('Ala fija / Mapeo', 'Fixed-Wing / Mapping', 'Asa fixa / Mapeamento') },
                ]}
              />
              <p className="px-3.5 py-2 text-[11px]" style={{ color: 'var(--z-muted)' }}>
                {tr(
                  'Se asignan límites seguros de viento, peso y autonomía automáticamente según el tipo elegido. Podrás ajustarlos después si quieres.',
                  'Safe wind, weight and flight-time defaults are assigned automatically based on the selected type. You can adjust them anytime.',
                  'Limites seguros de vento, peso e autonomia são preenchidos automaticamente conforme o tipo escolhido. Você poderá ajustar depois.'
                )}
              </p>
              <div className="flex flex-wrap gap-2 p-3">
                <Button tone="plain" onClick={() => setCustomOpen(false)}>{tr('Cancelar', 'Cancel', 'Cancelar')}</Button>
                <Button tone="plain" disabled={!customModel.trim() || saving} onClick={() => createCustomDrone(false)}>
                  {tr('Editar detalles', 'Edit details', 'Editar detalhes')}
                </Button>
                <div className="flex-1 min-w-[160px]">
                  <Button full disabled={!customModel.trim() || saving} onClick={() => createCustomDrone(true)}>
                    {saving
                      ? <Loader2 className="w-4 h-4 animate-spin inline" />
                      : tr('Crear y guardar', 'Create & save', 'Criar e salvar')}
                  </Button>
                </div>
              </div>
            </Group>
          )}

          {/* Category filter pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {(['all', 'micro', 'consumer', 'pro', 'enterprise', 'agri', 'fpv', 'fixed-wing'] as const).map((cat) => {
              const active = catFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => { setCatFilter(cat); setCatalogPage(1); }}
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

          {/* Paginated count + page controls */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
            <span>
              {tr(
                `${catalogResults.length} modelos · Pág. ${safePage}/${totalPages}`,
                `${catalogResults.length} models · Page ${safePage}/${totalPages}`,
                `${catalogResults.length} modelos · Pág. ${safePage}/${totalPages}`
              )}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                  className="px-2 h-7 rounded-lg inline-flex items-center gap-0.5 font-semibold disabled:opacity-35"
                  style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> {tr('Ant.', 'Prev', 'Ant.')}
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCatalogPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2 h-7 rounded-lg inline-flex items-center gap-0.5 font-semibold disabled:opacity-35"
                  style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                >
                  {tr('Sig.', 'Next', 'Próx.')} <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* 8-card paginated grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {pagedCatalog.map((c) => {
              const theme = CAT_THEME[c.category];
              const selected = pickedId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => applyCatalogDrone(c)}
                  className="group rounded-[18px] overflow-hidden text-left flex flex-col transition-transform active:scale-[0.98]"
                  style={{
                    background: 'var(--z-surface)',
                    border: `1.5px solid ${selected ? 'var(--color-system-blue)' : 'var(--z-border)'}`,
                  }}
                >
                  {getDronePhoto(c.id) ? (
                    <div className="relative h-24 overflow-hidden" style={{ background: theme.bg }}>
                      <DronePhoto
                        catalogId={c.id}
                        alt={`${c.manufacturer} ${c.model}`}
                        className="w-full h-full transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 top-0 p-1.5 flex items-center justify-between gap-1 bg-gradient-to-b from-black/70 via-black/30 to-transparent">
                        <span className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-black/55 text-white">
                          {c.manufacturer}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="px-2.5 pt-2.5 pb-0.5 flex items-center justify-between gap-1">
                      <span
                        className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-full"
                        style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                      >
                        {c.manufacturer}
                      </span>
                      <span
                        className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full"
                        style={{ background: `${theme.accent}22`, color: theme.accent }}
                      >
                        {catLabels[c.category]}
                      </span>
                    </div>
                  )}

                  <div className="p-2.5 flex flex-col gap-1.5 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <p className="text-[12px] font-bold leading-snug" style={{ color: 'var(--z-text)' }}>
                        {c.model}
                      </p>
                      {selected && (
                        <span className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-white" style={{ background: 'var(--color-system-blue)' }}>
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[10px] font-data mt-auto" style={{ color: 'var(--z-muted)' }}>
                      <span className="flex items-center gap-0.5">
                        <Scale className="w-3 h-3 shrink-0" />
                        {c.mtowG >= 1000 ? `${(c.mtowG / 1000).toFixed(1)}kg` : `${c.mtowG}g`}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        {c.flightTimeMin}m
                      </span>
                      <span className="flex items-center gap-0.5">
                        <Wind className="w-3 h-3 shrink-0" />
                        {kt(c.maxWindKmh)}kt
                      </span>
                      <span className="flex items-center gap-0.5">
                        <Radio className="w-3 h-3 shrink-0" />
                        {c.radioRangeKm}km
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
            {pagedCatalog.length === 0 && (
              <div className="col-span-full text-center py-5 flex flex-col items-center gap-2">
                <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
                  {tr('No encontramos ese modelo en el catálogo.', 'Model not found in the catalog.', 'Modelo não encontrado no catálogo.')}
                </p>
                <button
                  type="button"
                  onClick={openCustomCreator}
                  className="px-3.5 h-9 rounded-full text-[12px] font-bold text-white inline-flex items-center gap-1.5"
                  style={{ background: 'var(--color-system-blue)' }}
                >
                  <Plus className="w-4 h-4" />
                  {catalogQuery.trim()
                    ? tr(`Crear «${catalogQuery.trim()}» automáticamente`, `Create "${catalogQuery.trim()}" automatically`, `Criar «${catalogQuery.trim()}» automaticamente`)
                    : tr('Crear mi dron automáticamente', 'Create my drone automatically', 'Criar meu drone automaticamente')}
                </button>
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                className="px-3 h-8 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-35"
                style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
              >
                <ChevronLeft className="w-4 h-4" /> {tr('Anterior', 'Previous', 'Anterior')}
              </button>
              <span className="text-[12px] font-data" style={{ color: 'var(--z-muted)' }}>
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCatalogPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 h-8 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-35"
                style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
              >
                {tr('Siguiente', 'Next', 'Próximo')} <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Basic Details & User Photos */}
      {editorTab === 'datos' && (
        <div className="flex flex-col gap-3.5">
          <Group title={tr('Dron', 'Drone', 'Drone')}>
            <TextRow label={tr('Fabricante', 'Manufacturer', 'Fabricante')} value={d.manufacturer ?? ''} onChange={(v) => up({ manufacturer: txt(v) })} placeholder="DJI" />
            <TextRow label={tr('Modelo', 'Model', 'Modelo')} value={d.model} onChange={(v) => up({ model: v })} placeholder="Mavic 3 Pro" />
            <TextRow label={tr('Nombre corto', 'Nickname', 'Apelido')} value={d.nickname ?? ''} onChange={(v) => up({ nickname: txt(v) })} placeholder={tr('Opcional', 'Optional', 'Opcional')} />
            <TextRow
              label={tr('Peso al despegue', 'Takeoff weight', 'Peso de decolagem')} hint={tr('gramos', 'grams', 'gramas')} type="number" inputMode="numeric"
              value={d.mtow_g != null ? String(d.mtow_g) : ''}
              onChange={(v) => up({ mtow_g: v ? Math.max(1, Math.round(Number(v))) || null : null })}
            />
          </Group>
          <Group title={tr('Fotos de tu dron (opcional)', 'Your drone photos (optional)', 'Fotos do seu drone (opcional)')}>
            <PhotoStrip folder="drones" paths={d.photo_paths} onChange={(p) => up({ photo_paths: p })} disabled={!canSave} />
          </Group>
        </div>
      )}

      {/* TAB 3: Flight Performance & Wind Limits */}
      {editorTab === 'vuelo' && (
        <div className="flex flex-col gap-3.5">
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
          <Group
            title={tr('Satélites que usa', 'Satellites it uses', 'Satélites que usa')}
            footer={
              gnssPick ? tr('Tu elección. La vista de satélites contará solo estas constelaciones.', 'Your choice. The satellite view will count only these constellations.', 'Sua escolha. A visão de satélites contará só estas constelações.')
              : gnssNow.origin === 'saved' ? tr('Tu elección guardada. Toca para cambiarla.', 'Your saved choice. Tap to change it.', 'Sua escolha salva. Toque para mudar.')
              : gnssNow.preset ? `${tr('Según la ficha del fabricante', 'Per the maker\'s spec sheet', 'Conforme a ficha do fabricante')} (${gnssNow.preset.source}).${gnssNow.preset.note ? ` ${gnssNow.preset.note}` : ''}`
              : tr('No tenemos confirmado este modelo: marca las que dice el manual de tu dron.', 'This model is not confirmed: tick the ones your drone manual lists.', 'Este modelo não está confirmado: marque as que o manual do seu drone indica.')
            }
          >
            <div className="grid grid-cols-4 gap-1.5 p-2" role="group" aria-label={tr('Constelaciones que usa este dron', 'Constellations this drone uses', 'Constelações que este drone usa')}>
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
        </div>
      )}

      {/* TAB 4: Aviation Registration, Notes & Retire */}
      {editorTab === 'registro' && (
        <div className="flex flex-col gap-3.5">
          <Group title={tr('Registro ante la autoridad', 'Aviation registration', 'Registro aeronáutico')} footer={tr('La app te avisa 30 días antes de que venza.', 'The app alerts you 30 days before expiry.', 'O app avisa 30 dias antes do vencimento.')}>
            <TextRow label={tr('Número de serie', 'Serial number', 'Número de série')} value={d.serial_number ?? ''} onChange={(v) => up({ serial_number: txt(v) })} />
            <TextRow label={tr('Matrícula o registro', 'Registration #', 'Matrícula ou registro')} value={d.registration ?? ''} onChange={(v) => up({ registration: txt(v) })} />
            <TextRow label={tr('Vence', 'Expires', 'Vencimento')} type="date" value={d.registration_expires ?? ''} onChange={(v) => up({ registration_expires: v || null })} />
          </Group>
          <Group title={tr('Notas', 'Notes', 'Notas')}>
            <TextArea value={d.notes ?? ''} onChange={(v) => up({ notes: txt(v) })} placeholder={tr('Mantenimiento, hélices, firmware…', 'Maintenance, props, firmware…', 'Manutenção, hélices, firmware…')} />
          </Group>
          {!isNew && (
            <>
              <Group>
                <Row label={tr('Retirado', 'Retired', 'Aposentado')}>
                  <input type="checkbox" className="ml-auto w-5 h-5" checked={d.retired} onChange={(e) => up({ retired: e.target.checked })} />
                </Row>
              </Group>
              <Button full tone="danger" onClick={remove} disabled={saving || !canSave}>
                {tr('Borrar dron', 'Delete drone', 'Excluir drone')}
              </Button>
            </>
          )}
        </div>
      )}

      {error && <Note tone="error">{error}</Note>}

      {/* Sticky Save Bar — always 1 tap away */}
      <div
        className="sticky bottom-0 z-20 pt-2.5 pb-1 flex items-center gap-2"
        style={{ background: 'linear-gradient(to top, var(--z-surface) 75%, transparent)' }}
      >
        <Button full onClick={save} disabled={saving || !canSave || !d.model.trim()}>
          {saving ? tr('Guardando…', 'Saving…', 'Salvando…') : tr('Guardar dron', 'Save drone', 'Salvar drone')}
        </Button>
      </div>
    </div>
  );
}

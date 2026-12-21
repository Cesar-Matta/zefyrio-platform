'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleMarker, Marker, Polyline, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { X, Plus, Undo2, Download, Upload, Loader2, Route, Map as MapIcon, ListOrdered, ClipboardCheck, LocateFixed, ArrowRight } from 'lucide-react';
import type { Drone } from '@/lib/api/pilot';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { countryCodeAt } from '@/lib/countryCode';
import { localizeMapRemark, localizeMapText } from '@/lib/i18n/mapText';
import { formatCoordinate, parseCoordinate, type CoordinateFormat } from '@/lib/coordinates';
import type { ImportedRoute } from '@/lib/missionRouteImport';
import { missionDroneSettings } from '@/lib/missionDrone';
import MissionPointEditor from './MissionPointEditor';
import {
  closedMission, evaluateMission, MAX_MISSION_POINTS,
  missionDistance, missionWeatherSamples, missionZoneCrossings, routeProblem,
  settingsValid, validPoint, validZoneGeometry,
  type MissionPoint, type MissionSettings, type MissionWind, type MissionZone,
} from '@/lib/missionPlanner';

interface Analysis {
  key: string;
  winds: (MissionWind | null)[];
  zones: MissionZone[];
  coverage: 'available' | 'partial' | 'unavailable';
  sources: string[];
  checkedAt: number;
}
const control = 'min-h-11 rounded-xl border px-3 text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-cyan)]';
const inputClass = 'w-full min-h-11 rounded-lg border px-2 text-base bg-[var(--z-surface)] border-[var(--z-border)] text-[var(--z-text)] focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]';
const surface = { background: 'var(--z-card)', color: 'var(--z-text)', borderColor: 'var(--z-border)' };

export default function MissionPlanner({ drone, openRequest = 0, onClose }: { drone: Drone | null; openRequest?: number; onClose?: () => void }) {
  const map = useMap();
  const { tr, locale } = useTranslation();
  const [open, setOpen] = useState(openRequest > 0);
  const [handledRequest, setHandledRequest] = useState(openRequest);
  const [view, setView] = useState<'route' | 'map' | 'summary'>('route');
  const [drawing, setDrawing] = useState(false);
  const [finished, setFinished] = useState(false);
  const [points, setPoints] = useState<MissionPoint[]>([]);
  const [pointHistory, setPointHistory] = useState<MissionPoint[][]>([]);
  const defaults = missionDroneSettings(drone);
  const droneKey = `${drone?.id ?? ''}|${defaults.enduranceMin}|${defaults.airspeedKmh}`;
  const [settings, setSettings] = useState<MissionSettings>(() => defaults);
  const [profileId, setProfileId] = useState(droneKey);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [pendingKey, setPendingKey] = useState<{ key: string; id: number } | null>(null);
  const [error, setError] = useState<'points' | 'radius' | 'coordinates' | 'network' | null>(null);
  const [latText, setLatText] = useState('');
  const [lonText, setLonText] = useState('');
  const [coordFormat, setCoordFormat] = useState<CoordinateFormat>('decimal');
  const [imports, setImports] = useState<ImportedRoute[]>([]);
  const [importIndex, setImportIndex] = useState(0);
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [clock, setClock] = useState(() => Date.now());
  const panelRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const key = JSON.stringify([points, settings.heightM]);
  const busy = pendingKey?.key === key;
  const current = analysis?.key === key && !busy && clock - analysis.checkedAt <= 15 * 60_000 ? analysis : null;
  const estimate = useMemo(() => evaluateMission(points, settings, current?.winds ?? [], clock), [points, settings, current, clock]);
  const crossings = useMemo(() => missionZoneCrossings(points, current?.zones ?? []), [points, current]);
  const path = closedMission(points);

  if (profileId !== droneKey) {
    setProfileId(droneKey);
    setSettings(defaults);
  }
  if (handledRequest !== openRequest) {
    setHandledRequest(openRequest);
    if (openRequest > 0) { setOpen(true); setView(finished ? 'summary' : 'route'); }
  }

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setClock(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [open]);
  useEffect(() => {
    // A moved waypoint or height change immediately invalidates in-flight results.
    return () => { requestId.current++; abortRef.current?.abort(); };
  }, [key]);
  useEffect(() => {
    if (!open) return;
    const el = panelRef.current;
    if (!el) return;
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
    const original = map.doubleClickZoom.enabled();
    if (drawing) map.doubleClickZoom.disable();
    return () => { if (original) map.doubleClickZoom.enable(); };
  }, [map, open, view, drawing]);
  useEffect(() => {
    if (!open) return;
    if (view === 'map') map.getContainer().focus();
    else panelRef.current?.focus({ preventScroll: true });
  }, [map, open, view]);
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setDrawing(false); onClose?.(); map.getContainer().focus(); } };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open, map, onClose]);

  function updatePoints(next: MissionPoint[]) {
    const issue = routeProblem(next);
    if (issue) { setError(issue); return false; }
    setPendingKey(null);
    setError(null);
    setFinished(false);
    setPointHistory(history => [...history, points].slice(-30));
    setPoints(next);
    return true;
  }
  function addPoint(p: MissionPoint) {
    if (points.length && missionDistance(points[points.length - 1], p) < 0.003) return;
    updatePoints(points.length < 2 ? [...points, p] : [...points.slice(0, -1), p, points[points.length - 1]]);
  }
  function applyImported(route: ImportedRoute) {
    updatePoints(route.points);
    setRouteName(route.name);
    setImports([]);
    setDrawing(false);
    map.fitBounds(route.points.map(p => [p.lat, p.lon] as [number, number]), { padding: [48, 48], maxZoom: 15 });
  }
  async function importFile(file: File) {
    setImporting(true);
    setImportError('');
    try {
      const { importMissionRoute } = await import('@/lib/missionRouteImport');
      const routes = await importMissionRoute(file);
      if (routes.length === 1 && points.length === 0) applyImported(routes[0]);
      else { setImports(routes); setImportIndex(0); }
    } catch (e) {
      const code = e && typeof e === 'object' && 'code' in e ? e.code : 'xml';
      setImportError(code === 'size' ? tr('El archivo es demasiado grande. Máximo 5 MB.', 'File is too large. Maximum 5 MB.', 'O arquivo é muito grande. Máximo 5 MB.')
        : code === 'radius' ? tr('La ruta debe quedar a menos de 20 km de su primer punto.', 'The route must stay within 20 km of its first point.', 'A rota deve ficar a menos de 20 km do primeiro ponto.')
        : code === 'points' ? tr(`La ruta admite hasta ${MAX_MISSION_POINTS} puntos válidos. No se ha modificado el recorrido actual.`, `The route supports up to ${MAX_MISSION_POINTS} valid points. The current route was not changed.`, `A rota aceita até ${MAX_MISSION_POINTS} pontos válidos. O percurso atual não foi alterado.`)
        : tr('No se pudo leer una ruta KML, KMZ o GPX válida. Exporta el recorrido, no un enlace al mapa.', 'Could not read a valid KML, KMZ or GPX route. Export the route itself, not a map link.', 'Não foi possível ler uma rota KML, KMZ ou GPX válida. Exporte o percurso, não um link do mapa.'));
    } finally { setImporting(false); }
  }
  useMapEvents({ click(e) {
    if (!open || !drawing) return;
    addPoint({ lat: e.latlng.lat, lon: e.latlng.lng });
    setDrawing(false);
  } });

  async function analyze() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestId.current;
    const timeout = setTimeout(() => controller.abort(), 25_000);
    setPendingKey({ key, id });
    setError(null);
    setDrawing(false);
    const { samples, indices } = missionWeatherSamples(points);
    const weather = async (): Promise<(MissionWind | null)[]> => {
      try {
        const params = new URLSearchParams({ points: JSON.stringify(samples), height: String(settings.heightM) });
        const r = await fetch(`/api/mission-weather?${params}`, { signal: controller.signal });
        if (!r.ok) return [];
        const d = await r.json();
        return Array.isArray(d.samples) && d.samples.length === samples.length ? indices.map(i => d.samples[i] ?? null) : [];
      } catch { return []; }
    };
    const zones = async () => {
      // Query the whole route, independent of the viewport and visible layers.
      const countries = await Promise.all([points[0], points[points.length - 1], ...samples].map(p => countryCodeAt(p.lat, p.lon)));
      if (controller.signal.aborted) throw new Error('Cancelled');
      const codes = [...new Set(countries.filter((c): c is string => !!c))];
      if (!codes.length || codes.length > 3) throw new Error('Country unavailable');
      const latitudes = points.map(p => p.lat), longitudes = points.map(p => p.lon);
      const params = new URLSearchParams({
        south: String(Math.min(...latitudes) - 0.005), north: String(Math.max(...latitudes) + 0.005),
        west: String(Math.min(...longitudes) - 0.005), east: String(Math.max(...longitudes) + 0.005),
      });
      let partial = countries.some(c => c === null);
      const sources: string[] = [];
      const lists = await Promise.all(codes.map(async country => {
        try {
          const r = await fetch(`/api/airspaces?${params}&country=${country}`, { signal: controller.signal });
          if (!r.ok) { partial = true; return []; }
          const d = await r.json();
          if (!Array.isArray(d.features) || d.error) { partial = true; return []; }
          const features = d.features as MissionZone[];
          if (d.openaip !== 'ok' || (country === 'CO' && typeof d.aerocivil !== 'number') || features.some(f => !validZoneGeometry(f.geometry))) partial = true;
          sources.push(`${country}: ${String(d.source ?? 'unknown')}`);
          return features.filter(f => validZoneGeometry(f.geometry));
        } catch { partial = true; return []; }
      }));
      return { zones: lists.flat(), coverage: sources.length === 0 ? 'unavailable' as const : partial ? 'partial' as const : 'available' as const, sources };
    };
    try {
      const [winds, zoneResult] = await Promise.all([weather(), zones().catch(() => ({ zones: [], coverage: 'unavailable' as const, sources: [] }))]);
      if (id !== requestId.current) return;
      const now = Date.now();
      setClock(now);
      setAnalysis({ key, winds, ...zoneResult, checkedAt: now });
      if (controller.signal.aborted) setError('network');
    } finally {
      clearTimeout(timeout);
      if (id === requestId.current) setPendingKey(null);
    }
  }

  function download() {
    const data = {
      type: 'FeatureCollection', name: 'Zefyrio mission', exportedAt: new Date().toISOString(),
      settings, drone: drone ? { model: drone.model, nickname: drone.nickname } : null,
      estimate: { distanceKm: estimate.distanceKm, totalMin: estimate.totalMin, remainingPct: estimate.remainingPct, marginMin: estimate.marginMin },
      analysis: current ? { checkedAt: current.checkedAt, sources: current.sources, coverage: current.coverage, winds: current.winds, crossings: crossings.map(c => ({ name: c.zone.properties.name, legs: c.legs })) } : null,
      features: [
        { type: 'Feature', properties: { kind: 'planned-route', includesReturn: true }, geometry: { type: 'LineString', coordinates: path.map(p => [p.lon, p.lat]) } },
        ...points.map((p, i) => ({ type: 'Feature', properties: { index: i, kind: i === 0 ? 'home' : 'waypoint' }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })),
      ],
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/geo+json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'zefyrio-mission.geojson'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const windLimitExceeded = current?.winds.some(w => w && ((drone?.max_wind120_kmh != null && w.speedKmh > drone.max_wind120_kmh) || (drone?.max_gust_kmh != null && w.gustKmh != null && w.gustKmh > drone.max_gust_kmh)));
  const radioExceeded = !!drone?.radio_range_km && points.some(p => missionDistance(points[0], p) > drone.radio_range_km!);
  const batteryIssue = estimate.blocked || (estimate.marginMin !== null && estimate.marginMin < 0);
  const statusColor = batteryIssue || windLimitExceeded ? 'var(--color-system-red)' : 'var(--color-system-orange)';
  const fmt = (v: number | null | undefined, digits = 1) => v == null || !Number.isFinite(v) ? '—' : v.toFixed(digits);
  const fields: { name: keyof Pick<MissionSettings, 'enduranceMin' | 'airspeedKmh' | 'batteryPct' | 'reservePct' | 'workMin' | 'overheadMin'>; label: string; min: number; max: number }[] = [
    { name: 'enduranceMin', label: tr('Autonomía real al 100 % (min)', 'Actual endurance at 100% (min)', 'Autonomia real a 100% (min)'), min: 1, max: 180 },
    { name: 'airspeedKmh', label: tr('Velocidad respecto al aire (km/h)', 'Airspeed (km/h)', 'Velocidade no ar (km/h)'), min: 1, max: 160 },
    { name: 'batteryPct', label: tr('Batería inicial (%)', 'Starting battery (%)', 'Bateria inicial (%)'), min: 1, max: 100 },
    { name: 'reservePct', label: tr('Reserva al aterrizar (%)', 'Landing reserve (%)', 'Reserva ao pousar (%)'), min: 20, max: 99 },
    { name: 'workMin', label: tr('Trabajo estacionario (min)', 'Stationary work (min)', 'Trabalho estacionário (min)'), min: 0, max: 180 },
    { name: 'overheadMin', label: tr('Ascenso y aterrizaje (min)', 'Climb and landing (min)', 'Subida e pouso (min)'), min: 2, max: 60 },
  ];

  function closePlanner() {
    setOpen(false); setDrawing(false); onClose?.(); map.getContainer().focus();
  }
  function switchView(next: 'route' | 'map' | 'summary') {
    if (next === 'summary' && points.length < 2) return;
    setDrawing(false); setView(next); setFinished(next === 'summary');
  }
  function fitRoute() {
    if (points.length < 2) return;
    map.fitBounds(points.map(p => [p.lat, p.lon] as [number, number]), { paddingTopLeft: [28, 150], paddingBottomRight: [28, 160], maxZoom: 15 });
  }
  function startPlacement() {
    setFinished(false); setView('map'); setDrawing(true);
  }
  const addLabel = points.length === 0 ? tr('Marcar punto inicial', 'Mark starting point', 'Marcar ponto inicial') : points.length === 1 ? tr('Marcar punto final', 'Mark destination', 'Marcar ponto final') : tr('Añadir intermedio', 'Add intermediate', 'Adicionar intermediário');
  const tabs = [
    { id: 'route' as const, label: tr('Ruta', 'Route', 'Rota'), icon: ListOrdered },
    { id: 'map' as const, label: tr('Mapa', 'Map', 'Mapa'), icon: MapIcon },
    { id: 'summary' as const, label: tr('Resumen', 'Summary', 'Resumo'), icon: ClipboardCheck },
  ];
  const errorText = error === 'radius'
    ? tr('Los puntos deben quedar a menos de 20 km del despegue y sin cruzar el meridiano 180°.', 'Points must stay within 20 km of takeoff and cannot cross the 180° meridian.', 'Os pontos devem ficar a menos de 20 km da decolagem e sem cruzar o meridiano 180°.')
    : error === 'points' ? tr(`Esta versión admite hasta ${MAX_MISSION_POINTS} puntos válidos.`, `This version supports up to ${MAX_MISSION_POINTS} valid points.`, `Esta versão aceita até ${MAX_MISSION_POINTS} pontos válidos.`)
    : error === 'network' ? tr('La consulta no se completó. Intenta calcular de nuevo.', 'The request did not complete. Try calculating again.', 'A consulta não foi concluída. Tente calcular novamente.')
    : tr('Revisa las coordenadas ingresadas.', 'Check the entered coordinates.', 'Confira as coordenadas informadas.');
  const panel = open && (
    <section id="mission-planner" ref={panelRef} tabIndex={-1}
      role={view === 'map' ? 'region' : 'dialog'} aria-modal={view === 'map' ? undefined : true}
      aria-label={tr('Planificar vuelo', 'Plan flight', 'Planejar voo')}
      className={`absolute inset-0 z-[1300] flex min-h-0 flex-col overflow-hidden outline-none ${view === 'map' ? 'pointer-events-none' : 'pointer-events-auto bg-[var(--z-surface)]'}`}
      style={{ color: 'var(--z-text)' }}
      onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}
      onKeyDown={e => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); closePlanner(); }
        if (e.key === 'Tab' && view !== 'map') {
          const controls = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, [tabindex="0"]')).filter(el => el.getClientRects().length > 0);
          const first = controls[0], last = controls[controls.length - 1];
          if (e.shiftKey && (document.activeElement === first || document.activeElement === e.currentTarget)) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && (document.activeElement === last || document.activeElement === e.currentTarget)) { e.preventDefault(); first?.focus(); }
        }
      }}>
      <header className="pointer-events-auto shrink-0 border-b bg-[var(--z-card)] px-4 pb-3" style={{ borderColor: 'var(--z-border)', paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
        <div className="mx-auto flex max-w-3xl items-center gap-3 pb-2">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-[var(--z-cyan)]" style={{ background: 'color-mix(in srgb, var(--z-cyan) 12%, transparent)' }}><Route size={21} /></span>
          <div className="min-w-0 flex-1"><h2 className="text-[17px] font-semibold tracking-tight">{tr('Planificar vuelo', 'Plan flight', 'Planejar voo')}</h2><p className="truncate text-xs text-[var(--z-muted)]">{drone?.nickname || drone?.model || tr('Tu próxima misión', 'Your next mission', 'Sua próxima missão')}</p></div>
          {view === 'map' && <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--z-surface)]" aria-label={tr('Ver todo el recorrido', 'Fit entire route', 'Ver todo o percurso')} disabled={points.length < 2} onClick={fitRoute}><LocateFixed size={20} /></button>}
          <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--z-surface)]" aria-label={tr('Cerrar planificador', 'Close planner', 'Fechar planejador')} onClick={closePlanner}><X size={20} /></button>
        </div>
        <nav className="mx-auto grid max-w-3xl grid-cols-3 gap-1 rounded-2xl bg-[var(--z-surface)] p-1" aria-label={tr('Vistas del planificador', 'Planner views', 'Vistas do planejador')}>
          {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={view === id} disabled={id === 'summary' && points.length < 2} onClick={() => switchView(id)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]"
            style={{ background: view === id ? 'var(--z-card)' : 'transparent', boxShadow: view === id ? '0 1px 4px #00000012' : undefined, color: view === id ? 'var(--z-cyan)' : 'var(--z-muted)' }}><Icon size={16} />{label}</button>)}
        </nav>
      </header>
      {view === 'map' ? <div className="pointer-events-none min-h-0 flex-1" /> : <div key={view} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-testid="planner-scroll">
        <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6">
          {error && <p role="alert" className="rounded-2xl border p-4 text-sm" style={{ borderColor: 'var(--color-system-orange)' }}>{errorText}</p>}
          {view === 'route' ? <>
            <div className="overflow-hidden rounded-3xl border p-5 shadow-sm" style={{ borderColor: 'var(--z-border)', background: 'linear-gradient(135deg, color-mix(in srgb, var(--z-cyan) 10%, var(--z-card)), var(--z-card))' }}>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--z-cyan)]">{tr('01 · Tu recorrido', '01 · Your route', '01 · Seu percurso')}</p>
              <h3 className="mt-2 text-2xl font-bold tracking-tight">{tr('Diseña tu próxima misión', 'Design your next mission', 'Planeje sua próxima missão')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--z-muted)]">{tr('Define el inicio, el destino y las paradas. El regreso al despegue se incluye automáticamente.', 'Set the start, destination and stops. The return to takeoff is included automatically.', 'Defina o início, o destino e as paradas. O retorno à decolagem é incluído automaticamente.')}</p>
              <div className="mt-5 grid grid-cols-2 gap-4 border-t pt-4" style={{ borderColor: 'var(--z-border)' }}>
                <div><p className="text-2xl font-semibold tabular-nums">{points.length}<span className="ml-1 text-xs font-normal text-[var(--z-muted)]">/ {MAX_MISSION_POINTS}</span></p><p className="text-xs text-[var(--z-muted)]">{tr('Puntos de la ruta', 'Route points', 'Pontos da rota')}</p></div>
                <div><p className="text-2xl font-semibold tabular-nums">{fmt(estimate.distanceKm, 2)}<span className="ml-1 text-sm font-normal">km</span></p><p className="text-xs text-[var(--z-muted)]">{tr('Incluye el regreso', 'Return included', 'Retorno incluído')}</p></div>
              </div>
            </div>
            {routeName && <p className="break-words px-1 text-sm font-semibold">{routeName}</p>}
            <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-semibold tracking-tight">{tr('Puntos del recorrido', 'Route points', 'Pontos do percurso')}</h3>
              <button type="button" className={`${control} flex items-center gap-1.5 border-transparent text-[var(--z-cyan)]`} disabled={!pointHistory.length} onClick={() => { const previous = pointHistory[pointHistory.length - 1]; setPendingKey(null); setFinished(false); setError(null); setPoints(previous); setPointHistory(pointHistory.slice(0, -1)); }}><Undo2 size={16} />{tr('Deshacer', 'Undo', 'Desfazer')}</button>
            </div>
            {points.length === 0 && <div className="rounded-3xl border border-dashed p-6 text-center" style={{ borderColor: 'var(--z-border)' }}><MapIcon className="mx-auto mb-3 h-9 w-9 text-[var(--z-cyan)]" /><p className="font-semibold">{tr('Todo empieza con un punto', 'Every route starts with a point', 'Tudo começa com um ponto')}</p><p className="mt-2 text-sm text-[var(--z-muted)]">{tr('Márcalo en el mapa o carga una ruta que ya tengas.', 'Mark it on the map or load an existing route.', 'Marque no mapa ou carregue uma rota existente.')}</p></div>}
            <MissionPointEditor points={points} format={coordFormat} onChange={updatePoints} onMap={index => { switchView('map'); map.setView([points[index].lat, points[index].lon], Math.max(map.getZoom(), 15)); }} />
            <div className="space-y-4 rounded-3xl border bg-[var(--z-card)] p-4" style={{ borderColor: 'var(--z-border)' }}>
              <label className="block text-sm font-semibold">{tr('Formato de coordenadas', 'Coordinate format', 'Formato das coordenadas')}
                <select className={`${inputClass} mt-2`} value={coordFormat} onChange={e => {
                  const next = e.target.value as CoordinateFormat;
                  const lat = parseCoordinate(latText, 'lat', coordFormat), lon = parseCoordinate(lonText, 'lon', coordFormat);
                  setLatText(lat === null ? '' : formatCoordinate(lat, 'lat', next)); setLonText(lon === null ? '' : formatCoordinate(lon, 'lon', next)); setCoordFormat(next);
                }}><option value="decimal">{tr('Grados decimales', 'Decimal degrees', 'Graus decimais')}</option><option value="dms">{tr('Grados, minutos y segundos', 'Degrees, minutes and seconds', 'Graus, minutos e segundos')}</option></select>
              </label>
              <details><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{tr('Añadir por coordenadas', 'Add by coordinates', 'Adicionar por coordenadas')}</summary>
                <form className="mt-2 space-y-3" onSubmit={e => { e.preventDefault(); const lat = parseCoordinate(latText, 'lat', coordFormat), lon = parseCoordinate(lonText, 'lon', coordFormat); if (lat === null || lon === null || !validPoint({ lat, lon })) { setError('coordinates'); return; } addPoint({ lat, lon }); }}>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs text-[var(--z-muted)]">{tr('Latitud', 'Latitude', 'Latitude')}<input className={`${inputClass} mt-1`} type="text" inputMode={coordFormat === 'decimal' ? 'decimal' : 'text'} placeholder={coordFormat === 'decimal' ? '5.483611' : '5° 29\' 01" N'} value={latText} onChange={e => setLatText(e.target.value)} required /></label>
                    <label className="text-xs text-[var(--z-muted)]">{tr('Longitud', 'Longitude', 'Longitude')}<input className={`${inputClass} mt-1`} type="text" inputMode={coordFormat === 'decimal' ? 'decimal' : 'text'} placeholder={coordFormat === 'decimal' ? '-74.657500' : '74° 39\' 27" W'} value={lonText} onChange={e => setLonText(e.target.value)} required /></label>
                  </div><button type="submit" className={`${control} w-full text-[var(--z-cyan)]`} style={surface} disabled={points.length >= MAX_MISSION_POINTS}>{points.length === 0 ? tr('Añadir punto inicial', 'Add starting point', 'Adicionar ponto inicial') : points.length === 1 ? tr('Añadir punto final', 'Add destination', 'Adicionar ponto final') : tr('Añadir punto intermedio', 'Add intermediate point', 'Adicionar ponto intermediário')}</button>
                </form>
              </details>
            </div>
            <label className={`${control} flex cursor-pointer items-center justify-center gap-2 bg-[var(--z-card)] focus-within:outline-2 focus-within:outline-[var(--z-cyan)]`} style={{ borderColor: 'var(--z-border)' }}>
              {importing ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> : <Upload size={18} />}{importing ? tr('Leyendo ruta…', 'Reading route…', 'Lendo rota…') : tr('Cargar KML, KMZ o GPX', 'Load KML, KMZ or GPX', 'Carregar KML, KMZ ou GPX')}
              <input type="file" accept=".kml,.kmz,.gpx" className="sr-only" disabled={importing} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file); }} />
            </label>
            {importError && <p role="alert" className="text-sm">{importError}</p>}
            {imports.length > 0 && <div className="space-y-3 rounded-2xl border bg-[var(--z-card)] p-4" style={{ borderColor: 'var(--z-border)' }}>
              <label className="text-sm font-semibold">{tr('Recorrido del archivo', 'Route from file', 'Percurso do arquivo')}<select className={`${inputClass} mt-2`} value={importIndex} onChange={e => setImportIndex(Number(e.target.value))}>{imports.map((route, i) => <option key={i} value={i}>{route.name} · {route.points.length} {tr('puntos', 'points', 'pontos')}</option>)}</select></label>
              <p className="text-sm text-[var(--z-muted)]">{tr('Cargar este recorrido reemplazará los puntos actuales.', 'Loading this route replaces the current points.', 'Carregar este percurso substituirá os pontos atuais.')}</p>
              <button type="button" className={`${control} w-full`} style={surface} onClick={() => applyImported(imports[importIndex])}>{tr('Usar este recorrido', 'Use this route', 'Usar este percurso')}</button>
            </div>}
            <p className="px-1 text-xs leading-relaxed text-[var(--z-muted)]">{tr('Recorridos de hasta 20 km del punto inicial. La ruta se conserva al cambiar entre vistas.', 'Routes within 20 km of the starting point. Your route is kept when switching views.', 'Percursos a até 20 km do ponto inicial. A rota é mantida ao alternar entre vistas.')}</p>
          </> : <>
            <div><p className="text-xs font-semibold uppercase tracking-wider text-[var(--z-cyan)]">{tr('02 · Antes de despegar', '02 · Before takeoff', '02 · Antes de decolar')}</p><h3 className="mt-2 text-2xl font-bold tracking-tight">{tr('Tu plan, de un vistazo', 'Your plan at a glance', 'Seu plano em um olhar')}</h3><p className="mt-2 text-sm text-[var(--z-muted)]">{points.length} {tr('puntos', 'points', 'pontos')} · {fmt(estimate.distanceKm, 2)} km · {tr('regreso incluido', 'return included', 'retorno incluído')}</p></div>


          <div className="rounded-3xl border bg-[var(--z-card)] p-5 shadow-sm" style={{ borderColor: 'var(--z-border)' }}>
            <h3 className="mb-2 font-bold">{drone ? `${drone.nickname || drone.model}` : tr('Selecciona tu dron en Mi perfil', 'Select your drone in My profile', 'Selecione seu drone em Meu perfil')}</h3>
            {drone && <p className="mb-3 text-xs text-[var(--z-muted)]">{fmt(settings.enduranceMin, 0)} min · {fmt(settings.airspeedKmh, 0)} km/h · {tr('Reserva', 'Reserve', 'Reserva')} {settings.reservePct} %</p>}
            <label className="block font-semibold">{tr('Carga actual de la batería (%)', 'Current battery charge (%)', 'Carga atual da bateria (%)')}<input className={inputClass} type="number" min="1" max="100" step="1" value={settings.batteryPct || ''} onChange={e => setSettings(s => ({ ...s, batteryPct: Number(e.target.value) }))} /></label>
            <details className="mt-3">
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">{tr('Ajustes opcionales', 'Optional adjustments', 'Ajustes opcionais')}</summary>
            <div className="grid grid-cols-2 gap-3">
              {fields.filter(f => f.name !== 'batteryPct' && f.name !== 'enduranceMin' && f.name !== 'airspeedKmh').map(f => <label key={f.name} className="text-xs font-medium">{f.label}<input className={inputClass} type="number" min={f.min} max={f.max} step="0.5" value={f.min > 0 && settings[f.name] === 0 ? '' : settings[f.name]} onChange={e => setSettings(s => ({ ...s, [f.name]: e.target.value === '' ? 0 : Number(e.target.value) }))} /></label>)}
              <label className="col-span-2 text-xs font-medium">{tr('Altura de referencia sobre el terreno', 'Reference height above ground', 'Altura de referência acima do solo')}
                <select className={inputClass} value={settings.heightM} onChange={e => { setPendingKey(null); setSettings(s => ({ ...s, heightM: Number(e.target.value) as MissionSettings['heightM'] })); }}>
                  <option value={10}>10 m</option><option value={80}>80 m</option><option value={120}>120 m</option>
                </select>
              </label>
            </div>
            </details>
            {!settingsValid(settings) && <p className="mt-2 text-xs" role="status">{settings.enduranceMin <= 0 || settings.airspeedKmh <= 0 ? tr('El dron seleccionado necesita autonomía y velocidad guardadas en Mis drones.', 'The selected drone needs saved endurance and airspeed in My drones.', 'O drone selecionado precisa ter autonomia e velocidade salvas em Meus drones.') : tr('La carga debe superar la reserva. Reserva mínima de 20 %; ascenso y aterrizaje, al menos 2 min.', 'Charge must exceed the reserve. Minimum reserve 20%; climb and landing at least 2 min.', 'A carga deve superar a reserva. Reserva mínima de 20%; subida e pouso de no mínimo 2 min.')}</p>}
          </div>


          <div aria-live="polite" className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Metric label={tr('Distancia con regreso', 'Distance incl. return', 'Distância com retorno')} value={`${fmt(estimate.distanceKm, 2)} km`} />
              <Metric label={tr('Duración con trabajo', 'Duration incl. work', 'Duração com trabalho')} value={`${fmt(estimate.totalMin)} min`} />
              <Metric label={tr('Batería al aterrizar', 'Battery at landing', 'Bateria ao pousar')} value={`${fmt(estimate.remainingPct)} %`} />
              <Metric label={tr('Margen sobre reserva', 'Margin above reserve', 'Margem sobre reserva')} value={`${fmt(estimate.marginMin)} min`} />
            </div>
            <p className="rounded-xl border p-3 font-semibold" style={{ borderColor: statusColor, color: statusColor }}>
              {estimate.blocked ? tr('Hay un tramo o regreso sin avance posible con este viento.', 'A leg or return cannot make progress in this wind.', 'Há um trecho ou retorno sem avanço possível com este vento.')
                : !estimate.complete ? tr('Estimación incompleta: analiza el recorrido con datos de viento recientes.', 'Incomplete estimate: analyze the route with recent wind data.', 'Estimativa incompleta: analise o percurso com dados recentes de vento.')
                : batteryIssue ? tr('La misión o un regreso anticipado agotaría la reserva.', 'The mission or an early return would use the reserve.', 'A missão ou um retorno antecipado consumiria a reserva.')
                : tr('La estimación de tiempo conserva la reserva indicada. Revisa los cruces y las condiciones.', 'The time estimate preserves the specified reserve. Review crossings and conditions.', 'A estimativa de tempo preserva a reserva indicada. Revise cruzamentos e condições.')}
            </p>
            {windLimitExceeded && <p role="alert">{tr('El viento o las ráfagas superan un límite configurado para tu dron.', 'Wind or gusts exceed a configured drone limit.', 'O vento ou as rajadas superam um limite configurado do drone.')}</p>}
            {radioExceeded && <p role="alert">{tr('Hay puntos más allá del alcance de radio indicado para tu dron.', 'Some points exceed the stated radio range of your drone.', 'Há pontos além do alcance de rádio informado do drone.')}</p>}
            {current && <p className="text-xs text-[var(--z-muted)]">{settings.heightM} m · {new Date(current.checkedAt).toISOString().slice(11, 16)} UTC. {tr('Viento estimado a lo largo del recorrido, muestreado en hasta 24 posiciones. Ráfagas a 10 m. Reanalizar tras 15 min. Para salida inmediata y duración máxima de 60 min.', 'Estimated route wind, sampled at up to 24 positions. Gusts at 10 m. Reanalyze after 15 min. For immediate departure and a maximum duration of 60 min.', 'Vento estimado no percurso, amostrado em até 24 posições. Rajadas a 10 m. Reanalisar após 15 min. Para saída imediata e duração máxima de 60 min.')}</p>}
            {estimate.totalMin !== null && estimate.totalMin > 60 && <p role="alert">{tr('La misión supera 60 min: el viento de una sola hora no cubre toda su duración.', 'Mission exceeds 60 min: a single hour of wind does not cover the whole duration.', 'A missão supera 60 min: o vento de uma hora não cobre toda a duração.')}</p>}
          </div>

          {points.length >= 2 && <details>
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">{tr('Viento y regreso por tramo', 'Wind and return by leg', 'Vento e retorno por trecho')}</summary>
            <ol className="space-y-2">{estimate.legs.map((leg, i) => <li key={i} className="rounded-xl border p-3" style={{ borderColor: 'var(--z-border)' }}>
              <p className="font-semibold">{i === 0 ? tr('Despegue', 'Takeoff', 'Decolagem') : i} → {leg.returning ? tr('Despegue', 'Takeoff', 'Decolagem') : i + 1} · {fmt(leg.distanceKm, 2)} km · {fmt(leg.minutes)} min</p>
              <p className="text-xs">{tr('Rumbo', 'Track', 'Rumo')} {fmt(leg.bearing, 0)}° · {tr('Velocidad sobre el suelo', 'Groundspeed', 'Velocidade no solo')} {fmt(leg.groundKmh)} km/h</p>
              <p className="text-xs">{tr('Viento desde', 'Wind from', 'Vento de')} {fmt(leg.wind?.directionDeg, 0)}° / {fmt(leg.wind?.speedKmh)} km/h · {tr('de frente (+) / de cola (−)', 'headwind (+) / tailwind (−)', 'de frente (+) / de cauda (−)')} {fmt(leg.headwindKmh)} km/h · {tr('cruzado', 'crosswind', 'cruzado')} {fmt(leg.crosswindKmh == null ? null : Math.abs(leg.crosswindKmh))} km/h</p>
              {!leg.returning && <p className="text-xs font-semibold">{tr('Regreso directo desde este punto', 'Direct return from this point', 'Retorno direto deste ponto')}: {fmt(estimate.returns[i]?.minutes)} min</p>}
            </li>)}</ol>
          </details>}
          <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--z-border)' }}>
            <h3 className="font-bold">{tr('Restricciones del recorrido', 'Route restrictions', 'Restrições do percurso')}</h3>
            <p>{!current ? tr('Pendiente de consulta para este recorrido.', 'Pending lookup for this route.', 'Consulta pendente deste percurso.')
              : current.coverage === 'unavailable' ? tr('No se pudieron consultar las zonas del recorrido.', 'Route zones could not be checked.', 'Não foi possível consultar as zonas do percurso.')
              : current.coverage === 'partial' ? tr('No se pudieron revisar todas las zonas. Vuelve a consultar antes de decidir el vuelo.', 'Not all zones could be checked. Retry before deciding to fly.', 'Não foi possível revisar todas as zonas. Consulte novamente antes de decidir o voo.')
              : tr('Cruces horizontales con las zonas consultadas.', 'Horizontal crossings with queried zones.', 'Cruzamentos horizontais com as zonas consultadas.')}</p>
            {current && crossings.length === 0 && <p>{tr('Sin cruces detectados en los datos recibidos.', 'No crossings detected in received data.', 'Nenhum cruzamento detectado nos dados recebidos.')}</p>}
            <p className="text-xs text-[var(--z-muted)]">{tr('Incluye la vuelta planeada. Comprueba alturas, horarios y permisos de cada zona. No incluye NOTAM operativos, obstáculos, terreno ni verifica las rutas de regreso anticipado.', 'Includes the planned return. Check heights, schedules and permissions for each zone. Does not include operational NOTAMs, obstacles or terrain, or check early-return routes.', 'Inclui o retorno planejado. Confira alturas, horários e permissões de cada zona. Não inclui NOTAM operacionais, obstáculos, terreno nem verifica as rotas de retorno antecipado.')}</p>
            {crossings.map(({ zone, legs }, i) => <div key={i} className="rounded-xl border p-3" style={{ borderColor: 'var(--color-system-orange)' }}>
              <p className="font-bold">{localizeMapText(zone.properties.name ?? '—', locale)}</p>
              <p>{localizeMapText(zone.properties.typeLabel ?? String(zone.properties.type ?? ''), locale)} · {tr('Tramos', 'Legs', 'Trechos')}: {legs.join(', ')}</p>
              <p className="text-xs">{localizeMapRemark(zone.properties.aerocivil?.remarks ?? zone.properties.aip?.remarks ?? '', locale)}</p>
              <p className="text-xs">{zone.properties.aerocivil?.lower ?? zone.properties.aip?.lower ?? formatLimit(zone.properties.lowerLimit)} → {zone.properties.aerocivil?.upper ?? zone.properties.aip?.upper ?? formatLimit(zone.properties.upperLimit)}</p>
            </div>)}
          </div>
          <button type="button" className={`${control} flex w-full items-center justify-center gap-2`} style={surface} disabled={points.length < 2} onClick={download}><Download size={16} />{tr('Descargar misión (GeoJSON)', 'Download mission (GeoJSON)', 'Baixar missão (GeoJSON)')}</button>
          <p className="text-xs text-[var(--z-muted)]">{tr('Plan orientativo: no envía órdenes al dron ni concede autorización de vuelo. Se conserva al cerrar este panel; descárgalo antes de salir del mapa.', 'Planning aid: does not send commands to the drone or authorize flight. Kept when closing this panel; download before leaving the map.', 'Plano orientativo: não envia comandos ao drone nem autoriza o voo. Mantido ao fechar este painel; baixe antes de sair do mapa.')}</p>

          </>}
        </div>
      </div>}
      <footer className="pointer-events-auto shrink-0 border-t bg-[var(--z-card)] px-4 pt-3" style={{ borderColor: 'var(--z-border)', paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <div className="mx-auto max-w-3xl">
          {view === 'map' && <p role="status" className="mb-3 text-center text-sm font-medium">{error ? errorText : drawing ? tr('Toca el mapa para colocar el punto.', 'Tap the map to place the point.', 'Toque no mapa para colocar o ponto.') : tr(`${points.length} puntos · Arrastra un punto para moverlo.`, `${points.length} points · Drag a point to move it.`, `${points.length} pontos · Arraste um ponto para movê-lo.`)}</p>}
          <div className="flex gap-3">
            {view !== 'summary' ? <>
              <button type="button" className={`${control} flex min-h-12 flex-1 items-center justify-center gap-2`} style={surface} disabled={points.length >= MAX_MISSION_POINTS && !drawing} onClick={() => drawing ? setDrawing(false) : startPlacement()}>{drawing ? <X size={18} /> : <Plus size={18} />}{drawing ? tr('Cancelar', 'Cancel', 'Cancelar') : addLabel}</button>
              {points.length >= 2 && <button type="button" className={`${control} flex min-h-12 flex-1 items-center justify-center gap-2`} style={{ background: 'var(--z-cyan)', color: '#fff', borderColor: 'var(--z-cyan)' }} onClick={() => switchView('summary')}>{tr('Terminar recorrido', 'Finish route', 'Concluir percurso')}<ArrowRight size={17} /></button>}
            </> : <button type="button" className={`${control} flex min-h-12 w-full items-center justify-center gap-2`} style={{ background: 'var(--z-cyan)', color: '#fff', borderColor: 'var(--z-cyan)' }} disabled={points.length < 2 || !settingsValid(settings) || busy} onClick={analyze}>{busy ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> : <ClipboardCheck size={18} />}{busy ? tr('Calculando ruta…', 'Calculating route…', 'Calculando rota…') : tr('Calcular ruta', 'Calculate route', 'Calcular rota')}</button>}
          </div>
        </div>
      </footer>
    </section>
  );

  return <>
    {open && points.map((p, i) => <Marker key={i} position={[p.lat, p.lon]} draggable={!finished}
      icon={L.divIcon({ className: 'mission-waypoint', html: `<div style="width:32px;height:32px;display:grid;place-items:center;border-radius:50%;background:var(--z-card);border:3px solid var(--z-cyan);color:var(--z-text);font-weight:800">${i === 0 ? 'H' : i}</div>`, iconSize: [32, 32], iconAnchor: [16, 16] })}
      eventHandlers={{ dragend(e) { const p = (e.target as L.Marker).getLatLng(); const next = points.map((v, index) => index === i ? { lat: p.lat, lon: p.lng } : v); if (routeProblem(next)) (e.target as L.Marker).setLatLng([points[i].lat, points[i].lon]); updatePoints(next); } }}>
      <Tooltip>{i === 0 ? tr('Punto inicial · despegue y regreso', 'Starting point · takeoff and return', 'Ponto inicial · decolagem e retorno') : i === points.length - 1 ? tr('Punto final', 'Destination', 'Ponto final') : `${tr('Intermedio', 'Intermediate', 'Intermediário')} ${i}`}</Tooltip>
    </Marker>)}
    {open && path.length > 1 && <>
      <Polyline positions={points.map(p => [p.lat, p.lon])} pathOptions={{ color: 'var(--z-cyan)', weight: 4 }} />
      <Polyline positions={[[points[points.length - 1].lat, points[points.length - 1].lon], [points[0].lat, points[0].lon]]} pathOptions={{ color: 'var(--color-system-orange)', weight: 4, dashArray: '8 8' }} />
      {estimate.legs.map((leg, i) => <CircleMarker key={i} center={[(leg.from.lat + leg.to.lat) / 2, (leg.from.lon + leg.to.lon) / 2]} radius={5} pathOptions={{ color: 'var(--z-cyan)' }}><Tooltip>{i + 1} · {fmt(leg.minutes)} min</Tooltip></CircleMarker>)}
    </>}
    {createPortal(panel, document.getElementById('phone-modal-root') ?? map.getContainer().parentElement ?? map.getContainer())}
  </>;
}

function formatLimit(limit: MissionZone['properties']['lowerLimit']): string {
  if (!limit || limit.value == null) return '—';
  return `${limit.value} ${limit.unit === 0 ? 'm' : limit.unit === 1 ? 'ft' : limit.unit === 6 ? 'FL' : '?'} ${limit.referenceDatum === 0 ? 'MSL' : limit.referenceDatum === 1 ? 'AGL' : ''}`;
}
function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-[var(--z-surface)] p-3"><p className="text-xs text-[var(--z-muted)]">{label}</p><p className="text-lg font-bold tabular-nums">{value}</p></div>;
}

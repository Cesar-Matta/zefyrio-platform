'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { CircleMarker, Marker, Polyline, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { X, Plus, Undo2, Redo2, Trash2, Download, Upload, Loader2, Route, Map as MapIcon, ListOrdered, ClipboardCheck, LocateFixed, ArrowRight, FolderOpen, Search, Layers, BatteryMedium } from 'lucide-react';
import type { Drone } from '@/lib/api/pilot';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { countryCodeAt } from '@/lib/countryCode';
import { localizeMapRemark, localizeMapText } from '@/lib/i18n/mapText';
import { formatCoordinate, parseCoordinate, type CoordinateFormat } from '@/lib/coordinates';
import type { ImportedMissionExport, ImportedRoute } from '@/lib/missionRouteImport';
import { missionDroneSettings } from '@/lib/missionDrone';
import type { PlanningIssueDraft } from '@/lib/planningReport';
import { buildMissionBriefing, type BriefingInput } from '@/lib/missionBriefing';
import { missionDecision } from '@/lib/missionDecision';
import MissionBriefingPanel from './MissionBriefingPanel';
import OperationWorkspace from './OperationWorkspace';
import MissionTerrainProfile, { type TerrainSample } from './MissionTerrainProfile';
import MissionCoveragePanel from './MissionCoveragePanel';
import { emptyOperationMeta, operationFingerprint, operationMeta as metaFromDraft, reuseOperation, sameOperationPlan, validOperationDraft, type OperationDraft, type OperationMeta, type OperationRecord } from '@/lib/operationFile';
import { fetchWithTimeout } from '@/lib/api/fetchWithTimeout';
import { usePilotSettings, usePilotData } from '@/components/profile/usePilotData';
import { limitsFor } from '@/lib/limits';
import MissionPointEditor from './MissionPointEditor';
import { missionTerrainSamples } from '@/lib/missionTerrain';
import {
  closedMission, evaluateMission, MAX_MISSION_POINTS,
  missionDistance, missionWeatherSamples, missionZoneCrossings, routeProblem,
  settingsValid, validPoint, validZoneGeometry,
  type MissionPoint, type MissionSettings, type MissionWind, type MissionZone,
} from '@/lib/missionPlanner';

const MissionTerrain3D = dynamic(() => import('./MissionTerrain3D'), { ssr: false, loading: () => <div className="h-12 animate-pulse rounded-2xl bg-[var(--z-surface)]" aria-hidden="true" /> });

interface Analysis {
  key: string;
  winds: (MissionWind | null)[];
  zones: MissionZone[];
  coverage: 'available' | 'partial' | 'unavailable';
  sources: string[];
  checkedAt: number;
}
interface TerrainAnalysis { key: string; coverage: 'available' | 'partial' | 'unavailable' | 'loading'; samples: TerrainSample[]; spacingKm: number; checkedAt: number | null }
const control = 'min-h-11 rounded-xl border px-3 text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-cyan)]';
const inputClass = 'w-full min-h-11 rounded-lg border px-2 text-base bg-[var(--z-surface)] border-[var(--z-border)] text-[var(--z-text)] focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]';
const surface = { background: 'var(--z-card)', color: 'var(--z-text)', borderColor: 'var(--z-border)' };

export default function MissionPlanner({ drone: activeDrone, initialLat, initialLon, openRequest = 0, onClose, onOpenSearch, onLayerModeChange, searchSelection }: { drone: Drone | null; initialLat: number; initialLon: number; openRequest?: number; onClose?: () => void; onOpenSearch?: () => void; onLayerModeChange?: (open: boolean) => void; searchSelection?: { lat: number; lon: number; name: string; token: number } | null }) {
  const map = useMap();
  const { tr, locale } = useTranslation();
  const pilotSettings = usePilotSettings();
  const pilotData = usePilotData();
  const pilotName = pilotData.profile?.full_name ?? '';
  const [pinnedDroneId, setPinnedDroneId] = useState<string | undefined>();
  const drone = pinnedDroneId === undefined ? activeDrone : pilotData.drones.find(d => d.id === pinnedDroneId && !d.retired) ?? null;
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  const [issuance, setIssuance] = useState<PlanningIssueDraft | null>(null);
  const [operationRecord, setOperationRecord] = useState<OperationRecord | null>(null);
  const [operationMeta, setOperationMeta] = useState(emptyOperationMeta);
  const [copiedFrom, setCopiedFrom] = useState<string | null>(null);
  const [savedToken, setSavedToken] = useState('');
  const [operationSaving, setOperationSaving] = useState(false);
  const [operationError, setOperationError] = useState('');
  const [operationNotice, setOperationNotice] = useState('');
  const saveGeneration = useRef(0);
  const savePending = useRef<{ token: string; body: string } | null>(null);
  const liveDraft = useRef<OperationDraft | null>(null);
  const limits = limitsFor(drone, pilotSettings);
  const [open, setOpen] = useState(openRequest > 0);
  const [handledRequest, setHandledRequest] = useState(openRequest);
  const [view, setView] = useState<'route' | 'map' | 'drone' | 'summary' | 'operation'>('route');
  const [drawing, setDrawing] = useState(false);
  const [finished, setFinished] = useState(false);
  const [points, setPoints] = useState<MissionPoint[]>([]);
  const [pointHistory, setPointHistory] = useState<MissionPoint[][]>([]);
  const [redoHistory, setRedoHistory] = useState<MissionPoint[][]>([]);
  const defaults = missionDroneSettings(drone);
  const droneKey = `${drone?.id ?? ''}|${defaults.enduranceMin}|${defaults.airspeedKmh}`;
  const [settings, setSettings] = useState<MissionSettings>(() => defaults);
  const [profileId, setProfileId] = useState(droneKey);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [terrain, setTerrain] = useState<TerrainAnalysis | null>(null);
  const [pendingKey, setPendingKey] = useState<{ key: string; id: number } | null>(null);
  const [error, setError] = useState<'points' | 'radius' | 'coordinates' | 'network' | null>(null);
  const [latText, setLatText] = useState('');
  const [lonText, setLonText] = useState('');
  const [coordFormat, setCoordFormat] = useState<CoordinateFormat>('decimal');
  const [imports, setImports] = useState<ImportedRoute[]>([]);
  const [importIndex, setImportIndex] = useState(0);
  const [importError, setImportError] = useState('');
  const [importedMetadata, setImportedMetadata] = useState<ImportedMissionExport | null>(null);
  const [importing, setImporting] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [restoredDraftKey, setRestoredDraftKey] = useState('');
  const [clock, setClock] = useState(() => Date.now());
  const panelRef = useRef<HTMLDivElement>(null);
  const restoredRouteFit = useRef(false);
  const draftKey = `zefyrio:mission-draft:v1:${pilotData.userId ?? 'guest'}`;
  const draftRestored = restoredDraftKey === draftKey;
  const abortRef = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const key = JSON.stringify([points, settings.heightM]);
  const terrainKey = JSON.stringify(points);
  const busy = pendingKey?.key === key;
  const current = analysis?.key === key && !busy && clock - analysis.checkedAt <= 15 * 60_000 ? analysis : null;
  const estimate = useMemo(() => evaluateMission(points, settings, current?.winds ?? [], clock), [points, settings, current, clock]);
  const crossings = useMemo(() => missionZoneCrossings(points, current?.zones ?? []), [points, current]);
  const path = closedMission(points);
  const scale = mapScale(map);

  const prevDraftKeyRef = useRef<string>('');
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const prevKey = prevDraftKeyRef.current;
      prevDraftKeyRef.current = draftKey;
      // If switching from one signed-in account to another (or signing out), never leave stale state in memory.
      if (prevKey && prevKey !== draftKey && !prevKey.endsWith(':guest')) {
        setPoints([]);
        setPointHistory([]);
        setRedoHistory([]);
        setOperationId(crypto.randomUUID());
        setOperationMeta(emptyOperationMeta());
        setOperationRecord(null);
        setSavedToken('');
        setRouteName('');
        setPinnedDroneId(undefined);
        setAnalysis(null);
        setPendingKey(null);
        setIssuance(null);
        setFinished(false);
        setDrawing(false);
        setError(null);
        setView('route');
      }
      try {
        const raw = pilotData.userId ? sessionStorage.getItem(draftKey) : null;
        if (raw) {
          const draft = JSON.parse(raw) as { points?: MissionPoint[]; settings?: MissionSettings; operationId?: string; operationMeta?: OperationMeta; operationRecord?: OperationRecord | null; routeName?: string; pinnedDroneId?: string | null; view?: string };
          if (Array.isArray(draft.points) && draft.points.length <= MAX_MISSION_POINTS && draft.points.every(validPoint) && (!draft.points.length || !routeProblem(draft.points))) setPoints(draft.points);
          if (draft.settings && settingsValid(draft.settings)) setSettings(draft.settings);
          if (typeof draft.operationId === 'string' && /^[0-9a-f-]{36}$/i.test(draft.operationId)) setOperationId(draft.operationId);
          if (draft.operationMeta && typeof draft.operationMeta.name === 'string' && typeof draft.operationMeta.notes === 'string' && Array.isArray(draft.operationMeta.permits)) setOperationMeta(draft.operationMeta);
          if (draft.operationRecord && draft.operationRecord.id === draft.operationId && Number.isInteger(draft.operationRecord.revision) && validOperationDraft(draft.operationRecord.draft, pilotData.userId ?? undefined)) {
            setOperationRecord(draft.operationRecord);
            setSavedToken(operationFingerprint(draft.operationRecord.draft));
          }
          if (typeof draft.routeName === 'string') setRouteName(draft.routeName.slice(0, 150));
          if (typeof draft.pinnedDroneId === 'string' || draft.pinnedDroneId === null) setPinnedDroneId(draft.pinnedDroneId ?? undefined);
          if (['route', 'map', 'drone', 'summary', 'operation'].includes(draft.view ?? '')) setView(draft.view as 'route' | 'map' | 'drone' | 'summary' | 'operation');
        }
      } catch { /* Ignore a corrupt local draft and keep the empty planner. */ }
      setRestoredDraftKey(draftKey);
    });
    return () => { active = false; };
  }, [draftKey, pilotData.userId]);
  useEffect(() => {
    if (!draftRestored || !pilotData.userId) return;
    try { sessionStorage.setItem(draftKey, JSON.stringify({ points, settings, operationId, operationMeta, operationRecord, routeName, pinnedDroneId: pinnedDroneId ?? null, view })); }
    catch { /* Storage can be unavailable in private or embedded browsers. */ }
  }, [draftKey, draftRestored, pilotData.userId, points, settings, operationId, operationMeta, operationRecord, routeName, pinnedDroneId, view]);

  if (profileId !== droneKey) {
    setProfileId(droneKey);
    setSettings(defaults);
  }
  if (handledRequest !== openRequest) {
    setHandledRequest(openRequest);
    if (openRequest > 0) { setOpen(true); setView(finished ? 'summary' : 'route'); }
  }

  useEffect(() => {
    if (open && points.length === 0 && validPoint({ lat: initialLat, lon: initialLon })) map.setView([initialLat, initialLon], 14);
  }, [open, points.length, initialLat, initialLon, map]);
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setClock(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [open]);
  useEffect(() => {
    if (draftRestored && open && points.length > 1 && !restoredRouteFit.current) {
      restoredRouteFit.current = true;
      map.fitBounds(points.map(p => [p.lat, p.lon] as [number, number]), { padding: [48, 160], maxZoom: 15 });
    }
  }, [draftRestored, open, map, points]);
  useEffect(() => {
    if (!searchSelection) return;
    map.setView([searchSelection.lat, searchSelection.lon], Math.max(map.getZoom(), 13));
  }, [searchSelection, map]);
  useEffect(() => {
    if (view !== 'summary' || points.length < 2) return;
    const sampled = missionTerrainSamples(points);
    const controller = new AbortController();
    void fetch('/api/mission-terrain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ points: sampled.points }), signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Terrain unavailable');
        const data = await response.json() as { coverage?: TerrainAnalysis['coverage']; samples?: TerrainSample[]; checkedAt?: number };
        if (!Array.isArray(data.samples) || !['available', 'partial', 'unavailable'].includes(data.coverage ?? '')) throw new Error('Invalid terrain response');
        setTerrain({ key: terrainKey, coverage: data.coverage as TerrainAnalysis['coverage'], samples: data.samples, spacingKm: sampled.spacingKm, checkedAt: typeof data.checkedAt === 'number' ? data.checkedAt : null });
      })
      .catch(() => { if (!controller.signal.aborted) setTerrain({ key: terrainKey, coverage: 'unavailable', samples: [], spacingKm: sampled.spacingKm, checkedAt: null }); });
    return () => controller.abort();
  }, [terrainKey, view, points]);
  useEffect(() => { onLayerModeChange?.(false); }, [open, view, onLayerModeChange]);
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
    setRedoHistory([]);
    setPoints(next);

    return true;
  }
  function addPoint(p: MissionPoint) {
    if (points.length && missionDistance(points[points.length - 1], p) < 0.003) return;
    updatePoints(points.length < 2 ? [...points, p] : [...points.slice(0, -1), p, points[points.length - 1]]);
  }
  function applyImported(route: ImportedRoute) {
    if (!updatePoints(route.points)) return;
    setRouteName(route.name);
    setOperationMeta(m => m.name ? m : { ...m, name: route.name });
    setImportedMetadata(route.exportMetadata ?? null);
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
        : tr('No se pudo leer una ruta KML, KMZ, GPX o GeoJSON de Zefyrio válida. Exporta el recorrido, no un enlace al mapa.', 'Could not read a valid KML, KMZ, GPX or Zefyrio GeoJSON route. Export the route itself, not a map link.', 'Não foi possível ler uma rota KML, KMZ, GPX ou GeoJSON do Zefyrio válida. Exporte o percurso, não um link do mapa.'));
    } finally { setImporting(false); }
  }
  useMapEvents({ click(e) {
    if (!open || !drawing) return;
    const target = e.originalEvent.target;
    if (target instanceof Element && target.closest('button,a,input,select,textarea,[role="button"],[data-map-control],.leaflet-control,.leaflet-popup,.leaflet-marker-icon,#mission-planner')) return;
    if (points.length >= MAX_MISSION_POINTS) { setDrawing(false); setError('points'); return; }
    addPoint({ lat: e.latlng.lat, lon: e.latlng.lng });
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
          const hasCompleteOfficialAip = country === 'HN' && d.source === 'aip-oficial';
          if ((!hasCompleteOfficialAip && d.openaip !== 'ok') || (country === 'CO' && typeof d.aerocivil !== 'number') || features.some(f => !validZoneGeometry(f.geometry))) partial = true;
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
    if (!missionDecision(briefingInput, locale).canSave) return;
    const data = {
      type: 'FeatureCollection', name: 'Zefyrio mission', exportedAt: new Date().toISOString(),
      zefyrio: {
        formatVersion: 1, calculationVersion: importedMetadata?.calculationVersion ?? 'mission-planner-v1',
        operationNumber: operationRecord?.number ?? issuance?.receipt?.operationNumber ?? importedMetadata?.operationNumber ?? null,
        operationRevision: operationRecord?.revision ?? importedMetadata?.operationRevision ?? null, operationName: operationMeta.name || routeName || null,
        operation: operationMeta,
        units: { coordinates: 'WGS84 decimal degrees', distance: 'km', altitude: 'm AGL' },
        warnings: [...new Set([...(importedMetadata?.warnings ?? []), ...briefing.alerts])],
      },
      operationId, operationNumber: operationRecord?.number ?? issuance?.receipt?.operationNumber ?? null, operationRevision: operationRecord?.revision ?? null,
      settings, drone: drone ? { model: drone.model, nickname: drone.nickname } : null,
      estimate: { distanceKm: estimate.distanceKm, totalMin: estimate.totalMin, consumedPct: estimate.consumedPct, remainingPct: estimate.remainingPct, marginMin: estimate.marginMin, timeline: estimate.timeline, phases: estimate.phases, returns: estimate.returns },
      briefing,
      analysis: current ? { checkedAt: current.checkedAt, sources: current.sources, coverage: current.coverage, winds: current.winds, crossings: crossings.map(c => ({ name: c.zone.properties.name, legs: c.legs })) } : null,
      features: [
        { type: 'Feature', properties: { kind: 'planned-route', includesReturn: true }, geometry: { type: 'LineString', coordinates: path.map(p => [p.lon, p.lat]) } },
        ...points.map((p, i) => ({ type: 'Feature', properties: { index: i, kind: i === 0 ? 'home' : 'waypoint', targetHeightAGLM: p.heightM ?? settings.heightM }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })),
      ],
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/geo+json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'zefyrio-mission.geojson'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const briefingInput: BriefingInput = { points, settings, drone, winds: current?.winds ?? [], now: clock,
    checkedAt: current?.checkedAt ?? null, coverage: current?.coverage ?? 'pending', routeName: operationMeta.name || routeName, pilotSettings, operation: operationMeta,
    windLimitKmh: settings.heightM === 10 ? limits.windSfcKmh : limits.wind120mKmh, gustLimitKmh: limits.gustsKmh,
    restrictions: crossings.map(({ zone, legs }) => `${localizeMapText(zone.properties.name ?? '—', locale)} · ${tr('Tramos', 'Legs', 'Trechos')} ${legs.join(', ')} · ${zone.properties.aerocivil?.lower ?? zone.properties.aip?.lower ?? formatLimit(zone.properties.lowerLimit)} → ${zone.properties.aerocivil?.upper ?? zone.properties.aip?.upper ?? formatLimit(zone.properties.upperLimit)}. ${localizeMapRemark(zone.properties.aerocivil?.remarks ?? zone.properties.aip?.remarks ?? '', locale)}`),
  };
  const briefing = buildMissionBriefing(briefingInput, locale);
  const briefingRevision = JSON.stringify([operationId, points, settings, drone?.id, current?.checkedAt, locale, routeName, pilotName, operationMeta]);
  const operationDraft: OperationDraft = { ...operationMeta, schema: 1, points, settings, droneId: pinnedDroneId ?? drone?.id ?? '',
    analysis: current ? { winds: current.winds, checkedAt: current.checkedAt, coverage: current.coverage, restrictions: briefingInput.restrictions } : null };
  const operationToken = operationFingerprint(operationDraft);
  const operationDirty = operationRecord ? operationFingerprint({ ...operationDraft, analysis: null }) !== operationFingerprint({ ...operationRecord.draft, analysis: null }) : points.length > 0 || !!operationMeta.name || operationMeta.permits.length > 0;
  const decision = missionDecision(briefingInput, locale);
  const documentationOnly = !decision.canSave && !!operationRecord && sameOperationPlan(operationDraft, operationRecord.draft) && (operationDraft.status === operationRecord.draft.status || ['closed', 'cancelled'].includes(operationDraft.status));
  useEffect(() => { liveDraft.current = operationDraft; }, [operationToken]); // eslint-disable-line react-hooks/exhaustive-deps
  async function saveOperation() {
    if (operationSaving) return false;
    const draft = liveDraft.current ?? operationDraft;
    if (operationRecord && operationFingerprint(draft) === savedToken && !savePending.current) return true;
    if (!decision.canSave && !documentationOnly || !validOperationDraft(draft, pilotData.userId ?? undefined)) {
      setOperationError(tr('Completa el nombre, las fechas y los documentos; corrige las causas de Resumen y vuelve a calcular.', 'Complete the name, dates and documents; correct the causes in Summary and recalculate.', 'Complete nome, datas e documentos; corrija as causas do Resumo e recalcule.')); setView('operation'); return false;
    }
    const generation = saveGeneration.current;
    const pending = savePending.current ?? { token: operationFingerprint(draft), body: JSON.stringify({ id: operationId, expectedRevision: operationRecord?.revision ?? 0, requestId: crypto.randomUUID(), copiedFrom, documentationOnly, draft }) };
    savePending.current = pending; setOperationSaving(true); setOperationError(''); setOperationNotice('');
    try {
      const r = await fetchWithTimeout('/api/operations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: pending.body }, 18000);
      const data = await r.json(); if (generation !== saveGeneration.current) return false;
      if (!r.ok) {
        setOperationError(data.error === 'conflict' ? tr('La operación cambió en otro dispositivo. Tus cambios siguen aquí; abre la versión guardada antes de reemplazarla.', 'The operation changed on another device. Your changes remain here; open the saved version before replacing it.', 'A operação mudou em outro dispositivo. Suas alterações continuam aqui; abra a versão salva antes de substituí-la.')
          : data.error === 'auth' ? tr('Inicia sesión para guardar en tu cuenta.', 'Sign in to save to your account.', 'Entre para salvar na sua conta.')
          : data.error === 'mission_not_ready' ? tr('El servidor bloqueó esta misión. Revisa las causas y calcula de nuevo.', 'The server blocked this mission. Review the causes and recalculate.', 'O servidor bloqueou esta missão. Revise as causas e recalcule.')
          : tr('No se pudo guardar. Revisa los datos y reintenta.', 'Could not save. Review the data and retry.', 'Não foi possível salvar. Revise os dados e tente novamente.'));
        if (r.status < 500) savePending.current = null;
        return false;
      }
      const row = data.operation as OperationRecord;
      if (row.id !== operationId || !validOperationDraft(row.draft, pilotData.userId ?? undefined)) throw Error('Invalid operation');
      setOperationRecord(row); setSavedToken(operationFingerprint(row.draft)); savePending.current = null;
      const unchanged = operationFingerprint(liveDraft.current) === pending.token;
      if (unchanged) setSettings(row.draft.settings);
      setOperationNotice(unchanged ? tr('Operación guardada en tu cuenta.', 'Operation saved to your account.', 'Operação salva na sua conta.') : tr('Guardado anterior recuperado. Hay cambios nuevos sin guardar; pulsa Guardar otra vez.', 'Previous save recovered. New changes remain unsaved; select Save again.', 'Salvamento anterior recuperado. Há novas alterações não salvas; selecione Salvar novamente.'));
      return unchanged;
    } catch { if (generation === saveGeneration.current) setOperationError(tr('No se confirmó el guardado. Reintenta para recuperar el mismo expediente sin duplicarlo.', 'Save was not confirmed. Retry to recover the same file without duplicating it.', 'O salvamento não foi confirmado. Tente novamente para recuperar o mesmo dossiê sem duplicá-lo.')); return false; }
    finally { if (generation === saveGeneration.current) setOperationSaving(false); }
  }
  function loadOperation(row: OperationRecord, reuse: boolean) {
    const d = reuse ? reuseOperation(row.draft, `${row.draft.name} (${tr('copia', 'copy', 'cópia')})`.slice(0, 150)) : row.draft;
    if (!validOperationDraft(d, pilotData.userId ?? undefined)) { setOperationError(tr('No se pudo abrir este expediente.', 'Could not open this file.', 'Não foi possível abrir este dossiê.')); return; }
    saveGeneration.current++; savePending.current = null; setOperationSaving(false);
    const selected = pilotData.drones.find(v => v.id === d.droneId && !v.retired) ?? null;
    const defaults = missionDroneSettings(selected);
    setOperationId(reuse ? crypto.randomUUID() : row.id); setOperationRecord(reuse ? null : row); setCopiedFrom(reuse ? row.id : row.copiedFrom);
    setOperationMeta(metaFromDraft(d)); setPinnedDroneId(d.droneId); setProfileId(`${selected?.id ?? ''}|${defaults.enduranceMin}|${defaults.airspeedKmh}`);
    setPoints(d.points); setSettings({ ...d.settings, rthHeightM: d.settings.rthHeightM ?? null, enduranceMin: selected ? defaults.enduranceMin : d.settings.enduranceMin, airspeedKmh: selected ? defaults.airspeedKmh : d.settings.airspeedKmh }); setRouteName(d.name);
    setSavedToken(operationFingerprint(d)); setAnalysis(null); setPendingKey(null); abortRef.current?.abort(); requestId.current++;
    setIssuance(null); setPointHistory([]); setFinished(false); setDrawing(false); setError(null); setOperationError('');
    setOperationNotice(tr('Ruta recuperada. Revisa dron, permisos y checklist, y calcula de nuevo para actualizar las condiciones.', 'Route recovered. Review drone, permits and checklist, then recalculate to update conditions.', 'Rota recuperada. Revise drone, permissões e checklist e recalcule para atualizar as condições.'));
    setView('operation'); map.fitBounds(d.points.map(p => [p.lat, p.lon] as [number, number]), { padding: [48, 48], maxZoom: 15 });
  }
  function newOperation() {
    saveGeneration.current++; savePending.current = null; setOperationSaving(false); requestId.current++; abortRef.current?.abort();
    setOperationId(crypto.randomUUID()); setOperationRecord(null); setOperationMeta(emptyOperationMeta()); setCopiedFrom(null); setSavedToken(''); setPinnedDroneId(undefined);
    const defaults = missionDroneSettings(activeDrone); setProfileId(`${activeDrone?.id ?? ''}|${defaults.enduranceMin}|${defaults.airspeedKmh}`); setSettings(defaults);
    setPoints([]); setPointHistory([]); setRouteName(''); setAnalysis(null); setPendingKey(null); setIssuance(null); setFinished(false); setDrawing(false); setOperationError(''); setOperationNotice(''); setView('route');
  }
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
  function undoPoints() {
    if (!pointHistory.length) return;
    setRedoHistory(history => [...history, points].slice(-30));
    setPoints(pointHistory[pointHistory.length - 1]);
    setPointHistory(history => history.slice(0, -1));
    setPendingKey(null); setFinished(false); setError(null);
  }
  function redoPoints() {
    if (!redoHistory.length) return;
    setPointHistory(history => [...history, points].slice(-30));
    setPoints(redoHistory[redoHistory.length - 1]);
    setRedoHistory(history => history.slice(0, -1));
    setPendingKey(null); setFinished(false); setError(null);
  }
  function clearRoute() {
    if (!points.length) return;
    setPointHistory(history => [...history, points].slice(-30));
    setRedoHistory([]); setPoints([]); setPendingKey(null); setAnalysis(null);
    setFinished(false); setDrawing(false); setError(null); setView('route');
  }
  function switchView(next: 'route' | 'map' | 'drone' | 'summary' | 'operation') {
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
    { id: 'drone' as const, label: tr('Dron', 'Drone', 'Drone'), icon: BatteryMedium },
    { id: 'summary' as const, label: tr('Resumen', 'Summary', 'Resumo'), icon: ClipboardCheck },
  ];
  const errorText = error === 'radius'
    ? tr('Los puntos deben quedar a menos de 20 km del despegue y sin cruzar el meridiano 180°.', 'Points must stay within 20 km of takeoff and cannot cross the 180° meridian.', 'Os pontos devem ficar a menos de 20 km da decolagem e sem cruzar o meridiano 180°.')
    : error === 'points' ? tr(`Esta versión admite hasta ${MAX_MISSION_POINTS} puntos válidos.`, `This version supports up to ${MAX_MISSION_POINTS} valid points.`, `Esta versão aceita até ${MAX_MISSION_POINTS} pontos válidos.`)
    : error === 'network' ? tr('La consulta no se completó. Intenta calcular de nuevo.', 'The request did not complete. Try calculating again.', 'A consulta não foi concluída. Tente calcular novamente.')
    : tr('Revisa las coordenadas ingresadas.', 'Check the entered coordinates.', 'Confira as coordenadas informadas.');
  const droneSettings = <section className="space-y-4 rounded-3xl border bg-[var(--z-card)] p-5 shadow-sm" style={{ borderColor: 'var(--z-border)' }}>
    <div><p className="text-xs font-semibold uppercase tracking-wider text-[var(--z-cyan)]">{tr('03 · Aeronave', '03 · Aircraft', '03 · Aeronave')}</p><h3 className="mt-2 text-2xl font-bold tracking-tight">{tr('Confirma tu dron y batería', 'Confirm your drone and battery', 'Confirme seu drone e bateria')}</h3><p className="mt-2 text-sm text-[var(--z-muted)]">{tr('Revisa el equipo y las condiciones que usará el cálculo de la misión.', 'Review the aircraft and settings used to calculate the mission.', 'Revise a aeronave e as condições usadas no cálculo da missão.')}</p></div>
    <div className="rounded-2xl bg-[var(--z-surface)] p-4">
      <h4 className="mb-2 font-bold">{drone ? `${drone.nickname || drone.model}` : tr('Selecciona tu dron en Mi perfil', 'Select your drone in My profile', 'Selecione seu drone em Meu perfil')}</h4>
      {drone && <p className="mb-3 text-xs text-[var(--z-muted)]">{fmt(settings.enduranceMin, 0)} min · {fmt(settings.airspeedKmh, 0)} km/h · {tr('Reserva', 'Reserve', 'Reserva')} {settings.reservePct} %</p>}
      <label className="block font-semibold">{tr('Carga actual de la batería (%)', 'Current battery charge (%)', 'Carga atual da bateria (%)')}<input className={inputClass} type="number" min="1" max="100" step="1" value={settings.batteryPct || ''} onChange={e => setSettings(s => ({ ...s, batteryPct: Number(e.target.value) }))} /></label>
      <label className="block text-sm font-semibold">{tr('Altura RTH configurada en el dron (m)', 'RTH altitude configured on the drone (m)', 'Altura RTH configurada no drone (m)')}
        <input className={inputClass} type="number" min="10" max="500" step="1" inputMode="numeric" value={settings.rthHeightM ?? ''} onChange={e => setSettings(s => ({ ...s, rthHeightM: e.target.value === '' ? null : Number(e.target.value) }))} aria-describedby="mission-rth-note" />
      </label>
      <p id="mission-rth-note" className="text-xs leading-relaxed text-[var(--z-muted)]">{tr('Debe coincidir con el ajuste del controlador. No verifica obstáculos ni calcula consumo vertical del RTH.', 'Must match the controller setting. This does not check obstacles or calculate vertical RTH energy.', 'Deve corresponder ao ajuste do controlador. Não verifica obstáculos nem calcula o consumo vertical do RTH.')}</p>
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
  </section>;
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
          <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--z-surface)] focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]" aria-label={tr('Abrir misiones guardadas', 'Open saved missions', 'Abrir missões salvas')} title={tr('Misiones', 'Missions', 'Missões')} aria-pressed={view === 'operation'} onClick={() => switchView('operation')}><FolderOpen size={19} /></button>
          {view === 'map' && <>
            {onOpenSearch && <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--z-surface)]" aria-label={tr('Buscar lugar o aeropuerto', 'Search place or airport', 'Buscar local ou aeroporto')} onClick={() => { setDrawing(false); onOpenSearch(); }}><Search size={19} /></button>}
            {onLayerModeChange && <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--z-surface)]" aria-label={tr('Abrir capas del mapa', 'Open map layers', 'Abrir camadas do mapa')} onClick={() => onLayerModeChange(true)}><Layers size={19} /></button>}
            <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--z-surface)]" aria-label={tr('Ver todo el recorrido', 'Fit entire route', 'Ver todo o percurso')} disabled={points.length < 2} onClick={fitRoute}><LocateFixed size={20} /></button>
          </>}
          <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--z-surface)]" aria-label={tr('Cerrar planificador', 'Close planner', 'Fechar planejador')} onClick={closePlanner}><X size={20} /></button>
        </div>
        <nav className="mx-auto grid max-w-3xl grid-cols-4 gap-1 rounded-2xl bg-[var(--z-surface)] p-1" aria-label={tr('Pasos de planificación', 'Planning steps', 'Etapas do planejamento')}>
          {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={view === id} disabled={id === 'summary' && points.length < 2} onClick={() => switchView(id)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]"
            style={{ background: view === id ? 'var(--z-card)' : 'transparent', boxShadow: view === id ? '0 1px 4px #00000012' : undefined, color: view === id ? 'var(--z-cyan)' : 'var(--z-muted)' }}><Icon size={16} className="hidden sm:block" />{label}</button>)}
        </nav>
      </header>
      {view === 'map' ? <div className="pointer-events-none min-h-0 flex-1" /> : <div key={view} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-testid="planner-scroll">
        <div className="mx-auto max-w-3xl space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-5">
          {error && <p role="alert" className="rounded-2xl border p-4 text-sm" style={{ borderColor: 'var(--color-system-orange)' }}>{errorText}</p>}
          {view === 'operation' ? <OperationWorkspace key={operationId} operationId={operationId} record={operationRecord} draft={operationDraft} drones={pilotData.drones} dirty={operationDirty} saving={operationSaving} canSave={decision.canSave || documentationOnly} documentationOnly={documentationOnly} error={operationError} notice={operationNotice} reportKey={issuance?.receipt?.id} onMeta={setOperationMeta} onDrone={setPinnedDroneId} onSave={saveOperation} onOpen={loadOperation} onNew={newOperation} /> : view === 'route' ? <>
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
              <div className="flex flex-wrap gap-1">
                <button type="button" className={`${control} flex items-center gap-1.5 border-transparent text-[var(--z-cyan)]`} disabled={!pointHistory.length} onClick={undoPoints}><Undo2 size={16} />{tr('Deshacer', 'Undo', 'Desfazer')}</button>
                <button type="button" className={`${control} flex items-center gap-1.5 border-transparent text-[var(--z-cyan)]`} disabled={!redoHistory.length} onClick={redoPoints}><Redo2 size={16} />{tr('Rehacer', 'Redo', 'Refazer')}</button>
                <button type="button" className={`${control} flex items-center gap-1.5 border-transparent text-[var(--color-system-red)]`} disabled={!points.length} onClick={clearRoute}><Trash2 size={16} />{tr('Limpiar', 'Clear', 'Limpar')}</button>
              </div>
            </div>
            {points.length === 0 && <div className="rounded-3xl border border-dashed p-6 text-center" style={{ borderColor: 'var(--z-border)' }}><MapIcon className="mx-auto mb-3 h-9 w-9 text-[var(--z-cyan)]" /><p className="font-semibold">{tr('Todo empieza con un punto', 'Every route starts with a point', 'Tudo começa com um ponto')}</p><p className="mt-2 text-sm text-[var(--z-muted)]">{tr('Márcalo en el mapa o carga una ruta que ya tengas.', 'Mark it on the map or load an existing route.', 'Marque no mapa ou carregue uma rota existente.')}</p></div>}
            <MissionPointEditor points={points} format={coordFormat} defaultHeightM={settings.heightM} onChange={updatePoints} onMap={index => { switchView('map'); map.setView([points[index].lat, points[index].lon], Math.max(map.getZoom(), 15)); }} />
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
                    <label className="text-xs text-[var(--z-muted)]">{tr('Latitud', 'Latitude', 'Latitude')}<input className={`${inputClass} mt-1`} type="text" inputMode={coordFormat === 'decimal' ? 'decimal' : 'text'} placeholder={coordFormat === 'decimal' ? initialLat.toFixed(6) : formatCoordinate(initialLat, 'lat', 'dms')} value={latText} onChange={e => setLatText(e.target.value)} required /></label>
                    <label className="text-xs text-[var(--z-muted)]">{tr('Longitud', 'Longitude', 'Longitude')}<input className={`${inputClass} mt-1`} type="text" inputMode={coordFormat === 'decimal' ? 'decimal' : 'text'} placeholder={coordFormat === 'decimal' ? initialLon.toFixed(6) : formatCoordinate(initialLon, 'lon', 'dms')} value={lonText} onChange={e => setLonText(e.target.value)} required /></label>
                  </div><button type="submit" className={`${control} w-full text-[var(--z-cyan)]`} style={surface} disabled={points.length >= MAX_MISSION_POINTS}>{points.length === 0 ? tr('Añadir punto inicial', 'Add starting point', 'Adicionar ponto inicial') : points.length === 1 ? tr('Añadir punto final', 'Add destination', 'Adicionar ponto final') : tr('Añadir punto intermedio', 'Add intermediate point', 'Adicionar ponto intermediário')}</button>
                </form>
              </details>
            </div>
            <label className={`${control} flex cursor-pointer items-center justify-center gap-2 bg-[var(--z-card)] focus-within:outline-2 focus-within:outline-[var(--z-cyan)]`} style={{ borderColor: 'var(--z-border)' }}>
              {importing ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> : <Upload size={18} />}{importing ? tr('Leyendo ruta…', 'Reading route…', 'Lendo rota…') : tr('Cargar KML, KMZ, GPX o GeoJSON', 'Load KML, KMZ, GPX or GeoJSON', 'Carregar KML, KMZ, GPX ou GeoJSON')}
              <input type="file" accept=".kml,.kmz,.gpx,.geojson,.json" className="sr-only" disabled={importing} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file); }} />
            </label>
            {importError && <p role="alert" className="text-sm">{importError}</p>}
            {importedMetadata && <div role="status" className="rounded-2xl border p-3 text-xs leading-relaxed" style={{ borderColor: 'var(--z-border)' }}>
              <p className="font-semibold">{tr('Intercambio Zefyrio verificado', 'Zefyrio exchange verified', 'Intercâmbio Zefyrio verificado')} · {importedMetadata.operationNumber ?? tr('sin OP', 'no OP', 'sem OP')}{importedMetadata.operationRevision !== null ? ` · Rev. ${importedMetadata.operationRevision}` : ''}</p>
              <p>{tr(`Formato ${importedMetadata.formatVersion} · cálculo ${importedMetadata.calculationVersion} · ${importedMetadata.units.coordinates} · ${importedMetadata.units.distance} · altura ${importedMetadata.units.altitude}`, `Format ${importedMetadata.formatVersion} · calculation ${importedMetadata.calculationVersion} · ${importedMetadata.units.coordinates} · ${importedMetadata.units.distance} · altitude ${importedMetadata.units.altitude}`, `Formato ${importedMetadata.formatVersion} · cálculo ${importedMetadata.calculationVersion} · ${importedMetadata.units.coordinates} · ${importedMetadata.units.distance} · altura ${importedMetadata.units.altitude}`)}</p>
              {importedMetadata.warnings.length > 0 && <details className="pt-1"><summary className="min-h-11 cursor-pointer font-semibold">{tr(`Ver ${importedMetadata.warnings.length} advertencias conservadas`, `View ${importedMetadata.warnings.length} preserved warnings`, `Ver ${importedMetadata.warnings.length} avisos preservados`)}</summary><ul className="list-disc space-y-1 pl-5">{importedMetadata.warnings.map((warning, index) => <li key={`${index}-${warning.slice(0, 24)}`}>{warning}</li>)}</ul></details>}
            </div>}
            {imports.length > 0 && <div className="space-y-3 rounded-2xl border bg-[var(--z-card)] p-4" style={{ borderColor: 'var(--z-border)' }}>
              <label className="text-sm font-semibold">{tr('Recorrido del archivo', 'Route from file', 'Percurso do arquivo')}<select className={`${inputClass} mt-2`} value={importIndex} onChange={e => setImportIndex(Number(e.target.value))}>{imports.map((route, i) => <option key={i} value={i}>{route.name} · {route.points.length} {tr('puntos', 'points', 'pontos')}</option>)}</select></label>
              <p className="text-sm text-[var(--z-muted)]">{tr('Cargar este recorrido reemplazará los puntos actuales.', 'Loading this route replaces the current points.', 'Carregar este percurso substituirá os pontos atuais.')}</p>
              <button type="button" className={`${control} w-full`} style={surface} onClick={() => applyImported(imports[importIndex])}>{tr('Usar este recorrido', 'Use this route', 'Usar este percurso')}</button>
            </div>}
            <p className="px-1 text-xs leading-relaxed text-[var(--z-muted)]">{tr('Recorridos de hasta 20 km del punto inicial. La ruta se conserva al cambiar entre vistas.', 'Routes within 20 km of the starting point. Your route is kept when switching views.', 'Percursos a até 20 km do ponto inicial. A rota é mantida ao alternar entre vistas.')}</p>
          </> : view === 'drone' ? droneSettings : <>
            <div><p className="text-xs font-semibold uppercase tracking-wider text-[var(--z-cyan)]">{tr('04 · Resumen', '04 · Summary', '04 · Resumo')}</p><h3 className="mt-2 text-2xl font-bold tracking-tight">{tr('Tu plan, de un vistazo', 'Your plan at a glance', 'Seu plano em um olhar')}</h3><p className="mt-2 text-sm text-[var(--z-muted)]">{points.length} {tr('puntos', 'points', 'pontos')} · {fmt(estimate.distanceKm, 2)} km · {tr('regreso incluido', 'return included', 'retorno incluído')}</p></div>


          {decision.level !== 'ready' && <section data-testid="mission-admission" role={decision.level === 'blocked' ? 'alert' : 'status'} className="space-y-3 rounded-3xl border-2 bg-[var(--z-card)] p-5" style={{ borderColor: decision.level === 'blocked' ? 'var(--color-system-red)' : 'var(--color-system-orange)' }}>
            <h3 className="text-xl font-bold" style={{ color: decision.level === 'blocked' ? 'var(--color-system-red)' : 'var(--z-text)' }}>{decision.title}</h3>
            {decision.reasons.slice(0, 2).map(r => <p key={r.code} className="text-sm font-semibold leading-relaxed">{r.text}</p>)}
            <p className="text-sm text-[var(--z-muted)]">{decision.reasons[0]?.action}</p>
            <p className="text-sm font-bold">{tr('Guardar y emitir están bloqueados hasta corregir y recalcular.', 'Saving and issuing are blocked until corrected and recalculated.', 'Salvar e emitir estão bloqueados até corrigir e recalcular.')}</p>
          </section>}
          <MissionTerrainProfile coverage={terrain?.key === terrainKey ? terrain.coverage : view === 'summary' && points.length > 1 ? 'loading' : 'unavailable'} samples={terrain?.key === terrainKey ? terrain.samples : []} spacingKm={terrain?.key === terrainKey ? terrain.spacingKm : missionTerrainSamples(points).spacingKm} checkedAt={terrain?.key === terrainKey ? terrain.checkedAt : null} heightM={settings.heightM} />
          {points.length > 1 && <MissionTerrain3D points={points} samples={terrain?.key === terrainKey ? terrain.samples : []} />}
          <MissionCoveragePanel key={operationId} value={operationMeta.camera} onChange={camera => setOperationMeta(meta => { const next = { ...meta }; if (camera) next.camera = camera; else delete next.camera; return next; })} heightM={settings.heightM} speedKmh={settings.airspeedKmh} routeDistanceKm={estimate.legs.filter(leg => !leg.returning).reduce((total, leg) => total + leg.distanceKm, 0)} enduranceMin={settings.enduranceMin} batteryPct={settings.batteryPct} />
          <MissionBriefingPanel report={briefing} input={briefingInput} revision={briefingRevision} operationId={operationId} pilotName={pilotName} issuance={issuance} setIssuance={setIssuance} beforeIssue={saveOperation} operationNumber={operationRecord?.number} />
          <button type="button" className={`${control} flex w-full items-center justify-center gap-2`} style={surface} disabled={points.length < 2 || !missionDecision(briefingInput, locale).canSave} onClick={download}><Download size={16} />{tr('Exportar plan para intercambio (GeoJSON)', 'Export plan for exchange (GeoJSON)', 'Exportar plano para intercâmbio (GeoJSON)')}</button>
          <p className="text-xs text-[var(--z-muted)]">{tr('GeoJSON conserva OP, revisión, unidades, versión de cálculo y advertencias. Se puede reimportar en Zefyrio; no es una misión ejecutable ni envía órdenes al dron.', 'GeoJSON keeps OP, revision, units, calculation version and warnings. It can be reimported into Zefyrio; it is not an executable flight mission and sends no drone commands.', 'GeoJSON mantém OP, revisão, unidades, versão de cálculo e avisos. Pode ser reimportado no Zefyrio; não é uma missão executável e não envia comandos ao drone.')}</p>

          </>}
        </div>
      </div>}
      <footer className="pointer-events-auto shrink-0 border-t bg-[var(--z-card)] px-4 pt-3" style={{ borderColor: 'var(--z-border)', paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <div className="mx-auto max-w-3xl">
          {view === 'map' && <>
            <div className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] font-semibold" aria-label={tr('Leyenda de dirección de ruta', 'Route direction legend', 'Legenda de direção do percurso')}>
              <span className="flex items-center gap-1.5"><i className="w-5 border-t-[3px] border-[var(--z-cyan)]" />{tr('Ida', 'Outbound', 'Ida')}</span>
              <span className="flex items-center gap-1.5"><i className="w-5 border-t-[3px] border-dashed border-[var(--color-system-orange)]" />{tr('Regreso al despegue', 'Return to takeoff', 'Retorno à decolagem')}</span>
              <span className="flex items-center gap-1" aria-label={tr('El norte está arriba', 'North is up', 'O norte está acima')}>N ↑</span>
              <span className="flex items-end gap-1" aria-label={tr(`Escala aproximada: ${scale.label}`, `Approximate scale: ${scale.label}`, `Escala aproximada: ${scale.label}`)}><i className="mb-0.5 block border-b-2 border-x border-current" style={{ width: `${scale.width}px` }} />{scale.label}</span>
            </div>
            <p role="status" className="mb-3 text-center text-sm font-medium">{error ? errorText : drawing ? tr('Toca el mapa para añadir puntos; toca Cancelar para terminar.', 'Tap the map to add points; tap Cancel to finish.', 'Toque o mapa para adicionar pontos; toque em Cancelar para terminar.') : searchSelection ? tr(`Lugar centrado: ${searchSelection.name}. Toca el mapa para añadir un punto.`, `Centered on ${searchSelection.name}. Tap the map to add a point.`, `Local centralizado: ${searchSelection.name}. Toque o mapa para adicionar um ponto.`) : tr(`${points.length} ${points.length === 1 ? 'punto' : 'puntos'} · Arrastra un punto para moverlo.`, `${points.length} ${points.length === 1 ? 'point' : 'points'} · Drag a point to move it.`, `${points.length} ${points.length === 1 ? 'ponto' : 'pontos'} · Arraste um ponto para movê-lo.`)}</p>
          </>}
          <div className="flex gap-3">
            {view === 'operation' ? <button type="button" className={`${control} flex min-h-12 w-full items-center justify-center gap-2`} style={{ background: 'var(--z-cyan)', color: '#fff', borderColor: 'var(--z-cyan)' }} onClick={() => switchView('summary')} disabled={points.length < 2}>{tr('Volver al resumen', 'Return to summary', 'Voltar ao resumo')}<ArrowRight size={17} /></button>
              : view === 'route' ? <button type="button" className={`${control} flex min-h-12 w-full items-center justify-center gap-2`} style={{ background: 'var(--z-cyan)', color: '#fff', borderColor: 'var(--z-cyan)' }} onClick={() => points.length < 2 ? startPlacement() : switchView('map')}>{points.length < 2 ? addLabel : tr('Continuar al mapa', 'Continue to map', 'Continuar para o mapa')}<ArrowRight size={17} /></button>
              : view === 'map' ? <>
                <button type="button" className={`${control} flex min-h-12 flex-1 items-center justify-center gap-2`} style={{ background: 'var(--z-cyan)', color: '#fff', borderColor: 'var(--z-cyan)' }} disabled={points.length >= MAX_MISSION_POINTS && !drawing} onClick={() => {
                  if (drawing && points.length < 2) { setDrawing(false); return; }
                  if (points.length >= 2) { setDrawing(false); switchView('drone'); return; }
                  startPlacement();
                }}>
                  {drawing && points.length < 2 ? <X size={18} /> : points.length >= 2 ? <ArrowRight size={18} /> : <Plus size={18} />}
                  {drawing && points.length < 2 ? tr('Detener colocación', 'Stop placing points', 'Parar de adicionar pontos') : points.length >= 2 ? tr('Continuar al dron', 'Continue to drone', 'Continuar para o drone') : addLabel}
                </button>
                {points.length >= 2 && <button type="button" className={`${control} flex min-h-12 items-center justify-center gap-2`} style={surface} disabled={drawing || points.length >= MAX_MISSION_POINTS} onClick={startPlacement}><Plus size={17} />{tr('Añadir parada', 'Add stop', 'Adicionar parada')}</button>}
              </>
              : view === 'drone' ? <button type="button" className={`${control} flex min-h-12 w-full items-center justify-center gap-2`} style={{ background: 'var(--z-cyan)', color: '#fff', borderColor: 'var(--z-cyan)' }} onClick={() => points.length < 2 ? switchView('route') : switchView('summary')}>{points.length < 2 ? tr('Completar ruta', 'Complete route', 'Completar rota') : tr('Continuar al resumen', 'Continue to summary', 'Continuar para o resumo')}<ArrowRight size={17} /></button>
              : <button type="button" className={`${control} flex min-h-12 w-full items-center justify-center gap-2`} style={{ background: 'var(--z-cyan)', color: '#fff', borderColor: 'var(--z-cyan)' }} disabled={points.length < 2 || !settingsValid(settings) || busy} onClick={analyze}>{busy ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> : <ClipboardCheck size={18} />}{busy ? tr('Calculando ruta…', 'Calculating route…', 'Calculando rota…') : tr('Calcular ruta', 'Calculate route', 'Calcular rota')}</button>}
          </div>
        </div>
      </footer>
    </section>
  );

  return <>
    {open && points.map((p, i) => <Marker key={i} position={[p.lat, p.lon]} draggable={!finished}
      icon={L.divIcon({ className: 'mission-waypoint', html: `<div style="width:32px;height:32px;display:grid;place-items:center;border-radius:50%;background:var(--z-card);border:3px solid var(--z-cyan);color:var(--z-text);font-weight:800">${i === 0 ? 'H' : i}</div>`, iconSize: [32, 32], iconAnchor: [16, 16] })}
      eventHandlers={{ dragend(e) { const p = (e.target as L.Marker).getLatLng(); const next = points.map((v, index) => index === i ? { ...v, lat: p.lat, lon: p.lng } : v); if (routeProblem(next)) (e.target as L.Marker).setLatLng([points[i].lat, points[i].lon]); updatePoints(next); } }}>
      <Tooltip>{i === 0 ? tr('Punto inicial · despegue y regreso', 'Starting point · takeoff and return', 'Ponto inicial · decolagem e retorno') : i === points.length - 1 ? tr('Punto final', 'Destination', 'Ponto final') : `${tr('Intermedio', 'Intermediate', 'Intermediário')} ${i}`}</Tooltip>
    </Marker>)}
    {open && path.length > 1 && <>
      <Polyline positions={points.map(p => [p.lat, p.lon])} pathOptions={{ color: '#ffffff', weight: 7, opacity: 0.7 }} interactive={false} />
      <Polyline positions={points.map(p => [p.lat, p.lon])} pathOptions={{ color: 'var(--z-cyan)', weight: 4 }} />
      <Polyline positions={[[points[points.length - 1].lat, points[points.length - 1].lon], [points[0].lat, points[0].lon]]} pathOptions={{ color: '#0f172a', weight: 7, opacity: 0.45, dashArray: '8 8' }} interactive={false} />
      <Polyline positions={[[points[points.length - 1].lat, points[points.length - 1].lon], [points[0].lat, points[0].lon]]} pathOptions={{ color: 'var(--color-system-orange)', weight: 4, dashArray: '8 8' }} />
      {points.slice(0, -1).map((from, i) => <Marker key={`outbound-direction-${i}`} interactive={false} position={[(from.lat + points[i + 1].lat) / 2, (from.lon + points[i + 1].lon) / 2]} icon={directionIcon(bearing(from, points[i + 1]), 'var(--z-cyan)')} />)}
      <Marker interactive={false} position={[(points[points.length - 1].lat + points[0].lat) / 2, (points[points.length - 1].lon + points[0].lon) / 2]} icon={directionIcon(bearing(points[points.length - 1], points[0]), 'var(--color-system-orange)')} />
      {estimate.legs.map((leg, i) => <CircleMarker key={i} center={[(leg.from.lat + leg.to.lat) / 2, (leg.from.lon + leg.to.lon) / 2]} radius={5} pathOptions={{ color: 'var(--z-cyan)' }}><Tooltip>{i + 1} · {fmt(leg.minutes)} min</Tooltip></CircleMarker>)}
    </>}
    {createPortal(panel, document.getElementById('phone-modal-root') ?? map.getContainer().parentElement ?? map.getContainer())}
  </>;
}

function bearing(from: MissionPoint, to: MissionPoint): number {
  const a = from.lat * Math.PI / 180, b = to.lat * Math.PI / 180, d = (to.lon - from.lon) * Math.PI / 180;
  return (Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) * 180 / Math.PI + 360) % 360;
}
function directionIcon(degrees: number, color: string) {
  // SVG arrow points East (90° compass) at rotate(0deg), so subtract 90° to align with compass bearing.
  return L.divIcon({ className: 'mission-direction', html: `<span aria-hidden="true" style="display:block;width:22px;height:22px;transform:rotate(${degrees - 90}deg);color:${color};filter:drop-shadow(0 0 2px rgba(15,23,42,.85)) drop-shadow(0 0 1px rgba(255,255,255,.9))"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span>`, iconSize: [22, 22], iconAnchor: [11, 11] });
}
function mapScale(map: L.Map): { label: string; width: number } {
  const size = map.getSize(), y = Math.max(0, size.y - 120);
  const span = map.distance(map.containerPointToLatLng([24, y]), map.containerPointToLatLng([104, y]));
  if (!Number.isFinite(span) || span <= 0) return { label: '—', width: 64 };
  const magnitude = 10 ** Math.floor(Math.log10(span));
  const step = [5, 2, 1].map(n => n * magnitude).find(n => n <= span) ?? magnitude / 2;
  return { label: step >= 1000 ? `${Number((step / 1000).toPrecision(2))} km` : `${Math.round(step)} m`, width: Math.max(16, Math.round(80 * step / span)) };
}

function formatLimit(limit: MissionZone['properties']['lowerLimit']): string {
  if (!limit || limit.value == null) return '—';
  return `${limit.value} ${limit.unit === 0 ? 'm' : limit.unit === 1 ? 'ft' : limit.unit === 6 ? 'FL' : '?'} ${limit.referenceDatum === 0 ? 'MSL' : limit.referenceDatum === 1 ? 'AGL' : ''}`;
}

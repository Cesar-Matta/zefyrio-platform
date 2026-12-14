"use client";
import { formatAirac } from '@/lib/airac';
import { countryCodeAt } from '@/lib/countryCode';
import type { PointKind, PointProps, PointsResponse } from '@/lib/openaipPoints';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, GeoJSON, Circle, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Shield, Wind, Plane, Map as MapIcon, X, CloudRain, Navigation, RadioTower, Layers, Cloud, Sun, Crosshair, MapPin, Flag, Eye, AlertTriangle, ShieldAlert, Target, type LucideIcon } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';
import SmartAirportMarker from './SmartAirportMarker';
import ForecastBar8Day from '../weather/ForecastBar8Day';
import type { MetarData, AircraftPosition } from '@/lib/types/api';
import { fetchWithTimeout } from '@/lib/api/fetchWithTimeout';
import { useStore } from '@/store/useStore';
import type { Drone } from '@/lib/api/pilot';
import { returnRadiusKm, BATTERY_RESERVE } from '@/lib/range';
import { kt } from '@/lib/units';

interface AirspaceProps {
  type?: number | string;
  typeLabel?: string;
  icaoClass?: number | string;
  activity?: number | string;
}

interface AirspaceFeature {
  type: 'Feature';
  geometry: { type: string; coordinates: unknown[] };
  properties: {
    _id?: string;
    name?: string;
    type?: number | string;
    typeLabel?: string;
    icaoClass?: number | string;
    activity?: number | string;
    upperLimit?: { value?: number; unit?: number; referenceDatum?: number };
    lowerLimit?: { value?: number; unit?: number; referenceDatum?: number };
    country?: string;
    /** Zones from an official AIP: limits as published, authority and AIRAC date. */
    aip?: { upper: string; lower: string; authority: string; airac: string; remarks?: string };
    /** Colombia's official drone zones (Aerocivil, Visor Geográfico UAS). */
    aerocivil?: { lower: string | null; upper: string | null; remarks: string; editedAt: string | null };
  };
}

// ─── Icons & Components ──────────────────────────────────────────────────────


/** Colombian airport details shown in the airport popup. */
type AirportProps = { icaoCode?: string; name?: string; iataCode?: string; lat: number; lon: number; [key: string]: unknown };

const HUD_COLORS = {
  cyan: 'var(--color-system-blue)',
  green: 'var(--color-system-green)',
  amber: 'var(--color-system-orange)',
  red: 'var(--color-system-red)',
  purple: '#8B5CF6',
};

const C = { E: 'E', F: 'F', G: 'G' };
const T = { RESTRICTED: 'R', DANGER: 'D', PROHIBITED: 'P', CTR: 'CTR', TMA: 'TMA', SPECIAL: 'SUA' };
const ACT = { MILITARY: 'MIL', GLIDING: 'GLD', HANGGLIDING: 'HG', RC: 'RC', PARACHUTING: 'PAR' };

interface LayerDef { id: string; label: string; icon: LucideIcon; color: string; group: string; filter?: (p: AirspaceProps) => boolean; }

const LAYER_DEFS: LayerDef[] = [
  // Colombia, Aerocivil (only sent for Colombia)
  { id: 'znvd',       label: 'No vuelo drones', icon: ShieldAlert, color: '#DC2626', group: 'navigation', filter: p => p.type === 'ZNVD' },
  { id: 'ad6',        label: 'Aeropuertos · 6 km',  icon: Plane,      color: '#F97316', group: 'navigation', filter: p => p.type === 'AD6' },
  { id: 'ad9',        label: 'Aeropuertos · 6 a 9 km', icon: Plane,   color: '#FBBF24', group: 'navigation', filter: p => p.type === 'AD9' },
  { id: 'hel',        label: 'Helipuertos · 3 km',  icon: Target,     color: '#EC4899', group: 'navigation', filter: p => p.type === 'HEL' },
  { id: 'dep',        label: 'Aviación deportiva',  icon: Wind,       color: '#14B8A6', group: 'navigation', filter: p => p.type === 'DEP' },
  { id: 'hnCtl',      label: 'Aeropuertos · 5 km',  icon: Plane,      color: '#F97316', group: 'navigation', filter: p => p.type === 'HN_CTL' },
  { id: 'hnAd',       label: 'Aeródromos · 3 km',   icon: Plane,      color: '#FB923C', group: 'navigation', filter: p => p.type === 'HN_AD' },
  { id: 'hnHel',      label: 'Helipuertos · 1 km',  icon: Target,     color: '#EC4899', group: 'navigation', filter: p => p.type === 'HN_HEL' },
  { id: 'classE',     label: 'Clase E',          icon: MapPin,     color: '#9B59B6', group: 'navigation',  filter: p => p.icaoClass === C.E },
  { id: 'classF',     label: 'Clase F',          icon: MapPin,     color: '#6C3483', group: 'navigation',  filter: p => p.icaoClass === C.F },
  { id: 'classG',     label: 'Clase G',          icon: MapPin,     color: '#27AE60', group: 'navigation',  filter: p => p.icaoClass === C.G },
  { id: 'restricted', label: 'Área Restringida', icon: ShieldAlert,color: 'var(--color-system-red)', group: 'navigation',  filter: p => p.type === T.RESTRICTED },
  { id: 'danger',     label: 'Área de Peligro',  icon: AlertTriangle, color: 'var(--color-system-orange)', group: 'navigation',  filter: p => p.type === T.DANGER },
  { id: 'prohibited', label: 'Área Prohibida',   icon: X,          color: '#CC0000', group: 'navigation',  filter: p => p.type === T.PROHIBITED },
  { id: 'ctr',        label: 'CTR',              icon: Target,     color: '#0088FF', group: 'navigation',  filter: p => p.type === T.CTR },
  { id: 'tma',        label: 'TMA',              icon: Navigation, color: '#00CCFF', group: 'navigation',  filter: p => p.type === T.TMA },
  { id: 'special',    label: 'Uso Especial',     icon: Flag,       color: '#C0392B', group: 'navigation',  filter: p => p.type === T.SPECIAL },
  { id: 'military',   label: 'Área Militar',     icon: Shield,     color: '#808000', group: 'navigation',  filter: p => p.activity === ACT.MILITARY },
  { id: 'navaids',    label: 'Radioayudas',      icon: RadioTower, color: '#3498DB', group: 'navigation' },
  { id: 'hanggliding',label: 'Parapente y ala delta',icon: Wind,    color: '#E67E22', group: 'navigation' },
  { id: 'obstacles',  label: 'Obstáculos',       icon: AlertTriangle, color: '#E74C3C', group: 'navigation' },
  { id: 'rc',         label: 'RC Airfields',     icon: RadioTower, color: '#00CED1', group: 'navigation',  filter: p => p.activity === ACT.RC },
  { id: 'parachuting',label: 'Paracaidismo',     icon: Crosshair,  color: '#FFD700', group: 'navigation',  filter: p => p.activity === ACT.PARACHUTING },
  // Last on purpose: only catches controlled airspace that no layer above matched
  { id: 'classAD',    label: 'Clase A–D (otros)', icon: MapPin,    color: '#2E86C1', group: 'navigation',  filter: p => typeof p.icaoClass === 'string' && ['A', 'B', 'C', 'D'].includes(p.icaoClass) },
  { id: 'range',      label: 'Alcance de tu dron', icon: Target,     color: '#22C55E', group: 'navigation' },
  { id: 'adsb',       label: 'Tráfico ADS-B en Vivo', icon: Plane, color: 'var(--color-system-green)', group: 'traffic' },
  { id: 'airports',   label: 'Aeropuertos y METAR', icon: RadioTower, color: 'var(--color-system-blue)', group: 'airports' },
  { id: 'satellite',  label: 'Satélite Visual',  icon: Eye,        color: '#94A3B8', group: 'base' },
  { id: 'goes',       label: 'Nubes GOES‑19',    icon: Cloud,      color: '#38BDF8', group: 'base' },
  { id: 'rain',       label: 'Radar de lluvia',  icon: CloudRain,  color: '#3B82F6', group: 'base' },
  { id: 'cloudsIr',   label: 'Nubes infrarrojas', icon: Cloud,     color: '#9333EA', group: 'base' },
  { id: 'cloudsVis',  label: 'Nubes visibles',   icon: Sun,        color: '#FBBF24', group: 'base' },
  { id: 'openaipChart', label: 'Carta aeronáutica', icon: MapIcon,   color: '#0EA5E9', group: 'base' },
];

// Map layers fed by /api/openaip-points (OpenAIP live, by country).
const POINT_LAYERS: { id: string; kind: PointKind; color: string }[] = [
  { id: 'obstacles', kind: 'obstacles', color: '#E74C3C' },
  { id: 'hanggliding', kind: 'hang-glidings', color: '#E67E22' },
  { id: 'navaids', kind: 'navaids', color: '#3498DB' },
];

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Tooltip text of one OpenAIP point. Names come from OpenAIP, so they are escaped. */
function pointTooltip(kind: PointKind, p: PointProps, color: string): string {
  const lines: string[] = [];
  if (kind === 'obstacles') {
    lines.push(`${p.typeLabel} · altura ${p.heightM != null ? `${p.heightM} m` : 'desconocida'}`);
    if (p.elevationM != null) lines.push(`${p.elevationM} m sobre el nivel del mar`);
  } else if (kind === 'hang-glidings') {
    lines.push(p.typeLabel);
    if (p.windDirs) lines.push(`Viento apto: ${p.windDirs}`);
    if (p.elevationM != null) lines.push(`${p.elevationM} m sobre el nivel del mar`);
  } else {
    lines.push([p.typeLabel, p.frequency].filter(Boolean).join(' · '));
  }
  const title = kind === 'navaids' && p.identifier ? `${p.identifier} · ${p.name}` : p.name;
  return `<div style="font-size: 10px; font-weight: bold;">${escapeHtml(title)}`
    + lines.map((l) => `<br/><span style="color: ${color};">${escapeHtml(l)}</span>`).join('')
    + '</div>';
}

const POINT_ICON: Record<PointKind, string> = {
  obstacles: `<div style="width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-bottom: 14px solid #E74C3C; filter: drop-shadow(0 0 2px #E74C3C);"></div>`,
  'hang-glidings': `<div style="width: 16px; height: 16px; background: #E67E22; border: 2px solid white; border-radius: 4px; box-shadow: 0 0 4px #E67E22; display: flex; align-items: center; justify-content: center;"><span style="color: white; font-size: 10px;">🪁</span></div>`,
  navaids: `<div style="width: 14px; height: 14px; background: #3498DB; border: 2px solid white; border-radius: 50%; box-shadow: 0 0 4px #3498DB;"></div>`,
};

const LAYER_INITIAL: Record<string, boolean> = {
  classE: false, classF: false, classG: false,
  restricted: true, danger: true, prohibited: true, ctr: true, tma: false, special: false,
  military: false, gliding: false, hanggliding: false, obstacles: false, navaids: false, rc: false, parachuting: false, range: false,
  znvd: true, ad6: true, ad9: false, hel: true, dep: false, hnCtl: true, hnAd: true, hnHel: true,
  openaipChart: false,
  classAD: false,
  adsb: true, satellite: false, goes: false, airports: true, rain: false, cloudsIr: false, cloudsVis: false,
};

const GROUP_META: Record<string, { label: string; icon: LucideIcon; accent: string }> = {
  navigation:  { label: 'NAVEGACIÓN',    icon: MapIcon,      accent: 'var(--color-system-red)' },
  traffic:     { label: 'TRÁFICO VIVO',  icon: Plane,        accent: 'var(--color-system-green)' },
  airports:    { label: 'AERÓDROMOS',    icon: RadioTower,   accent: 'var(--color-system-blue)' },
  base:        { label: 'MAPA BASE',     icon: Layers,       accent: '#94A3B8' },
};

function MapEventsHandler({ onMoveEnd, onDoubleClick }: {
  onMoveEnd: (lat: number, lon: number, zoom: number, bbox: string) => void;
  onDoubleClick?: (lat: number, lon: number) => void;
}) {
  const map = useMapEvents({
    moveend: () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      const bounds = map.getBounds();
      const bbox = `${bounds.getSouth()},${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()}`;
      onMoveEnd(center.lat, center.lng, zoom, bbox);
    },
    dblclick: (e) => {
      if (onDoubleClick) onDoubleClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

/**
 * Leaflet measures its box once, when it mounts. The map tab opens with a
 * zoom-in animation, so that first measure can be wrong and leave grey,
 * empty tiles. Re-measure after the animation and whenever the box changes.
 */
function MapSizeFixer() {
  const map = useMap();
  useEffect(() => {
    const fix = () => map.invalidateSize();
    const timers = [100, 600, 1200].map(ms => setTimeout(fix, ms));
    const el = map.getContainer();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fix) : null;
    ro?.observe(el);
    return () => { timers.forEach(clearTimeout); ro?.disconnect(); };
  }, [map]);
  return null;
}

/** Moves the map when a better fix arrives (e.g. GPS after the IP guess). */
function RecenterOnLocation({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  const last = useRef({ lat, lon });
  useEffect(() => {
    const moved = Math.abs(lat - last.current.lat) > 0.02 || Math.abs(lon - last.current.lon) > 0.02;
    if (!moved) return;
    last.current = { lat, lon };
    map.setView([lat, lon], map.getZoom());
  }, [lat, lon, map]);
  return null;
}

/** OpenAIP units: 0 = metres, 1 = feet, 6 = flight level */
function formatLimit(limit?: { value?: number; unit?: number; referenceDatum?: number }): string {
  if (!limit || !limit.value) return 'SFC';
  if (limit.unit === 6) return `FL${String(limit.value).padStart(3, '0')}`;
  const unit = limit.unit === 0 ? 'M' : 'FT';
  const datum = limit.referenceDatum === 0 ? ' AGL' : limit.referenceDatum === 1 ? ' MSL' : '';
  return `${limit.value} ${unit}${datum}`;
}

const createAircraftIcon = (trueTrack: number, category: string) => {
  const rotate = (trueTrack || 0) - 45;
  const size = category === '5' ? 28 : 20;
  const color = category === '7' ? HUD_COLORS.cyan : HUD_COLORS.green;
  
  return L.divIcon({
    className: 'adsb-icon',
    html: `<div style="width: ${size}px; height: ${size}px; transform: rotate(${rotate}deg); filter: drop-shadow(0 0 4px ${color});">
      <svg viewBox="0 0 24 24" fill="${color}"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

interface InteractiveMapViewProps {
  initialLat: number;
  initialLon: number;
  onSyncLocation?: (lat: number, lon: number) => void;
  /** The pilot's usual drone, for the range circles. */
  drone?: Drone | null;
}

export default function InteractiveMapView({ initialLat, initialLon, onSyncLocation, drone = null }: InteractiveMapViewProps) {
  const { isDark } = useTheme();
  const [layers, setLayers] = useState<Record<string, boolean>>(LAYER_INITIAL);
  const [showControls, setShowControls] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowControls(false);
      }
    }
    if (showControls) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showControls]);
  const [aircrafts, setAircrafts] = useState<AircraftPosition[]>([]);
  // 'unavailable' = every ADS-B source failed, which is not the same as an empty sky
  const [adsbStatus, setAdsbStatus] = useState<'loading' | 'ok' | 'unavailable'>('loading');
  const [metars, setMetars] = useState<MetarData[]>([]);
  const [tafs, setTafs] = useState<Array<{ icaoId: string; rawTAF?: string }>>([]);
  const [notams, setNotams] = useState<Array<{ icaoId: string; id?: string; content?: string }>>([]);
  // Latest RainViewer radar frame; 'error' when the service did not answer.
  const [rainPath, setRainPath] = useState<string | null>(null);
  const [rainError, setRainError] = useState(false);
  // `k` per feature: id plus geometry size, so <GeoJSON> redraws only when its outline changed.
  const [airspaces, setAirspaces] = useState<{ k: string; f: AirspaceFeature }[]>([]);
  // Colombia without the Aerocivil's zones (zoomed too far out, or the viewer failed).
  const [acMissing, setAcMissing] = useState<'zoom' | 'unavailable' | null>(null);
  // OpenAIP points per layer; `v` changes with each answer so <GeoJSON> redraws.
  const [points, setPoints] = useState<Partial<Record<PointKind, PointsResponse & { v: number }>>>({});
  // GOES-19 GeoColor satellite layer (cloud cover, both hemispheres)
  const [goesTile, setGoesTile] = useState<{ url: string; iso: string | null } | null>(null);
  // Colombia local airport info (from co_airports.geojson)
  const [coAirports, setCoAirports] = useState<Record<string, AirportProps>>({});
  const lastAeroFetch = React.useRef<{lat: number, lon: number}>({ lat: -999, lon: -999 });
  
  const [mapState, setMapState] = useState({
    lat: initialLat, lon: initialLon, zoom: 9,
    bbox: `${initialLat-1},${initialLon-1},${initialLat+1},${initialLon+1}`
  });

  useEffect(() => {
    // Load Colombia local airport info for enriched popups
    fetch('/data/co_airports.geojson')
      .then(r => r.json())
      .then((d: { features: Array<{ properties: AirportProps & { icaoCode?: string }, geometry?: { coordinates?: number[] } }> }) => {
        const map: Record<string, AirportProps> = {};
        d.features.forEach(f => {
          const icao = f.properties.icaoCode;
          if (icao && f.geometry?.coordinates) {
            map[icao.toUpperCase()] = { 
              ...f.properties, 
              lat: f.geometry.coordinates[1], 
              lon: f.geometry.coordinates[0] 
            };
          }
        });
        setCoAirports(map);
      })
      .catch(() => {});
  }, []);

  const handleMapMove = useCallback((lat: number, lon: number, zoom: number, bbox: string) => {
    setMapState({ lat, lon, zoom, bbox });
  }, []);

  // Fetch the latest GOES-19 frame (and refresh it) only while the layer is on
  useEffect(() => {
    if (!layers.goes) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/api/satellite');
        const d = await r.json() as { urlTemplate: string; iso: string | null };
        if (alive && d.urlTemplate) setGoesTile({ url: d.urlTemplate, iso: d.iso });
      } catch { /* keep previous frame on error */ }
    };
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => { alive = false; clearInterval(interval); };
  }, [layers.goes]);

  // Rain radar (RainViewer): fetch the newest frame only while the layer is on.
  // No invented fallback frame: if the service fails, the layer stays empty
  // and a note says so.
  useEffect(() => {
    if (!layers.rain) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetchWithTimeout('https://api.rainviewer.com/public/weather-maps.json', {}, 6000);
        const d = await r.json() as { radar?: { past?: Array<{ path: string }> } };
        const past = d.radar?.past ?? [];
        if (!alive) return;
        if (past.length > 0) { setRainPath(past[past.length - 1].path); setRainError(false); }
        else setRainError(true);
      } catch { if (alive) setRainError(true); }
    };
    load();
    const interval = setInterval(load, 10 * 60 * 1000);
    return () => { alive = false; clearInterval(interval); };
  }, [layers.rain]);

  useEffect(() => {
    if (!layers.adsb) return;
    const fetchAdsb = async () => {
      try {
        const res = await fetch(`/api/adsb?bbox=${mapState.bbox}`);
        const data = await res.json() as { aircraft?: AircraftPosition[]; source?: string; stale?: boolean };
        if (!res.ok || data.source === 'none') {
          setAdsbStatus('unavailable');
          setAircrafts([]);
          return;
        }
        setAircrafts(data.aircraft ?? []);
        setAdsbStatus('ok');
      } catch (err) {
        console.error("ADS-B Fetch Error:", err);
        setAdsbStatus('unavailable');
      }
    };
    fetchAdsb();
    const interval = setInterval(fetchAdsb, 15000);
    return () => clearInterval(interval);
  }, [layers.adsb, mapState.bbox]);

  useEffect(() => {
    // Prevent refetching (which unmounts popups) on micro-movements like Leaflet popup auto-pan
    if (Math.abs(mapState.lat - lastAeroFetch.current.lat) < 0.5 && 
        Math.abs(mapState.lon - lastAeroFetch.current.lon) < 0.5) {
      return;
    }
    lastAeroFetch.current = { lat: mapState.lat, lon: mapState.lon };

    // Re-fetch aeronautical data when map center changes significantly
    // Use bbox to get airports for the entire visible screen
    fetch(`/api/aero?bbox=${mapState.bbox}`)
      .then(r => r.json())
      .then(d => { 
        if (d.metar) setMetars(d.metar); 
        if (d.taf) setTafs(d.taf);
        if (d.notams) setNotams(d.notams);
      })
      .catch(() => {});
  }, [mapState.lat, mapState.lon, mapState.bbox]);

  useEffect(() => {
    const parts = mapState.bbox.split(',');
    if (parts.length !== 4) return;
    const [south, west, north, east] = parts;
    let cancelled = false;
    // OpenAIP is queried by country (the map centre's), not by area.
    countryCodeAt(mapState.lat, mapState.lon)
      .then(cc => fetch(`/api/airspaces?south=${south}&west=${west}&north=${north}&east=${east}${cc ? `&country=${cc}` : ''}`)
        .then(r => r.json())
        .then(d => {
          if (cancelled) return;
          if (!d.features) { setAcMissing(cc === 'CO' ? 'unavailable' : null); return; }
          setAirspaces((d.features as AirspaceFeature[]).map((f, i) => ({ f, k: `${f.properties._id || f.properties.name || i}-${JSON.stringify(f.geometry ?? null).length}` })));
          setAcMissing(cc === 'CO' && (d.aerocivilError === 'zoom' || d.aerocivilError === 'unavailable') ? d.aerocivilError : null);
        })
        .catch(() => { if (!cancelled) setAcMissing(cc === 'CO' ? 'unavailable' : null); }))
      .catch(() => {});
    return () => { cancelled = true; };
  }, [mapState.bbox, mapState.lat, mapState.lon]);

  // Obstacles, free-flight sites and navaids: only for the layers that are on.
  const pointKindsOn = POINT_LAYERS.filter(l => layers[l.id]).map(l => l.kind).join(',');
  useEffect(() => {
    if (!pointKindsOn) return;
    const parts = mapState.bbox.split(',');
    if (parts.length !== 4) return;
    // Rounded so the CDN can reuse answers for nearby views.
    const [south, west, north, east] = parts.map(v => Number(v).toFixed(2));
    let cancelled = false;
    countryCodeAt(mapState.lat, mapState.lon).then(cc => Promise.all(pointKindsOn.split(',').map(kind =>
      fetch(`/api/openaip-points?kind=${kind}&south=${south}&west=${west}&north=${north}&east=${east}${cc ? `&country=${cc}` : ''}`)
        .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then((d: PointsResponse) => {
          if (!cancelled && d.features) setPoints(p => ({ ...p, [kind]: { ...d, v: (p[kind as PointKind]?.v ?? 0) + 1 } }));
        })
        // A failed refresh must not leave the previous area's markers as if
        // current, nor look like "nothing here": it shows the no-data badge.
        .catch(() => {
          if (!cancelled) setPoints(p => ({ ...p, [kind]: { type: 'FeatureCollection', features: [], source: 'unavailable', v: (p[kind as PointKind]?.v ?? 0) + 1 } }));
        })
    ))).catch(() => {});
    return () => { cancelled = true; };
  }, [pointKindsOn, mapState.bbox, mapState.lat, mapState.lon]);
  const pointsUnavailable = POINT_LAYERS.filter(l => layers[l.id] && points[l.kind]?.source === 'unavailable');
  // The map notices sit above popups, so each one closes itself after a few
  // seconds (or with its X) and only comes back when its text changes.
  const pointsKey = pointsUnavailable.map(l => l.id).join(',');
  const [closed, setClosed] = useState<{ points: string; zones: string }>({ points: '', zones: '' });
  useEffect(() => {
    if (!pointsKey) return;
    const t = setTimeout(() => setClosed(c => ({ ...c, points: pointsKey })), 6000);
    return () => clearTimeout(t);
  }, [pointsKey]);
  useEffect(() => {
    if (!acMissing) return;
    const t = setTimeout(() => setClosed(c => ({ ...c, zones: acMissing })), 8000);
    return () => clearTimeout(t);
  }, [acMissing]);
  const showPoints = pointsKey !== '' && closed.points !== pointsKey;
  const showZones = !!acMissing && closed.zones !== acMissing;

  // Base map URLs
  const googleVectorUrl = "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";
  const googleSatelliteUrl = "https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}";
  const activeBaseUrl = layers.satellite ? googleSatelliteUrl : googleVectorUrl;

  // Range circles: wind at 400 ft for the current hour, from the last reading.
  const wind120 = useStore(s => s.telemetryData?.windForecast?.[0]?.speed120m ?? null);
  const radioKm = drone?.radio_range_km ?? null;
  const canReturn = !!drone?.flight_time_min && !!drone?.cruise_speed_kmh;
  const returnKm = canReturn
    ? returnRadiusKm({ flightTimeMin: drone!.flight_time_min!, speedKmh: drone!.cruise_speed_kmh!, windKmh: wind120 ?? 0 })
    : 0;
  const rangeNote = !layers.range ? null
    : !drone ? 'Añade tu dron en Mis drones para ver su alcance.'
    : !canReturn && !radioKm ? `Añade los minutos de vuelo, la velocidad y el alcance de radio de tu ${drone.nickname || drone.model} en Mis drones.`
    : canReturn && returnKm === 0 ? `El viento a 400 ft (${kt(wind120 ?? 0)} kt) iguala o supera la velocidad de tu dron: no podría volver.`
    : canReturn && wind120 === null ? 'Sin dato de viento a 400 ft: el círculo de vuelta no lo tiene en cuenta.'
    : null;

  return (
    <div className="w-full h-full relative z-0">
      <div className="absolute right-4 top-4 z-[1000] flex flex-col items-end" ref={menuRef}>
        <button 
          onClick={() => setShowControls(!showControls)}
          className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg border theme-transition"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)', color: 'var(--z-text)' }}
        >
          <Layers className="w-5 h-5" />
        </button>

        {showControls && (
          <div className="mt-2 p-3 rounded-2xl shadow-xl border backdrop-blur-md animate-in slide-in-from-right w-48"
            style={{ background: 'var(--z-nav-bg)', borderColor: 'var(--z-border)' }}>
            {openGroup ? (
              <div className="flex flex-col">
                <div className="flex items-center justify-between px-3 py-2 border-b" style={{ borderColor: 'var(--z-border)' }}>
                  <span className="text-[10px] font-black tracking-tight flex items-center gap-1.5" style={{ color: GROUP_META[openGroup].accent }}>
                    {React.createElement(GROUP_META[openGroup].icon, { className: 'w-3 h-3' })} {GROUP_META[openGroup].label}
                  </span>
                  <button onClick={() => setOpenGroup(null)} className="hover:opacity-100 transition-opacity"><X className="w-3 h-3"/></button>
                </div>
                {LAYER_DEFS.filter(l => l.group === openGroup).map(l => (
                   <LayerButton key={l.id} label={l.label} icon={l.icon} active={layers[l.id]} onClick={() => setLayers(p => ({...p, [l.id]: !p[l.id]}))} color={l.color} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {Object.keys(GROUP_META).map(group => (
                  <button key={group} onClick={() => setOpenGroup(group)} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors">
                    {React.createElement(GROUP_META[group].icon, { className: 'w-4 h-4', style: { color: GROUP_META[group].accent } })}
                    <span className="text-[10px] font-bold text-[var(--z-muted)]">{GROUP_META[group].label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <MapContainer center={[initialLat, initialLon]} zoom={9} style={{ height: '100%', width: '100%', background: isDark ? '#020617' : '#f0f2f5' }} zoomControl={false} attributionControl={false} maxZoom={18} doubleClickZoom={!onSyncLocation}>
        <MapEventsHandler onMoveEnd={handleMapMove} onDoubleClick={onSyncLocation} />
        <MapSizeFixer />
        <RecenterOnLocation lat={initialLat} lon={initialLon} />
        <TileLayer url={activeBaseUrl} subdomains={['0','1','2','3']} maxZoom={18} maxNativeZoom={17} />

        {/* GOES-19 GeoColor cloud layer (full-disk: covers N & S hemisphere) */}
        {layers.goes && goesTile && (
          <TileLayer
            key={goesTile.url}
            url={goesTile.url}
            opacity={0.72}
            zIndex={2}
            maxNativeZoom={8}
            maxZoom={18}
            className="goes-tiles"
          />
        )}

        {/* Rain radar (RainViewer) */}
        {layers.rain && rainPath && (
          <TileLayer
            key={rainPath}
            url={`https://tilecache.rainviewer.com${rainPath}/256/{z}/{x}/{y}/2/1_1.png`}
            opacity={0.65}
            zIndex={3}
            maxNativeZoom={7}
            maxZoom={18}
          />
        )}

        {/* GOES-East infrared and visible cloud imagery (Iowa Environmental Mesonet),
            the same layers the old Radar tab offered */}
        {layers.cloudsIr && (
          <TileLayer
            url="https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes_east_fulldisk_ch13/{z}/{x}/{y}.png"
            opacity={0.65} zIndex={3} maxNativeZoom={6} maxZoom={18}
          />
        )}
        {layers.cloudsVis && (
          <TileLayer
            url="https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes_east_fulldisk_ch02/{z}/{x}/{y}.png"
            opacity={0.65} zIndex={3} maxNativeZoom={6} maxZoom={18}
          />
        )}

        {/* OpenAIP aeronautical chart (proxied: the key stays on the server) */}
        {layers.openaipChart && (
          <TileLayer url="/api/openaip-tiles/{z}/{x}/{y}" zIndex={4} maxZoom={18} maxNativeZoom={16} />
        )}

        {POINT_LAYERS.map(({ id, kind, color }) => {
          const data = points[kind];
          if (!layers[id] || !data) return null;
          return (
            <GeoJSON
              key={`layer-${kind}-${data.v}`}
              data={data as unknown as GeoJSON.FeatureCollection}
              pointToLayer={(f, latlng) => L.marker(latlng, {
                icon: L.divIcon({ className: 'custom-icon', html: POINT_ICON[kind], iconSize: [16, 16] }),
              }).bindTooltip(pointTooltip(kind, f.properties as PointProps, color), {
                direction: 'top', offset: [0, -8], className: 'custom-tooltip',
              })}
            />
          );
        })}

        {/* ── Marcadores de Espacio Aéreo GeoJSON ── */}
        {airspaces.map(({ f, k }, idx) => {
          const typeDef = LAYER_DEFS.find(l => l.filter && l.filter(f.properties));
          if (!typeDef || !layers[typeDef.id]) return null;
          return (
            <GeoJSON
              key={`airspace-${k}-${idx}`}
              data={f}
              style={{
                color: typeDef.color,
                weight: 1.5,
                fillColor: typeDef.color,
                fillOpacity: 0.2
              }}
            >
              <Tooltip sticky>
                <div className="font-medium text-[9px] bg-[var(--z-card)] text-[var(--z-text)] p-2 rounded border border-[var(--z-border)]">
                  <div className="font-bold tracking-wider" style={{ color: typeDef.color }}>{f.properties.name || typeDef.label}</div>
                  <div className="opacity-70">{f.properties.typeLabel || typeDef.label}{typeof f.properties.icaoClass === 'string' && f.properties.icaoClass !== 'SC' ? ` · CLASE ${f.properties.icaoClass}` : ''}</div>
                  {f.properties.aerocivil ? (
                    <>
                      {(f.properties.aerocivil.lower || f.properties.aerocivil.upper) && (
                        <div className="mt-1">LÍMITES: {f.properties.aerocivil.lower ?? '?'} / {f.properties.aerocivil.upper ?? '?'}</div>
                      )}
                      {f.properties.aerocivil.remarks && (
                        <div className="mt-1 max-w-[220px] whitespace-normal">{f.properties.aerocivil.remarks.length > 220 ? `${f.properties.aerocivil.remarks.slice(0, 220)}…` : f.properties.aerocivil.remarks}</div>
                      )}
                    </>
                  ) : f.properties.aip && !f.properties.aip.upper ? (
                    f.properties.aip.remarks && <div className="mt-1 max-w-[220px] whitespace-normal">{f.properties.aip.remarks}</div>
                  ) : (
                    <>
                      <div className="mt-1">LÍMITE SUPERIOR: {f.properties.aip ? f.properties.aip.upper : formatLimit(f.properties.upperLimit)}</div>
                      <div className="">LÍMITE INFERIOR: {f.properties.aip ? f.properties.aip.lower : formatLimit(f.properties.lowerLimit)}</div>
                    </>
                  )}
                </div>
              </Tooltip>
            </GeoJSON>
          );
        })}

        {layers.airports && (
          <>
            {metars
              .filter((v, i, a) => a.findIndex(t => t.icaoId === v.icaoId) === i)
              .map((m) => (
                <SmartAirportMarker 
                  key={m.icaoId} 
                  metar={m} 
                  taf={tafs.find(t => t.icaoId === m.icaoId)}
                  notams={notams.filter(n => n.icaoId === m.icaoId)}
                  airportInfo={coAirports[m.icaoId.toUpperCase()]}
                />
              ))}
            {/* Render local Colombia airports that don't have METAR data */}
            {Object.values(coAirports)
              .filter((ap): ap is AirportProps & { icaoCode: string } => !!ap.icaoCode && !metars.find(m => m.icaoId === ap.icaoCode?.toUpperCase()))
              .map(ap => (
                <SmartAirportMarker 
                  key={ap.icaoCode}
                  metar={{ icaoId: ap.icaoCode, name: ap.name ?? ap.icaoCode, lat: ap.lat, lon: ap.lon, rawOb: '', fltcat: 'unknown' }}
                  airportInfo={ap}
                />
              ))}
          </>
        )}

        {layers.adsb && adsbStatus !== 'loading' && aircrafts.length === 0 && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[1000] bg-[var(--z-card)] backdrop-blur-md px-4 py-2 rounded-xl border border-[var(--z-border)]">
            <span className="text-[10px] font-medium text-[var(--color-system-orange)]">
              {adsbStatus === 'unavailable' ? 'TRÁFICO ADS-B NO DISPONIBLE AHORA · REINTENTANDO' : 'SIN TRÁFICO ADS-B EN ESTA ZONA'}
            </span>
          </div>
        )}

        {layers.adsb && aircrafts.map((ac) => (
          <Marker key={ac.icao24} position={[ac.lat, ac.lon]} icon={createAircraftIcon(ac.trueTrack, String(ac.category))}>
            <Tooltip direction="right" offset={[10, 0]}>
              <div className="p-1.5 min-w-[140px] font-medium text-[10px]">
                <div className="flex justify-between items-center border-b border-[var(--z-border)] pb-1 mb-1">
                  <span className="text-[var(--z-muted)] font-bold">{ac.callsign}</span>
                  <span className="text-[9px]">#{ac.icao24.toUpperCase()}</span>
                </div>
                {(ac.registration || ac.aircraftType) && (
                  <div className="flex justify-between border-b border-[var(--z-border)] pb-1 mb-1">
                    {ac.registration && <span className="text-[var(--color-system-green)]">{ac.registration}</span>}
                    {ac.aircraftType && <span className="">{ac.aircraftType}</span>}
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="">ALT</span>
                  <span>{Math.round((ac.baroAltitude ?? 0) * 3.28084)} FT</span>
                </div>
                {ac.velocity != null && ac.velocity > 0 && (
                  <div className="flex justify-between">
                    <span className="">GS</span>
                    <span>{Math.round(ac.velocity * 1.94384)} KT</span>
                  </div>
                )}
                {ac.verticalRate != null && ac.verticalRate !== 0 && (
                  <div className="flex justify-between">
                    <span className="">VS</span>
                    <span style={{ color: ac.verticalRate > 0 ? 'var(--color-system-green)' : 'var(--color-system-orange)' }}>
                      {ac.verticalRate > 0 ? '▲' : '▼'} {Math.abs(Math.round(ac.verticalRate * 196.85))} FPM
                    </span>
                  </div>
                )}
              </div>
            </Tooltip>
          </Marker>
        ))}

        <Marker position={[initialLat, initialLon]} icon={L.divIcon({
          className: 'home-icon',
          html: `<div style="width:16px; height:16px; background:white; border:3px solid ${HUD_COLORS.cyan}; border-radius:50%; box-shadow: 0 0 15px ${HUD_COLORS.cyan};"></div>`,
          iconSize: [16, 16]
        })}>
          <Tooltip permanent direction="bottom">MI UBICACIÓN</Tooltip>
        </Marker>

        {layers.range && radioKm && (
          <Circle center={[initialLat, initialLon]} radius={radioKm * 1000}
            pathOptions={{ color: '#0EA5E9', weight: 2, dashArray: '6 6', fill: false }}>
            <Tooltip sticky>Alcance de la radio: {radioKm.toLocaleString('es')} km en campo abierto, sin interferencias</Tooltip>
          </Circle>
        )}
        {layers.range && returnKm > 0 && (
          <Circle center={[initialLat, initialLon]} radius={returnKm * 1000}
            pathOptions={{ color: '#22C55E', weight: 2, fillOpacity: 0.08 }}>
            <Tooltip sticky>
              Ida y vuelta: {returnKm.toLocaleString('es', { maximumFractionDigits: 1 })} km
              {wind120 !== null ? ` con viento de ${kt(wind120)} kt a 400 ft` : ''} y {Math.round(BATTERY_RESERVE * 100)} % de batería de reserva
            </Tooltip>
          </Circle>
        )}
      </MapContainer>

      {layers.goes && (
        <div className="absolute bottom-24 left-4 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <Cloud className="w-3 h-3" style={{ color: '#38BDF8' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            GOES‑19{goesTile?.iso ? ` · ${new Date(goesTile.iso).toUTCString().slice(17, 22)}Z` : ''}
          </span>
        </div>
      )}

      {showPoints && (
        <div className="absolute bottom-48 left-4 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <AlertTriangle className="w-3 h-3" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            Sin datos aquí: {pointsUnavailable.map(l => LAYER_DEFS.find(d => d.id === l.id)?.label.toLowerCase()).join(', ')}
          </span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setClosed(c => ({ ...c, points: pointsKey }))} className="p-1 -m-1">
            <X className="w-3 h-3" style={{ color: 'var(--z-muted)' }} />
          </button>
        </div>
      )}

      {layers.openaipChart && (
        <div className="absolute bottom-40 left-4 z-[1000] px-2 py-1 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <a href="https://www.openaip.net" target="_blank" rel="noopener noreferrer"
            className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            Carta © openAIP
          </a>
        </div>
      )}

      {showZones && (
        <div className="absolute top-4 left-4 right-16 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <ShieldAlert className="w-3 h-3 shrink-0" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            {acMissing === 'zoom'
              ? 'Acerca el mapa para ver las zonas de no vuelo, aeropuertos y helipuertos.'
              : 'No se pudieron cargar las zonas de no vuelo ni los helipuertos. Inténtalo de nuevo en un momento.'}
          </span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setClosed(c => ({ ...c, zones: acMissing ?? '' }))} className="p-1 -m-1 ml-auto shrink-0">
            <X className="w-3 h-3" style={{ color: 'var(--z-muted)' }} />
          </button>
        </div>
      )}

      {rangeNote && (
        <div className="absolute bottom-56 left-4 right-16 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <Target className="w-3 h-3 shrink-0" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>{rangeNote}</span>
        </div>
      )}

      {layers.rain && rainError && (
        <div className="absolute bottom-32 left-4 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <CloudRain className="w-3 h-3" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            El radar de lluvia no respondió
          </span>
        </div>
      )}

      <ForecastBar8Day lat={mapState.lat} lon={mapState.lon} />

      {/* Crosshair Overlay */}
      <div className="absolute inset-0 pointer-events-none z-[400] flex items-center justify-center opacity-5">
        <div className="w-96 h-96 border border-white rounded-full"></div>
        <div className="absolute w-full h-[1px] bg-white"></div>
        <div className="absolute h-full w-[1px] bg-white"></div>
      </div>
    </div>
  );
}

function LayerButton({ label, icon: Icon, active, onClick, color }: {
  label: string, icon: LucideIcon, active: boolean, onClick: () => void, color?: string
}) {
  return (
    <button onClick={onClick} className={`flex items-center gap-3 w-full px-2 py-1.5 rounded-xl transition-all duration-200 border ${active ? 'border-[var(--z-border)]' : 'border-transparent'}`}
      style={{ background: active ? 'var(--z-surface)' : 'transparent' }}>
      <Icon className={`w-4 h-4 transition-all ${active ? '' : 'filter grayscale  shadow-none'}`} 
        style={{ color: active ? (color || 'var(--z-cyan)') : 'var(--z-text)', filter: active ? `drop-shadow(0 0 4px ${color || 'var(--z-cyan)'}80)` : 'none' }} />
      <span className="text-[10px] font-bold tracking-tight" style={{ color: 'var(--z-text)', opacity: active ? 1 : 0.4 }}>{label}</span>
    </button>
  );
}

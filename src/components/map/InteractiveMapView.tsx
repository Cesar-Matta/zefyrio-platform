"use client";
import { countryCodeAt } from '@/lib/countryCode';
import type { PointKind, PointProps, PointsResponse } from '@/lib/openaipPoints';
import React, { useState, useEffect, useCallback, useRef, type ComponentType } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, GeoJSON, Circle, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Shield, Wind, Plane, Map as MapIcon, X, CloudRain, Navigation, RadioTower, Layers, Cloud, Sun, Crosshair, MapPin, Flag, Eye, AlertTriangle, ShieldAlert, Target } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { useTheme } from '@/components/providers/ThemeProvider';
import SmartAirportMarker from './SmartAirportMarker';
import type { MetarData, AircraftPosition } from '@/lib/types/api';
import { fetchWithTimeout } from '@/lib/api/fetchWithTimeout';
import { useStore } from '@/store/useStore';
import type { Drone } from '@/lib/api/pilot';
import { returnRadiusKm, BATTERY_RESERVE } from '@/lib/range';
import { kt } from '@/lib/units';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { pointTooltip, localizeMapText, localizeMapRemark } from '@/lib/i18n/mapText';
import MissionPlanner from './MissionPlanner';
import { usePilotData } from '@/components/profile/usePilotData';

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


/** Local airport details (CO, HN, MX, BR) shown in the airport popup. */
type AirportProps = {
  icaoCode?: string;
  name?: string;
  iataCode?: string;
  lat: number;
  lon: number;
  isMajor?: boolean;
  aipRemarks?: string;
  aipAuthority?: string;
  aipAirac?: string;
  country?: string;
  [key: string]: unknown;
};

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

type LayerIcon = ComponentType<{ className?: string; style?: React.CSSProperties }>;

interface LayerDef { id: string; label: string; icon: LayerIcon; color: string; group: string; filter?: (p: AirspaceProps) => boolean; }

const LAYER_DEFS: LayerDef[] = [
  // Zonas dron (unificadas entre países para no repetir botones en el menú)
  { id: 'znvd',       label: 'No vuelo drones',       icon: ShieldAlert, color: '#DC2626', group: 'drones',   filter: p => p.type === 'ZNVD' || p.type === 'HN_SENS' },
  { id: 'runwayCones',label: 'Conos de pista',        icon: Navigation,  color: '#06B6D4', group: 'drones',   filter: p => p.type === 'RWY_CORE' || p.type === 'RWY_CONE' },
  { id: 'adNoFly',    label: 'Aeropuertos · no vuelo', icon: RadioTower, color: '#F97316', group: 'drones',   filter: p => p.type === 'AD6' || p.type === 'HN_CTL' },
  { id: 'aerodromes', label: 'Aeródromos',            icon: RadioTower,  color: '#FB923C', group: 'drones',   filter: p => p.type === 'HN_AD' },
  { id: 'heliports',  label: 'Helipuertos',           icon: Target,      color: '#EC4899', group: 'drones',   filter: p => p.type === 'HEL' || p.type === 'HN_HEL' },
  { id: 'bioReserves',    label: 'Reservas biológicas', icon: ShieldAlert, color: '#DC2626', group: 'drones', filter: p => p.type === 'HN_BIO' },
  { id: 'protectedAreas', label: 'Áreas protegidas',    icon: Shield,      color: '#10B981', group: 'drones', filter: p => p.type === 'HN_PA' },
  { id: 'adOuter',    label: 'Aeropuertos · 6 a 9 km', icon: RadioTower, color: '#FBBF24', group: 'drones',   filter: p => p.type === 'AD9' },
  { id: 'dep',        label: 'Aviación deportiva',    icon: Wind,        color: '#14B8A6', group: 'drones',   filter: p => p.type === 'DEP' },
  { id: 'range',      label: 'Alcance de tu dron',    icon: DroneIcon,   color: '#22C55E', group: 'drones' },
  // Espacio aéreo general
  { id: 'prohibited', label: 'Área Prohibida',        icon: X,             color: '#CC0000', group: 'airspace', filter: p => p.type === T.PROHIBITED },
  { id: 'restricted', label: 'Área Restringida',      icon: ShieldAlert,   color: 'var(--color-system-red)', group: 'airspace', filter: p => p.type === T.RESTRICTED },
  { id: 'danger',     label: 'Área de Peligro',       icon: AlertTriangle, color: 'var(--color-system-orange)', group: 'airspace', filter: p => p.type === T.DANGER },
  { id: 'ctr',        label: 'CTR',                   icon: Target,        color: '#0088FF', group: 'airspace', filter: p => p.type === T.CTR },
  { id: 'tma',        label: 'TMA',                   icon: Navigation,    color: '#00CCFF', group: 'airspace', filter: p => p.type === T.TMA },
  { id: 'special',    label: 'Uso Especial',          icon: Flag,          color: '#C0392B', group: 'airspace', filter: p => p.type === T.SPECIAL },
  { id: 'military',   label: 'Área Militar',          icon: Shield,        color: '#808000', group: 'airspace', filter: p => p.activity === ACT.MILITARY },
  { id: 'obstacles',  label: 'Obstáculos',            icon: AlertTriangle, color: '#E74C3C', group: 'airspace' },
  { id: 'hanggliding',label: 'Parapente y ala delta', icon: Wind,          color: '#E67E22', group: 'airspace' },
  { id: 'navaids',    label: 'Radioayudas',           icon: RadioTower,    color: '#3498DB', group: 'airspace' },
  { id: 'parachuting',label: 'Paracaidismo',          icon: Crosshair,     color: '#FFD700', group: 'airspace', filter: p => p.activity === ACT.PARACHUTING },
  { id: 'rc',         label: 'Aeromodelismo (RC)',    icon: DroneIcon,     color: '#00CED1', group: 'airspace', filter: p => p.activity === ACT.RC },
  { id: 'classE',     label: 'Clase E',               icon: MapPin,        color: '#9B59B6', group: 'airspace', filter: p => p.icaoClass === C.E },
  { id: 'classF',     label: 'Clase F',               icon: MapPin,        color: '#6C3483', group: 'airspace', filter: p => p.icaoClass === C.F },
  { id: 'classG',     label: 'Clase G',               icon: MapPin,        color: '#64748B', group: 'airspace', filter: p => p.icaoClass === C.G },
  // Last on purpose: only catches controlled airspace that no layer above matched
  { id: 'classAD',    label: 'Clase A–D (otros)',     icon: MapPin,        color: '#2E86C1', group: 'airspace', filter: p => typeof p.icaoClass === 'string' && ['A', 'B', 'C', 'D'].includes(p.icaoClass) },
  // Tráfico y aeropuertos
  { id: 'adsb',       label: 'Tráfico ADS-B en Vivo', icon: Plane,         color: '#EAB308', group: 'traffic' },
  { id: 'airports',   label: 'Aeropuertos y METAR',   icon: RadioTower,    color: 'var(--color-system-blue)',  group: 'traffic' },
  // Mapa base y clima
  { id: 'satellite',  label: 'Satélite Visual',       icon: Eye,           color: '#94A3B8', group: 'base' },
  { id: 'goes',       label: 'Nubes GOES‑19',         icon: Cloud,         color: '#38BDF8', group: 'base' },
  { id: 'cloudsIr',   label: 'Nubes infrarrojas',     icon: Cloud,         color: '#9333EA', group: 'base' },
  { id: 'cloudsVis',  label: 'Nubes visibles',        icon: Sun,           color: '#FBBF24', group: 'base' },
  { id: 'rain',       label: 'Radar de lluvia',       icon: CloudRain,     color: '#3B82F6', group: 'base' },
  { id: 'openaipChart', label: 'Carta aeronáutica',   icon: MapIcon,       color: '#0EA5E9', group: 'base' },
];

// Map layers fed by /api/openaip-points (OpenAIP live, by country).
const POINT_LAYERS: { id: string; kind: PointKind; color: string }[] = [
  { id: 'obstacles', kind: 'obstacles', color: '#E74C3C' },
  { id: 'hanggliding', kind: 'hang-glidings', color: '#E67E22' },
  { id: 'navaids', kind: 'navaids', color: '#3498DB' },
];

const POINT_ICON: Record<PointKind, string> = {
  obstacles: `<div style="width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-bottom: 14px solid #E74C3C; filter: drop-shadow(0 0 2px #E74C3C);"></div>`,
  'hang-glidings': `<div style="width: 16px; height: 16px; background: #E67E22; border: 2px solid white; border-radius: 4px; box-shadow: 0 0 4px #E67E22; display: flex; align-items: center; justify-content: center;"><span style="color: white; font-size: 10px;">🪁</span></div>`,
  navaids: `<div style="width: 14px; height: 14px; background: #3498DB; border: 2px solid white; border-radius: 50%; box-shadow: 0 0 4px #3498DB;"></div>`,
};

const LAYER_INITIAL: Record<string, boolean> = {
  classE: false, classF: false, classG: false,
  restricted: true, danger: true, prohibited: true, ctr: true, tma: true, special: false,
  military: true, hanggliding: false, obstacles: false, navaids: false, rc: false, parachuting: false, range: false,
  znvd: true, runwayCones: true, adNoFly: true, aerodromes: true, heliports: true, bioReserves: true, protectedAreas: true, adOuter: false, dep: false,
  openaipChart: false,
  classAD: false,
  adsb: false, satellite: false, goes: false, airports: true, rain: false, cloudsIr: false, cloudsVis: false,
};

const GROUP_META: Record<string, { label: string; icon: LayerIcon; accent: string }> = {
  drones:   { label: 'ZONAS DRON',            icon: DroneIcon,  accent: 'var(--color-system-orange)' },
  airspace: { label: 'ESPACIO AÉREO',         icon: MapIcon,    accent: 'var(--color-system-red)' },
  traffic:  { label: 'TRÁFICO Y AEROPUERTOS', icon: RadioTower, accent: 'var(--color-system-green)' },
  base:     { label: 'MAPA Y CLIMA',          icon: Layers,     accent: '#94A3B8' },
};

function MapEventsHandler({ onMoveEnd }: {
  onMoveEnd: (lat: number, lon: number, zoom: number, bbox: string) => void;
}) {
  const map = useMapEvents({
    moveend: () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      const bounds = map.getBounds();
      const bbox = `${bounds.getSouth()},${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()}`;
      onMoveEnd(center.lat, center.lng, zoom, bbox);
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

/** Visible Apple-style +/- zoom controls inside the Leaflet map. */
function MapZoomControls({ planning }: { planning: boolean }) {
  const map = useMap();
  const { tr } = useTranslation();
  const controls = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!controls.current) return;
    // Leaflet's native listener runs before React's delegated onClick.
    L.DomEvent.disableClickPropagation(controls.current);
    L.DomEvent.disableScrollPropagation(controls.current);
  }, []);
  return (
    <div
      ref={controls}
      data-map-control
      className="leaflet-bottom leaflet-left"
      style={{ bottom: planning ? 'calc(9rem + env(safe-area-inset-bottom, 0px))' : '4.5rem', left: '0.75rem', pointerEvents: 'auto', zIndex: 900 }}
    >
      <div
        className="flex flex-col rounded-2xl overflow-hidden shadow-lg"
        style={{ background: 'var(--z-nav-bg)', border: '0.5px solid var(--z-border)', backdropFilter: 'var(--z-glass-blur)' }}
      >
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); map.zoomIn(); }}
          aria-label={tr('Acercar', 'Zoom in', 'Aproximar')}
          className="w-11 h-11 flex items-center justify-center text-[18px] font-bold active:scale-90 transition border-b"
          style={{ color: 'var(--z-text)', borderColor: 'var(--z-border)' }}
        >
          +
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); map.zoomOut(); }}
          aria-label={tr('Alejar', 'Zoom out', 'Afastar')}
          className="w-11 h-11 flex items-center justify-center text-[18px] font-bold active:scale-90 transition"
          style={{ color: 'var(--z-text)' }}
        >
          −
        </button>
      </div>
    </div>
  );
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
  const rotate = trueTrack || 0;
  const size = category === '5' ? 30 : 24;
  // Aviation gold (#FACC15) with crisp dark outline (#0F172A) so aircraft stand out
  // unmistakably over green protected areas, red zones, blue/cyan airspace, and satellite maps.
  const fill = category === '7' ? '#FDE047' : '#FACC15';

  return L.divIcon({
    className: 'adsb-icon',
    html: `<div style="width: ${size}px; height: ${size}px; transform: rotate(${rotate}deg); filter: drop-shadow(0 1px 3px rgba(0,0,0,0.7));">
      <svg viewBox="0 0 24 24" fill="${fill}" stroke="#0F172A" stroke-width="1.35" stroke-linejoin="round"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

interface InteractiveMapViewProps {
  initialLat: number;
  initialLon: number;
  /** The pilot's usual drone, for the range circles. */
  drone?: Drone | null;
  plannerRequest?: number;
  onPlannerClose?: () => void;
  onOpenPlannerSearch?: () => void;
  plannerSearchSelection?: { lat: number; lon: number; name: string; token: number } | null;
  onPlannerLayerModeChange?: (open: boolean) => void;
  plannerLayerMode?: boolean;
}

export default function InteractiveMapView({ initialLat, initialLon, drone = null, plannerRequest = 0, onPlannerClose, onOpenPlannerSearch, plannerSearchSelection, onPlannerLayerModeChange, plannerLayerMode = false }: InteractiveMapViewProps) {
  const accountId = usePilotData().userId;
  const { isDark } = useTheme();
  const { tr, locale } = useTranslation();
  const groupLabel: Record<string, string> = {
    drones: tr('ZONAS DRON', 'DRONE ZONES', 'ZONAS DE DRONE'),
    airspace: tr('ESPACIO AÉREO', 'AIRSPACE', 'ESPAÇO AÉREO'),
    traffic: tr('TRÁFICO Y AEROPUERTOS', 'TRAFFIC & AIRPORTS', 'TRÁFEGO E AEROPORTOS'),
    base: tr('MAPA Y CLIMA', 'MAP & WEATHER', 'MAPA E CLIMA'),
  };
  const layerLabel: Record<string, string> = {
    znvd: tr('No vuelo drones', 'Drone no-fly', 'Proibido drones'),
    runwayCones: tr('Conos de pista', 'Runway corridors', 'Cones de pista'),
    adNoFly: tr('Aeropuertos · no vuelo', 'Airports · no-fly', 'Aeroportos · proibido'),
    aerodromes: tr('Aeródromos', 'Aerodromes', 'Aeródromos'),
    heliports: tr('Helipuertos', 'Heliports', 'Helipontos'),
    bioReserves: tr('Reservas biológicas', 'Biological reserves', 'Reservas biológicas'),
    protectedAreas: tr('Áreas protegidas', 'Protected areas', 'Áreas protegidas'),
    sensitiveSites: tr('Sitios sensibles', 'Sensitive sites', 'Locais sensíveis'),
    adOuter: tr('Aeropuertos · anillo exterior', 'Airports · outer ring', 'Aeroportos · anel externo'),
    dep: tr('Aviación deportiva', 'Sport aviation', 'Aviação desportiva'),
    range: tr('Alcance de tu dron', 'Your drone range', 'Alcance do seu drone'),
    prohibited: tr('Área Prohibida', 'Prohibited Area', 'Área Proibida'),
    restricted: tr('Área Restringida', 'Restricted Area', 'Área Restrita'),
    danger: tr('Área de Peligro', 'Danger Area', 'Área Perigosa'),
    special: tr('Uso Especial', 'Special Use', 'Uso Especial'),
    military: tr('Área Militar', 'Military Area', 'Área Militar'),
    obstacles: tr('Obstáculos', 'Obstacles', 'Obstáculos'),
    hanggliding: tr('Parapente y ala delta', 'Paragliding & hang gliding', 'Parapente e asa delta'),
    navaids: tr('Radioayudas', 'Navaids', 'Auxílios rádio'),
    parachuting: tr('Paracaidismo', 'Parachuting', 'Paraquedismo'),
    rc: tr('Aeromodelismo (RC)', 'Model Aircraft (RC)', 'Aeromodelismo (RC)'),
    classE: tr('Clase E', 'Class E', 'Classe E'),
    classF: tr('Clase F', 'Class F', 'Classe F'),
    classG: tr('Clase G', 'Class G', 'Classe G'),
    classAD: tr('Clase A–D (otros)', 'Class A–D (other)', 'Classe A–D (outros)'),
    adsb: tr('Tráfico ADS-B en Vivo', 'Live ADS-B Traffic', 'Tráfego ADS-B ao Vivo'),
    airports: tr('Aeropuertos y METAR', 'Airports & METAR', 'Aeroportos e METAR'),
    satellite: tr('Satélite Visual', 'Visual Satellite', 'Satélite Visual'),
    goes: tr('Nubes GOES‑19', 'GOES‑19 Clouds', 'Nuvens GOES‑19'),
    cloudsIr: tr('Nubes infrarrojas', 'Infrared Clouds', 'Nuvens Infravermelhas'),
    cloudsVis: tr('Nubes visibles', 'Visible Clouds', 'Nuvens Visíveis'),
    rain: tr('Radar de lluvia', 'Rain Radar', 'Radar de Chuva'),
    openaipChart: tr('Carta aeronáutica', 'Aeronautical Chart', 'Carta Aeronáutica'),
  };
  const [layers, setLayers] = useState<Record<string, boolean>>(LAYER_INITIAL);
  const [showControls, setShowControls] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const setPlannerLayers = useCallback((open: boolean) => {
    setShowControls(open);
    onPlannerLayerModeChange?.(open);
  }, [onPlannerLayerModeChange]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowControls(false);
        onPlannerLayerModeChange?.(false);
      }
    }
    if (showControls) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showControls, plannerLayerMode, onPlannerLayerModeChange]);
  const [aircrafts, setAircrafts] = useState<AircraftPosition[]>([]);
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
  const [zonesLoading, setZonesLoading] = useState(true);
  // Zones the app counts for this place; the map must draw them or say it can't.
  const countedZones = useStore(s => s.nearbyZones);
  // OpenAIP points per layer; `v` changes with each answer so <GeoJSON> redraws.
  const [points, setPoints] = useState<Partial<Record<PointKind, PointsResponse & { v: number }>>>({});
  // RealEarth satellite layers (both hemispheres: GeoColor, Global IR, Global Visible)
  const [goesTile, setGoesTile] = useState<{ url: string; iso: string | null } | null>(null);
  const [irTile, setIrTile] = useState<{ url: string; iso: string | null } | null>(null);
  const [visTile, setVisTile] = useState<{ url: string; iso: string | null } | null>(null);
  // Local airport directory (Colombia + Honduras + Mexico) for markers & popup info
  const [localAirports, setLocalAirports] = useState<Record<string, AirportProps>>({});
  const lastAeroFetch = React.useRef<{ lat: number; lon: number; zoom: number }>({ lat: -999, lon: -999, zoom: -1 });

  const [mapState, setMapState] = useState({
    lat: initialLat, lon: initialLon, zoom: 9,
    bbox: `${initialLat-1},${initialLon-1},${initialLat+1},${initialLon+1}`
  });

  // A new place was chosen: nothing of the previous one may stay on the map.
  const [place, setPlace] = useState({ lat: initialLat, lon: initialLon });
  if (Math.abs(place.lat - initialLat) > 0.02 || Math.abs(place.lon - initialLon) > 0.02) {
    setPlace({ lat: initialLat, lon: initialLon });
    setAirspaces([]);
    setZonesLoading(true);
    setAcMissing(null);
    setAircrafts([]);
    setPoints({});
    // Reports are fetched again only after a move of 0.4° (see the aero effect).
    if (Math.abs(place.lat - initialLat) >= 0.4 || Math.abs(place.lon - initialLon) >= 0.4) {
      setMetars([]); setTafs([]); setNotams([]);
    }
  }

  useEffect(() => {
    // Load local airports (Colombia + Honduras + Mexico + Brazil) for markers & enriched popups
    type AipAdFeature = {
      properties: {
        type?: number;
        name?: string;
        country?: string;
        aip?: { id?: string; remarks?: string; authority?: string; airac?: string };
      };
      geometry?: { coordinates?: number[][][] };
    };
    const ingestAipAirports = (
      col: { features?: AipAdFeature[] } | null,
      target: Record<string, AirportProps>,
      prefix: string,
    ) => {
      if (!col?.features) return;
      col.features.forEach((f, idx) => {
        if (f.properties.type !== 130 && f.properties.type !== 131) return;
        const rawId = f.properties.aip?.id?.trim();
        const code = (rawId && rawId.length > 0 ? rawId : `${prefix}-${idx}`).toUpperCase();
        const ring = f.geometry?.coordinates?.[0];
        if (!ring?.length) return;
        const lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
        const lon = ring.reduce((s, p) => s + p[0], 0) / ring.length;
        const cleanName = (f.properties.name ?? code)
          .replace(/\s*·\s*Zona\s+[\d.]+\s*km/i, '')
          .replace(/\s*\(no vuelo[^)]*\)/i, '')
          .trim();
        const isMajor = f.properties.type === 130;
        // Prefer major (130) entry if the same code appears twice
        if (!target[code] || isMajor) {
          target[code] = {
            icaoCode: code,
            name: cleanName || code,
            lat,
            lon,
            isMajor,
            aipRemarks: f.properties.aip?.remarks,
            aipAuthority: f.properties.aip?.authority,
            aipAirac: f.properties.aip?.airac,
            country: f.properties.country || prefix,
          };
        }
      });
    };

    Promise.all([
      fetch('/data/co_airports.geojson').then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/data/aip/hn-ad.geojson').then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/data/aip/mx-ad.geojson').then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/data/aip/br-airports.json').then(r => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([co, hn, mx, br]) => {
      const map: Record<string, AirportProps> = {};
      if (co?.features) {
        (co.features as Array<{ properties: AirportProps & { icaoCode?: string }; geometry?: { coordinates?: number[] } }>).forEach(f => {
          const icao = f.properties.icaoCode;
          if (icao && f.geometry?.coordinates) {
            map[icao.toUpperCase()] = { ...f.properties, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], isMajor: true };
          }
        });
      }
      ingestAipAirports(hn, map, 'HN');
      ingestAipAirports(mx, map, 'MX');
      if (Array.isArray(br)) {
        (br as Array<{ icao: string; name: string; lat: number; lon: number }>).forEach((ap) => {
          if (ap.icao && Number.isFinite(ap.lat) && Number.isFinite(ap.lon)) {
            map[ap.icao.toUpperCase()] = { icaoCode: ap.icao.toUpperCase(), name: ap.name, lat: ap.lat, lon: ap.lon, isMajor: true };
          }
        });
      }
      setLocalAirports(map);
    });
  }, []);

  const handleMapMove = useCallback((lat: number, lon: number, zoom: number, bbox: string) => {
    setMapState({ lat, lon, zoom, bbox });
  }, []);

  // Fetch latest satellite cloud frames (RealEarth Full Disk / Global: covers N & S hemispheres)
  useEffect(() => {
    if (!layers.goes) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/api/satellite?product=geocolor');
        const d = await r.json() as { urlTemplate: string; iso: string | null };
        if (alive && d.urlTemplate) setGoesTile({ url: d.urlTemplate, iso: d.iso });
      } catch { /* keep previous frame on error */ }
    };
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => { alive = false; clearInterval(interval); };
  }, [layers.goes]);

  useEffect(() => {
    if (!layers.cloudsIr) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/api/satellite?product=ir');
        const d = await r.json() as { urlTemplate: string; iso: string | null };
        if (alive && d.urlTemplate) setIrTile({ url: d.urlTemplate, iso: d.iso });
      } catch { /* keep previous frame on error */ }
    };
    load();
    const interval = setInterval(load, 10 * 60 * 1000);
    return () => { alive = false; clearInterval(interval); };
  }, [layers.cloudsIr]);

  useEffect(() => {
    if (!layers.cloudsVis) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/api/satellite?product=vis');
        const d = await r.json() as { urlTemplate: string; iso: string | null };
        if (alive && d.urlTemplate) setVisTile({ url: d.urlTemplate, iso: d.iso });
      } catch { /* keep previous frame on error */ }
    };
    load();
    const interval = setInterval(load, 10 * 60 * 1000);
    return () => { alive = false; clearInterval(interval); };
  }, [layers.cloudsVis]);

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
    // A slow answer for the area before a pan must not replace the new one.
    let alive = true;
    const fetchAdsb = async () => {
      try {
        const res = await fetch(`/api/adsb?bbox=${mapState.bbox}`);
        const data = await res.json() as { aircraft?: AircraftPosition[]; source?: string };
        if (!alive) return;
        if (!res.ok || data.source === 'none') {
          setAircrafts([]);
          return;
        }
        setAircrafts(data.aircraft ?? []);
      } catch (err) {
        if (!alive) return;
        console.error("ADS-B Fetch Error:", err);
        setAircrafts([]);
      }
    };
    fetchAdsb();
    const interval = setInterval(fetchAdsb, 15000);
    return () => { alive = false; clearInterval(interval); };
  }, [layers.adsb, mapState.bbox]);

  useEffect(() => {
    if (!layers.airports) return;
    // Skip refetch on micro-movements (like popup auto-pan), but do refetch when panning or zooming out.
    if (
      Math.abs(mapState.lat - lastAeroFetch.current.lat) < 0.4 &&
      Math.abs(mapState.lon - lastAeroFetch.current.lon) < 0.4 &&
      Math.abs(mapState.zoom - lastAeroFetch.current.zoom) < 2
    ) {
      return;
    }
    let cancelled = false;
    fetch(`/api/aero?bbox=${mapState.bbox}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(d => {
        if (cancelled) return;
        lastAeroFetch.current = { lat: mapState.lat, lon: mapState.lon, zoom: mapState.zoom };
        if (Array.isArray(d.metar)) setMetars(d.metar);
        if (Array.isArray(d.taf)) setTafs(d.taf);
        if (Array.isArray(d.notams)) setNotams(d.notams);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [layers.airports, mapState.lat, mapState.lon, mapState.zoom, mapState.bbox]);

  useEffect(() => {
    const parts = mapState.bbox.split(',');
    if (parts.length !== 4) return;
    const [south, west, north, east] = parts;
    let cancelled = false;
    // OpenAIP is queried by country (the map centre's), not by area.
    countryCodeAt(mapState.lat, mapState.lon)
      .then(cc => fetch(`/api/airspaces?south=${south}&west=${west}&north=${north}&east=${east}${cc ? `&country=${cc}` : ''}`)
        .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then(d => {
          if (cancelled) return;
          setZonesLoading(false);
          if (!d.features) { setAcMissing('unavailable'); return; }
          setAirspaces((d.features as AirspaceFeature[]).map((f, i) => ({ f, k: `${f.properties._id || f.properties.name || i}-${JSON.stringify(f.geometry ?? null).length}` })));
          setAcMissing(cc === 'CO' && (d.aerocivilError === 'zoom' || d.aerocivilError === 'unavailable') ? d.aerocivilError : null);
        })
        .catch(() => { if (!cancelled) { setZonesLoading(false); setAcMissing('unavailable'); } }))
      .catch(() => {});
    return () => { cancelled = true; };
    // place: a new place clears the zones, so they are asked for again even if the view did not move.
  }, [mapState.bbox, mapState.lat, mapState.lon, place]);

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
  // Only where the counted zones are: the view is still on the chosen place.
  const atPlace = Math.abs(mapState.lat - initialLat) < 0.1 && Math.abs(mapState.lon - initialLon) < 0.1;
  const countedNotDrawn = !zonesLoading && !acMissing && airspaces.length === 0 && atPlace && (countedZones ?? 0) > 0;
  const legend = LAYER_DEFS.filter(l => l.filter && layers[l.id] && airspaces.some(({ f }) => LAYER_DEFS.find(d => d.filter?.(f.properties))?.id === l.id));
  const [legendOpen, setLegendOpen] = useState(false);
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
    : !drone ? tr('Añade tu dron en Mis drones para ver su alcance.', 'Add your drone in My drones to see its range.', 'Adicione seu drone em Meus drones para ver o alcance.')
    : !canReturn && !radioKm ? tr(`Añade los minutos de vuelo, la velocidad y el alcance de radio de tu ${drone.nickname || drone.model} en Mis drones.`, `Add flight minutes, speed and radio range for your ${drone.nickname || drone.model} in My drones.`, `Adicione minutos de voo, velocidade e alcance de rádio do seu ${drone.nickname || drone.model} em Meus drones.`)
    : canReturn && returnKm === 0 ? tr(`El viento a 400 ft (${kt(wind120 ?? 0)} kt) iguala o supera la velocidad de tu dron: no podría volver.`, `Wind at 400 ft (${kt(wind120 ?? 0)} kt) equals or exceeds your drone's speed: it could not return.`, `O vento a 400 ft (${kt(wind120 ?? 0)} kt) iguala ou supera a velocidade do seu drone: ele não conseguiria voltar.`)
    : canReturn && wind120 === null ? tr('Sin dato de viento a 400 ft: el círculo de vuelta no lo tiene en cuenta.', 'No wind data at 400 ft: the return circle does not account for it.', 'Sem dado de vento a 400 ft: o círculo de retorno não o considera.')
    : null;

  return (
    <div className="w-full h-full relative z-0">
      {plannerLayerMode && showControls && <button type="button" aria-label={tr('Cerrar capas del mapa', 'Close map layers', 'Fechar camadas do mapa')} className="absolute inset-0 z-[1340] cursor-default" onClick={() => setPlannerLayers(false)} />}
      <div
        className={`absolute right-3 ${plannerLayerMode ? 'z-[1350]' : 'z-[1050]'} flex flex-col items-end`}
        style={{ top: plannerLayerMode ? 'calc(env(safe-area-inset-top) + 7.5rem)' : 'max(4.5rem, calc(env(safe-area-inset-top) + 3.75rem))' }}
        ref={menuRef}
      >
        <button
          onClick={() => { setShowControls(v => !v); if (plannerLayerMode) onPlannerLayerModeChange?.(false); }}
          aria-label={tr('Capas del mapa', 'Map layers', 'Camadas do mapa')}
          className="w-10 h-10 rounded-full flex items-center justify-center shadow-lg border theme-transition"
          style={{
            background: showControls ? 'var(--z-cyan)' : 'var(--z-nav-bg)',
            borderColor: 'var(--z-border)',
            color: showControls ? '#ffffff' : 'var(--z-text)',
            backdropFilter: 'var(--z-glass-blur)',
          }}
        >
          <Layers className="w-5 h-5" />
        </button>

        {showControls && (
          <div className="mt-2 rounded-2xl shadow-xl border backdrop-blur-md animate-in slide-in-from-right w-60 max-h-[calc(100dvh-10rem)] flex flex-col overflow-hidden"
            style={{ background: 'var(--z-nav-bg)', borderColor: 'var(--z-border)' }}>
            {openGroup ? (
              <>
                <div className="shrink-0 flex items-center justify-between px-3 py-2.5 border-b" style={{ borderColor: 'var(--z-border)' }}>
                  <span className="text-[10px] font-black tracking-tight flex items-center gap-1.5" style={{ color: GROUP_META[openGroup].accent }}>
                    {React.createElement(GROUP_META[openGroup].icon, { className: 'w-3.5 h-3.5' })} {groupLabel[openGroup] ?? GROUP_META[openGroup].label}
                  </span>
                  <button onClick={() => setOpenGroup(null)} aria-label={tr('Volver a grupos', 'Back to groups', 'Voltar aos grupos')} className="p-1 -m-1 hover:opacity-100 transition-opacity">
                    <X className="w-3.5 h-3.5" style={{ color: 'var(--z-text)' }} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain p-2 flex flex-col gap-0.5">
                  {LAYER_DEFS.filter(l => l.group === openGroup).map(l => (
                    <LayerButton key={l.id} label={layerLabel[l.id] ?? l.label} icon={l.icon} active={layers[l.id]} onClick={() => setLayers(p => ({ ...p, [l.id]: !p[l.id] }))} color={l.color} />
                  ))}
                </div>
              </>
            ) : (
              <div className="p-2 flex flex-col gap-1 overflow-y-auto overscroll-contain">
                {Object.keys(GROUP_META).map(group => {
                  const groupLayers = LAYER_DEFS.filter(l => l.group === group);
                  const activeCount = groupLayers.filter(l => layers[l.id]).length;
                  return (
                    <button key={group} onClick={() => setOpenGroup(group)} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors text-left">
                      <span className="flex items-center gap-2.5 min-w-0">
                        {React.createElement(GROUP_META[group].icon, { className: 'w-4 h-4 shrink-0', style: { color: GROUP_META[group].accent } })}
                        <span className="text-[11px] font-bold truncate" style={{ color: 'var(--z-text)' }}>{groupLabel[group] ?? GROUP_META[group].label}</span>
                      </span>
                      {activeCount > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ background: 'var(--z-card)', color: 'var(--z-muted)' }}>
                          {activeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <MapContainer center={[initialLat, initialLon]} zoom={9} style={{ height: '100%', width: '100%', background: isDark ? '#020617' : '#f0f2f5' }} zoomControl={false} attributionControl={false} maxZoom={18} doubleClickZoom>
        <MapEventsHandler onMoveEnd={handleMapMove} />
        <MapSizeFixer />
        <RecenterOnLocation lat={initialLat} lon={initialLon} />
        <MapZoomControls planning={plannerRequest > 0} />
        <MissionPlanner key={accountId ?? 'signed-out'} drone={drone} initialLat={initialLat} initialLon={initialLon} openRequest={plannerRequest} onClose={onPlannerClose} onOpenSearch={onOpenPlannerSearch} onLayerModeChange={setPlannerLayers} searchSelection={plannerSearchSelection} />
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

        {/* Global color-enhanced infrared and visible cloud layers (both hemispheres) */}
        {layers.cloudsIr && irTile && (
          <TileLayer
            key={irTile.url}
            url={irTile.url}
            opacity={0.74}
            zIndex={3}
            maxNativeZoom={7}
            maxZoom={18}
          />
        )}
        {layers.cloudsVis && visTile && (
          <TileLayer
            key={visTile.url}
            url={visTile.url}
            opacity={0.65}
            zIndex={3}
            maxNativeZoom={7}
            maxZoom={18}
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
              key={`layer-${kind}-${data.v}-${locale}`}
              data={data as unknown as GeoJSON.FeatureCollection}
              pointToLayer={(f, latlng) => L.marker(latlng, {
                icon: L.divIcon({ className: 'custom-icon', html: POINT_ICON[kind], iconSize: [16, 16] }),
              }).bindTooltip(pointTooltip(kind, f.properties as PointProps, color, locale), {
                direction: 'top', offset: [0, -8], className: 'custom-tooltip',
              })}
            />
          );
        })}

        {/* ── Marcadores de Espacio Aéreo GeoJSON ── */}
        {airspaces.map(({ f, k }, idx) => {
          const typeDef = LAYER_DEFS.find(l => l.filter && l.filter(f.properties));
          if (!typeDef || !layers[typeDef.id]) return null;
          const isRwyCore = f.properties.type === 'RWY_CORE';
          const isRwyCone = f.properties.type === 'RWY_CONE';
          // Zefyrio signature avionics colors for runway corridors:
          // Deep Crimson-Magenta core (#E11D48) + Electric Cyan dashed approach cones (#06B6D4)
          const strokeColor = isRwyCore ? '#E11D48' : isRwyCone ? '#06B6D4' : typeDef.color;
          const fillColor = isRwyCore ? '#E11D48' : isRwyCone ? '#38BDF8' : typeDef.color;
          const fillOpacity = isRwyCore ? 0.28 : isRwyCone ? 0.22 : 0.2;
          const weight = isRwyCore ? 2 : isRwyCone ? 1.8 : 1.5;
          const dashArray = isRwyCone ? '5 4' : undefined;
          return (
            <GeoJSON
              key={`airspace-${k}-${idx}-${locale}`}
              data={f}
              style={{
                color: strokeColor,
                weight,
                fillColor,
                fillOpacity,
                dashArray,
              }}
            >
              <Tooltip sticky>
                <div className="font-medium text-[9px] bg-[var(--z-card)] text-[var(--z-text)] p-2 rounded border border-[var(--z-border)]">
                  <div className="font-bold tracking-wider" style={{ color: strokeColor }}>{f.properties.name ? localizeMapText(f.properties.name, locale) : layerLabel[typeDef.id]}</div>
                  <div className="opacity-70">{f.properties.typeLabel ? localizeMapText(f.properties.typeLabel, locale) : layerLabel[typeDef.id]}{typeof f.properties.icaoClass === 'string' && f.properties.icaoClass !== 'SC' ? ` · ${tr('CLASE', 'CLASS', 'CLASSE')} ${f.properties.icaoClass}` : ''}</div>
                  {f.properties.aerocivil ? (
                    <>
                      {(f.properties.aerocivil.lower || f.properties.aerocivil.upper) && (
                        <div className="mt-1">{tr('LÍMITES', 'LIMITS', 'LIMITES')}: {f.properties.aerocivil.lower ?? '?'} / {f.properties.aerocivil.upper ?? '?'}</div>
                      )}
                      {f.properties.aerocivil.remarks && (
                        <div className="mt-1 max-w-[280px] whitespace-normal">{localizeMapRemark(f.properties.aerocivil.remarks, locale)}{locale !== 'es' && localizeMapRemark(f.properties.aerocivil.remarks, locale) === f.properties.aerocivil.remarks ? ` (${tr('Texto original', 'Original text', 'Texto original')})` : ''}</div>
                      )}
                    </>
                  ) : f.properties.aip && !f.properties.aip.upper ? (
                    f.properties.aip.remarks && <div className="mt-1 max-w-[280px] whitespace-normal">{localizeMapRemark(f.properties.aip.remarks, locale)}{locale !== 'es' && localizeMapRemark(f.properties.aip.remarks, locale) === f.properties.aip.remarks ? ` (${tr('Texto original', 'Original text', 'Texto original')})` : ''}</div>
                  ) : (
                    <>
                      <div className="mt-1">{tr('LÍMITE SUPERIOR', 'UPPER LIMIT', 'LIMITE SUPERIOR')}: {f.properties.aip ? f.properties.aip.upper : formatLimit(f.properties.upperLimit)}</div>
                      <div className="">{tr('LÍMITE INFERIOR', 'LOWER LIMIT', 'LIMITE INFERIOR')}: {f.properties.aip ? f.properties.aip.lower : formatLimit(f.properties.lowerLimit)}</div>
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
                  airportInfo={localAirports[m.icaoId.toUpperCase()]}
                />
              ))}
            {/* Render local airports (CO, HN, MX, BR): major airports from zoom 5, minor non-METAR airstrips only from zoom 10 to avoid map clutter */}
            {mapState.zoom >= 5 && (() => {
              const [s, w, n, e] = mapState.bbox.split(',').map(Number);
              const pad = 0.5;
              const includeMinor = mapState.zoom >= 10;
              return Object.values(localAirports)
                .filter((ap): ap is AirportProps & { icaoCode: string } =>
                  !!ap.icaoCode &&
                  (includeMinor || ap.isMajor !== false) &&
                  !metars.find(m => m.icaoId === ap.icaoCode?.toUpperCase()) &&
                  ap.lat >= s - pad && ap.lat <= n + pad && ap.lon >= w - pad && ap.lon <= e + pad
                )
                .map(ap => (
                  <SmartAirportMarker
                    key={ap.icaoCode}
                    metar={{ icaoId: ap.icaoCode, name: ap.name ?? ap.icaoCode, lat: ap.lat, lon: ap.lon, rawOb: '', fltcat: 'unknown' }}
                    airportInfo={ap}
                  />
                ));
            })()}
          </>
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

        <Marker
          key={`pos-${initialLat.toFixed(4)}-${initialLon.toFixed(4)}`}
          position={[initialLat, initialLon]}
          title={tr('Ubicación del mapa', 'Map location', 'Localização do mapa')}
          icon={L.divIcon({
            className: 'home-icon',
            html: '<span class="z-location-beacon"><span class="z-location-halo"></span><span class="z-location-dot"></span></span>',
            iconSize: [24, 24], iconAnchor: [12, 12],
          })}
        >
          <Tooltip direction="bottom">{tr('Ubicación del mapa', 'Map location', 'Localização do mapa')}</Tooltip>
        </Marker>

        {layers.range && radioKm && (
          <Circle center={[initialLat, initialLon]} radius={radioKm * 1000}
            pathOptions={{ color: '#0EA5E9', weight: 2, dashArray: '6 6', fill: false }}>
            <Tooltip sticky>{tr('Alcance de la radio', 'Radio range', 'Alcance do rádio')}: {radioKm} km {tr('en campo abierto, sin interferencias', 'in open terrain, no interference', 'em campo aberto, sem interferências')}</Tooltip>
          </Circle>
        )}
        {layers.range && returnKm > 0 && (
          <Circle center={[initialLat, initialLon]} radius={returnKm * 1000}
            pathOptions={{ color: '#22C55E', weight: 2, fillOpacity: 0.08 }}>
            <Tooltip sticky>
              {tr('Ida y vuelta', 'Out and back', 'Ida e volta')}: {returnKm.toFixed(1)} km
              {wind120 !== null ? ` · ${tr('viento', 'wind', 'vento')} ${kt(wind120)} kt (400 ft)` : ''} · {tr('reserva de batería', 'battery reserve', 'reserva de bateria')} {Math.round(BATTERY_RESERVE * 100)} %
            </Tooltip>
          </Circle>
        )}
      </MapContainer>

      {layers.cloudsIr && (
        <div className="absolute bottom-4 left-3 z-[1000] flex items-center gap-2 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>IR</span>
          <span
            className="w-16 h-2 rounded-full inline-block"
            style={{ background: 'linear-gradient(90deg, #3b82f6 0%, #22c55e 33%, #facc15 58%, #f97316 78%, #ef4444 100%)' }}
          />
          <span className="text-[9px]" style={{ color: 'var(--z-muted)' }}>{tr('Tormenta', 'Storm', 'Tempestade')}</span>
        </div>
      )}

      {layers.goes && !layers.cloudsIr && (
        <div className="absolute bottom-4 left-3 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <Cloud className="w-3 h-3" style={{ color: '#38BDF8' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            GOES‑19{goesTile?.iso ? ` · ${new Date(goesTile.iso).toUTCString().slice(17, 22)}Z` : ''}
          </span>
        </div>
      )}

      {/* Legend: only what is drawn now */}
      {(legend.length > 0 || layers.rain) && (
        <div className="absolute bottom-4 right-3 z-[950] flex flex-col items-end gap-1.5">
          {legendOpen && (
            <div className="rounded-2xl border p-3 flex flex-col gap-1.5 max-h-[40vh] overflow-y-auto"
              style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)', color: 'var(--z-text)' }}>
              {legend.map(l => (
                <span key={l.id} className="flex items-center gap-2 text-[12px]">
                  <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: l.color }} />{layerLabel[l.id] ?? l.label}
                </span>
              ))}
              {layers.rain && (
                <span className="flex flex-col gap-1 text-[12px]">
                  {tr('Lluvia: débil a fuerte', 'Rain: light to heavy', 'Chuva: fraca a forte')}
                  <span className="h-2 rounded-full" style={{ background: 'linear-gradient(90deg, #88ddee, #0077aa, #ffee00, #ff4400, #aa0000)' }} />
                </span>
              )}
            </div>
          )}
          <button type="button" onClick={() => setLegendOpen(o => !o)} aria-expanded={legendOpen}
            className="h-9 px-3 rounded-full text-[12px] font-semibold border shadow-lg"
            style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)', color: 'var(--z-text)' }}>
            {tr('Leyenda', 'Legend', 'Legenda')}
          </button>
        </div>
      )}

      {(zonesLoading || countedNotDrawn) && (
        <div role="status" className="absolute top-[7.5rem] left-3 z-[1000] max-w-[70%] px-3 py-2 rounded-xl border text-[12px] font-semibold"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)', color: 'var(--z-text)' }}>
          {zonesLoading
            ? tr('Cargando zonas…', 'Loading zones…', 'Carregando zonas…')
            : tr(`Hay ${countedZones} zonas cerca, pero no tenemos su dibujo para este lugar. Revísalas en Vuelo.`, `There are ${countedZones} zones nearby, but we have no outlines for this place. Check them in Flight.`, `Há ${countedZones} zonas próximas, mas não temos o desenho para este lugar. Confira em Voo.`)}
        </div>
      )}

      {showPoints && (
        <div className="absolute bottom-24 left-3 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <AlertTriangle className="w-3 h-3" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            {tr('Sin datos aquí', 'No data here', 'Sem dados aqui')}: {pointsUnavailable.map(l => (layerLabel[l.id] ?? l.id).toLowerCase()).join(', ')}
          </span>
          <button type="button" aria-label={tr('Cerrar aviso', 'Close notice', 'Fechar aviso')} onClick={() => setClosed(c => ({ ...c, points: pointsKey }))} className="p-1 -m-1">
            <X className="w-3 h-3" style={{ color: 'var(--z-muted)' }} />
          </button>
        </div>
      )}

      {(layers.openaipChart || (layers.znvd && airspaces.some(({ f }) => f.properties.type === 'HN_SENS'))) && (
        <div
          className="absolute bottom-0.5 right-3 z-[900] flex items-center gap-2 text-[9px] font-medium opacity-70"
          style={{ color: 'var(--z-text)', textShadow: '0 1px 3px rgba(0,0,0,0.65)' }}
        >
          {layers.znvd && airspaces.some(({ f }) => f.properties.type === 'HN_SENS') && (
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="hover:opacity-100">
              © OpenStreetMap contributors
            </a>
          )}
          {layers.openaipChart && (
            <a href="https://www.openaip.net" target="_blank" rel="noopener noreferrer" className="hover:opacity-100">
              © openAIP
            </a>
          )}
        </div>
      )}

      {showZones && !(acMissing === 'zoom' && airspaces.length > 0) && (
        <div className="absolute top-[7.5rem] left-3 right-16 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <ShieldAlert className="w-3 h-3 shrink-0" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            {acMissing === 'zoom'
              ? tr('Acerca el mapa para ver las zonas de no vuelo, aeropuertos y helipuertos.', 'Zoom in to see no-fly zones, airports and heliports.', 'Aproxime o mapa para ver zonas proibidas, aeroportos e helipontos.')
              : tr('No se pudieron cargar las zonas de no vuelo ni los helipuertos. Inténtalo de nuevo en un momento.', 'Could not load no-fly zones or heliports. Try again shortly.', 'Não foi possível carregar as zonas proibidas ou helipontos. Tente novamente em instantes.')}
          </span>
          <button type="button" aria-label={tr('Cerrar aviso', 'Close notice', 'Fechar aviso')} onClick={() => setClosed(c => ({ ...c, zones: acMissing ?? '' }))} className="p-1 -m-1 ml-auto shrink-0">
            <X className="w-3 h-3" style={{ color: 'var(--z-muted)' }} />
          </button>
        </div>
      )}

      {rangeNote && (
        <div className="absolute bottom-36 left-3 right-16 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <Target className="w-3 h-3 shrink-0" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>{rangeNote}</span>
        </div>
      )}

      {layers.rain && rainError && (
        <div className="absolute bottom-14 left-3 z-[1000] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border backdrop-blur-md"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <CloudRain className="w-3 h-3" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            {tr('El radar de lluvia no respondió', 'Rain radar did not respond', 'O radar de chuva não respondeu')}
          </span>
        </div>
      )}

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
  label: string, icon: LayerIcon, active: boolean, onClick: () => void, color?: string
}) {
  return (
    <button onClick={onClick} className={`flex items-center gap-2.5 w-full px-2.5 py-2 rounded-xl transition-all duration-200 border ${active ? 'border-[var(--z-border)]' : 'border-transparent'}`}
      style={{ background: active ? 'var(--z-surface)' : 'transparent' }}>
      <Icon className={`w-4 h-4 shrink-0 transition-all ${active ? '' : 'filter grayscale shadow-none'}`}
        style={{ color: active ? (color || 'var(--z-cyan)') : 'var(--z-text)', filter: active ? `drop-shadow(0 0 4px ${color || 'var(--z-cyan)'}80)` : 'none' }} />
      <span className="text-[11px] font-semibold tracking-tight text-left leading-tight" style={{ color: 'var(--z-text)', opacity: active ? 1 : 0.45 }}>{label}</span>
    </button>
  );
}

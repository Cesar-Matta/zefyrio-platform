"use client";
// CompactFlightMap — Lightweight aeronautical preview for the Inicio home screen.
// Renders REAL nearby airspace polygons, nearby airports (ICAO badges), and the pilot's
// 500 m VLOS reference circle without hijacking mobile scroll; tapping opens full Mapa.

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Maximize2, Layers } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { AIRSPACE_SEVERITY } from '@/lib/airspace';
import { countryCodeAt } from '@/lib/countryCode';

interface CompactFlightMapProps {
  lat: number | null;
  lon: number | null;
  nearbyZones: number | null;
  onOpenFullMap: () => void;
}

const TONE_HEX: Record<string, string> = {
  red: '#FF3B30',
  orange: '#FF9500',
  amber: '#F59E0B',
  yellow: '#EAB308',
};

// The FAA layers name the type instead of numbering it.
const TEXT_TYPE_HEX: Record<string, string> = { P: TONE_HEX.red, R: TONE_HEX.red, D: TONE_HEX.orange, SUA: TONE_HEX.orange, CTR: TONE_HEX.orange, TMA: TONE_HEX.amber };

function colorForAirspaceType(typeCode: unknown): string {
  if (typeof typeCode === 'string' && TEXT_TYPE_HEX[typeCode]) return TEXT_TYPE_HEX[typeCode];
  const n = typeof typeCode === 'number' ? typeCode : Number(typeCode);
  const sev = AIRSPACE_SEVERITY[n];
  return sev ? (TONE_HEX[sev.tone] ?? '#38BDF8') : '#38BDF8';
}

export default function CompactFlightMap({
  lat,
  lon,
  nearbyZones,
  onOpenFullMap,
}: CompactFlightMapProps) {
  const { tr } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const dataLayerGroupRef = useRef<L.LayerGroup | null>(null);

  // What was drawn and for which place; another place's counts are never shown.
  const [drawn, setDrawn] = useState<{ key: string; zones: number; airports: number } | null>(null);
  const key = `${lat},${lon}`;
  const here = drawn?.key === key ? drawn : null;

  // The map needs a center before the place is known; no marker is drawn then.
  const safeLat = lat ?? 4.711;
  const safeLon = lon ?? -74.0721;
  const hasPlace = lat !== null && lon !== null;

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [safeLat, safeLon],
      zoom: 11,
      zoomControl: false,
      attributionControl: true,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      touchZoom: false,
      boxZoom: false,
      keyboard: false,
    });

    L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 18,
      attribution: '&copy; Google Maps',
    }).addTo(map);

    dataLayerGroupRef.current = L.layerGroup().addTo(map);
    baseLayerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerGroupRef.current = null;
      dataLayerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update center marker + 500 m VLOS circle
  useEffect(() => {
    const map = mapRef.current;
    const baseGroup = baseLayerGroupRef.current;
    if (!map || !baseGroup) return;

    map.setView([safeLat, safeLon], 11, { animate: false });
    baseGroup.clearLayers();
    if (!hasPlace) return;

    // Clearly labeled 500 m VLOS reference circle
    L.circle([safeLat, safeLon], {
      radius: 500,
      color: '#20DCEB',
      weight: 2,
      fillColor: '#20DCEB',
      fillOpacity: 0.2,
    }).addTo(baseGroup);

    // Center marker dot
    L.circleMarker([safeLat, safeLon], {
      radius: 7,
      color: '#ffffff',
      weight: 2.5,
      fillColor: '#0A84FF',
      fillOpacity: 1,
    }).addTo(baseGroup);
  }, [safeLat, safeLon, hasPlace]);

  // Load real airspace polygons + nearby airports around (lat, lon)
  useEffect(() => {
    if (lat === null || lon === null) return;
    const dataGroup = dataLayerGroupRef.current;
    if (!dataGroup) return;

    const ctrl = new AbortController();
    let alive = true;

    const deltaLat = 0.22; // ~24 km
    const deltaLon = 0.22 / Math.max(0.25, Math.cos((lat * Math.PI) / 180));
    const south = (lat - deltaLat).toFixed(4);
    const north = (lat + deltaLat).toFixed(4);
    const west = (lon - deltaLon).toFixed(4);
    const east = (lon + deltaLon).toFixed(4);

    dataGroup.clearLayers();

    (async () => {
      const cc = await countryCodeAt(lat, lon).catch(() => null);
      const airUrl = `/api/airspaces?south=${south}&west=${west}&north=${north}&east=${east}${cc ? `&country=${cc}` : ''}`;

      const [airRes, aeroRes] = await Promise.all([
        fetch(airUrl, { signal: ctrl.signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/aero?lat=${lat}&lon=${lon}`, { signal: ctrl.signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      if (!alive || !dataLayerGroupRef.current) return;
      const targetGroup = dataLayerGroupRef.current;
      targetGroup.clearLayers();

      // 1. Draw official airspace polygons
      const features = Array.isArray(airRes?.features) ? airRes.features : [];
      if (features.length > 0) {
        L.geoJSON(
          { type: 'FeatureCollection', features } as GeoJSON.FeatureCollection,
          {
            style: (feat) => {
              const col = colorForAirspaceType(feat?.properties?.type);
              return {
                color: col,
                weight: 1.4,
                opacity: 0.85,
                fillColor: col,
                fillOpacity: 0.16,
              };
            },
          },
        ).addTo(targetGroup);
      }

      // 2. Draw nearby airport ICAO badges (max 8 closest)
      const metars = Array.isArray(aeroRes?.metar) ? aeroRes.metar : [];
      const seenIcao = new Set<string>();
      let airportCount = 0;
      for (const m of metars) {
        if (!m?.icaoId || seenIcao.has(m.icaoId)) continue;
        if (typeof m.lat !== 'number' || typeof m.lon !== 'number') continue;
        seenIcao.add(m.icaoId);
        airportCount++;
        if (airportCount > 8) break;

        const icon = L.divIcon({
          className: '',
          iconSize: [44, 18],
          iconAnchor: [22, 9],
          html: `<div style="background:rgba(11,18,32,0.88);color:#20DCEB;border:1px solid rgba(32,220,235,0.65);border-radius:999px;font-size:9px;font-weight:700;padding:1px 5px;text-align:center;white-space:nowrap;font-family:monospace;box-shadow:0 2px 6px rgba(0,0,0,0.4);">✈ ${String(m.icaoId).slice(0, 6)}</div>`,
        });
        L.marker([m.lat, m.lon], { icon, interactive: false }).addTo(targetGroup);
      }
      setDrawn({ key: `${lat},${lon}`, zones: features.length, airports: Math.min(airportCount, 8) });
    })();

    return () => {
      alive = false;
      ctrl.abort();
    };
  }, [lat, lon]);

  // The number is the app's single zone count, not the polygons drawn (one zone
  // can have several). Counted but not drawn is said, never left to guess.
  const badgeZones = nearbyZones;
  const notDrawn = badgeZones !== null && badgeZones > 0 && here !== null && here.zones === 0;
  const topLabel =
    badgeZones !== null && (badgeZones > 0 || (here?.airports ?? 0) > 0)
      ? notDrawn
        ? tr(`${badgeZones} zonas · sin dibujar aquí`, `${badgeZones} zones · not drawn here`, `${badgeZones} zonas · não desenhadas aqui`)
        : tr(
          `${badgeZones} zonas · ${here?.airports ?? 0} aeródromos`,
          `${badgeZones} zones · ${here?.airports ?? 0} airports`,
          `${badgeZones} zonas · ${here?.airports ?? 0} aeródromos`
        )
      : tr('Tu zona · 500 m VLOS', 'Your zone · 500 m VLOS', 'Sua zona · 500 m VLOS');

  return (
    <div
      className="relative w-full h-[220px] sm:h-[250px] rounded-[20px] overflow-hidden select-none cursor-pointer group"
      style={{
        border: '1px solid var(--z-border)',
        boxShadow: 'var(--z-shadow)',
        background: 'var(--z-card)',
      }}
      onClick={onOpenFullMap}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenFullMap();
        }
      }}
      aria-label={tr(
        'Abrir mapa aeronáutico y restricciones',
        'Open aeronautical map and restrictions',
        'Abrir mapa aeronáutico e restrições'
      )}
    >
      <div ref={containerRef} className="w-full h-full pointer-events-none" />

      {/* Top-left live aeronautical summary pill */}
      <div
        className="absolute top-3 left-3 z-[400] px-2.5 h-7 rounded-full inline-flex items-center gap-1.5 text-[11px] font-semibold backdrop-blur-md"
        style={{
          background: 'rgba(11, 18, 32, 0.82)',
          color: '#ffffff',
          border: '1px solid rgba(255,255,255,0.16)',
        }}
      >
        <Crosshair className="w-3.5 h-3.5" style={{ color: '#20DCEB' }} />
        <span>{topLabel}</span>
      </div>

      {/* Top-right expand button */}
      <div
        className="absolute top-3 right-3 z-[400] w-8 h-8 rounded-xl flex items-center justify-center backdrop-blur-md transition group-hover:scale-105"
        style={{
          background: 'rgba(11, 18, 32, 0.82)',
          color: '#ffffff',
          border: '1px solid rgba(255,255,255,0.16)',
        }}
      >
        <Maximize2 className="w-4 h-4" />
      </div>

      {/* Bottom-right CTA pill */}
      <div
        className="absolute bottom-3 right-3 z-[400] px-3 h-8 rounded-xl inline-flex items-center gap-1.5 text-[12px] font-semibold backdrop-blur-md transition group-hover:brightness-110"
        style={{
          background: 'rgba(11, 18, 32, 0.88)',
          color: '#ffffff',
          border: '1px solid rgba(255,255,255,0.18)',
        }}
      >
        <Layers className="w-3.5 h-3.5" style={{ color: '#20DCEB' }} />
        <span>{tr('Ver mapa y restricciones', 'View map & restrictions', 'Ver mapa e restrições')}</span>
        {badgeZones !== null && badgeZones > 0 && (
          <span
            className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold"
            style={{ background: 'var(--color-system-orange)', color: '#fff' }}
          >
            {badgeZones > 99 ? '99+' : badgeZones}
          </span>
        )}
      </div>
    </div>
  );
}

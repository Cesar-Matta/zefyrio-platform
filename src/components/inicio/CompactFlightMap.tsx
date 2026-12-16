"use client";
// CompactFlightMap — Lightweight, non-scroll-hijacking Leaflet preview for the Inicio home screen.
// Shows the pilot's selected location with a clearly labeled 500 m VLOS reference circle
// and opens the full Mapa tab preserving exact coordinates on tap.

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Maximize2, Layers } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';

interface CompactFlightMapProps {
  lat: number | null;
  lon: number | null;
  nearbyZones: number | null;
  onOpenFullMap: () => void;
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
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const safeLat = lat ?? 4.711;
  const safeLon = lon ?? -74.0721;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [safeLat, safeLon],
      zoom: 13,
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

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    map.setView([safeLat, safeLon], 13, { animate: false });
    group.clearLayers();

    // Clearly labeled 500 m VLOS reference circle (not a flight authorization)
    L.circle([safeLat, safeLon], {
      radius: 500,
      color: '#20DCEB',
      weight: 1.5,
      fillColor: '#20DCEB',
      fillOpacity: 0.16,
    }).addTo(group);

    // Center marker dot
    L.circleMarker([safeLat, safeLon], {
      radius: 7,
      color: '#ffffff',
      weight: 2.5,
      fillColor: '#0A84FF',
      fillOpacity: 1,
    }).addTo(group);
  }, [safeLat, safeLon]);

  return (
    <div
      className="relative w-full h-[210px] sm:h-[235px] lg:h-[320px] rounded-[20px] overflow-hidden select-none cursor-pointer group"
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

      {/* Top-left zone pill */}
      <div
        className="absolute top-3 left-3 z-[400] px-2.5 h-7 rounded-full inline-flex items-center gap-1.5 text-[11px] font-semibold backdrop-blur-md"
        style={{
          background: 'rgba(11, 18, 32, 0.78)',
          color: '#ffffff',
          border: '1px solid rgba(255,255,255,0.14)',
        }}
      >
        <Crosshair className="w-3.5 h-3.5" style={{ color: '#20DCEB' }} />
        <span>{tr('Tu zona · 500 m VLOS', 'Your zone · 500 m VLOS', 'Sua zona · 500 m VLOS')}</span>
      </div>

      {/* Top-right expand button */}
      <div
        className="absolute top-3 right-3 z-[400] w-8 h-8 rounded-xl flex items-center justify-center backdrop-blur-md transition group-hover:scale-105"
        style={{
          background: 'rgba(11, 18, 32, 0.78)',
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
          background: 'rgba(11, 18, 32, 0.86)',
          color: '#ffffff',
          border: '1px solid rgba(255,255,255,0.18)',
        }}
      >
        <Layers className="w-3.5 h-3.5" style={{ color: '#20DCEB' }} />
        <span>{tr('Ver mapa y restricciones', 'View map & restrictions', 'Ver mapa e restrições')}</span>
        {nearbyZones !== null && nearbyZones > 0 && (
          <span
            className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold"
            style={{ background: 'var(--color-system-orange)', color: '#fff' }}
          >
            {nearbyZones > 99 ? '99+' : nearbyZones}
          </span>
        )}
      </div>
    </div>
  );
}

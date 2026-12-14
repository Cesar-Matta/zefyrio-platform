"use client";
// Maps for the pilot log. Loaded only in the browser (Leaflet needs window).
//   PinPicker  — the flight's spot; tap the map to move the pin.
//   FlightsMap — one dot per logged flight, wherever it was.

import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { FlightSessionRow } from '@/lib/api/sessions';

// Same base map as the main Mapa tab.
const BASE_URL = 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';
const SAT_URL = 'https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}';

function Base({ satellite }: { satellite?: boolean }) {
  return <TileLayer url={satellite ? SAT_URL : BASE_URL} subdomains={['0', '1', '2', '3']} maxZoom={19} maxNativeZoom={18} />;
}

function TapToMove({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onPick(+e.latlng.lat.toFixed(5), +e.latlng.lng.toFixed(5)) });
  return null;
}

function Recenter({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map.getBounds().pad(-0.2).contains([lat, lon])) map.setView([lat, lon]);
  }, [lat, lon, map]);
  return null;
}

export function PinPicker({ lat, lon, onPick }: { lat: number; lon: number; onPick: (lat: number, lon: number) => void }) {
  return (
    <div className="h-48 w-full relative z-0">
      <MapContainer center={[lat, lon]} zoom={15} className="w-full h-full" zoomControl={false} attributionControl={false}>
        <Base satellite />
        <CircleMarker center={[lat, lon]} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#0A84FF', fillOpacity: 1 }} />
        <TapToMove onPick={onPick} />
        <Recenter lat={lat} lon={lon} />
      </MapContainer>
    </div>
  );
}

function FitAll({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join(';');
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 12);
    else map.fitBounds(points, { padding: [32, 32], maxZoom: 12 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

const DOT: Record<string, string> = { GO: '#34C759', CAUTION: '#FF9500', 'NO-GO': '#FF3B30' };

export function FlightsMap({ flights, onOpen, labelFor, currentLat, currentLon }: {
  flights: FlightSessionRow[];
  onOpen: (id: string) => void;
  labelFor: (f: FlightSessionRow) => string;
  currentLat?: number | null;
  currentLon?: number | null;
}) {
  const located = flights.filter((f) => f.latitude != null && f.longitude != null);
  const points = located.map((f) => [f.latitude as number, f.longitude as number] as [number, number]);
  const hasCurrent = currentLat != null && currentLon != null && Number.isFinite(currentLat) && Number.isFinite(currentLon);
  const initialCenter: [number, number] = points[0] ?? (hasCurrent ? [currentLat, currentLon] : [10, -80]);
  const initialZoom = points.length ? 6 : hasCurrent ? 12 : 3;

  return (
    <div className="w-full h-full relative z-0">
      <MapContainer center={initialCenter} zoom={initialZoom} className="w-full h-full" zoomControl={false} attributionControl={false} worldCopyJump>
        <Base />
        {hasCurrent && located.length === 0 && (
          <>
            <CircleMarker
              center={[currentLat, currentLon]}
              radius={8}
              pathOptions={{ color: '#fff', weight: 3, fillColor: '#0A84FF', fillOpacity: 1 }}
            >
              <Tooltip permanent direction="top" offset={[0, -8]}>Mi ubicación</Tooltip>
            </CircleMarker>
            <Recenter lat={currentLat} lon={currentLon} />
          </>
        )}
        {located.map((f) => (
          <CircleMarker
            key={f.id}
            center={[f.latitude as number, f.longitude as number]}
            radius={8}
            pathOptions={{ color: '#fff', weight: 2, fillColor: f.status ? DOT[f.status] ?? '#0A84FF' : '#0A84FF', fillOpacity: 0.95 }}
            eventHandlers={{ click: () => onOpen(f.id) }}
          >
            <Tooltip direction="top" offset={[0, -6]}>{labelFor(f)}</Tooltip>
          </CircleMarker>
        ))}
        <FitAll points={points} />
      </MapContainer>
    </div>
  );
}

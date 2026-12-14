"use client";
// "Mapa" in the Bitácora tab: every logged flight as a dot, wherever it was.
// Tapping a dot opens that flight in the list.

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Map as MapIcon } from 'lucide-react';
import { loadCachedSessions, fetchSessions, type FlightSessionRow } from '@/lib/api/sessions';
import { usePilotData } from '@/components/profile/usePilotData';
import { droneLabel } from '@/lib/api/pilot';
import { hasRealTime, flightSeconds, formatHours } from '@/lib/flightTotals';

const FlightsMap = dynamic(() => import('./LogMaps').then((m) => m.FlightsMap), {
  ssr: false,
  loading: () => <div className="w-full h-full animate-pulse" style={{ background: 'var(--z-card)' }} />,
});

export default function FlightsMapView({ onOpenFlight }: { onOpenFlight: (id: string) => void }) {
  const [flights, setFlights] = useState<FlightSessionRow[]>(loadCachedSessions);
  const { drones } = usePilotData();

  useEffect(() => {
    fetchSessions().then(({ rows }) => setFlights(rows));
  }, []);

  const located = flights.filter((f) => f.latitude != null && f.longitude != null);
  const places = useMemo(
    () => new Set(located.map((f) => `${f.latitude!.toFixed(2)},${f.longitude!.toFixed(2)}`)).size,
    [located],
  );

  const labelFor = (f: FlightSessionRow) => {
    const d = f.drone_id ? drones.find((x) => x.id === f.drone_id) : null;
    const parts = [
      f.place_name || 'Vuelo',
      new Date(f.started_at).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }),
      hasRealTime(f) ? formatHours(flightSeconds(f)) : null,
      d ? droneLabel(d) : f.drone_label,
    ];
    return parts.filter(Boolean).join(' · ');
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] px-1" style={{ color: 'var(--z-muted)' }}>
        {located.length === 0
          ? 'Cuando registres vuelos con posición, aparecen aquí.'
          : `${located.length} ${located.length === 1 ? 'vuelo' : 'vuelos'} en ${places} ${places === 1 ? 'lugar' : 'lugares'}. Toca un punto para abrir el vuelo.`}
      </p>
      <div className="rounded-2xl overflow-hidden h-[420px] relative" style={{ border: '1px solid var(--z-border)' }}>
        {located.length ? (
          <FlightsMap flights={located} onOpen={onOpenFlight} labelFor={labelFor} />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2" style={{ background: 'var(--z-card)' }}>
            <MapIcon className="w-8 h-8" style={{ color: 'var(--z-muted)' }} />
          </div>
        )}
      </div>
      {flights.length > located.length && (
        <p className="text-[12px] px-1" style={{ color: 'var(--z-muted)' }}>
          {flights.length - located.length} {flights.length - located.length === 1 ? 'vuelo no tiene' : 'vuelos no tienen'} posición y no {flights.length - located.length === 1 ? 'aparece' : 'aparecen'} en el mapa.
        </p>
      )}
    </div>
  );
}

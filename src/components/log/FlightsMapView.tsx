"use client";
// "Mapa" in the Bitácora tab: pilot pride card + every logged flight on the map.

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Printer, Share2, Check, MapPin } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { loadCachedSessions, fetchSessions, type FlightSessionRow } from '@/lib/api/sessions';
import { usePilotData } from '@/components/profile/usePilotData';
import { droneLabel } from '@/lib/api/pilot';
import { computeTotals, hasRealTime, flightSeconds, formatHours } from '@/lib/flightTotals';
import { printPilotCard, buildPilotShareText } from '@/lib/pilotCardPrint';
import { useTranslation } from '@/lib/i18n/useTranslation';

const FlightsMap = dynamic(() => import('./LogMaps').then((m) => m.FlightsMap), {
  ssr: false,
  loading: () => <div className="w-full h-full animate-pulse" style={{ background: 'var(--z-card)' }} />,
});

export default function FlightsMapView({
  onOpenFlight,
  currentLat,
  currentLon,
}: {
  onOpenFlight: (id: string) => void;
  currentLat?: number | null;
  currentLon?: number | null;
}) {
  const { tr, locale } = useTranslation();
  const [flights, setFlights] = useState<FlightSessionRow[]>(loadCachedSessions);
  const [copied, setCopied] = useState(false);
  const { drones, profile, documents } = usePilotData();
  const unit = profile?.settings?.altitudeUnit ?? 'ft';

  useEffect(() => {
    fetchSessions().then(({ rows }) => setFlights(rows));
  }, []);

  const totals = useMemo(() => computeTotals(flights, {
    priorHours: profile?.prior_hours ?? 0,
    droneNames: Object.fromEntries(drones.map((d) => [d.id, droneLabel(d)])),
  }), [flights, drones, profile?.prior_hours]);

  const located = flights.filter((f) => f.latitude != null && f.longitude != null);
  const licenseDoc = documents.find((d) => d.kind === 'license');
  const cityCountry = [profile?.city, profile?.country].filter(Boolean).join(', ') || null;

  const handleShare = async () => {
    const text = buildPilotShareText(profile?.full_name || tr('Piloto', 'Pilot', 'Piloto'), totals, locale);
    try {
      if (navigator.share) {
        await navigator.share({ title: tr('Resumen de vuelos con dron · Zefyrio', 'Drone flight summary · Zefyrio', 'Resumo de voos com drone · Zefyrio'), text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* user cancelled share */ }
  };

  const handlePrint = () => {
    printPilotCard({
      pilotName: profile?.full_name || tr('Piloto de Dron', 'Drone Pilot', 'Piloto de Drone'),
      cityCountry,
      licenseNumber: licenseDoc?.number ?? null,
      unit,
      totals,
      locale,
    });
  };

  const labelFor = (f: FlightSessionRow) => {
    const d = f.drone_id ? drones.find((x) => x.id === f.drone_id) : null;
    const parts = [
      f.place_name || 'Vuelo',
      new Date(f.started_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
      hasRealTime(f) ? formatHours(flightSeconds(f)) : null,
      d ? droneLabel(d) : f.drone_label,
    ];
    return parts.filter(Boolean).join(' · ');
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Pilot Pride Card */}
      <div
        className="rounded-2xl p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)' }}>
              <DroneIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                {profile?.full_name || tr('Mi mapa de vuelos', 'My flights map', 'Meu mapa de voos')}
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>
                {located.length === 0
                  ? tr('Tu ubicación actual · registra tu primer vuelo', 'Your current location · log your first flight', 'Sua localização atual · registre seu primeiro voo')
                  : tr(`${totals.places} ${totals.places === 1 ? 'lugar volado' : 'lugares volados'} · toca un punto para abrir`, `${totals.places} ${totals.places === 1 ? 'place flown' : 'places flown'} · tap a pin to open`, `${totals.places} ${totals.places === 1 ? 'local voado' : 'locais voados'} · toque em um ponto para abrir`)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: copied ? 'var(--color-system-green)' : 'var(--z-text)' }}
              aria-label={tr('Compartir resumen de piloto', 'Share pilot summary', 'Compartilhar resumo do piloto')}
              title={tr('Compartir resumen', 'Share summary', 'Compartilhar resumo')}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-semibold"
              style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-cyan)' }}
              aria-label={tr('Imprimir o guardar resumen en PDF', 'Print or save summary PDF', 'Imprimir ou salvar resumo em PDF')}
            >
              <Printer className="w-3.5 h-3.5" /> PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl p-2 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Horas', 'Hours', 'Horas')}</span>
            <span className="text-[15px] font-bold tabular-nums" style={{ color: 'var(--z-text)' }}>
              {formatHours(totals.seconds + totals.priorHours * 3600)}
            </span>
          </div>
          <div className="rounded-xl p-2 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Vuelos', 'Flights', 'Voos')}</span>
            <span className="text-[15px] font-bold tabular-nums" style={{ color: 'var(--z-text)' }}>{totals.flights}</span>
          </div>
          <div className="rounded-xl p-2 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Lugares', 'Places', 'Locais')}</span>
            <span className="text-[15px] font-bold tabular-nums" style={{ color: 'var(--z-cyan)' }}>{totals.places}</span>
          </div>
        </div>
      </div>

      {/* Interactive flights map */}
      <div className="rounded-2xl overflow-hidden h-[420px] relative" style={{ border: '1px solid var(--z-border)' }}>
        <FlightsMap
          flights={located}
          onOpen={onOpenFlight}
          labelFor={labelFor}
          currentLat={currentLat}
          currentLon={currentLon}
        />
      </div>

      {/* Top places list */}
      {totals.visitedPlaces.length > 0 && (
        <div className="rounded-2xl p-3.5 flex flex-col gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <p className="text-[12px] font-semibold flex items-center gap-1.5" style={{ color: 'var(--z-text)' }}>
            <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--z-cyan)' }} /> {tr('Lugares donde has volado', 'Places you have flown', 'Locais onde você voou')}
          </p>
          {totals.visitedPlaces.slice(0, 6).map((p) => (
            <div key={p.key} className="flex items-center justify-between gap-2 text-[12px]">
              <span className="truncate" style={{ color: 'var(--z-text)' }}>{p.name}</span>
              <span className="shrink-0 tabular-nums" style={{ color: 'var(--z-muted)' }}>
                {p.flights} {p.flights === 1 ? tr('vuelo', 'flight', 'voo') : tr('vuelos', 'flights', 'voos')} · {formatHours(p.seconds)}
              </span>
            </div>
          ))}
        </div>
      )}

      {flights.length > located.length && (
        <p className="text-[12px] px-1" style={{ color: 'var(--z-muted)' }}>
          {tr(
            `${flights.length - located.length} vuelo(s) sin coordenadas no aparecen en el mapa.`,
            `${flights.length - located.length} flight(s) without coordinates are not shown on the map.`,
            `${flights.length - located.length} voo(s) sem coordenadas não aparecem no mapa.`
          )}
        </p>
      )}
    </div>
  );
}

"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { Plane, Radio, Wind, AlertTriangle, Radar, Cloud } from "lucide-react";
import dynamic from 'next/dynamic';
import type { AircraftState } from './RadarMap';
import { useTranslation } from "@/lib/i18n/useTranslation";
import { useStore } from "@/store/useStore";
import VerticalWindProfile from "../telemetry/VerticalWindProfile";

interface MetarStation {
  icaoId: string;
  name?: string;
  fltcat?: string;
  rawOb?: string;
  lat?: number;
  lon?: number;
  clouds?: Array<{ base?: number }>;
  [key: string]: unknown;
}

// Great-circle distance in km (haversine).
function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

// The station closest to a point, among those that report a position.
function nearestStation(list: MetarStation[], lat: number, lon: number): MetarStation | null {
  let best: MetarStation | null = null;
  let bestKm = Infinity;
  for (const m of list) {
    if (typeof m.lat !== 'number' || typeof m.lon !== 'number') continue;
    const d = distanceKm(lat, lon, m.lat, m.lon);
    if (d < bestKm) { bestKm = d; best = m; }
  }
  return best ?? list[0] ?? null;
}

const RadarMap = dynamic(() => import('./RadarMap'), { 
  ssr: false, 
  loading: () => <div className="w-full h-[220px] rounded-3xl bg-[var(--z-surface)] border border-[var(--z-border)]/30 animate-pulse flex items-center justify-center text-xs font-medium text-[var(--z-muted)]">Inicializando Enlace Cartográfico Satelital...</div>
});

interface MetarBoardProps {
  lat: number;
  lon: number;
}

export default function MetarBoard({ lat: initialLat, lon: initialLon }: MetarBoardProps) {
  const { t } = useTranslation();
  const { telemetryData } = useStore();
  const [metarList, setMetarList] = useState<MetarStation[]>([]);
  const [selectedMetar, setSelectedMetar] = useState<MetarStation | null>(null);
  const [loading, setLoading] = useState(true);

  const [aircraftList, setAircraftList] = useState<AircraftState[]>([]);
  const [showAircraft, setShowAircraft] = useState(false);
  const [adsbError, setAdsbError] = useState(false);
  const currentBboxRef = useRef<string | null>(null);
  // The user's (or searched) place: the base station is the closest to it.
  const originRef = useRef({ lat: initialLat, lon: initialLon });
  const adsbIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── METAR fetch (acumulativo) ──────────────────────────────────────────────
  const fetchAeroData = useCallback(async (bboxOrLat: string | number, mapLon?: number) => {
    setLoading(true);
    try {
      const query = typeof bboxOrLat === 'string' 
        ? `?bbox=${bboxOrLat}` 
        : `?lat=${bboxOrLat}&lon=${mapLon}`;
      
      if (typeof bboxOrLat === 'string') {
        currentBboxRef.current = bboxOrLat;
      }

      const res = await fetch(`/api/aero${query}`);
      const apiResponse = await res.json();
      
      if (apiResponse.metar) {
        const metars = apiResponse.metar as MetarStation[];
        const uniqueMetars = metars.filter((v, i, a) =>
          a.findIndex(t => t.icaoId === v.icaoId) === i
        );

        setMetarList((prevList) => {
          // Newest first, so a fresh METAR replaces the old one for the same station
          const combined = [...uniqueMetars, ...prevList];
          const deduplicated = combined.filter((v, i, a) =>
            a.findIndex(t => t.icaoId === v.icaoId) === i
          );
          if (deduplicated.length > 2000) {
            return deduplicated.slice(0, 2000);
          }
          return deduplicated;
        });

        if (uniqueMetars.length > 0) {
          if (typeof bboxOrLat === 'number' && typeof mapLon === 'number') {
            // A new place: pick the station nearest to it.
            setSelectedMetar(nearestStation(uniqueMetars, bboxOrLat, mapLon));
          } else {
            // Map moved: keep the user's choice, refreshed if it came back.
            setSelectedMetar((prev) => {
              if (!prev) return nearestStation(uniqueMetars, originRef.current.lat, originRef.current.lon);
              const stillExists = uniqueMetars.find((m) => m.icaoId === prev.icaoId);
              return stillExists ?? prev;
            });
          }
        } else if (typeof bboxOrLat === 'number') {
          // No station near the new place: don't keep showing the old place's.
          setSelectedMetar(null);
        }
      }
    } catch (err) {
      console.error("Aero Proxy fetch error", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // ── ADS-B fetch (polling cada 15s) ────────────────────────────────────────
  const fetchAdsbData = useCallback(async (bbox: string) => {
    try {
      const res = await fetch(`/api/adsb?bbox=${bbox}`);
      if (!res.ok) {
        if (res.status === 429 || res.status === 503) {
          setAdsbError(true);
          return;
        }
      }
      const data = await res.json();
      setAdsbError(false);
      setAircraftList(data.aircraft || []);
    } catch (err) {
      console.error("[ADS-B] Error:", err);
      setAdsbError(true);
    }
  }, []);

  const startAdsbPolling = useCallback((bbox: string) => {
    fetchAdsbData(bbox);
    if (adsbIntervalRef.current) clearInterval(adsbIntervalRef.current);
    adsbIntervalRef.current = setInterval(() => {
      if (currentBboxRef.current) fetchAdsbData(currentBboxRef.current);
    }, 15_000);
  }, [fetchAdsbData]);

  const handleMapMove = useCallback((bbox: string) => {
    currentBboxRef.current = bbox;
    fetchAeroData(bbox);
    if (showAircraft) startAdsbPolling(bbox);
  }, [fetchAeroData, showAircraft, startAdsbPolling]);

  useEffect(() => {
    originRef.current = { lat: initialLat, lon: initialLon };
    fetchAeroData(initialLat, initialLon);
    const delta = 1.5;
    const initialBbox = `${(initialLat - delta).toFixed(2)},${(initialLon - delta).toFixed(2)},${(initialLat + delta).toFixed(2)},${(initialLon + delta).toFixed(2)}`;
    currentBboxRef.current = initialBbox;
    if (showAircraft) startAdsbPolling(initialBbox);
    return () => {
      if (adsbIntervalRef.current) clearInterval(adsbIntervalRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLat, initialLon]);

  const toggleAircraft = () => {
    setShowAircraft(prev => {
      const next = !prev;
      if (next && currentBboxRef.current) {
        startAdsbPolling(currentBboxRef.current);
      } else {
        if (adsbIntervalRef.current) clearInterval(adsbIntervalRef.current);
        setAircraftList([]);
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10 w-full">
      
      {/* WIND PROFILE & 7-DAY FORECAST */}
      {telemetryData && telemetryData.verticalProfile && !telemetryData.isSample && (
        <VerticalWindProfile 
          verticalProfile={telemetryData.verticalProfile} 
        />
      )}

      {/* Tarjeta del Mapa Táctico */}
      <div className="z-card rounded-[20px] p-4 flex flex-col gap-3 shrink-0">
        {/* Controles del Radar */}
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-medium text-[var(--z-muted)] tracking-tight uppercase">
            {t('metar_tactical_radar')}
          </span>
          <button
            onClick={toggleAircraft}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[9px] font-medium tracking-tight transition-all ${
              showAircraft 
                ? 'border-green-600/50 bg-green-600/10 text-green-600' 
                : 'border-[var(--z-border)] bg-[var(--z-bg)] text-[var(--z-muted)]'
            }`}
          >
            <Radar className="w-3 h-3" />
            ADS-B {showAircraft ? 'ON' : 'OFF'}
            {showAircraft && aircraftList.length > 0 && (
              <span className="ml-1 bg-green-600/20 text-green-600 px-1.5 py-0.5 rounded-full text-[8px]">
                {aircraftList.length}
              </span>
            )}
          </button>
        </div>

        {/* Mapa Táctico Interactivo */}
        <RadarMap 
          initialLat={initialLat}
          initialLon={initialLon}
          metarList={metarList}
          selectedIcao={selectedMetar?.icaoId || null}
          onSelect={setSelectedMetar}
          onMapMove={handleMapMove}
          aircraftList={aircraftList}
          showAircraft={showAircraft}
        />

        {/* Indicador de error ADS-B (no intrusivo) */}
        {adsbError && showAircraft && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/20 mt-1">
            <Radar className="w-3 h-3 text-orange-500 shrink-0" />
            <span className="text-[9px] font-medium text-orange-500">{t('metar_adsb_limit')}</span>
          </div>
        )}
      </div>

      {loading && metarList.length === 0 && (
        <div className="p-8 text-center text-[var(--z-muted)] font-medium text-xs animate-pulse">
          {t('metar_scanning')}
        </div>
      )}

      {!loading && metarList.length === 0 && (
        <div className="z-card p-6 rounded-[24px] border-[var(--z-border)] flex flex-col items-center text-center mt-2">
          <Wind className="w-8 h-8 text-[var(--z-cyan)] mb-3" />
          <span className="text-sm text-[var(--z-text)] font-bold mb-1">Sin METAR cerca</span>
          <span className="text-xs text-[var(--z-muted)] font-medium">
            No hay aeropuertos con reporte METAR en esta zona del mapa. El perfil de viento de arriba es un pronóstico de modelo para tu punto, no una observación. Mueve el mapa para buscar la estación más cercana.
          </span>
        </div>
      )}

      {/* METAR DETALLE */}
      {selectedMetar && (
        <div className="z-card rounded-[20px] p-4 relative overflow-hidden shrink-0 mt-2">
          <div className="flex justify-between items-center mb-3">
            <div className="flex flex-col">
              <span className="text-[9px] text-[var(--z-muted)] font-medium tracking-tight">
                {t('metar_base_station')}
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-black text-[var(--z-text)] tracking-tight">{selectedMetar.icaoId}</span>
                <span className="text-[9px] text-[var(--z-muted)] font-medium tracking-wider">
                  {selectedMetar.name || t('metar_airport')}
                </span>
              </div>
              {typeof selectedMetar.lat === 'number' && typeof selectedMetar.lon === 'number' && (
                <span className="text-[9px] text-[var(--z-muted)] font-medium">
                  A {Math.round(distanceKm(initialLat, initialLon, selectedMetar.lat, selectedMetar.lon))} km de tu punto
                </span>
              )}
            </div>
            <div className="w-8 h-8 rounded-full bg-[var(--z-bg)] flex items-center justify-center border border-[var(--z-border)] shrink-0">
              <Radio className={`w-4 h-4 text-[var(--z-cyan)] ${loading ? 'animate-ping' : ''}`} />
            </div>
          </div>

          <div className="bg-[var(--z-bg)] rounded-lg p-3 border border-[var(--z-border)] font-medium text-[11px] text-[var(--z-text)] leading-snug tracking-tight break-words">
            <span className="text-[var(--z-cyan)] font-bold">{t('metar_raw')} </span>
            <span className="font-data">{selectedMetar.rawOb}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-3">
            <div className="flex items-center gap-2.5 bg-[var(--z-bg)] rounded-xl p-2.5 border border-[var(--z-border)]">
              <Plane className="w-4 h-4 text-[var(--z-cyan)]" />
              <div className="flex flex-col">
                <span className="text-[8px] text-[var(--z-muted)] tracking-tight">{t('metar_flight_cat')}</span>
                <span className={`font-black text-[10px] ${selectedMetar.fltcat === 'VFR' ? 'text-green-600' : selectedMetar.fltcat === 'IFR' || selectedMetar.fltcat === 'LIFR' ? 'text-red-500' : 'text-orange-500'}`}>
                  {selectedMetar.fltcat || 'Sin dato'}
                </span>
              </div>
            </div>
            
            <div className="flex items-center gap-2.5 bg-[var(--z-bg)] rounded-xl p-2.5 border border-[var(--z-border)]">
              <Cloud className="w-4 h-4 text-[var(--z-muted)]" />
              <div className="flex flex-col">
                <span className="text-[8px] text-[var(--z-muted)] tracking-tight">{t('metar_cloud_layer')}</span>
                <span className="font-black text-[var(--z-text)] text-[10px]">
                  {(() => {
                    // Lowest cloud base reported in the METAR (base is in feet AGL).
                    if (!Array.isArray(selectedMetar.clouds)) return 'Sin dato';
                    const bases = selectedMetar.clouds
                      .map(c => c.base)
                      .filter((b): b is number => typeof b === 'number');
                    return bases.length ? `${Math.min(...bases)} ft` : t('metar_ceiling_clear');
                  })()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

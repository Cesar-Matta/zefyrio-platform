"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import { MapPin, Route, Search, X, Loader2, Wind, Copy, Check } from "lucide-react";
import { useStore } from "@/store/useStore";
import { fetchLiveTelemetry } from "@/lib/api/telemetry";
import { fetchWithTimeout } from "@/lib/api/fetchWithTimeout";
import { getMockTelemetry } from "@/lib/api/weatherMock";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { useActiveDrone, usePilotSettings } from "@/components/profile/usePilotData";
import { limitsFor } from "@/lib/limits";

import FlightHome from "@/components/vuelo/FlightHome";
import InicioHome from "@/components/inicio/InicioHome";
import KpTimelineScrubber from "@/components/weather/KpTimelineScrubber";
import FlightLog from "@/components/telemetry/FlightLog";
import FlightAnalytics from "@/components/telemetry/FlightAnalytics";
import FlightsMapView from "@/components/log/FlightsMapView";
import WindyView from "@/components/weather/WindyView";
import ForecastBar8Day from "@/components/weather/ForecastBar8Day";
import WindForecastTable from "@/components/weather/WindForecastTable";
import ForecastCards from "@/components/weather/ForecastCards";
import BestHours from "@/components/weather/BestHours";
import LocationSearchSheet from "@/components/ui/LocationSearchSheet";
import Segmented from "@/components/ui/Segmented";
import Toaster from "@/components/ui/Toaster";

// FIX: Leaflet SSR Error - Import Map component ONLY on client
const InteractiveMapView = dynamic(() => import("@/components/map/InteractiveMapView"), { 
  ssr: false,
  loading: () => <div className="w-full h-full bg-[var(--z-card)] animate-pulse flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin text-[var(--z-muted)]" /></div>
});

import UserMenu, { type TabId } from "@/components/ui/UserMenu";
import { useTheme } from "@/components/providers/ThemeProvider";
import { trackFeature } from "@/lib/telemetry/trackFeature";
import { loadChosenPlace, saveChosenPlace, type ChosenPlace } from "@/lib/chosenPlace";

const NO_DATA_MESSAGE = 'No pudimos obtener el clima y no hay una lectura reciente guardada en este equipo para este lugar. No decidas el vuelo con esta pantalla; intenta de nuevo en unos minutos.';

export default function Home() {
  const [activeTab, setActiveTabState] = useState<TabId>('inicio');
  const [climaView, setClimaView] = useState<'horas' | 'dias' | 'viento'>('horas');
  const [logView, setLogView] = useState<'vuelos' | 'mapa' | 'stats'>('vuelos');
  const [focusFlightId, setFocusFlightId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [plannerSearchActive, setPlannerSearchActive] = useState(false);
  const [plannerSearchSelection, setPlannerSearchSelection] = useState<{ lat: number; lon: number; name: string; token: number } | null>(null);
  const [plannerLayerMode, setPlannerLayerMode] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [showWindy, setShowWindy] = useState(false);
  const [plannerRequest, setPlannerRequest] = useState(0);
  const plannerSerial = useRef(0);
  const activeTabRef = useRef<TabId>('inicio');
  const plannerReturnTab = useRef<TabId>('inicio');

  // Keep Android/browser Back button navigating inside Zefyrio tabs instead of
  // popping back to /login in history.
  const setActiveTab = useCallback((next: TabId) => {
    setPlannerRequest(0);
    setActiveTabState(next);
    if (typeof window !== 'undefined' && activeTabRef.current !== next) {
      activeTabRef.current = next;
      try {
        window.history.pushState({ zefyrioTab: next }, '');
      } catch {
        // Ignore history restrictions in embedded webviews
      }
    }
  }, []);

  const openFlightPlanner = () => {
    plannerReturnTab.current = activeTabRef.current;
    setShowWindy(false);
    setActiveTab('mapa');
    setPlannerRequest(++plannerSerial.current);
  };
  const closeFlightPlanner = () => {
    setPlannerRequest(0);
    setPlannerSearchActive(false);
    setPlannerLayerMode(false);
    setSearchOpen(false);
    if (plannerReturnTab.current !== 'mapa') setActiveTab(plannerReturnTab.current);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.history.replaceState({ zefyrioTab: activeTabRef.current }, '');
    } catch {
      // ignore
    }
    const onPopState = (e: PopStateEvent) => {
      const state = e.state as { zefyrioTab?: TabId } | null;
      const targetTab: TabId = state?.zefyrioTab ?? 'inicio';
      setPlannerRequest(0);
      activeTabRef.current = targetTab;
      setShowWindy(false);
      setSearchOpen(false);
      setActiveTabState(targetTab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [coords, setCoords] = useState<{lat: number, lon: number} | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{lat: number, lon: number} | null>(null);
  // True when neither the IP lookup nor the browser GPS gave a position
  const [locationFailed, setLocationFailed] = useState(false);
  const [viewingAirport, setViewingAirport] = useState<ChosenPlace | null>(null);

  const { activeProfile, telemetryData, setTelemetryData, setLoadingTelemetry, setOfflineMode, isOfflineMode, isLoadingTelemetry } = useStore();
  const { isDark } = useTheme();
  const { t, tr } = useTranslation();

  useEffect(() => {
    if (showWindy) {
      trackFeature('tab_windy');
    } else {
      trackFeature(`tab_${activeTab}`);
    }
  }, [activeTab, showWindy]);

  useEffect(() => {
    if (searchOpen) trackFeature('action_location_search');
  }, [searchOpen]);

  // The usual drone + pilot custom thresholds judge GO / NO-GO.
  const activeDrone = useActiveDrone();
  const pilotSettings = usePilotSettings();
  const limits = limitsFor(activeDrone, pilotSettings);
  const limitsKey = [
    limits.windSfcKmh, limits.gustsKmh, limits.wind120mKmh, limits.windAltitudeM,
    limits.kpStorm, limits.visCautionM, limits.minTempC, limits.maxTempC,
    limits.maxCloudCoverPct, limits.maxPrecipMm,
  ].join('/');
  const limitsRef = useRef({ limits, key: limitsKey });
  // Declared before the effects that read it, so they see the new drone.
  useEffect(() => { limitsRef.current = { limits, key: limitsKey }; });
  // Place on screen, so a change of drone re-judges it.
  const lastFix = useRef<{ lat: number; lon: number; acc: number | null } | null>(null);
  // Bumped by every search and re-judge: an older request must not overwrite it.
  const gen = useRef(0);
  // The pilot put a place on screen (search, saved spot, "Mi ubicación"): the
  // boot's own GPS or IP answer must not replace it. A re-judge of the same
  // place with new limits does not count, so it never throws the GPS fix away.
  const placeChosen = useRef(false);
  const inFlight = useRef(0);

  // Fetch and judge one place. If the drone's limits change while it is
  // loading, judge again so the result always uses the current limits.
  const judgeAt = useCallback(async (lat: number, lon: number, acc: number | null) => {
    inFlight.current++;
    try {
      let data = null;
      for (let i = 0; i < 3; i++) {
        const { limits: l, key } = limitsRef.current;
        data = await fetchLiveTelemetry(activeProfile, lat, lon, acc, l);
        if (!data || key === limitsRef.current.key) break;
      }
      return data;
    } finally {
      inFlight.current--;
    }
  }, [activeProfile]);

  // Put a place on screen. Its data has not arrived, so the previous place's
  // is cleared at once: no number, zone or verdict may outlive a change of place.
  const showPlace = useCallback((lat: number, lon: number) => {
    setCoords({ lat, lon });
    setLocationFailed(false);
    const shown = useStore.getState().telemetryData;
    const same = shown?.gps && Math.abs(shown.gps.lat - lat) < 0.005 && Math.abs(shown.gps.lon - lon) < 0.005;
    if (!same) {
      lastFix.current = null;
      setTelemetryData(getMockTelemetry('dron', 'Consultando el clima de este lugar…'));
      useStore.getState().setNearbyZones(null);
    }
  }, [setTelemetryData]);

  const showNoData = useCallback(() => {
    setTelemetryData(getMockTelemetry('dron', NO_DATA_MESSAGE));
    setOfflineMode(true);
  }, [setTelemetryData, setOfflineMode]);

  useEffect(() => {
    let cancelled = false;
    // A place picked before the reload stays on screen; the GPS is then only
    // kept for the "Mi ubicación" button.
    const chosen = loadChosenPlace();
    // Tracks which source last wrote telemetry — GPS always wins over IP,
    // and once GPS has written we ignore any straggling IP response so the
    // user never sees their precise location replaced by their carrier's
    // IP-geo guess.
    let lastSource: 'none' | 'ip' | 'gps' = 'none';
    let bootLoad = 0; // the newest boot load; an older one must not touch the screen

    const bootAvionics = async () => {
      // Mostrar skeleton inmediatamente, sin bloquear
      const mock = getMockTelemetry('dron');
      setTelemetryData(mock);
      if (chosen) {
        setViewingAirport(chosen);
        void syncRef.current(chosen.lat, chosen.lon);
      }

      const loadTelemetry = async (source: 'ip' | 'gps', lat: number, lon: number, acc: number | null) => {
        // GPS supersedes IP — drop late IP writes that arrive after a GPS fix.
        if (source === 'ip' && lastSource === 'gps') return;
        const g = gen.current;
        const mine = ++bootLoad;
        const current = () => !cancelled && g === gen.current && mine === bootLoad;
        // What the network position already showed, in case the GPS reading fails.
        const shown = useStore.getState().telemetryData;
        const back = shown?.gps && !shown.isSample ? { data: shown, fix: lastFix.current } : null;
        const failed = () => {
          if (!useStore.getState().telemetryData?.isSample) return; // same place: its data stays
          if (!back?.data.gps) { showNoData(); return; }
          setCoords({ lat: back.data.gps.lat, lon: back.data.gps.lon });
          lastFix.current = back.fix;
          setTelemetryData(back.data);
        };
        showPlace(lat, lon);
        setLoadingTelemetry(true);
        try {
          const data = await judgeAt(lat, lon, acc);
          // A search, or the GPS fix, made meanwhile wins.
          if (!current()) return;
          if (data) {
            lastSource = source;
            lastFix.current = { lat, lon, acc };
            setTelemetryData(data);
            setOfflineMode(false);
          } else {
            failed();
          }
        } catch {
          if (current()) failed();
        } finally {
          if (current()) setLoadingTelemetry(false);
        }
      };

      // IP geolocation — prefer Vercel edge headers (zero-latency, no CORS,
      // no rate limit, works everywhere). Fall back to a single CORS-friendly
      // external service only if the edge headers are missing (local dev or
      // non-Vercel runtime). Every fetch has a 5s timeout so the boot never
      // hangs on a stalled upstream.
      const getLocationByIP = async (): Promise<{lat: number; lon: number} | null> => {
        // 1) Vercel edge geo (preferred — always reachable, always fast)
        try {
          const r = await fetchWithTimeout('/api/geo', { cache: 'no-store' }, 3000);
          if (r.ok) {
            const d = await r.json() as {ok?: boolean; lat?: number; lon?: number};
            if (d.ok && typeof d.lat === 'number' && typeof d.lon === 'number') {
              return { lat: d.lat, lon: d.lon };
            }
          }
        } catch { /* fall through to external fallback */ }

        // 2) External fallback — ipwho.is has the most permissive CORS of the
        // free-tier IP services and ships HTTPS without a paid plan. Wrapped
        // in a 5s timeout so a stalled response never blocks boot.
        try {
          const r = await fetchWithTimeout('https://ipwho.is/', {}, 5000);
          const d = await r.json() as {latitude?: number; longitude?: number; success?: boolean};
          if (d.success && d.latitude && d.longitude) return { lat: d.latitude, lon: d.longitude };
        } catch { /* fall through */ }

        return null;
      };

      // GPS del navegador como promesa con timeout
      const getGPS = (): Promise<{lat: number; lon: number; acc: number} | null> =>
        new Promise((resolve) => {
          if (!('geolocation' in navigator)) { resolve(null); return; }
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy }),
            () => resolve(null),
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
          );
          // Fallback si el browser no dispara el callback en 9s
          setTimeout(() => resolve(null), 9000);
        });

      // Lanzar ambos en paralelo — IP da telemetría rápida mientras GPS
      // arranca; GPS la sobreescribe cuando llega.
      let ipDone = false;
      let gpsDone = false;
      let ipLoc: {lat: number; lon: number} | null = null;
      let gpsLoc: {lat: number; lon: number; acc: number} | null = null;

      getLocationByIP().then((loc) => {
        if (cancelled) return;
        ipDone = true;
        ipLoc = loc;
        if (loc && lastSource !== 'gps') {
          setGpsCoords({ lat: loc.lat, lon: loc.lon });
          if (!placeChosen.current) loadTelemetry('ip', loc.lat, loc.lon, null); // IP location: no GPS fix
        } else if (!placeChosen.current && gpsDone && !gpsLoc && !loc) {
          // Both sources failed — keep mock, mark offline
          setLocationFailed(true);
          setOfflineMode(true);
          setLoadingTelemetry(false);
        }
      });

      getGPS().then((loc) => {
        if (cancelled) return;
        gpsDone = true;
        gpsLoc = loc;
        if (loc) {
          setGpsCoords({ lat: loc.lat, lon: loc.lon });
          if (!placeChosen.current) loadTelemetry('gps', loc.lat, loc.lon, loc.acc);
        } else if (!placeChosen.current && ipDone && !ipLoc) {
          // Both sources failed — keep mock, mark offline
          setLocationFailed(true);
          setOfflineMode(true);
          setLoadingTelemetry(false);
        }
      });
    };

    bootAvionics();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The pilot changed the usual drone or its limits: judge the same place again.
  const judgedKey = useRef(limitsKey);
  useEffect(() => {
    if (judgedKey.current === limitsKey) return;
    judgedKey.current = limitsKey;
    // A load in progress re-judges itself with the new limits (judgeAt).
    const fix = lastFix.current;
    if (!fix || inFlight.current > 0) return;
    const g = ++gen.current;
    judgeAt(fix.lat, fix.lon, fix.acc)
      .then((data) => { if (data && g === gen.current) setTelemetryData(data); })
      .catch(() => {});
  }, [limitsKey, judgeAt, setTelemetryData]);

  const handleSyncLocation = async (lat: number, lon: number) => {
    setSearchOpen(false);
    placeChosen.current = true;
    const g = ++gen.current;
    showPlace(lat, lon);
    setLoadingTelemetry(true);
    try {
      const data = await judgeAt(lat, lon, null); // searched place: no GPS fix
      if (g !== gen.current) return; // a newer search is on its way
      if (data) {
        lastFix.current = { lat, lon, acc: null };
        setTelemetryData(data);
        setOfflineMode(false);
      } else {
        throw new Error('no data');
      }
    } catch {
      if (g !== gen.current) return;
      showNoData();
    }
    setLoadingTelemetry(false);
  };
  // The boot effect runs once and needs the current function.
  const syncRef = useRef(handleSyncLocation);

  // Read the same place again (the Kp screen's refresh button).
  const refreshPlace = async (): Promise<boolean> => {
    const fix = lastFix.current;
    // A load already on its way brings fresh data and owns the loading flag.
    if (!fix || inFlight.current > 0) return false;
    const g = ++gen.current;
    const data = await judgeAt(fix.lat, fix.lon, fix.acc);
    if (g !== gen.current) return true; // something newer is on its way
    if (data) setTelemetryData(data);
    return !!data && !data.kpSaved && data.kpIndex !== null;
  };

  const profileLabel = t('profile_dron');

  // Convert decimal degrees to aeronautical format: 4.7110 → "04°42'40"N"
  const toAeronautical = (decimal: number, isLat: boolean): string => {
    const sign = decimal < 0 ? (isLat ? 'S' : 'W') : (isLat ? 'N' : 'E');
    const abs = Math.abs(decimal);
    const deg = Math.floor(abs);
    const minTotal = (abs - deg) * 60;
    const min = Math.floor(minTotal);
    const sec = Math.round((minTotal - min) * 60);
    const degStr = String(deg).padStart(isLat ? 2 : 3, '0');
    return `${degStr}°${String(min).padStart(2, '0')}'${String(sec).padStart(2, '0')}"${sign}`;
  };

  const handleSelectSearchPlace = async (pick: { icao: string; name: string; lat: number; lon: number }) => {
    if (plannerSearchActive) {
      setPlannerSearchSelection({ lat: pick.lat, lon: pick.lon, name: pick.name, token: Date.now() });
      setPlannerSearchActive(false);
      setPlannerLayerMode(false);
      setSearchOpen(false);
      return;
    }
    setViewingAirport(pick);
    saveChosenPlace(pick);
    await handleSyncLocation(pick.lat, pick.lon);
  };

  const exitAirportView = async () => {
    setViewingAirport(null);
    saveChosenPlace(null);
    if (gpsCoords) { await handleSyncLocation(gpsCoords.lat, gpsCoords.lon); return; }
    // No position from the GPS or the network: say so instead of keeping the old place.
    placeChosen.current = false; // a GPS or IP answer still on its way may show itself
    gen.current++;
    setSearchOpen(false);
    setCoords(null);
    lastFix.current = null;
    setTelemetryData(getMockTelemetry('dron'));
    setLoadingTelemetry(false);
    setLocationFailed(true);
  };

  if (!telemetryData) return null;

  // Resolve effective location once — avoids the same fallback expression
  // spread across six call sites and prevents location-dependent components
  // from firing with lat=0,lon=0 (an ocean tile off Africa) when neither
  // GPS nor IP geo have resolved yet.
  const effectiveLat = coords?.lat ?? null;
  const effectiveLon = coords?.lon ?? null;
  const hasLocation = effectiveLat !== null && effectiveLon !== null;

  // Demo mode banner (shown when no position came from GPS or IP)
  const isDemo = !coords;

  const placeTitle = viewingAirport
    ? (viewingAirport.icao === 'MAPA' || viewingAirport.icao === 'SPOT' ? viewingAirport.name : `${viewingAirport.icao} · ${viewingAirport.name}`)
    : hasLocation
      ? (telemetryData.locationName || tr('Mi ubicación', 'My location', 'Minha localização'))
      : locationFailed ? tr('No pudimos saber dónde estás', 'Could not determine your location', 'Não conseguimos encontrar sua localização') : tr('Buscando tu ubicación…', 'Finding your location…', 'Buscando sua localização…');
  const placeCoords = viewingAirport
    ? `${toAeronautical(viewingAirport.lat, true)}  ${toAeronautical(viewingAirport.lon, false)}`
    : hasLocation
      ? `${toAeronautical(effectiveLat as number, true)}  ${toAeronautical(effectiveLon as number, false)}`
      : locationFailed ? tr('Permite la ubicación o busca tu ciudad con la lupa', 'Allow location or search your city above', 'Permita a localização ou busque sua cidade acima') : '';

  const noLocation = (
    <div className="flex-1 w-full rounded-[22px] flex flex-col items-center justify-center gap-2 p-6 text-center z-card"
      style={{ border: '1px solid var(--z-border)' }}>
      <span className="text-[15px] font-semibold" style={{ color: 'var(--z-text)' }}>
        {locationFailed ? tr('No pudimos saber dónde estás', 'Could not determine your location', 'Não conseguimos encontrar sua localização') : tr('Buscando tu ubicación…', 'Finding your location…', 'Buscando sua localização…')}
      </span>
      {locationFailed && (
        <span className="text-[13px] max-w-xs" style={{ color: 'var(--z-muted)' }}>
          {tr('Permite la ubicación en el navegador y recarga la página, o busca tu ciudad o un código OACI con la lupa de arriba.', 'Allow location in your browser and reload, or search your city or an ICAO code above.', 'Permita a localização no navegador e recarregue, ou busque sua cidade ou um código ICAO acima.')}
        </span>
      )}
    </div>
  );

  const isMapTab = activeTab === 'mapa';

  const currentSpotLocation = hasLocation && effectiveLat !== null && effectiveLon !== null
    ? { name: placeTitle, lat: effectiveLat, lon: effectiveLon }
    : null;

  const handleSelectSpot = async (spot: { name: string; lat: number; lon: number }, targetTab: 'vuelo' | 'mapa') => {
    const place = { icao: 'SPOT', name: spot.name, lat: spot.lat, lon: spot.lon };
    setViewingAirport(place);
    saveChosenPlace(place);
    setActiveTab(targetTab);
    if (targetTab === 'mapa') setShowWindy(false);
    await handleSyncLocation(spot.lat, spot.lon);
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex items-center justify-center p-0 md:p-4 font-sans theme-transition"
      style={{ backgroundColor: 'var(--z-bg)' }}>
      <main
        className={`w-full h-full relative overflow-hidden flex flex-col border-0 md:border-[8px] shadow-2xl theme-transition ${
          isMapTab
            ? 'md:w-[min(96vw,1240px)] md:h-[calc(100dvh-2rem)] md:rounded-[2rem]'
            : 'md:w-[min(94vw,920px)] md:h-[min(calc(100dvh-2rem),860px)] md:rounded-[2rem]'
        }`}
        style={{
          backgroundColor: 'var(--z-surface)',
          borderColor: 'var(--z-bg)',
          boxShadow: 'var(--z-shadow)',
        }}>

        {/* ── Unified top bar: permanent Logo + Zefyrio + Search + Menu everywhere ── */}
        {!isMapTab && (
          <header className="shrink-0 px-4 pb-2 flex flex-col gap-2 relative z-[1150]" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('inicio')}
                className="flex items-center gap-2 flex-1 min-w-0 text-left"
              >
                <img
                  src={isDark ? "/logo-dark.png" : "/logo-light.png"}
                  alt="Zefyrio"
                  className="h-7 w-auto object-contain shrink-0"
                />
                <span className="text-[19px] font-bold tracking-tight truncate" style={{ color: 'var(--z-text)' }}>Zefyrio</span>
              </button>
              {/* Desktop horizontal navigation bar */}
              <nav aria-label={tr('Navegación principal', 'Main navigation', 'Navegação principal')} className="hidden md:flex items-center gap-1 p-1 rounded-full shrink-0" style={{ background: 'var(--z-card)', border: '0.5px solid var(--z-border)' }}>
                {([
                  ['inicio', tr('Inicio', 'Home', 'Início')],
                  ['vuelo', tr('Vuelo', 'Flight', 'Voo')],
                  ['clima', tr('Clima', 'Weather', 'Clima')],
                  ['mapa', tr('Mapa', 'Map', 'Mapa')],
                  ['bitacora', tr('Bitácora', 'Logbook', 'Diário')],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className="px-3.5 h-8 rounded-full text-[12px] font-semibold transition"
                    style={{
                      background: activeTab === id ? 'var(--z-cyan)' : 'transparent',
                      color: activeTab === id ? '#ffffff' : 'var(--z-muted)',
                    }}
                  >
                    {label}
                  </button>
                ))}
                <button type="button" onClick={openFlightPlanner} aria-label={tr('Abrir planificador de vuelo', 'Open flight planner', 'Abrir planejador de voo')} aria-pressed={plannerRequest > 0}
                  className="px-3.5 h-8 rounded-full text-[12px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-cyan)]"
                  style={{ background: plannerRequest > 0 ? 'var(--z-cyan)' : 'transparent', color: plannerRequest > 0 ? '#ffffff' : 'var(--z-text)' }}>
                  {tr('Plan', 'Plan', 'Plano')}
                </button>
              </nav>
              <button type="button" onClick={openFlightPlanner} aria-label={tr('Abrir planificador de vuelo', 'Open flight planner', 'Abrir planejador de voo')} aria-pressed={plannerRequest > 0}
                className="md:hidden pointer-events-auto flex h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-cyan)]"
                style={{ background: plannerRequest > 0 ? 'var(--z-cyan)' : 'var(--z-card)', color: plannerRequest > 0 ? '#ffffff' : 'var(--z-text)', border: '1px solid var(--z-border)' }}>
                <Route size={15} />{tr('Plan', 'Plan', 'Plano')}
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="w-[38px] h-[38px] rounded-full flex items-center justify-center transition active:scale-95 shrink-0"
                style={{ background: 'var(--z-card)', border: '0.5px solid var(--z-border)' }}
                aria-label={tr('Buscar lugar', 'Search place', 'Buscar local')}
              >
                <Search className="w-[18px] h-[18px]" style={{ color: 'var(--z-text)' }} />
              </button>
              <UserMenu
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                onPlanFlight={openFlightPlanner}
                planActive={plannerRequest > 0}
                onOpenSearch={() => setSearchOpen(true)}
                showWindy={showWindy}
                onToggleWindy={() => setShowWindy((v) => !v)}
                currentLocation={currentSpotLocation}
                onSelectSpot={handleSelectSpot}
              />
            </div>

            {/* Place being shown (hidden on Inicio which has its own full-width location bar) */}
            {activeTab !== 'inicio' && (
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-4 h-4 shrink-0" style={{ color: viewingAirport ? 'var(--color-system-orange)' : 'var(--z-cyan)' }} />
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-semibold truncate leading-tight" style={{ color: 'var(--z-text)' }}>
                  {placeTitle}
                  {isLoadingTelemetry && hasLocation && <Loader2 className="inline w-3 h-3 ml-1.5 animate-spin" style={{ color: 'var(--z-muted)' }} />}
                </p>
                {placeCoords && (
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] truncate font-data" style={{ color: 'var(--z-muted)' }}>{placeCoords}</p>
                    {effectiveLat !== null && effectiveLon !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          const txt = `${effectiveLat.toFixed(5)}, ${effectiveLon.toFixed(5)}`;
                          navigator.clipboard?.writeText(txt).then(() => {
                            setCopiedCoords(true);
                            setTimeout(() => setCopiedCoords(false), 1800);
                          }).catch(() => {});
                        }}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium transition active:scale-95 shrink-0"
                        style={{ background: 'var(--z-card)', color: copiedCoords ? 'var(--color-system-green)' : 'var(--z-muted)', border: '0.5px solid var(--z-border)' }}
                        aria-label={tr('Copiar coordenadas', 'Copy coordinates', 'Copiar coordenadas')}
                        title={tr('Copiar coordenadas', 'Copy coordinates', 'Copiar coordenadas')}
                      >
                        {copiedCoords ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                        <span>{copiedCoords ? tr('Copiado', 'Copied', 'Copiado') : 'GPS'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              {!viewingAirport && hasLocation && (
                <span className="shrink-0 text-[10px] font-medium" style={{ color: 'var(--z-cyan)' }}>{tr('Mi posición', 'My location', 'Minha posição')}</span>
              )}
              {viewingAirport && (
                <button
                  type="button"
                  onClick={exitAirportView}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-medium"
                  style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '0.5px solid var(--z-border)' }}
                  title={tr('Volver a mi ubicación', 'Back to my location', 'Voltar à minha localização')}
                >
                  <X className="w-3.5 h-3.5" /> {tr('Mi ubicación', 'My location', 'Minha posição')}
                </button>
              )}
            </div>
            )}
          </header>
        )}

        {/* ── Tab content ── */}
        {isMapTab ? (
          <div className="flex-1 relative w-full h-full flex flex-col">
            {hasLocation ? (
              showWindy ? (
                /* Windy mode: place Zefyrio's compact top bar ABOVE the iframe so it never covers Windy's mobile menu */
                <div className="flex-1 w-full h-full overflow-hidden flex flex-col">
                  <div
                    className="shrink-0 px-3 pb-2 flex items-center gap-2 border-b relative z-[1150]"
                    style={{
                      paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
                      background: 'var(--z-surface)',
                      borderColor: 'var(--z-border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTab('vuelo')}
                      className="flex items-center gap-1.5 shrink-0"
                      aria-label={tr('Ir al inicio de Zefyrio', 'Go to Zefyrio home', 'Ir ao início do Zefyrio')}
                    >
                      <img
                        src={isDark ? "/logo-dark.png" : "/logo-light.png"}
                        alt="Zefyrio"
                        className="h-5 w-auto object-contain"
                      />
                      <span className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>Zefyrio</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowWindy(false)}
                      className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-semibold shrink-0"
                      style={{ background: 'var(--z-cyan)', color: '#ffffff' }}
                    >
                      <Wind className="w-3.5 h-3.5" /> {tr('Mapa', 'Map', 'Mapa')}
                    </button>

                    <div className="flex-1" />

                    <nav aria-label={tr('Navegación principal', 'Main navigation', 'Navegação principal')} className="hidden md:flex items-center gap-1 p-1 rounded-full shrink-0" style={{ background: 'var(--z-card)', border: '0.5px solid var(--z-border)' }}>
                      {([
                        ['vuelo', tr('Vuelo', 'Flight', 'Voo')],
                        ['clima', tr('Clima', 'Weather', 'Clima')],
                        ['mapa', tr('Mapa', 'Map', 'Mapa')],
                        ['bitacora', tr('Bitácora', 'Logbook', 'Diário')],
                      ] as const).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => { setShowWindy(false); setActiveTab(id); }}
                          className="px-3.5 h-8 rounded-full text-[12px] font-semibold transition"
                          style={{
                            background: activeTab === id ? 'var(--z-cyan)' : 'transparent',
                            color: activeTab === id ? '#ffffff' : 'var(--z-muted)',
                          }}
                        >
                          {label}
                        </button>
                      ))}
                      <button type="button" onClick={openFlightPlanner} aria-label={tr('Abrir planificador de vuelo', 'Open flight planner', 'Abrir planejador de voo')} aria-pressed={plannerRequest > 0}
                        className="px-3.5 h-8 rounded-full text-[12px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-cyan)]"
                        style={{ background: plannerRequest > 0 ? 'var(--z-cyan)' : 'transparent', color: plannerRequest > 0 ? '#ffffff' : 'var(--z-text)' }}>
                        {tr('Plan', 'Plan', 'Plano')}
                      </button>
                    </nav>

                    <button type="button" onClick={openFlightPlanner} aria-label={tr('Abrir planificador de vuelo', 'Open flight planner', 'Abrir planejador de voo')} aria-pressed={plannerRequest > 0}
                      className="md:hidden pointer-events-auto flex h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-cyan)]"
                      style={{ background: plannerRequest > 0 ? 'var(--z-cyan)' : 'var(--z-card)', color: plannerRequest > 0 ? '#ffffff' : 'var(--z-text)', border: '1px solid var(--z-border)' }}>
                      <Route size={15} />{tr('Plan', 'Plan', 'Plano')}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      className="w-[36px] h-[36px] rounded-full flex items-center justify-center transition active:scale-95 shrink-0"
                      style={{ background: 'var(--z-card)', border: '0.5px solid var(--z-border)' }}
                      aria-label={tr('Buscar lugar', 'Search place', 'Buscar local')}
                    >
                      <Search className="w-[16px] h-[16px]" style={{ color: 'var(--z-text)' }} />
                    </button>

                    <UserMenu
                      activeTab={activeTab}
                      onSelectTab={setActiveTab}
                onPlanFlight={openFlightPlanner}
                planActive={plannerRequest > 0}
                      onOpenSearch={() => setSearchOpen(true)}
                      showWindy={showWindy}
                      onToggleWindy={() => setShowWindy((v) => !v)}
                      currentLocation={currentSpotLocation}
                      onSelectSpot={handleSelectSpot}
                    />
                  </div>
                  <div className="flex-1 relative overflow-hidden">
                    <WindyView lat={effectiveLat as number} lon={effectiveLon as number} />
                  </div>
                </div>
              ) : (
                <div className="flex-1 w-full h-full overflow-hidden relative">
                  <InteractiveMapView
                    initialLat={effectiveLat as number}
                    initialLon={effectiveLon as number}
                    drone={activeDrone}
                    plannerRequest={plannerRequest}
                    onPlannerClose={closeFlightPlanner}
                    onOpenPlannerSearch={() => { setPlannerSearchActive(true); setSearchOpen(true); }}
                    plannerSearchSelection={plannerSearchSelection}
                    plannerLayerMode={plannerLayerMode}
                    onPlannerLayerModeChange={setPlannerLayerMode}
                  />
                  {/* Permanent unified top header floating cleanly over the aeronautical map */}
                  <div
                    className="absolute inset-x-3 z-[1150] flex items-center gap-2 pointer-events-none"
                    style={{ top: 'max(0.75rem, env(safe-area-inset-top))' }}
                  >
                    <button
                      type="button"
                      onClick={openFlightPlanner}
                      className="pointer-events-auto md:hidden flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-cyan)]"
                      style={{ background: plannerRequest > 0 ? 'var(--z-cyan)' : 'var(--z-card)', border: '1px solid var(--z-border)', color: plannerRequest > 0 ? '#ffffff' : 'var(--z-text)' }}
                      aria-label={tr('Abrir planificador de vuelo', 'Open flight planner', 'Abrir planejador de voo')}
                      aria-pressed={plannerRequest > 0}
                    >
                      <Route size={15} />{tr('Plan', 'Plan', 'Plano')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('inicio')}
                      className="pointer-events-auto flex items-center gap-2 px-3 h-[42px] rounded-full shadow-lg shrink-0"
                      style={{
                        background: 'var(--z-nav-bg)',
                        border: '0.5px solid var(--z-border)',
                        backdropFilter: 'var(--z-glass-blur)',
                      }}
                      aria-label={tr('Ir al inicio de Zefyrio', 'Go to Zefyrio home', 'Ir ao início do Zefyrio')}
                    >
                      <img
                        src={isDark ? "/logo-dark.png" : "/logo-light.png"}
                        alt="Zefyrio"
                        className="h-5 w-auto object-contain"
                      />
                      <span className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>Zefyrio</span>
                    </button>

                    <div className="flex-1" />

                    <nav
                      aria-label={tr('Navegación principal', 'Main navigation', 'Navegação principal')}
                      className="pointer-events-auto hidden md:flex items-center gap-1 p-1 rounded-full shadow-lg shrink-0"
                      style={{
                        background: 'var(--z-nav-bg)',
                        border: '0.5px solid var(--z-border)',
                        backdropFilter: 'var(--z-glass-blur)',
                      }}
                    >
                      {([
                        ['inicio', tr('Inicio', 'Home', 'Início')],
                        ['vuelo', tr('Vuelo', 'Flight', 'Voo')],
                        ['clima', tr('Clima', 'Weather', 'Clima')],
                        ['mapa', tr('Mapa', 'Map', 'Mapa')],
                        ['bitacora', tr('Bitácora', 'Logbook', 'Diário')],
                      ] as const).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveTab(id)}
                          className="px-3.5 h-8 rounded-full text-[12px] font-semibold transition"
                          style={{
                            background: activeTab === id ? 'var(--z-cyan)' : 'transparent',
                            color: activeTab === id ? '#ffffff' : 'var(--z-text)',
                          }}
                        >
                          {label}
                        </button>
                      ))}
                      <button type="button" onClick={openFlightPlanner} aria-label={tr('Abrir planificador de vuelo', 'Open flight planner', 'Abrir planejador de voo')} aria-pressed={plannerRequest > 0}
                        className="px-3.5 h-8 rounded-full text-[12px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-cyan)]"
                        style={{ background: plannerRequest > 0 ? 'var(--z-cyan)' : 'transparent', color: plannerRequest > 0 ? '#ffffff' : 'var(--z-text)' }}>
                        {tr('Plan', 'Plan', 'Plano')}
                      </button>
                    </nav>

                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      className="pointer-events-auto w-[38px] h-[38px] rounded-full flex items-center justify-center shadow-lg transition active:scale-95 shrink-0"
                      style={{
                        background: 'var(--z-nav-bg)',
                        border: '0.5px solid var(--z-border)',
                        backdropFilter: 'var(--z-glass-blur)',
                      }}
                      aria-label={tr('Buscar lugar', 'Search place', 'Buscar local')}
                    >
                      <Search className="w-[17px] h-[17px]" style={{ color: 'var(--z-text)' }} />
                    </button>

                    <div className="pointer-events-auto">
                      <UserMenu
                        activeTab={activeTab}
                        onSelectTab={setActiveTab}
                onPlanFlight={openFlightPlanner}
                planActive={plannerRequest > 0}
                        onOpenSearch={() => setSearchOpen(true)}
                        showWindy={showWindy}
                        onToggleWindy={() => setShowWindy((v) => !v)}
                        currentLocation={currentSpotLocation}
                        onSelectSpot={handleSelectSpot}
                      />
                    </div>
                  </div>

                  {/* Compact secondary map strip: active location + Wind toggle */}
                  <div
                    className="absolute left-3 right-16 z-[1050] flex items-center gap-1.5 pointer-events-none"
                    style={{ top: 'max(4.5rem, calc(env(safe-area-inset-top) + 3.75rem))' }}
                  >
                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      className="pointer-events-auto flex items-center gap-1.5 px-3 h-9 rounded-full text-[12px] font-medium shadow-md min-w-0 max-w-[60%]"
                      style={{
                        background: 'var(--z-nav-bg)',
                        color: 'var(--z-text)',
                        border: '0.5px solid var(--z-border)',
                        backdropFilter: 'var(--z-glass-blur)',
                      }}
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: viewingAirport ? 'var(--color-system-orange)' : 'var(--z-cyan)' }} />
                      <span className="truncate">{placeTitle}</span>
                    </button>
                    {viewingAirport && (
                      <button
                        type="button"
                        onClick={exitAirportView}
                        className="pointer-events-auto flex items-center gap-1 px-2.5 h-9 rounded-full text-[11px] font-semibold shadow-md shrink-0"
                        style={{
                          background: 'var(--z-nav-bg)',
                          color: 'var(--color-system-orange)',
                          border: '0.5px solid var(--z-border)',
                          backdropFilter: 'var(--z-glass-blur)',
                        }}
                        title={tr('Volver a mi GPS', 'Back to my GPS', 'Voltar ao meu GPS')}
                      >
                        <X className="w-3 h-3" /> GPS
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowWindy(true)}
                      className="pointer-events-auto flex items-center gap-1.5 px-3 h-9 rounded-full text-[12px] font-medium shadow-md shrink-0"
                      style={{
                        background: 'var(--z-nav-bg)',
                        color: 'var(--z-text)',
                        border: '0.5px solid var(--z-border)',
                        backdropFilter: 'var(--z-glass-blur)',
                      }}
                    >
                      <Wind className="w-3.5 h-3.5" /> {tr('Viento', 'Wind', 'Vento')}
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div className="flex-1 p-4 pb-6 flex flex-col">{noLocation}</div>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-6 flex flex-col gap-3 relative z-10">

            {/* Demo mode banner: no position from GPS or IP */}
            {activeTab === 'vuelo' && isDemo && (
              <div className="rounded-[16px] px-3 py-2.5 flex items-center gap-2 shrink-0"
                style={{ background: 'var(--z-card)', border: '0.5px solid var(--z-border)' }}>
                <span className="text-[12px] font-medium" style={{ color: 'var(--color-system-orange)' }}>
                  {tr('⚠️ Modo Demo — Sin señal GPS', '⚠️ Demo Mode — No GPS fix', '⚠️ Modo Demo — Sem sinal GPS')}
                </span>
              </div>
            )}

            {activeTab === 'inicio' && (
              <InicioHome
                data={telemetryData}
                lat={effectiveLat}
                lon={effectiveLon}
                locationLabel={placeTitle}
                onOpenLocationSearch={() => setSearchOpen(true)}
                onNavigate={(nextTab) => {
                  if (nextTab !== 'mapa') setShowWindy(false);
                  setActiveTab(nextTab);
                }}
              />
            )}

            {activeTab === 'vuelo' && (
              <FlightHome
                data={telemetryData}
                lat={effectiveLat}
                lon={effectiveLon}
                profileLabel={profileLabel}
                online={!isOfflineMode}
                onRefresh={refreshPlace}
              />
            )}

            {activeTab === 'clima' && (
              <>
                <Segmented
                  options={[
                    { id: 'horas', label: tr('Próximas horas', 'Hourly', 'Próximas horas') },
                    { id: 'dias', label: tr('8 días', '8 days', '8 dias') },
                    { id: 'viento', label: tr('Viento y Kp', 'Wind & Kp', 'Vento e Kp') },
                  ]}
                  value={climaView}
                  onChange={setClimaView}
                />
                {!hasLocation ? noLocation : (
                  <div key={climaView} className="flex flex-col gap-4 animate-in fade-in duration-300">
                    {climaView === 'horas' && (
                      <>
                        <ForecastCards key={`${effectiveLat},${effectiveLon}`} lat={effectiveLat as number} lon={effectiveLon as number} />
                        <BestHours lat={effectiveLat as number} lon={effectiveLon as number} droneName={activeDrone ? (activeDrone.nickname || activeDrone.model) : null} />
                      </>
                    )}
                    {climaView === 'dias' && (
                      <ForecastBar8Day
                        key={`${effectiveLat},${effectiveLon}`}
                        lat={effectiveLat as number}
                        lon={effectiveLon as number}
                        locationName={viewingAirport ? viewingAirport.name : (telemetryData.locationName || tr('Mi ubicación', 'My location', 'Minha localização'))}
                      />
                    )}
                    {climaView === 'viento' && (
                      <div className="flex flex-col gap-4 flex-1">
                        <WindForecastTable />
                        {telemetryData.kpForecast && !telemetryData.isSample && (
                          <KpTimelineScrubber kpForecast={telemetryData.kpForecast} />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {activeTab === 'bitacora' && (
              <>
                <Segmented
                  options={[
                    { id: 'vuelos', label: tr('Vuelos', 'Flights', 'Voos') },
                    { id: 'mapa', label: tr('Mapa', 'Map', 'Mapa') },
                    { id: 'stats', label: tr('Totales', 'Totals', 'Totais') },
                  ]}
                  value={logView}
                  onChange={setLogView}
                />
                <div key={logView} className="flex flex-col gap-4 animate-in fade-in duration-300">
                  {logView === 'vuelos' && (
                    <FlightLog focusId={focusFlightId} onFocusDone={() => setFocusFlightId(null)} />
                  )}
                  {logView === 'mapa' && (
                    <FlightsMapView
                      currentLat={effectiveLat}
                      currentLon={effectiveLon}
                      onOpenFlight={(id) => { setFocusFlightId(id); setLogView('vuelos'); }}
                    />
                  )}
                  {logView === 'stats' && <FlightAnalytics />}
                </div>
              </>
            )}
          </div>
        )}

        {/* Portal target for sheets — above Leaflet controls and top bar */}
        <div id="phone-modal-root" className="absolute inset-0 pointer-events-none z-[1400]" />

        {/* Search a place: Meteoblue-style live list with flag, region, elevation & coords */}
        <LocationSearchSheet
          open={searchOpen}
          onClose={() => { setSearchOpen(false); setPlannerSearchActive(false); }}
          hasCustomLocation={!!viewingAirport}
          onSelect={handleSelectSearchPlace}
          onReturnToMyLocation={exitAirportView}
        />
        <Toaster />
      </main>
    </div>
  );
}

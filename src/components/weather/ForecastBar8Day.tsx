"use client";
import { useState, useEffect, useCallback } from 'react';
import { Cloud, CloudSun, Sun, CloudRain, CloudDrizzle, CloudFog, CloudSnow, CloudLightning, HelpCircle, RefreshCw } from 'lucide-react';
import { fetchWithTimeout } from '@/lib/api/fetchWithTimeout';
import { openMeteoDailyUrl, parseOpenMeteoDaily, type DailyResult, type SkyKind } from '@/lib/weather/daily';
import { kt } from '@/lib/units';

const ICONS: Record<SkyKind, { Icon: typeof Sun; color: string; label: string }> = {
  clear:   { Icon: Sun,            color: 'var(--color-system-orange)', label: 'Despejado' },
  partly:  { Icon: CloudSun,       color: '#fbbf24',                    label: 'Parcialmente nublado' },
  cloudy:  { Icon: Cloud,          color: '#94a3b8',                    label: 'Nublado' },
  fog:     { Icon: CloudFog,       color: '#94a3b8',                    label: 'Niebla' },
  drizzle: { Icon: CloudDrizzle,   color: '#60a5fa',                    label: 'Llovizna' },
  rain:    { Icon: CloudRain,      color: 'var(--color-system-blue)',   label: 'Lluvia' },
  snow:    { Icon: CloudSnow,      color: '#e2e8f0',                    label: 'Nieve' },
  storm:   { Icon: CloudLightning, color: '#a855f7',                    label: 'Tormenta eléctrica' },
};

// Same gust limits as the GO/NO-GO engine (kept in km/h; shown in knots).
const gustColor = (g: number) => (g > 30 ? 'var(--color-system-red)' : g > 22 ? 'var(--color-system-orange)' : 'var(--z-muted)');

// Last good 8-day forecast on this device, used (with its age) when no
// source answers. Up to 12 hours old and ~15 km away; past days are dropped.
const KEY = 'zefyrio:lastDaily:v1';
type Loaded = DailyResult & { savedAgeMin: number | null };

function saveDaily(lat: number, lon: number, res: DailyResult) {
  try { localStorage.setItem(KEY, JSON.stringify({ lat, lon, at: Date.now(), res })); } catch { /* storage blocked */ }
}
function savedDaily(lat: number, lon: number): Loaded | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { lat: number; lon: number; at: number; res: DailyResult } | null;
    if (!s?.res?.days?.length) return null;
    const ageMin = Math.round((Date.now() - s.at) / 60000);
    if (ageMin > 12 * 60 || Math.abs(s.lat - lat) > 0.14 || Math.abs(s.lon - lon) > 0.14) return null;
    const today = new Date().toISOString().slice(0, 10);
    const days = s.res.days.filter(d => d.date >= today);
    return days.length ? { source: s.res.source, days, savedAgeMin: ageMin } : null;
  } catch {
    return null;
  }
}

// Browser first (fast, no server cost); the server route has the backup
// source; then the last saved forecast.
async function loadDaily(lat: number, lon: number): Promise<Loaded | null> {
  const live = await loadLive(lat, lon);
  if (live) {
    saveDaily(lat, lon, live);
    return { ...live, savedAgeMin: null };
  }
  return savedDaily(lat, lon);
}

async function loadLive(lat: number, lon: number): Promise<DailyResult | null> {
  try {
    const r = await fetchWithTimeout(openMeteoDailyUrl(lat, lon), {}, 6000);
    if (r.ok) {
      const res = parseOpenMeteoDaily(await r.json());
      if (res) return res;
    }
  } catch { /* try the server */ }
  try {
    const r = await fetchWithTimeout(`/api/forecast/daily?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`, {}, 14000);
    if (r.ok) {
      const d = await r.json() as { source: DailyResult['source'] | null; days: DailyResult['days'] };
      if (d.source && d.days?.length) return { source: d.source, days: d.days };
    }
  } catch { /* no source answered */ }
  return null;
}

export default function ForecastBar8Day({ lat, lon, locationName }: { lat: number, lon: number, locationName?: string }) {
  const [result, setResult] = useState<Loaded | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const fetchForecast = useCallback(async () => {
    // 0 is a valid coordinate; only reject non-numbers.
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    setIsLoading(true);
    const res = await loadDaily(lat, lon);
    setResult(res);
    setFailed(res === null);
    setIsLoading(false);
  }, [lat, lon]);

  useEffect(() => {
    let cancelled = false;
    loadDaily(lat, lon).then((res) => {
      if (cancelled) return;
      setResult(res);
      setFailed(res === null);
      setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, [lat, lon]);

  const days = result?.days ?? [];

  return (
    <div className="w-full flex flex-col gap-2 relative">
      <div className="flex justify-between items-center px-1">
        <span className="text-[10px] font-bold tracking-tight text-[var(--z-text)] uppercase opacity-80">
          Pronóstico {days.length ? `${days.length} días` : ''} {locationName ? `· ${locationName}` : ''}
        </span>
        <button
          onClick={fetchForecast}
          disabled={isLoading}
          className="p-1 rounded-md hover:bg-white/5 transition-colors disabled:opacity-50"
          title="Actualizar pronóstico"
        >
          <RefreshCw className={`w-3 h-3 text-slate-400 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {failed && !isLoading && (
        <p className="text-[10px] px-1" style={{ color: 'var(--z-muted)' }}>
          No pude cargar el pronóstico (Open-Meteo y MET Norway sin respuesta). Toca actualizar en unos minutos.
        </p>
      )}

      {isLoading && !days.length && (
        <div className="h-20 rounded-xl animate-pulse" style={{ background: 'var(--z-surface)' }} />
      )}

      {days.length > 0 && (
        <div className="flex justify-between w-full gap-0.5">
          {days.map((day, i) => {
            const date = new Date(day.date + 'T12:00:00Z'); // midday avoids time zone shifts
            const icon = day.kind ? ICONS[day.kind] : null;
            const Icon = icon?.Icon ?? HelpCircle;
            return (
              <div key={day.date} className={`flex flex-col items-center justify-center gap-1 py-2 px-0.5 rounded-xl flex-1 ${i === 0 ? 'bg-[var(--z-bg)] border border-[var(--z-border)] shadow-sm' : ''}`}>
                <span className="text-[9px] font-bold tracking-tighter capitalize text-[var(--z-text)]">
                  {i === 0 ? 'Hoy' : date.toLocaleDateString('es-ES', { weekday: 'short', timeZone: 'UTC' })}
                </span>
                <span title={icon?.label ?? 'Cielo no indicado por la fuente'} className="py-0.5 flex items-center justify-center">
                  <Icon className="w-5 h-5" style={{ color: icon?.color ?? 'var(--z-muted)' }} />
                </span>
                <div className="flex flex-col items-center leading-tight">
                  <span className="text-[11px] font-black text-[var(--z-text)]">{day.max === null ? '—' : `${Math.round(day.max)}°`}</span>
                  <span className="text-[9px] font-medium text-[var(--z-muted)]">{day.min === null ? '—' : `${Math.round(day.min)}°`}</span>
                </div>
                <span
                  className="text-[8px] font-data"
                  title="Ráfaga máxima del día (nudos)"
                  style={{ color: day.gustMaxKmh === null ? 'var(--z-muted)' : gustColor(day.gustMaxKmh) }}
                >
                  {day.gustMaxKmh === null ? '—' : kt(day.gustMaxKmh)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {result && (
        <p className="text-[8px] px-1" style={{ color: 'var(--z-muted)' }}>
          Última fila: ráfaga máxima del día en nudos · Fuente: {result.source}{result.savedAgeMin !== null && ` · guardado hace ${result.savedAgeMin < 60 ? `${result.savedAgeMin} min` : `${Math.floor(result.savedAgeMin / 60)} h`} (sin conexión ahora)`}
          {result.source === 'MET Norway' ? ' (días según la hora solar del lugar)' : ''}
        </p>
      )}
    </div>
  );
}

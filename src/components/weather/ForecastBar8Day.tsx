"use client";
// ForecastBar8Day — Full-page Apple Weather style 8-day drone outlook.

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Cloud, CloudSun, Sun, CloudRain, CloudDrizzle, CloudFog, CloudSnow,
  CloudLightning, HelpCircle, RefreshCw, Wind, Droplets, ChevronDown,
} from 'lucide-react';
import { fetchWithTimeout } from '@/lib/api/fetchWithTimeout';
import { openMeteoDailyUrl, parseOpenMeteoDaily, type DailyResult, type DayForecast, type SkyKind } from '@/lib/weather/daily';
import { kt } from '@/lib/units';
import { useTranslation } from '@/lib/i18n/useTranslation';

const ICONS: Record<SkyKind, { Icon: typeof Sun; color: string; es: string; en: string; pt: string }> = {
  clear:   { Icon: Sun,            color: 'var(--color-system-orange)', es: 'Despejado',            en: 'Clear sky',       pt: 'Céu limpo' },
  partly:  { Icon: CloudSun,       color: '#fbbf24',                    es: 'Parcialmente nublado', en: 'Partly cloudy',   pt: 'Parcialmente nublado' },
  cloudy:  { Icon: Cloud,          color: '#94a3b8',                    es: 'Nublado',              en: 'Cloudy',          pt: 'Nublado' },
  fog:     { Icon: CloudFog,       color: '#94a3b8',                    es: 'Niebla',               en: 'Fog',             pt: 'Neblina' },
  drizzle: { Icon: CloudDrizzle,   color: '#60a5fa',                    es: 'Llovizna',             en: 'Drizzle',         pt: 'Garoa' },
  rain:    { Icon: CloudRain,      color: 'var(--color-system-blue)',   es: 'Lluvia',               en: 'Rain',            pt: 'Chuva' },
  snow:    { Icon: CloudSnow,      color: '#e2e8f0',                    es: 'Nieve',                en: 'Snow',            pt: 'Neve' },
  storm:   { Icon: CloudLightning, color: '#a855f7',                    es: 'Tormenta eléctrica',   en: 'Thunderstorm',    pt: 'Tempestade' },
};

type TrFn = (es: string, en: string, pt?: string) => string;

function dayVerdict(day: DayForecast, tr: TrFn): { label: string; color: string; tip: string; score: number } {
  const rain = day.precipMm ?? 0;
  const gust = day.gustMaxKmh ?? 0;
  if (day.kind === 'storm' || rain >= 4 || gust > 30) {
    return {
      label: tr('No ideal', 'Not ideal', 'Não ideal'),
      color: 'var(--color-system-red)',
      tip: day.kind === 'storm'
        ? tr('Riesgo de tormenta eléctrica.', 'Thunderstorm risk.', 'Risco de tempestade.')
        : rain >= 4
          ? tr('Lluvia significativa prevista.', 'Significant rain expected.', 'Chuva significativa prevista.')
          : tr('Ráfagas fuertes por encima del límite seguro.', 'Strong gusts above safe limit.', 'Rajadas fortes acima do limite seguro.'),
      score: 0,
    };
  }
  if (rain > 0.4 || gust > 22 || day.kind === 'fog') {
    return {
      label: tr('Precaución', 'Caution', 'Atenção'),
      color: 'var(--color-system-orange)',
      tip: rain > 0.4
        ? tr('Posibles lluvias o chubascos; busca ventanas secas.', 'Possible showers; look for dry windows.', 'Possíveis pancadas de chuva; busque janelas secas.')
        : tr('Ráfagas moderadas; conviene volar temprano en la mañana.', 'Moderate gusts; best to fly early morning.', 'Rajadas moderadas; prefira voar cedo pela manhã.'),
      score: 1,
    };
  }
  return {
    label: tr('Apto', 'Good', 'Apto'),
    color: 'var(--color-system-green)',
    tip: tr('Buenas condiciones generales para planificar vuelos con dron.', 'Good overall conditions to plan drone flights.', 'Boas condições gerais para planejar voos de drone.'),
    score: 2,
  };
}

const KEY = 'zefyrio:lastDaily:v1';
type Loaded = DailyResult & { savedAgeMin: number | null };

function saveDaily(lat: number, lon: number, res: DailyResult) {
  try { localStorage.setItem(KEY, JSON.stringify({ lat, lon, at: Date.now(), res })); } catch {}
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

async function loadLive(lat: number, lon: number): Promise<DailyResult | null> {
  try {
    const r = await fetchWithTimeout(openMeteoDailyUrl(lat, lon), {}, 6000);
    if (r.ok) {
      const res = parseOpenMeteoDaily(await r.json());
      if (res) return res;
    }
  } catch {}
  try {
    const r = await fetchWithTimeout(`/api/forecast/daily?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`, {}, 14000);
    if (r.ok) {
      const d = await r.json() as { source: DailyResult['source'] | null; days: DailyResult['days'] };
      if (d.source && d.days?.length) return { source: d.source, days: d.days };
    }
  } catch {}
  return null;
}

async function loadDaily(lat: number, lon: number): Promise<Loaded | null> {
  const live = await loadLive(lat, lon);
  if (live) {
    saveDaily(lat, lon, live);
    return { ...live, savedAgeMin: null };
  }
  return savedDaily(lat, lon);
}

export default function ForecastBar8Day({ lat, lon, locationName }: { lat: number; lon: number; locationName?: string }) {
  const { tr, locale } = useTranslation();
  const dateLocale = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es-ES';
  const [result, setResult] = useState<Loaded | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const fetchForecast = useCallback(async () => {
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

  const summary = useMemo(() => {
    if (!days.length) return null;
    const mins = days.map((d) => d.min).filter((v): v is number => v !== null);
    const maxs = days.map((d) => d.max).filter((v): v is number => v !== null);
    const weekMin = mins.length ? Math.min(...mins) : 0;
    const weekMax = maxs.length ? Math.max(...maxs) : 30;
    const goDays = days.filter((d) => dayVerdict(d, tr).score === 2).length;
    const bestDay = [...days].sort((a, b) => {
      const sa = dayVerdict(a, tr).score;
      const sb = dayVerdict(b, tr).score;
      if (sb !== sa) return sb - sa;
      return (a.gustMaxKmh ?? 99) - (b.gustMaxKmh ?? 99);
    })[0];
    return { weekMin, weekMax, range: Math.max(1, weekMax - weekMin), goDays, bestDay };
  }, [days, tr]);

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Apple-style Weekly Summary Card */}
      <section
        className="rounded-[24px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
              {tr(`Pronóstico de ${days.length || 8} días`, `${days.length || 8}-day forecast`, `Previsão de ${days.length || 8} dias`)}
            </p>
            <h3 className="text-[18px] font-bold tracking-tight truncate mt-0.5" style={{ color: 'var(--z-text)' }}>
              {locationName || tr('Mi ubicación', 'My location', 'Minha localização')}
            </h3>
          </div>
          <button
            type="button"
            onClick={fetchForecast}
            disabled={isLoading}
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition active:scale-95 disabled:opacity-50"
            style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}
            title={tr('Actualizar pronóstico', 'Refresh forecast', 'Atualizar previsão')}
            aria-label={tr('Actualizar pronóstico', 'Refresh forecast', 'Atualizar previsão')}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} style={{ color: 'var(--z-cyan)' }} />
          </button>
        </div>

        {summary && (
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
              <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Días aptos', 'Good days', 'Dias aptos')}</span>
              <span className="text-[16px] font-bold tabular-nums" style={{ color: summary.goDays === 0 ? 'var(--color-system-red)' : summary.goDays * 2 < days.length ? 'var(--color-system-orange)' : 'var(--color-system-green)' }}>
                {summary.goDays} / {days.length}
              </span>
            </div>
            <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
              <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Rango temp.', 'Temp. range', 'Faixa temp.')}</span>
              <span className="text-[15px] font-bold tabular-nums" style={{ color: 'var(--z-text)' }}>
                {Math.round(summary.weekMin)}° – {Math.round(summary.weekMax)}°
              </span>
            </div>
            <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
              <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Mejor día', 'Best day', 'Melhor dia')}</span>
              <span className="text-[14px] font-bold capitalize truncate block" style={{ color: 'var(--z-cyan)' }}>
                {summary.bestDay.date === days[0]?.date
                  ? tr('Hoy', 'Today', 'Hoje')
                  : new Date(summary.bestDay.date + 'T12:00:00Z').toLocaleDateString(dateLocale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' })}
              </span>
            </div>
          </div>
        )}
      </section>

      {failed && !isLoading && (
        <div className="rounded-[20px] p-4 text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          {tr('No se pudo cargar el pronóstico de 8 días ahora. Toca el botón de actualizar en unos minutos.', 'Could not load the 8-day forecast right now. Tap refresh in a few minutes.', 'Não foi possível carregar a previsão de 8 dias agora. Toque em atualizar em alguns minutos.')}
        </div>
      )}

      {isLoading && !days.length && (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-[12px] px-1" style={{ color: 'var(--z-muted)' }}>{tr('Cargando pronóstico…', 'Loading forecast…', 'Carregando previsão…')}</p>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[64px] rounded-[20px] animate-pulse" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }} />
          ))}
        </div>
      )}

      {/* Full 8-day interactive vertical cards */}
      {days.length > 0 && summary && (
        <section className="rounded-[24px] overflow-hidden" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}>
          {days.map((day, i) => {
            const date = new Date(day.date + 'T12:00:00Z');
            const icon = day.kind ? ICONS[day.kind] : null;
            const Icon = icon?.Icon ?? HelpCircle;
            const verdict = dayVerdict(day, tr);
            const open = expandedDate === day.date;
            const leftPct = day.min !== null ? Math.round(((day.min - summary.weekMin) / summary.range) * 100) : 0;
            const widthPct = day.min !== null && day.max !== null
              ? Math.max(12, Math.round(((day.max - day.min) / summary.range) * 100))
              : 100;

            return (
              <div key={day.date} style={{ borderTop: i === 0 ? 'none' : '1px solid var(--z-border)' }}>
                <button
                  type="button"
                  onClick={() => setExpandedDate(open ? null : day.date)}
                  className="w-full px-4 py-3.5 flex items-center gap-2.5 text-left transition active:bg-white/5"
                >
                  <div className="w-[74px] shrink-0">
                    <p className="text-[14px] font-bold capitalize leading-tight" style={{ color: i === 0 ? 'var(--z-cyan)' : 'var(--z-text)' }}>
                      {i === 0 ? tr('Hoy', 'Today', 'Hoje') : date.toLocaleDateString(dateLocale, { weekday: 'short', timeZone: 'UTC' })}
                    </p>
                    <p className="text-[10px] capitalize" style={{ color: 'var(--z-muted)' }}>
                      {date.toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', timeZone: 'UTC' })}
                    </p>
                  </div>

                  <div className="w-8 flex flex-col items-center shrink-0">
                    <Icon className="w-5 h-5" style={{ color: icon?.color ?? 'var(--z-muted)' }} />
                    {day.precipMm != null && day.precipMm > 0.2 && (
                      <span className="text-[9px] font-data font-semibold" style={{ color: '#3b82f6' }}>
                        {day.precipMm.toFixed(0)}mm
                      </span>
                    )}
                  </div>

                  {/* Apple-style temperature range bar */}
                  <div className="flex-1 flex items-center gap-2 min-w-0">
                    <span className="text-[12px] font-data w-7 text-right shrink-0" style={{ color: 'var(--z-muted)' }}>
                      {day.min === null ? '—' : `${Math.round(day.min)}°`}
                    </span>
                    <div className="flex-1 h-1.5 rounded-full relative overflow-hidden" style={{ background: 'var(--z-surface)' }}>
                      <div
                        className="absolute top-0 bottom-0 rounded-full"
                        style={{
                          left: `${leftPct}%`,
                          width: `${Math.min(100 - leftPct, widthPct)}%`,
                          background: 'linear-gradient(90deg, #38bdf8 0%, #34c759 45%, #ff9500 100%)',
                        }}
                      />
                    </div>
                    <span className="text-[13px] font-bold font-data w-7 shrink-0" style={{ color: 'var(--z-text)' }}>
                      {day.max === null ? '—' : `${Math.round(day.max)}°`}
                    </span>
                  </div>

                  {/* Flight suitability pill */}
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                    style={{ background: `${verdict.color}1c`, color: verdict.color }}
                  >
                    {day.gustMaxKmh !== null ? `${kt(day.gustMaxKmh)} kt` : verdict.label}
                  </span>

                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                    style={{ color: 'var(--z-muted)' }}
                  />
                </button>

                {open && (
                  <div className="px-4 pb-4 pt-1 flex flex-col gap-2.5 animate-in fade-in duration-150" style={{ background: 'var(--z-surface)' }}>
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold" style={{ color: 'var(--z-text)' }}>{icon ? tr(icon.es, icon.en, icon.pt) : tr('Pronóstico diario', 'Daily forecast', 'Previsão diária')}</span>
                      <span className="font-bold" style={{ color: verdict.color }}>{verdict.label}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl p-2 text-center" style={{ background: 'var(--z-card)' }}>
                        <span className="text-[10px] flex items-center justify-center gap-1" style={{ color: 'var(--z-muted)' }}>
                          <Wind className="w-3 h-3" /> {tr('Viento máx.', 'Max wind', 'Vento máx.')}
                        </span>
                        <span className="text-[14px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
                          {day.windMaxKmh !== null ? `${kt(day.windMaxKmh)} kt` : '—'}
                        </span>
                      </div>
                      <div className="rounded-xl p-2 text-center" style={{ background: 'var(--z-card)' }}>
                        <span className="text-[10px] flex items-center justify-center gap-1" style={{ color: 'var(--z-muted)' }}>
                          <Wind className="w-3 h-3" /> {tr('Ráfagas', 'Gusts', 'Rajadas')}
                        </span>
                        <span className="text-[14px] font-bold font-data" style={{ color: verdict.color }}>
                          {day.gustMaxKmh !== null ? `${kt(day.gustMaxKmh)} kt` : '—'}
                        </span>
                      </div>
                      <div className="rounded-xl p-2 text-center" style={{ background: 'var(--z-card)' }}>
                        <span className="text-[10px] flex items-center justify-center gap-1" style={{ color: 'var(--z-muted)' }}>
                          <Droplets className="w-3 h-3" /> {tr('Lluvia', 'Rain', 'Chuva')}
                        </span>
                        <span className="text-[14px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
                          {day.precipMm !== null ? `${day.precipMm.toFixed(1)} mm` : '—'}
                        </span>
                      </div>
                    </div>
                    <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>{verdict.tip}</p>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {result?.savedAgeMin != null && (
        <p className="text-[11px] text-center" style={{ color: 'var(--color-system-orange)' }}>
          {tr(
            `Pronóstico guardado hace ${result.savedAgeMin < 60 ? `${result.savedAgeMin} min` : `${Math.floor(result.savedAgeMin / 60)} h`} (sin conexión ahora)`,
            `Saved forecast from ${result.savedAgeMin < 60 ? `${result.savedAgeMin} min` : `${Math.floor(result.savedAgeMin / 60)} h`} ago (offline)`,
            `Previsão salva há ${result.savedAgeMin < 60 ? `${result.savedAgeMin} min` : `${Math.floor(result.savedAgeMin / 60)} h`} (sem conexão)`
          )}
        </p>
      )}
    </div>
  );
}

"use client";
// ForecastCards — Interactive hourly outlook cards for drones.
// Tapping any of the 6 cards opens a full-screen Apple-style hourly breakdown.

import { useEffect, useMemo, useState } from "react";
import { Wind, Sun, Droplets, Eye, CloudRain, Thermometer, ChevronRight, type LucideIcon } from "lucide-react";
import type { ForecastResponse, HourlyForecast } from "@/app/api/forecast/route";
import { kt } from '@/lib/units';
import { zoneLabel } from '@/lib/placeTime';
import { usePlaceClock } from '@/lib/usePlaceClock';
import Sheet from '@/components/ui/Sheet';
import { useTranslation, type Locale } from '@/lib/i18n/useTranslation';

export type ForecastMetric = "wind" | "precipitation" | "visibility" | "uv" | "humidity" | "temperature";

type TrFn = (es: string, en: string, pt: string) => string;
const makeTr = (locale: Locale): TrFn => (es, en, pt) => (locale === 'en' ? en : locale === 'pt' ? pt : es);

interface MetricConfig {
  label: (L: TrFn) => string;
  subtitle: (L: TrFn) => string;
  unit: string;
  Icon: LucideIcon;
  accent: string;
  pick: (h: HourlyForecast) => number | null;
  tier: (v: number) => "ok" | "warn" | "crit";
  tip: (v: number, L: TrFn) => string;
  format?: (v: number) => string;
}

const TIER_COLOR: Record<"ok" | "warn" | "crit", string> = {
  ok:   "var(--color-system-green)",
  warn: "var(--color-system-orange)",
  crit: "var(--color-system-red)",
};

function tierLabel(tier: "ok" | "warn" | "crit", L: TrFn): string {
  if (tier === "ok") return L("Óptimo", "Optimal", "Ótimo");
  if (tier === "warn") return L("Precaución", "Caution", "Atenção");
  return L("Alto riesgo", "High risk", "Alto risco");
}

const METRIC: Record<ForecastMetric, MetricConfig> = {
  wind: {
    label: (L) => L("Viento por horas", "Hourly Wind", "Vento por hora"),
    subtitle: (L) => L("Velocidad prevista en superficie (nudos)", "Forecast surface wind speed (knots)", "Velocidade prevista na superfície (nós)"),
    unit: "kt",
    Icon: Wind,
    accent: "var(--color-system-blue)",
    pick: (h) => h.windSpeed,
    tier: (v) => (v >= 25 ? "crit" : v >= 15 ? "warn" : "ok"),
    tip: (v, L) =>
      v >= 25 ? L("Vientos críticos — no despegar", "Critical winds — do not take off", "Ventos críticos — não decole")
      : v >= 15 ? L("Viento marginal — extrema precaución", "Marginal wind — exercise caution", "Vento moderado — redobre a atenção")
      : L("Viento estable para drones", "Stable wind for drones", "Vento estável para drones"),
    format: (v) => String(kt(v)),
  },
  precipitation: {
    label: (L) => L("Lluvia por hora", "Hourly Rain", "Chuva por hora"),
    subtitle: (L) => L("Precipitación acumulada por hora (mm)", "Hourly accumulated precipitation (mm)", "Precipitação acumulada por hora (mm)"),
    unit: "mm",
    Icon: CloudRain,
    accent: "#3b82f6",
    pick: (h) => h.precipitation,
    tier: (v) => (v > 2 ? "crit" : v > 0 ? "warn" : "ok"),
    tip: (v, L) =>
      v > 2 ? L("Lluvia fuerte — vuelo prohibido", "Heavy rain — do not fly", "Chuva forte — voo proibido")
      : v > 0 ? L("Llovizna — riesgo eléctrico", "Light rain — electrical hazard", "Garoa — risco elétrico")
      : L("Seco — sin lluvia prevista", "Dry — no rain expected", "Seco — sem previsão de chuva"),
    format: (v) => v.toFixed(1),
  },
  temperature: {
    label: (L) => L("Temperatura", "Temperature", "Temperatura"),
    subtitle: (L) => L("Evolución térmica horaria (°C)", "Hourly temperature outlook (°C)", "Evolução térmica por hora (°C)"),
    unit: "°C",
    Icon: Thermometer,
    accent: "#f97316",
    pick: (h) => h.temperature,
    tier: (v) => (v > 35 || v < 0 ? "crit" : v > 30 || v < 5 ? "warn" : "ok"),
    tip: (v, L) =>
      v > 35 ? L("Riesgo de sobrecalentamiento de batería", "Battery overheating risk", "Risco de superaquecimento da bateria")
      : v < 0 ? L("Batería pierde voltaje rápido", "Battery voltage drops rapidly", "A bateria perde voltagem rápido")
      : v > 30 ? L("Calor — vigila la temperatura de batería", "Hot — monitor battery temperature", "Calor — monitore a temperatura da bateria")
      : v < 5 ? L("Frío — precalienta la batería", "Cold — preheat battery before takeoff", "Frio — pré-aqueça a bateria")
      : L("Rango térmico óptimo", "Optimal temperature range", "Faixa térmica ótima"),
    format: (v) => v.toFixed(0),
  },
  uv: {
    label: (L) => L("Índice UV", "UV Index", "Índice UV"),
    subtitle: (L) => L("Radiación solar por hora", "Hourly solar radiation", "Radiação solar por hora"),
    unit: "",
    Icon: Sun,
    accent: "#f59e0b",
    pick: (h) => h.uvIndex,
    tier: (v) => (v >= 8 ? "crit" : v >= 6 ? "warn" : "ok"),
    tip: (v, L) =>
      v >= 11 ? L("Extremo — usa filtro ND y protección", "Extreme — use ND filter & sun protection", "Extremo — use filtro ND e proteção")
      : v >= 8 ? L("Muy alto — usa filtros ND/polarizador", "Very high — use ND/polarizer filters", "Muito alto — use filtros ND/polarizador")
      : v >= 6 ? L("Alto — brillo intenso en pantalla", "High — intense screen glare", "Alto — brilho intenso na tela")
      : v >= 3 ? L("Moderado", "Moderate", "Moderado")
      : L("Bajo", "Low", "Baixo"),
    format: (v) => v.toFixed(1),
  },
  humidity: {
    label: (L) => L("Humedad", "Humidity", "Umidade"),
    subtitle: (L) => L("Humedad relativa del aire (%)", "Relative air humidity (%)", "Umidade relativa do ar (%)"),
    unit: "%",
    Icon: Droplets,
    accent: "#06b6d4",
    pick: (h) => h.humidity,
    tier: (v) => (v >= 95 ? "crit" : v >= 85 ? "warn" : "ok"),
    tip: (v, L) =>
      v >= 95 ? L("Riesgo de niebla y condensación en lente", "Fog & lens condensation risk", "Risco de neblina e condensação na lente")
      : v >= 85 ? L("Humedad alta — revisa lente y sensores", "High humidity — check lens & sensors", "Umidade alta — verifique lente e sensores")
      : L("Humedad confortable", "Comfortable humidity", "Umidade confortável"),
    format: (v) => v.toFixed(0),
  },
  visibility: {
    label: (L) => L("Visibilidad", "Visibility", "Visibilidade"),
    subtitle: (L) => L("Alcance visual horizontal (km)", "Horizontal visual range (km)", "Alcance visual horizontal (km)"),
    unit: "km",
    Icon: Eye,
    accent: "#8b5cf6",
    pick: (h) => (h.visibility === null ? null : h.visibility / 1000),
    tier: (v) => (v < 3 ? "crit" : v < 5 ? "warn" : "ok"),
    tip: (v, L) =>
      v < 1 ? L("VLOS imposible — no operar", "VLOS impossible — do not fly", "VLOS impossível — não opere")
      : v < 3 ? L("VLOS comprometido — mantener bajo y cerca", "VLOS compromised — fly low and close", "VLOS comprometido — voe baixo e perto")
      : v < 5 ? L("Visibilidad reducida — vigila referencias", "Reduced visibility — watch visual references", "Visibilidade reduzida — monitore referências")
      : L("Visibilidad óptima", "Optimal visibility", "Visibilidade ótima"),
    format: (v) => v.toFixed(1),
  },
};

function Sparkline({
  values,
  accent,
  tiers,
  height = 36,
  gradKey,
}: {
  values: number[];
  accent: string;
  tiers: Array<"ok" | "warn" | "crit">;
  height?: number;
  gradKey: string;
}) {
  if (values.length < 2) return null;
  const W = 240;
  const H = height;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;

  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W;
    const y = H - ((v - min) / range) * (H - 8) - 4;
    return { x, y, tier: tiers[i] };
  });

  const polyPoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints = `0,${H} ${polyPoints} ${W},${H}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none" style={{ height }}>
      <defs>
        <linearGradient id={`spark-${gradKey}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.38" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#spark-${gradKey})`} />
      <polyline
        points={polyPoints}
        fill="none"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {points.map((p, i) => {
        if (p.tier === "ok") return null;
        return <circle key={i} cx={p.x} cy={p.y} r={2.2} fill={TIER_COLOR[p.tier]} />;
      })}
    </svg>
  );
}

function ForecastCard({
  metric,
  hourly,
  loading,
  hasForecast,
  onSelect,
}: {
  metric: ForecastMetric;
  hourly: HourlyForecast[];
  loading: boolean;
  hasForecast: boolean;
  onSelect: () => void;
}) {
  const cfg = METRIC[metric];
  const { Icon } = cfg;

  const { values, tiers, current, currentTier, peak, peakHour } = useMemo(() => {
    const known = hourly
      .map((h) => ({ v: cfg.pick(h), hour: h.hour }))
      .filter((p): p is { v: number; hour: string } => p.v !== null);
    const first = hourly.length ? cfg.pick(hourly[0]) : null;
    if (!known.length) {
      return { values: [] as number[], tiers: [] as Array<"ok" | "warn" | "crit">, current: null, currentTier: "warn" as const, peak: null, peakHour: "" };
    }
    const vals = known.map((p) => p.v);
    const ts = vals.map(cfg.tier);
    const peakIdx = vals.reduce((acc, v, i) => (v > vals[acc] ? i : acc), 0);
    return {
      values: vals,
      tiers: ts,
      current: first,
      currentTier: first === null ? ("warn" as const) : cfg.tier(first),
      peak: vals[peakIdx],
      peakHour: known[peakIdx].hour,
    };
  }, [hourly, cfg]);

  const { tr } = useTranslation();
  const metricLabel: Record<ForecastMetric, string> = {
    wind: tr("Viento por horas", "Hourly Wind", "Vento por hora"),
    precipitation: tr("Lluvia por hora", "Hourly Rain", "Chuva por hora"),
    temperature: tr("Temperatura", "Temperature", "Temperatura"),
    uv: tr("Índice UV", "UV Index", "Índice UV"),
    humidity: tr("Humedad", "Humidity", "Umidade"),
    visibility: tr("Visibilidad", "Visibility", "Visibilidade"),
  };

  const fmt = cfg.format ?? ((v: number) => v.toFixed(1));

  if (loading) {
    return (
      <div className="rounded-[22px] p-4 border animate-pulse" style={{ background: "var(--z-card)", borderColor: "var(--z-border)" }}>
        <div className="flex items-center gap-2 mb-3">
          <Icon className="w-3.5 h-3.5" style={{ color: cfg.accent }} />
          <span className="text-[10px] font-bold tracking-tight" style={{ color: "var(--z-muted)" }}>{metricLabel[metric]}</span>
        </div>
        <div role="status" className="h-14 rounded-xl flex items-center justify-center text-[12px]" style={{ background: "var(--z-surface)", color: "var(--z-muted)" }}>
          {tr('Cargando…', 'Loading…', 'Carregando…')}
        </div>
      </div>
    );
  }

  if (!values.length) {
    return (
      <div className="rounded-[22px] p-4 border" style={{ background: "var(--z-card)", borderColor: "var(--z-border)" }}>
        <div className="flex items-center gap-2 mb-2">
          <Icon className="w-3.5 h-3.5" style={{ color: cfg.accent }} />
          <span className="text-[10px] font-bold tracking-tight" style={{ color: "var(--z-muted)" }}>{metricLabel[metric]}</span>
        </div>
        <p className="text-[11px]" style={{ color: "var(--z-muted)" }}>
          {hasForecast
            ? tr('Este pronóstico no incluye este dato por hora.', 'This forecast does not include hourly data for this metric.', 'Esta previsão não inclui este dado por hora.')
            : tr('No se pudo cargar el pronóstico. Inténtalo en unos minutos.', 'Could not load the forecast. Try again in a few minutes.', 'Não foi possível carregar a previsão. Tente em alguns minutos.')}
        </p>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className="rounded-[22px] p-3.5 border flex flex-col gap-2.5 text-left relative overflow-hidden transition active:scale-[0.97]"
      style={{ background: "var(--z-card)", borderColor: "var(--z-border)", boxShadow: "var(--z-shadow)" }}
    >
      <div className="flex items-center gap-1.5 w-full">
        <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: cfg.accent }} />
        <span className="text-[10px] font-bold tracking-tight truncate" style={{ color: "var(--z-muted)" }}>
          {metricLabel[metric]}
        </span>
        <ChevronRight className="w-3.5 h-3.5 ml-auto shrink-0" style={{ color: "var(--z-muted)", opacity: 0.7 }} />
      </div>

      <div className="flex items-baseline justify-between gap-1 w-full">
        <div className="flex items-baseline gap-1">
          <span className="text-[26px] font-bold font-data leading-none tracking-tight" style={{ color: TIER_COLOR[currentTier] }}>
            {current === null ? "—" : fmt(current)}
          </span>
          {cfg.unit && current !== null && (
            <span className="text-[11px] font-semibold" style={{ color: "var(--z-muted)" }}>{cfg.unit}</span>
          )}
        </div>
        <span
          className="text-[9px] font-bold px-2 py-0.5 rounded-full"
          style={{ background: `${TIER_COLOR[currentTier]}1c`, color: TIER_COLOR[currentTier] }}
        >
          {current === null ? "—" : currentTier === "ok" ? tr("BIEN", "GOOD", "BOM") : currentTier === "warn" ? tr("ATENCIÓN", "CAUTION", "ATENÇÃO") : tr("RIESGO", "RISK", "RISCO")}
        </span>
      </div>

      <div className="w-full">
        <Sparkline values={values} accent={cfg.accent} tiers={tiers} gradKey={`card-${metric}`} />
      </div>

      <div className="flex items-center justify-between gap-1 text-[10px] w-full" style={{ color: "var(--z-muted)" }}>
        <span className="truncate">{tr("Pico", "Peak", "Pico")} {peak === null ? "—" : `${fmt(peak)}${cfg.unit ? ` ${cfg.unit}` : ''}`} · {peakHour}</span>
      </div>
    </button>
  );
}

// ─── Full-screen Hourly Breakdown Modal ─────────────────────────────────────
function HourlyDetailView({ metric, hourly }: { metric: ForecastMetric; hourly: HourlyForecast[] }) {
  const { tr, locale } = useTranslation();
  const L = makeTr(locale);
  const cfg = METRIC[metric];
  const fmt = cfg.format ?? ((v: number) => v.toFixed(1));
  const samples = hourly
    .slice(0, 24)
    .map((h) => ({ hour: h.hour, val: cfg.pick(h) }))
    .filter((x): x is { hour: string; val: number } => x.val !== null);

  if (!samples.length) {
    return (
      <p className="text-[13px] text-center py-8" style={{ color: "var(--z-muted)" }}>
        {tr('No hay datos horarios disponibles para esta métrica ahora.', 'No hourly data available for this metric right now.', 'Sem dados horários disponíveis para esta métrica agora.')}
      </p>
    );
  }

  const vals = samples.map((s) => s.val);
  const tiers = vals.map(cfg.tier);
  const current = samples[0].val;
  const currentTier = cfg.tier(current);
  const maxVal = Math.max(...vals);
  const minVal = Math.min(...vals);
  const peakSample = samples.reduce((best, s) => (s.val > best.val ? s : best), samples[0]);
  const barCeiling = Math.max(maxVal, 1);

  return (
    <div className="flex flex-col gap-4">
      {/* Apple Hero Card */}
      <section
        className="rounded-[24px] p-5 flex flex-col gap-3"
        style={{
          background: `linear-gradient(155deg, ${TIER_COLOR[currentTier]}18 0%, var(--z-card) 75%)`,
          border: `1px solid ${TIER_COLOR[currentTier]}45`,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--z-muted)" }}>{tr('Ahora', 'Now', 'Agora')}</p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-[46px] font-bold tabular-nums leading-none tracking-tight" style={{ color: TIER_COLOR[currentTier] }}>
                {fmt(current)}
              </span>
              {cfg.unit && <span className="text-[16px] font-semibold" style={{ color: "var(--z-muted)" }}>{cfg.unit}</span>}
            </div>
          </div>
          <span
            className="px-3 py-1 rounded-full text-[12px] font-semibold"
            style={{ background: `${TIER_COLOR[currentTier]}20`, color: TIER_COLOR[currentTier] }}
          >
            {tierLabel(currentTier, L)}
          </span>
        </div>
        <p className="text-[13px]" style={{ color: "var(--z-text)" }}>{cfg.tip(current, L)}</p>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl p-2.5 text-center" style={{ background: "var(--z-surface)" }}>
            <span className="text-[10px] block" style={{ color: "var(--z-muted)" }}>{tr('Mínimo', 'Min', 'Mínimo')}</span>
            <span className="text-[14px] font-bold font-data" style={{ color: "var(--z-text)" }}>{fmt(minVal)} {cfg.unit}</span>
          </div>
          <div className="rounded-xl p-2.5 text-center" style={{ background: "var(--z-surface)" }}>
            <span className="text-[10px] block" style={{ color: "var(--z-muted)" }}>{tr('Máximo', 'Max', 'Máximo')}</span>
            <span className="text-[14px] font-bold font-data" style={{ color: "var(--z-text)" }}>{fmt(maxVal)} {cfg.unit}</span>
          </div>
          <div className="rounded-xl p-2.5 text-center" style={{ background: "var(--z-surface)" }}>
            <span className="text-[10px] block" style={{ color: "var(--z-muted)" }}>{tr('Hora pico', 'Peak hour', 'Hora pico')}</span>
            <span className="text-[14px] font-bold font-data" style={{ color: "var(--z-cyan)" }}>{peakSample.hour}</span>
          </div>
        </div>
      </section>

      {/* Trend chart */}
      <section className="rounded-[22px] p-4 flex flex-col gap-2" style={{ background: "var(--z-card)", border: "1px solid var(--z-border)" }}>
        <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--z-muted)" }}>
          {tr(`Tendencia próximas ${samples.length} horas`, `Next ${samples.length}-hour trend`, `Tendência próximas ${samples.length} horas`)}
        </p>
        <Sparkline values={vals} accent={cfg.accent} tiers={tiers} height={74} gradKey={`sheet-${metric}`} />
        <div className="flex justify-between text-[10px] font-data" style={{ color: "var(--z-muted)" }}>
          <span>{samples[0].hour}</span>
          <span>{samples[Math.floor(samples.length / 2)]?.hour}</span>
          <span>{samples[samples.length - 1]?.hour}</span>
        </div>
      </section>

      {/* Hour-by-hour rows */}
      <section className="rounded-[22px] overflow-hidden" style={{ background: "var(--z-card)", border: "1px solid var(--z-border)" }}>
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--z-border)" }}>
          <p className="text-[12px] font-semibold" style={{ color: "var(--z-text)" }}>{tr("Detalle hora por hora", "Hour-by-hour breakdown", "Detalhe hora a hora")}</p>
        </div>
        <div className="divide-y" style={{ borderColor: "var(--z-border)" }}>
          {samples.map((s, idx) => {
            const tier = cfg.tier(s.val);
            const pct = Math.max(6, Math.min(100, Math.round((Math.max(0, s.val) / barCeiling) * 100)));
            return (
              <div key={`${s.hour}-${idx}`} className="flex items-center gap-3 px-4 py-2.5" style={{ borderColor: "var(--z-border)" }}>
                <span className="w-12 text-[12px] font-semibold font-data shrink-0" style={{ color: idx === 0 ? "var(--z-cyan)" : "var(--z-text)" }}>
                  {idx === 0 ? tr("Ahora", "Now", "Agora") : s.hour}
                </span>
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--z-surface)" }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: TIER_COLOR[tier] }} />
                </div>
                <span className="w-16 text-right text-[13px] font-bold font-data shrink-0" style={{ color: TIER_COLOR[tier] }}>
                  {fmt(s.val)}{cfg.unit ? ` ${cfg.unit}` : ''}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

const FC_KEY = "zefyrio:lastForecast:v1";
const FC_MAX_MIN = 6 * 60;
type SavedForecast = { lat: number; lon: number; at: number; data: ForecastResponse };

function loadSavedForecast(lat: number, lon: number): { data: ForecastResponse; ageMin: number } | null {
  try {
    const s = JSON.parse(localStorage.getItem(FC_KEY) ?? "null") as SavedForecast | null;
    if (!s?.data?.hourly?.length) return null;
    const ageMin = Math.round((Date.now() - s.at) / 60000);
    if (ageMin > FC_MAX_MIN || Math.abs(s.lat - lat) > 0.14 || Math.abs(s.lon - lon) > 0.14) return null;
    const skip = Math.floor(ageMin / 60);
    return { data: { ...s.data, hourly: s.data.hourly.slice(skip) }, ageMin };
  } catch {
    return null;
  }
}

export default function ForecastCards({ lat, lon }: { lat: number; lon: number }) {
  const { tr, locale } = useTranslation();
  const L = makeTr(locale);
  const zone = zoneLabel(usePlaceClock());
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [savedAgeMin, setSavedAgeMin] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeMetric, setActiveMetric] = useState<ForecastMetric | null>(null);

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const ctrl = new AbortController();
    const showSaved = () => {
      const s = loadSavedForecast(lat, lon);
      setData(s?.data ?? null);
      setSavedAgeMin(s?.ageMin ?? null);
    };
    const timer = setTimeout(() => { showSaved(); setLoading(false); ctrl.abort(); }, 15_000);
    fetch(`/api/forecast?lat=${lat}&lon=${lon}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: ForecastResponse) => {
        if (d?.source === "live" && d.hourly?.length) {
          setData(d);
          setSavedAgeMin(null);
          try {
            localStorage.setItem(FC_KEY, JSON.stringify({ lat, lon, at: Date.now(), data: d } satisfies SavedForecast));
          } catch {}
        } else {
          showSaved();
        }
      })
      .catch((e) => {
        if (e?.name !== "AbortError") showSaved();
      })
      .finally(() => { clearTimeout(timer); if (!ctrl.signal.aborted) setLoading(false); });
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [lat, lon]);

  const hourly = data?.hourly ?? [];
  const hasForecast = hourly.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        {(["wind", "precipitation", "visibility", "uv", "humidity", "temperature"] as ForecastMetric[]).map((m) => (
          <ForecastCard
            key={m}
            metric={m}
            hourly={hourly}
            loading={loading}
            hasForecast={hasForecast}
            onSelect={() => setActiveMetric(m)}
          />
        ))}
      </div>
      {!loading && savedAgeMin !== null && (
        <p className="text-[10px] text-center" style={{ color: "var(--color-system-orange)" }}>
          {tr(
            `Guardado hace ${savedAgeMin < 60 ? `${savedAgeMin} min` : `${Math.floor(savedAgeMin / 60)} h ${savedAgeMin % 60} min`} (sin conexión ahora)`,
            `Saved ${savedAgeMin < 60 ? `${savedAgeMin} min` : `${Math.floor(savedAgeMin / 60)} h ${savedAgeMin % 60} min`} ago (offline)`,
            `Salvo há ${savedAgeMin < 60 ? `${savedAgeMin} min` : `${Math.floor(savedAgeMin / 60)} h ${savedAgeMin % 60} min`} (sem conexão agora)`,
          )}
        </p>
      )}

      <Sheet
        open={activeMetric !== null}
        onClose={() => setActiveMetric(null)}
        fullScreen
        title={activeMetric ? METRIC[activeMetric].label(L) : ''}
        subtitle={activeMetric ? `${METRIC[activeMetric].subtitle(L)} · ${zone}` : undefined}
      >
        {activeMetric && <HourlyDetailView metric={activeMetric} hourly={hourly} />}
      </Sheet>
    </div>
  );
}

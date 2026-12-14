"use client";
// ForecastCards — Hourly outlook (wind / UV / humidity / visibility) for drones.
// Single component, four metric modes. Each card pulls from /api/forecast and
// renders a sparkline + drone-tuned colour coding.

import { useEffect, useMemo, useState } from "react";
import { Wind, Sun, Droplets, Eye, CloudRain, Thermometer, type LucideIcon } from "lucide-react";
import type { ForecastResponse, HourlyForecast } from "@/app/api/forecast/route";
import { kt } from '@/lib/units';

export type ForecastMetric = "wind" | "precipitation" | "visibility" | "uv" | "humidity" | "temperature";

interface MetricConfig {
  label: string;
  unit: string;
  Icon: LucideIcon;
  accent: string;
  // Pull metric value out of an hourly sample.
  pick: (h: HourlyForecast) => number | null;
  // Map a value to a drone-safety tier ("ok" | "warn" | "crit").
  tier: (v: number) => "ok" | "warn" | "crit";
  // Free-form copy describing the current value for drones.
  tip: (v: number) => string;
  // Optional formatter for the big current value (e.g. 1 decimal vs integer).
  format?: (v: number) => string;
}

const TIER_COLOR: Record<"ok" | "warn" | "crit", string> = {
  ok:   "var(--color-system-green)",
  warn: "var(--color-system-orange)",
  crit: "var(--color-system-red)",
};

const METRIC: Record<ForecastMetric, MetricConfig> = {
  wind: {
    label: "Viento por horas",
    unit: "kt",
    Icon: Wind,
    accent: "var(--color-system-blue)",
    pick: (h) => h.windSpeed,
    tier: (v) => (v >= 25 ? "crit" : v >= 15 ? "warn" : "ok"),
    tip: (v) =>
      v >= 25
        ? "Vientos críticos — no despegar"
        : v >= 15
        ? "Viento marginal — pilotos expertos"
        : "Viento nominal para drones",
    format: (v) => String(kt(v)),
  },
  precipitation: {
    label: "Lluvia por hora",
    unit: "mm",
    Icon: CloudRain,
    accent: "var(--color-system-blue)",
    pick: (h) => h.precipitation,
    tier: (v) => (v > 2 ? "crit" : v > 0 ? "warn" : "ok"),
    tip: (v) =>
      v > 2
        ? "Lluvia fuerte — vuelo prohibido"
        : v > 0
        ? "Llovizna — riesgo eléctrico"
        : "Despejado — seguro para volar",
    format: (v) => v.toFixed(1),
  },
  temperature: {
    label: "Temperatura",
    unit: "°C",
    Icon: Thermometer,
    accent: "#f97316", // Orange
    pick: (h) => h.temperature,
    tier: (v) => (v > 35 || v < 0 ? "crit" : v > 30 || v < 5 ? "warn" : "ok"),
    // Each message matches its tier, so "óptimo" never sits next to a warning.
    tip: (v) =>
      v > 35
        ? "Riesgo sobrecalentamiento batería"
        : v < 0
        ? "Batería pierde voltaje rápido"
        : v > 30
        ? "Calor — vigila la temperatura de la batería"
        : v < 5
        ? "Frío — precalienta la batería"
        : "Rango térmico óptimo",
    format: (v) => v.toFixed(0),
  },
  uv: {
    label: "Índice UV",
    unit: "",
    Icon: Sun,
    accent: "#f97316",
    pick: (h) => h.uvIndex,
    tier: (v) => (v >= 8 ? "crit" : v >= 6 ? "warn" : "ok"),
    tip: (v) =>
      v >= 11
        ? "Extremo — proteger sensores y piel"
        : v >= 8
        ? "Muy alto — usar polarizadores"
        : v >= 6
        ? "Alto — exposición moderada"
        : v >= 3
        ? "Moderado"
        : "Bajo",
    format: (v) => v.toFixed(1),
  },
  humidity: {
    label: "Humedad",
    unit: "%",
    Icon: Droplets,
    accent: "#22d3ee",
    pick: (h) => h.humidity,
    tier: (v) => (v >= 95 ? "crit" : v >= 85 ? "warn" : "ok"),
    tip: (v) =>
      v >= 95
        ? "Riesgo de niebla y condensación en lentes"
        : v >= 85
        ? "Humedad alta — vigilar condensación"
        : "Humedad confortable",
    format: (v) => v.toFixed(0),
  },
  visibility: {
    label: "Visibilidad",
    unit: "km",
    Icon: Eye,
    accent: "#a78bfa",
    // Open-Meteo gives metres → convert to km
    pick: (h) => (h.visibility === null ? null : h.visibility / 1000),
    tier: (v) => (v < 3 ? "crit" : v < 5 ? "warn" : "ok"),
    tip: (v) =>
      v < 1
        ? "VLOS imposible — no operar"
        : v < 3
        ? "VLOS comprometido — mantener bajo y cerca"
        : v < 5
        ? "Visibilidad reducida — vigilar referencias"
        : "Visibilidad óptima",
    format: (v) => v.toFixed(1),
  },
};

// ─── Sparkline ───────────────────────────────────────────────────────────────
function Sparkline({
  values,
  accent,
  tiers,
  height = 36,
}: {
  values: number[];
  accent: string;
  tiers: Array<"ok" | "warn" | "crit">;
  height?: number;
}) {
  if (values.length < 2) return null;
  const W = 240;
  const H = height;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;

  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W;
    const y = H - ((v - min) / range) * (H - 6) - 3;
    return { x, y, tier: tiers[i] };
  });

  const polyPoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints = `0,${H} ${polyPoints} ${W},${H}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none" style={{ height }}>
      <defs>
        <linearGradient id={`sparkline-grad-${accent.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.4" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#sparkline-grad-${accent.replace("#", "")})`} />
      <polyline
        points={polyPoints}
        fill="none"
        stroke={accent}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {points.map((p, i) => {
        // Only highlight critical/warn dots to keep noise low.
        if (p.tier === "ok") return null;
        return <circle key={i} cx={p.x} cy={p.y} r={1.8} fill={TIER_COLOR[p.tier]} />;
      })}
    </svg>
  );
}

// ─── Single Card ─────────────────────────────────────────────────────────────
function ForecastCard({
  metric,
  hourly,
  loading,
  provider,
}: {
  metric: ForecastMetric;
  hourly: HourlyForecast[];
  loading: boolean;
  provider: string | null;
}) {
  const cfg = METRIC[metric];
  const { Icon } = cfg;

  const { values, tiers, current, currentTier, peak, peakHour } = useMemo(() => {
    // Only hours that actually have a value; a gap is skipped, never drawn as 0.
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

  const fmt = cfg.format ?? ((v: number) => v.toFixed(1));

  if (loading) {
    return (
      <div className="rounded-2xl p-4 border animate-pulse" style={{ background: "var(--z-card)", borderColor: "var(--z-border)" }}>
        <div className="flex items-center gap-2 mb-3">
          <Icon className="w-3 h-3" style={{ color: cfg.accent }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: "var(--z-muted)" }}>
            {cfg.label}
          </span>
        </div>
        <div className="h-12 rounded-lg" style={{ background: "var(--z-surface)" }} />
      </div>
    );
  }

  if (!values.length) {
    return (
      <div className="rounded-2xl p-4 border" style={{ background: "var(--z-card)", borderColor: "var(--z-border)" }}>
        <div className="flex items-center gap-2 mb-2">
          <Icon className="w-3 h-3" style={{ color: cfg.accent }} />
          <span className="text-[9px] font-bold tracking-tight" style={{ color: "var(--z-muted)" }}>
            {cfg.label}
          </span>
        </div>
        <p className="text-[10px]" style={{ color: "var(--z-muted)" }}>
          {provider && hourly.length > 0
            ? 'El pronóstico no da este dato por hora. Revísalo en el sitio.'
            : "Buscando el pronóstico… se vuelve a intentar al recargar."}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl p-4 border flex flex-col gap-3 relative overflow-hidden" style={{ background: "var(--z-card)", borderColor: "var(--z-border)" }}>
      {/* Header */}
      <div className="flex items-center gap-2">
        <Icon className="w-3.5 h-3.5" style={{ color: cfg.accent, filter: `drop-shadow(0 0 4px ${cfg.accent}80)` }} />
        <span className="text-[9px] font-bold tracking-tight" style={{ color: "var(--z-muted)" }}>
          {cfg.label}
        </span>
        <span
          className="ml-auto text-[8px] font-bold tracking-tight px-1.5 py-0.5 rounded-full"
          style={{ background: `${TIER_COLOR[currentTier]}1a`, color: TIER_COLOR[currentTier], border: `1px solid ${TIER_COLOR[currentTier]}40` }}
        >
          {current === null ? "—" : currentTier === "ok" ? "BIEN" : currentTier === "warn" ? "ATENCIÓN" : "PELIGRO"}
        </span>
      </div>

      {/* Current value */}
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-black font-data leading-none" style={{ color: TIER_COLOR[currentTier] }}>
          {current === null ? "—" : fmt(current)}
        </span>
        {cfg.unit && current !== null && (
          <span className="text-[10px] font-bold" style={{ color: "var(--z-muted)" }}>{cfg.unit}</span>
        )}
      </div>

      {/* Sparkline */}
      <div className="flex-1">
        <Sparkline values={values} accent={cfg.accent} tiers={tiers} />
      </div>

      {/* Footer — peak + tip */}
      <div className="flex items-center justify-between text-[8px] tracking-tight" style={{ color: "var(--z-muted)" }}>
        <span>Pico {peak === null ? "—" : `${fmt(peak)} ${cfg.unit}`} · {peakHour}</span>
        <span className="font-bold" style={{ color: TIER_COLOR[currentTier] }}>
          {current === null ? "Esta hora no trae el dato" : cfg.tip(current)}
        </span>
      </div>
    </div>
  );
}

// ─── Grid wrapper ────────────────────────────────────────────────────────────
// Last good forecast on this device: shown (with its age) when the server
// can't get a new one, so the cards never go blank on a bad connection.
const FC_KEY = "zefyrio:lastForecast:v1";
const FC_MAX_MIN = 6 * 60;
type SavedForecast = { lat: number; lon: number; at: number; data: ForecastResponse };

function loadSavedForecast(lat: number, lon: number): { data: ForecastResponse; ageMin: number } | null {
  try {
    const s = JSON.parse(localStorage.getItem(FC_KEY) ?? "null") as SavedForecast | null;
    if (!s?.data?.hourly?.length) return null;
    const ageMin = Math.round((Date.now() - s.at) / 60000);
    // ~15 km and up to 6 hours.
    if (ageMin > FC_MAX_MIN || Math.abs(s.lat - lat) > 0.14 || Math.abs(s.lon - lon) > 0.14) return null;
    const skip = Math.floor(ageMin / 60); // hours already past
    return { data: { ...s.data, hourly: s.data.hourly.slice(skip) }, ageMin };
  } catch {
    return null;
  }
}

export default function ForecastCards({ lat, lon }: { lat: number; lon: number }) {
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [savedAgeMin, setSavedAgeMin] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 0 is a valid latitude/longitude, so only reject non-numbers.
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const ctrl = new AbortController();
    const showSaved = () => {
      const s = loadSavedForecast(lat, lon);
      setData(s?.data ?? null);
      setSavedAgeMin(s?.ageMin ?? null);
    };
    fetch(`/api/forecast?lat=${lat}&lon=${lon}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: ForecastResponse) => {
        if (d?.source === "live" && d.hourly?.length) {
          setData(d);
          setSavedAgeMin(null);
          try {
            localStorage.setItem(FC_KEY, JSON.stringify({ lat, lon, at: Date.now(), data: d } satisfies SavedForecast));
          } catch {
            // storage blocked
          }
        } else {
          showSaved();
        }
      })
      .catch((e) => {
        if (e?.name !== "AbortError") showSaved();
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [lat, lon]);

  const hourly = data?.hourly ?? [];

  const provider = data?.provider ?? (data?.source === "live" ? "Open-Meteo" : null);

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        {(["wind", "precipitation", "visibility", "uv", "humidity", "temperature"] as ForecastMetric[]).map((m) => (
          <ForecastCard key={m} metric={m} hourly={hourly} loading={loading} provider={provider} />
        ))}
      </div>
      {!loading && (savedAgeMin !== null || provider === "MET Norway") && (
        <p className="text-[9px] text-center" style={{ color: savedAgeMin !== null ? "var(--color-system-orange)" : "var(--z-muted)" }}>
          {savedAgeMin !== null && `Guardado hace ${savedAgeMin < 60 ? `${savedAgeMin} min` : `${Math.floor(savedAgeMin / 60)} h ${savedAgeMin % 60} min`} (sin conexión ahora)`}
          {provider === "MET Norway" && " · horas aproximadas a la zona horaria"}
        </p>
      )}
    </div>
  );
}

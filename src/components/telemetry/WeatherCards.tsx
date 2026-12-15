"use client";
// WeatherCards — Animated Apple Weather style cards for Temperature & Rain.

import { Thermometer, Droplets, Snowflake, Sun } from "lucide-react";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { usePilotSettings } from "@/components/profile/usePilotData";
import { fromC, tempUnitLabel } from "@/lib/units";

interface WeatherCardsProps {
  temperature: number;
  feelsLike: number | null;
  precipMm: number | null;
  clouds: number | null;
  className?: string;
}

export default function WeatherCards({ temperature, feelsLike, precipMm, clouds }: WeatherCardsProps) {
  const { t, tr } = useTranslation();
  const settings = usePilotSettings();
  const tUnit = settings.tempUnit ?? 'c';
  const isHot = temperature >= 28;
  const isWarm = temperature >= 18 && temperature < 28;
  const isCold = temperature < 12;
  const tempAccent = isHot ? '#ff5722' : isWarm ? '#ff9500' : isCold ? '#38bdf8' : '#007aff';
  const tempLabel = isHot
    ? tr('Calor intenso', 'Hot', 'Calor intenso')
    : isWarm
      ? tr('Cálido / templado', 'Warm / mild', 'Ameno / quente')
      : isCold
        ? tr('Frío', 'Cold', 'Frio')
        : tr('Fresco', 'Cool', 'Fresco');
  const tempTip = temperature > 33
    ? tr('Vigila temperatura de baterías', 'Watch battery temperature', 'Monitore a temperatura das baterias')
    : temperature < 8
      ? tr('Precalienta baterías antes de volar', 'Pre-warm batteries before flying', 'Pré-aqueça as baterias antes de voar')
      : tr('Rango térmico cómodo para el dron', 'Comfortable thermal range for drone', 'Faixa térmica confortável para o drone');
  const tempBarPct = Math.max(5, Math.min(100, ((temperature + 5) / 45) * 100));

  const raining = precipMm !== null && precipMm > 0;
  const heavyRain = precipMm !== null && precipMm >= 2;
  const rainColor = precipMm === null ? 'var(--color-system-orange)' : raining ? '#3b82f6' : 'var(--color-system-green)';
  const rainLabel = precipMm === null
    ? tr('Sin dato', 'No data', 'Sem dado')
    : heavyRain
      ? tr('Lluvia fuerte', 'Heavy rain', 'Chuva forte')
      : raining
        ? tr('Llovizna / lluvia', 'Drizzle / rain', 'Garoa / chuva')
        : tr('Sin lluvia', 'No rain', 'Sem chuva');

  return (
    <div className="grid grid-cols-2 gap-3 w-full">
      {/* Animated Temperature Card */}
      <div
        className="rounded-[22px] p-4 flex flex-col justify-between gap-3 relative overflow-hidden min-h-[178px] theme-transition"
        style={{
          background: isHot
            ? 'linear-gradient(155deg, rgba(255,149,0,0.22) 0%, var(--z-card) 72%)'
            : isWarm
              ? 'linear-gradient(155deg, rgba(255,204,0,0.16) 0%, var(--z-card) 72%)'
              : 'linear-gradient(155deg, rgba(56,189,248,0.18) 0%, var(--z-card) 72%)',
          border: '1px solid var(--z-border)',
          boxShadow: 'var(--z-shadow)',
        }}
      >
        {/* Ambient animated sun / snowflake visual */}
        <div className="pointer-events-none absolute -top-4 -right-4 w-24 h-24 flex items-center justify-center">
          <div
            className="w-20 h-20 rounded-full blur-2xl z-anim-sun"
            style={{ background: `${tempAccent}45` }}
          />
          {isCold ? (
            <Snowflake className="w-10 h-10 absolute z-anim-sun" style={{ color: tempAccent, opacity: 0.75 }} />
          ) : (
            <Sun className="w-11 h-11 absolute z-anim-sun" style={{ color: tempAccent, opacity: 0.8 }} />
          )}
        </div>

        <div className="flex items-center gap-1.5 relative z-10">
          <Thermometer className="w-3.5 h-3.5" style={{ color: tempAccent }} />
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
            {t('weather_temp')}
          </span>
        </div>

        <div className="relative z-10">
          <div className="flex items-baseline gap-0.5">
            <span className="text-[38px] font-bold tracking-tight leading-none tabular-nums" style={{ color: 'var(--z-text)' }}>
              {fromC(temperature, tUnit)}°
            </span>
            <span className="text-[13px] font-medium" style={{ color: 'var(--z-muted)' }}>{tempUnitLabel(tUnit).replace('°', '')}</span>
          </div>
          <p className="text-[12px] font-semibold mt-1" style={{ color: tempAccent }}>{tempLabel}</p>
        </div>

        <div className="flex flex-col gap-1.5 relative z-10">
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${tempBarPct}%`,
                background: 'linear-gradient(90deg, #38bdf8 0%, #34c759 45%, #ff9500 75%, #ff3b30 100%)',
              }}
            />
          </div>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--z-muted)' }}>
            {tr('Sensación', 'Feels like', 'Sensação')} {feelsLike === null ? '—' : `${fromC(feelsLike, tUnit)}°`} · {tempTip}
          </p>
        </div>
      </div>

      {/* Animated Rain Card */}
      <div
        className="rounded-[22px] p-4 flex flex-col justify-between gap-3 relative overflow-hidden min-h-[178px] theme-transition"
        style={{
          background: raining
            ? 'linear-gradient(155deg, rgba(59,130,246,0.24) 0%, var(--z-card) 74%)'
            : 'linear-gradient(155deg, rgba(52,199,89,0.14) 0%, var(--z-card) 74%)',
          border: '1px solid var(--z-border)',
          boxShadow: 'var(--z-shadow)',
        }}
      >
        {/* Ambient animated rain drops or dry sky visual */}
        <div className="pointer-events-none absolute top-2 right-3 w-16 h-16 overflow-hidden">
          {raining ? (
            <svg viewBox="0 0 64 64" className="w-full h-full">
              <path d="M16 26a10 10 0 0 1 19-4 8 8 0 0 1 13 6H16z" fill="#60a5fa" opacity="0.55" />
              {[18, 28, 38, 46].map((x, idx) => (
                <line
                  key={x}
                  x1={x}
                  y1={28}
                  x2={x - 3}
                  y2={39}
                  stroke="#3b82f6"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="z-anim-rain"
                  style={{ animationDelay: `${idx * 0.24}s` }}
                />
              ))}
            </svg>
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-12 h-12 rounded-full blur-xl" style={{ background: 'rgba(52,199,89,0.32)' }} />
              <Droplets className="w-8 h-8 absolute" style={{ color: 'var(--color-system-green)', opacity: 0.45 }} />
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 relative z-10">
          <Droplets className="w-3.5 h-3.5" style={{ color: rainColor }} />
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
            {tr('Lluvia', 'Rain', 'Chuva')}
          </span>
        </div>

        <div className="relative z-10">
          <div className="flex items-baseline gap-1">
            <span className="text-[36px] font-bold tracking-tight leading-none tabular-nums" style={{ color: rainColor }}>
              {precipMm === null ? '—' : precipMm.toFixed(1)}
            </span>
            {precipMm !== null && (
              <span className="text-[12px] font-semibold" style={{ color: 'var(--z-muted)' }}>mm/h</span>
            )}
          </div>
          <p className="text-[12px] font-semibold mt-1" style={{ color: rainColor }}>{rainLabel}</p>
        </div>

        <div className="flex flex-col gap-1.5 relative z-10">
          <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--z-muted)' }}>
            <span>{tr('Cobertura de nubes', 'Cloud cover', 'Cobertura de nuvens')}</span>
            <span className="font-data font-semibold">{clouds === null ? '—' : `${Math.round(clouds)}%`}</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${clouds != null ? Math.max(4, Math.min(100, clouds)) : 0}%`,
                background: raining ? '#3b82f6' : '#94a3b8',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

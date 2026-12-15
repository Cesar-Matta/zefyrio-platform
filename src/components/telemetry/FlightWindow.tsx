"use client";
// FlightWindow (Solar Window) — Daylight timeline + Golden Hour & Blue Hour for aerial photo/video.

import { Sunrise, Sunset, Camera, Moon } from "lucide-react";
import { useTranslation } from "@/lib/i18n/useTranslation";

interface FlightWindowProps {
  sun: {
    sunrise: string | null;
    sunset: string | null;
    progressPercent: number | null;
  };
  className?: string;
}

function parseHm(hm: string | null): number | null {
  if (!hm) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function fmtHm(totalMin: number): string {
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export default function FlightWindow({ sun, className = "" }: FlightWindowProps) {
  const { t, tr } = useTranslation();
  const known = sun.progressPercent !== null && sun.sunrise !== null && sun.sunset !== null;
  const pct = known ? Math.max(0, Math.min(100, sun.progressPercent as number)) : 0;
  const isDaytime = pct > 0 && pct < 100;
  const progressColor = pct > 80 ? '#f97316' : pct > 60 ? '#fbbf24' : pct > 20 ? '#facc15' : '#f97316';

  const riseMin = parseHm(sun.sunrise);
  const setMin = parseHm(sun.sunset);
  const daylightMin = riseMin !== null && setMin !== null && setMin > riseMin ? setMin - riseMin : null;

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <section
        className="z-card rounded-2xl px-4 py-3 overflow-hidden theme-transition shadow-sm"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Sunrise className="w-3.5 h-3.5" style={{ color: '#fbbf24' }} />
            <span className="text-[10px] tracking-[0.14em] font-semibold uppercase"
              style={{ color: 'var(--z-muted)' }}>
              {t('telem_flight_window')}
            </span>
          </div>
          {known ? (
            <div className="flex items-center gap-1.5">
              {daylightMin !== null && (
                <span className="text-[10px] font-data" style={{ color: 'var(--z-muted)' }}>
                  {Math.floor(daylightMin / 60)} h {String(daylightMin % 60).padStart(2, '0')} min de luz ·
                </span>
              )}
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: isDaytime ? 'var(--color-system-green)' : '#6366f1' }}
              />
              <span className="text-[10px] font-data"
                style={{ color: isDaytime ? 'var(--color-system-green)' : '#6366f1' }}>
                {isDaytime ? t('telem_daytime') : t('telem_nighttime')}
              </span>
            </div>
          ) : (
            <span className="text-[10px] font-data" style={{ color: 'var(--color-system-orange)' }}>—</span>
          )}
        </div>

        {/* Timeline row */}
        <div className="flex items-center gap-3">
          {/* Sunrise */}
          <div className="flex flex-col items-center flex-shrink-0">
            <Sunrise className="w-4 h-4 mb-0.5" style={{ color: '#fbbf24' }} />
            <span className="text-xs font-semibold font-data" style={{ color: 'var(--z-text)' }}>
              {sun.sunrise ?? '—'}
            </span>
          </div>

          {/* Progress track */}
          <div className="flex-1 relative">
            <div
              className="h-2.5 rounded-full overflow-hidden"
              style={{ background: 'var(--z-surface)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-[2000ms] ease-out"
                style={{
                  width: `${pct}%`,
                  background: 'linear-gradient(90deg, #f97316, #fbbf24, #facc15, #818cf8)',
                }}
              />
            </div>
            {/* Sun marker */}
            {known && (
              <div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full flex items-center justify-center transition-all duration-[2000ms] ease-out"
                style={{
                  left: `calc(${pct}% - 8px)`,
                  background: progressColor,
                  boxShadow: `0 0 10px ${progressColor}80`,
                }}
              >
                <span className="text-[6px]">☀</span>
              </div>
            )}
          </div>

          {/* Sunset */}
          <div className="flex flex-col items-center flex-shrink-0">
            <Sunset className="w-4 h-4 mb-0.5" style={{ color: '#818cf8' }} />
            <span className="text-xs font-semibold font-data" style={{ color: 'var(--z-text)' }}>
              {sun.sunset ?? '—'}
            </span>
          </div>
        </div>
      </section>

      {/* Golden Hour & Blue Hour for aerial photography and video */}
      {riseMin !== null && setMin !== null && (
        <section
          className="z-card rounded-2xl p-4 flex flex-col gap-3"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4" style={{ color: '#fbbf24' }} />
            <span className="text-[12px] font-semibold" style={{ color: 'var(--z-text)' }}>
              Luz ideal para foto y video
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl p-3 flex flex-col gap-1" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
              <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: '#f59e0b' }}>
                Golden Hour · Mañana
              </span>
              <span className="text-[15px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
                {fmtHm(riseMin)} – {fmtHm(riseMin + 45)}
              </span>
              <span className="text-[10px]" style={{ color: 'var(--z-muted)' }}>{tr('Luz cálida suave', 'Soft warm light', 'Luz quente suave')}</span>
            </div>

            <div className="rounded-xl p-3 flex flex-col gap-1" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
              <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: '#f97316' }}>
                {tr('Golden Hour · Tarde', 'Golden Hour · Evening', 'Golden Hour · Tarde')}
              </span>
              <span className="text-[15px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
                {fmtHm(setMin - 45)} – {fmtHm(setMin)}
              </span>
              <span className="text-[10px]" style={{ color: 'var(--z-muted)' }}>{tr('Atardecer dorado', 'Golden sunset', 'Pôr do sol dourado')}</span>
            </div>

            <div className="rounded-xl p-3 flex flex-col gap-1" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
              <span className="text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1" style={{ color: '#60a5fa' }}>
                <Moon className="w-3 h-3" /> Blue Hour · Alba
              </span>
              <span className="text-[15px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
                {fmtHm(riseMin - 35)} – {fmtHm(riseMin - 5)}
              </span>
              <span className="text-[10px]" style={{ color: 'var(--z-muted)' }}>Antes de salir el sol</span>
            </div>

            <div className="rounded-xl p-3 flex flex-col gap-1" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
              <span className="text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1" style={{ color: '#818cf8' }}>
                <Moon className="w-3 h-3" /> Blue Hour · Ocaso
              </span>
              <span className="text-[15px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
                {fmtHm(setMin + 5)} – {fmtHm(setMin + 35)}
              </span>
              <span className="text-[10px]" style={{ color: 'var(--z-muted)' }}>Tras la puesta del sol</span>
            </div>
          </div>

          <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
            Recuerda revisar la norma de vuelo nocturno en tu país antes de operar durante la hora azul.
          </p>
        </section>
      )}
    </div>
  );
}

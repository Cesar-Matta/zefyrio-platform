"use client";
// WindForecastTable — Apple-style 24h wind visual curve + hourly table (Surface, Gusts & 400 ft).

import React from "react";
import { useStore } from "@/store/useStore";
import { Navigation, Wind } from "lucide-react";
import { kt } from '@/lib/units';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { placeHour, zoneLabel } from '@/lib/placeTime';
import { usePlaceClock } from '@/lib/usePlaceClock';

const STATE_CONFIG = {
  critical: { color: 'var(--color-system-red)' },
  warn:     { color: 'var(--color-system-orange)' },
  calm:     { color: 'var(--color-system-green)' },
} as const;

export default function WindForecastTable() {
  const { telemetryData } = useStore();
  const { tr } = useTranslation();
  const clock = usePlaceClock();

  if (!telemetryData?.windForecast || telemetryData.windForecast.length === 0) {
    return <p role="status" className="shrink-0 rounded-xl p-4 text-sm" style={{ color: 'var(--z-muted)', background: 'var(--z-card)' }}>{tr('Pronóstico de viento de 24 h no disponible. Vuelve a actualizar cuando tengas conexión.', '24h wind forecast unavailable. Refresh when connected.', 'Previsão de vento de 24 h indisponível. Atualize quando tiver conexão.')}</p>;
  }

  const forecast = telemetryData.windForecast.slice(0, 24);
  const sfcVals = forecast.map((h) => kt(h.speed10m));
  const gustVals = forecast.map((h) => (h.gusts === null ? null : kt(h.gusts)));
  const aloftVals = forecast.map((h) => (h.speed120m === null ? null : kt(h.speed120m)));

  const maxSfc = Math.max(...sfcVals, 0);
  const knownGusts = gustVals.filter((v): v is number => v !== null);
  const maxGust = knownGusts.length ? Math.max(...knownGusts) : null;
  const knownAloft = aloftVals.filter((v): v is number => v !== null);
  const maxAloft = knownAloft.length ? Math.max(...knownAloft) : null;

  const chartMax = Math.max(20, maxSfc, maxGust ?? 0, maxAloft ?? 0);
  const W = 320;
  const H = 92;

  const toPoints = (vals: Array<number | null>) =>
    vals
      .map((v, i) => {
        if (v === null) return null;
        const x = vals.length > 1 ? (i / (vals.length - 1)) * W : W / 2;
        const y = H - (v / chartMax) * (H - 14) - 6;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .filter(Boolean)
      .join(' ');

  const sfcPoly = toPoints(sfcVals);
  const gustPoly = toPoints(gustVals);
  const aloftPoly = toPoints(aloftVals);

  const getStateFromSpeed = (speed: number | null) => {
    if (speed === null) return { color: 'var(--z-muted)' };
    if (speed > 25) return STATE_CONFIG.critical;
    if (speed > 15) return STATE_CONFIG.warn;
    return STATE_CONFIG.calm;
  };

  return (
    <div className="min-w-0 shrink-0 rounded-[24px] overflow-hidden shadow-sm flex flex-col" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}>
      {/* Header + Peak metrics */}
      <div className="p-4 flex flex-col gap-3" style={{ borderBottom: '1px solid var(--z-border)' }}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wind className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
            <div>
              <h3 className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>{tr('Pronóstico de Viento (24 h)', '24h Wind Forecast', 'Previsão de Vento (24 h)')}</h3>
              <p className="text-[10px] font-medium" style={{ color: 'var(--z-muted)' }}>
                {telemetryData.aloftEstimated
                  ? tr('Superficie, ráfagas y 400 ft (estimado) · nudos', 'Surface, gusts & 400 ft (estimated) · knots', 'Superfície, rajadas e 400 ft (estimado) · nós')
                  : tr('Superficie, ráfagas y 400 ft · nudos', 'Surface, gusts & 400 ft · knots', 'Superfície, rajadas e 400 ft · nós')}
              </p>
            </div>
          </div>
        </div>

        {/* Summary pills */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Máx. superficie', 'Max surface', 'Máx. superfície')}</span>
            <span className="text-[15px] font-bold font-data" style={{ color: 'var(--color-system-green)' }}>{maxSfc} kt</span>
          </div>
          <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Máx. ráfagas', 'Max gusts', 'Máx. rajadas')}</span>
            <span className="text-[15px] font-bold font-data" style={{ color: 'var(--color-system-orange)' }}>
              {maxGust !== null ? `${maxGust} kt` : '—'}
            </span>
          </div>
          <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{tr('Máx. 400 ft', 'Max 400 ft', 'Máx. 400 ft')}</span>
            <span className="text-[15px] font-bold font-data" style={{ color: 'var(--z-cyan)' }}>
              {maxAloft !== null ? `${maxAloft} kt` : '—'}
            </span>
          </div>
        </div>

        {/* Multi-layer 24h wind curve */}
        <div className="rounded-2xl p-3 flex flex-col gap-2" style={{ background: 'var(--z-surface)' }}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[92px]" preserveAspectRatio="none">
            <defs>
              <linearGradient id="wind-sfc-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34c759" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#34c759" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="0" y1={H * 0.33} x2={W} y2={H * 0.33} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
            <line x1="0" y1={H * 0.66} x2={W} y2={H * 0.66} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
            {sfcPoly && <polygon points={`0,${H} ${sfcPoly} ${W},${H}`} fill="url(#wind-sfc-grad)" />}
            {gustPoly && <polyline points={gustPoly} fill="none" stroke="#ff9500" strokeWidth="1.8" strokeDasharray="4 3" strokeLinecap="round" />}
            {aloftPoly && <polyline points={aloftPoly} fill="none" stroke="#007aff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
            {sfcPoly && <polyline points={sfcPoly} fill="none" stroke="#34c759" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
          <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--z-muted)' }}>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: '#34c759' }} />{tr('Superficie', 'Surface', 'Superfície')}</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: '#ff9500' }} />{tr('Ráfagas', 'Gusts', 'Rajadas')}</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: '#007aff' }} />400 ft</span>
            </div>
            <span className="font-data">{tr('Escala', 'Scale', 'Escala')} 0–{chartMax} kt</span>
          </div>
        </div>
      </div>

      {/* Scrollable Table Container */}
      <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="min-w-max pb-1 flex flex-col">
          {/* Row: HORA */}
          <div className="flex items-stretch border-b border-[var(--z-border)] bg-[var(--z-surface)]">
            <div className="sticky left-0 z-10 w-16 shrink-0 bg-[var(--z-surface)] px-2 py-1.5 flex items-center border-r border-[var(--z-border)]">
              <span className="text-[9px] uppercase font-bold tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Hora', 'Hour', 'Hora')}<br />{zoneLabel(clock)}</span>
            </div>
            {forecast.map((h, i) => {
              const hr = placeHour(h.time, clock);
              const ampm = hr >= 12 ? 'pm' : 'am';
              const hr12 = hr % 12 || 12;
              return (
                <div key={i} className="w-9 shrink-0 py-1 flex flex-col items-center justify-center">
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--z-text)', lineHeight: '1' }}>{hr12}</span>
                  <span className="text-[8px] font-bold uppercase" style={{ color: 'var(--z-muted)', lineHeight: '1', marginTop: '2px' }}>{ampm}</span>
                </div>
              );
            })}
          </div>

          {/* Row: Dirección */}
          <div className="flex items-stretch border-b border-[var(--z-border)]">
            <div className="sticky left-0 z-10 w-16 shrink-0 bg-[var(--z-card)] px-2 py-1 flex items-center border-r border-[var(--z-border)]">
              <span className="text-[10px] font-medium" style={{ color: 'var(--z-muted)' }}>Dir</span>
            </div>
            {forecast.map((h, i) => (
              <div key={i} className="w-9 shrink-0 py-1 flex items-center justify-center">
                <div style={{ transform: `rotate(${h.direction}deg)` }}>
                  <Navigation className="w-3 h-3" style={{ color: 'var(--z-muted)', opacity: 0.65 }} />
                </div>
              </div>
            ))}
          </div>

          {/* Row: Viento SFC */}
          <div className="flex items-stretch border-b border-[var(--z-border)]">
            <div className="sticky left-0 z-10 w-16 shrink-0 bg-[var(--z-card)] px-2 py-1 flex items-center border-r border-[var(--z-border)]">
              <span className="text-[10px] font-medium" style={{ color: 'var(--z-text)' }}>{tr('Viento', 'Wind', 'Vento')}</span>
            </div>
            {forecast.map((h, i) => {
              const cfg = getStateFromSpeed(h.speed10m);
              return (
                <div key={i} className="w-9 shrink-0 py-1 flex items-center justify-center">
                  <span className="text-[12px] font-semibold font-data" style={{ color: cfg.color }}>
                    {kt(h.speed10m)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Row: Ráfagas SFC */}
          <div className="flex items-stretch border-b border-[var(--z-border)]">
            <div className="sticky left-0 z-10 w-16 shrink-0 bg-[var(--z-card)] px-2 py-1 flex items-center border-r border-[var(--z-border)]">
              <span className="text-[10px] font-medium" style={{ color: 'var(--z-text)' }}>{tr('Ráfagas', 'Gusts', 'Rajadas')}</span>
            </div>
            {forecast.map((h, i) => {
              const cfg = getStateFromSpeed(h.gusts);
              return (
                <div key={i} className="w-9 shrink-0 py-1 flex items-center justify-center">
                  <span className="text-[12px] font-semibold font-data" style={{ color: cfg.color }}>
                    {h.gusts === null ? '—' : kt(h.gusts)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Row: Viento 400ft */}
          <div className="flex items-stretch">
            <div className="sticky left-0 z-10 w-16 shrink-0 bg-[var(--z-card)] px-2 py-1 flex items-center border-r border-[var(--z-border)]">
              <span className="text-[10px] font-semibold" style={{ color: 'var(--color-system-blue)' }}>400 ft</span>
            </div>
            {forecast.map((h, i) => {
              const cfg = getStateFromSpeed(h.speed120m);
              return (
                <div key={i} className="w-9 shrink-0 py-1 flex items-center justify-center">
                  <span className="text-[12px] font-semibold font-data" style={{ color: cfg.color }}>
                    {h.speed120m === null ? '—' : kt(h.speed120m)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

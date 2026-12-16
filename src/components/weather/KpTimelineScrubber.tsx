"use client";
// KpTimelineScrubber — Interactive Apple-style Kp forecast bar chart + scrubber.

import { useState } from "react";
import { formatKpBlock, KP_KIND_LABEL } from '@/lib/kpFormat';
import { KpForecastHour } from "@/store/useStore";
import { Activity } from "lucide-react";
import { useTranslation } from "@/lib/i18n/useTranslation";

interface KpTimelineScrubberProps {
  kpForecast: KpForecastHour[];
}

function kpColor(kp: number): string {
  if (kp >= 5) return 'var(--color-system-red)';
  if (kp >= 4) return 'var(--color-system-orange)';
  return 'var(--color-system-green)';
}

export default function KpTimelineScrubber({ kpForecast }: KpTimelineScrubberProps) {
  const { tr } = useTranslation();
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (!kpForecast || kpForecast.length === 0) return null;

  const safeIdx = Math.min(selectedIndex, kpForecast.length - 1);
  const currentData = kpForecast[safeIdx];
  const kp = currentData.kp;
  const color = kpColor(kp);
  const statusText = kp >= 5 ? tr('Tormenta', 'Storm', 'Tempestade') : kp >= 4 ? tr('Activo', 'Active', 'Ativo') : 'Normal';
  const blockStr = formatKpBlock(currentData.time)
    .replace(/^Hoy\b/, tr('Hoy', 'Today', 'Hoje'))
    .replace(/^Mañana\b/, tr('Mañana', 'Tomorrow', 'Amanhã'))
    .replace(/^Ayer\b/, tr('Ayer', 'Yesterday', 'Ontem'));
  const rawKind = currentData.kind ? KP_KIND_LABEL[currentData.kind] : '';
  const kindStr =
    rawKind === 'Observado' ? tr('Observado', 'Observed', 'Observado')
    : rawKind === 'Estimado' ? tr('Estimado', 'Estimated', 'Estimado')
    : rawKind === 'Pronosticado' ? tr('Pronosticado', 'Forecast', 'Previsto')
    : rawKind;
  const maxKp = Math.max(...kpForecast.map((k) => k.kp));
  const minKp = Math.min(...kpForecast.map((k) => k.kp));

  return (
    <div
      className="rounded-[24px] p-4 flex flex-col gap-3.5 shadow-sm theme-transition"
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4" style={{ color }} />
          <div>
            <h3 className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>{tr('Pronóstico de Kp', 'Kp Forecast', 'Previsão de Kp')}</h3>
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
              {blockStr}{kindStr ? ` · ${kindStr}` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
            style={{ background: `${color}1e`, color }}
          >
            {statusText}
          </span>
          <span className="text-[26px] font-bold leading-none tabular-nums font-data" style={{ color }}>
            {kp.toFixed(1)}
          </span>
        </div>
      </div>

      {/* Interactive bar chart across all forecast blocks */}
      <div className="rounded-2xl p-3 flex flex-col gap-2" style={{ background: 'var(--z-surface)' }}>
        <div className="relative h-28 flex items-end gap-1 pt-2">
          {/* Threshold line at Kp 4.5 (50% height on 0–9 scale) */}
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed"
            style={{ bottom: '50%', borderColor: 'rgba(255,149,0,0.45)' }}
          />
          {kpForecast.map((item, idx) => {
            const pct = Math.max(8, Math.min(100, Math.round((item.kp / 9) * 100)));
            const active = idx === safeIdx;
            const c = kpColor(item.kp);
            return (
              <button
                key={`${item.time}-${idx}`}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className="flex-1 h-full flex items-end justify-center group"
                title={`Kp ${item.kp.toFixed(1)} · ${formatKpBlock(item.time)}`}
                aria-label={`Kp ${item.kp.toFixed(1)}`}
              >
                <div
                  className="w-full max-w-[18px] rounded-t-md transition-all"
                  style={{
                    height: `${pct}%`,
                    background: c,
                    opacity: active ? 1 : 0.45,
                    boxShadow: active ? `0 0 10px ${c}66` : 'none',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Scrubber */}
        <input
          type="range"
          min="0"
          max={kpForecast.length - 1}
          step="1"
          value={safeIdx}
          onChange={(e) => setSelectedIndex(parseInt(e.target.value, 10))}
          className="w-full accent-[var(--color-system-blue)] h-1.5 bg-[var(--z-border)] rounded-lg appearance-none cursor-pointer"
        />

        <div className="flex justify-between text-[10px] font-data" style={{ color: 'var(--z-muted)' }}>
          <span>{tr('Mín.', 'Min.', 'Mín.')} {minKp.toFixed(1)}</span>
          <span>{tr('Línea alerta: Kp 4.5', 'Alert threshold: Kp 4.5', 'Linha de alerta: Kp 4.5')}</span>
          <span>{tr('Máx.', 'Max.', 'Máx.')} {maxKp.toFixed(1)}</span>
        </div>
      </div>
    </div>
  );
}

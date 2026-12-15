"use client";
// KpMultiSourcePanel — Apple-style full-screen geomagnetic Kp detail view.
// Compares 3 independent real-time Kp readings side-by-side so the pilot can
// confirm reliability before flying, plus 0–9 scale gauge and forecast timeline.

import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, AlertTriangle, RefreshCw, Compass } from 'lucide-react';
import type { KpForecastHour } from '@/store/useStore';
import type { KpMultiSourcePayload } from '@/app/api/kp-sources/route';
import { formatKpBlock } from '@/lib/kpFormat';
import KpTimelineScrubber from '@/components/weather/KpTimelineScrubber';

// Same thresholds as the GO / CAUTION verdict (the pilot's own Kp limit), so
// this screen never says "tranquilo" while the home card says caution.
function kpTone(kp: number | null, limits: { kpStorm: number; kpWarn: number }): { color: string; label: string; advice: string } {
  if (kp === null) return { color: 'var(--color-system-orange)', label: 'Sin lectura', advice: 'Verifica el estado geomagnético antes de despegar.' };
  const storm = kp >= 5 ? ` · Tormenta G${Math.min(5, Math.floor(kp) - 4)}` : '';
  if (kp > limits.kpStorm) return { color: kp >= 5 ? 'var(--color-system-red)' : 'var(--color-system-orange)', label: `Sobre tu límite${storm}`, advice: `Kp por encima de tu límite (${limits.kpStorm.toFixed(1)}). Posible deriva de GPS y brújula: mantén línea de vista.` };
  if (storm) return { color: 'var(--color-system-orange)', label: `Dentro de tu límite${storm}`, advice: 'Tormenta geomagnética, aunque dentro de tu límite: vigila la brújula y el GPS.' };
  if (kp > limits.kpWarn) return { color: 'var(--color-system-orange)', label: 'Actividad moderada', advice: 'Dentro de tu límite, pero vigila la brújula y el GPS.' };
  return { color: 'var(--color-system-green)', label: 'Tranquilo', advice: 'Campo geomagnético estable. Señal GNSS y brújula confiables para operar.' };
}

function fmtIsoShort(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}

export default function KpMultiSourcePanel({
  kpIndex,
  kpTime,
  kpSource,
  kpForecast,
  limits,
}: {
  limits: { kpStorm: number; kpWarn: number };
  kpIndex: number | null;
  kpTime?: string | null;
  kpSource?: string | null;
  kpForecast?: KpForecastHour[];
}) {
  const [multi, setMulti] = useState<KpMultiSourcePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch('/api/kp-sources', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: KpMultiSourcePayload | null) => setMulti(d))
      .catch(() => setMulti(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let alive = true;
    fetch('/api/kp-sources', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: KpMultiSourcePayload | null) => { if (alive) setMulti(d); })
      .catch(() => { if (alive) setMulti(null); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  // The verdict's Kp, so the big number matches the home card; the other readings are listed below.
  const displayKp = kpIndex ?? multi?.consensusKp ?? null;
  const tone = kpTone(displayKp, limits);
  const pct = displayKp != null ? Math.max(0, Math.min(100, (displayKp / 9) * 100)) : 0;
  const activeCount = multi?.sources.filter((s) => s.available).length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Apple-style Hero Kp Gauge */}
      <section
        className="rounded-[24px] p-5 flex flex-col gap-4"
        style={{
          background: 'var(--z-card)',
          border: `1px solid ${tone.color}55`,
          boxShadow: 'var(--z-shadow)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
              Kp actual
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-[48px] font-bold leading-none tabular-nums tracking-tight" style={{ color: tone.color }}>
                {displayKp === null ? '—' : displayKp.toFixed(1)}
              </span>
              <span className="text-[14px] font-semibold" style={{ color: 'var(--z-muted)' }}>/ 9.0</span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span
              className="px-3 py-1 rounded-full text-[12px] font-semibold"
              style={{ background: `${tone.color}20`, color: tone.color }}
            >
              {tone.label}
            </span>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-full"
              style={{ color: 'var(--z-muted)', background: 'var(--z-surface)' }}
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /> Actualizar
            </button>
          </div>
        </div>

        {/* 0-9 Kp Gradient Scale Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="relative h-3 rounded-full overflow-hidden" style={{ background: 'linear-gradient(90deg, #34c759 0%, #34c759 38%, #ff9500 50%, #ff3b30 68%, #9333ea 100%)' }}>
            {displayKp !== null && (
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white shadow-md"
                style={{ left: `${pct}%`, border: `2.5px solid ${tone.color}` }}
              />
            )}
          </div>
          <div className="flex justify-between text-[10px] font-data" style={{ color: 'var(--z-muted)' }}>
            <span>0 Tranquilo</span>
            <span>3 Normal</span>
            <span>5 Tormenta</span>
            <span>9 Extrema</span>
          </div>
        </div>

        <p className="text-[13px] leading-snug" style={{ color: 'var(--z-text)' }}>
          {tone.advice}
        </p>
        {kpSource?.includes('guardada') && kpTime && (
          <p className="text-[11px]" style={{ color: 'var(--color-system-orange)' }}>
            Lectura base guardada · {formatKpBlock(kpTime)}
          </p>
        )}
      </section>

      {/* Multi-source comparison */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
            Verificación cruzada ({activeCount}/3 redes)
          </p>
          {multi?.spread != null && (
            <span className="flex items-center gap-1 text-[11px] font-medium" style={{ color: multi.spread <= 1.2 ? 'var(--color-system-green)' : 'var(--color-system-orange)' }}>
              {multi.spread <= 1.2 ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              {multi.spread <= 1.2 ? 'Lecturas consistentes' : `Diferencia ±${multi.spread.toFixed(1)}`}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {loading && !multi ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="h-[70px] rounded-[20px] animate-pulse" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }} />
            ))
          ) : (
            (multi?.sources ?? []).map((src) => {
              const t = kpTone(src.kp, limits);
              return (
                <div
                  key={src.id}
                  className="rounded-[20px] p-3.5 flex items-center gap-3"
                  style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
                >
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ background: src.available ? `${t.color}1c` : 'var(--z-surface)', color: src.available ? t.color : 'var(--z-muted)' }}
                  >
                    <Activity className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>{src.label}</p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>
                      {src.cadence}{src.time ? ` · ${fmtIsoShort(src.time)}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[22px] font-bold tabular-nums leading-none" style={{ color: src.available ? t.color : 'var(--z-muted)' }}>
                      {src.available && src.kp !== null ? src.kp.toFixed(1) : '—'}
                    </p>
                    <p className="text-[10px] font-semibold mt-0.5" style={{ color: src.available ? t.color : 'var(--z-muted)' }}>
                      {src.scale ? src.scale : src.available ? t.label : 'Sin respuesta'}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Forecast timeline */}
      {kpForecast && kpForecast.length > 0 && <KpTimelineScrubber kpForecast={kpForecast} />}

      {/* Practical reference for drone pilots */}
      <section className="rounded-[20px] p-4 flex flex-col gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
          <p className="text-[13px] font-semibold" style={{ color: 'var(--z-text)' }}>Cómo afecta el Kp a tu dron</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <div className="rounded-xl p-2.5" style={{ background: 'var(--z-surface)' }}>
            <p className="font-bold" style={{ color: 'var(--color-system-green)' }}>Kp 0 – 3</p>
            <p className="mt-0.5" style={{ color: 'var(--z-muted)' }}>Estable. GPS y retorno a casa normales.</p>
          </div>
          <div className="rounded-xl p-2.5" style={{ background: 'var(--z-surface)' }}>
            <p className="font-bold" style={{ color: 'var(--color-system-orange)' }}>Kp 4</p>
            <p className="mt-0.5" style={{ color: 'var(--z-muted)' }}>Activo. Vigila deriva y señal de satélites.</p>
          </div>
          <div className="rounded-xl p-2.5" style={{ background: 'var(--z-surface)' }}>
            <p className="font-bold" style={{ color: 'var(--color-system-red)' }}>Kp 5+</p>
            <p className="mt-0.5" style={{ color: 'var(--z-muted)' }}>Tormenta. Riesgo real de pérdida de GPS.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

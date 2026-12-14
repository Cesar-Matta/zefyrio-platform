"use client";
import { useEffect, useState } from 'react';
import { CONSTELLATIONS, type GnssHour } from '@/lib/gnssTypes';

// Higher mask = more sky blocked by trees or buildings around the pilot.
const MASKS = [
  { deg: 5, label: 'Cielo abierto' },
  { deg: 15, label: 'Con árboles' },
  { deg: 25, label: 'Entre edificios' },
] as const;

const hourLabel = (iso: string) => {
  const h = new Date(iso).getHours();
  return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
};

type State = { key: string; hours: GnssHour[]; failed: boolean };

export default function GnssHours({ lat, lon }: { lat: number; lon: number }) {
  const [mask, setMask] = useState<number>(5);
  const [sel, setSel] = useState(0);
  const [state, setState] = useState<State | null>(null);
  // ~1 km grid: the sky barely changes within it, and it keeps the cache warm.
  const la = Math.round(lat * 100) / 100;
  const lo = Math.round(lon * 100) / 100;
  const key = `${la},${lo},${mask}`;

  useEffect(() => {
    let off = false;
    fetch(`/api/gnss?lat=${la}&lon=${lo}&mask=${mask}`)
      .then(r => (r.ok ? r.json() : null))
      .then((d: { hours?: GnssHour[] } | null) => {
        if (!off) setState({ key, hours: d?.hours ?? [], failed: !d?.hours?.length });
      })
      .catch(() => { if (!off) setState({ key, hours: [], failed: true }); });
    return () => { off = true; };
  }, [la, lo, mask, key]);

  const loading = !state || state.key !== key;
  const hours = loading ? [] : state.hours;
  const max = Math.max(1, ...hours.map(h => h.total));
  const pick = hours[Math.min(sel, hours.length - 1)];

  return (
    <section className="z-card rounded-xl p-4 flex flex-col gap-3" style={{ border: '1px solid var(--z-border)' }} aria-label="Satélites GNSS por hora">
      <div>
        <h3 className="text-sm font-medium" style={{ color: 'var(--z-text)' }}>Satélites a la vista por hora</h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--z-muted)' }}>GPS, GLONASS, Galileo y BeiDou sobre el horizonte, calculados con sus órbitas públicas (CelesTrak).</p>
      </div>

      <div className="flex gap-1.5" role="radiogroup" aria-label="Qué tapa el cielo donde vuelas">
        {MASKS.map(m => (
          <button
            key={m.deg}
            type="button"
            role="radio"
            aria-checked={mask === m.deg}
            onClick={() => setMask(m.deg)}
            className="flex-1 min-h-11 rounded-lg text-xs font-medium px-2"
            style={{
              border: '1px solid var(--z-border)',
              background: mask === m.deg ? 'var(--z-text)' : 'transparent',
              color: mask === m.deg ? 'var(--z-card)' : 'var(--z-text)',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-xs" style={{ color: 'var(--z-muted)' }}>Calculando satélites…</p>
      ) : state.failed ? (
        <p className="text-xs" style={{ color: 'var(--color-system-orange)' }}>No pudimos leer las órbitas ahora (CelesTrak no responde). Inténtalo más tarde.</p>
      ) : (
        <>
          <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-0.5 min-w-max items-end h-24">
              {hours.map((h, i) => (
                <button
                  key={h.time}
                  type="button"
                  onClick={() => setSel(i)}
                  aria-pressed={sel === i}
                  aria-label={`${hourLabel(h.time)}: ${h.total} satélites`}
                  className="w-9 h-full shrink-0 flex flex-col items-center justify-end gap-1"
                >
                  <span className="text-[10px] font-semibold leading-none" style={{ color: 'var(--z-text)' }}>{h.total}</span>
                  <span
                    className="w-6 rounded-sm"
                    style={{ height: `${Math.max(8, (h.total / max) * 52)}px`, background: sel === i ? 'var(--z-text)' : 'var(--z-muted)', opacity: sel === i ? 1 : 0.5 }}
                  />
                  <span className="text-[10px] leading-none" style={{ color: 'var(--z-muted)' }}>{hourLabel(h.time)}</span>
                </button>
              ))}
            </div>
          </div>
          {pick && (
            <p className="text-xs" style={{ color: 'var(--z-text)' }} aria-live="polite">
              <strong>{hourLabel(pick.time)}: {pick.total} satélites</strong> — {CONSTELLATIONS.map(c => `${c} ${pick.counts[c]}`).join(' · ')}
            </p>
          )}
          <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
            Son los que están en el cielo, no los que tu dron enganchará: depende también de su receptor y de lo que tengas alrededor. Con Kp alto la posición falla aunque haya muchos.
          </p>
        </>
      )}
    </section>
  );
}

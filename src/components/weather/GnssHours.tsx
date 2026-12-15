"use client";
import { useEffect, useState } from 'react';
import { CONSTELLATIONS, type GnssHour } from '@/lib/gnssTypes';
import { usePilotSettings } from '@/components/profile/usePilotData';
import { useTranslation } from '@/lib/i18n/useTranslation';

const hourLabel = (iso: string) => {
  const h = new Date(iso).getHours();
  return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
};

type State = { key: string; hours: GnssHour[]; failed: boolean };

export default function GnssHours({ lat, lon }: { lat: number; lon: number }) {
  const { tr } = useTranslation();
  const settings = usePilotSettings();
  const masksLoc = [
    { deg: 5, label: tr('Cielo abierto (5°)', 'Open sky (5°)', 'Céu aberto (5°)') },
    { deg: 15, label: tr('Árboles (15°)', 'Trees (15°)', 'Árvores (15°)') },
    { deg: 25, label: tr('Edificios (25°)', 'Buildings (25°)', 'Prédios (25°)') },
  ];
  const minSats = settings.minSatellites ?? 10;
  const activeConsts = settings.gnssConstellations?.length
    ? CONSTELLATIONS.filter((c) => settings.gnssConstellations!.includes(c))
    : [...CONSTELLATIONS];

  const [mask, setMask] = useState<number>(settings.gnssMaskDeg ?? 5);
  const [sel, setSel] = useState(0);
  const [state, setState] = useState<State | null>(null);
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
  const hours = loading
    ? []
    : state.hours.map((h) => ({
        ...h,
        filteredTotal: activeConsts.reduce((sum, c) => sum + (h.counts[c] ?? 0), 0),
      }));
  const max = Math.max(1, ...hours.map(h => h.filteredTotal));
  const pick = hours[Math.min(sel, hours.length - 1)];

  return (
    <section className="z-card rounded-[22px] p-4 flex flex-col gap-3" style={{ border: '1px solid var(--z-border)' }} aria-label={tr('Satélites GNSS por hora', 'Hourly GNSS satellites', 'Satélites GNSS por hora')}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-bold" style={{ color: 'var(--z-text)' }}>{tr('Satélites a la vista por hora', 'Visible satellites by hour', 'Satélites visíveis por hora')}</h3>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
            {tr('Constelaciones activas:', 'Active constellations:', 'Constelações ativas:')} {activeConsts.join(', ')} · {tr('mínimo:', 'min:', 'mínimo:')} {minSats} sat.
          </p>
        </div>
      </div>

      <div className="flex gap-1.5" role="radiogroup" aria-label={tr('Entorno del cielo', 'Sky obstruction', 'Obstrução do céu')}>
        {masksLoc.map(m => (
          <button
            key={m.deg}
            type="button"
            role="radio"
            aria-checked={mask === m.deg}
            onClick={() => setMask(m.deg)}
            className="flex-1 min-h-10 rounded-xl text-[11px] font-semibold px-2 transition"
            style={{
              border: '1px solid var(--z-border)',
              background: mask === m.deg ? 'var(--z-cyan)' : 'var(--z-surface)',
              color: mask === m.deg ? '#ffffff' : 'var(--z-text)',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-xs py-4 text-center" style={{ color: 'var(--z-muted)' }}>{tr('Calculando satélites…', 'Calculating satellites…', 'Calculando satélites…')}</p>
      ) : state.failed ? (
        <p className="text-xs" style={{ color: 'var(--color-system-orange)' }}>{tr('No pudimos leer las órbitas ahora. Inténtalo más tarde.', 'Could not load satellite orbits right now. Try later.', 'Não foi possível carregar as órbitas agora. Tente mais tarde.')}</p>
      ) : (
        <>
          <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-1 min-w-max items-end h-28 pt-2">
              {hours.map((h, i) => {
                const below = h.filteredTotal < minSats;
                const barColor = below ? 'var(--color-system-orange)' : sel === i ? 'var(--z-cyan)' : 'var(--color-system-green)';
                return (
                  <button
                    key={h.time}
                    type="button"
                    onClick={() => setSel(i)}
                    aria-pressed={sel === i}
                    aria-label={`${hourLabel(h.time)}: ${h.filteredTotal} satélites`}
                    className="w-9 h-full shrink-0 flex flex-col items-center justify-end gap-1"
                  >
                    <span className="text-[10px] font-bold font-data leading-none" style={{ color: below ? 'var(--color-system-orange)' : 'var(--z-text)' }}>
                      {h.filteredTotal}
                    </span>
                    <span
                      className="w-6 rounded-t-md transition-all"
                      style={{ height: `${Math.max(10, (h.filteredTotal / max) * 64)}px`, background: barColor, opacity: sel === i ? 1 : 0.6 }}
                    />
                    <span className="text-[10px] leading-none" style={{ color: 'var(--z-muted)' }}>{hourLabel(h.time)}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {pick && (
            <div className="rounded-xl p-3 text-[12px]" style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }} aria-live="polite">
              <strong style={{ color: pick.filteredTotal < minSats ? 'var(--color-system-orange)' : 'var(--color-system-green)' }}>
                {hourLabel(pick.time)}: {pick.filteredTotal} satélites {pick.filteredTotal < minSats ? '(bajo tu mínimo)' : '(óptimo)'}
              </strong>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
                {activeConsts.map(c => `${c} ${pick.counts[c]}`).join(' · ')}
              </p>
            </div>
          )}
          <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
            Son los satélites sobre el horizonte según tus constelaciones elegidas en Configuración. Con Kp alto la posición falla aunque haya muchos.
          </p>
        </>
      )}
    </section>
  );
}

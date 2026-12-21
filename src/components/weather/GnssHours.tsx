"use client";
// GnssHours — Full-screen vertical GNSS satellite coverage dashboard (ES / EN / PT).

import { useEffect, useState } from 'react';
import { Satellite, ShieldCheck, AlertTriangle } from 'lucide-react';
import { CONSTELLATIONS, type GnssHour } from '@/lib/gnssTypes';
import { usePilotSettings } from '@/components/profile/usePilotData';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { placeHour12, zoneLabel } from '@/lib/placeTime';
import { usePlaceClock } from '@/lib/usePlaceClock';

const CONST_COLORS: Record<string, string> = {
  GPS: '#0ea5e9',
  GLONASS: '#8b5cf6',
  Galileo: '#22c55e',
  BeiDou: '#f59e0b',
};

type State = { key: string; hours: GnssHour[]; failed: boolean };

export default function GnssHours({ lat, lon }: { lat: number; lon: number }) {
  const { tr } = useTranslation();
  const settings = usePilotSettings();
  const clock = usePlaceClock();
  const hourLabel = (t: string) => placeHour12(t, clock);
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
  const pick = hours[Math.min(sel, Math.max(0, hours.length - 1))];
  const pickBelow = pick ? pick.filteredTotal < minSats : false;

  return (
    <div className="flex flex-col gap-4" aria-label={tr('Satélites GNSS por hora', 'Hourly GNSS satellites', 'Satélites GNSS por hora')}>
      {/* Hero Summary Card */}
      <section
        className="rounded-[24px] p-5 flex flex-col gap-4"
        style={{
          background: pick
            ? pickBelow
              ? 'linear-gradient(155deg, rgba(255,149,0,0.16) 0%, var(--z-card) 75%)'
              : 'linear-gradient(155deg, rgba(52,199,89,0.14) 0%, var(--z-card) 75%)'
            : 'var(--z-card)',
          border: '1px solid var(--z-border)',
          boxShadow: 'var(--z-shadow)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
              <Satellite className="w-3.5 h-3.5" style={{ color: 'var(--z-cyan)' }} />
              {pick ? `${hourLabel(pick.time)} ${zoneLabel(clock)} · ${tr('Satélites visibles', 'Visible satellites', 'Satélites visíveis')}` : tr('Satélites visibles', 'Visible satellites', 'Satélites visíveis')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className="text-[46px] font-extrabold leading-none tabular-nums tracking-tight"
                style={{ color: pick ? (pickBelow ? 'var(--color-system-orange)' : 'var(--color-system-green)') : 'var(--z-text)' }}
              >
                {pick ? pick.filteredTotal : '—'}
              </span>
              <span className="text-[13px] font-semibold" style={{ color: 'var(--z-muted)' }}>
                {tr(`satélites (mín. ${minSats})`, `satellites (min ${minSats})`, `satélites (mín. ${minSats})`)}
              </span>
            </div>
          </div>
          {pick && (
            <span
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold shrink-0"
              style={{
                background: pickBelow ? 'rgba(255,149,0,0.18)' : 'rgba(52,199,89,0.18)',
                color: pickBelow ? 'var(--color-system-orange)' : 'var(--color-system-green)',
              }}
            >
              {pickBelow ? <AlertTriangle className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              {pickBelow ? tr('Bajo tu mínimo', 'Below minimum', 'Abaixo do mínimo') : tr('Óptimo', 'Optimal', 'Ótimo')}
            </span>
          )}
        </div>

        {/* Sky mask selector */}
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

        {/* Constellation breakdown grid */}
        {pick && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {activeConsts.map((c) => {
              const cnt = pick.counts[c] ?? 0;
              const color = CONST_COLORS[c] ?? 'var(--z-cyan)';
              const pct = Math.min(100, Math.round((cnt / 14) * 100));
              return (
                <div key={c} className="rounded-2xl p-3 flex flex-col gap-1.5" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold" style={{ color }}>{c}</span>
                    <span className="text-[15px] font-extrabold font-data" style={{ color: 'var(--z-text)' }}>{cnt}</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--z-border)' }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Vertical Hourly Breakdown filling the full screen */}
      <section
        className="rounded-[24px] p-4 flex flex-col gap-2.5"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[13px] font-bold" style={{ color: 'var(--z-text)' }}>
            {tr('Cobertura hora por hora (24 h)', 'Hour-by-hour coverage (24 h)', 'Cobertura hora a hora (24 h)')}
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
            {activeConsts.join(' · ')}
          </span>
        </div>

        {loading ? (
          <p className="text-xs py-6 text-center" style={{ color: 'var(--z-muted)' }}>
            {tr('Calculando satélites…', 'Calculating satellites…', 'Calculando satélites…')}
          </p>
        ) : state.failed ? (
          <p className="text-xs py-4 text-center" style={{ color: 'var(--color-system-orange)' }}>
            {tr('No pudimos leer las órbitas ahora. Inténtalo más tarde.', 'Could not load satellite orbits right now. Try later.', 'Não foi possível carregar as órbitas agora. Tente mais tarde.')}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {hours.map((h, i) => {
              const below = h.filteredTotal < minSats;
              const active = sel === i;
              const barColor = below ? 'var(--color-system-orange)' : active ? 'var(--z-cyan)' : 'var(--color-system-green)';
              const widthPct = Math.max(10, Math.round((h.filteredTotal / max) * 100));
              return (
                <button
                  key={h.time}
                  type="button"
                  onClick={() => setSel(i)}
                  aria-pressed={active}
                  aria-label={`${hourLabel(h.time)}: ${h.filteredTotal} ${tr('satélites', 'satellites', 'satélites')}`}
                  className="w-full rounded-2xl px-3 py-2.5 flex items-center gap-3 text-left transition"
                  style={{
                    background: active ? 'var(--z-surface)' : 'transparent',
                    border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                  }}
                >
                  <span className="w-11 text-[12px] font-bold font-data shrink-0" style={{ color: active ? 'var(--z-cyan)' : 'var(--z-text)' }}>
                    {hourLabel(h.time)}
                  </span>

                  <div className="flex-1 flex flex-col gap-1 min-w-0">
                    <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${widthPct}%`, background: barColor }}
                      />
                    </div>
                    <span className="text-[10px] truncate font-data" style={{ color: 'var(--z-muted)' }}>
                      {activeConsts.map(c => `${c} ${h.counts[c] ?? 0}`).join(' · ')}
                    </span>
                  </div>

                  <div className="text-right shrink-0 w-16">
                    <span className="text-[15px] font-extrabold font-data block leading-none" style={{ color: barColor }}>
                      {h.filteredTotal}
                    </span>
                    <span className="text-[9px] font-semibold" style={{ color: 'var(--z-muted)' }}>
                      {below ? tr('Bajo', 'Low', 'Baixo') : tr('Óptimo', 'Optimal', 'Ótimo')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <p className="text-[11px] px-1 pt-1 leading-relaxed" style={{ color: 'var(--z-muted)' }}>
          {tr(
            'Son los satélites sobre el horizonte según tus constelaciones elegidas en Configuración. Con Kp alto la posición puede derivar aunque haya muchos.',
            'Satellites above the horizon for the constellations selected in Settings. During high Kp storms, GPS lock may still drift even with many satellites.',
            'Satélites acima do horizonte para as constelações escolhidas em Configurações. Com Kp alto a posição pode derivar mesmo com muitos satélites.'
          )}
        </p>
      </section>
    </div>
  );
}

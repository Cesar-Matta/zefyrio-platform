"use client";
import { useEffect, useState } from 'react';
import { CONSTELLATIONS, type GnssHour } from '@/lib/gnssTypes';
import { usePilotSettings, usePilotData, useActiveDrone, savePilotSettings } from '@/components/profile/usePilotData';
import { droneLabel } from '@/lib/api/pilot';
import { constellationsFor, type Gnss } from '@/lib/droneGnss';

const MASKS = [
  { deg: 5, label: 'Cielo abierto (5°)' },
  { deg: 15, label: 'Árboles (15°)' },
  { deg: 25, label: 'Edificios (25°)' },
] as const;

const hourLabel = (iso: string) => {
  const h = new Date(iso).getHours();
  return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
};

type State = { key: string; hours: GnssHour[]; failed: boolean };

export default function GnssHours({ lat, lon }: { lat: number; lon: number }) {
  const settings = usePilotSettings();
  const { drones } = usePilotData();
  const usual = useActiveDrone();
  const minSats = settings.minSatellites ?? 10;
  const inUse = drones.filter((d) => !d.retired);
  // '' = no drone: the manual choice in Configuración.
  const [droneId, setDroneId] = useState<string | null>(null);
  const chosenId = droneId ?? usual?.id ?? '';
  const drone = inUse.find((d) => d.id === chosenId) ?? null;
  const gnss = constellationsFor(drone, settings);
  const activeConsts = CONSTELLATIONS.filter((c) => gnss.list.includes(c));
  const [saveNote, setSaveNote] = useState<string | null>(null);

  // A tap on a constellation is saved for this drone (or as the manual choice).
  const toggle = async (c: Gnss) => {
    const on = activeConsts.includes(c);
    if (on && activeConsts.length <= 1) return; // a drone always uses at least one
    const next = on ? activeConsts.filter((x) => x !== c) : CONSTELLATIONS.filter((x) => x === c || activeConsts.includes(x));
    const nextSettings = drone
      ? { ...settings, droneGnss: { ...(settings.droneGnss ?? {}), [drone.id]: next } }
      : { ...settings, gnssConstellations: next };
    setSaveNote(null);
    const where = await savePilotSettings(nextSettings);
    setSaveNote(where === 'account' ? 'Guardado en tu cuenta.' : where === 'device' ? 'Guardado en este equipo.' : 'No se guardó: sin conexión con tu cuenta. Inténtalo en un momento.');
  };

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
    <section className="z-card rounded-[22px] p-4 flex flex-col gap-3" style={{ border: '1px solid var(--z-border)' }} aria-label="Satélites GNSS por hora">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-bold" style={{ color: 'var(--z-text)' }}>Satélites a la vista por hora</h3>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
            Solo se cuentan los satélites que tu dron puede usar · mínimo configurado: {minSats} sat.
          </p>
        </div>
      </div>

      <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: 'var(--z-surface)' }}>
        <label className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--z-text)' }}>
          <span className="shrink-0">Tu dron</span>
          <select
            value={chosenId}
            onChange={(e) => { setDroneId(e.target.value); setSaveNote(null); }}
            className="flex-1 min-w-0 rounded-lg px-2 py-1.5 text-[13px]"
            style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
            aria-label="Dron para contar satélites"
          >
            {inUse.map((d) => <option key={d.id} value={d.id}>{droneLabel(d)}</option>)}
            <option value="">Sin dron (elegir a mano)</option>
          </select>
        </label>
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Constelaciones que usa tu dron">
          {CONSTELLATIONS.map((c) => {
            const on = activeConsts.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(c)}
                className="h-9 rounded-xl text-[11px] font-bold transition"
                style={{
                  background: on ? 'var(--z-cyan)' : 'var(--z-card)',
                  color: on ? '#ffffff' : 'var(--z-muted)',
                  border: `1px solid ${on ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                }}
              >
                {c}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] leading-snug" style={{ color: 'var(--z-muted)' }}>
          {gnss.origin === 'saved' ? 'Tu elección para este dron. Toca una constelación para cambiarla.'
            : gnss.origin === 'preset' && gnss.preset ? `Según la ficha del fabricante (${gnss.preset.source}). Toca para cambiarla si tu dron es distinto.`
            : drone ? 'No tenemos confirmado este modelo: marca las constelaciones que dice el manual de tu dron.'
            : gnss.origin === 'manual' ? 'Tu elección manual. Toca una constelación para cambiarla.'
            : 'Contando las cuatro constelaciones. Marca solo las que usa tu dron.'}
          {gnss.origin === 'preset' && gnss.preset?.note ? ` ${gnss.preset.note}` : ''}
          {saveNote ? ` ${saveNote}` : ''}
        </p>
      </div>

      <div className="flex gap-1.5" role="radiogroup" aria-label="Qué tapa el cielo donde vuelas">
        {MASKS.map(m => (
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
        <p className="text-xs py-4 text-center" style={{ color: 'var(--z-muted)' }}>Calculando satélites…</p>
      ) : state.failed ? (
        <p className="text-xs" style={{ color: 'var(--color-system-orange)' }}>No pudimos leer las órbitas ahora. Inténtalo más tarde.</p>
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
                {activeConsts.length < CONSTELLATIONS.length ? ` · en todo el cielo hay ${pick.total}` : ''}
              </p>
            </div>
          )}
          <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
            Es un cálculo con las órbitas públicas de CelesTrak: los satélites que pasan sobre el horizonte, no los que el teléfono o el dron reciben en este momento. Con Kp alto la posición falla aunque haya muchos.
          </p>
        </>
      )}
    </section>
  );
}

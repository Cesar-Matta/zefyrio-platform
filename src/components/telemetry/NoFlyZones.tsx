"use client";
// NoFlyZones — Restricted airspace dashboard for drone operations
// Pulls nearby airspaces via /api/notams (OpenAIP, or the country's official
// AIP when OpenAIP is down) and groups them by severity for the pilot.

import { useState, useEffect } from 'react';
import { ShieldAlert, AlertOctagon, Ban, Lock, ChevronDown } from 'lucide-react';
import AlertDetailModal from '@/components/ui/AlertDetailModal';
import { AIRSPACE_SEVERITY, DRONE_AIRSPACE_RADIUS_NM } from '@/lib/airspace';
import { notamsUrl } from '@/lib/countryCode';
import { aipLabel, formatAirac, type AipBackupInfo } from '@/lib/airac';

interface AirspaceItem {
  properties: {
    notamNumber: string;
    airspaceType: number;
    typeLabel: string;
    distanceNm: number | null;
    notamEvent: {
      type?: string;
      text: string;
      effectiveStart: string;
      effectiveEnd: string;
      location: string;
    };
  };
}

const SEVERITY = AIRSPACE_SEVERITY;

const TONE_STYLES: Record<string, { border: string; bg: string; text: string; dot: string }> = {
  red:    { border: 'border-[var(--color-system-red)]/20',    bg: 'bg-[var(--color-system-red)]/10',    text: 'text-[var(--color-system-red)]',    dot: 'bg-[var(--color-system-red)]' },
  orange: { border: 'border-[var(--color-system-orange)]/40', bg: 'bg-[var(--color-system-orange)]/10', text: 'text-[var(--color-system-orange)]', dot: 'bg-[var(--color-system-orange)]' },
  amber:  { border: 'border-amber-500/40',  bg: 'bg-[var(--color-system-orange)]/10',  text: 'text-amber-600 dark:text-amber-400',  dot: 'bg-[var(--color-system-orange)]' },
  yellow: { border: 'border-yellow-500/40', bg: 'bg-yellow-500/10', text: 'text-yellow-600 dark:text-yellow-400', dot: 'bg-yellow-500' },
};

export default function NoFlyZones({ lat, lon }: { lat: number, lon: number }) {
  const [zones, setZones] = useState<AirspaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // False when the server could not confirm the airspace for this spot
  // (OpenAIP failed and no local data covers it).
  const [verified, setVerified] = useState(true);
  // Official AIP the server used as backup, if any.
  const [backup, setBackup] = useState<AipBackupInfo | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<AirspaceItem | null>(null);

  const ACCENT: Record<string, string> = {
    red: 'var(--color-system-red)', orange: 'var(--color-system-orange)', amber: 'var(--color-system-orange)', yellow: '#eab308',
  };

  const fmtDate = (iso?: string) => {
    if (!iso) return null;
    try { return new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }); }
    catch { return iso; }
  };

  useEffect(() => {
    if (lat == null || lon == null) return;
    const ctrl = new AbortController();

    // Drone-relevant radius: 15 nm (~28 km).
    // Consumer drones range 1-5 km, pro drones 10-30 km.
    // Anything beyond 15 nm is informational noise for a drone pilot.
    const DRONE_RADIUS_NM = DRONE_AIRSPACE_RADIUS_NM;

    notamsUrl(lat, lon, DRONE_RADIUS_NM)
      .then(url => fetch(url, { signal: ctrl.signal }))
      .then(r => r.json())
      .then((data: { items?: AirspaceItem[]; verified?: boolean; backup?: AipBackupInfo | null }) => {
        setVerified(data.verified !== false);
        setBackup(data.backup ?? null);
        const rawItems: AirspaceItem[] = data.items ?? [];
        // Defensive client-side filter: API sometimes returns farther zones.
        const items = rawItems.filter(z => {
          const d = z.properties.distanceNm;
          return d == null || d <= DRONE_RADIUS_NM;
        });
        items.sort((a, b) => {
          const ia = a.properties.distanceNm === 0 ? 0 : 1;
          const ib = b.properties.distanceNm === 0 ? 0 : 1;
          if (ia !== ib) return ia - ib;
          const pa = SEVERITY[a.properties.airspaceType]?.priority ?? 99;
          const pb = SEVERITY[b.properties.airspaceType]?.priority ?? 99;
          if (pa !== pb) return pa - pb;
          return (a.properties.distanceNm ?? 9999) - (b.properties.distanceNm ?? 9999);
        });
        setZones(items);
      })
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setError('No se pudo cargar el espacio aéreo');
      })
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [lat, lon]);


  const sourceLine = backup && (
    <p className="text-[9px] mt-1" style={{ color: 'var(--z-muted)' }}>
      Solo cubre zonas de {backup.countryName}.
      {backup.country === 'HN' && ' La cobertura de sitios sensibles (hospitales, embajadas, plantas eléctricas, etc.) puede estar incompleta: revisa siempre el entorno.'}
    </p>
  );

  // ─── Loading ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="rounded-3xl p-4 border animate-pulse" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
      <div className="flex items-center gap-2 mb-3">
        <ShieldAlert className="w-4 h-4 text-[var(--color-system-blue)] animate-pulse" />
        <span className="text-[10px] font-bold tracking-tight" style={{ color: 'var(--z-muted)' }}>
          Revisando zonas restringidas cercanas…
        </span>
      </div>
      <div className="h-10 rounded-lg" style={{ background: 'var(--z-surface)' }} />
    </div>
  );

  // ─── Error ──────────────────────────────────────────────────────────────────
  if (error) return (
    <div className="rounded-3xl p-4 border border-[var(--color-system-red)]/20 bg-[var(--color-system-red)]/10">
      <span className="text-[10px] font-bold text-[var(--color-system-red)]">⚠ {error}</span>
    </div>
  );

  // ─── Unknown: nothing found, but the source could not confirm it ─────────────
  if (zones.length === 0 && !verified) return (
    <div className="rounded-3xl p-4 border border-[var(--color-system-orange)]/30 bg-[var(--color-system-orange)]/10">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-[var(--color-system-orange)]/10 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-4 h-4 text-[var(--color-system-orange)]" />
        </div>
        <div>
          <h3 className="text-[11px] font-bold tracking-tight text-[var(--color-system-orange)]">
            Espacio aéreo sin verificar
          </h3>
          <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>
            No pudimos consultar las zonas restringidas de esta área. Revísalas en la fuente oficial antes de volar.
          </p>
        </div>
      </div>
    </div>
  );

  // ─── Clear sky ──────────────────────────────────────────────────────────────
  if (zones.length === 0) return (
    <div className="rounded-3xl p-4 border border-[var(--color-system-green)]/20 bg-[var(--color-system-green)]/10">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-[var(--color-system-green)]/10 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-4 h-4 text-[var(--color-system-green)]" />
        </div>
        <div>
          <h3 className="text-[11px] font-bold tracking-tight text-[var(--color-system-green)]">
            Espacio Aéreo Despejado
          </h3>
          <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>
            Sin restricciones activas en 15 nm para drones
          </p>
          {sourceLine}
        </div>
      </div>
    </div>
  );

  // ─── Group by severity ──────────────────────────────────────────────────────
  const critical = zones.filter(z => SEVERITY[z.properties.airspaceType]?.priority <= 3);
  const caution = zones.filter(z => (SEVERITY[z.properties.airspaceType]?.priority ?? 99) > 3);
  const visible = expanded ? zones : critical.slice(0, 3);

  return (
    <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-bottom duration-500">
      {/* Header */}
      <div className="flex items-center gap-2 px-1">
        <AlertOctagon className="w-4 h-4 text-[var(--color-system-red)] animate-pulse" />
        <h3 className="text-[10px] font-bold tracking-tight text-[var(--color-system-red)]">
          Zonas de Exclusión (15 nm)
        </h3>
        <span className="ml-auto flex items-center gap-1.5">
          {critical.length > 0 && (
            <span className="text-[9px] bg-[var(--color-system-red)] text-[var(--z-text)] px-2 py-0.5 rounded-full font-bold animate-pulse">
              {critical.length} CRÍTICO
            </span>
          )}
          {caution.length > 0 && (
            <span className="text-[9px] bg-[var(--color-system-orange)] text-[var(--z-text)] px-2 py-0.5 rounded-full font-bold">
              {caution.length} PRECAUCIÓN
            </span>
          )}
        </span>
      </div>

      {/* Zone cards */}
      {visible.map((zone, i) => {
        const sev = SEVERITY[zone.properties.airspaceType] ?? { tone: 'amber', label: 'ZONA', priority: 99 };
        const styles = TONE_STYLES[sev.tone];
        const dist = zone.properties.distanceNm;
        return (
          <div
            key={`${zone.properties.notamNumber}-${i}`}
            onClick={() => setSelected(zone)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelected(zone); }}
            className={`relative p-4 rounded-3xl border ${styles.border} ${styles.bg} group hover:brightness-110 transition-all cursor-pointer overflow-hidden`}
          >
            {/* Danger stripes for critical zones */}
            {sev.priority <= 2 && (
              <div className="absolute inset-0 opacity-10 pointer-events-none"
                style={{ backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, #ef4444 10px, #ef4444 20px)' }} />
            )}

            <div className="flex items-start gap-3 relative z-10">
              <div className={`w-8 h-8 rounded-xl ${styles.bg} flex items-center justify-center shrink-0 border ${styles.border}`}>
                <Ban className={`w-4 h-4 ${styles.text}`} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1 gap-2">
                  <span className={`text-[10px] font-black  tracking-wider ${styles.text} truncate`}>
                    {zone.properties.notamNumber}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className={`w-1.5 h-1.5 rounded-full ${styles.dot} animate-pulse`} />
                    <span className={`text-[8px] font-bold ${styles.text}/80`}>{sev.label}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[9px] font-medium" style={{ color: 'var(--z-text)' }}>
                    {zone.properties.typeLabel}
                  </span>
                  {dist !== null && (
                    <>
                      <span className="text-[8px]" style={{ color: 'var(--z-text)' }}>•</span>
                      <span className="text-[9px] font-medium" style={{ color: 'var(--z-text)' }}>
                        {dist === 0 ? 'Estás dentro' : `${dist} nm`}
                      </span>
                    </>
                  )}
                </div>

                <p className={`text-[10px] leading-relaxed line-clamp-2 font-medium ${styles.text}/70`}>
                  {zone.properties.notamEvent.text}
                </p>
              </div>

              <Lock className={`w-3 h-3 ${styles.text}/40 mt-1 shrink-0`} />
            </div>
          </div>
        );
      })}

      {sourceLine && <div className="px-1">{sourceLine}</div>}

      {/* Show more toggle */}
      {zones.length > visible.length && (
        <button
          onClick={() => setExpanded(true)}
          className="flex items-center justify-center gap-2 text-[10px] font-bold tracking-tight py-2 rounded-2xl border transition-all hover:bg-white/5"
          style={{ borderColor: 'var(--z-border)', color: 'var(--z-muted)' }}
        >
          <ChevronDown className="w-3 h-3" />
          Ver {zones.length - visible.length} zonas más
        </button>
      )}
      {expanded && zones.length > 3 && (
        <button
          onClick={() => setExpanded(false)}
          className="text-[9px] tracking-tight py-1.5 hover:opacity-100"
          style={{ color: 'var(--z-muted)' }}
        >
          Colapsar
        </button>
      )}

      {selected && (() => {
        const sev = SEVERITY[selected.properties.airspaceType] ?? { tone: 'amber', label: 'ZONA', priority: 99 };
        const ev = selected.properties.notamEvent;
        return (
          <AlertDetailModal
            open={true}
            onClose={() => setSelected(null)}
            icon={Ban}
            accent={ACCENT[sev.tone] || ACCENT.amber}
            badge={sev.label}
            title={selected.properties.notamNumber}
            subtitle={`${selected.properties.typeLabel}${selected.properties.distanceNm != null ? `  ·  ${selected.properties.distanceNm === 0 ? 'estás dentro' : `${selected.properties.distanceNm} nm`}` : ''}`}
            body={ev?.text || 'Sin descripción disponible.'}
            fields={ev?.type === 'AIP' || ev?.type === 'AEROCIVIL' ? [
              { label: 'País', value: ev?.location, mono: true },
              { label: 'Distancia', value: selected.properties.distanceNm != null ? (selected.properties.distanceNm === 0 ? 'Dentro de la zona' : `${selected.properties.distanceNm} nm`) : null, mono: true },
              { label: ev?.type === 'AIP' ? 'Edición AIRAC' : 'Actualizado', value: ev?.effectiveStart ? formatAirac(ev.effectiveStart) : null, mono: true },
            ] : [
              { label: 'Ubicación', value: ev?.location, mono: true },
              { label: 'Distancia', value: selected.properties.distanceNm != null ? `${selected.properties.distanceNm} nm` : null, mono: true },
              { label: 'Vigente desde', value: fmtDate(ev?.effectiveStart), mono: true },
              { label: 'Vigente hasta', value: fmtDate(ev?.effectiveEnd), mono: true },
            ]}
          />
        );
      })()}
    </div>
  );
}

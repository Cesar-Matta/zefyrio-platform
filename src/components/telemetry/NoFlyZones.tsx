"use client";
// NoFlyZones — the zones around the pilot, grouped by severity. It shows the
// list the GO / NO-GO decision used (useAirspaceSummary), so its count is the
// same one the home screen and the map give.

import { useState } from 'react';
import { ShieldAlert, AlertOctagon, Ban, ChevronDown, RefreshCw } from 'lucide-react';
import AlertDetailModal from '@/components/ui/AlertDetailModal';
import { AIRSPACE_SEVERITY, CRITICAL_PRIORITY } from '@/lib/airspace';
import { formatAirac } from '@/lib/airac';
import { placeDayWord, placeHm, zoneLabel } from '@/lib/placeTime';
import { usePlaceClock } from '@/lib/usePlaceClock';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeNotamText, localizeText } from '@/lib/i18n/localizeDynamic';
import type { NotamItem } from '@/lib/types/api';
import type { AirspaceSummary } from '@/components/vuelo/useNearby';

const SEVERITY = AIRSPACE_SEVERITY;

const TONE_STYLES: Record<string, { border: string; bg: string; text: string; dot: string }> = {
  red:    { border: 'border-[var(--color-system-red)]/20',    bg: 'bg-[var(--color-system-red)]/10',    text: 'text-[var(--color-system-red)]',    dot: 'bg-[var(--color-system-red)]' },
  orange: { border: 'border-[var(--color-system-orange)]/40', bg: 'bg-[var(--color-system-orange)]/10', text: 'text-[var(--color-system-orange)]', dot: 'bg-[var(--color-system-orange)]' },
  amber:  { border: 'border-amber-500/40',  bg: 'bg-[var(--color-system-orange)]/10',  text: 'text-amber-600 dark:text-amber-400',  dot: 'bg-[var(--color-system-orange)]' },
  yellow: { border: 'border-yellow-500/40', bg: 'bg-yellow-500/10', text: 'text-yellow-600 dark:text-yellow-400', dot: 'bg-yellow-500' },
};

const NO_ZONES: NotamItem[] = [];

export default function NoFlyZones({ summary, loading, error, onRetry }: {
  summary: AirspaceSummary | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  const { tr, locale } = useTranslation();
  const clock = usePlaceClock();
  const zones = summary?.items ?? NO_ZONES;
  const verified = summary?.verified ?? false;
  const backup = summary?.backup ?? null;
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<NotamItem | null>(null);
  const [query, setQuery] = useState('');
  const [filterTone, setFilterTone] = useState<'all' | 'critical' | 'caution'>('all');
  const [pageSize, setPageSize] = useState(20);

  const ACCENT: Record<string, string> = {
    red: 'var(--color-system-red)', orange: 'var(--color-system-orange)', amber: 'var(--color-system-orange)', yellow: '#eab308',
  };
  const severity = (z: NotamItem) => SEVERITY[z.properties.airspaceType ?? -1] ?? { tone: 'amber', label: 'ZONA', priority: 99 };

  const checkedLine = summary?.fetchedAt ? (
    <p className="text-[11px] px-1" style={{ color: 'var(--z-muted)' }}>
      {tr('Consultado', 'Checked', 'Consultado')}: {placeDayWord(summary.fetchedAt, clock, locale)} {placeHm(summary.fetchedAt, clock)} {zoneLabel(clock)}
      {backup?.airac ? ` · ${tr('datos oficiales del', 'official data from', 'dados oficiais de')} ${formatAirac(backup.airac)}` : ''}
    </p>
  ) : null;

  const sourceLine = backup && (
    <p className="text-[11px] mt-1" style={{ color: 'var(--z-muted)' }}>
      {tr(`Solo cubre zonas de ${backup.countryName}.`, `Only covers ${backup.countryName} zones.`, `Cobre apenas zonas de ${backup.countryName}.`)}
      {backup.country === 'HN' && tr(' La cobertura de sitios sensibles puede estar incompleta: revisa siempre el entorno.', ' Sensitive sites coverage may be incomplete: always inspect surroundings.', ' A cobertura de locais sensíveis pode estar incompleta: sempre verifique o entorno.')}
    </p>
  );

  // ─── Loading ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="rounded-3xl p-4 border animate-pulse" style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
      <div className="flex items-center gap-2 mb-3">
        <ShieldAlert className="w-4 h-4 text-[var(--color-system-blue)] animate-pulse" />
        <span className="text-[10px] font-bold tracking-tight" style={{ color: 'var(--z-muted)' }}>
          {tr('Revisando zonas restringidas cercanas…', 'Checking nearby restricted zones…', 'Verificando zonas restritas próximas…')}
        </span>
      </div>
      <div className="h-10 rounded-lg" style={{ background: 'var(--z-surface)' }} />
    </div>
  );

  // ─── Error ──────────────────────────────────────────────────────────────────
  if (error) return (
    <div className="rounded-3xl p-4 border border-[var(--color-system-red)]/20 bg-[var(--color-system-red)]/10">
      <p className="text-[13px] font-semibold text-[var(--color-system-red)]">
        {tr('No se pudo verificar el espacio aéreo', 'Airspace could not be verified', 'Não foi possível verificar o espaço aéreo')}
      </p>
      <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 px-3 h-9 rounded-full text-[12px] font-semibold"
        style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
        <RefreshCw className="w-3.5 h-3.5" /> {tr('Inténtalo de nuevo', 'Try again', 'Tentar novamente')}
      </button>
    </div>
  );

  // ─── Unknown: nothing found, but the source could not confirm it ─────────────
  if (!summary) return null;
  if (zones.length === 0 && !verified) return (
    <div className="rounded-3xl p-4 border border-[var(--color-system-orange)]/30 bg-[var(--color-system-orange)]/10">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-[var(--color-system-orange)]/10 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-4 h-4 text-[var(--color-system-orange)]" />
        </div>
        <div>
          <h3 className="text-[11px] font-bold tracking-tight text-[var(--color-system-orange)]">
            {tr('Espacio aéreo sin verificar', 'Airspace unverified', 'Espaço aéreo não verificado')}
          </h3>
          <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>
            {tr('No pudimos consultar las zonas restringidas de esta área. Revísalas en la fuente oficial antes de volar.', 'Could not check restricted zones for this area. Verify on your official map before flying.', 'Não foi possível consultar as zonas restritas desta área. Verifique na fonte oficial antes de voar.')}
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
            {tr('Espacio Aéreo Despejado', 'Clear Airspace', 'Espaço Aéreo Livre')}
          </h3>
          <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>
            {tr('Sin restricciones activas en 15 nm para drones', 'No active drone restrictions within 15 nm', 'Sem restrições ativas em 15 nm para drones')}
          </p>
          {sourceLine}
          {checkedLine}
        </div>
      </div>
    </div>
  );

  // ─── Group by severity ──────────────────────────────────────────────────────
  const critical = zones.filter(z => severity(z).priority <= CRITICAL_PRIORITY);
  const caution = zones.filter(z => severity(z).priority > CRITICAL_PRIORITY);
  const qNorm = query.trim().toLowerCase();
  const filtered = zones.filter((z) => {
    const isCrit = severity(z).priority <= CRITICAL_PRIORITY;
    if (filterTone === 'critical' && !isCrit) return false;
    if (filterTone === 'caution' && isCrit) return false;
    if (!qNorm) return true;
    return (
      (z.properties.notamNumber || '').toLowerCase().includes(qNorm) ||
      (z.properties.typeLabel || '').toLowerCase().includes(qNorm) ||
      (z.properties.notamEvent?.text || '').toLowerCase().includes(qNorm)
    );
  });
  const visible = expanded ? filtered.slice(0, pageSize) : filtered.slice(0, 3);

  return (
    <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-bottom duration-500">
      {/* Header */}
      <div className="flex items-center gap-2 px-1">
        <AlertOctagon className="w-4 h-4 text-[var(--color-system-red)] animate-pulse" />
        <h3 className="text-[10px] font-bold tracking-tight text-[var(--color-system-red)]">
          {tr('Zonas de Exclusión (15 nm)', 'Exclusion Zones (15 nm)', 'Zonas de Exclusão (15 nm)')}
        </h3>
        <span className="ml-auto flex items-center gap-1.5">
          {critical.length > 0 && (
            <span className="text-[9px] bg-[var(--color-system-red)] text-[var(--z-text)] px-2 py-0.5 rounded-full font-bold animate-pulse">
              {critical.length} {tr('CRÍTICO', 'CRITICAL', 'CRÍTICO')}
            </span>
          )}
          {caution.length > 0 && (
            <span className="text-[9px] bg-[var(--color-system-orange)] text-[var(--z-text)] px-2 py-0.5 rounded-full font-bold">
              {caution.length} {tr('PRECAUCIÓN', 'CAUTION', 'ATENÇÃO')}
            </span>
          )}
        </span>
      </div>

      {/* Legend + Search/Filter when expanded */}
      <div className="flex flex-wrap items-center gap-2 px-1 text-[10px]" style={{ color: 'var(--z-muted)' }}>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[var(--color-system-red)]" />
          {tr('Rojo = prohibido / restringido', 'Red = prohibited / restricted', 'Vermelho = proibido / restrito')}
        </span>
        <span>·</span>
        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[var(--color-system-orange)]" />{tr('Naranja = precaución / requiere coordinación', 'Orange = caution / coordination required', 'Laranja = atenção / requer coordenação')}</span>
      </div>

      <p className="text-[12px] px-1 font-semibold" style={{ color: 'var(--z-text)' }}>
        {tr(`${zones.length} zonas en total`, `${zones.length} zones in total`, `${zones.length} zonas no total`)}
      </p>
      {checkedLine}

      {expanded && zones.length > 5 && (
        <div className="flex flex-col gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPageSize(20); }}
            placeholder={tr('Filtrar zonas por nombre o tipo…', 'Filter zones by name or type…', 'Filtrar zonas por nome ou tipo…')}
            className="w-full h-9 px-3 rounded-xl text-[12px] outline-none"
            style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          />
          <div className="flex items-center gap-1.5">
            {([
              ['all', tr(`Todas (${zones.length})`, `All (${zones.length})`, `Todas (${zones.length})`)],
              ['critical', tr(`Crítico (${critical.length})`, `Critical (${critical.length})`, `Crítico (${critical.length})`)],
              ['caution', tr(`Precaución (${caution.length})`, `Caution (${caution.length})`, `Atenção (${caution.length})`)],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => { setFilterTone(key); setPageSize(20); }}
                className="px-2.5 h-7 rounded-full text-[11px] font-semibold transition"
                style={{
                  background: filterTone === key ? 'var(--z-cyan)' : 'var(--z-surface)',
                  color: filterTone === key ? '#ffffff' : 'var(--z-muted)',
                  border: `1px solid ${filterTone === key ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Zone cards */}
      {visible.map((zone, i) => {
        const sev = severity(zone);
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
                    {localizeNotamText(zone.properties.notamNumber, locale)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className={`w-1.5 h-1.5 rounded-full ${styles.dot} animate-pulse`} />
                    <span className={`text-[8px] font-bold ${styles.text}/80`}>{localizeText(sev.label, locale)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[9px] font-medium" style={{ color: 'var(--z-text)' }}>
                    {localizeText(zone.properties.typeLabel ?? '', locale)}
                  </span>
                  {dist != null && (
                    <>
                      <span className="text-[8px]" style={{ color: 'var(--z-text)' }}>•</span>
                      <span className="text-[9px] font-medium" style={{ color: 'var(--z-text)' }}>
                        {dist === 0 ? tr('Estás dentro', 'Inside zone', 'Você está dentro') : `${dist} nm`}
                      </span>
                    </>
                  )}
                </div>

                <p className={`text-[10px] leading-relaxed line-clamp-2 font-medium ${styles.text}/70`}>
                  {localizeNotamText(zone.properties.notamEvent.text, locale)}
                </p>
              </div>

            </div>
          </div>
        );
      })}

      {sourceLine && <div className="px-1">{sourceLine}</div>}

      {/* Show more / pagination */}
      {!expanded && filtered.length > visible.length && (
        <button
          onClick={() => setExpanded(true)}
          className="flex items-center justify-center gap-2 text-[10px] font-bold tracking-tight py-2 rounded-2xl border transition-all hover:bg-white/5"
          style={{ borderColor: 'var(--z-border)', color: 'var(--z-muted)' }}
        >
          <ChevronDown className="w-3 h-3" />
          {tr(`Ver ${filtered.length - visible.length} zonas más`, `Show ${filtered.length - visible.length} more zones`, `Ver mais ${filtered.length - visible.length} zonas`)}
        </button>
      )}
      {expanded && filtered.length > visible.length && (
        <button
          onClick={() => setPageSize((n) => n + 20)}
          className="flex items-center justify-center gap-2 text-[10px] font-bold tracking-tight py-2 rounded-2xl border transition-all hover:bg-white/5"
          style={{ borderColor: 'var(--z-border)', color: 'var(--z-muted)' }}
        >
          <ChevronDown className="w-3 h-3" />
          {tr(`Cargar 20 más (mostrando ${visible.length} de ${filtered.length})`, `Load 20 more (showing ${visible.length} of ${filtered.length})`, `Carregar mais 20 (mostrando ${visible.length} de ${filtered.length})`)}
        </button>
      )}
      {expanded && zones.length > 3 && (
        <button
          onClick={() => { setExpanded(false); setQuery(''); setFilterTone('all'); setPageSize(20); }}
          className="text-[9px] tracking-tight py-1.5 hover:opacity-100"
          style={{ color: 'var(--z-muted)' }}
        >
          {tr('Colapsar', 'Collapse', 'Recolher')}
        </button>
      )}

      {selected && (() => {
        const sev = severity(selected);
        const ev = selected.properties.notamEvent;
        return (
          <AlertDetailModal
            open={true}
            onClose={() => setSelected(null)}
            icon={Ban}
            accent={ACCENT[sev.tone] || ACCENT.amber}
            badge={localizeText(sev.label, locale)}
            title={localizeNotamText(selected.properties.notamNumber, locale)}
            subtitle={localizeText(selected.properties.typeLabel ?? '', locale)}
            body={localizeNotamText(ev?.text, locale) || tr('Sin descripción disponible.', 'No description available.', 'Sem descrição disponível.')}
            fields={[
              { label: tr('País', 'Country', 'País'), value: ev?.location, mono: true },
              { label: tr('Distancia', 'Distance', 'Distância'), value: selected.properties.distanceNm == null ? null : selected.properties.distanceNm === 0 ? tr('Dentro de la zona', 'Inside the zone', 'Dentro da zona') : `${selected.properties.distanceNm} nm`, mono: true },
              // Only official sources publish a date for the zone itself.
              { label: ev?.type === 'AIP' ? tr('Edición AIRAC', 'AIRAC edition', 'Edição AIRAC') : tr('Actualizado', 'Updated', 'Atualizado'), value: (ev?.type === 'AIP' || ev?.type === 'AEROCIVIL') && ev.effectiveStart ? formatAirac(ev.effectiveStart) : null, mono: true },
            ]}
          />
        );
      })()}
    </div>
  );
}

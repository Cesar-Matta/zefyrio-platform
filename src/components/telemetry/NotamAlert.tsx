"use client";
// SKILL: api-patterns | frontend-developer
// NotamAlert — real NOTAMs around the pilot. Zones are not NOTAMs: they are
// listed in NoFlyZones. With no NOTAM source the card says so.

import { useState } from 'react';
import { AlertTriangle, Clock, ChevronRight, Info } from 'lucide-react';
import type { NotamItem } from '@/lib/types/api';
import AlertDetailModal from '@/components/ui/AlertDetailModal';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeNotamText } from '@/lib/i18n/localizeDynamic';

const MAX_SHOWN = 10;

export default function NotamAlert({ notices }: { notices: NotamItem[] }) {
  const { tr, locale } = useTranslation();
  const notams = notices.slice(0, MAX_SHOWN);
  const [selected, setSelected] = useState<NotamItem | null>(null);

  const fmtDate = (iso?: string) => {
    if (!iso) return null;
    try { return new Date(iso).toLocaleString(locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es-CO', { dateStyle: 'medium', timeStyle: 'short' }); }
    catch { return iso; }
  };

  if (notams.length === 0) {
    return (
      <p className="text-[12px] rounded-2xl px-4 py-3" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
        {tr('No tenemos NOTAM publicados para esta zona. Consulta los NOTAM vigentes en la fuente oficial antes de volar.', 'We have no published NOTAMs for this area. Check current NOTAMs with the official source before flying.', 'Não temos NOTAM publicados para esta área. Consulte os NOTAM vigentes na fonte oficial antes de voar.')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-bottom duration-500">
      <div className="flex items-center gap-2 px-1">
        <AlertTriangle className="w-4 h-4 text-[var(--color-system-orange)]" />
        <h3 className="text-[10px] font-bold tracking-tight text-[var(--z-muted)]">
          {tr('NOTAMs Críticos (Área 15nm)', 'Critical NOTAMs (15nm Area)', 'NOTAMs Críticos (Área 15nm)')}
        </h3>
        <span className="ml-auto text-[9px] bg-[var(--color-system-orange)]/10 text-[var(--color-system-orange)] px-2 py-0.5 rounded-full font-bold">
          {notices.length} {tr('ACTIVOS', 'ACTIVE', 'ATIVOS')}
        </span>
      </div>

      {notams.map((notam, i) => (
        <div
          key={i}
          onClick={() => setSelected(notam)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelected(notam); }}
          className="glass-panel p-4 rounded-3xl border border-amber-500/20 bg-[var(--color-system-orange)]/10 group hover:bg-[var(--color-system-orange)]/10 transition-all cursor-pointer">
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 rounded-xl bg-[var(--color-system-orange)]/10 flex items-center justify-center shrink-0">
              <Info className="w-4 h-4 text-[var(--color-system-orange)]" />
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  {notam.properties.notamNumber}
                </span>
                <div className="flex items-center gap-1 text-[9px] text-[var(--z-muted)]">
                  <Clock className="w-3 h-3" />
                  <span>{`${tr('EFECTIVO', 'EFFECTIVE', 'EFETIVO')}: ${notam.properties.notamEvent?.effectiveStart ? new Date(notam.properties.notamEvent.effectiveStart).toLocaleDateString(locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}`}</span>
                </div>
              </div>
              
              <p className="text-[10px] leading-relaxed text-[var(--z-muted)] line-clamp-2 font-medium italic">
                {localizeNotamText(notam.properties.notamEvent.text, locale)}
              </p>
            </div>

            <ChevronRight className="w-4 h-4 text-[var(--z-muted)] group-hover:text-[var(--color-system-orange)] transition-colors mt-3" />
          </div>
        </div>
      ))}

      {selected && (() => {
        const ev = selected.properties.notamEvent;
        return (
          <AlertDetailModal
            open={true}
            onClose={() => setSelected(null)}
            icon={Info}
            accent="var(--color-system-orange)"
            badge="NOTAM"
            title={localizeNotamText(selected.properties.notamNumber, locale)}
            subtitle={ev?.location || undefined}
            body={localizeNotamText(ev?.text, locale) || tr('Sin descripción disponible.', 'No description available.', 'Sem descrição disponível.')}
            fields={[
              { label: tr('Ubicación', 'Location', 'Localização'), value: ev?.location, mono: true },
              { label: tr('Vigente desde', 'Effective from', 'Vigente desde'), value: fmtDate(ev?.effectiveStart), mono: true },
              { label: tr('Vigente hasta', 'Effective until', 'Vigente até'), value: fmtDate(ev?.effectiveEnd), mono: true },
            ]}
          />
        );
      })()}
    </div>
  );
}

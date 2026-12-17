"use client";
// SKILL: api-patterns | frontend-developer
// NotamAlert — Critical NOTAMs Dashboard Widget

import { useState, useEffect } from 'react';
import { AlertTriangle, Clock, ChevronRight, Info } from 'lucide-react';
import type { NotamItem } from '@/lib/types/api';
import AlertDetailModal from '@/components/ui/AlertDetailModal';
import { notamsUrl } from '@/lib/countryCode';
import { formatAirac } from '@/lib/airac';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeNotamText } from '@/lib/i18n/localizeDynamic';

export default function NotamAlert({ lat, lon }: { lat: number, lon: number }) {
  const { tr, locale } = useTranslation();
  const [notams, setNotams] = useState<NotamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<NotamItem | null>(null);

  const fmtDate = (iso?: string) => {
    if (!iso) return null;
    try { return new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }); }
    catch { return iso; }
  };

  useEffect(() => {
    const DRONE_RADIUS_NM = 15;
    const fetchNotams = async () => {
      try {
        const res = await fetch(await notamsUrl(lat, lon, DRONE_RADIUS_NM));
        const data = await res.json();
        if (data.items) {
          // ZEF-04: Only show genuine NOTAMs here — never duplicate static AIP/Aerocivil
          // airspace zones that are already rendered in NoFlyZones above.
          const seen = new Set<string>();
          const nearby = (data.items as NotamItem[]).filter(n => {
            const props = n.properties as { distanceNm?: number; airspaceType?: number; notamNumber?: string; notamEvent?: { type?: string } };
            const evType = props.notamEvent?.type;
            if (evType === 'AIP' || evType === 'AEROCIVIL' || typeof props.airspaceType === 'number') return false;
            const d = props.distanceNm;
            if (d != null && d > DRONE_RADIUS_NM) return false;
            const key = (props.notamNumber || '').trim().toUpperCase();
            if (key && seen.has(key)) return false;
            if (key) seen.add(key);
            return true;
          });
          setNotams(nearby.slice(0, 5));
        }
      } catch (error) {
        console.error("NotamAlert fetch error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchNotams();
  }, [lat, lon]);

  if (loading) return (
    <div className="glass-panel p-4 rounded-3xl animate-pulse">
      <div className="h-4 w-24 bg-white/10 rounded mb-4"></div>
      <div className="h-10 w-full bg-white/5 rounded italic text-[10px] flex items-center px-4">
        {tr('Consultando avisos NOTAM…', 'Checking NOTAM notices…', 'Consultando avisos NOTAM…')}
      </div>
    </div>
  );

  if (notams.length === 0) return null;

  return (
    <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-bottom duration-500">
      <div className="flex items-center gap-2 px-1">
        <AlertTriangle className="w-4 h-4 text-[var(--color-system-orange)]" />
        <h3 className="text-[10px] font-bold tracking-tight text-[var(--z-muted)]">
          {tr('NOTAMs Críticos (Área 15nm)', 'Critical NOTAMs (15nm Area)', 'NOTAMs Críticos (Área 15nm)')}
        </h3>
        <span className="ml-auto text-[9px] bg-[var(--color-system-orange)]/10 text-[var(--color-system-orange)] px-2 py-0.5 rounded-full font-bold">
          {notams.length} {tr('ACTIVOS', 'ACTIVE', 'ATIVOS')}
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
                  <span>{notam.properties.notamEvent?.type === 'AIP'
                    ? `AIRAC: ${formatAirac(notam.properties.notamEvent.effectiveStart)}`
                    : notam.properties.notamEvent?.type === 'AEROCIVIL'
                    ? `${tr('ACTUALIZADO', 'UPDATED', 'ATUALIZADO')}: ${notam.properties.notamEvent.effectiveStart ? formatAirac(notam.properties.notamEvent.effectiveStart) : '—'}`
                    : `${tr('EFECTIVO', 'EFFECTIVE', 'EFETIVO')}: ${notam.properties.notamEvent?.effectiveStart ? new Date(notam.properties.notamEvent.effectiveStart).toLocaleDateString(locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}`}</span>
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
            badge={ev?.type === 'AIP' || ev?.type === 'AEROCIVIL' ? tr('ZONA OFICIAL', 'OFFICIAL ZONE', 'ZONA OFICIAL') : 'NOTAM'}
            title={localizeNotamText(selected.properties.notamNumber, locale)}
            subtitle={ev?.location || undefined}
            body={localizeNotamText(ev?.text, locale) || tr('Sin descripción disponible.', 'No description available.', 'Sem descrição disponível.')}
            fields={ev?.type === 'AIP' || ev?.type === 'AEROCIVIL' ? [
              { label: tr('País', 'Country', 'País'), value: ev?.location, mono: true },
              { label: ev?.type === 'AIP' ? tr('Edición AIRAC', 'AIRAC Edition', 'Edição AIRAC') : tr('Actualizado', 'Updated', 'Atualizado'), value: ev?.effectiveStart ? formatAirac(ev.effectiveStart) : null, mono: true },
            ] : [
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

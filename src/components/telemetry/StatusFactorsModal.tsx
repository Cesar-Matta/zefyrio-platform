"use client";
// StatusFactorsModal — opens when CopilotStatus is tapped.
// Shows AI message + table of every factor (value, threshold, pass/fail).

import { CheckCircle, AlertTriangle, XOctagon, Minus, ShieldCheck, ShieldAlert, ShieldX, type LucideIcon } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import type { FlightStatus, TelemetryData } from '@/store/useStore';
import { computeFactors, type FactorTier } from '@/lib/api/factors';
import type { AirspaceVerdict } from '@/lib/airspaceDecision';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeText } from '@/lib/i18n/localizeDynamic';

const STATUS_CONFIG: Record<FlightStatus, { label: string; color: string; icon: LucideIcon }> = {
  'GO':      { label: 'Se puede volar', color: 'var(--color-system-green)', icon: ShieldCheck },
  'CAUTION': { label: 'Precaución',     color: 'var(--color-system-orange)', icon: ShieldAlert },
  'NO-GO':   { label: 'No volar',       color: 'var(--color-system-red)', icon: ShieldX },
};

const TIER_VISUAL: Record<FactorTier, { bg: string; color: string; icon: LucideIcon }> = {
  good: { bg: 'rgba(0,255,102,0.10)',  color: 'var(--color-system-green)', icon: CheckCircle  },
  warn: { bg: 'rgba(255,184,0,0.10)',  color: 'var(--color-system-orange)', icon: AlertTriangle },
  bad:  { bg: 'rgba(255,0,85,0.10)',   color: 'var(--color-system-red)', icon: XOctagon     },
  info: { bg: 'transparent',            color: '#94a3b8', icon: Minus        },
};

interface StatusFactorsModalProps {
  open: boolean;
  onClose: () => void;
  status: FlightStatus;
  aiMessage: string;
  profileLabel: string;
  data: TelemetryData;
  /** Airspace check, shown as the first factor. */
  airspace?: AirspaceVerdict;
}

const AIR_TIER: Record<AirspaceVerdict['level'], FactorTier> = { GO: 'good', CAUTION: 'warn', 'NO-GO': 'bad' };

export default function StatusFactorsModal({ open, onClose, status, aiMessage, profileLabel, data, airspace }: StatusFactorsModalProps) {
  const { tr, locale } = useTranslation();
  if (!open) return null;
  const cfg = STATUS_CONFIG[status];
  const statusLabel = status === 'GO'
    ? tr('Se puede volar', 'Safe to fly', 'Pode voar')
    : status === 'CAUTION'
      ? tr('Precaución', 'Caution', 'Atenção')
      : tr('No volar', 'Do not fly', 'Não voar');
  const factors = computeFactors(data, locale);
  if (airspace) {
    factors.unshift({
      label: tr('Espacio aéreo', 'Airspace', 'Espaço aéreo'),
      value: localizeText(airspace.short, locale),
      threshold: tr('Fuera de zonas', 'Outside zones', 'Fora de zonas'),
      tier: AIR_TIER[airspace.level],
    });
  }
  const StatusIcon = cfg.icon;

  return (
    <Sheet
      open={open} onClose={onClose} title={statusLabel} subtitle={`${tr('Análisis', 'Analysis', 'Análise')} · ${profileLabel}`} accent={cfg.color}
      icon={<StatusIcon className="w-7 h-7" style={{ color: cfg.color }} strokeWidth={2.4} />}
    >
          {/* AI explanation */}
          <section>
            <h3 className="text-[10px] font-bold tracking-tight mb-2" style={{ color: 'var(--z-text)' }}>
              {tr('Explicación', 'Summary', 'Resumo')}
            </h3>
            <p className="text-[12px] leading-relaxed" style={{ color: 'var(--z-text)' }}>
              {localizeText(aiMessage, locale)}
            </p>
          </section>

          {/* Factors table */}
          <section>
            <h3 className="text-[10px] font-bold tracking-tight mb-2" style={{ color: 'var(--z-text)' }}>
              {tr('Factores', 'Factors', 'Fatores')}
            </h3>
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--z-border)' }}>
              {/* Header row */}
              <div className="grid grid-cols-[1.4fr_1fr_0.9fr_0.4fr] gap-2 px-3 py-2 text-[9px] font-bold tracking-tight"
                style={{ background: 'var(--z-card)', color: 'var(--z-muted)' }}>
                <span>{tr('Factor', 'Factor', 'Fator')}</span>
                <span className="text-right">{tr('Valor', 'Value', 'Valor')}</span>
                <span className="text-right">{tr('Límite', 'Limit', 'Limite')}</span>
                <span className="text-center">OK</span>
              </div>
              {factors.map((f, i) => {
                const v = TIER_VISUAL[f.tier];
                const IconV = v.icon;
                return (
                  <div
                    key={f.label}
                    className="grid grid-cols-[1.4fr_1fr_0.9fr_0.4fr] gap-2 px-3 py-2 items-center text-[11px]"
                    style={{
                      background: f.tier === 'info' ? 'transparent' : v.bg,
                      borderTop: i === 0 ? 'none' : '1px solid var(--z-border)',
                      color: 'var(--z-text)',
                    }}
                  >
                    <span className="truncate">{f.label}</span>
                    <span className="text-right font-medium font-bold" style={{ color: v.color }}>{f.value}</span>
                    <span className="text-right font-medium text-[10px]">{f.threshold}</span>
                    <span className="flex justify-center">
                      <IconV className="w-3.5 h-3.5" style={{ color: v.color }} />
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Color legend */}
          <section className="rounded-xl p-3 grid grid-cols-2 gap-2"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
            <LegendItem icon={CheckCircle}   color="var(--color-system-green)" label="OK" />
            <LegendItem icon={AlertTriangle} color="var(--color-system-orange)" label={tr('Precaución', 'Caution', 'Atenção')} />
            <LegendItem icon={XOctagon}      color="var(--color-system-red)" label={tr('Crítico', 'Critical', 'Crítico')} />
            <LegendItem icon={Minus}         color="#94a3b8" label={tr('Informativo', 'Info', 'Informativo')} />
          </section>

    </Sheet>
  );
}

function LegendItem({ icon: Icon, color, label }: { icon: LucideIcon; color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className="w-3 h-3" style={{ color }} />
      <span className="text-[10px]" style={{ color: 'var(--z-text)' }}>{label}</span>
    </div>
  );
}

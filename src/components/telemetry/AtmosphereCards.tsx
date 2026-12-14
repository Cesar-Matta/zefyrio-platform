"use client";

import { Eye, Cloud } from "lucide-react";
import { useTranslation } from "@/lib/i18n/useTranslation";

interface AtmosphereCardsProps {
  visibility: string | null;  // km
  cloudBase: number | null;   // ft, ESTIMATED from temperature and dew point
}

export default function AtmosphereCards({ visibility, cloudBase }: AtmosphereCardsProps) {
  const { t } = useTranslation();
  
  const noData = 'var(--color-system-orange)';
  const visNum = visibility === null ? null : parseFloat(visibility);
  const visKnown = visNum !== null && Number.isFinite(visNum);
  const visColor = !visKnown ? noData : visNum >= 10 ? 'var(--color-system-green)' : visNum >= 5 ? '#facc15' : 'var(--color-system-red)';
  const visLabel = !visKnown ? 'SIN DATO' : visNum >= 10 ? 'ÓPTIMA' : visNum >= 5 ? 'BUENA' : visNum >= 2 ? 'REDUCIDA' : 'MALA';

  const cloudColor = cloudBase === null ? noData : cloudBase >= 1500 ? 'var(--color-system-green)' : cloudBase >= 500 ? '#facc15' : 'var(--color-system-red)';
  const cloudLabel = cloudBase === null ? 'SIN DATO' : cloudBase >= 1500 ? 'ALTA' : cloudBase >= 500 ? 'MEDIA' : 'BAJA';

  return (
    <div className="grid grid-cols-2 gap-2 w-full">
      {/* Visibility */}
      <div className="z-card border border-[var(--z-border)] rounded-xl px-3 py-2 flex items-center justify-between theme-transition shadow-sm">
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 mb-0.5">
            <Eye className="w-3 h-3 text-[var(--z-muted)]" />
            <span className="text-[9px] font-medium text-[var(--z-muted)] tracking-widest uppercase">Visibilidad</span>
          </div>
          <span className="text-[8px] font-medium text-[var(--z-muted)] tracking-wider uppercase opacity-80">{visLabel}</span>
        </div>
        <div className="flex items-baseline gap-0.5">
          <span className="text-xl font-light tracking-tight" style={{ color: visColor }}>{!visKnown ? '—' : visNum >= 10 ? '10+' : visibility}</span>
          {visKnown && <span className="text-[9px] text-[var(--z-muted)] font-medium">km</span>}
        </div>
      </div>

      {/* Cloud Base */}
      <div className="z-card border border-[var(--z-border)] rounded-xl px-3 py-2 flex items-center justify-between theme-transition shadow-sm">
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 mb-0.5">
            <Cloud className="w-3 h-3 text-[var(--z-muted)]" />
            <span className="text-[9px] font-medium text-[var(--z-muted)] tracking-widest uppercase" title="Estimado con temperatura y punto de rocío; no es una medición">Techo est.</span>
          </div>
          <span className="text-[8px] font-medium text-[var(--z-muted)] tracking-wider uppercase opacity-80">{cloudLabel}</span>
        </div>
        <div className="flex items-baseline gap-0.5">
          <span className="text-xl font-light tracking-tight" style={{ color: cloudColor }}>{cloudBase === null ? '—' : cloudBase >= 10000 ? '10k+' : `~${cloudBase.toLocaleString('es')}`}</span>
          {cloudBase !== null && <span className="text-[9px] text-[var(--z-muted)] font-medium">ft</span>}
        </div>
      </div>
    </div>
  );
}

"use client";
// AtmosphereCards — Animated Apple Weather style cards for Visibility & Cloud Base.

import { Eye, Cloud } from "lucide-react";

interface AtmosphereCardsProps {
  visibility: string | null;
  cloudBase: number | null;
  clouds?: number | null;
}

export default function AtmosphereCards({ visibility, cloudBase, clouds = null }: AtmosphereCardsProps) {
  const noData = 'var(--color-system-orange)';
  const visNum = visibility === null ? null : parseFloat(visibility);
  const visKnown = visNum !== null && Number.isFinite(visNum);
  const visColor = !visKnown ? noData : visNum >= 10 ? 'var(--color-system-green)' : visNum >= 5 ? '#f59e0b' : 'var(--color-system-red)';
  const visLabel = !visKnown ? 'Revisar en sitio' : visNum >= 10 ? 'Despejada · VLOS óptimo' : visNum >= 5 ? 'Buena visibilidad' : visNum >= 2 ? 'Bruma / reducida' : 'Niebla densa';
  const mistOpacity = !visKnown ? 0.35 : visNum >= 10 ? 0.1 : visNum >= 5 ? 0.35 : 0.72;

  const cloudColor = cloudBase === null ? noData : cloudBase >= 1500 ? 'var(--color-system-green)' : cloudBase >= 500 ? '#f59e0b' : 'var(--color-system-red)';
  const cloudLabel = cloudBase === null ? 'Revisar cielo' : cloudBase >= 1500 ? 'Techo alto' : cloudBase >= 500 ? 'Techo medio' : 'Nubes bajas';
  const denseClouds = (clouds != null && clouds >= 60) || (cloudBase != null && cloudBase < 1200);

  return (
    <div className="grid grid-cols-2 gap-3 w-full">
      {/* Animated Visibility Card */}
      <div
        className="rounded-[22px] p-4 flex flex-col justify-between gap-3 relative overflow-hidden min-h-[178px] theme-transition"
        style={{
          background: visKnown && visNum >= 10
            ? 'linear-gradient(155deg, rgba(52,199,89,0.14) 0%, var(--z-card) 75%)'
            : 'linear-gradient(155deg, rgba(148,163,184,0.22) 0%, var(--z-card) 75%)',
          border: '1px solid var(--z-border)',
          boxShadow: 'var(--z-shadow)',
        }}
      >
        <div className="flex items-center gap-1.5 relative z-10">
          <Eye className="w-3.5 h-3.5" style={{ color: visColor }} />
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
            Visibilidad
          </span>
        </div>

        <div className="relative z-10">
          <div className="flex items-baseline gap-1">
            <span className="text-[36px] font-bold tracking-tight leading-none tabular-nums" style={{ color: visColor }}>
              {!visKnown ? '—' : visNum >= 10 ? '10+' : visibility}
            </span>
            {visKnown && <span className="text-[12px] font-semibold" style={{ color: 'var(--z-muted)' }}>km</span>}
          </div>
          <p className="text-[11px] font-semibold mt-1" style={{ color: visColor }}>{visLabel}</p>
        </div>

        {/* Horizon + animated mist bands */}
        <svg viewBox="0 0 140 36" className="w-full h-9 relative z-10">
          <path d="M0 32 L28 16 L54 25 L88 11 L118 22 L140 16 L140 36 L0 36 Z" fill="currentColor" opacity="0.16" />
          <rect x="6" y="18" width="90" height="3.5" rx="2" fill="currentColor" className="z-anim-mist" style={{ opacity: mistOpacity }} />
          <rect x="38" y="25" width="96" height="3.5" rx="2" fill="currentColor" className="z-anim-mist" style={{ opacity: mistOpacity, animationDelay: '1.1s' }} />
        </svg>
      </div>

      {/* Animated Cloud Ceiling Card */}
      <div
        className="rounded-[22px] p-4 flex flex-col justify-between gap-3 relative overflow-hidden min-h-[178px] theme-transition"
        style={{
          background: denseClouds
            ? 'linear-gradient(155deg, rgba(148,163,184,0.25) 0%, var(--z-card) 75%)'
            : 'linear-gradient(155deg, rgba(10,132,255,0.14) 0%, var(--z-card) 75%)',
          border: '1px solid var(--z-border)',
          boxShadow: 'var(--z-shadow)',
        }}
      >
        {/* Animated drifting cloud layers */}
        <div className="pointer-events-none absolute top-2 right-2 w-20 h-14 overflow-hidden">
          <svg viewBox="0 0 80 56" className="w-full h-full">
            <path
              d="M18 32a9 9 0 0 1 17-3 7 7 0 0 1 11 5H18z"
              fill="#94a3b8"
              opacity={denseClouds ? 0.65 : 0.35}
              className="z-anim-cloud"
            />
            {denseClouds && (
              <path
                d="M34 42a8 8 0 0 1 15-3 6 6 0 0 1 10 5H34z"
                fill="#cbd5e1"
                opacity="0.5"
                className="z-anim-cloud-slow"
              />
            )}
          </svg>
        </div>

        <div className="flex items-center gap-1.5 relative z-10">
          <Cloud className="w-3.5 h-3.5" style={{ color: cloudColor }} />
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
            Techo de nubes
          </span>
        </div>

        <div className="relative z-10">
          <div className="flex items-baseline gap-1">
            <span className="text-[32px] font-bold tracking-tight leading-none tabular-nums" style={{ color: cloudColor }}>
              {cloudBase === null ? '—' : cloudBase >= 10000 ? '10k+' : `~${cloudBase.toLocaleString('es')}`}
            </span>
            {cloudBase !== null && <span className="text-[12px] font-semibold" style={{ color: 'var(--z-muted)' }}>ft</span>}
          </div>
          <p className="text-[11px] font-semibold mt-1" style={{ color: cloudColor }}>{cloudLabel}</p>
        </div>

        <p className="text-[11px] leading-snug relative z-10" style={{ color: 'var(--z-muted)' }}>
          {cloudBase === null
            ? 'Base estimada sin lectura.'
            : cloudBase >= 1500
              ? 'Amplio margen por encima de 400 ft AGL.'
              : 'Nubosidad cercana al techo de operación.'}
        </p>
      </div>
    </div>
  );
}

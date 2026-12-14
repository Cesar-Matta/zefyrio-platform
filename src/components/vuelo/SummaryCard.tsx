"use client";
// SummaryCard — one small tappable card on the Vuelo screen. It shows a short
// summary; tapping it opens the full detail in a sheet.

import { ChevronRight, type LucideIcon } from 'lucide-react';

export type Tone = 'good' | 'warn' | 'bad' | 'neutral';

export const TONE_COLOR: Record<Tone, string> = {
  good: 'var(--color-system-green)',
  warn: 'var(--color-system-orange)',
  bad: 'var(--color-system-red)',
  neutral: 'var(--z-text)',
};

interface SummaryCardProps {
  icon: LucideIcon;
  title: string;
  value: string;
  unit?: string;
  detail?: string;
  tone?: Tone;
  onClick: () => void;
}

export default function SummaryCard({ icon: Icon, title, value, unit, detail, tone = 'neutral', onClick }: SummaryCardProps) {
  const color = TONE_COLOR[tone];
  return (
    <button
      onClick={onClick}
      className="z-card rounded-[20px] p-3 flex flex-col text-left min-h-[96px] active:scale-[0.97] transition theme-transition"
      style={{ border: '1px solid var(--z-border)' }}
    >
      <div className="flex items-center gap-1.5 w-full">
        <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--z-muted)' }} />
        <span className="text-[11px] font-medium flex-1 truncate" style={{ color: 'var(--z-muted)' }}>{title}</span>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--z-muted)', opacity: 0.6 }} />
      </div>
      <div className="mt-auto pt-2 flex items-baseline gap-1 min-w-0">
        <span className="text-[24px] font-semibold leading-none truncate" style={{ color }}>{value}</span>
        {unit && <span className="text-[12px] font-medium" style={{ color: 'var(--z-muted)' }}>{unit}</span>}
      </div>
      {detail && (
        <span className="text-[11px] mt-1 leading-tight line-clamp-2" style={{ color: 'var(--z-muted)' }}>{detail}</span>
      )}
    </button>
  );
}

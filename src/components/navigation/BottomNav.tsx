"use client";
// BottomNav — four tabs, each one a clear task: Vuelo (can I fly now?),
// Clima (forecast), Mapa (one map with layers) and Bitácora (my flights).

import { PlaneTakeoff, CloudSun, Map as MapIcon, BookOpen, type LucideIcon } from "lucide-react";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { TranslationKey } from "@/lib/i18n/locales/en";

export type TabId = 'vuelo' | 'clima' | 'mapa' | 'bitacora';

interface BottomNavProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
}

const TABS: { id: TabId; Icon: LucideIcon; labelKey: TranslationKey }[] = [
  { id: 'vuelo',    Icon: PlaneTakeoff, labelKey: 'nav_flight'  },
  { id: 'clima',    Icon: CloudSun,     labelKey: 'nav_weather' },
  { id: 'mapa',     Icon: MapIcon,      labelKey: 'nav_map'     },
  { id: 'bitacora', Icon: BookOpen,     labelKey: 'nav_log'     },
];

export default function BottomNav({ activeTab, setActiveTab }: BottomNavProps) {
  const { t } = useTranslation();

  return (
    <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none px-3"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      <nav
        className="pointer-events-auto rounded-[24px] w-full flex"
        style={{
          background: 'var(--z-nav-bg)',
          backdropFilter: 'var(--z-glass-blur)',
          WebkitBackdropFilter: 'var(--z-glass-blur)',
          border: '0.5px solid var(--z-border)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
        }}
      >
        {TABS.map(({ id, Icon, labelKey }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className="flex-1 flex flex-col items-center justify-center gap-1 py-2.5 transition-transform active:scale-95"
              style={{ color: isActive ? 'var(--z-cyan)' : 'var(--z-muted)' }}
            >
              <Icon size={22} strokeWidth={isActive ? 2.3 : 1.7} />
              <span className="text-[11px] font-medium leading-none">{t(labelKey)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

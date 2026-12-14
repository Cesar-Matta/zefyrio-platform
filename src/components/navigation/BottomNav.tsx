"use client";
// BottomNav — four tabs, each one a clear task: Vuelo (can I fly now?),
// Clima (forecast), Mapa (one map with layers) and Bitácora (my flights).

import type { ComponentType } from "react";
import { CloudSun, Map as MapIcon, BookOpen } from "lucide-react";
import DroneIcon from "@/components/ui/DroneIcon";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { useStore } from "@/store/useStore";
import type { TranslationKey } from "@/lib/i18n/locales/en";

export type TabId = 'vuelo' | 'clima' | 'mapa' | 'bitacora';

interface BottomNavProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
}

type NavIcon = ComponentType<{ size?: number | string; strokeWidth?: number | string }>;

const TABS: { id: TabId; Icon: NavIcon; labelKey: TranslationKey }[] = [
  { id: 'vuelo',    Icon: DroneIcon, labelKey: 'nav_flight'  },
  { id: 'clima',    Icon: CloudSun,  labelKey: 'nav_weather' },
  { id: 'mapa',     Icon: MapIcon,   labelKey: 'nav_map'     },
  { id: 'bitacora', Icon: BookOpen,  labelKey: 'nav_log'     },
];

export default function BottomNav({ activeTab, setActiveTab }: BottomNavProps) {
  const { t } = useTranslation();
  const zones = useStore(s => s.nearbyZones);

  return (
    <div className="absolute bottom-0 left-0 right-0 z-[1150] pointer-events-none px-3"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
      <nav
        className="pointer-events-auto rounded-[22px] w-full max-w-[420px] mx-auto flex"
        style={{
          background: 'var(--z-nav-bg)',
          backdropFilter: 'var(--z-glass-blur)',
          WebkitBackdropFilter: 'var(--z-glass-blur)',
          border: '0.5px solid var(--z-border)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.16)',
        }}
      >
        {TABS.map(({ id, Icon, labelKey }) => {
          const isActive = activeTab === id;
          const badge = id === 'mapa' && zones ? (zones > 9 ? '9+' : String(zones)) : null;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={badge ? `${t(labelKey)}: ${zones} zonas o avisos cerca` : undefined}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 transition-transform active:scale-95"
              style={{ color: isActive ? 'var(--z-cyan)' : 'var(--z-muted)' }}
            >
              <span className="relative">
                <Icon size={21} strokeWidth={isActive ? 2.2 : 1.7} />
                {badge && (
                  <span aria-hidden className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full text-[10px] font-bold leading-4 text-center text-white"
                    style={{ background: 'var(--color-system-orange)' }}>{badge}</span>
                )}
              </span>
              <span className="text-[10px] font-medium leading-none">{t(labelKey)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

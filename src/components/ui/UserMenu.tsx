"use client";
// UserMenu — unified Apple-style command menu & pilot profile launcher.
// Replaces the old floating bottom bar so nothing covers the map or cards.

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  User, Settings, LogOut, Moon, Sun, CloudSun, Map as MapIcon, BookOpen,
  Wind, Menu, Mail, Copy, Check, Building2, ShieldCheck, BatteryCharging,
  Calculator, Shield, Languages,
} from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import Sheet from '@/components/ui/Sheet';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useStore } from '@/store/useStore';
import { useTranslation } from '@/lib/i18n/useTranslation';
import PushNotificationManager from '@/components/ui/PushNotificationManager';
import ProfileSheet, { type ProfileView } from '@/components/profile/ProfileSheet';
import type { SpotLocation } from '@/components/profile/SpotsManager';
import { usePilotData } from '@/components/profile/usePilotData';
import { signedUrls } from '@/lib/api/pilot';

export type TabId = 'vuelo' | 'clima' | 'mapa' | 'bitacora';

interface SupabaseUser {
  email?: string | null;
  user_metadata?: {
    full_name?: string;
    name?: string;
    avatar_url?: string;
    picture?: string;
  };
}

interface UserMenuProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenSearch?: () => void;
  showWindy?: boolean;
  onToggleWindy?: () => void;
  currentLocation?: SpotLocation | null;
  onSelectSpot?: (spot: SpotLocation, targetTab: 'vuelo' | 'mapa') => void;
}

const isDevBypass = process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === 'true';

const NAV_ITEMS: Array<{ id: TabId; labelEs: string; labelEn: string; subEs: string; subEn: string; icon: typeof CloudSun | typeof DroneIcon }> = [
  { id: 'vuelo',    labelEs: 'Vuelo',    labelEn: 'Flight',  subEs: 'Resumen hoy',    subEn: 'Today summary', icon: DroneIcon },
  { id: 'clima',    labelEs: 'Clima',    labelEn: 'Weather', subEs: 'Horas y 8 días', subEn: 'Hourly & 8-day', icon: CloudSun },
  { id: 'mapa',     labelEs: 'Mapa',     labelEn: 'Map',     subEs: 'Zonas y radar',  subEn: 'Zones & radar',  icon: MapIcon },
  { id: 'bitacora', labelEs: 'Bitácora', labelEn: 'Logbook', subEs: 'Vuelos y PDF',   subEn: 'Flights & PDF',  icon: BookOpen },
];

export default function UserMenu({ activeTab, onSelectTab, showWindy, onToggleWindy, currentLocation, onSelectSpot }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(
    isDevBypass ? { email: 'dev@zefyrio.local', user_metadata: { full_name: 'Dev Mode' } } : null
  );
  const wrapperRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const supabase = createClient();
  const { isDark, toggleTheme } = useTheme();
  const { tr, locale, setLocale } = useTranslation();
  const nearbyZones = useStore((s) => s.nearbyZones);
  const { profile } = usePilotData();
  const [profileView, setProfileView] = useState<ProfileView | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<{ path: string; url: string } | null>(null);
  const photoPath = profile?.photo_path ?? null;

  useEffect(() => {
    if (!photoPath) return;
    let alive = true;
    signedUrls([photoPath]).then((u) => { if (alive && u[photoPath]) setPhotoUrl({ path: photoPath, url: u[photoPath] }); });
    return () => { alive = false; };
  }, [photoPath]);

  useEffect(() => {
    if (isDevBypass) return;
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user as SupabaseUser | null);
      if (data.user) {
        fetch('/api/admin/me')
          .then((r) => (r.ok ? r.json() : { isAdmin: false }))
          .then((d: { isAdmin?: boolean }) => setIsSuperadmin(Boolean(d.isAdmin)))
          .catch(() => {});
      }
    });
  }, [supabase]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleSignOut = async () => {
    if (isDevBypass) {
      alert('Modo desarrollo activo (NEXT_PUBLIC_DEV_BYPASS_AUTH=true). El logout solo aplica con auth real.');
      return;
    }
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Piloto';
  const ownPhoto = photoPath && photoUrl?.path === photoPath ? photoUrl.url : null;
  const avatarUrl = ownPhoto || user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  return (
    <div ref={wrapperRef} className="relative">
      {/* Permanent Profile + Menu Pill */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="h-[38px] pl-2.5 pr-1 rounded-full flex items-center gap-1.5 transition active:scale-95 shrink-0 cursor-pointer shadow-sm"
        style={{
          background: open ? 'var(--z-cyan)' : 'var(--z-card)',
          border: '0.5px solid var(--z-border)',
          color: open ? '#ffffff' : 'var(--z-text)',
        }}
        aria-label="Menú principal y perfil"
        aria-expanded={open}
      >
        <Menu className="w-4 h-4" />
        <span
          className="w-[30px] h-[30px] rounded-full overflow-hidden flex items-center justify-center shrink-0"
          style={{
            background: avatarUrl ? 'transparent' : 'linear-gradient(180deg, #E5E5EA 0%, #D1D1D6 100%)',
            border: '0.5px solid rgba(0,0,0,0.15)',
          }}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
          ) : (
            <User className="w-5 h-5 translate-y-[2px]" style={{ color: '#ffffff' }} fill="#ffffff" strokeWidth={1} />
          )}
        </span>
      </button>

      {/* Complete Apple-style Menu Panel */}
      {open && (
        <div
          className="absolute right-0 top-12 w-[min(88vw,310px)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-[24px] shadow-2xl z-[1250] animate-in fade-in slide-in-from-top-2 duration-200"
          style={{
            background: 'var(--z-surface)',
            border: '1px solid var(--z-border)',
            boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
          }}
        >
          {/* Pilot header */}
          <button
            type="button"
            onClick={() => { setOpen(false); setProfileView('home'); }}
            className="w-full p-3.5 flex items-center gap-3 border-b text-left hover:bg-white/5 transition"
            style={{ borderColor: 'var(--z-border)' }}
          >
            <div
              className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0"
              style={{ background: avatarUrl ? 'transparent' : 'var(--z-card)', border: '1px solid var(--z-border)' }}
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <User className="w-5 h-5" style={{ color: 'var(--z-muted)' }} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>{displayName}</p>
              <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>{user?.email || tr('Perfil de piloto', 'Pilot profile')}</p>
            </div>
          </button>

          {/* Main App Navigation (replaces bottom floating bar) */}
          <div className="p-3 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider px-1 mb-2" style={{ color: 'var(--z-muted)' }}>
              {tr('Secciones', 'Sections')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const showBadge = item.id === 'mapa' && nearbyZones !== null && nearbyZones > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => { onSelectTab(item.id); setOpen(false); }}
                    className="relative rounded-2xl p-2.5 flex items-center gap-2.5 text-left transition active:scale-[0.97]"
                    style={{
                      background: active ? 'var(--z-cyan)' : 'var(--z-card)',
                      border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                      color: active ? '#ffffff' : 'var(--z-text)',
                    }}
                  >
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: active ? 'rgba(255,255,255,0.2)' : 'var(--z-surface)' }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold leading-tight truncate">{tr(item.labelEs, item.labelEn)}</p>
                      <p className="text-[10px] truncate" style={{ opacity: active ? 0.85 : 0.65 }}>{tr(item.subEs, item.subEn)}</p>
                    </div>
                    {showBadge && (
                      <span
                        className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white"
                        style={{ background: 'var(--color-system-orange)' }}
                      >
                        {nearbyZones > 99 ? '99+' : nearbyZones}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Map-only Wind layer toggle */}
          {activeTab === 'mapa' && onToggleWindy && (
            <div className="py-1 border-b" style={{ borderColor: 'var(--z-border)' }}>
              <MenuItem
                icon={Wind}
                label={showWindy ? tr('Volver al mapa aeronáutico', 'Back to aeronautical map') : tr('Abrir capa de viento animado', 'Open animated wind layer')}
                onClick={() => { setOpen(false); onToggleWindy(); }}
              />
            </div>
          )}

          {/* Compact 2x2 Cards (zero scroll!): Piloto, Equipo, Carnet, Negocio */}
          <div className="p-3 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider px-1 mb-2" style={{ color: 'var(--z-muted)' }}>
              {tr('Centro de piloto', 'Pilot Hub')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {([
                { view: 'home' as ProfileView, label: tr('Piloto', 'Pilot'), sub: tr('Perfil, docs y CV', 'Profile, docs & CV'), icon: User },
                { view: 'batteries' as ProfileView, label: tr('Equipo', 'Gear'), sub: tr('Baterías y mant.', 'Batteries & maint.'), icon: BatteryCharging },
                { view: 'wallet' as ProfileView, label: tr('Carnet', 'ID Pass'), sub: tr('Anverso y reverso', 'Front & back'), icon: ShieldCheck },
                { view: 'quotes' as ProfileView, label: tr('Cotizador', 'Quotes'), sub: tr('PDF e ingresos', 'PDF & income'), icon: Calculator },
              ]).map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.view}
                    type="button"
                    onClick={() => { setOpen(false); setProfileView(card.view); }}
                    className="rounded-2xl p-2.5 flex items-center gap-2 text-left transition active:scale-[0.97]"
                    style={{
                      background: 'var(--z-card)',
                      border: '1px solid var(--z-border)',
                      color: 'var(--z-text)',
                    }}
                  >
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)' }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold leading-tight truncate">{card.label}</p>
                      <p className="text-[10px] truncate" style={{ opacity: 0.65 }}>{card.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Configuración afuera + Idioma ES/EN + Alertas */}
          <div className="py-1 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <MenuItem icon={Settings} label={tr('Configuración y límites', 'Settings & Limits')} onClick={() => { setOpen(false); setProfileView('config'); }} />
            <div className="flex items-center justify-between gap-2 px-3.5 py-2">
              <span className="flex items-center gap-3 text-[13px] font-medium" style={{ color: 'var(--z-text)' }}>
                <Languages className="w-4 h-4 shrink-0" style={{ opacity: 0.8 }} />
                {tr('Idioma', 'Language')}
              </span>
              <div className="flex p-0.5 rounded-xl" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                {(['es', 'en'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLocale(lang)}
                    className="px-2.5 h-7 rounded-lg text-[11px] font-bold uppercase transition"
                    style={{
                      background: locale === lang ? 'var(--z-cyan)' : 'transparent',
                      color: locale === lang ? '#ffffff' : 'var(--z-muted)',
                    }}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="px-3.5 py-2.5 flex flex-col gap-1 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <PushNotificationManager />
          </div>

          {/* Theme + Support + Sign out */}
          <div className="py-1.5">
            <MenuItem
              icon={isDark ? Sun : Moon}
              label={isDark ? tr('Cambiar a modo claro', 'Switch to light mode') : tr('Cambiar a modo oscuro', 'Switch to dark mode')}
              onClick={toggleTheme}
            />
            <MenuItem
              icon={Mail}
              label={tr('Contacto y soporte', 'Contact & support')}
              onClick={() => { setOpen(false); setSupportOpen(true); }}
            />
            {isSuperadmin && (
              <MenuItem
                icon={Shield}
                label={tr('Panel Superadmin', 'Superadmin Panel')}
                onClick={() => { setOpen(false); router.push('/admin'); }}
              />
            )}
            <MenuItem icon={LogOut} label={tr('Cerrar sesión', 'Sign out')} onClick={handleSignOut} danger />
          </div>
        </div>
      )}

      {profileView && (
        <ProfileSheet
          key={profileView}
          open
          onClose={() => setProfileView(null)}
          startView={profileView}
          currentLocation={currentLocation}
          onSelectSpot={onSelectSpot}
        />
      )}

      <Sheet
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title="Contacto y soporte"
        subtitle="Atención a pilotos y empresas RPAS"
      >
        <div className="flex flex-col gap-3">
          <div
            className="rounded-[20px] p-4 flex flex-col gap-2"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
          >
            <p className="text-[13px] leading-relaxed" style={{ color: 'var(--z-text)' }}>
              ¿Tienes dudas, sugerencias, encontraste algún detalle o quieres Zefyrio para tu empresa o flota de drones? Escríbenos directo a:
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
              <span className="text-[14px] font-semibold font-data truncate" style={{ color: 'var(--z-cyan)' }}>
                support@nodyt.com
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText('support@nodyt.com').then(() => {
                    setCopiedEmail(true);
                    setTimeout(() => setCopiedEmail(false), 2000);
                  }).catch(() => {});
                }}
                className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-semibold shrink-0"
                style={{ background: 'var(--z-card)', color: copiedEmail ? 'var(--color-system-green)' : 'var(--z-text)', border: '1px solid var(--z-border)' }}
              >
                {copiedEmail ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedEmail ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </div>

          <a
            href="mailto:support@nodyt.com?subject=Soporte%20Zefyrio"
            className="w-full h-11 rounded-xl text-[14px] font-semibold text-white flex items-center justify-center gap-2 transition active:scale-[0.98]"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Mail className="w-4 h-4" /> Escribir a soporte
          </a>

          <a
            href="mailto:support@nodyt.com?subject=Consulta%20Empresas%20y%20Flotas%20Zefyrio"
            className="w-full h-11 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98]"
            style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
          >
            <Building2 className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} /> Consulta para empresas / flotas
          </a>
        </div>
      </Sheet>
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, danger }: {
  icon: typeof User | typeof DroneIcon; label: string; onClick: () => void; danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-3.5 py-2.5 text-[13px] font-medium transition hover:bg-white/5"
      style={{ color: danger ? 'var(--color-system-red)' : 'var(--z-text)' }}
    >
      <Icon className="w-4 h-4 shrink-0" style={{ opacity: danger ? 1 : 0.8 }} />
      <span className="flex-1 text-left">{label}</span>
    </button>
  );
}

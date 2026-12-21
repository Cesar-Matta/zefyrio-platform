"use client";
// UserMenu — unified Apple-style command menu & pilot profile launcher.
// Replaces the old floating bottom bar so nothing covers the map or cards.

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  User, Settings, LogOut, Moon, Sun, CloudSun, Map as MapIcon, BookOpen,
  Wind, Menu, Mail, Copy, Check, Building2, ShieldCheck, BatteryCharging,
  Calculator, Shield, Languages, Home, Route,
} from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import Sheet from '@/components/ui/Sheet';
import SupportTicketForm from '@/components/ui/SupportTicketForm';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useStore } from '@/store/useStore';
import { useTranslation } from '@/lib/i18n/useTranslation';
import PushNotificationManager from '@/components/ui/PushNotificationManager';
import ProfileSheet, { type ProfileView } from '@/components/profile/ProfileSheet';
import type { SpotLocation } from '@/components/profile/SpotsManager';
import { usePilotData } from '@/components/profile/usePilotData';
import { signedUrls } from '@/lib/api/pilot';
import { saveChosenPlace } from '@/lib/chosenPlace';
import { trackFeature, type TrackableFeature } from '@/lib/telemetry/trackFeature';

export type TabId = 'inicio' | 'vuelo' | 'clima' | 'mapa' | 'bitacora';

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
  onPlanFlight?: () => void;
  planActive?: boolean;
  onOpenSearch?: () => void;
  showWindy?: boolean;
  onToggleWindy?: () => void;
  currentLocation?: SpotLocation | null;
  onSelectSpot?: (spot: SpotLocation, targetTab: 'vuelo' | 'mapa') => void;
}

  const isDevBypass = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === 'true';

const NAV_ITEMS: Array<{
  id: TabId;
  labelEs: string; labelEn: string; labelPt: string;
  subEs: string; subEn: string; subPt: string;
  icon: typeof CloudSun | typeof DroneIcon;
}> = [
  { id: 'inicio',   labelEs: 'Inicio',   labelEn: 'Home',    labelPt: 'Início', subEs: 'Vista rápida',   subEn: 'Quick view',    subPt: 'Visão rápida',   icon: Home },
  { id: 'vuelo',    labelEs: 'Vuelo',    labelEn: 'Flight',  labelPt: 'Voo',    subEs: 'Análisis total', subEn: 'Full analysis', subPt: 'Análise total',  icon: DroneIcon },
  { id: 'clima',    labelEs: 'Clima',    labelEn: 'Weather', labelPt: 'Clima',  subEs: 'Horas y 8 días', subEn: 'Hourly & 8-day', subPt: 'Horas e 8 dias', icon: CloudSun },
  { id: 'mapa',     labelEs: 'Mapa',     labelEn: 'Map',     labelPt: 'Mapa',   subEs: 'Zonas y radar',  subEn: 'Zones & radar',  subPt: 'Zonas e radar',  icon: MapIcon },
  { id: 'bitacora', labelEs: 'Bitácora', labelEn: 'Logbook', labelPt: 'Diário', subEs: 'Vuelos y PDF',   subEn: 'Flights & PDF',  subPt: 'Voos e PDF',     icon: BookOpen },
];

const LANG_OPTIONS: Array<{ id: 'es' | 'en' | 'pt'; cc: string; label: string; aria: string }> = [
  { id: 'es', cc: 'co', label: 'ES', aria: 'Español' },
  { id: 'en', cc: 'us', label: 'EN', aria: 'English' },
  { id: 'pt', cc: 'br', label: 'PT', aria: 'Português (Brasil)' },
];

export default function UserMenu({ activeTab, onSelectTab, onPlanFlight, planActive = false, showWindy, onToggleWindy, currentLocation, onSelectSpot }: UserMenuProps) {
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
    if (!profileView) return;
    const map: Record<ProfileView, TrackableFeature> = {
      home: 'tool_profile',
      datos: 'tool_profile',
      docs: 'tool_profile',
      wallet: 'tool_carnet',
      courses: 'tool_courses',
      drones: 'tool_drones',
      batteries: 'tool_batteries',
      spots: 'tool_spots',
      passport: 'tool_passport',
      quotes: 'tool_quotes',
      config: 'tool_settings',
    };
    trackFeature(map[profileView] ?? 'tool_profile');
  }, [profileView]);

  useEffect(() => {
    if (supportOpen) trackFeature('tool_support');
  }, [supportOpen]);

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
    saveChosenPlace(null); // the next person on this device starts clean
    router.push('/login');
    router.refresh();
  };

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || tr('Piloto', 'Pilot', 'Piloto');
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
        aria-label={tr('Menú principal y perfil', 'Main menu and profile', 'Menu principal e perfil')}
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

      {/* Complete Apple-style Menu Panel — fixed viewport positioning + scroll isolation so Leaflet never clips or hijacks scroll */}
      {open && (
        <div
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="fixed right-3 w-[min(88vw,310px)] overflow-y-auto overscroll-contain rounded-[24px] shadow-2xl z-[2000] animate-in fade-in slide-in-from-top-2 duration-200"
          style={{
            top: 'max(3.75rem, calc(env(safe-area-inset-top) + 3.25rem))',
            maxHeight: 'calc(100dvh - max(4.5rem, env(safe-area-inset-top) + 4rem))',
            background: 'var(--z-surface)',
            border: '1px solid var(--z-border)',
            boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
            WebkitOverflowScrolling: 'touch',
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
              <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>{user?.email || tr('Perfil de piloto', 'Pilot profile', 'Perfil do piloto')}</p>
            </div>
          </button>

          {/* Main App Navigation (replaces bottom floating bar) */}
          <div className="p-3 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider px-1 mb-2" style={{ color: 'var(--z-muted)' }}>
              {tr('Secciones', 'Sections', 'Seções')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id && !(item.id === 'mapa' && planActive);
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
                      <p className="text-[13px] font-semibold leading-tight truncate">{tr(item.labelEs, item.labelEn, item.labelPt)}</p>
                      <p className="text-[10px] truncate" style={{ opacity: active ? 0.85 : 0.65 }}>{tr(item.subEs, item.subEn, item.subPt)}</p>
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
              {onPlanFlight && <button type="button" onClick={() => { setOpen(false); onPlanFlight(); }}
                className="relative min-h-16 rounded-2xl p-2.5 flex items-center gap-2.5 text-left transition active:scale-[0.97]"
                style={{ background: planActive ? 'var(--z-cyan)' : 'var(--z-card)', color: planActive ? '#ffffff' : 'var(--z-text)', border: '1px solid var(--z-border)' }}>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: planActive ? 'rgba(255,255,255,0.2)' : 'var(--z-surface)' }}><Route className="w-4 h-4" /></div>
                <div className="min-w-0"><p className="text-[13px] font-semibold leading-tight truncate">{tr('Plan', 'Plan', 'Plano')}</p><p className="text-[10px] leading-tight" style={{ opacity: planActive ? 0.85 : 0.65 }}>{tr('Ruta y autonomía', 'Route & endurance', 'Rota e autonomia')}</p></div>
              </button>}
            </div>
          </div>

          {/* Map-only Wind layer toggle */}
          {activeTab === 'mapa' && onToggleWindy && (
            <div className="py-1 border-b" style={{ borderColor: 'var(--z-border)' }}>
              <MenuItem
                icon={Wind}
                label={showWindy ? tr('Volver al mapa aeronáutico', 'Back to aeronautical map', 'Voltar ao mapa aeronáutico') : tr('Abrir capa de viento animado', 'Open animated wind layer', 'Abrir camada de vento animado')}
                onClick={() => { setOpen(false); onToggleWindy(); }}
              />
            </div>
          )}

          {/* Compact 2x2 Cards (zero scroll!): Piloto, Equipo, Carnet, Negocio */}
          <div className="p-3 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider px-1 mb-2" style={{ color: 'var(--z-muted)' }}>
              {tr('Centro de piloto', 'Pilot Hub', 'Central do Piloto')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {([
                { view: 'home' as ProfileView, label: tr('Piloto', 'Pilot', 'Piloto'), sub: tr('Perfil, docs y CV', 'Profile, docs & CV', 'Perfil, docs e CV'), icon: User },
                { view: 'batteries' as ProfileView, label: tr('Equipo', 'Gear', 'Equipamento'), sub: tr('Baterías y mant.', 'Batteries & maint.', 'Baterias e manut.'), icon: BatteryCharging },
                { view: 'wallet' as ProfileView, label: tr('Carnet', 'ID Pass', 'Carteirinha'), sub: tr('Anverso y reverso', 'Front & back', 'Frente e verso'), icon: ShieldCheck },
                { view: 'quotes' as ProfileView, label: tr('Cotizador', 'Quotes', 'Orçamentos'), sub: tr('PDF e ingresos', 'PDF & income', 'PDF e receita'), icon: Calculator },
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

              {/* Settings & Limits card matching the other cards */}
              <button
                type="button"
                onClick={() => { setOpen(false); setProfileView('config'); }}
                className="col-span-2 rounded-2xl p-2.5 flex items-center gap-2.5 text-left transition active:scale-[0.97]"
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
                  <Settings className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold leading-tight truncate">
                    {tr('Configuración y límites', 'Settings & Limits', 'Configurações e limites')}
                  </p>
                  <p className="text-[10px] truncate" style={{ opacity: 0.65 }}>
                    {tr('Unidades, umbrales y satélites GNSS', 'Units, wind thresholds & GNSS', 'Unidades, limites e satélites GNSS')}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Selector de idioma con 3 banderas reales (ES / EN / PT-BR) */}
          <div className="py-2 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <div className="px-3.5 flex flex-col gap-1.5">
              <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
                <Languages className="w-3.5 h-3.5 shrink-0" />
                {tr('Idioma', 'Language', 'Idioma')}
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                {LANG_OPTIONS.map((lang) => {
                  const active = locale === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      aria-label={lang.aria}
                      aria-pressed={active}
                      onClick={() => setLocale(lang.id)}
                      className="h-8 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5 transition active:scale-95"
                      style={{
                        background: active ? 'var(--z-cyan)' : 'transparent',
                        color: active ? '#ffffff' : 'var(--z-text)',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://flagcdn.com/w40/${lang.cc}.png`}
                        alt=""
                        width={18}
                        height={13}
                        className="w-[18px] h-[13px] object-cover rounded-[2px] shrink-0"
                        loading="lazy"
                      />
                      <span>{lang.label}</span>
                    </button>
                  );
                })}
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
              label={isDark ? tr('Cambiar a modo claro', 'Switch to light mode', 'Mudar para modo claro') : tr('Cambiar a modo oscuro', 'Switch to dark mode', 'Mudar para modo escuro')}
              onClick={toggleTheme}
            />
            <MenuItem
              icon={Mail}
              label={tr('Contacto y soporte', 'Contact & support', 'Contato e suporte')}
              onClick={() => { setOpen(false); setSupportOpen(true); }}
            />
            {isSuperadmin && (
              <MenuItem
                icon={Shield}
                label={tr('Panel Superadmin', 'Superadmin Panel', 'Painel Superadmin')}
                onClick={() => { setOpen(false); router.push('/admin'); }}
              />
            )}
            <MenuItem icon={LogOut} label={tr('Cerrar sesión', 'Sign out', 'Sair da conta')} onClick={handleSignOut} danger />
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
        title={tr('Contacto y soporte', 'Contact & support', 'Contato e suporte')}
        subtitle={tr('Atención a pilotos y empresas RPAS', 'Support for RPAS pilots and companies', 'Atendimento a pilotos e empresas RPAS')}
      >
        <div className="flex flex-col gap-3">
          <SupportTicketForm
            defaultEmail={user?.email ?? ''}
            defaultName={profile?.full_name ?? user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? ''}
            route="/"
          />

          <div
            className="rounded-[20px] p-4 flex flex-col gap-2"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
          >
            <p className="text-[13px] leading-relaxed" style={{ color: 'var(--z-text)' }}>
              {tr(
                '¿Tienes dudas, sugerencias, encontraste algún detalle o quieres Zefyrio para tu empresa o flota de drones? Escríbenos directo a:',
                'Have questions, feedback, spotted an issue, or want Zefyrio for your drone company or fleet? Reach out directly to:',
                'Tem dúvidas, sugestões, encontrou algum detalhe ou quer o Zefyrio para sua empresa ou frota de drones? Escreva diretamente para:'
              )}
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
                {copiedEmail ? tr('Copiado', 'Copied', 'Copiado') : tr('Copiar', 'Copy', 'Copiar')}
              </button>
            </div>
          </div>

          <a
            href="mailto:support@nodyt.com?subject=Soporte%20Zefyrio"
            className="w-full h-11 rounded-xl text-[14px] font-semibold text-white flex items-center justify-center gap-2 transition active:scale-[0.98]"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Mail className="w-4 h-4" /> {tr('Escribir a soporte', 'Email support', 'Escrever para o suporte')}
          </a>

          <a
            href="mailto:support@nodyt.com?subject=Consulta%20Empresas%20y%20Flotas%20Zefyrio"
            className="w-full h-11 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98]"
            style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
          >
            <Building2 className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} /> {tr('Consulta para empresas / flotas', 'Enterprise & fleet inquiry', 'Consulta para empresas / frotas')}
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

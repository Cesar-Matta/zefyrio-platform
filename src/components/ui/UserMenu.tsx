"use client";
// UserMenu — avatar button + dropdown with weather alerts, theme and sign out.
// This is the app's settings place: the bottom bar only holds the four tabs.

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { User, Settings, LogOut, Moon, Sun } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/providers/ThemeProvider';
import PushNotificationManager from '@/components/ui/PushNotificationManager';
import ProfileSheet, { type ProfileView } from '@/components/profile/ProfileSheet';
import { usePilotData } from '@/components/profile/usePilotData';
import { signedUrls } from '@/lib/api/pilot';

interface SupabaseUser {
  email?: string | null;
  user_metadata?: {
    full_name?: string;
    name?: string;
    avatar_url?: string;
    picture?: string;
  };
}

const isDevBypass = process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === 'true';

export default function UserMenu() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(
    isDevBypass ? { email: 'dev@zefyrio.local', user_metadata: { full_name: 'Dev Mode' } } : null
  );
  const wrapperRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const supabase = createClient();
  const { isDark, toggleTheme } = useTheme();
  const { profile } = usePilotData();
  const [profileView, setProfileView] = useState<ProfileView | null>(null);
  const [photoUrl, setPhotoUrl] = useState<{ path: string; url: string } | null>(null);
  const photoPath = profile?.photo_path ?? null;

  // The pilot's own photo (private file, short-lived link).
  useEffect(() => {
    if (!photoPath) return;
    let alive = true;
    signedUrls([photoPath]).then((u) => { if (alive && u[photoPath]) setPhotoUrl({ path: photoPath, url: u[photoPath] }); });
    return () => { alive = false; };
  }, [photoPath]);

  useEffect(() => {
    if (isDevBypass) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user as SupabaseUser | null));
  }, [supabase]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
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
      {/* Avatar button */}
      <button
        onClick={() => setOpen(!open)}
        className="w-[38px] h-[38px] rounded-full overflow-hidden flex items-center justify-center transition shrink-0 cursor-pointer hover:brightness-105 shadow-sm"
        style={{
          background: avatarUrl ? 'transparent' : 'linear-gradient(180deg, #E5E5EA 0%, #D1D1D6 100%)',
          border: '0.5px solid rgba(0,0,0,0.15)',
        }}
        aria-label="Menú de usuario"
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center translate-y-[4px]">
            <User className="w-7 h-7" style={{ color: '#ffffff' }} fill="#ffffff" strokeWidth={1} />
          </div>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div
          className="absolute right-0 top-12 w-64 rounded-2xl overflow-hidden shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-200"
          style={{
            background: 'var(--z-surface)',
            border: '1px solid var(--z-border)',
            boxShadow: '0 10px 40px rgba(0,0,0,0.5)',
          }}
        >
          {/* User info */}
          <div className="p-3 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <p className="text-xs font-bold truncate" style={{ color: 'var(--z-text)' }}>
              {displayName}
            </p>
            <p className="text-[10px] truncate" style={{ color: 'var(--z-text)' }}>
              {user?.email || '—'}
            </p>
          </div>

          <div className="py-1 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <MenuItem icon={User} label="Mi perfil" onClick={() => { setOpen(false); setProfileView('home'); }} />
            <MenuItem icon={Settings} label="Configuración" onClick={() => { setOpen(false); setProfileView('config'); }} />
          </div>

          {/* Weather alerts */}
          <div className="p-3 flex flex-col gap-1.5">
            <p className="text-[10px] font-semibold" style={{ color: 'var(--z-muted)' }}>Alertas</p>
            <PushNotificationManager />
          </div>

          {/* Theme toggle */}
          <div className="border-t" style={{ borderColor: 'var(--z-border)' }}>
            <button
              onClick={toggleTheme}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs transition hover:bg-white/5"
              style={{ color: 'var(--z-text)' }}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="flex-1 text-left">
                {isDark ? 'Modo claro' : 'Modo oscuro'}
              </span>
            </button>
          </div>

          {/* Sign out */}
          <div className="py-1 border-t" style={{ borderColor: 'var(--z-border)' }}>
            <MenuItem icon={LogOut} label="Cerrar sesión" onClick={handleSignOut} danger />
          </div>
        </div>
      )}

      {profileView && (
        <ProfileSheet key={profileView} open onClose={() => setProfileView(null)} startView={profileView} />
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, disabled, danger }: {
  icon: typeof User; label: string; onClick: () => void; disabled?: boolean; danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs transition hover:bg-white/5 disabled:opacity-60 disabled:cursor-not-allowed"
      style={{ color: danger ? 'var(--color-system-red)' : 'var(--z-text)' }}
    >
      <Icon className="w-3.5 h-3.5" />
      <span className="flex-1 text-left">{label}</span>
      {disabled && <span className="text-[9px]" style={{ color: 'var(--z-muted)' }}>Pronto</span>}
    </button>
  );
}


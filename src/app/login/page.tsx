"use client";

import { useState } from 'react';
import { Loader2 } from 'lucide-react';

const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);
import { createClient } from '@/lib/supabase/client';

// Google-only sign-in: Zefyrio stores no passwords, so leaked-password checks don't apply.
export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    // Surface any error returned by the OAuth callback (?error=...)
    if (typeof window === 'undefined') return '';
    const urlError = new URLSearchParams(window.location.search).get('error');
    return urlError ? decodeURIComponent(urlError) : '';
  });
  const supabase = createClient();

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    // On success the browser leaves for Google, so only reset on failure.
    if (error) {
      setError('No se pudo conectar con Google. Intenta de nuevo.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-0 md:p-8 font-sans relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[var(--z-surface)]/5 rounded-full blur-[120px] pointer-events-none" />

      <main className="w-full max-w-[430px] h-[100dvh] md:h-auto bg-dark-bg relative overflow-hidden md:rounded-[3rem] shadow-[0_0_50px_rgba(0,0,0,0.8)] flex flex-col items-center border-[10px] md:border-x-[12px] md:border-y-[24px] border-[#0a0a0a] z-10">
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:24px_24px]" />

        <div className="w-full h-full px-8 py-12 flex flex-col relative z-10">

          {/* Logo */}
          <div className="flex flex-col items-center justify-center mt-12 mb-10">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-system-blue/20 to-transparent border border-[var(--z-border)]/30 flex items-center justify-center mb-6 relative shadow-[0_0_30px_rgba(0,240,255,0.15)]">
              <img src="/logo-dark.png" alt="Zefyrio Logo" className="w-12 h-12 relative z-10 object-contain" />
              <div className="absolute inset-0 rounded-full bg-[var(--z-surface)]/10 animate-ping duration-3000" />
            </div>
            <h1 className="text-4xl font-black text-white tracking-tighter">ZEFYRIO</h1>
            <p className="text-[10px] font-medium text-gray-400 tracking-tight mt-2 uppercase tracking-widest">Meteorología para Drones</p>
          </div>

          <div className="flex flex-col gap-4 w-full">

            {/* Google OAuth */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="w-full bg-white text-dark-bg font-semibold rounded-xl py-3.5 flex items-center justify-center gap-3 hover:bg-gray-200 transition-colors disabled:opacity-50 text-sm"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
              Continuar con Google
            </button>

            {error && (
              <p className="text-xs px-1 text-center" style={{ color: 'var(--color-system-red)' }}>
                {error}
              </p>
            )}

            <p className="text-center text-gray-500 text-xs leading-relaxed">
              Entras con tu cuenta de Google. Si es la primera vez, se crea tu cuenta de Zefyrio.
            </p>
          </div>

          <p className="text-center text-gray-600 text-[10px] mt-8 leading-relaxed">
            Al acceder aceptas los Términos de Servicio de Zefyrio.
          </p>
        </div>
      </main>
    </div>
  );
}

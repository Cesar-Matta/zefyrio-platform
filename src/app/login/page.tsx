"use client";

import { useEffect, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';

const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import Sheet from '@/components/ui/Sheet';
import SupportTicketForm from '@/components/ui/SupportTicketForm';

// Passwordless only: Google or a one-time code sent by email. Zefyrio stores
// no passwords, so there is nothing to leak or to check against breach lists.
const RESEND_SECONDS = 60; // Supabase allows one code per address per minute.

function codeError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('rate') || m.includes('seconds')) return 'Espera un minuto antes de pedir otro código.';
  if (m.includes('expired') || m.includes('invalid')) return 'El código no es válido o ya venció. Pide uno nuevo.';
  if (m.includes('not authorized') || m.includes('sending')) return 'No se pudo enviar el correo ahora. Intenta más tarde o entra con Google.';
  if (m.includes('email')) return 'Revisa que el correo esté bien escrito.';
  return 'No se pudo completar. Intenta de nuevo.';
}

const noopSubscribe = () => () => {};

export default function LoginPage() {
  const { tr, locale, setLocale } = useTranslation();
  const [loading, setLoading] = useState<'google' | 'send' | 'verify' | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState(() => {
    // Surface any error returned by the OAuth callback (?error=...)
    if (typeof window === 'undefined') return '';
    const urlError = new URLSearchParams(window.location.search).get('error');
    return urlError ? decodeURIComponent(urlError) : '';
  });
  // Set only by this device's own account deletion (a link can't fake it); cleared
  // as soon as a new sign-in starts. Server snapshot is false so hydration matches.
  const deletedFlag = useSyncExternalStore(
    noopSubscribe,
    () => { try { return sessionStorage.getItem('zefyrio:accountDeleted') === '1'; } catch { return false; } },
    () => false,
  );
  const accountDeleted = deletedFlag && !codeSent && !loading;
  const clearDeletedFlag = () => { try { sessionStorage.removeItem('zefyrio:accountDeleted'); } catch { /* ignore */ } };
  // Shown while on this page only: leaving it clears the notice for good.
  useEffect(() => clearDeletedFlag, []);
  const supabase = createClient();

  // Guard against Android Chrome bfcache restoring /login on hardware Back button
  // when the pilot already has an active session.
  useEffect(() => {
    let alive = true;
    const redirectIfSignedIn = () => {
      supabase.auth.getUser().then(async ({ data }) => {
        if (!alive || !data.user) return;
        const { data: active } = await supabase.rpc('has_active_pilot_session');
        if (alive && active === true) {
          window.location.replace('/');
        }
      }).catch(() => {});
    };
    redirectIfSignedIn();
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) redirectIfSignedIn();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => {
      alive = false;
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [supabase]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleGoogle = async () => {
    clearDeletedFlag();
    setError('');
    setLoading('google');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    // On success the browser leaves for Google, so only reset on failure.
    if (error) {
      setError('No se pudo conectar con Google. Intenta de nuevo.');
      setLoading(null);
    }
  };

  const sendCode = async (e?: React.FormEvent) => {
    clearDeletedFlag();
    e?.preventDefault();
    if (cooldown > 0) return;
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(tr('Ingresa un correo electrónico válido.', 'Enter a valid email address.', 'Informe um endereço de e-mail válido.'));
      return;
    }
    setError('');
    setLoading('send');
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setLoading(null);
    if (error) {
      setError(codeError(error.message));
      return;
    }
    setCodeSent(true);
    setCode('');
    setCooldown(RESEND_SECONDS);
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading('verify');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    if (error) {
      setError(codeError(error.message));
      setLoading(null);
      return;
    }
    // Replace /login in browser history so Android Back doesn't return to /login.
    window.location.replace('/');
  };

  const inputClass =
    'w-full bg-[#111625]/80 border border-white/5 rounded-xl px-4 py-3.5 text-white placeholder-gray-600 focus:outline-none focus:border-[var(--z-border)]/50 focus:ring-1 focus:ring-system-blue/20 transition-all text-sm';

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-0 md:p-8 font-sans relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[var(--z-surface)]/5 rounded-full blur-[120px] pointer-events-none" />

      <main className="w-full max-w-[430px] h-[100dvh] md:h-auto bg-dark-bg relative overflow-hidden md:rounded-[3rem] shadow-[0_0_50px_rgba(0,0,0,0.8)] flex flex-col items-center border-[10px] md:border-x-[12px] md:border-y-[24px] border-[#0a0a0a] z-10">
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:24px_24px]" />

        <div className="w-full h-full px-8 py-12 flex flex-col relative z-10">

          {/* Compact 3-flag language switcher */}
          <div className="flex justify-end gap-1">
            {([
              { id: 'es' as const, flag: '🇨🇴', label: 'ES' },
              { id: 'en' as const, flag: '🇺🇸', label: 'EN' },
              { id: 'pt' as const, flag: '🇧🇷', label: 'PT' },
            ]).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLocale(l.id)}
                className="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
                style={{
                  background: locale === l.id ? 'rgba(0,122,255,0.28)' : 'rgba(255,255,255,0.06)',
                  color: locale === l.id ? '#ffffff' : '#9ca3af',
                  border: `1px solid ${locale === l.id ? 'rgba(0,122,255,0.6)' : 'rgba(255,255,255,0.08)'}`,
                }}
              >
                <span>{l.flag}</span><span>{l.label}</span>
              </button>
            ))}
          </div>

          {/* Logo */}
          <div className="flex flex-col items-center justify-center mt-8 mb-10">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-system-blue/20 to-transparent border border-[var(--z-border)]/30 flex items-center justify-center mb-6 relative shadow-[0_0_30px_rgba(0,240,255,0.15)]">
              <img src="/logo-dark.png" alt="Zefyrio Logo" className="w-12 h-12 relative z-10 object-contain" />
              <div className="absolute inset-0 rounded-full bg-[var(--z-surface)]/10 animate-ping duration-3000" />
            </div>
            <h1 className="text-4xl font-black text-white tracking-tighter">ZEFYRIO</h1>
            <p className="text-[10px] font-medium text-gray-400 tracking-widest mt-2 uppercase text-center">
              {tr('Centro de Operaciones para Pilotos de Drones', 'Drone Pilot Operations Center', 'Central de Operações para Pilotos de Drones')}
            </p>
          </div>

          <div className="flex flex-col gap-4 w-full">

            {/* Google OAuth */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading !== null}
              className="w-full bg-white text-dark-bg font-semibold rounded-xl py-3.5 flex items-center justify-center gap-3 hover:bg-gray-200 transition-colors disabled:opacity-50 text-sm"
            >
              {loading === 'google' ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
              {tr('Continuar con Google', 'Continue with Google', 'Continuar com o Google')}
            </button>

            <div className="flex items-center gap-4">
              <div className="flex-1 h-px bg-white/5" />
              <span className="text-[10px] text-gray-600 font-medium">{tr('O CON TU CORREO', 'OR WITH EMAIL', 'OU COM SEU E-MAIL')}</span>
              <div className="flex-1 h-px bg-white/5" />
            </div>

            {!codeSent ? (
              <form onSubmit={sendCode} noValidate className="flex flex-col gap-3">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={tr('tu@correo.com', 'you@email.com', 'voce@email.com')}
                  aria-label={tr('Correo', 'Email', 'E-mail')}
                  className={inputClass}
                />
                <button
                  type="submit"
                  disabled={loading !== null}
                  className="w-full bg-[#1a1f2e] border border-white/5 text-white font-semibold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:bg-[#252a3a] transition-colors disabled:opacity-50 text-sm"
                >
                  {loading === 'send' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                  {tr('Enviarme un código', 'Send me a code', 'Enviar código')}
                </button>
              </form>
            ) : (
              <form onSubmit={verifyCode} noValidate className="flex flex-col gap-3">
                <p className="text-xs text-gray-400 text-center leading-relaxed">
                  {tr('Te enviamos un código a', 'We sent a code to', 'Enviamos um código para')}{' '}
                  <span className="text-white font-semibold break-all">{email.trim()}</span>.{' '}
                  {tr('Si no llega, revisa la carpeta de spam.', 'Check spam if you do not see it.', 'Se não chegar, verifique o spam.')}
                </p>
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6,10}"
                  maxLength={10}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder={tr('Código', 'Code', 'Código')}
                  aria-label={tr('Código del correo', 'Email code', 'Código do e-mail')}
                  className={`${inputClass} text-center tracking-[0.4em] font-mono text-lg`}
                />
                <button
                  type="submit"
                  disabled={loading !== null || code.length < 6}
                  className="w-full bg-[#1a1f2e] border border-white/5 text-white font-semibold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:bg-[#252a3a] transition-colors disabled:opacity-50 text-sm"
                >
                  {loading === 'verify' && <Loader2 className="w-4 h-4 animate-spin" />}
                  {tr('Entrar', 'Sign in', 'Entrar')}
                </button>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => { setCodeSent(false); setCode(''); setError(''); }}
                    className="flex items-center gap-1 text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    <ArrowLeft className="w-3 h-3" /> {tr('Cambiar correo', 'Change email', 'Trocar e-mail')}
                  </button>
                  <button
                    type="button"
                    onClick={() => sendCode()}
                    disabled={cooldown > 0 || loading !== null}
                    className="text-gray-500 hover:text-gray-300 transition-colors disabled:opacity-50"
                  >
                    {cooldown > 0
                      ? tr(`Reenviar en ${cooldown} s`, `Resend in ${cooldown} s`, `Reenviar em ${cooldown} s`)
                      : tr('Reenviar código', 'Resend code', 'Reenviar código')}
                  </button>
                </div>
              </form>
            )}

            {accountDeleted && !error && (
              <p role="status" className="text-xs px-1 text-center" style={{ color: 'var(--color-system-green, #16a34a)' }}>
                {tr('Tu cuenta y tus datos se eliminaron.', 'Your account and data were deleted.', 'Sua conta e seus dados foram excluídos.')}
              </p>
            )}

            {error && (
              <p role="alert" className="text-xs px-1 text-center" style={{ color: 'var(--color-system-red)' }}>
                {error}
              </p>
            )}

            <p className="text-center text-gray-500 text-xs leading-relaxed">
              {tr(
                'Sin contraseñas. Si es la primera vez, se crea tu cuenta de Zefyrio.',
                'No passwords. First time? Your Zefyrio account is created automatically.',
                'Sem senhas. Primeira vez? Sua conta Zefyrio é criada automaticamente.'
              )}
            </p>

            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="w-full text-center py-2 text-[11px] text-gray-400 hover:text-gray-200 transition-colors"
            >
              {tr(
                '¿Problemas para entrar o consulta de empresas? Escríbenos',
                'Trouble signing in or enterprise inquiry? Contact us',
                'Problemas para entrar ou consulta empresarial? Fale conosco'
              )}
            </button>
          </div>

          <Sheet
            open={supportOpen}
            onClose={() => setSupportOpen(false)}
            title={tr('Contacto y soporte', 'Contact & support', 'Contato e suporte')}
            subtitle={tr('Te responderemos pronto a tu correo', 'We will reply to your email soon', 'Responderemos ao seu e-mail em breve')}
          >
            <SupportTicketForm defaultEmail={email} route="/login" />
          </Sheet>

          <p className="text-center text-gray-500 text-[10px] mt-8 leading-relaxed">
            {tr('Al continuar aceptas los ', 'By continuing you accept the ', 'Ao continuar você aceita os ')}
            <a href="/terminos" className="underline hover:text-gray-300">
              {tr('términos', 'terms', 'termos')}
            </a>
            {tr(' y la ', ' and ', ' e a ')}
            <a href="/privacidad" className="underline hover:text-gray-300">
              {tr('política de privacidad', 'privacy policy', 'política de privacidade')}
            </a>
            {' · '}
            <a href="/seguridad" className="underline hover:text-gray-300">
              {tr('seguridad', 'security', 'segurança')}
            </a>.
          </p>
        </div>
      </main>
    </div>
  );
}

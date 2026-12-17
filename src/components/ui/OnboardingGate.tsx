"use client";
// Mandatory 10-second onboarding gate for pilots missing Name or Country,
// plus automatic enforcement of admin force-logout and removal of legacy anonymous demo sessions.

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Globe, MapPin, User, ArrowRight } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { createClient } from '@/lib/supabase/client';
import { emptyProfile, loadProfile, saveProfile, type PilotProfile } from '@/lib/api/pilot';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { trackFeature } from '@/lib/telemetry/trackFeature';

const COUNTRIES = [
  'Colombia',
  'México',
  'Estados Unidos',
  'Brasil',
  'España',
  'Argentina',
  'Chile',
  'Perú',
  'Ecuador',
  'Honduras',
  'Costa Rica',
  'Panamá',
  'Guatemala',
  'República Dominicana',
  'Uruguay',
  'Paraguay',
  'Bolivia',
  'Venezuela',
  'El Salvador',
  'Nicaragua',
  'Canadá',
  'Portugal',
  'Otro',
];

export default function OnboardingGate() {
  const pathname = usePathname();
  const router = useRouter();
  const { tr } = useTranslation();

  const [open, setOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [baseProfile, setBaseProfile] = useState<PilotProfile | null>(null);
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('');
  const [otherCountry, setOtherCountry] = useState('');
  const [city, setCity] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pathname || /^\/(login|auth|verify|demo)(\/|$)/.test(pathname)) return;
    let stopped = false;
    const check = async () => {
      try {
        const res = await fetch('/api/auth/session-status', { cache: 'no-store' });
        if (!stopped && res.status === 401) {
          await createClient().auth.signOut({ scope: 'local' });
          router.replace('/login');
          router.refresh();
        }
      } catch { /* Offline access to cached work stays available. */ }
    };
    void check();
    // Cada 5 minutos (antes 30 s): la base ya bloquea una sesión cerrada en cada
    // consulta, así que esto solo sirve para mandar al login; al volver a la
    // pestaña se revisa al momento.
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void check(); }, 5 * 60_000);
    const onFocus = () => { void check(); };
    window.addEventListener('focus', onFocus);
    return () => { stopped = true; clearInterval(timer); window.removeEventListener('focus', onFocus); };
  }, [pathname, router]);

  useEffect(() => {
    if (!pathname) return;
    if (
      pathname.startsWith('/login') ||
      pathname.startsWith('/admin') ||
      pathname.startsWith('/verify') ||
      pathname.startsWith('/demo') ||
      pathname.startsWith('/auth')
    ) {
      return;
    }

    let alive = true;
    const supabase = createClient();

    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!alive || !user) return;

        // 1. Legacy anonymous demo sessions are signed out and sent to /login
        if (user.is_anonymous) {
          await supabase.auth.signOut();
          router.replace('/login');
          return;
        }

        // Session revocation is checked against the server independently above.
        // Check if the pilot profile already has name & country.
        const res = await loadProfile();
        if (!alive) return;
        const prof = res.data;
        const hasName = Boolean(prof?.full_name?.trim());
        const hasCountry = Boolean(prof?.country?.trim());

        if (hasName && hasCountry) {
          setOpen(false);
          return;
        }

        const metaName =
          (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
          (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
          '';

        setUserId(user.id);
        setBaseProfile(prof ?? emptyProfile(user.id));
        setFullName(prof?.full_name?.trim() || metaName);
        if (prof?.country?.trim()) {
          if (COUNTRIES.includes(prof.country.trim())) {
            setCountry(prof.country.trim());
          } else {
            setCountry('Otro');
            setOtherCountry(prof.country.trim());
          }
        }
        setCity(prof?.city?.trim() || '');
        setOpen(true);
      } catch {
        // Never block app if offline
      }
    })();

    return () => { alive = false; };
  }, [pathname, router]);

  if (!open || !userId) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = fullName.trim();
    const cleanCountry = (country === 'Otro' ? otherCountry : country).trim();
    const cleanCity = city.trim();

    if (cleanName.length < 2) {
      setError(tr('Escribe tu nombre para continuar.', 'Please enter your name to continue.', 'Digite seu nome para continuar.'));
      return;
    }
    if (cleanCountry.length < 2) {
      setError(tr('Selecciona tu país para continuar.', 'Please select your country to continue.', 'Selecione seu país para continuar.'));
      return;
    }

    setSaving(true);
    try {
      const next: PilotProfile = {
        ...(baseProfile ?? emptyProfile(userId)),
        user_id: userId,
        full_name: cleanName,
        country: cleanCountry,
        city: cleanCity || null,
      };
      const res = await saveProfile(next);
      if (res.state !== 'live' || !res.data) {
        setError(tr('No se pudo guardar tu perfil. Intenta de nuevo.', 'Could not save your profile. Please try again.', 'Não foi possível salvar seu perfil. Tente novamente.'));
        setSaving(false);
        return;
      }
      trackFeature('onboarding_completed');
      setOpen(false);
    } catch {
      setError(tr('Error de conexión. Intenta de nuevo.', 'Connection error. Please try again.', 'Erro de conexão. Tente novamente.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2500] flex items-center justify-center p-4"
      style={{ background: 'rgba(5, 8, 18, 0.84)', backdropFilter: 'blur(10px)' }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-md rounded-[28px] p-6 flex flex-col gap-4 shadow-2xl"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
      >
        <div className="flex flex-col items-center text-center gap-2">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center"
            style={{ background: 'rgba(10,132,255,0.14)', border: '1px solid rgba(10,132,255,0.3)' }}
          >
            <DroneIcon className="w-6 h-6" style={{ color: 'var(--z-cyan)' }} />
          </div>
          <h2 className="text-[19px] font-bold">
            {tr('Completa tu perfil de piloto', 'Complete your pilot profile', 'Complete seu perfil de piloto')}
          </h2>
          <p className="text-[12px] leading-relaxed" style={{ color: 'var(--z-muted)' }}>
            {tr(
              'Solo toma 10 segundos. Usamos tu país para mostrarte normativa, moneda y condiciones locales.',
              'Takes 10 seconds. We use your country for local regulations, currency, and conditions.',
              'Leva 10 segundos. Usamos seu país para normativa, moeda e condições locais.'
            )}
          </p>
        </div>

        <label className="flex flex-col gap-1 text-[12px]">
          <span className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
            <User className="w-3.5 h-3.5" />
            {tr('Nombre completo', 'Full name', 'Nome completo')}
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={tr('Ej. Carlos Ramírez', 'e.g. Alex Rivera', 'Ex. Lucas Silva')}
            className="h-11 rounded-xl px-3.5 text-[14px] outline-none"
            style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          />
        </label>

        <label className="flex flex-col gap-1 text-[12px]">
          <span className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
            <Globe className="w-3.5 h-3.5" />
            {tr('¿Desde qué país vuelas?', 'Which country do you fly in?', 'De qual país você voa?')}
          </span>
          <select
            required
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="h-11 rounded-xl px-3 text-[14px] outline-none"
            style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          >
            <option value="">{tr('Selecciona tu país…', 'Select your country…', 'Selecione seu país…')}</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>{c === 'Otro' ? tr('Otro país', 'Other country', 'Outro país') : c}</option>
            ))}
          </select>
        </label>

        {country === 'Otro' && (
          <input
            type="text"
            required
            minLength={2}
            maxLength={60}
            value={otherCountry}
            onChange={(e) => setOtherCountry(e.target.value)}
            placeholder={tr('Escribe el nombre de tu país', 'Type your country name', 'Digite o nome do seu país')}
            className="h-11 rounded-xl px-3.5 text-[14px] outline-none"
            style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          />
        )}

        <label className="flex flex-col gap-1 text-[12px]">
          <span className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--z-muted)' }}>
            <MapPin className="w-3.5 h-3.5" />
            {tr('Ciudad (opcional)', 'City (optional)', 'Cidade (opcional)')}
          </span>
          <input
            type="text"
            maxLength={60}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={tr('Ej. Bogotá, CDMX, São Paulo…', 'e.g. Miami, Madrid, Bogotá…', 'Ex. São Paulo, Rio, Lisboa…')}
            className="h-11 rounded-xl px-3.5 text-[14px] outline-none"
            style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          />
        </label>

        {error && (
          <p className="text-[12px] font-medium" style={{ color: 'var(--color-system-red)' }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full h-11 rounded-xl text-[14px] font-bold text-white flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
          style={{ background: 'var(--z-cyan)' }}
        >
          {saving
            ? tr('Guardando…', 'Saving…', 'Salvando…')
            : tr('Listo, empezar a volar', 'Ready, start flying', 'Pronto, começar a voar')}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}

'use client';

// Lets the pilot permanently delete their own account (required by App Store
// guideline 5.1.1(v) and Google Play). Asks for the account email as confirmation.
import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

export default function DeleteAccountSection() {
  const { tr } = useTranslation();
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reauth, setReauth] = useState(false);

  useEffect(() => {
    createClient().auth.getUser().then(({ data: { user } }) => {
      setEmail(user && !user.is_anonymous ? user.email ?? null : null);
    });
  }, []);

  const canConfirm = email !== null && typed.trim().toLowerCase() === email.toLowerCase();

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmEmail: typed }),
      });
      if (!res.ok) {
        const { error: code } = (await res.json().catch(() => ({}))) as { error?: string };
        if (code === 'reauth_required') {
          setError(tr(
            'Por seguridad, vuelve a iniciar sesión y repite este paso en los siguientes 15 minutos.',
            'For your security, sign in again and repeat this step within the next 15 minutes.',
            'Por segurança, entre novamente e repita este passo nos próximos 15 minutos.',
          ));
          setReauth(true);
          setBusy(false);
          return;
        }
        setError(
          code === 'superadmin'
            ? tr('Una cuenta de Superadministrador no se puede eliminar desde aquí.', 'A Superadmin account cannot be deleted here.', 'Uma conta de Superadministrador não pode ser excluída aqui.')
            : code === 'email_mismatch'
              ? tr('El correo no coincide con el de tu cuenta.', 'The email does not match your account.', 'O e-mail não corresponde à sua conta.')
              : tr('No se pudo eliminar la cuenta. Inténtalo de nuevo o escríbenos a support@nodyt.com.', 'The account could not be deleted. Try again or write to support@nodyt.com.', 'Não foi possível excluir a conta. Tente novamente ou escreva para support@nodyt.com.'),
        );
        setBusy(false);
        return;
      }
      // Nothing of the deleted account stays on this device either.
      await createClient().auth.signOut().catch(() => {});
      try {
        // Keep only device preferences (language, theme); everything else belonged to the account.
        for (const key of Object.keys(localStorage)) if (!/locale|theme/i.test(key)) localStorage.removeItem(key);
        sessionStorage.clear();
        sessionStorage.setItem('zefyrio:accountDeleted', '1');
      } catch { /* storage unavailable */ }
      // Full reload: no in-memory state of the deleted account survives in this tab.
      window.location.replace('/login');
    } catch {
      setError(tr('Sin conexión. Inténtalo de nuevo cuando tengas internet.', 'No connection. Try again when you are online.', 'Sem conexão. Tente novamente quando estiver online.'));
      setBusy(false);
    }
  };

  // Demo sessions hold no server data; only real pilot accounts can be deleted.
  if (!email) return null;

  return (
    <section className="mt-6 rounded-2xl border p-4" style={{ borderColor: 'var(--z-border)' }}>
      <h3 className="text-[15px] font-semibold" style={{ color: 'var(--z-text)' }}>
        {tr('Eliminar cuenta', 'Delete account', 'Excluir conta')}
      </h3>
      <p className="mt-1 text-[13px] leading-relaxed" style={{ color: 'var(--z-muted)' }}>
        {tr(
          'Borra para siempre tu cuenta, vuelos, drones, documentos, fotos y ajustes. No se puede deshacer. Los reportes con QR que ya entregaste siguen verificándose con los datos impresos en ellos (como tu nombre y licencia).',
          'Permanently erases your account, flights, drones, documents, photos and settings. This cannot be undone. QR reports you already handed out keep verifying with the data printed on them (such as your name and license).',
          'Apaga para sempre sua conta, voos, drones, documentos, fotos e ajustes. Não pode ser desfeito. Os relatórios com QR que você já entregou continuam verificáveis com os dados impressos neles (como seu nome e licença).',
        )}
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-[14px] font-semibold"
          style={{ background: 'rgba(220,38,38,0.12)', color: '#dc2626' }}
        >
          <Trash2 className="w-4 h-4" aria-hidden />
          {tr('Eliminar mi cuenta', 'Delete my account', 'Excluir minha conta')}
        </button>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-[13px]" style={{ color: 'var(--z-text)' }}>
              {tr('Escribe tu correo para confirmar', 'Type your email to confirm', 'Digite seu e-mail para confirmar')}
              <input
                type="email"
                autoComplete="off"
                value={typed}
                onChange={e => setTyped(e.target.value)}
                className="min-h-[44px] rounded-xl border px-3 text-[15px]"
                style={{ borderColor: 'var(--z-border)', background: 'var(--z-surface)', color: 'var(--z-text)' }}
              />
          </label>
          {error && <p role="alert" className="text-[13px]" style={{ color: '#dc2626' }}>{error}</p>}
          {reauth && (
            <button
              type="button"
              onClick={async () => { await createClient().auth.signOut().catch(() => {}); window.location.replace('/login'); }}
              className="min-h-[44px] rounded-xl text-[14px] font-semibold border"
              style={{ borderColor: 'var(--z-border)', color: 'var(--z-cyan)' }}
            >
              {tr('Volver a iniciar sesión', 'Sign in again', 'Entrar novamente')}
            </button>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setOpen(false); setTyped(''); setError(null); }}
              disabled={busy}
              className="flex-1 min-h-[44px] rounded-xl text-[14px] font-semibold border"
              style={{ borderColor: 'var(--z-border)', color: 'var(--z-text)' }}
            >
              {tr('Cancelar', 'Cancel', 'Cancelar')}
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={!canConfirm || busy}
              className="flex-1 min-h-[44px] rounded-xl text-[14px] font-semibold text-white disabled:opacity-40"
              style={{ background: '#dc2626' }}
            >
              {busy ? tr('Eliminando…', 'Deleting…', 'Excluindo…') : tr('Eliminar para siempre', 'Delete forever', 'Excluir para sempre')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

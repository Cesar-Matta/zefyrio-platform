"use client";
// In-app trilingual Support & Contact form that delivers directly to /admin -> Soporte.

import { useState } from 'react';
import { Send, CheckCircle2 } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { TicketCategory } from '@/lib/admin/types';

interface Props {
  defaultEmail?: string;
  defaultName?: string;
  route?: string;
}

export default function SupportTicketForm({ defaultEmail = '', defaultName = '', route = '/' }: Props) {
  const { tr, locale } = useTranslation();
  const [category, setCategory] = useState<TicketCategory>('support');
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTicketId, setSentTicketId] = useState<number | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          name: defaultName.trim() || undefined,
          phone: phone.trim() || undefined,
          category,
          subject: subject.trim(),
          message: message.trim(),
          route,
          lang: locale,
        }),
      });
      const data = await res.json() as { ok?: boolean; ticketId?: number; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || tr('No se pudo enviar el mensaje.', 'Could not send message.', 'Não foi possível enviar a mensagem.'));
      } else {
        setSentTicketId(data.ticketId ?? 0);
        setSubject('');
        setMessage('');
      }
    } catch {
      setError(tr('Error de conexión. Intenta de nuevo.', 'Connection error. Please try again.', 'Erro de conexão. Tente novamente.'));
    } finally {
      setSending(false);
    }
  };

  if (sentTicketId !== null) {
    return (
      <div
        className="rounded-[20px] p-4 flex flex-col items-center text-center gap-2"
        style={{ background: 'rgba(52,199,89,0.12)', border: '1px solid var(--color-system-green)' }}
      >
        <CheckCircle2 className="w-7 h-7" style={{ color: 'var(--color-system-green)' }} />
        <p className="text-[14px] font-bold" style={{ color: 'var(--z-text)' }}>
          {tr('Mensaje recibido', 'Message received', 'Mensagem recebida')}
          {sentTicketId > 0 ? ` (#${sentTicketId})` : ''}
        </p>
        <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
          {tr(
            'Nuestro equipo revisará tu solicitud y te responderá a tu correo pronto.',
            'Our team will review your request and reply to your email soon.',
            'Nossa equipe analisará sua solicitação e responderá em seu e-mail em breve.'
          )}
        </p>
        <button
          type="button"
          onClick={() => setSentTicketId(null)}
          className="mt-1 px-3.5 h-8 rounded-full text-[11px] font-semibold"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
        >
          {tr('Enviar otro mensaje', 'Send another message', 'Enviar outra mensagem')}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-[20px] p-4 flex flex-col gap-2.5"
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
    >
      <p className="text-[13px] font-bold" style={{ color: 'var(--z-text)' }}>
        {tr('Enviar mensaje directo', 'Send a direct message', 'Enviar mensagem direta')}
      </p>

      <select
        value={category}
        onChange={(e) => setCategory(e.target.value as TicketCategory)}
        className="h-10 rounded-xl px-3 text-[13px] outline-none"
        style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
        aria-label={tr('Categoría', 'Category', 'Categoria')}
      >
        <option value="support">{tr('Soporte técnico', 'Technical support', 'Suporte técnico')}</option>
        <option value="access">{tr('Problema de acceso / cuenta', 'Login / account issue', 'Problema de acesso / conta')}</option>
        <option value="billing">{tr('Pagos / Plan Pro', 'Billing / Pro Plan', 'Pagamentos / Plano Pro')}</option>
        <option value="feature">{tr('Sugerencia o mejora', 'Suggestion or feedback', 'Sugestão ou melhoria')}</option>
        <option value="enterprise">{tr('Consulta para empresas / flotas', 'Enterprise / fleet inquiry', 'Consulta para empresas / frotas')}</option>
      </select>

      {!defaultEmail && (
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={tr('Tu correo electrónico', 'Your email address', 'Seu e-mail')}
          className="h-10 rounded-xl px-3 text-[13px] outline-none"
          style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
        />
      )}

      <input
        type="text"
        required
        minLength={3}
        maxLength={140}
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder={tr('Asunto breve', 'Short subject', 'Assunto breve')}
        className="h-10 rounded-xl px-3 text-[13px] outline-none"
        style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
      />

      <textarea
        rows={3}
        required
        minLength={6}
        maxLength={2500}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={tr('Cuéntanos en qué te podemos ayudar…', 'Tell us how we can help…', 'Conte como podemos ajudar…')}
        className="w-full rounded-xl p-3 text-[13px] outline-none resize-none"
        style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
      />

      <input
        type="tel"
        maxLength={40}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder={tr('WhatsApp / teléfono (opcional)', 'WhatsApp / phone (optional)', 'WhatsApp / telefone (opcional)')}
        className="h-9 rounded-xl px-3 text-[12px] outline-none"
        style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
      />

      {error && (
        <p className="text-[12px] font-medium" style={{ color: 'var(--color-system-red)' }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        className="w-full h-10 rounded-xl text-[13px] font-semibold text-white flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
        style={{ background: 'var(--z-cyan)' }}
      >
        <Send className="w-4 h-4" />
        {sending
          ? tr('Enviando…', 'Sending…', 'Enviando…')
          : tr('Enviar mensaje', 'Send message', 'Enviar mensagem')}
      </button>
    </form>
  );
}

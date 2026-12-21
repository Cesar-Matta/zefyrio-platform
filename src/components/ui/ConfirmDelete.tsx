"use client";
// Delete with the question on the page itself. The browser's own confirm()
// box is blocked in installed apps and some browsers, and then deleting did
// nothing at all. It always ends with a message: deleted, or why not.

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { toast } from '@/lib/toast';

export default function ConfirmDelete({ question, label, onDelete, done, children, className = 'w-9 h-9 rounded-lg flex items-center justify-center shrink-0', disabled, confirmLabel }: {
  question: string;
  /** Name of the button for screen readers. */
  label: string;
  /** Resolves to false (or throws) when nothing was deleted. */
  onDelete: () => Promise<boolean> | boolean;
  done: string;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  confirmLabel?: string;
}) {
  const { tr } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    let ok = false;
    try { ok = await onDelete(); } catch { /* reported below */ }
    setBusy(false);
    setAsking(false);
    toast(ok ? done : tr('No se pudo eliminar. Sigue guardado; inténtalo de nuevo.', 'Could not delete. It is still saved; try again.', 'Não foi possível excluir. Continua salvo; tente novamente.'), ok ? 'ok' : 'error');
  };

  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setAsking(true)} aria-label={label}
        className={`${className} disabled:opacity-40`}
        style={{ background: 'rgba(255,59,48,0.1)', color: 'var(--color-system-red)' }}>
        {children ?? <Trash2 className="w-4 h-4" />}
      </button>
      {asking && createPortal(
        <div className="fixed inset-0 z-[19000] flex items-center justify-center p-6" style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={(e) => { e.stopPropagation(); if (!busy) setAsking(false); }}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); if (!busy) setAsking(false); } }}>
          <div role="alertdialog" aria-modal="true" aria-label={question} onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[22px] p-5 flex flex-col gap-4"
            style={{ background: 'var(--z-bg)', border: '1px solid var(--z-border)' }}>
            <p className="text-[16px] font-semibold leading-snug" style={{ color: 'var(--z-text)' }}>{question}</p>
            <div className="flex gap-2">
              <button type="button" autoFocus disabled={busy} onClick={() => setAsking(false)} className="flex-1 h-11 rounded-xl text-[15px] font-semibold"
                style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}>
                {tr('Cancelar', 'Cancel', 'Cancelar')}
              </button>
              <button type="button" disabled={busy} onClick={run} className="flex-1 h-11 rounded-xl text-[15px] font-semibold text-white disabled:opacity-60"
                style={{ background: 'var(--color-system-red)' }}>
                {busy ? tr('Eliminando…', 'Deleting…', 'Excluindo…') : confirmLabel ?? tr('Eliminar', 'Delete', 'Excluir')}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

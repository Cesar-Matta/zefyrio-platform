"use client";
import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { toastStore } from '@/lib/toast';

export default function Toaster() {
  const msg = useSyncExternalStore(toastStore.subscribe, toastStore.get, () => null);
  if (!msg) return null;
  const error = msg.tone === 'error';
  const Icon = error ? AlertTriangle : CheckCircle2;
  return createPortal(
    <div key={msg.id} role={error ? 'alert' : 'status'}
      className="fixed left-4 right-4 mx-auto max-w-md z-[20000] px-4 py-3 rounded-2xl flex items-center gap-2.5 text-[14px] font-semibold shadow-xl pointer-events-none"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom) + 6rem)',
        background: 'var(--z-card)', color: 'var(--z-text)',
        border: `1px solid ${error ? 'var(--color-system-red)' : 'var(--color-system-green)'}`,
      }}>
      <Icon className="w-5 h-5 shrink-0" style={{ color: error ? 'var(--color-system-red)' : 'var(--color-system-green)' }} />
      <span>{msg.text}</span>
    </div>,
    document.body,
  );
}

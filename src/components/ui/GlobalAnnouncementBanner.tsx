"use client";
// Dismissible global announcement banner controlled from /admin -> Comunicados.

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Megaphone, X } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';

interface ActiveAnnouncement {
  id: string;
  title: string;
  body: string;
  tone: 'info' | 'success' | 'warning';
}

export default function GlobalAnnouncementBanner() {
  const pathname = usePathname();
  const { tr } = useTranslation();
  const [item, setItem] = useState<ActiveAnnouncement | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    let alive = true;
    fetch('/api/announcements/active', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { announcement: null }))
      .then((data: { announcement?: ActiveAnnouncement | null }) => {
        if (!alive || !data.announcement) return;
        try {
          if (localStorage.getItem(`z_ann_dismiss:${data.announcement.id}`) === '1') return;
        } catch {}
        setItem(data.announcement);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [pathname]);

  if (!item || pathname?.startsWith('/admin')) return null;

  const toneColors =
    item.tone === 'warning'
      ? { bg: 'rgba(255,149,0,0.16)', border: 'var(--color-system-orange)', fg: 'var(--color-system-orange)' }
      : item.tone === 'success'
        ? { bg: 'rgba(52,199,89,0.16)', border: 'var(--color-system-green)', fg: 'var(--color-system-green)' }
        : { bg: 'rgba(10,132,255,0.16)', border: 'var(--z-cyan)', fg: 'var(--z-cyan)' };

  const dismiss = () => {
    try {
      localStorage.setItem(`z_ann_dismiss:${item.id}`, '1');
    } catch {}
    setItem(null);
  };

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[1500] w-[calc(100%-1.5rem)] max-w-lg rounded-2xl px-3.5 py-2.5 backdrop-blur-md flex items-start gap-2.5 shadow-lg"
      style={{
        background: 'var(--z-card)',
        border: `1px solid ${toneColors.border}`,
        color: 'var(--z-text)',
      }}
      role="status"
    >
      <Megaphone className="w-4 h-4 shrink-0 mt-0.5" style={{ color: toneColors.fg }} />
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-bold leading-snug">{item.title}</p>
        <p className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--z-muted)' }}>{item.body}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
        style={{ background: toneColors.bg, color: toneColors.fg }}
        aria-label={tr('Cerrar aviso', 'Close announcement', 'Fechar aviso')}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

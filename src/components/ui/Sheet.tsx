"use client";
// Sheet — a panel that rises from the bottom of the phone frame, in the style
// of Apple's Weather app. Close it by swiping down on its top bar, tapping
// outside it, the X button or Escape. Its content scrolls inside it.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Color of the title and the top edge (CSS color). */
  accent?: string;
  /** Optional icon shown before the title. */
  icon?: ReactNode;
  /** Fill the entire app viewport instead of leaving a top gap. */
  fullScreen?: boolean;
  children: ReactNode;
}

const CLOSE_DISTANCE_PX = 90;

export default function Sheet({ open, onClose, title, subtitle, accent, icon, fullScreen = false, children }: SheetProps) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const portalEl = typeof document !== 'undefined' ? document.getElementById('phone-modal-root') : null;
  if (!portalEl) return null;

  const onPointerDown = (e: React.PointerEvent) => {
    startY.current = e.clientY;
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (startY.current === null) return;
    setDragY(Math.max(0, e.clientY - startY.current));
  };
  const onPointerUp = () => {
    if (startY.current === null) return;
    startY.current = null;
    setDragging(false);
    if (dragY > CLOSE_DISTANCE_PX) onClose();
    setDragY(0);
  };

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="absolute inset-0 flex items-end justify-center animate-in fade-in duration-200 pointer-events-auto"
      onClick={onClose}
      style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full flex flex-col overflow-hidden shadow-2xl ${
          fullScreen
            ? 'h-full rounded-none animate-in fade-in slide-in-from-top-3 duration-200'
            : 'max-h-[88%] rounded-t-[28px] animate-in slide-in-from-bottom duration-300'
        }`}
        style={{
          background: 'var(--z-surface)',
          borderTop: fullScreen ? undefined : `1px solid ${accent ?? 'var(--z-border)'}`,
          paddingTop: fullScreen ? 'env(safe-area-inset-top)' : undefined,
          transform: !fullScreen && dragY ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? 'none' : 'transform 0.2s ease',
        }}
      >
        {/* Top bar */}
        <div
          className={`shrink-0 ${fullScreen ? 'border-b' : 'touch-none select-none cursor-grab'}`}
          style={fullScreen ? { borderColor: 'var(--z-border)', background: 'var(--z-glass-bg)', backdropFilter: 'var(--z-glass-blur)' } : undefined}
          onPointerDown={fullScreen ? undefined : onPointerDown}
          onPointerMove={fullScreen ? undefined : onPointerMove}
          onPointerUp={fullScreen ? undefined : onPointerUp}
          onPointerCancel={fullScreen ? undefined : onPointerUp}
        >
          {!fullScreen && (
            <div className="flex justify-center pt-2 pb-1">
              <div className="w-10 h-1.5 rounded-full" style={{ background: 'var(--z-muted)', opacity: 0.5 }} />
            </div>
          )}
          <div className={`flex items-center gap-3 px-4 ${fullScreen ? 'py-3.5' : 'px-5 pb-3 pt-1'}`}>
            {icon && <div className="shrink-0">{icon}</div>}
            <div className="flex-1 min-w-0">
              <h2 className={`${fullScreen ? 'text-[19px] font-bold tracking-tight' : 'text-[17px] font-semibold'} leading-tight truncate`} style={{ color: accent ?? 'var(--z-text)' }}>
                {title}
              </h2>
              {subtitle && (
                <p className="text-[12px] mt-0.5 truncate" style={{ color: 'var(--z-muted)' }}>{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(e) => e.stopPropagation()}
              className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95"
              style={{ background: 'var(--z-card)', border: '0.5px solid var(--z-border)' }}
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" style={{ color: 'var(--z-text)' }} />
            </button>
          </div>
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 ${fullScreen ? 'pt-4 pb-8' : 'pb-8'} flex flex-col gap-4 [&>*]:shrink-0`}>
          {children}
        </div>
      </div>
    </div>
  );

  return createPortal(content, portalEl);
}

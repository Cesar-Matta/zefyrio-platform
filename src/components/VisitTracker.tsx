"use client";
// Lightweight real-time telemetry: platform visits + login/logout + relevant UI clicks (ignores /admin).
// Never captures form input values, passwords, or sensitive field content.

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const VISIT_THROTTLE_MS = 30 * 60_000;
const BATCH_FLUSH_MS = 3500;

interface QueuedEvent {
  eventType: 'page_enter' | 'login' | 'logout' | 'click';
  action: string;
  route: string;
}

function describeClickable(el: HTMLElement): string | null {
  const aria = el.getAttribute('aria-label')?.trim();
  const title = el.getAttribute('title')?.trim();
  const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  const label = (aria || text || title || '').slice(0, 80);
  if (!label) return null;
  return `Clic: ${label}`;
}

export default function VisitTracker() {
  const pathname = usePathname();
  const queueRef = useRef<QueuedEvent[]>([]);
  const lastClickRef = useRef<{ label: string; ms: number }>({ label: '', ms: 0 });

  // 1. Page visit + page_enter logbook event
  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;

    // Platform visit counter (throttled per route/session)
    const key = `z_visit:${pathname}`;
    let shouldSendVisit = true;
    try {
      const last = Number(sessionStorage.getItem(key) || '0');
      if (Number.isFinite(last) && Date.now() - last < VISIT_THROTTLE_MS) {
        shouldSendVisit = false;
      } else {
        sessionStorage.setItem(key, String(Date.now()));
      }
    } catch {}

    if (shouldSendVisit) {
      fetch('/api/telemetry/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: pathname, isDemo: pathname.startsWith('/demo') }),
        keepalive: true,
      }).catch(() => {});
    }

    // Live activity logbook: page_enter
    queueRef.current.push({
      eventType: 'page_enter',
      action: `Entró a ${pathname}`,
      route: pathname,
    });
  }, [pathname]);

  // 2. Auth state changes (login / logout) + global click capture + periodic batch flush
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const flush = (useBeacon = false) => {
      if (queueRef.current.length === 0) return;
      const batch = queueRef.current.splice(0, 20);
      const payload = JSON.stringify({ events: batch });
      if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
        try {
          navigator.sendBeacon('/api/telemetry/activity', new Blob([payload], { type: 'application/json' }));
          return;
        } catch {}
      }
      fetch('/api/telemetry/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    };

    const timer = setInterval(() => flush(false), BATCH_FLUSH_MS);

    const onClick = (e: MouseEvent) => {
      if (window.location.pathname.startsWith('/admin')) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const clickable = target.closest('button, a, [role="tab"], [role="menuitem"]') as HTMLElement | null;
      if (!clickable) return;
      const desc = describeClickable(clickable);
      if (!desc) return;
      const now = Date.now();
      if (lastClickRef.current.label === desc && now - lastClickRef.current.ms < 1500) return;
      lastClickRef.current = { label: desc, ms: now };
      queueRef.current.push({
        eventType: 'click',
        action: desc,
        route: window.location.pathname || '/',
      });
      if (queueRef.current.length >= 8) flush(false);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush(true);
    };

    document.addEventListener('click', onClick, { capture: true, passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    let unsubAuth: (() => void) | null = null;
    try {
      const supabase = createClient();
      const { data } = supabase.auth.onAuthStateChange((event) => {
        if (window.location.pathname.startsWith('/admin')) return;
        if (event === 'SIGNED_IN') {
          queueRef.current.push({
            eventType: 'login',
            action: 'Inició sesión',
            route: window.location.pathname || '/',
          });
          flush(false);
        } else if (event === 'SIGNED_OUT') {
          queueRef.current.push({
            eventType: 'logout',
            action: 'Cerró sesión',
            route: window.location.pathname || '/',
          });
          flush(true);
        }
      });
      unsubAuth = () => data.subscription.unsubscribe();
    } catch {}

    return () => {
      clearInterval(timer);
      document.removeEventListener('click', onClick, { capture: true });
      document.removeEventListener('visibilitychange', onVisibility);
      unsubAuth?.();
      flush(true);
    };
  }, []);

  return null;
}

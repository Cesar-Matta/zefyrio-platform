"use client";
// Lightweight, privacy-first platform entry tracker (ignores /admin).

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const THROTTLE_MS = 30 * 60_000; // 30 minutes per route per browser session

export default function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    const key = `z_visit:${pathname}`;
    try {
      const last = Number(sessionStorage.getItem(key) || '0');
      if (Number.isFinite(last) && Date.now() - last < THROTTLE_MS) return;
      sessionStorage.setItem(key, String(Date.now()));
    } catch {
      // sessionStorage unavailable in restricted contexts
    }

    const payload = JSON.stringify({ route: pathname, isDemo: pathname.startsWith('/demo') });
    fetch('/api/telemetry/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}

"use client";

import { useEffect, useState } from 'react';
import {
  Radio, Pause, Play, Search, Smartphone, Monitor, Globe, User,
} from 'lucide-react';
import type { ActivityEventType, AdminActivityItem } from '@/lib/admin/types';

interface Props {
  refreshKey: number;
  onSelectUser: (userId: string) => void;
  onNotify: (tone: 'ok' | 'error', text: string) => void;
}

const TYPE_META: Record<ActivityEventType, { label: string; bg: string; color: string }> = {
  login: { label: 'LOGIN', bg: 'rgba(52,199,89,0.18)', color: 'var(--color-system-green)' },
  logout: { label: 'SALIDA', bg: 'rgba(255,59,48,0.16)', color: 'var(--color-system-red)' },
  page_enter: { label: 'ENTRADA', bg: 'rgba(10,132,255,0.16)', color: 'var(--z-cyan)' },
  feature: { label: 'FUNCIÓN', bg: 'rgba(175,82,222,0.18)', color: '#AF52DE' },
  click: { label: 'CLIC', bg: 'var(--z-surface)', color: 'var(--z-muted)' },
  action: { label: 'ACCIÓN', bg: 'rgba(255,149,0,0.18)', color: 'var(--color-system-orange)' },
};

function fmtTimeSec(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function ActivityTab({ refreshKey, onSelectUser, onNotify }: Props) {
  const [live, setLive] = useState(true);
  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [hideSelf, setHideSelf] = useState(true);

  const [loading, setLoading] = useState(true);
  const [tableReady, setTableReady] = useState(true);
  const [events, setEvents] = useState<AdminActivityItem[]>([]);
  const [summary, setSummary] = useState<{
    lastHourEvents: number;
    onlineNow: number;
    countriesToday: Array<{ country: string; count: number }>;
  }>({ lastHourEvents: 0, onlineNow: 0, countriesToday: [] });

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(id);
  }, [live]);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams({
      type: typeFilter,
      country: countryFilter,
      q: query.trim(),
      excludeSelf: hideSelf ? '1' : '0',
      limit: '120',
    });
    fetch(`/api/admin/activity?${params.toString()}`, { cache: 'no-store' })
      .then(async (r) => ({ ok: r.ok, data: await r.json() }))
      .then(({ ok, data }) => {
        if (!alive) return;
        if (!ok) {
          onNotify('error', data.error || 'No se pudo cargar el logbook.');
          setLoading(false);
          return;
        }
        setTableReady(data.tableReady !== false);
        setEvents(data.events ?? []);
        if (data.summary) setSummary(data.summary);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLoading(false);
      });
    return () => { alive = false; };
  }, [typeFilter, countryFilter, query, hideSelf, tick, refreshKey, onNotify]);

  return (
    <div className="flex flex-col gap-3">
      {/* Live Status + KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div
          className="rounded-[20px] p-3.5 flex items-center justify-between gap-2"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <div>
            <p className="text-[11px] font-semibold flex items-center gap-1.5" style={{ color: 'var(--color-system-green)' }}>
              <Radio className={`w-3.5 h-3.5 ${live ? 'animate-pulse' : ''}`} />
              Activos últimos 15 min
            </p>
            <p className="text-[22px] font-extrabold font-data">{summary.onlineNow}</p>
          </div>
          <button
            type="button"
            onClick={() => setLive((v) => !v)}
            className="px-3 h-8 rounded-full text-[11px] font-semibold inline-flex items-center gap-1"
            style={{
              background: live ? 'rgba(52,199,89,0.16)' : 'var(--z-surface)',
              color: live ? 'var(--color-system-green)' : 'var(--z-muted)',
              border: '1px solid var(--z-border)',
            }}
          >
            {live ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {live ? 'En vivo (5s)' : 'Pausado'}
          </button>
        </div>

        <div
          className="rounded-[20px] p-3.5 flex flex-col justify-center"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--z-cyan)' }}>Eventos última hora</p>
          <p className="text-[22px] font-extrabold font-data">{summary.lastHourEvents}</p>
        </div>

        <div
          className="rounded-[20px] p-3.5 flex flex-col gap-1.5"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <p className="text-[11px] font-semibold flex items-center gap-1" style={{ color: '#AF52DE' }}>
            <Globe className="w-3.5 h-3.5" /> Países conectados hoy
          </p>
          <div className="flex flex-wrap gap-1">
            {summary.countriesToday.length === 0 ? (
              <span className="text-[11px]" style={{ color: 'var(--z-muted)' }}>Esperando tráfico…</span>
            ) : (
              summary.countriesToday.map((c) => (
                <button
                  key={c.country}
                  type="button"
                  onClick={() => setCountryFilter(countryFilter === c.country ? 'all' : c.country)}
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1"
                  style={{
                    background: countryFilter === c.country ? 'var(--z-cyan)' : 'var(--z-surface)',
                    color: countryFilter === c.country ? '#fff' : 'var(--z-text)',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://flagcdn.com/w40/${c.country.toLowerCase()}.png`}
                    alt={c.country}
                    width={14}
                    height={10}
                    className="w-[14px] h-[10px] object-cover rounded-[2px]"
                  />
                  {c.country} ({c.count})
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex-1 min-w-[200px] flex items-center gap-2 px-3.5 h-10 rounded-2xl"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por correo, acción, IP, ciudad o país…"
            className="flex-1 bg-transparent text-[13px] outline-none"
            style={{ color: 'var(--z-text)' }}
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto">
          {([
            ['all', 'Todos'],
            ['page_enter', 'Entradas'],
            ['login', 'Logins'],
            ['logout', 'Salidas'],
            ['feature', 'Funciones'],
            ['click', 'Clics'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              className="px-3 h-8 rounded-full text-[11px] font-semibold shrink-0"
              style={{
                background: typeFilter === id ? 'var(--z-cyan)' : 'var(--z-card)',
                color: typeFilter === id ? '#fff' : 'var(--z-text)',
                border: `1px solid ${typeFilter === id ? 'var(--z-cyan)' : 'var(--z-border)'}`,
              }}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setHideSelf((v) => !v)}
            className="px-3 h-8 rounded-full text-[11px] font-semibold shrink-0"
            style={{
              background: hideSelf ? 'rgba(52,199,89,0.16)' : 'var(--z-card)',
              color: hideSelf ? 'var(--color-system-green)' : 'var(--z-muted)',
              border: `1px solid ${hideSelf ? 'rgba(52,199,89,0.45)' : 'var(--z-border)'}`,
            }}
          >
            {hideSelf ? '✓ Ocultando mi actividad' : 'Mostrar solo otros'}
          </button>
        </div>
      </div>

      {/* Feed */}
      {!tableReady ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Falta aplicar la migración <code className="font-data">0011_activity_logbook.sql</code> en Supabase para activar el Logbook en vivo.
        </div>
      ) : loading ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Cargando actividad en tiempo real…
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-[22px] p-8 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Aún no hay eventos que coincidan con este filtro. Apenas alguien entre o haga clic en Zefyrio aparecerá aquí en vivo.
        </div>
      ) : (
        <div
          className="rounded-[22px] divide-y overflow-hidden"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          {events.map((ev) => {
            const tm = TYPE_META[ev.eventType] ?? TYPE_META.click;
            return (
              <div key={ev.id} className="px-3.5 py-2.5 flex flex-col gap-1" style={{ borderColor: 'var(--z-border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0"
                      style={{ background: tm.bg, color: tm.color }}
                    >
                      {tm.label}
                    </span>
                    <span className="text-[12px] font-semibold truncate">{ev.action}</span>
                  </div>
                  <span className="text-[10px] font-data shrink-0" style={{ color: 'var(--z-muted)' }}>
                    {fmtTimeSec(ev.createdAt)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                  {ev.userId ? (
                    <button
                      type="button"
                      onClick={() => onSelectUser(ev.userId!)}
                      className="inline-flex items-center gap-1 font-semibold hover:underline"
                      style={{ color: 'var(--z-cyan)' }}
                    >
                      <User className="w-3 h-3" /> {ev.userEmail || ev.userId.slice(0, 8)}
                    </button>
                  ) : (
                    <span>Visitante sin cuenta</span>
                  )}

                  {ev.country && (
                    <span className="inline-flex items-center gap-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://flagcdn.com/w40/${ev.country.toLowerCase()}.png`}
                        alt={ev.country}
                        width={14}
                        height={10}
                        className="w-[14px] h-[10px] object-cover rounded-[2px]"
                      />
                      {[ev.city, ev.country].filter(Boolean).join(', ')}
                    </span>
                  )}

                  {ev.ip && <span>IP: {ev.ip}</span>}

                  <span className="inline-flex items-center gap-1">
                    {ev.device === 'mobile' ? <Smartphone className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                    {ev.userAgent || (ev.device === 'mobile' ? 'Móvil' : 'PC')}
                  </span>

                  <span>Ruta: {ev.route}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

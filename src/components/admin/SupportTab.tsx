"use client";

import { useEffect, useState } from 'react';
import { Mail, MessageSquare, User, Save } from 'lucide-react';
import {
  TICKET_CATEGORY_LABELS,
  TICKET_STATUS_LABELS,
  type AdminTicketItem,
  type TicketPriority,
  type TicketStatus,
} from '@/lib/admin/types';
import { fmtDateTime, priorityStyle, ticketStatusStyle } from './formatters';

interface Props {
  refreshKey: number;
  onSelectUser: (userId: string) => void;
  onNotify: (tone: 'ok' | 'error', text: string) => void;
  onRefreshAll: () => void;
}

export default function SupportTab({ refreshKey, onSelectUser, onNotify, onRefreshAll }: Props) {
  const [loading, setLoading] = useState(true);
  const [tableReady, setTableReady] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [tickets, setTickets] = useState<AdminTicketItem[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams({ status: statusFilter, category: categoryFilter });
    fetch(`/api/admin/tickets?${params.toString()}`, { cache: 'no-store' })
      .then(async (r) => ({ ok: r.ok, data: await r.json() }))
      .then(({ ok, data }) => {
        if (!alive) return;
        if (!ok) {
          onNotify('error', data.error || 'No se pudieron cargar los mensajes.');
          setLoading(false);
          return;
        }
        setTableReady(data.tableReady !== false);
        const list = (data.tickets ?? []) as AdminTicketItem[];
        setTickets(list);
        const drafts: Record<number, string> = {};
        for (const t of list) drafts[t.id] = t.adminNotes;
        setNoteDrafts(drafts);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        onNotify('error', 'Error de red cargando soporte.');
        setLoading(false);
      });
    return () => { alive = false; };
  }, [statusFilter, categoryFilter, refreshKey, onNotify]);

  const patchTicket = async (id: number, payload: { status?: TicketStatus; priority?: TicketPriority; adminNotes?: string }) => {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/tickets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...payload }),
      });
      const data = await res.json() as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        onNotify('error', data.error || 'No se pudo actualizar el ticket.');
      } else {
        onNotify('ok', data.message || 'Ticket actualizado.');
        onRefreshAll();
      }
    } catch {
      onNotify('error', 'Error de red.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {([
            ['all', 'Todos'],
            ['new', 'Nuevos'],
            ['in_progress', 'En proceso'],
            ['resolved', 'Resueltos'],
            ['closed', 'Cerrados'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className="px-3 h-8 rounded-full text-[11px] font-semibold shrink-0"
              style={{
                background: statusFilter === id ? 'var(--z-cyan)' : 'var(--z-card)',
                color: statusFilter === id ? '#fff' : 'var(--z-text)',
                border: `1px solid ${statusFilter === id ? 'var(--z-cyan)' : 'var(--z-border)'}`,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-8 rounded-xl px-2.5 text-[11px] font-semibold outline-none"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
        >
          <option value="all">Categoría: Todas</option>
          {Object.entries(TICKET_CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {!tableReady ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Aplica la migración <code className="font-data">0009_superadmin_platform.sql</code> en Supabase para activar la bandeja de soporte.
        </div>
      ) : loading ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Cargando mensajes de soporte…
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-[22px] p-8 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          No hay mensajes en esta vista.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {tickets.map((t) => {
            const st = ticketStatusStyle(t.status);
            const pr = priorityStyle(t.priority);
            const mailSubject = encodeURIComponent(`Re: [Ticket #${t.id}] ${t.subject}`);
            return (
              <div
                key={t.id}
                className="rounded-[22px] p-4 flex flex-col gap-2.5"
                style={{
                  background: 'var(--z-card)',
                  border: `1px solid ${t.status === 'new' ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                  boxShadow: 'var(--z-shadow)',
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-data font-bold" style={{ color: 'var(--z-cyan)' }}>#{t.id}</span>
                      <p className="text-[14px] font-bold">{t.subject}</p>
                    </div>
                    <p className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                      {t.name ? `${t.name} · ` : ''}{t.email} {t.phone ? `· ${t.phone}` : ''} · {fmtDateTime(t.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}>
                      {TICKET_CATEGORY_LABELS[t.category]}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase" style={{ background: pr.bg, color: pr.color }}>
                      {t.priority}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: st.bg, color: st.color }}>
                      {TICKET_STATUS_LABELS[t.status]}
                    </span>
                  </div>
                </div>

                <p className="text-[13px] whitespace-pre-wrap rounded-xl p-3" style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}>
                  {t.message}
                </p>

                {/* Admin Notes + Controls */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={noteDrafts[t.id] ?? ''}
                    onChange={(e) => setNoteDrafts((d) => ({ ...d, [t.id]: e.target.value }))}
                    placeholder="Nota interna de seguimiento…"
                    className="flex-1 h-8 rounded-xl px-3 text-[12px] outline-none"
                    style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
                  />
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => void patchTicket(t.id, { adminNotes: noteDrafts[t.id] ?? '' })}
                    className="px-3 h-8 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                    style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}
                  >
                    <Save className="w-3.5 h-3.5" /> Guardar nota
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <select
                    value={t.status}
                    disabled={busyId === t.id}
                    onChange={(e) => void patchTicket(t.id, { status: e.target.value as TicketStatus })}
                    className="h-8 rounded-xl px-2.5 text-[11px] font-semibold outline-none"
                    style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
                  >
                    <option value="new">Estado: Nuevo</option>
                    <option value="in_progress">Estado: En proceso</option>
                    <option value="resolved">Estado: Resuelto</option>
                    <option value="closed">Estado: Cerrado</option>
                  </select>

                  <select
                    value={t.priority}
                    disabled={busyId === t.id}
                    onChange={(e) => void patchTicket(t.id, { priority: e.target.value as TicketPriority })}
                    className="h-8 rounded-xl px-2.5 text-[11px] font-semibold outline-none"
                    style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
                  >
                    <option value="normal">Prioridad: Normal</option>
                    <option value="high">Prioridad: Alta</option>
                    <option value="urgent">Prioridad: Urgente</option>
                  </select>

                  {t.userId && (
                    <button
                      type="button"
                      onClick={() => onSelectUser(t.userId!)}
                      className="px-2.5 h-8 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1"
                      style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}
                    >
                      <User className="w-3.5 h-3.5" /> Ver ficha
                    </button>
                  )}

                  {t.phone && (
                    <a
                      href={`https://wa.me/${t.phone.replace(/[^\d]/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 h-8 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1"
                      style={{ background: 'rgba(52,199,89,0.16)', color: 'var(--color-system-green)' }}
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}

                  <a
                    href={`mailto:${encodeURIComponent(t.email)}?subject=${mailSubject}`}
                    className="px-3 h-8 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 text-white ml-auto"
                    style={{ background: 'var(--z-cyan)' }}
                  >
                    <Mail className="w-3.5 h-3.5" /> Responder
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

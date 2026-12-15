"use client";

import { useEffect, useState } from 'react';
import {
  Search, Download, UserPlus, ChevronLeft, ChevronRight,
  CheckCircle2, Clock, Ban, SlidersHorizontal,
} from 'lucide-react';
import {
  PLAN_LABELS,
  type AdminUserSummary,
  type PlanId,
} from '@/lib/admin/types';
import { csvCell, fmtDate, fmtDateTime, planBadgeStyle } from './formatters';

interface Props {
  refreshKey: number;
  onSelectUser: (userId: string) => void;
  onNotify: (tone: 'ok' | 'error', text: string) => void;
  onRefreshAll: () => void;
}

interface UsersResponse {
  ready?: boolean;
  total?: number;
  page?: number;
  totalPages?: number;
  counts?: {
    all: number;
    active7d: number;
    inactive30d: number;
    incomplete: number;
    unconfirmed: number;
    suspended: number;
  };
  users?: AdminUserSummary[];
  error?: string;
}

export default function UsersTab({ refreshKey, onSelectUser, onNotify, onRefreshAll }: Props) {
  const [query, setQuery] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('all');
  const [plan, setPlan] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [counts, setCounts] = useState({
    all: 0, active7d: 0, inactive30d: 0, incomplete: 0, unconfirmed: 0, suspended: 0,
  });

  // Invite modal inline
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePlan, setInvitePlan] = useState<PlanId>('trial');
  const [inviting, setInviting] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedQ(query);
      setPage(1);
    }, 260);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams({
      q: debouncedQ,
      status,
      plan,
      sort,
      page: String(page),
      limit: '30',
    });
    fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' })
      .then(async (r) => ({ ok: r.ok, data: (await r.json()) as UsersResponse }))
      .then(({ ok, data }) => {
        if (!alive) return;
        if (!ok) {
          onNotify('error', data.error || 'Error cargando usuarios.');
          setLoading(false);
          return;
        }
        setUsers(data.users ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        if (data.counts) setCounts(data.counts);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        onNotify('error', 'Error de red cargando usuarios.');
        setLoading(false);
      });
    return () => { alive = false; };
  }, [debouncedQ, status, plan, sort, page, refreshKey, onNotify]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'invite_user', email: inviteEmail.trim(), plan: invitePlan }),
      });
      const data = await res.json() as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        onNotify('error', data.error || 'No se pudo invitar al usuario.');
      } else {
        onNotify('ok', data.message || 'Invitación enviada.');
        setInviteEmail('');
        setInviteOpen(false);
        onRefreshAll();
      }
    } catch {
      onNotify('error', 'Error de red enviando invitación.');
    } finally {
      setInviting(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams({ q: debouncedQ, status, plan, sort, limit: 'all' });
      const res = await fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json() as UsersResponse;
      const list = data.users ?? users;
      const header = [
        'Correo', 'Nombre', 'Ciudad', 'País', 'Proveedor', 'Plan', 'Vence Plan',
        'Estado', 'Correo Confirmado', 'Perfil Completo', 'Entradas', 'Última Entrada',
        'Drones', 'Vuelos', 'Etiquetas', 'Registro',
      ];
      const rows = list.map((u) => [
        u.email, u.fullName ?? '', u.city ?? '', u.country ?? '', u.provider,
        PLAN_LABELS[u.plan], u.planExpiresAt ?? '',
        u.banned ? 'Suspendido' : 'Activo',
        u.emailConfirmed ? 'Sí' : 'No',
        u.hasProfile ? 'Sí' : 'No',
        u.totalVisits, u.lastSeenAt ?? u.lastSignInAt ?? '',
        u.dronesCount, u.flightsCount, u.tags.join('; '), u.createdAt,
      ].map(csvCell).join(','));
      const csv = '\uFEFF' + [header.map(csvCell).join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zefyrio_usuarios_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      onNotify('error', 'No se pudo exportar el CSV.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Search & Top Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex-1 min-w-[220px] flex items-center gap-2 px-3.5 h-10 rounded-2xl"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar correo, nombre, ciudad, país o etiqueta…"
            className="flex-1 bg-transparent text-[13px] outline-none"
            style={{ color: 'var(--z-text)' }}
          />
        </div>

        <button
          type="button"
          onClick={() => setInviteOpen((v) => !v)}
          className="px-3 h-10 rounded-2xl text-[12px] font-semibold text-white inline-flex items-center gap-1.5"
          style={{ background: 'var(--z-cyan)' }}
        >
          <UserPlus className="w-4 h-4" /> Invitar
        </button>

        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExportCsv()}
          className="px-3 h-10 rounded-2xl text-[12px] font-semibold inline-flex items-center gap-1.5"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
        >
          <Download className="w-4 h-4" /> {exporting ? 'Exportando…' : 'CSV'}
        </button>
      </div>

      {/* Invite inline card */}
      {inviteOpen && (
        <form
          onSubmit={(e) => void handleInvite(e)}
          className="rounded-2xl p-3.5 flex flex-wrap items-end gap-2"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-cyan)' }}
        >
          <label className="flex-1 min-w-[200px] flex flex-col gap-1 text-[11px]">
            <span style={{ color: 'var(--z-muted)' }}>Correo del nuevo piloto / tester</span>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="piloto@correo.com"
              className="h-9 rounded-xl px-3 text-[13px] outline-none"
              style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px]">
            <span style={{ color: 'var(--z-muted)' }}>Plan inicial</span>
            <select
              value={invitePlan}
              onChange={(e) => setInvitePlan(e.target.value as PlanId)}
              className="h-9 rounded-xl px-2.5 text-[12px] outline-none"
              style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
            >
              {(Object.keys(PLAN_LABELS) as PlanId[]).map((pid) => (
                <option key={pid} value={pid}>{PLAN_LABELS[pid]}</option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={inviting}
            className="px-4 h-9 rounded-xl text-[12px] font-semibold text-white"
            style={{ background: 'var(--z-cyan)' }}
          >
            {inviting ? 'Enviando…' : 'Enviar invitación'}
          </button>
        </form>
      )}

      {/* Status Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {([
          ['all', `Todos (${counts.all})`],
          ['active7d', `Activos 7d (${counts.active7d})`],
          ['inactive30d', `Inactivos +30d (${counts.inactive30d})`],
          ['incomplete', `Sin perfil (${counts.incomplete})`],
          ['unconfirmed', `Sin confirmar (${counts.unconfirmed})`],
          ['suspended', `Suspendidos (${counts.suspended})`],
        ] as const).map(([id, label]) => {
          const active = status === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => { setStatus(id); setPage(1); }}
              className="px-3 h-8 rounded-full text-[11px] font-semibold shrink-0 transition"
              style={{
                background: active ? 'var(--z-cyan)' : 'var(--z-card)',
                color: active ? '#fff' : 'var(--z-text)',
                border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Plan & Sort bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 flex-wrap">
          <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--z-muted)' }} />
          <select
            value={plan}
            onChange={(e) => { setPlan(e.target.value); setPage(1); }}
            className="h-8 rounded-xl px-2.5 text-[11px] font-semibold outline-none"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          >
            <option value="all">Plan: Todos</option>
            {(Object.keys(PLAN_LABELS) as PlanId[]).map((pid) => (
              <option key={pid} value={pid}>Plan: {PLAN_LABELS[pid]}</option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(1); }}
            className="h-8 rounded-xl px-2.5 text-[11px] font-semibold outline-none"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          >
            <option value="newest">Orden: Más recientes</option>
            <option value="last_seen">Orden: Última entrada</option>
            <option value="visits">Orden: Más entradas</option>
            <option value="flights">Orden: Más vuelos</option>
          </select>
        </div>

        <span className="font-data" style={{ color: 'var(--z-muted)' }}>
          Mostrando {users.length} de {total}
        </span>
      </div>

      {/* Users List */}
      {loading ? (
        <div className="rounded-[22px] p-8 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Cargando directorio de usuarios…
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-[22px] p-8 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          No hay usuarios que coincidan con los filtros actuales.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {users.map((u) => {
            const pb = planBadgeStyle(u.plan);
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => onSelectUser(u.id)}
                className="text-left rounded-[20px] p-3.5 flex flex-col gap-2 transition hover:opacity-95"
                style={{
                  background: 'var(--z-card)',
                  border: `1px solid ${u.banned ? 'var(--color-system-red)' : 'var(--z-border)'}`,
                  boxShadow: 'var(--z-shadow)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                      {u.fullName || u.email}
                    </p>
                    <p className="text-[11px] font-data truncate" style={{ color: 'var(--z-muted)' }}>
                      {u.email} {(u.city || u.country) ? `· ${[u.city, u.country].filter(Boolean).join(', ')}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-end gap-1 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: pb.bg, color: pb.color }}>
                      {PLAN_LABELS[u.plan]}
                    </span>
                    {u.banned ? (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-0.5"
                        style={{ background: 'rgba(255,59,48,0.16)', color: 'var(--color-system-red)' }}
                      >
                        <Ban className="w-3 h-3" /> Suspendido
                      </span>
                    ) : (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-0.5"
                        style={{
                          background: u.hasProfile ? 'rgba(52,199,89,0.14)' : 'rgba(255,149,0,0.16)',
                          color: u.hasProfile ? 'var(--color-system-green)' : 'var(--color-system-orange)',
                        }}
                      >
                        {u.hasProfile ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {u.hasProfile ? 'Perfil OK' : 'Sin perfil'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                  <span>Registro: {fmtDate(u.createdAt)}</span>
                  <span>Última entrada: {fmtDateTime(u.lastSeenAt || u.lastSignInAt)}</span>
                  <span>{u.totalVisits} entradas</span>
                  <span>{u.dronesCount}d · {u.flightsCount}v</span>
                  {!u.emailConfirmed && <span style={{ color: 'var(--color-system-orange)' }}>Sin confirmar</span>}
                </div>

                {u.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {u.tags.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}>
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="w-9 h-9 rounded-full flex items-center justify-center disabled:opacity-40"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
            aria-label="Página anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[12px] font-data" style={{ color: 'var(--z-muted)' }}>
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="w-9 h-9 rounded-full flex items-center justify-center disabled:opacity-40"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
            aria-label="Página siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

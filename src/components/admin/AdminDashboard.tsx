"use client";
// AdminDashboard — Private Apple-HIG Superadmin panel for user directory & support.

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Shield, Users, Activity, UserX, RefreshCw, Search, Download, Mail,
  Copy, Check, ArrowLeft, AlertTriangle, CheckCircle2, Clock,
  KeyRound, Send, StickyNote, HeartPulse, History,
} from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import type { AdminAuditEntry, AdminKpis, AdminUserSummary } from '@/app/api/admin/users/route';
import type { ServiceHealthItem } from '@/app/api/admin/health/route';

type FilterId = 'all' | 'active7d' | 'incomplete' | 'unconfirmed';

function fmtDate(iso: string | null): string {
  if (!iso) return 'Nunca';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

function csvCell(v: string | number | boolean | null | undefined): string {
  const s = String(v ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export default function AdminDashboard({ adminEmail }: { adminEmail: string }) {
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(true);
  const [missingEnv, setMissingEnv] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kpis, setKpis] = useState<AdminKpis | null>(null);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>([]);
  const [notesTableReady, setNotesTableReady] = useState(true);
  const [services, setServices] = useState<ServiceHealthItem[]>([]);
  const [fetchedAtMs, setFetchedAtMs] = useState<number>(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch('/api/admin/users', { cache: 'no-store' }).then(async (r) => ({ ok: r.ok, data: await r.json() })),
      fetch('/api/admin/health', { cache: 'no-store' }).then(async (r) => (r.ok ? await r.json() : null)).catch(() => null),
    ])
      .then(([usersRes, healthData]) => {
        if (!alive) return;
        const data = usersRes.data as {
          ready?: boolean;
          missingEnv?: string;
          notesTableReady?: boolean;
          kpis?: AdminKpis | null;
          users?: AdminUserSummary[];
          auditLogs?: AdminAuditEntry[];
          error?: string;
        };
        if (!usersRes.ok) {
          setError(data.error || 'No se pudo cargar el panel');
          setLoading(false);
          return;
        }
        setError(null);
        setReady(data.ready !== false);
        setMissingEnv(data.missingEnv ?? null);
        setNotesTableReady(data.notesTableReady !== false);
        setKpis(data.kpis ?? null);
        setUsers(data.users ?? []);
        setAuditLogs(data.auditLogs ?? []);
        if (healthData?.services) setServices(healthData.services as ServiceHealthItem[]);
        setFetchedAtMs(Date.now());
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setError('Error de red al consultar /api/admin/users');
        setLoading(false);
      });
    return () => { alive = false; };
  }, [reloadTick]);

  const showToast = (tone: 'ok' | 'error', text: string) => {
    setToast({ tone, text });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 4500);
  };

  const runAction = async (
    key: string,
    payload: Record<string, unknown>,
    onSuccess?: () => void,
  ) => {
    setActionBusy(key);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json() as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        showToast('error', data.error || 'No se pudo completar la acción.');
      } else {
        showToast('ok', data.message || 'Acción completada.');
        onSuccess?.();
        setReloadTick((t) => t + 1);
      }
    } catch {
      showToast('error', 'Error de red al ejecutar acción de soporte.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleRefresh = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const d7 = 7 * 86400_000;

    return users.filter((u) => {
      if (filter === 'active7d') {
        const t = u.lastSignInAt ? Date.parse(u.lastSignInAt) : NaN;
        if (!Number.isFinite(t) || (fetchedAtMs > 0 && fetchedAtMs - t > d7)) return false;
      } else if (filter === 'incomplete' && u.hasProfile) {
        return false;
      } else if (filter === 'unconfirmed' && u.emailConfirmed) {
        return false;
      }

      if (!q) return true;
      return [u.email, u.fullName, u.city, u.country, u.provider]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [users, query, filter, fetchedAtMs]);

  const exportCsv = () => {
    const header = ['Correo', 'Nombre', 'Ciudad', 'País', 'Proveedor', 'Correo Confirmado', 'Perfil Completo', 'Drones', 'Vuelos', 'Registro', 'Último Ingreso'];
    const rows = filtered.map((u) => [
      u.email, u.fullName ?? '', u.city ?? '', u.country ?? '', u.provider,
      u.emailConfirmed ? 'Sí' : 'No', u.hasProfile ? 'Sí' : 'No',
      u.dronesCount, u.flightsCount, u.createdAt, u.lastSignInAt ?? '',
    ].map(csvCell).join(','));
    const csv = '\uFEFF' + [header.map(csvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zefyrio_usuarios_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyEmail = async (id: string, email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  return (
    <div className="min-h-[100dvh] w-full pb-10" style={{ background: 'var(--z-bg)', color: 'var(--z-text)' }}>
      {/* Top sticky Apple bar */}
      <header
        className="sticky top-0 z-20 px-4 py-3 border-b backdrop-blur-md"
        style={{ background: 'var(--z-nav-bg)', borderColor: 'var(--z-border)' }}
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
              aria-label="Volver a Zefyrio"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Shield className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
                <h1 className="text-[16px] font-bold truncate">Superadmin · Zefyrio</h1>
              </div>
              <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>{adminEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {ready && filtered.length > 0 && (
              <button
                type="button"
                onClick={exportCsv}
                className="flex items-center gap-1 px-3 h-9 rounded-full text-[12px] font-semibold"
                style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="w-9 h-9 rounded-full flex items-center justify-center text-white"
              style={{ background: 'var(--z-cyan)' }}
              aria-label="Actualizar"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-4 flex flex-col gap-4">
        {/* Missing service key notice */}
        {!ready && (
          <div
            className="rounded-[22px] p-4 flex flex-col gap-2"
            style={{ background: 'var(--z-card)', border: '1px solid var(--color-system-orange)' }}
          >
            <div className="flex items-center gap-2 font-bold text-[14px]" style={{ color: 'var(--color-system-orange)' }}>
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Falta configurar {missingEnv || 'SUPABASE_SERVICE_ROLE_KEY'} en el servidor
            </div>
            <p className="text-[12px] leading-relaxed" style={{ color: 'var(--z-muted)' }}>
              Tu acceso como Superadministrador ya está verificado. Para listar los usuarios registrados de Supabase, agrega la variable privada <code className="font-data">SUPABASE_SERVICE_ROLE_KEY</code> en Vercel (Settings → Environment Variables) y redespliega.
            </p>
          </div>
        )}

        {error && (
          <div
            className="rounded-[20px] p-4 text-[13px] font-medium"
            style={{ background: 'rgba(255,59,48,0.12)', color: 'var(--color-system-red)', border: '1px solid var(--color-system-red)' }}
          >
            {error}
          </div>
        )}

        {toast && (
          <div
            className="rounded-[18px] px-4 py-3 text-[13px] font-semibold"
            style={{
              background: toast.tone === 'ok' ? 'rgba(52,199,89,0.14)' : 'rgba(255,59,48,0.14)',
              color: toast.tone === 'ok' ? 'var(--color-system-green)' : 'var(--color-system-red)',
              border: `1px solid ${toast.tone === 'ok' ? 'var(--color-system-green)' : 'var(--color-system-red)'}`,
            }}
          >
            {toast.text}
          </div>
        )}

        {/* KPI Cards */}
        {kpis && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <KpiCard icon={<Users className="w-4 h-4" />} label="Registrados" value={String(kpis.totalUsers)} sub={`${kpis.confirmedUsers} confirmados`} color="var(--z-cyan)" />
            <KpiCard icon={<Activity className="w-4 h-4" />} label="Activos 7 días" value={String(kpis.active7d)} sub={`${kpis.active30d} en 30 d`} color="var(--color-system-green)" />
            <KpiCard icon={<UserX className="w-4 h-4" />} label="Sin perfil" value={String(kpis.incompleteProfiles)} sub={`${kpis.withProfile} completos`} color="var(--color-system-orange)" />
            <KpiCard icon={<DroneIcon className="w-4 h-4" />} label="Vuelos / Drones" value={`${kpis.totalFlights} / ${kpis.totalDrones}`} sub="En la plataforma" color="#5E5CE6" />
          </div>
        )}

        {/* Live System Health Card */}
        {services.length > 0 && (
          <section
            className="rounded-[22px] p-4 flex flex-col gap-2.5"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
          >
            <div className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
              <h2 className="text-[13px] font-bold">Salud del sistema</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {services.map((s) => {
                const c = s.status === 'ok' ? 'var(--color-system-green)' : s.status === 'warn' ? 'var(--color-system-orange)' : 'var(--color-system-red)';
                return (
                  <div key={s.id} className="rounded-xl p-2.5 flex flex-col gap-0.5" style={{ background: 'var(--z-surface)' }}>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: c }} />
                      <span className="text-[11px] font-bold truncate">{s.label}</span>
                    </div>
                    <span className="text-[10px] font-data truncate" style={{ color: 'var(--z-muted)' }}>{s.detail}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Search + Filter pills */}
        {ready && (
          <div className="flex flex-col gap-2.5">
            <div
              className="flex items-center gap-2 px-3.5 h-11 rounded-2xl"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
            >
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--z-muted)' }} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por correo, nombre, ciudad o país…"
                className="flex-1 bg-transparent text-[14px] outline-none"
                style={{ color: 'var(--z-text)' }}
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {([
                ['all', `Todos (${users.length})`],
                ['active7d', 'Activos 7d'],
                ['incomplete', 'Sin perfil'],
                ['unconfirmed', 'Sin confirmar'],
              ] as const).map(([id, label]) => {
                const active = filter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className="px-3.5 h-8 rounded-full text-[12px] font-semibold shrink-0 transition"
                    style={{
                      background: active ? 'var(--z-cyan)' : 'var(--z-card)',
                      color: active ? '#ffffff' : 'var(--z-text)',
                      border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Users List */}
        {ready && !loading && (
          <div className="flex flex-col gap-2.5">
            {filtered.length === 0 ? (
              <div className="rounded-[22px] p-8 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
                No hay usuarios que coincidan con este filtro.
              </div>
            ) : (
              filtered.map((u) => (
                <div
                  key={u.id}
                  className="rounded-[22px] p-4 flex flex-col gap-2.5"
                  style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                        {u.fullName || u.email}
                      </p>
                      <p className="text-[12px] font-data truncate" style={{ color: 'var(--z-muted)' }}>
                        {u.email}
                      </p>
                      {(u.city || u.country) && (
                        <p className="text-[11px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
                          {[u.city, u.country].filter(Boolean).join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap justify-end gap-1 shrink-0">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                        style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}
                      >
                        {u.provider}
                      </span>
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
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                    <span>Registro: {fmtDate(u.createdAt)}</span>
                    <span>Último acceso: {fmtDate(u.lastSignInAt)}</span>
                    <span>{u.dronesCount} drones · {u.flightsCount} vuelos</span>
                    {!u.emailConfirmed && <span style={{ color: 'var(--color-system-orange)' }}>Correo sin confirmar</span>}
                  </div>

                  {u.supportNote && editingNoteId !== u.id && (
                    <p className="text-[12px] rounded-xl px-3 py-2" style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}>
                      <b>Nota:</b> {u.supportNote}
                    </p>
                  )}

                  {editingNoteId === u.id && (
                    <div className="flex flex-col gap-2 rounded-xl p-2.5" style={{ background: 'var(--z-surface)' }}>
                      <textarea
                        rows={2}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Escribe una nota interna de soporte…"
                        className="w-full rounded-lg p-2 text-[12px] outline-none resize-none"
                        style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingNoteId(null)}
                          className="px-3 h-7 rounded-lg text-[11px] font-semibold"
                          style={{ color: 'var(--z-muted)' }}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy === `note:${u.id}`}
                          onClick={() => void runAction(`note:${u.id}`, {
                            action: 'save_note',
                            targetUserId: u.id,
                            targetEmail: u.email,
                            note: noteDraft,
                          }, () => setEditingNoteId(null))}
                          className="px-3 h-7 rounded-lg text-[11px] font-semibold text-white"
                          style={{ background: 'var(--z-cyan)' }}
                        >
                          {actionBusy === `note:${u.id}` ? 'Guardando…' : 'Guardar nota'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void copyEmail(u.id, u.email)}
                      className="px-2.5 h-8 rounded-xl text-[11px] font-semibold flex items-center gap-1"
                      style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                    >
                      {copiedId === u.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === u.id ? 'Copiado' : 'Copiar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEditingNoteId(editingNoteId === u.id ? null : u.id); setNoteDraft(u.supportNote ?? ''); }}
                      className="px-2.5 h-8 rounded-xl text-[11px] font-semibold flex items-center gap-1"
                      style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                    >
                      <StickyNote className="w-3.5 h-3.5" /> {u.supportNote ? 'Editar nota' : 'Nota'}
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy === `rec:${u.id}`}
                      onClick={() => {
                        if (!window.confirm(`¿Enviar correo de recuperación de contraseña a ${u.email}?`)) return;
                        void runAction(`rec:${u.id}`, { action: 'send_recovery', targetUserId: u.id, targetEmail: u.email });
                      }}
                      className="px-2.5 h-8 rounded-xl text-[11px] font-semibold flex items-center gap-1"
                      style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Recuperar clave
                    </button>
                    {!u.emailConfirmed && (
                      <button
                        type="button"
                        disabled={actionBusy === `conf:${u.id}`}
                        onClick={() => {
                          if (!window.confirm(`¿Reenviar correo de confirmación a ${u.email}?`)) return;
                          void runAction(`conf:${u.id}`, { action: 'resend_confirmation', targetUserId: u.id, targetEmail: u.email });
                        }}
                        className="px-2.5 h-8 rounded-xl text-[11px] font-semibold flex items-center gap-1"
                        style={{ background: 'rgba(255,149,0,0.14)', color: 'var(--color-system-orange)' }}
                      >
                        <Send className="w-3.5 h-3.5" /> Reenviar confirmación
                      </button>
                    )}
                    <a
                      href={`mailto:${encodeURIComponent(u.email)}?subject=Soporte%20Zefyrio`}
                      className="px-3 h-8 rounded-xl text-[11px] font-semibold flex items-center gap-1 text-white ml-auto"
                      style={{ background: 'var(--z-cyan)' }}
                    >
                      <Mail className="w-3.5 h-3.5" /> Escribir
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
        {/* Audit Log */}
        {ready && (
          <section
            className="rounded-[22px] p-4 flex flex-col gap-2.5"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
                <h2 className="text-[13px] font-bold">Bitácora de auditoría</h2>
              </div>
              {!notesTableReady && (
                <span className="text-[10px] font-semibold" style={{ color: 'var(--color-system-orange)' }}>
                  Pendiente migración 0008
                </span>
              )}
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
                {notesTableReady
                  ? 'Aún no hay acciones de soporte registradas.'
                  : 'Aplica 0008_admin_support.sql en Supabase para activar notas de soporte y registro de auditoría.'}
              </p>
            ) : (
              <div className="flex flex-col divide-y" style={{ borderColor: 'var(--z-border)' }}>
                {auditLogs.map((a) => (
                  <div key={a.id} className="py-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate">
                      <b className="font-data">{a.action}</b> {a.targetEmail ? `→ ${a.targetEmail}` : ''}
                    </span>
                    <span className="font-data shrink-0" style={{ color: 'var(--z-muted)' }}>
                      {fmtDate(a.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function KpiCard({ icon, label, value, sub, color }: {
  icon: React.ReactNode; label: string; value: string; sub: string; color: string;
}) {
  return (
    <div
      className="rounded-[20px] p-3.5 flex flex-col gap-1"
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color }}>
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="text-[22px] font-extrabold font-data leading-tight" style={{ color: 'var(--z-text)' }}>{value}</p>
      <p className="text-[10px] truncate" style={{ color: 'var(--z-muted)' }}>{sub}</p>
    </div>
  );
}

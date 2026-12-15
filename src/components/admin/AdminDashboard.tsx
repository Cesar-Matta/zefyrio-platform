"use client";
// AdminDashboard — Private Apple-HIG SaaS Superadmin Console for Zefyrio (Spanish-only internal tool).

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Shield, RefreshCw, ArrowLeft, AlertTriangle,
  LayoutDashboard, Users, CreditCard, Inbox, Megaphone, HeartPulse, History, LogOut, Radio,
} from 'lucide-react';
import type { AdminAuditEntry, AdminOverviewData } from '@/lib/admin/types';
import type { ServiceHealthItem } from '@/app/api/admin/health/route';
import OverviewTab from './OverviewTab';
import UsersTab from './UsersTab';
import BillingTab from './BillingTab';
import SupportTab from './SupportTab';
import AnnouncementsTab from './AnnouncementsTab';
import ActivityTab from './ActivityTab';
import UserDetailModal from './UserDetailModal';
import { fmtDateTime } from './formatters';

type TabId = 'overview' | 'activity' | 'users' | 'billing' | 'support' | 'announcements' | 'system';

export default function AdminDashboard({ adminEmail }: { adminEmail: string }) {
  const [tab, setTab] = useState<TabId>('overview');
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [refreshKey, setRefreshKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [services, setServices] = useState<ServiceHealthItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const notify = useCallback((tone: 'ok' | 'error', text: string) => {
    setToast({ tone, text });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 4500);
  }, []);

  const refreshAll = useCallback(() => {
    setLoading(true);
    setRefreshKey((k) => k + 1);
  }, []);

  const handleSignOutAll = async () => {
    if (!window.confirm('¿Cerrar sesión a TODOS los pilotos registrados (excepto tu cuenta Superadmin)? Cuando vuelvan a abrir Zefyrio tendrán que iniciar sesión y completar su país/perfil.')) return;
    setSigningOutAll(true);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sign_out_all_users' }),
      });
      const data = await res.json() as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        notify('error', data.error || 'No se pudo ejecutar el cierre masivo.');
      } else {
        notify('ok', data.message || 'Cierre de sesión masivo aplicado.');
        refreshAll();
      }
    } catch {
      notify('error', 'Error de red.');
    } finally {
      setSigningOutAll(false);
    }
  };

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch(`/api/admin/overview?days=${rangeDays}`, { cache: 'no-store' }).then(async (r) => ({ ok: r.ok, data: await r.json() })),
      fetch('/api/admin/health', { cache: 'no-store' }).then(async (r) => (r.ok ? await r.json() : null)).catch(() => null),
      fetch('/api/admin/users?limit=10', { cache: 'no-store' }).then(async (r) => (r.ok ? await r.json() : null)).catch(() => null),
    ])
      .then(([ovRes, healthData, usersSnap]) => {
        if (!alive) return;
        if (!ovRes.ok) {
          setError(ovRes.data?.error || 'No se pudo cargar el panel Superadmin.');
          setLoading(false);
          return;
        }
        setError(null);
        setOverview(ovRes.data as AdminOverviewData);
        if (healthData?.services) setServices(healthData.services as ServiceHealthItem[]);
        if (usersSnap?.auditLogs) setAuditLogs(usersSnap.auditLogs as AdminAuditEntry[]);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setError('Error de red al consultar el servidor.');
        setLoading(false);
      });
    return () => { alive = false; };
  }, [rangeDays, refreshKey]);

  const ready = overview ? overview.ready : true;
  const newTicketsCount = overview?.platform?.newTickets ?? 0;

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Resumen', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { id: 'activity', label: 'Logbook en vivo', icon: <Radio className="w-3.5 h-3.5" /> },
    { id: 'users', label: 'Usuarios', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'billing', label: 'Planes y Pagos', icon: <CreditCard className="w-3.5 h-3.5" /> },
    { id: 'support', label: 'Soporte', icon: <Inbox className="w-3.5 h-3.5" />, badge: newTicketsCount },
    { id: 'announcements', label: 'Comunicados', icon: <Megaphone className="w-3.5 h-3.5" /> },
    { id: 'system', label: 'Sistema', icon: <HeartPulse className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="h-[100dvh] overflow-y-auto w-full pb-12" style={{ background: 'var(--z-bg)', color: 'var(--z-text)' }}>
      {/* Sticky Apple Top Bar */}
      <header
        className="sticky top-0 z-20 px-4 pt-3 pb-2.5 border-b backdrop-blur-md"
        style={{ background: 'var(--z-nav-bg)', borderColor: 'var(--z-border)' }}
      >
        <div className="max-w-5xl mx-auto flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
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

            <button
              type="button"
              onClick={refreshAll}
              disabled={loading}
              className="px-3 h-9 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold text-white shrink-0"
              style={{ background: 'var(--z-cyan)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
          </div>

          {/* 6-Tab Navigation */}
          <nav className="flex gap-1.5 overflow-x-auto pb-0.5">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="px-3 h-8 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition"
                  style={{
                    background: active ? 'var(--z-cyan)' : 'var(--z-card)',
                    color: active ? '#fff' : 'var(--z-text)',
                    border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                  }}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.badge && t.badge > 0 ? (
                    <span
                      className="px-1.5 py-0.2 rounded-full text-[10px] font-bold"
                      style={{
                        background: active ? 'rgba(255,255,255,0.25)' : 'var(--color-system-red)',
                        color: '#fff',
                      }}
                    >
                      {t.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 flex flex-col gap-4">
        {/* Missing Service Key Banner */}
        {!ready && (
          <div
            className="rounded-[22px] p-4 flex flex-col gap-2"
            style={{ background: 'var(--z-card)', border: '1px solid var(--color-system-orange)' }}
          >
            <div className="flex items-center gap-2 font-bold text-[14px]" style={{ color: 'var(--color-system-orange)' }}>
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Falta configurar {overview?.missingEnv || 'SUPABASE_SERVICE_ROLE_KEY'} en el servidor
            </div>
            <p className="text-[12px] leading-relaxed" style={{ color: 'var(--z-muted)' }}>
              Tu acceso como Superadministrador ({adminEmail}) ya está verificado. Agrega la variable privada <code className="font-data">SUPABASE_SERVICE_ROLE_KEY</code> en Vercel (Settings → Environment Variables) y en <code className="font-data">.env.local</code> para activar todos los módulos.
            </p>
          </div>
        )}

        {/* Pending Migration 0009 Banner */}
        {ready && overview && !overview.migration0009Ready && (
          <div
            className="rounded-[20px] p-3.5 flex items-start gap-2.5 text-[12px]"
            style={{ background: 'rgba(255,149,0,0.12)', border: '1px solid var(--color-system-orange)' }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-system-orange)' }} />
            <div>
              <b>Pendiente aplicar migración SQL en Supabase:</b> ejecuta <code className="font-data">src/lib/supabase/migrations/0009_superadmin_platform.sql</code> en el SQL Editor de Supabase para activar entradas a la plataforma, planes, pagos, bandeja de soporte y comunicados.
            </div>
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

        {/* Active Tab Content */}
        {ready && tab === 'overview' && (
          <OverviewTab
            data={overview}
            rangeDays={rangeDays}
            onRangeChange={(d) => setRangeDays(d)}
            onJumpTab={(t) => setTab(t)}
          />
        )}

        {ready && tab === 'activity' && (
          <ActivityTab
            refreshKey={refreshKey}
            onSelectUser={(id) => setSelectedUserId(id)}
            onNotify={notify}
          />
        )}

        {ready && tab === 'users' && (
          <UsersTab
            refreshKey={refreshKey}
            onSelectUser={(id) => setSelectedUserId(id)}
            onNotify={notify}
            onRefreshAll={refreshAll}
          />
        )}

        {ready && tab === 'billing' && (
          <BillingTab
            refreshKey={refreshKey}
            mrrUsdCents={overview?.platform?.mrrUsdCents ?? 0}
            onNotify={notify}
            onRefreshAll={refreshAll}
          />
        )}

        {ready && tab === 'support' && (
          <SupportTab
            refreshKey={refreshKey}
            onSelectUser={(id) => setSelectedUserId(id)}
            onNotify={notify}
            onRefreshAll={refreshAll}
          />
        )}

        {ready && tab === 'announcements' && (
          <AnnouncementsTab
            refreshKey={refreshKey}
            onNotify={notify}
            onRefreshAll={refreshAll}
          />
        )}

        {tab === 'system' && (
          <div className="flex flex-col gap-4">
            {/* Live System Health */}
            <section
              className="rounded-[22px] p-4 flex flex-col gap-3"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
            >
              <div className="flex items-center gap-2">
                <HeartPulse className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
                <h2 className="text-[14px] font-bold">Salud del sistema en vivo</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {services.map((s) => {
                  const c = s.status === 'ok' ? 'var(--color-system-green)' : s.status === 'warn' ? 'var(--color-system-orange)' : 'var(--color-system-red)';
                  return (
                    <div key={s.id} className="rounded-xl p-3 flex flex-col gap-0.5" style={{ background: 'var(--z-surface)' }}>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: c }} />
                        <span className="text-[12px] font-bold truncate">{s.label}</span>
                      </div>
                      <span className="text-[11px] font-data truncate" style={{ color: 'var(--z-muted)' }}>{s.detail}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Global Session Control */}
            <section
              className="rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-3"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
            >
              <div className="min-w-0">
                <h2 className="text-[14px] font-bold">Control global de sesiones</h2>
                <p className="text-[12px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
                  Cierra la sesión de todos los pilotos (sin cerrar la tuya) para que al volver a entrar inicien sesión y completen su perfil y país.
                </p>
              </div>
              <button
                type="button"
                disabled={signingOutAll}
                onClick={() => void handleSignOutAll()}
                className="px-3.5 h-9 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                style={{ background: 'rgba(255,149,0,0.16)', color: 'var(--color-system-orange)', border: '1px solid rgba(255,149,0,0.35)' }}
              >
                <LogOut className="w-4 h-4" />
                {signingOutAll ? 'Aplicando…' : 'Cerrar sesión a todos'}
              </button>
            </section>

            {/* Full Audit Log */}
            <section
              className="rounded-[22px] p-4 flex flex-col gap-2.5"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
            >
              <div className="flex items-center gap-2">
                <History className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
                <h2 className="text-[14px] font-bold">Bitácora de auditoría ({auditLogs.length})</h2>
              </div>
              {auditLogs.length === 0 ? (
                <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
                  Aún no hay acciones administrativas registradas.
                </p>
              ) : (
                <div className="flex flex-col divide-y" style={{ borderColor: 'var(--z-border)' }}>
                  {auditLogs.map((a) => (
                    <div key={a.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="truncate">
                        <b className="font-data">{a.action}</b>
                        {a.targetEmail ? ` → ${a.targetEmail}` : ''}
                        <span className="ml-1.5" style={{ color: 'var(--z-muted)' }}>({a.adminEmail})</span>
                      </span>
                      <span className="font-data shrink-0" style={{ color: 'var(--z-muted)' }}>
                        {fmtDateTime(a.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* User Detail Modal */}
      {selectedUserId && (
        <UserDetailModal
          userId={selectedUserId}
          onClose={() => setSelectedUserId(null)}
          onActionDone={(msg) => {
            notify('ok', msg);
            refreshAll();
          }}
          onError={(msg) => notify('error', msg)}
        />
      )}
    </div>
  );
}

"use client";
// AdminDashboard — Private Apple-HIG Superadmin panel for user directory & support.

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Shield, Users, Activity, UserX, RefreshCw, Search, Download, Mail,
  Copy, Check, ArrowLeft, AlertTriangle, CheckCircle2, Clock,
} from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import type { AdminKpis, AdminUserSummary } from '@/app/api/admin/users/route';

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
  const [fetchedAtMs, setFetchedAtMs] = useState<number>(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch('/api/admin/users', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json() as {
          ready?: boolean;
          missingEnv?: string;
          kpis?: AdminKpis | null;
          users?: AdminUserSummary[];
          error?: string;
        };
        if (!alive) return;
        if (!res.ok) {
          setError(data.error || 'No se pudo cargar el panel');
          setLoading(false);
          return;
        }
        setError(null);
        setReady(data.ready !== false);
        setMissingEnv(data.missingEnv ?? null);
        setKpis(data.kpis ?? null);
        setUsers(data.users ?? []);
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

        {/* KPI Cards */}
        {kpis && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <KpiCard icon={<Users className="w-4 h-4" />} label="Registrados" value={String(kpis.totalUsers)} sub={`${kpis.confirmedUsers} confirmados`} color="var(--z-cyan)" />
            <KpiCard icon={<Activity className="w-4 h-4" />} label="Activos 7 días" value={String(kpis.active7d)} sub={`${kpis.active30d} en 30 d`} color="var(--color-system-green)" />
            <KpiCard icon={<UserX className="w-4 h-4" />} label="Sin perfil" value={String(kpis.incompleteProfiles)} sub={`${kpis.withProfile} completos`} color="var(--color-system-orange)" />
            <KpiCard icon={<DroneIcon className="w-4 h-4" />} label="Vuelos / Drones" value={`${kpis.totalFlights} / ${kpis.totalDrones}`} sub="En la plataforma" color="#5E5CE6" />
          </div>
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

                  <div className="flex gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void copyEmail(u.id, u.email)}
                      className="flex-1 h-8 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1"
                      style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                    >
                      {copiedId === u.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === u.id ? 'Copiado' : 'Copiar correo'}
                    </button>
                    <a
                      href={`mailto:${encodeURIComponent(u.email)}?subject=Soporte%20Zefyrio`}
                      className="flex-1 h-8 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1 text-white"
                      style={{ background: 'var(--z-cyan)' }}
                    >
                      <Mail className="w-3.5 h-3.5" /> Dar soporte
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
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

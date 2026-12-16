"use client";

import { useState } from 'react';
import {
  Users, Eye, Activity, DollarSign, Inbox, Building2,
  TrendingUp, Globe, Smartphone, AlertCircle, BarChart3,
} from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import type { AdminOverviewData } from '@/lib/admin/types';
import { fmtUsdCents } from './formatters';

interface Props {
  data: AdminOverviewData | null;
  rangeDays: number;
  onRangeChange: (days: 7 | 30 | 90) => void;
  onJumpTab: (tab: 'users' | 'billing' | 'support') => void;
}

export default function OverviewTab({ data, rangeDays, onRangeChange, onJumpTab }: Props) {
  const [chartMetric, setChartMetric] = useState<'visits' | 'signups'>('visits');

  if (!data || !data.ready) return null;

  const { registrations: reg, traffic, platform, funnel, series } = data;
  const maxVal = Math.max(
    1,
    ...series.map((p) => (chartMetric === 'visits' ? p.uniqueVisitors : p.signups)),
  );

  const funnelSteps = [
    { label: 'Entraron (30d)', value: funnel.visitors30d, color: '#0A84FF' },
    { label: 'Probaron Demo', value: funnel.demoUsers30d, color: '#5E5CE6' },
    { label: 'Registrados', value: funnel.registered, color: '#30D158' },
    { label: 'Confirmados', value: funnel.confirmed, color: '#34C759' },
    { label: 'Perfil completo', value: funnel.withProfile, color: '#FF9F0A' },
    { label: 'Con 1+ vuelo', value: funnel.withFlight, color: '#FF6B00' },
    { label: 'Plan Pro / VIP', value: funnel.proOrVip, color: '#AF52DE' },
  ];
  const funnelMax = Math.max(1, funnelSteps[0].value, funnel.registered);

  return (
    <div className="flex flex-col gap-4">
      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <KpiCard
          icon={<Users className="w-4 h-4" />}
          label="Registrados"
          value={String(reg.totalUsers)}
          sub={`+${reg.newToday} hoy · +${reg.new7d} (7d) · +${reg.new30d} (30d)`}
          color="var(--z-cyan)"
          onClick={() => onJumpTab('users')}
        />
        <KpiCard
          icon={<Eye className="w-4 h-4" />}
          label="Entradas a la plataforma"
          value={traffic.visitsTableReady ? String(traffic.unique30d) : String(traffic.activeUsers30d)}
          sub={
            traffic.visitsTableReady
              ? `${traffic.uniqueToday} hoy · ${traffic.unique7d} (7d) · ${traffic.demoVisits30d} demo`
              : 'Aplica migración 0009 para visitas'
          }
          color="#5E5CE6"
        />
        <KpiCard
          icon={<Activity className="w-4 h-4" />}
          label="Pilotos activos"
          value={`${traffic.activeUsers7d} / ${traffic.activeUsers30d}`}
          sub={`Hoy (DAU): ${traffic.activeUsersToday} · 7d (WAU) / 30d (MAU)`}
          color="var(--color-system-green)"
        />
        <KpiCard
          icon={<DollarSign className="w-4 h-4" />}
          label="Ingresos del mes"
          value={fmtUsdCents(platform.revenueMonthUsdCents)}
          sub={`MRR est.: ${fmtUsdCents(platform.mrrUsdCents)} · ${reg.paidOrVipUsers} Pro/VIP`}
          color="#AF52DE"
          onClick={() => onJumpTab('billing')}
        />
      </div>

      {/* Secondary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <MiniStat
          icon={<DroneIcon className="w-3.5 h-3.5" />}
          label="Vuelos / Drones"
          value={`${platform.totalFlights} / ${platform.totalDrones}`}
          sub={`${reg.withFlights} pilotos con vuelos`}
        />
        <MiniStat
          icon={<Inbox className="w-3.5 h-3.5" />}
          label="Soporte abierto"
          value={String(platform.openTickets)}
          sub={platform.newTickets > 0 ? `${platform.newTickets} nuevos sin leer` : 'Todo al día'}
          highlight={platform.newTickets > 0 ? 'var(--color-system-red)' : undefined}
          onClick={() => onJumpTab('support')}
        />
        <MiniStat
          icon={<AlertCircle className="w-3.5 h-3.5" />}
          label="Atención / Onboarding"
          value={`${reg.incompleteProfiles} sin perfil`}
          sub={`${reg.expiringSoon7d} vencen en 7d · ${reg.suspendedUsers} susp.`}
        />
        <MiniStat
          icon={<Smartphone className="w-3.5 h-3.5" />}
          label="Móvil / Demo"
          value={`${traffic.mobileSharePct}% móvil`}
          sub={`${reg.demoAccounts} sesiones demo registradas`}
        />
      </div>

      {/* Daily Growth Chart */}
      <section
        className="rounded-[22px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
            <h2 className="text-[14px] font-bold">Evolución diaria</h2>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="flex rounded-full p-0.5" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
              {([
                ['visits', 'Entradas'],
                ['signups', 'Registros'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setChartMetric(id)}
                  className="px-2.5 h-7 rounded-full text-[11px] font-semibold transition"
                  style={{
                    background: chartMetric === id ? 'var(--z-cyan)' : 'transparent',
                    color: chartMetric === id ? '#fff' : 'var(--z-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex rounded-full p-0.5" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
              {([7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onRangeChange(d)}
                  className="px-2.5 h-7 rounded-full text-[11px] font-semibold transition"
                  style={{
                    background: rangeDays === d ? 'var(--z-text)' : 'transparent',
                    color: rangeDays === d ? 'var(--z-bg)' : 'var(--z-muted)',
                  }}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean SVG Bar Chart */}
        <div className="w-full overflow-x-auto">
          <div className="min-w-[300px] h-40 flex items-end gap-[3px] pt-4 pb-1">
            {series.map((pt) => {
              const val = chartMetric === 'visits' ? pt.uniqueVisitors : pt.signups;
              const pct = Math.max(val > 0 ? 8 : 2, Math.round((val / maxVal) * 100));
              return (
                <div
                  key={pt.day}
                  className="flex-1 h-full flex flex-col justify-end items-center group relative"
                  title={`${pt.day}: ${pt.uniqueVisitors} entradas únicas (${pt.totalVisits} totales) · ${pt.signups} registros`}
                >
                  <div
                    className="w-full rounded-t-md transition-all"
                    style={{
                      height: `${pct}%`,
                      background:
                        val === 0
                          ? 'var(--z-surface)'
                          : chartMetric === 'visits'
                            ? '#5E5CE6'
                            : 'var(--z-cyan)',
                      opacity: val === 0 ? 0.5 : 0.9,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] font-data mt-1" style={{ color: 'var(--z-muted)' }}>
            <span>{series[0]?.day ?? ''}</span>
            <span>Máx: {maxVal} / día</span>
            <span>{series[series.length - 1]?.day ?? ''}</span>
          </div>
        </div>
      </section>

      {/* Most Used Features / Pages */}
      <section
        className="rounded-[22px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
            <h2 className="text-[14px] font-bold">Funciones y páginas más usadas ({rangeDays}d)</h2>
          </div>
          <span className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
            Usos · pilotos únicos
          </span>
        </div>

        {!data.featuresTableReady ? (
          <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
            Pendiente aplicar migración <code className="font-data">0010_feature_analytics.sql</code> en Supabase para registrar el uso de cada función.
          </p>
        ) : data.topFeatures.length === 0 ? (
          <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
            Aún no hay eventos registrados en este rango. Apenas los pilotos naveguen por las pestañas y herramientas aparecerán aquí ordenadas por uso.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {(() => {
              const maxFeat = Math.max(1, data.topFeatures[0]?.count ?? 1);
              return data.topFeatures.map((f) => {
                const pct = Math.max(5, Math.round((f.count / maxFeat) * 100));
                return (
                  <div key={f.feature} className="flex flex-col gap-0.5">
                    <div className="flex justify-between gap-2 text-[12px]">
                      <span className="truncate font-medium">{f.label}</span>
                      <span className="font-data text-[11px] shrink-0" style={{ color: 'var(--z-muted)' }}>
                        <b style={{ color: 'var(--z-text)' }}>{f.count}</b> usos · {f.uniqueUsers} pilotos
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--z-cyan)' }} />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        )}
      </section>

      {/* Conversion Funnel + Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section
          className="rounded-[22px] p-4 flex flex-col gap-2.5"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
        >
          <h2 className="text-[13px] font-bold">Embudo de conversión</h2>
          <div className="flex flex-col gap-2">
            {funnelSteps.map((s) => {
              const pct = Math.max(s.value > 0 ? 4 : 0, Math.round((s.value / funnelMax) * 100));
              return (
                <div key={s.label} className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span style={{ color: 'var(--z-text)' }}>{s.label}</span>
                    <span className="font-data font-bold">{s.value}</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: s.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section
          className="rounded-[22px] p-4 flex flex-col gap-3"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
        >
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
            <h2 className="text-[13px] font-bold">Países, acceso y empresas</h2>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--z-muted)' }}>
              Método de registro
            </p>
            <div className="flex flex-wrap gap-1.5">
              {data.providers.length === 0 ? (
                <span className="text-[12px]" style={{ color: 'var(--z-muted)' }}>Sin datos aún</span>
              ) : (
                data.providers.map((p) => (
                  <span
                    key={p.name}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
                    style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}
                  >
                    {p.name}: <b className="font-data">{p.count}</b>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--z-muted)' }}>
              Top países
            </p>
            <div className="flex flex-wrap gap-1.5">
              {data.topCountries.length === 0 ? (
                <span className="text-[12px]" style={{ color: 'var(--z-muted)' }}>Se completará con perfiles y visitas</span>
              ) : (
                data.topCountries.map((c) => (
                  <span
                    key={c.country}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
                    style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}
                  >
                    {c.country}: <b className="font-data">{c.count}</b>
                  </span>
                ))
              )}
            </div>
          </div>

          <div
            className="mt-auto rounded-2xl p-3 flex items-center gap-2.5"
            style={{ background: 'var(--z-surface)', border: '1px dashed var(--z-border)' }}
          >
            <Building2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-system-green)' }} />
            <div className="min-w-0">
              <p className="text-[12px] font-bold">Cuentas de Empresas / Flotas (Fase Futura)</p>
              <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                Base de datos lista ({platform.organizationsCount} empresas). Sin retrabajo cuando actives B2B.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function KpiCard({
  icon, label, value, sub, color, onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  color: string;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!interactive}
      className={`text-left rounded-[20px] p-3.5 flex flex-col gap-1 ${interactive ? 'cursor-pointer hover:opacity-95 transition' : 'cursor-default'}`}
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color }}>
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="text-[20px] font-extrabold font-data leading-tight truncate" style={{ color: 'var(--z-text)' }}>
        {value}
      </p>
      <p className="text-[10px] leading-snug" style={{ color: 'var(--z-muted)' }}>{sub}</p>
    </button>
  );
}

function MiniStat({
  icon, label, value, sub, highlight, onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  highlight?: string;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!interactive}
      className={`text-left rounded-2xl p-3 flex flex-col gap-0.5 ${interactive ? 'cursor-pointer hover:opacity-95' : 'cursor-default'}`}
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: highlight || 'var(--z-muted)' }}>
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="text-[15px] font-bold font-data" style={{ color: highlight || 'var(--z-text)' }}>{value}</p>
      <p className="text-[10px] truncate" style={{ color: 'var(--z-muted)' }}>{sub}</p>
    </button>
  );
}

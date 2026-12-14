"use client";
// FlightAnalytics — Pilot analytics dashboard (hours by day/month/year, drone, client, records, weather trends)

import { useState, useEffect, useMemo } from "react";
import { TrendingUp, BarChart2, Wind, Thermometer, Zap, Printer, Share2, Check, Award } from "lucide-react";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { kt, kmhToKt } from '@/lib/units';
import {
  loadCachedSessions,
  fetchSessions,
  type FlightSessionRow,
} from "@/lib/api/sessions";
import { usePilotData } from "@/components/profile/usePilotData";
import { droneLabel } from "@/lib/api/pilot";
import { computeTotals, formatHours, type TotalsRow, type PeriodBucket } from "@/lib/flightTotals";
import { fromFt } from "@/lib/flightForm";
import { printPilotCard, buildPilotShareText } from "@/lib/pilotCardPrint";

// ─── Sparkline ────────────────────────────────────────────────────
function Sparkline({ values, color, height = 40, gradId }: { values: number[]; color: string; height?: number; gradId: string }) {
  if (values.length < 2) return null;
  const W = 120;
  const H = height;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W;
    const y = H - ((v - min) / range) * (H - 6) - 3;
    return `${x},${y}`;
  }).join(' ');

  const areaBottom = `${W},${H} 0,${H}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${H} ${pts} ${areaBottom}`} fill={`url(#${gradId})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {(() => {
        const last = values[values.length - 1];
        const x = W;
        const y = H - ((last - min) / range) * (H - 6) - 3;
        return <circle cx={x} cy={y} r="2.5" fill={color} />;
      })()}
    </svg>
  );
}

// ─── DonutRing ───────────────────────────────────────────────────
function DonutRing({ go, caution, nogo }: { go: number; caution: number; nogo: number }) {
  const total = go + caution + nogo || 1;
  const R = 28;
  const C = 2 * Math.PI * R;

  const goArc      = (go / total) * C;
  const cautionArc = (caution / total) * C;
  const nogoArc    = (nogo / total) * C;

  const segments = [
    { color: 'var(--color-system-green)', dash: goArc, offset: 0 },
    { color: 'var(--color-system-orange)', dash: cautionArc, offset: goArc },
    { color: 'var(--color-system-red)', dash: nogoArc, offset: goArc + cautionArc },
  ];

  return (
    <svg viewBox="0 0 72 72" className="w-16 h-16">
      <circle cx="36" cy="36" r={R} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
      {segments.map((s, i) => (
        <circle
          key={i}
          cx="36" cy="36" r={R}
          fill="none"
          stroke={s.color}
          strokeWidth="8"
          strokeDasharray={`${s.dash} ${C - s.dash}`}
          strokeDashoffset={-s.offset + C * 0.25}
          transform="rotate(-90 36 36)"
          style={{ filter: `drop-shadow(0 0 4px ${s.color}60)` }}
        />
      ))}
      <text x="36" y="40" textAnchor="middle" fontSize="11" fontWeight="800" fill="currentColor" fontFamily="monospace">
        {total}
      </text>
    </svg>
  );
}

// ─── Mini stat card ───────────────────────────────────────────────
function StatCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <div className="rounded-2xl p-3 flex flex-col gap-0.5"
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
      <span className="text-[8px] tracking-tight font-bold" style={{ color: 'var(--z-muted)' }}>{label}</span>
      <span className="text-[18px] font-black font-data leading-none" style={{ color }}>{value}</span>
      {sub && <span className="text-[8px] font-data" style={{ color: 'var(--z-muted)' }}>{sub}</span>}
    </div>
  );
}

function HoursList({ title, rows }: { title: string; rows: TotalsRow[] }) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.seconds), 1);
  return (
    <div className="rounded-2xl p-4 flex flex-col gap-2.5"
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
      <p className="text-[13px] font-semibold" style={{ color: 'var(--z-text)' }}>{title}</p>
      {rows.map((r) => (
        <div key={r.key} className="flex flex-col gap-1">
          <div className="flex justify-between gap-2 text-[13px]">
            <span className="truncate" style={{ color: 'var(--z-text)' }}>{r.label}</span>
            <span className="shrink-0 tabular-nums" style={{ color: 'var(--z-muted)' }}>
              {formatHours(r.seconds)} · {r.flights} {r.flights === 1 ? 'vuelo' : 'vuelos'}
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
            <div className="h-full rounded-full" style={{ width: `${(r.seconds / max) * 100}%`, background: 'var(--z-cyan)' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

type PeriodMode = 'day' | 'month' | 'year';

function PeriodChart({ byDay, byMonth, byYear }: { byDay: PeriodBucket[]; byMonth: PeriodBucket[]; byYear: PeriodBucket[] }) {
  const [mode, setMode] = useState<PeriodMode>('month');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const buckets = mode === 'day' ? byDay : mode === 'month' ? byMonth : byYear;
  const maxSec = Math.max(...buckets.map((b) => b.seconds), 1);
  const picked = buckets.find((b) => b.key === selectedKey) ?? [...buckets].reverse().find((b) => b.flights > 0) ?? buckets[buckets.length - 1];

  return (
    <div className="rounded-2xl p-4 flex flex-col gap-3"
      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold" style={{ color: 'var(--z-text)' }}>Horas por periodo</p>
        <div className="flex p-0.5 rounded-lg" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
          {([['day', 'Día'], ['month', 'Mes'], ['year', 'Año']] as const).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setMode(id); setSelectedKey(null); }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold transition"
              style={{
                background: mode === id ? 'var(--z-cyan)' : 'transparent',
                color: mode === id ? '#ffffff' : 'var(--z-muted)',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive vertical bar chart */}
      <div className="flex items-end gap-1 h-28 pt-2">
        {buckets.map((b) => {
          const isSelected = picked?.key === b.key;
          const pct = b.seconds > 0 ? Math.max(10, Math.round((b.seconds / maxSec) * 100)) : 4;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => setSelectedKey(b.key)}
              className="flex-1 h-full flex flex-col items-center justify-end gap-1 group"
              title={`${b.label}: ${formatHours(b.seconds)} (${b.flights})`}
            >
              <div className="w-full flex-1 flex items-end justify-center">
                <div
                  className="w-full max-w-[22px] rounded-t-md transition-all"
                  style={{
                    height: `${pct}%`,
                    background: b.seconds > 0
                      ? (isSelected ? 'var(--z-cyan)' : 'rgba(10, 132, 255, 0.45)')
                      : 'var(--z-surface)',
                  }}
                />
              </div>
              <span
                className="text-[9px] font-data capitalize truncate max-w-full"
                style={{ color: isSelected ? 'var(--z-text)' : 'var(--z-muted)', fontWeight: isSelected ? 700 : 400 }}
              >
                {b.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="flex items-center justify-between text-[12px] pt-2 border-t" style={{ borderColor: 'var(--z-border)' }}>
          <span className="capitalize font-medium" style={{ color: 'var(--z-text)' }}>{picked.label}</span>
          <span className="font-data" style={{ color: 'var(--z-cyan)' }}>
            {picked.flights > 0
              ? `${formatHours(picked.seconds)} · ${picked.flights} ${picked.flights === 1 ? 'vuelo' : 'vuelos'}`
              : 'Sin vuelos'}
          </span>
        </div>
      )}
    </div>
  );
}

export default function FlightAnalytics() {
  const { t } = useTranslation();
  const [sessions, setSessions] = useState<FlightSessionRow[]>(loadCachedSessions);
  const [copied, setCopied] = useState(false);
  const { drones, profile, documents } = usePilotData();
  const unit = profile?.settings?.altitudeUnit ?? 'ft';

  const totals = useMemo(() => computeTotals(sessions, {
    priorHours: profile?.prior_hours ?? 0,
    droneNames: Object.fromEntries(drones.map((d) => [d.id, droneLabel(d)])),
  }), [sessions, drones, profile?.prior_hours]);

  useEffect(() => {
    fetchSessions().then(({ rows }) => setSessions(rows));
  }, []);

  const licenseDoc = documents.find((d) => d.kind === 'license');
  const cityCountry = [profile?.city, profile?.country].filter(Boolean).join(', ') || null;

  const handleShare = async () => {
    const text = buildPilotShareText(profile?.full_name || 'Piloto', totals);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Resumen de Piloto · Zefyrio', text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* user cancelled share */ }
  };

  const handlePrint = () => {
    printPilotCard({
      pilotName: profile?.full_name || 'Piloto de Dron',
      cityCountry,
      licenseNumber: licenseDoc?.number ?? null,
      unit,
      totals,
    });
  };

  const stats = useMemo(() => {
    if (!sessions.length) return null;

    const go      = sessions.filter(s => s.status === 'GO').length;
    const caution = sessions.filter(s => s.status === 'CAUTION').length;
    const nogo    = sessions.filter(s => s.status === 'NO-GO').length;

    const temps = sessions.map(s => Number(s.conditions.temp)).filter(n => !isNaN(n));
    const winds = sessions.map(s => parseFloat(s.conditions.wind ?? '')).filter(n => !isNaN(n)).map(kmhToKt);
    const kps   = sessions.map(s => Number(s.conditions.kp)).filter(n => !isNaN(n));

    const avgTemp = temps.reduce((a, b) => a + b, 0) / (temps.length || 1);
    const avgWind = winds.reduce((a, b) => a + b, 0) / (winds.length || 1);
    const avgKp   = kps.reduce((a, b) => a + b, 0) / (kps.length || 1);

    const withWx = sessions.filter(s => s.conditions && s.conditions.temp != null);
    const last10 = [...withWx].slice(0, 10).reverse();
    const lastWind = parseFloat(last10[last10.length - 1]?.conditions.wind ?? '');
    const lastWindKt = Number.isFinite(lastWind) ? kt(lastWind) : null;

    return { go, caution, nogo, total: sessions.length, avgTemp, avgWind, avgKp, last10, lastWindKt };
  }, [sessions]);

  if (!stats) {
    return (
      <div className="rounded-2xl p-10 flex flex-col items-center gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        <BarChart2 className="w-8 h-8 opacity-20" style={{ color: 'var(--z-muted)' }} />
        <p className="text-[12px] text-center" style={{ color: 'var(--z-muted)' }}>
          {t('analytics_no_data')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-8 duration-500 pb-10">

      {/* Header + Share / Print actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
          <span className="text-[11px] tracking-[0.14em] font-bold uppercase" style={{ color: 'var(--z-text)' }}>
            {t('analytics_title')}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-medium"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--color-system-green)' }} /> : <Share2 className="w-3.5 h-3.5" />}
            {copied ? 'Copiado' : 'Compartir'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-medium"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-cyan)' }}
          >
            <Printer className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Flight hours hero */}
      <div className="rounded-2xl p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>Horas totales</p>
            <p className="text-[26px] font-bold leading-tight tabular-nums" style={{ color: 'var(--z-text)' }}>
              {formatHours(totals.seconds + totals.priorHours * 3600)}
            </p>
            {totals.priorHours > 0 && (
              <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>
                {formatHours(totals.seconds)} en la app + {totals.priorHours} h previas
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-[12px]">
              <span style={{ color: 'var(--z-muted)' }}>Este mes</span>
              <span className="font-semibold tabular-nums" style={{ color: 'var(--z-text)' }}>{formatHours(totals.thisMonthSeconds)}</span>
            </div>
            <div className="flex justify-between text-[12px]">
              <span style={{ color: 'var(--z-muted)' }}>Este año</span>
              <span className="font-semibold tabular-nums" style={{ color: 'var(--z-text)' }}>{formatHours(totals.thisYearSeconds)}</span>
            </div>
            <div className="flex justify-between text-[12px]">
              <span style={{ color: 'var(--z-muted)' }}>Últimos 30 d</span>
              <span className="font-semibold tabular-nums" style={{ color: 'var(--z-cyan)' }}>{formatHours(totals.last30Seconds)}</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'Vuelos', value: totals.flights },
            { label: 'Lugares', value: totals.places },
            { label: 'Baterías', value: totals.totalBatteries },
            { label: 'Incidentes', value: totals.incidents },
          ].map((x) => (
            <div key={x.label} className="rounded-xl p-2 text-center" style={{ background: 'var(--z-surface)' }}>
              <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>{x.label}</span>
              <span className="text-[16px] font-bold tabular-nums" style={{ color: 'var(--z-text)' }}>{x.value}</span>
            </div>
          ))}
        </div>
        {totals.quickRecords > 0 && (
          <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
            {totals.quickRecords} {totals.quickRecords === 1 ? 'registro rápido' : 'registros rápidos'} sin hora de fin no suman horas.
          </p>
        )}
      </div>

      {/* Day / Month / Year bar chart */}
      <PeriodChart byDay={totals.byDay} byMonth={totals.byMonth} byYear={totals.byYear} />

      {/* Pilot records */}
      <div className="rounded-2xl p-4 flex flex-col gap-2.5"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        <div className="flex items-center gap-1.5">
          <Award className="w-4 h-4" style={{ color: '#fbbf24' }} />
          <p className="text-[13px] font-semibold" style={{ color: 'var(--z-text)' }}>Récords del piloto</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>Vuelo más largo</span>
            <span className="text-[14px] font-bold tabular-nums" style={{ color: 'var(--z-text)' }}>
              {totals.longestFlightSeconds > 0 ? formatHours(totals.longestFlightSeconds) : '—'}
            </span>
          </div>
          <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>Altura máx.</span>
            <span className="text-[14px] font-bold tabular-nums" style={{ color: 'var(--z-text)' }}>
              {totals.maxAltitudeFt != null ? `${fromFt(totals.maxAltitudeFt, unit)} ${unit}` : '—'}
            </span>
          </div>
          <div className="rounded-xl p-2.5 text-center" style={{ background: 'var(--z-surface)' }}>
            <span className="text-[10px] block" style={{ color: 'var(--z-muted)' }}>Días volados</span>
            <span className="text-[14px] font-bold tabular-nums" style={{ color: 'var(--z-text)' }}>
              {totals.activeDays}
            </span>
          </div>
        </div>
      </div>

      <HoursList title="Horas por dron" rows={totals.byDrone} />
      <HoursList title="Horas por cliente o trabajo" rows={totals.byClient} />
      <HoursList title="Horas por piloto" rows={totals.byPilot} />

      {/* Status Overview Row */}
      <div className="rounded-2xl p-4 flex items-center gap-4"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        <DonutRing go={stats.go} caution={stats.caution} nogo={stats.nogo} />
        <div className="flex flex-col gap-1.5 flex-1">
          <span className="text-[9px] tracking-tight font-bold"
            style={{ color: 'var(--z-muted)' }}>{t('analytics_status_breakdown')}</span>
          {[
            { label: 'Se podía volar', count: stats.go, color: 'var(--color-system-green)' },
            { label: 'Precaución', count: stats.caution, color: 'var(--color-system-orange)' },
            { label: 'No volar', count: stats.nogo, color: 'var(--color-system-red)' },
          ].map(s => (
            <div key={s.label} className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ background: s.color, boxShadow: `0 0 5px ${s.color}60` }} />
              <div className="flex-1 h-1.5 rounded-full overflow-hidden"
                style={{ background: 'var(--z-surface)' }}>
                <div className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${(s.count / stats.total) * 100}%`,
                    background: s.color,
                    boxShadow: `0 0 6px ${s.color}`,
                  }} />
              </div>
              <span className="text-[9px] font-black font-data w-5 text-right"
                style={{ color: s.color }}>{s.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Average Stats Grid */}
      <div className="grid grid-cols-3 gap-2">
        <StatCard label={t('weather_temp')} value={`${stats.avgTemp.toFixed(1)}°`} sub="promedio" color="var(--z-cyan)" />
        <StatCard label={t('wind_surface')} value={`${stats.avgWind.toFixed(0)}`} sub="kt promedio" color="var(--color-system-orange)" />
        <StatCard label="Kp promedio" value={stats.avgKp.toFixed(1)} sub="geomagnético" color="#a78bfa" />
      </div>

      {/* Sparkline — Temperature Trend */}
      {stats.last10.length >= 2 && (
        <div className="rounded-2xl p-4"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <div className="flex items-center gap-2 mb-3">
            <Thermometer className="w-3 h-3" style={{ color: 'var(--z-cyan)' }} />
            <span className="text-[9px] tracking-tight font-bold" style={{ color: 'var(--z-muted)' }}>
              {t('analytics_temp_trend')}
            </span>
            <span className="ml-auto text-[9px] font-black font-data" style={{ color: 'var(--z-cyan)' }}>
              {stats.last10[stats.last10.length - 1]?.conditions.temp ?? '—'}°C
            </span>
          </div>
          <Sparkline values={stats.last10.map(s => Number(s.conditions.temp) || 0)} color="var(--z-cyan)" gradId="spark-temp" />
        </div>
      )}

      {/* Sparkline — Wind Trend */}
      {stats.last10.length >= 2 && (
        <div className="rounded-2xl p-4 border flex flex-col items-center justify-center"
          style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}>
          <Wind className="w-6 h-6 mb-2" style={{ color: 'var(--color-system-orange)' }} />
          <span className="text-[11px] font-bold tracking-widest uppercase mb-1" style={{ color: 'var(--z-muted)' }}>{t('analytics_wind_trend')}</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-[28px] font-semibold tracking-tighter leading-none" style={{ color: 'var(--z-text)' }}>
              {stats.lastWindKt ?? '—'} <span className="text-[14px]">kt</span>
            </span>
          </div>
          <Sparkline values={stats.last10.map(s => parseFloat(s.conditions.wind ?? '0') || 0)} color="var(--color-system-orange)" gradId="spark-wind" />
        </div>
      )}

      {/* Sparkline — Kp Trend */}
      {stats.last10.length >= 2 && (
        <div className="rounded-2xl p-4"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <div className="flex items-center gap-2 mb-3">
            <Zap className="w-3 h-3" style={{ color: '#a78bfa' }} />
            <span className="text-[9px] tracking-tight font-bold" style={{ color: 'var(--z-muted)' }}>
              {t('analytics_kp_trend')}
            </span>
            <span className="ml-auto text-[9px] font-black font-data" style={{ color: '#a78bfa' }}>
              Kp {stats.last10[stats.last10.length - 1]?.conditions.kp?.toFixed(1) || '—'}
            </span>
          </div>
          <Sparkline values={stats.last10.map(s => Number(s.conditions.kp) || 0)} color="#a78bfa" gradId="spark-kp" />
        </div>
      )}
    </div>
  );
}

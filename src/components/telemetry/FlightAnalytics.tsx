"use client";
// FlightAnalytics — Apple-style compact card dashboard for personal pilot analytics.
// Shows accumulated pilot hours, milestone progress, period chart, 2x2 KPI cards,
// drone & client breakdowns, and weather averages (no "Horas por piloto").

import { useState, useEffect, useMemo } from "react";
import {
  TrendingUp, Printer, Share2, Award, Clock, MapPin, BatteryCharging,
  Wind, Thermometer, Zap,
} from "lucide-react";
import DroneIcon from "@/components/ui/DroneIcon";
import { kmhToKt } from '@/lib/units';
import { loadCachedSessions, fetchSessions, type FlightSessionRow } from "@/lib/api/sessions";
import { usePilotData, usePilotSettings } from "@/components/profile/usePilotData";
import { computeMonthlyIncome, formatMoney, type QuoteCurrency } from "@/lib/quotes";
import { droneLabel } from "@/lib/api/pilot";
import { computeTotals, formatHours, type TotalsRow, type PeriodBucket } from "@/lib/flightTotals";
import { fromFt } from "@/lib/flightForm";
import { printPilotCard, buildPilotShareText } from "@/lib/pilotCardPrint";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { shareText } from '@/lib/shareText';
import { toast } from '@/lib/toast';

const MILESTONES_H = [5, 10, 25, 50, 100, 250, 500, 1000];

function nextMilestone(hours: number): number {
  return MILESTONES_H.find((m) => m > hours) ?? Math.ceil((hours + 100) / 100) * 100;
}

function DonutRing({ go, caution, nogo }: { go: number; caution: number; nogo: number }) {
  const sum = go + caution + nogo;
  const total = sum || 1;
  const R = 24;
  const C = 2 * Math.PI * R;
  const goArc = (go / total) * C;
  const cautionArc = (caution / total) * C;
  const nogoArc = (nogo / total) * C;

  const segments = sum > 0 ? [
    { color: 'var(--color-system-green)', dash: goArc, offset: 0 },
    { color: 'var(--color-system-orange)', dash: cautionArc, offset: goArc },
    { color: 'var(--color-system-red)', dash: nogoArc, offset: goArc + cautionArc },
  ] : [];

  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0">
      <circle cx="32" cy="32" r={R} fill="none" stroke="var(--z-surface)" strokeWidth="7" />
      {segments.map((s, i) => (
        <circle
          key={i}
          cx="32" cy="32" r={R}
          fill="none"
          stroke={s.color}
          strokeWidth="7"
          strokeDasharray={`${s.dash} ${C - s.dash}`}
          strokeDashoffset={-s.offset + C * 0.25}
          transform="rotate(-90 32 32)"
        />
      ))}
      <text x="32" y="36" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor" fontFamily="monospace">
        {sum}
      </text>
    </svg>
  );
}

function HoursList({ title, rows }: { title: string; rows: TotalsRow[] }) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.seconds), 1);
  return (
    <div className="rounded-[22px] p-4 flex flex-col gap-2.5" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
      <p className="text-[13px] font-bold" style={{ color: 'var(--z-text)' }}>{title}</p>
      {rows.slice(0, 5).map((r) => (
        <div key={r.key} className="flex flex-col gap-1">
          <div className="flex justify-between gap-2 text-[12px]">
            <span className="truncate font-medium" style={{ color: 'var(--z-text)' }}>{r.label}</span>
            <span className="shrink-0 tabular-nums font-data" style={{ color: 'var(--z-muted)' }}>
              {formatHours(r.seconds)} · {r.flights}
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
  const { tr, locale } = useTranslation();
  const [mode, setMode] = useState<PeriodMode>('month');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const buckets = mode === 'day' ? byDay : mode === 'month' ? byMonth : byYear;
  const maxSec = Math.max(...buckets.map((b) => b.seconds), 1);
  const picked = buckets.find((b) => b.key === selectedKey) ?? [...buckets].reverse().find((b) => b.flights > 0) ?? buckets[buckets.length - 1];

  return (
    <div className="rounded-[22px] p-4 flex flex-col gap-3" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-bold" style={{ color: 'var(--z-text)' }}>{tr('Evolución de horas', 'Hours trend', 'Evolução de horas')}</p>
        <div className="flex p-0.5 rounded-xl" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
          {([['day', tr('Día', 'Day', 'Dia')], ['month', tr('Mes', 'Month', 'Mês')], ['year', tr('Año', 'Year', 'Ano')]] as const).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setMode(id); setSelectedKey(null); }}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition"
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

      <div className="flex items-end gap-1 h-24 pt-2">
        {buckets.map((b) => {
          const isSelected = picked?.key === b.key;
          const pct = b.seconds > 0 ? Math.max(12, Math.round((b.seconds / maxSec) * 100)) : 5;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => setSelectedKey(b.key)}
              className="flex-1 h-full flex flex-col items-center justify-end gap-1"
              title={`${b.label}: ${formatHours(b.seconds)} (${b.flights})`}
            >
              <div className="w-full flex-1 flex items-end justify-center">
                <div
                  className="w-full max-w-[20px] rounded-t-md transition-all"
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
          <span className="inline-block first-letter:uppercase font-medium" style={{ color: 'var(--z-text)' }}>{picked.label}</span>
          <span className="font-data font-semibold" style={{ color: 'var(--z-cyan)' }}>
            {picked.flights > 0
              ? `${formatHours(picked.seconds)} · ${picked.flights} ${picked.flights === 1 ? tr('vuelo', 'flight', 'voo') : tr('vuelos', 'flights', 'voos')}`
              : tr('Sin vuelos', 'No flights', 'Sem voos')}
          </span>
        </div>
      )}
    </div>
  );
}

export default function FlightAnalytics() {
  const { tr, locale } = useTranslation();
  const [sessions, setSessions] = useState<FlightSessionRow[]>(loadCachedSessions);
  const { drones, profile, documents } = usePilotData();
  const pilotSettings = usePilotSettings();
  const income = useMemo(() => computeMonthlyIncome(pilotSettings.quotes ?? []), [pilotSettings.quotes]);
  const paidMonthEntries = Object.entries(income.monthPaidByCurrency) as Array<[QuoteCurrency, number]>;
  const pendingMonthEntries = Object.entries(income.monthPendingByCurrency) as Array<[QuoteCurrency, number]>;
  const unit = profile?.settings?.altitudeUnit ?? 'ft';

  const totals = useMemo(() => computeTotals(sessions, {
    priorHours: profile?.prior_hours ?? 0,
    droneNames: Object.fromEntries(drones.map((d) => [d.id, droneLabel(d)])),
    locale,
  }), [sessions, drones, profile?.prior_hours, locale]);

  useEffect(() => {
    fetchSessions().then(({ rows }) => setSessions(rows));
  }, []);

  const licenseDoc = documents.find((d) => d.kind === 'license');
  const cityCountry = [profile?.city, profile?.country].filter(Boolean).join(', ') || null;

  const handleShare = async () => {
    const text = buildPilotShareText(profile?.full_name || tr('Piloto', 'Pilot', 'Piloto'), totals, locale);
    const how = await shareText(tr('Resumen de vuelos con dron · Zefyrio', 'Drone flight summary · Zefyrio', 'Resumo de voos com drone · Zefyrio'), text);
    if (how === 'cancelled') return;
    if (how === 'failed') { toast(tr('Este navegador no permite compartir ni copiar. Usa el botón PDF.', 'This browser cannot share or copy. Use the PDF button.', 'Este navegador não permite compartilhar nem copiar. Use o botão PDF.'), 'error'); return; }
    toast(how === 'shared' ? tr('Compartido.', 'Shared.', 'Compartilhado.') : tr('Resumen copiado: pégalo donde quieras.', 'Summary copied: paste it anywhere.', 'Resumo copiado: cole onde quiser.'));
  };

  const handlePrint = () => {
    printPilotCard({
      pilotName: profile?.full_name || tr('Piloto de Dron', 'Drone Pilot', 'Piloto de Drone'),
      cityCountry,
      licenseNumber: licenseDoc?.number ?? null,
      unit,
      totals,
      locale,
    });
  };

  const stats = useMemo(() => {
    const go = sessions.filter((s) => s.status === 'GO').length;
    const caution = sessions.filter((s) => s.status === 'CAUTION').length;
    const nogo = sessions.filter((s) => s.status === 'NO-GO').length;

    const temps = sessions.map((s) => Number(s.conditions?.temp)).filter((n) => Number.isFinite(n));
    const winds = sessions.map((s) => parseFloat(s.conditions?.wind ?? '')).filter((n) => Number.isFinite(n)).map(kmhToKt);
    const kps = sessions.map((s) => Number(s.conditions?.kp)).filter((n) => Number.isFinite(n));

    const avgTemp = temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null;
    const avgWind = winds.length ? winds.reduce((a, b) => a + b, 0) / winds.length : null;
    const avgKp = kps.length ? kps.reduce((a, b) => a + b, 0) / kps.length : null;
    const totalPhotos = sessions.reduce((acc, s) => acc + (s.conditions?.mission?.photosCount ?? 0), 0);

    return { go, caution, nogo, avgTemp, avgWind, avgKp, totalPhotos };
  }, [sessions]);

  const totalSecondsAll = totals.seconds + totals.priorHours * 3600;
  const totalHoursNum = totalSecondsAll / 3600;
  const milestoneH = nextMilestone(totalHoursNum);
  const milestonePct = Math.min(100, Math.round((totalHoursNum / milestoneH) * 100));
  const avgFlightSec = totals.flights > 0 ? Math.round(totals.seconds / totals.flights) : 0;

  return (
    <div className="flex flex-col gap-3 animate-in fade-in duration-300 pb-6">
      {/* Header + Share / PDF */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
          <span className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
            {tr('Analítica de vuelo', 'Flight analytics', 'Análise de voo')}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          >
            <Share2 className="w-3.5 h-3.5" />
            {tr('Compartir', 'Share', 'Compartilhar')}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-cyan)' }}
          >
            <Printer className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Hero: Horas acumuladas del piloto (#36) */}
      <section
        className="rounded-[24px] p-4 flex flex-col gap-3"
        style={{
          background: 'linear-gradient(155deg, rgba(0,122,255,0.16) 0%, var(--z-card) 72%)',
          border: '1px solid var(--z-border)',
          boxShadow: 'var(--z-shadow)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
              {tr('Horas acumuladas del piloto', 'Accumulated Pilot Hours', 'Horas acumuladas do piloto')}
            </p>
            <p className="text-[36px] font-bold leading-none tabular-nums tracking-tight mt-1" style={{ color: 'var(--z-text)' }}>
              {formatHours(totalSecondsAll)}
            </p>
            {totals.priorHours > 0 && (
              <p className="text-[11px] mt-1" style={{ color: 'var(--z-muted)' }}>
                {formatHours(totals.seconds)} {tr('en Zefyrio', 'in Zefyrio', 'no Zefyrio')} + {totals.priorHours} h {tr('previas anotadas en tu perfil (no están en la lista)', 'prior, entered in your profile (not in the list)', 'anteriores, anotadas no seu perfil (não estão na lista)')}
              </p>
            )}
          </div>
          <div className="text-right flex flex-col gap-1 text-[11px]">
            <div>
              <span style={{ color: 'var(--z-muted)' }}>{tr('Este mes:', 'This month:', 'Este mês:')} </span>
              <span className="font-bold font-data" style={{ color: 'var(--z-text)' }}>{formatHours(totals.thisMonthSeconds)}</span>
            </div>
            <div>
              <span style={{ color: 'var(--z-muted)' }}>{tr('Este año:', 'This year:', 'Este ano:')} </span>
              <span className="font-bold font-data" style={{ color: 'var(--z-text)' }}>{formatHours(totals.thisYearSeconds)}</span>
            </div>
            <div>
              <span style={{ color: 'var(--z-muted)' }}>{tr('Promedio:', 'Average:', 'Média:')} </span>
              <span className="font-bold font-data" style={{ color: 'var(--z-cyan)' }}>{avgFlightSec ? formatHours(avgFlightSec) : '—'}</span>
            </div>
          </div>
        </div>

        {/* Personal milestone progress */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px]" style={{ color: 'var(--z-muted)' }}>
            <span>{tr('Siguiente hito personal:', 'Next personal milestone:', 'Próximo marco pessoal:')} {milestoneH} h</span>
            <span className="font-data font-semibold" style={{ color: 'var(--z-cyan)' }}>{milestonePct}%</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--z-surface)' }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(4, milestonePct)}%`, background: 'var(--z-cyan)' }} />
          </div>
        </div>
      </section>

      {/* 2x2 Compact Apple KPI Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[22px] p-3.5 flex flex-col justify-between gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <div className="flex items-center gap-1.5">
            <DroneIcon className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Operaciones', 'Operations', 'Operações')}</span>
          </div>
          <div>
            <p className="text-[28px] font-bold leading-none tabular-nums" style={{ color: 'var(--z-text)' }}>{totals.flights}</p>
            <p className="text-[11px] mt-1" style={{ color: 'var(--z-muted)' }}>
              {tr('vuelos en Zefyrio', 'flights in Zefyrio', 'voos no Zefyrio')} · {totals.activeDays} {totals.activeDays === 1 ? tr('día activo', 'active day', 'dia ativo') : tr('días activos', 'active days', 'dias ativos')}
            </p>
          </div>
        </div>

        <div className="rounded-[22px] p-3.5 flex flex-col justify-between gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4" style={{ color: 'var(--color-system-green)' }} />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Territorio', 'Territory', 'Território')}</span>
          </div>
          <div>
            <p className="text-[28px] font-bold leading-none tabular-nums" style={{ color: 'var(--z-text)' }}>{totals.places}</p>
            <p className="text-[11px] mt-1" style={{ color: 'var(--z-muted)' }}>
              {totals.places === 1 ? tr('lugar volado', 'place flown', 'local voado') : tr('lugares volados', 'places flown', 'locais voados')}
            </p>
          </div>
        </div>

        <div className="rounded-[22px] p-3.5 flex flex-col justify-between gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <div className="flex items-center gap-1.5">
            <Award className="w-4 h-4" style={{ color: '#f59e0b' }} />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Récords', 'Records', 'Recordes')}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <p className="text-[16px] font-bold leading-tight tabular-nums" style={{ color: 'var(--z-text)' }}>
              {totals.longestFlightSeconds > 0 ? formatHours(totals.longestFlightSeconds) : '—'}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
              {tr('vuelo máx.', 'longest flight', 'voo máx.')} · alt. {totals.maxAltitudeFt != null ? `${fromFt(totals.maxAltitudeFt, unit)} ${unit}` : '—'}
            </p>
          </div>
        </div>

        <div className="rounded-[22px] p-3.5 flex flex-col justify-between gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <div className="flex items-center gap-1.5">
            <BatteryCharging className="w-4 h-4" style={{ color: '#a855f7' }} />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Baterías y fotos', 'Batteries & photos', 'Baterias e fotos')}</span>
          </div>
          <div>
            <p className="text-[24px] font-bold leading-none tabular-nums" style={{ color: 'var(--z-text)' }}>
              {totals.totalBatteries}
            </p>
            <p className="text-[11px] mt-1" style={{ color: 'var(--z-muted)' }}>
              {tr('ciclos', 'cycles', 'ciclos')} · {stats.totalPhotos} {tr('fotos', 'photos', 'fotos')} · {totals.incidents} inc.
            </p>
          </div>
        </div>
      </div>

      {/* Period Bar Chart */}
      <PeriodChart byDay={totals.byDay} byMonth={totals.byMonth} byYear={totals.byYear} />

      {/* Safety / Status card + Weather Averages */}
      <div className="grid grid-cols-1 gap-3">
        <div className="rounded-[22px] p-4 flex items-center gap-4" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
          <DonutRing go={stats.go} caution={stats.caution} nogo={stats.nogo} />
          <div className="flex-1 flex flex-col gap-1.5">
            <p className="text-[12px] font-bold" style={{ color: 'var(--z-text)' }}>{tr('Condiciones al volar', 'Flight conditions', 'Condições ao voar')}</p>
            {[
              { label: tr('Óptimo', 'Optimal', 'Ótimo'), count: stats.go, color: 'var(--color-system-green)' },
              { label: tr('Precaución', 'Caution', 'Atenção'), count: stats.caution, color: 'var(--color-system-orange)' },
              { label: tr('No volar', 'No-Fly', 'Não voar'), count: stats.nogo, color: 'var(--color-system-red)' },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-2 text-[11px]">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />
                <span className="flex-1" style={{ color: 'var(--z-muted)' }}>{s.label}</span>
                <span className="font-bold font-data" style={{ color: s.color }}>{s.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[20px] p-3 text-center" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
            <Thermometer className="w-4 h-4 mx-auto mb-1" style={{ color: 'var(--z-cyan)' }} />
            <p className="text-[16px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
              {stats.avgTemp !== null ? `${stats.avgTemp.toFixed(0)}°` : '—'}
            </p>
            <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>{tr('Temp. prom.', 'Avg. temp.', 'Temp. méd.')}</p>
          </div>
          <div className="rounded-[20px] p-3 text-center" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
            <Wind className="w-4 h-4 mx-auto mb-1" style={{ color: 'var(--color-system-orange)' }} />
            <p className="text-[16px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
              {stats.avgWind !== null ? `${stats.avgWind.toFixed(0)} kt` : '—'}
            </p>
            <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>{tr('Viento prom.', 'Avg. wind', 'Vento méd.')}</p>
          </div>
          <div className="rounded-[20px] p-3 text-center" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
            <Zap className="w-4 h-4 mx-auto mb-1" style={{ color: '#a855f7' }} />
            <p className="text-[16px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
              {stats.avgKp !== null ? stats.avgKp.toFixed(1) : '—'}
            </p>
            <p className="text-[10px]" style={{ color: 'var(--z-muted)' }}>{tr('Kp prom.', 'Avg. Kp', 'Kp méd.')}</p>
          </div>
        </div>
      </div>

      {/* Drone & Client breakdowns (no "Horas por piloto") */}
      <HoursList title={tr('Horas por dron', 'Hours by drone', 'Horas por drone')} rows={totals.byDrone} />
      <HoursList title={tr('Horas por cliente o misión', 'Hours by client or mission', 'Horas por cliente ou missão')} rows={totals.byClient} />

      {/* Monthly income card from Cotizador */}
      {income.totalQuotes > 0 && (
        <div className="rounded-[22px] p-4 flex flex-col gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-bold" style={{ color: 'var(--z-text)' }}>{tr('Ingresos del mes (Cotizador)', 'Monthly income (Quotes)', 'Receita do mês (Orçamentos)')}</p>
            <span className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>{income.totalPaidCount} {tr('pagadas', 'paid', 'pagas')}</span>
          </div>
          <p className="text-[20px] font-extrabold font-data" style={{ color: 'var(--color-system-green)' }}>
            {paidMonthEntries.length > 0
              ? paidMonthEntries.map(([cur, amt]) => formatMoney(amt, cur)).join(' · ')
              : tr('Sin cobros este mes', 'No payments this month', 'Sem recebimentos neste mês')}
          </p>
          {pendingMonthEntries.length > 0 && (
            <p className="text-[11px]" style={{ color: 'var(--color-system-orange)' }}>
              {tr('En curso / por cobrar:', 'In progress / pending:', 'Em andamento / a receber:')} <b className="font-data">{pendingMonthEntries.map(([cur, amt]) => formatMoney(amt, cur)).join(' · ')}</b>
            </p>
          )}
        </div>
      )}

      {totals.flights === 0 && (
        <div className="rounded-[20px] p-3.5 flex items-center gap-2.5 text-[12px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
          {tr('Registra tu primer vuelo en la pestaña Vuelos para llenar tus gráficas, récords y promedio de condiciones.', 'Log your first flight in Flights to populate charts, records and average conditions.', 'Registre seu primeiro voo em Voos para preencher gráficos, recordes e condições médias.')}
        </div>
      )}
    </div>
  );
}

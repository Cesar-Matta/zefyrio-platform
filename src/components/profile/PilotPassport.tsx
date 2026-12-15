"use client";
// PilotPassport — Gamified Pilot Passport with 10 progressive ranks (Cadete -> Veterano III -> Leyenda),
// XP progress bar, 18 categorized achievements, and 9:16 shareable/printable card.

import { useMemo, useState } from 'react';
import { Award, MapPin, Share2, Printer, Check, Lock, Sparkles, Trophy, Flame } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { usePilotData } from './usePilotData';
import { loadCachedSessions } from '@/lib/api/sessions';
import {
  computePassport, buildPassportShareText, PILOT_RANKS, BADGE_CATEGORY_LABEL,
  type BadgeCategory,
} from '@/lib/passport';
import { formatHours } from '@/lib/flightTotals';
import { printReportHtml } from '@/lib/printHtml';
import { useTranslation } from '@/lib/i18n/useTranslation';

const CATEGORIES: BadgeCategory[] = ['vuelos', 'horas', 'exploracion', 'maestria'];

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

export default function PilotPassport() {
  const { tr, locale } = useTranslation();
  const { profile } = usePilotData();
  const [copied, setCopied] = useState(false);
  const [showRanks, setShowRanks] = useState(false);

  const stats = useMemo(
    () => computePassport(loadCachedSessions(), profile?.prior_hours ?? 0),
    [profile?.prior_hours],
  );

  const pilotName = profile?.full_name?.trim() || 'Piloto RPAS';

  const handleShare = async () => {
    const text = buildPassportShareText(pilotName, stats);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `Pasaporte de Piloto · ${pilotName}`, text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handlePrint = () => {
    const unlockedHtml = stats.badges
      .filter((b) => b.unlocked)
      .map((b) => `<span style="display:inline-block;padding:6px 10px;border-radius:999px;background:#EFF6FF;color:#0A84FF;font-size:11px;font-weight:700;margin:3px;">🏅 ${esc(b.title)}</span>`)
      .join('');
    const placesHtml = stats.places.length
      ? stats.places.slice(0, 18).map((p) => `<span style="display:inline-block;padding:4px 9px;border-radius:999px;background:#F3F4F6;color:#374151;font-size:11px;margin:2px;">📍 ${esc(p)}</span>`).join('')
      : `<span style="color:#6B7280;font-size:12px;">${tr('Aún sin ubicaciones registradas.', 'No locations logged yet.', 'Nenhuma localização registrada ainda.')}</span>`;

    void printReportHtml({
      title: `Pasaporte_Piloto_${pilotName.replace(/\s+/g, '_')}`,
      pageCss: '@page { size: A4; margin: 14mm; }',
      scopedCss: '',
      bodyHtml: `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:460px;margin:20px auto;border-radius:24px;border:1px solid #E5E7EB;overflow:hidden;color:#111827;">
        <div style="background:linear-gradient(135deg,#0B1324 0%,#12284C 60%,#0A84FF 100%);color:#fff;padding:24px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;">${tr('Pasaporte de Piloto RPAS', 'RPAS Pilot Passport', 'Passaporte de Piloto RPAS')}</span>
            <span style="font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.18);">${esc(stats.rank.badgeText)}</span>
          </div>
          <div style="font-size:24px;font-weight:800;margin-bottom:2px;">${esc(pilotName)}</div>
          <div style="font-size:13px;font-weight:700;color:#93C5FD;margin-bottom:4px;">${esc(stats.rank.title)} · ${stats.xp.toLocaleString(locale)} XP</div>
          <div style="font-size:12px;opacity:0.8;">${esc([profile?.city, profile?.country].filter(Boolean).join(', ') || tr('Operador de drones · Zefyrio', 'Drone operator · Zefyrio', 'Operador de drones · Zefyrio'))}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:18px;">
            <div style="background:rgba(255,255,255,0.12);border-radius:14px;padding:10px;">
              <div style="font-size:18px;font-weight:800;">${esc(formatHours(stats.totalSeconds))}</div>
              <div style="font-size:10px;opacity:0.8;">${tr('Horas', 'Hours', 'Horas')}</div>
            </div>
            <div style="background:rgba(255,255,255,0.12);border-radius:14px;padding:10px;">
              <div style="font-size:18px;font-weight:800;">${stats.totalFlights}</div>
              <div style="font-size:10px;opacity:0.8;">${tr('Vuelos', 'Flights', 'Voos')}</div>
            </div>
            <div style="background:rgba(255,255,255,0.12);border-radius:14px;padding:10px;">
              <div style="font-size:18px;font-weight:800;">${stats.places.length}</div>
              <div style="font-size:10px;opacity:0.8;">${tr('Lugares', 'Places', 'Locais')}</div>
            </div>
          </div>
        </div>
        <div style="padding:20px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6B7280;margin-bottom:8px;">${tr('Hitos desbloqueados', 'Unlocked milestones', 'Marcos desbloqueados')} (${stats.unlockedCount}/${stats.badges.length})</div>
          <div style="margin-bottom:16px;">${unlockedHtml || `<span style="color:#6B7280;font-size:12px;">${tr('Registra vuelos para desbloquear hitos.', 'Log flights to unlock milestones.', 'Registre voos para desbloquear marcos.')}</span>`}</div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6B7280;margin-bottom:8px;">${tr('Lugares volados', 'Places flown', 'Locais voados')}</div>
          <div>${placesHtml}</div>
        </div>
      </div>
    `,
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Gamified Hero Passport Card with Rank & XP bar */}
      <div
        className="rounded-[28px] p-5 text-white flex flex-col gap-4 relative overflow-hidden"
        style={{
          background: 'linear-gradient(145deg, #091326 0%, #102A4F 55%, #0A84FF 100%)',
          boxShadow: '0 18px 40px rgba(10, 132, 255, 0.25)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <DroneIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/75">{tr('Pasaporte de Piloto', 'Pilot Passport', 'Passaporte de Piloto')}</p>
              <p className="text-[12px] font-bold" style={{ color: stats.rank.accent }}>
                {stats.rank.title}
              </p>
            </div>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide"
            style={{ background: `${stats.rank.accent}33`, color: '#ffffff', border: `1px solid ${stats.rank.accent}` }}
          >
            {stats.rank.badgeText}
          </span>
        </div>

        <div>
          <h3 className="text-[24px] font-extrabold tracking-tight leading-tight">{pilotName}</h3>
          <p className="text-[12px] text-white/75 mt-0.5">
            {[profile?.city, profile?.country].filter(Boolean).join(', ') || tr('Bitácora verificada en Zefyrio', 'Verified Zefyrio Logbook', 'Diário verificado no Zefyrio')}
          </p>
        </div>

        {/* XP progress bar to next Rank */}
        <div className="rounded-2xl p-3 bg-white/10 backdrop-blur-sm flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" style={{ color: stats.rank.accent }} />
              {stats.xp.toLocaleString('es')} XP
            </span>
            <span className="text-white/80">
              {stats.nextRank
                ? `${tr('Siguiente:', 'Next:', 'Próximo:')} ${stats.nextRank.title} (-${stats.xpToNext.toLocaleString('es')} XP)`
                : tr('¡Rango máximo alcanzado!', 'Max rank reached!', 'Patente máxima alcançada!')}
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden bg-white/15">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${Math.max(6, stats.rankProgressPct)}%`, background: stats.rank.accent }}
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <div className="rounded-2xl p-2.5 bg-white/12 text-center">
            <p className="text-[15px] font-extrabold font-data leading-tight">{formatHours(stats.totalSeconds)}</p>
            <p className="text-[9px] text-white/75 mt-0.5">{tr('Horas', 'Hours', 'Horas')}</p>
          </div>
          <div className="rounded-2xl p-2.5 bg-white/12 text-center">
            <p className="text-[15px] font-extrabold font-data leading-tight">{stats.totalFlights}</p>
            <p className="text-[9px] text-white/75 mt-0.5">{tr('Vuelos', 'Flights', 'Voos')}</p>
          </div>
          <div className="rounded-2xl p-2.5 bg-white/12 text-center">
            <p className="text-[15px] font-extrabold font-data leading-tight">{stats.places.length}</p>
            <p className="text-[9px] text-white/75 mt-0.5">{tr('Lugares', 'Places', 'Locais')}</p>
          </div>
          <div className="rounded-2xl p-2.5 bg-white/12 text-center">
            <p className="text-[15px] font-extrabold font-data leading-tight">{stats.activeDays}</p>
            <p className="text-[9px] text-white/75 mt-0.5">{tr('Días', 'Days', 'Dias')}</p>
          </div>
        </div>

        <div className="flex gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleShare}
            className="flex-1 h-10 rounded-xl text-[12px] font-bold bg-white text-[#0B1324] flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
            {copied ? 'Copiado para compartir' : 'Compartir tarjeta'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 h-10 rounded-xl text-[12px] font-bold bg-white/15 text-white flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
          >
            <Printer className="w-4 h-4" /> PDF
          </button>
        </div>
      </div>

      {/* Career Ranks Ladder (collapsible) */}
      <section
        className="rounded-[22px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
      >
        <button
          type="button"
          onClick={() => setShowRanks((v) => !v)}
          className="flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4" style={{ color: stats.rank.accent }} />
            <div>
              <p className="text-[13px] font-bold" style={{ color: 'var(--z-text)' }}>
                Carrera de piloto ({stats.rank.level} / {PILOT_RANKS.length})
              </p>
              <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                Gana XP con cada vuelo, hora, lugar nuevo y checklist completo
              </p>
            </div>
          </div>
          <span className="text-[12px] font-semibold shrink-0" style={{ color: 'var(--z-cyan)' }}>
            {showRanks ? 'Ocultar' : 'Ver rangos'}
          </span>
        </button>

        {showRanks && (
          <div className="flex flex-col gap-1.5 pt-1">
            {PILOT_RANKS.map((r) => {
              const reached = stats.xp >= r.minXp;
              const isCurrent = r.level === stats.rank.level;
              return (
                <div
                  key={r.level}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[12px]"
                  style={{
                    background: isCurrent ? `${r.accent}1A` : 'var(--z-surface)',
                    border: `1px solid ${isCurrent ? r.accent : 'transparent'}`,
                    opacity: reached ? 1 : 0.6,
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-extrabold font-data shrink-0"
                      style={{ background: reached ? `${r.accent}26` : 'var(--z-card)', color: reached ? r.accent : 'var(--z-muted)' }}
                    >
                      {r.badgeText}
                    </span>
                    <span className="font-semibold truncate" style={{ color: 'var(--z-text)' }}>{r.title}</span>
                  </div>
                  <span className="text-[11px] font-data shrink-0" style={{ color: 'var(--z-muted)' }}>
                    {r.minXp.toLocaleString('es')} XP
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Categorized Unlockable Milestones (18 badges) */}
      <div className="flex items-center justify-between px-1">
        <h4 className="text-[13px] font-bold flex items-center gap-1.5" style={{ color: 'var(--z-text)' }}>
          <Sparkles className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
          Hitos y logros
        </h4>
        <span className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
          {stats.unlockedCount} de {stats.badges.length} desbloqueados
        </span>
      </div>

      {CATEGORIES.map((cat) => {
        const items = stats.badges.filter((b) => b.category === cat);
        return (
          <section key={cat} className="flex flex-col gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--z-muted)' }}>
              {BADGE_CATEGORY_LABEL[cat]}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {items.map((b) => (
                <div
                  key={b.id}
                  className="rounded-[20px] p-3.5 flex flex-col gap-2"
                  style={{
                    background: 'var(--z-card)',
                    border: `1px solid ${b.unlocked ? b.accent : 'var(--z-border)'}`,
                    opacity: b.unlocked ? 1 : 0.72,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        background: b.unlocked ? `${b.accent}22` : 'var(--z-surface)',
                        color: b.unlocked ? b.accent : 'var(--z-muted)',
                      }}
                    >
                      {b.unlocked ? <Award className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                    </div>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full truncate"
                      style={{
                        background: b.unlocked ? `${b.accent}1E` : 'var(--z-surface)',
                        color: b.unlocked ? b.accent : 'var(--z-muted)',
                      }}
                    >
                      {b.progressLabel}
                    </span>
                  </div>
                  <div>
                    <p className="text-[13px] font-bold leading-snug" style={{ color: 'var(--z-text)' }}>{b.title}</p>
                    <p className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--z-muted)' }}>{b.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {/* Places Flown */}
      <section
        className="rounded-[22px] p-4 flex flex-col gap-2.5"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
      >
        <h4 className="text-[13px] font-bold flex items-center gap-1.5" style={{ color: 'var(--z-text)' }}>
          <MapPin className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
          Lugares volados ({stats.places.length})
        </h4>
        {stats.places.length === 0 ? (
          <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
            Cada vuelo que registres en tu bitácora con ubicación irá llenando tu pasaporte automáticamente.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {stats.places.map((p) => (
              <span
                key={p}
                className="px-2.5 py-1 rounded-full text-[11px] font-medium"
                style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
              >
                {p}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

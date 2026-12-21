"use client";
// PilotPassport — Gamified Pilot Passport with 10 progressive ranks (Cadet -> Veteran III -> Sky Legend),
// XP progress bar, 18 categorized achievements, and full-page tabbed layout (no endless scroll).

import { useMemo, useState } from 'react';
import { Award, MapPin, Share2, Printer, Check, Lock, Sparkles, Trophy, Flame } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { usePilotData } from './usePilotData';
import { loadCachedSessions } from '@/lib/api/sessions';
import {
  computePassport, buildPassportShareText, getPilotRanks, getBadgeCategoryLabel,
  type BadgeCategory,
} from '@/lib/passport';
import { formatHours } from '@/lib/flightTotals';
import { printReportHtml } from '@/lib/printHtml';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { shareText } from '@/lib/shareText';
import { toast } from '@/lib/toast';

const CATEGORIES: BadgeCategory[] = ['vuelos', 'horas', 'exploracion', 'maestria'];
type PassportTab = 'achievements' | 'ranks' | 'places';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

export default function PilotPassport() {
  const { tr, locale } = useTranslation();
  const { profile } = usePilotData();
  const [activeTab, setActiveTab] = useState<PassportTab>('achievements');
  const [activeCat, setActiveCat] = useState<BadgeCategory | 'all'>('all');

  const intlLocale = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';
  const ranks = useMemo(() => getPilotRanks(locale), [locale]);

  const stats = useMemo(
    () => computePassport(loadCachedSessions(), profile?.prior_hours ?? 0, locale),
    [profile?.prior_hours, locale],
  );

  const pilotName = profile?.full_name?.trim() || tr('Piloto RPAS', 'RPAS Pilot', 'Piloto RPAS');

  const handleShare = async () => {
    const text = buildPassportShareText(pilotName, stats, locale);
    const how = await shareText(`${tr('Pasaporte de Piloto', 'Pilot Passport', 'Passaporte de Piloto')} · ${pilotName}`, text);
    if (how === 'cancelled') return;
    if (how === 'failed') { toast(tr('Este navegador no permite compartir ni copiar. Usa el botón PDF.', 'This browser cannot share or copy. Use the PDF button.', 'Este navegador não permite compartilhar nem copiar. Use o botão PDF.'), 'error'); return; }
    toast(how === 'shared' ? tr('Compartido.', 'Shared.', 'Compartilhado.') : tr('Resumen copiado: pégalo donde quieras.', 'Summary copied: paste it anywhere.', 'Resumo copiado: cole onde quiser.'));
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
      title: `${tr('Pasaporte_Piloto', 'Pilot_Passport', 'Passaporte_Piloto')}_${pilotName.replace(/\s+/g, '_')}`,
      pageCss: '@page { size: letter portrait; margin: 14mm; }',
      scopedCss: '',
      lang: locale,
      bodyHtml: `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:20px auto;border-radius:24px;border:1px solid #E5E7EB;overflow:hidden;color:#111827;">
        <div style="background:linear-gradient(135deg,#0B1324 0%,#12284C 60%,#0A84FF 100%);color:#fff;padding:24px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;">${tr('Pasaporte de Piloto RPAS', 'RPAS Pilot Passport', 'Passaporte de Piloto RPAS')}</span>
            <span style="font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.18);">${esc(stats.rank.badgeText)}</span>
          </div>
          <div style="font-size:24px;font-weight:800;margin-bottom:2px;">${esc(pilotName)}</div>
          <div style="font-size:13px;font-weight:700;color:#93C5FD;margin-bottom:4px;">${esc(stats.rank.title)} · ${stats.xp.toLocaleString(intlLocale)} XP</div>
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

  const visibleBadges = useMemo(
    () => (activeCat === 'all' ? stats.badges : stats.badges.filter((b) => b.category === activeCat)),
    [stats.badges, activeCat],
  );

  const tabs: { id: PassportTab; label: string; count: string; icon: typeof Sparkles }[] = [
    {
      id: 'achievements',
      label: tr('Logros', 'Achievements', 'Conquistas'),
      count: `${stats.unlockedCount}/${stats.badges.length}`,
      icon: Sparkles,
    },
    {
      id: 'ranks',
      label: tr('Carrera', 'Career', 'Carreira'),
      count: `${stats.rank.level}/${ranks.length}`,
      icon: Flame,
    },
    {
      id: 'places',
      label: tr('Lugares', 'Places', 'Locais'),
      count: `${stats.places.length}`,
      icon: MapPin,
    },
  ];

  return (
    <div className="flex flex-col gap-4 pb-6 w-full">
      {/* Gamified Hero Passport Card with Rank & XP bar */}
      <div
        className="rounded-[26px] p-5 text-white flex flex-col gap-4 relative overflow-hidden"
        style={{
          background: 'linear-gradient(145deg, #091326 0%, #102A4F 55%, #0A84FF 100%)',
          boxShadow: '0 18px 40px rgba(10, 132, 255, 0.25)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <DroneIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/75">
                {tr('Pasaporte de Piloto', 'Pilot Passport', 'Passaporte de Piloto')}
              </p>
              <p className="text-[13px] font-bold" style={{ color: stats.rank.accent }}>
                {stats.rank.title}
              </p>
            </div>
          </div>
          <span
            className="px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide"
            style={{ background: `${stats.rank.accent}33`, color: '#ffffff', border: `1px solid ${stats.rank.accent}` }}
          >
            {stats.rank.badgeText}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h3 className="text-[24px] font-extrabold tracking-tight leading-tight">{pilotName}</h3>
            <p className="text-[12px] text-white/75 mt-0.5">
              {[profile?.city, profile?.country].filter(Boolean).join(', ') || tr('Bitácora verificada en Zefyrio', 'Verified Zefyrio Logbook', 'Diário verificado no Zefyrio')}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="flex-1 sm:flex-initial px-4 h-10 rounded-xl text-[12px] font-bold bg-white text-[#0B1324] flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
            >
              <Share2 className="w-4 h-4" />
              {tr('Compartir tarjeta', 'Share card', 'Compartilhar cartão')}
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

        {/* XP progress bar to next Rank */}
        <div className="rounded-2xl p-3 bg-white/10 backdrop-blur-sm flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" style={{ color: stats.rank.accent }} />
              {stats.xp.toLocaleString(intlLocale)} XP
            </span>
            <span className="text-white/80">
              {stats.nextRank
                ? `${tr('Siguiente:', 'Next:', 'Próximo:')} ${stats.nextRank.title} · ${tr('faltan', 'to go:', 'faltam')} ${stats.xpToNext.toLocaleString(intlLocale)} XP`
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

        <div className="grid grid-cols-4 gap-2">
          <div className="rounded-2xl p-2.5 bg-white/12 text-center">
            <p className="text-[16px] font-extrabold font-data leading-tight">{formatHours(stats.totalSeconds)}</p>
            <p className="text-[10px] text-white/75 mt-0.5">{tr('Horas', 'Hours', 'Horas')}</p>
          </div>
          <div className="rounded-2xl p-2.5 bg-white/12 text-center">
            <p className="text-[16px] font-extrabold font-data leading-tight">{stats.totalFlights}</p>
            <p className="text-[10px] text-white/75 mt-0.5">{tr('Vuelos', 'Flights', 'Voos')}</p>
          </div>
          <div className="rounded-2xl p-2.5 bg-white/12 text-center">
            <p className="text-[16px] font-extrabold font-data leading-tight">{stats.places.length}</p>
            <p className="text-[10px] text-white/75 mt-0.5">{tr('Lugares', 'Places', 'Locais')}</p>
          </div>
          <div className="rounded-2xl p-2.5 bg-white/12 text-center">
            <p className="text-[16px] font-extrabold font-data leading-tight">{stats.activeDays}</p>
            <p className="text-[10px] text-white/75 mt-0.5">{tr('Días', 'Days', 'Dias')}</p>
          </div>
        </div>
      </div>

      {/* Full-width 3-Tab Switcher (replaces long vertical scroll) */}
      <div
        role="tablist"
        aria-label={tr('Secciones del pasaporte', 'Passport sections', 'Seções do passaporte')}
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-[12px] font-bold transition-all"
              style={{
                background: active ? 'var(--color-system-blue)' : 'transparent',
                color: active ? '#ffffff' : 'var(--z-text-2)',
              }}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              <span
                className="text-[10px] font-data px-1.5 py-0.5 rounded-full"
                style={{
                  background: active ? 'rgba(255,255,255,0.22)' : 'var(--z-surface)',
                  color: active ? '#ffffff' : 'var(--z-muted)',
                }}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ACHIEVEMENTS (18 badges with category filter pills & responsive multi-column grid) */}
      {activeTab === 'achievements' && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCat('all')}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold transition"
                style={{
                  background: activeCat === 'all' ? 'var(--z-text)' : 'var(--z-card)',
                  color: activeCat === 'all' ? 'var(--z-bg)' : 'var(--z-text-2)',
                  border: '1px solid var(--z-border)',
                }}
              >
                {tr('Todos', 'All', 'Todos')} ({stats.badges.length})
              </button>
              {CATEGORIES.map((cat) => {
                const selected = activeCat === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCat(cat)}
                    className="px-3 py-1.5 rounded-full text-[11px] font-bold transition"
                    style={{
                      background: selected ? 'var(--z-text)' : 'var(--z-card)',
                      color: selected ? 'var(--z-bg)' : 'var(--z-text-2)',
                      border: '1px solid var(--z-border)',
                    }}
                  >
                    {getBadgeCategoryLabel(cat, locale)}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
              {stats.unlockedCount} {tr('de', 'of', 'de')} {stats.badges.length} {tr('desbloqueados', 'unlocked', 'desbloqueados')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleBadges.map((b) => (
              <div
                key={b.id}
                className="rounded-[20px] p-3.5 flex flex-col gap-2"
                style={{
                  background: 'var(--z-card)',
                  border: `1px solid ${b.unlocked ? b.accent : 'var(--z-border)'}`,
                  opacity: b.unlocked ? 1 : 0.78,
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
      )}

      {/* TAB 2: CAREER RANKS LADDER (10 levels in 2-column desktop grid) */}
      {activeTab === 'ranks' && (
        <section
          className="rounded-[22px] p-4 flex flex-col gap-3"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4" style={{ color: stats.rank.accent }} />
            <div>
              <p className="text-[13px] font-bold" style={{ color: 'var(--z-text)' }}>
                {tr('Carrera de piloto', 'Pilot Career', 'Carreira de piloto')} ({stats.rank.level} / {ranks.length})
              </p>
              <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                {tr(
                  'Gana XP con cada vuelo, hora, lugar nuevo y checklist completo',
                  'Earn XP with every flight, hour, new location and completed checklist',
                  'Ganhe XP a cada voo, hora, novo local e checklist completo',
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ranks.map((r) => {
              const reached = stats.xp >= r.minXp;
              const isCurrent = r.level === stats.rank.level;
              return (
                <div
                  key={r.level}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[12px]"
                  style={{
                    background: isCurrent ? `${r.accent}1A` : 'var(--z-surface)',
                    border: `1px solid ${isCurrent ? r.accent : 'var(--z-border)'}`,
                    opacity: reached ? 1 : 0.65,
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
                    {r.minXp.toLocaleString(intlLocale)} XP
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: PLACES FLOWN */}
      {activeTab === 'places' && (
        <section
          className="rounded-[22px] p-4 flex flex-col gap-3"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold flex items-center gap-1.5" style={{ color: 'var(--z-text)' }}>
              <MapPin className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
              {tr('Lugares volados', 'Places flown', 'Locais voados')} ({stats.places.length})
            </h4>
            <span className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
              +60 XP / {tr('lugar nuevo', 'new place', 'novo local')}
            </span>
          </div>
          {stats.places.length === 0 ? (
            <p className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
              {tr(
                'Cada vuelo que registres en tu bitácora con ubicación irá llenando tu pasaporte automáticamente.',
                'Every flight you log with a location will automatically fill your passport.',
                'Cada voo registrado no seu diário com localização preencherá seu passaporte automaticamente.',
              )}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {stats.places.map((p) => (
                <div
                  key={p}
                  className="px-3.5 py-2.5 rounded-xl text-[12px] font-semibold flex items-center gap-2"
                  style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--z-cyan)' }} />
                  <span className="truncate">{p}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

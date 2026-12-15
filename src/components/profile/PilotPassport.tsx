"use client";
// PilotPassport — Apple Fitness-style Pilot Passport with 9:16 shareable card,
// unique places flown, and unlockable badges.

import { useMemo, useState } from 'react';
import { Award, MapPin, Share2, Printer, Check, Lock, Sparkles } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { usePilotData } from './usePilotData';
import { loadCachedSessions } from '@/lib/api/sessions';
import { computePassport, buildPassportShareText } from '@/lib/passport';
import { formatHours } from '@/lib/flightTotals';
import { printReportHtml } from '@/lib/printHtml';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

export default function PilotPassport() {
  const { profile } = usePilotData();
  const [copied, setCopied] = useState(false);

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
      : '<span style="color:#6B7280;font-size:12px;">Aún sin ubicaciones registradas.</span>';

    void printReportHtml({
      title: `Pasaporte_Piloto_${pilotName.replace(/\s+/g, '_')}`,
      pageCss: '@page { size: A4; margin: 14mm; }',
      scopedCss: '',
      bodyHtml: `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:460px;margin:20px auto;border-radius:24px;border:1px solid #E5E7EB;overflow:hidden;color:#111827;">
        <div style="background:linear-gradient(135deg,#0B1324 0%,#12284C 60%,#0A84FF 100%);color:#fff;padding:24px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <span style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;">Pasaporte de Piloto RPAS</span>
            <span style="font-size:13px;font-weight:800;">Zefyrio</span>
          </div>
          <div style="font-size:24px;font-weight:800;margin-bottom:4px;">${esc(pilotName)}</div>
          <div style="font-size:12px;opacity:0.8;">${esc([profile?.city, profile?.country].filter(Boolean).join(', ') || 'Operador de drones')}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:20px;">
            <div style="background:rgba(255,255,255,0.12);border-radius:14px;padding:10px;">
              <div style="font-size:18px;font-weight:800;">${esc(formatHours(stats.totalSeconds))}</div>
              <div style="font-size:10px;opacity:0.8;">Horas</div>
            </div>
            <div style="background:rgba(255,255,255,0.12);border-radius:14px;padding:10px;">
              <div style="font-size:18px;font-weight:800;">${stats.totalFlights}</div>
              <div style="font-size:10px;opacity:0.8;">Vuelos</div>
            </div>
            <div style="background:rgba(255,255,255,0.12);border-radius:14px;padding:10px;">
              <div style="font-size:18px;font-weight:800;">${stats.places.length}</div>
              <div style="font-size:10px;opacity:0.8;">Lugares</div>
            </div>
          </div>
        </div>
        <div style="padding:20px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6B7280;margin-bottom:8px;">Logros (${stats.unlockedCount}/${stats.badges.length})</div>
          <div style="margin-bottom:16px;">${unlockedHtml || '<span style="color:#6B7280;font-size:12px;">Registra vuelos para desbloquear logros.</span>'}</div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6B7280;margin-bottom:8px;">Lugares volados</div>
          <div>${placesHtml}</div>
        </div>
      </div>
    `,
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* 9:16 Shareable Apple-style Hero Passport Card */}
      <div
        className="rounded-[28px] p-5 text-white flex flex-col gap-4 relative overflow-hidden"
        style={{
          background: 'linear-gradient(145deg, #091326 0%, #102A4F 55%, #0A84FF 100%)',
          boxShadow: '0 18px 40px rgba(10, 132, 255, 0.25)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
              <DroneIcon className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/75">Pasaporte de Piloto</p>
              <p className="text-[12px] font-semibold text-white/90">Zefyrio RPAS</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/15">
            {stats.unlockedCount}/{stats.badges.length} logros
          </span>
        </div>

        <div>
          <h3 className="text-[24px] font-extrabold tracking-tight leading-tight">{pilotName}</h3>
          <p className="text-[12px] text-white/75 mt-0.5">
            {[profile?.city, profile?.country].filter(Boolean).join(', ') || 'Bitácora verificada en Zefyrio'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl p-3 bg-white/12 backdrop-blur-sm">
            <p className="text-[18px] font-extrabold font-data leading-tight">{formatHours(stats.totalSeconds)}</p>
            <p className="text-[10px] text-white/75 mt-0.5">Horas totales</p>
          </div>
          <div className="rounded-2xl p-3 bg-white/12 backdrop-blur-sm">
            <p className="text-[18px] font-extrabold font-data leading-tight">{stats.totalFlights}</p>
            <p className="text-[10px] text-white/75 mt-0.5">Vuelos</p>
          </div>
          <div className="rounded-2xl p-3 bg-white/12 backdrop-blur-sm">
            <p className="text-[18px] font-extrabold font-data leading-tight">{stats.places.length}</p>
            <p className="text-[10px] text-white/75 mt-0.5">Lugares</p>
          </div>
        </div>

        <div className="flex gap-2 pt-1">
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

      {/* Unlockable Badges Grid (Apple Fitness style) */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-[13px] font-bold flex items-center gap-1.5" style={{ color: 'var(--z-text)' }}>
            <Sparkles className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
            Logros de piloto
          </h4>
          <span className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
            {stats.unlockedCount} de {stats.badges.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {stats.badges.map((b) => (
            <div
              key={b.id}
              className="rounded-[20px] p-3.5 flex flex-col gap-2"
              style={{
                background: 'var(--z-card)',
                border: `1px solid ${b.unlocked ? b.accent : 'var(--z-border)'}`,
                opacity: b.unlocked ? 1 : 0.72,
              }}
            >
              <div className="flex items-center justify-between">
                <div
                  className="w-9 h-9 rounded-2xl flex items-center justify-center"
                  style={{
                    background: b.unlocked ? `${b.accent}22` : 'var(--z-surface)',
                    color: b.unlocked ? b.accent : 'var(--z-muted)',
                  }}
                >
                  {b.unlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                </div>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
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

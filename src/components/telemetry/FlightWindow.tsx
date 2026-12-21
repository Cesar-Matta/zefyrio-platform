"use client";
// FlightWindow (Solar Window) — Full-screen Apple-style Daylight Arc + interactive Golden/Blue Hour cards.

import { useState } from "react";
import { Sunrise, Sunset, Sun, Camera, Moon, Clock, ShieldAlert, ChevronDown, Sparkles } from "lucide-react";
import { useTranslation } from "@/lib/i18n/useTranslation";

interface FlightWindowProps {
  sun: {
    sunrise: string | null;
    sunset: string | null;
    progressPercent: number | null;
  };
  /** Time zone of the hours shown, e.g. "UTC−5". */
  zone: string;
}

function parseHm(hm: string | null): number | null {
  if (!hm) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function fmtHm(totalMin: number): string {
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export default function FlightWindow({ sun, zone }: FlightWindowProps) {
  const { t, tr } = useTranslation();
  const [selectedWindow, setSelectedWindow] = useState<string | null>(null);
  const known = sun.progressPercent !== null && sun.sunrise !== null && sun.sunset !== null;
  const pct = known ? Math.max(0, Math.min(100, sun.progressPercent as number)) : 0;
  const isDaytime = pct > 0 && pct < 100;

  const riseMin = parseHm(sun.sunrise);
  const setMin = parseHm(sun.sunset);
  const daylightMin = riseMin !== null && setMin !== null && setMin > riseMin ? setMin - riseMin : null;
  const solarNoonMin = riseMin !== null && setMin !== null ? Math.round((riseMin + setMin) / 2) : null;
  const remainingMin = daylightMin !== null && isDaytime ? Math.max(0, Math.round(daylightMin * (1 - pct / 100))) : null;

  // SVG Sun Arc geometry (viewBox 0 0 360 150, horizon at y=116)
  const HORIZON_Y = 116;
  const START_X = 32;
  const END_X = 328;
  const PEAK_H = 84;
  const frac = pct / 100;
  const sunX = START_X + (END_X - START_X) * frac;
  const sunY = HORIZON_Y - Math.sin(Math.PI * frac) * PEAK_H;

  const buildArc = (toFrac: number) => {
    const steps = 40;
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const f = (i / steps) * toFrac;
      const x = START_X + (END_X - START_X) * f;
      const y = HORIZON_Y - Math.sin(Math.PI * f) * PEAK_H;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const fullArc = buildArc(1);
  const elapsedArc = buildArc(frac);
  const fillPath = `${fullArc} L ${END_X} ${HORIZON_Y} L ${START_X} ${HORIZON_Y} Z`;

  const photoWindows = riseMin !== null && setMin !== null
    ? [
        {
          id: 'golden-am',
          title: tr('Golden Hour · Mañana', 'Golden Hour · Morning', 'Golden Hour · Manhã'),
          range: `${fmtHm(riseMin)} – ${fmtHm(riseMin + 45)}`,
          desc: tr('Luz cálida suave, sombras largas y viento más calmo.', 'Soft warm light, long shadows and calmer morning wind.', 'Luz quente suave, sombras longas e vento mais calmo.'),
          color: '#f59e0b',
          bg: 'linear-gradient(145deg, rgba(245,158,11,0.16) 0%, var(--z-card) 75%)',
          border: 'rgba(245,158,11,0.34)',
          Icon: Sunrise,
          wb: '5600K',
          nd: 'ND8 – ND16',
          iso: 'ISO 100',
          tip: tr(
            'Aprovecha la calma térmica matutina para tomas cinematográficas fluidas; evita apuntar directo al sol sin parasol.',
            'Take advantage of calm morning air for smooth cinematic shots; watch lens flare when facing the low sun.',
            'Aproveite o ar calmo da manhã para tomadas cinematográficas suaves; evite reflexo direto contra o sol.'
          ),
        },
        {
          id: 'golden-pm',
          title: tr('Golden Hour · Tarde', 'Golden Hour · Evening', 'Golden Hour · Tarde'),
          range: `${fmtHm(setMin - 45)} – ${fmtHm(setMin)}`,
          desc: tr('Atardecer dorado ideal para cine aéreo e inmobiliario.', 'Golden sunset ideal for aerial cinema and real estate.', 'Pôr do sol dourado ideal para cinema aéreo e imóveis.'),
          color: '#f97316',
          bg: 'linear-gradient(145deg, rgba(249,115,22,0.16) 0%, var(--z-card) 75%)',
          border: 'rgba(249,115,22,0.34)',
          Icon: Sunset,
          wb: '5800K – 6200K',
          nd: 'ND4 – ND8',
          iso: 'ISO 100 – 200',
          tip: tr(
            'Bloquea exposición y balance de blancos en manual para evitar cambios bruscos de color mientras baja el sol.',
            'Lock manual exposure and white balance so colors stay consistent as the sun drops rapidly.',
            'Trave exposição e balanço de branco no manual para manter cores consistentes enquanto o sol desce.'
          ),
        },
        {
          id: 'blue-am',
          title: tr('Blue Hour · Alba', 'Blue Hour · Dawn', 'Blue Hour · Alvorada'),
          range: `${fmtHm(riseMin - 35)} – ${fmtHm(riseMin - 5)}`,
          desc: tr('Antes de salir el sol · cielo azul profundo con luces encendidas.', 'Before sunrise · deep blue sky with city lights still on.', 'Antes do nascer do sol · céu azul profundo com luzes acesas.'),
          color: '#60a5fa',
          bg: 'linear-gradient(145deg, rgba(59,130,246,0.15) 0%, var(--z-card) 75%)',
          border: 'rgba(59,130,246,0.32)',
          Icon: Moon,
          wb: '3800K – 4200K',
          nd: tr('Sin filtro ND', 'No ND filter', 'Sem filtro ND'),
          iso: 'ISO 200 – 800',
          tip: tr(
            'Retira el filtro ND y activa luz estroboscópica anticolisión. Los sensores de obstáculos pierden precisión con poca luz.',
            'Remove ND filter and turn on anti-collision strobe. Obstacle sensors are less reliable in low light.',
            'Remova o filtro ND e ligue a luz anticolisão. Sensores de obstáculos perdem precisão com pouca luz.'
          ),
        },
        {
          id: 'blue-pm',
          title: tr('Blue Hour · Ocaso', 'Blue Hour · Dusk', 'Blue Hour · Crepúsculo'),
          range: `${fmtHm(setMin + 5)} – ${fmtHm(setMin + 35)}`,
          desc: tr('Tras la puesta del sol · contraste suave para tomas nocturnas.', 'After sunset · balanced contrast for twilight city shots.', 'Após o pôr do sol · contraste equilibrado para fotos noturnas.'),
          color: '#818cf8',
          bg: 'linear-gradient(145deg, rgba(129,140,248,0.16) 0%, var(--z-card) 75%)',
          border: 'rgba(129,140,248,0.34)',
          Icon: Moon,
          wb: '3600K – 4000K',
          nd: tr('Sin filtro ND', 'No ND filter', 'Sem filtro ND'),
          iso: 'ISO 400 – 800',
          tip: tr(
            'Dispara en RAW/DNG y haz vuelos lentos para fotos nítidas de exposición larga (1/4 s – 1 s) sin trepidación.',
            'Shoot RAW/DNG and hover steadily for crisp long-exposure twilight shots (1/4 s – 1 s) with minimal noise.',
            'Fotografe em RAW/DNG e paire estável para cliques nítidos de longa exposição (1/4 s – 1 s).'
          ),
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-4">
      {/* Hero Animated Solar Arc Card */}
      <section
        className="rounded-[26px] p-5 flex flex-col gap-4 relative overflow-hidden theme-transition"
        style={{
          background: isDaytime
            ? 'linear-gradient(160deg, rgba(251,191,36,0.16) 0%, rgba(14,165,233,0.10) 45%, var(--z-card) 100%)'
            : 'linear-gradient(160deg, rgba(99,102,241,0.18) 0%, rgba(15,23,42,0.16) 45%, var(--z-card) 100%)',
          border: '1px solid var(--z-border)',
          boxShadow: 'var(--z-shadow)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--z-muted)' }}>
              {t('telem_flight_window')} · {zone}
            </p>
            <p className="text-[26px] font-extrabold tracking-tight leading-tight mt-1 tabular-nums" style={{ color: 'var(--z-text)' }}>
              {daylightMin !== null
                ? `${Math.floor(daylightMin / 60)} h ${String(daylightMin % 60).padStart(2, '0')} min`
                : '—'}
            </p>
            <p className="text-[12px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
              {remainingMin !== null
                ? tr(
                    `Quedan ${Math.floor(remainingMin / 60)} h ${String(remainingMin % 60).padStart(2, '0')} min de luz natural`,
                    `${Math.floor(remainingMin / 60)} h ${String(remainingMin % 60).padStart(2, '0')} min of daylight remaining`,
                    `Restam ${Math.floor(remainingMin / 60)} h ${String(remainingMin % 60).padStart(2, '0')} min de luz natural`
                  )
                : isDaytime
                  ? tr('Ventana diurna activa', 'Daylight window active', 'Janela diurna ativa')
                  : tr('Fuera de horario diurno · aplica normativa nocturna', 'Outside daylight hours · night rules apply', 'Fora do horário diurno · regras noturnas aplicáveis')}
            </p>
          </div>
          {known && (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold shrink-0"
              style={{
                background: isDaytime ? 'rgba(52,199,89,0.16)' : 'rgba(99,102,241,0.18)',
                color: isDaytime ? 'var(--color-system-green)' : '#818cf8',
              }}
            >
              <span
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ background: isDaytime ? 'var(--color-system-green)' : '#818cf8' }}
              />
              {isDaytime ? t('telem_daytime') : t('telem_nighttime')}
            </span>
          )}
        </div>

        {/* Animated Sun Trajectory SVG */}
        <div className="w-full">
          <svg viewBox="0 0 360 144" className="w-full h-auto overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="z-sun-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.30" />
                <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="z-sun-stroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f97316" />
                <stop offset="50%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#818cf8" />
              </linearGradient>
            </defs>

            <line
              x1="14" y1={HORIZON_Y} x2="346" y2={HORIZON_Y}
              stroke="var(--z-border)" strokeWidth="1.5" strokeDasharray="4 4"
            />
            <path d={fillPath} fill="url(#z-sun-fill)" />
            <path d={fullArc} fill="none" stroke="var(--z-border)" strokeWidth="2.5" strokeDasharray="5 5" />
            {known && pct > 0 && (
              <path d={elapsedArc} fill="none" stroke="url(#z-sun-stroke)" strokeWidth="4" strokeLinecap="round" />
            )}

            <circle cx={START_X} cy={HORIZON_Y} r="4.5" fill="#f59e0b" />
            <circle cx={END_X} cy={HORIZON_Y} r="4.5" fill="#818cf8" />

            {known && (
              <g>
                <circle cx={sunX} cy={sunY} r="14" fill="#fbbf24" opacity="0.22" className="animate-pulse" />
                <circle cx={sunX} cy={sunY} r="7.5" fill="#facc15" stroke="#ffffff" strokeWidth="2.5" />
              </g>
            )}

            <text x={START_X} y={HORIZON_Y + 20} textAnchor="middle" fill="var(--z-muted)" fontSize="11" fontWeight="700">
              {sun.sunrise ?? '—'}
            </text>
            <text x="180" y={HORIZON_Y + 20} textAnchor="middle" fill="var(--z-muted)" fontSize="10" fontWeight="600">
              {solarNoonMin !== null ? `${tr('Cenit', 'Noon', 'Meio-dia')} ${fmtHm(solarNoonMin)}` : ''}
            </text>
            <text x={END_X} y={HORIZON_Y + 20} textAnchor="middle" fill="var(--z-muted)" fontSize="11" fontWeight="700">
              {sun.sunset ?? '—'}
            </text>
          </svg>
        </div>

        {/* 3 Key Solar Milestones */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl p-3 flex flex-col items-center text-center gap-1" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
            <Sunrise className="w-4 h-4" style={{ color: '#f59e0b' }} />
            <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--z-muted)' }}>
              {tr('Amanecer', 'Sunrise', 'Nascer do sol')}
            </span>
            <span className="text-[16px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
              {sun.sunrise ?? '—'}
            </span>
          </div>

          <div className="rounded-2xl p-3 flex flex-col items-center text-center gap-1" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
            <Sun className="w-4 h-4" style={{ color: '#eab308' }} />
            <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--z-muted)' }}>
              {tr('Mediodía', 'Solar Noon', 'Meio-dia')}
            </span>
            <span className="text-[16px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
              {solarNoonMin !== null ? fmtHm(solarNoonMin) : '—'}
            </span>
          </div>

          <div className="rounded-2xl p-3 flex flex-col items-center text-center gap-1" style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}>
            <Sunset className="w-4 h-4" style={{ color: '#818cf8' }} />
            <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--z-muted)' }}>
              {tr('Atardecer', 'Sunset', 'Pôr do sol')}
            </span>
            <span className="text-[16px] font-bold font-data" style={{ color: 'var(--z-text)' }}>
              {sun.sunset ?? '—'}
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Clickable Golden Hour & Blue Hour Cards */}
      {photoWindows.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4" style={{ color: '#f59e0b' }} />
              <span className="text-[13px] font-bold tracking-tight" style={{ color: 'var(--z-text)' }}>
                {tr('Luz ideal para foto y video aéreo', 'Best light for aerial photo & video', 'Luz ideal para foto e vídeo aéreo')}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium" style={{ color: 'var(--z-muted)' }}>
              <Clock className="w-3 h-3" /> {tr('Toca para ver ajustes', 'Tap for camera tips', 'Toque para ajustes')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {photoWindows.map((w) => {
              const open = selectedWindow === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedWindow(open ? null : w.id)}
                  className="rounded-[22px] p-4 flex flex-col gap-1.5 text-left transition active:scale-[0.985]"
                  style={{
                    background: w.bg,
                    border: `1px solid ${open ? w.color : w.border}`,
                    boxShadow: open ? `0 8px 24px ${w.color}22` : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: w.color }}>
                      <w.Icon className="w-3.5 h-3.5" />
                      {w.title}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                      style={{ color: w.color }}
                    />
                  </div>
                  <span className="text-[22px] font-extrabold font-data tracking-tight" style={{ color: 'var(--z-text)' }}>
                    {w.range}
                  </span>
                  <span className="text-[12px]" style={{ color: 'var(--z-muted)' }}>
                    {w.desc}
                  </span>

                  {open && (
                    <div
                      className="mt-2.5 pt-2.5 border-t flex flex-col gap-2 w-full animate-in fade-in duration-200"
                      style={{ borderColor: w.border }}
                    >
                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-xl py-1.5 px-1" style={{ background: 'var(--z-surface)' }}>
                          <span className="block text-[9px] uppercase font-bold" style={{ color: 'var(--z-muted)' }}>WB</span>
                          <span className="text-[11px] font-bold font-data" style={{ color: 'var(--z-text)' }}>{w.wb}</span>
                        </div>
                        <div className="rounded-xl py-1.5 px-1" style={{ background: 'var(--z-surface)' }}>
                          <span className="block text-[9px] uppercase font-bold" style={{ color: 'var(--z-muted)' }}>ND</span>
                          <span className="text-[11px] font-bold font-data" style={{ color: 'var(--z-text)' }}>{w.nd}</span>
                        </div>
                        <div className="rounded-xl py-1.5 px-1" style={{ background: 'var(--z-surface)' }}>
                          <span className="block text-[9px] uppercase font-bold" style={{ color: 'var(--z-muted)' }}>ISO</span>
                          <span className="text-[11px] font-bold font-data" style={{ color: 'var(--z-text)' }}>{w.iso}</span>
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed flex items-start gap-1.5" style={{ color: 'var(--z-text)' }}>
                        <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: w.color }} />
                        <span>{w.tip}</span>
                      </p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div
            className="rounded-2xl px-4 py-3 flex items-start gap-2.5 text-[12px]"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-system-orange)' }} />
            <span>
              {tr(
                'Recuerda revisar la norma de vuelo nocturno en tu país (luces anticolisión y permiso) antes de operar durante la hora azul.',
                'Remember to check night-flight rules in your country (anti-collision strobe and waiver) before operating during blue hour.',
                'Lembre-se de verificar as regras de voo noturno no seu país (luzes anticolisão e autorização) antes de operar na hora azul.'
              )}
            </span>
          </div>
        </section>
      )}
    </div>
  );
}

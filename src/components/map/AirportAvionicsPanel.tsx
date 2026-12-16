"use client";
// AirportAvionicsPanel — Cockpit-style visual METAR instrument panel:
//   - Nearest-station banner (for military bases / non-METAR aerodromes)
//   - 6-KPI aviation header (Category, Temp, Wind/Gusts, Visibility, Ceiling, QNH)
//   - 360° Compass Rose + Runway alignment + Headwind/Crosswind breakdown
//   - 0–45 kt Semicircular Wind Speed Gauge with gust marker
//   - 0–5,000 ft Cloud Ceiling Profile + Raw METAR bar
// 100% localized in ES / EN / PT-BR.

import { Info, Sun, Cloud } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface AvionicsCloudLayer {
  cover?: string;
  base?: number | null;
}

export interface AvionicsMetarInput {
  icaoId: string;
  rawOb?: string;
  fltcat?: string;
  temp?: number | null;
  dewp?: number | null;
  wspd?: number | null;
  wgst?: number | null;
  wdir?: number | string | null;
  visib?: number | string | null;
  altim?: number | null;
  clouds?: AvionicsCloudLayer[];
  nearbyStationIcao?: string;
  nearbyDistanceKm?: number;
}

export interface AvionicsRunwayInput {
  designator: string;
  trueHeading?: number;
}

function parseQnhHpa(rawOb?: string, altim?: number | null): number | null {
  if (typeof altim === 'number' && Number.isFinite(altim) && altim > 800 && altim < 1100) {
    return Math.round(altim);
  }
  if (!rawOb) return null;
  const q = rawOb.match(/\bQ(\d{4})\b/);
  if (q) return parseInt(q[1], 10);
  const a = rawOb.match(/\bA(\d{4})\b/);
  if (a) return Math.round(parseInt(a[1], 10) * 0.338639);
  return null;
}

function parseGustKt(rawOb?: string, wgst?: number | null): number | null {
  if (typeof wgst === 'number' && Number.isFinite(wgst) && wgst > 0) return Math.round(wgst);
  if (!rawOb) return null;
  const m = rawOb.match(/\b(?:\d{3}|VRB)\d{2,3}G(\d{2,3})KT\b/);
  return m ? parseInt(m[1], 10) : null;
}

function parseRunwayHeading(runways?: AvionicsRunwayInput[]): { heading: number | null; label: string | null } {
  const first = runways?.[0];
  if (!first) return { heading: null, label: null };
  if (typeof first.trueHeading === 'number' && Number.isFinite(first.trueHeading)) {
    return { heading: first.trueHeading, label: first.designator };
  }
  const m = first.designator.match(/^(\d{2})/);
  if (m) {
    const hdg = parseInt(m[1], 10) * 10;
    if (hdg >= 0 && hdg <= 360) return { heading: hdg % 360, label: first.designator };
  }
  return { heading: null, label: first.designator };
}

function catStyle(fltcat?: string): { bg: string; label: string } {
  const c = (fltcat || 'VFR').toUpperCase();
  if (c === 'LIFR') return { bg: '#9333EA', label: 'LIFR' };
  if (c === 'IFR') return { bg: '#DC2626', label: 'IFR' };
  if (c === 'MVFR') return { bg: '#2563EB', label: 'MVFR' };
  return { bg: '#16A34A', label: 'VFR' };
}

export default function AirportAvionicsPanel({
  metar,
  runways,
}: {
  metar: AvionicsMetarInput;
  runways?: AvionicsRunwayInput[];
}) {
  const { tr } = useTranslation();

  const wspd = typeof metar.wspd === 'number' && Number.isFinite(metar.wspd) ? Math.round(metar.wspd) : 0;
  const wgst = parseGustKt(metar.rawOb, metar.wgst);
  const wdirNum = typeof metar.wdir === 'number' && Number.isFinite(metar.wdir)
    ? ((metar.wdir % 360) + 360) % 360
    : null;
  const qnh = parseQnhHpa(metar.rawOb, metar.altim);
  const { heading: rwyHeading, label: rwyLabel } = parseRunwayHeading(runways);

  const cloudLayers = (metar.clouds ?? []).filter(
    (c): c is { cover: string; base: number } =>
      Boolean(c.cover && typeof c.base === 'number' && Number.isFinite(c.base)),
  );
  const ceilingLayer = cloudLayers.find((c) => c.cover === 'BKN' || c.cover === 'OVC' || c.cover === 'VV');
  const cat = catStyle(metar.fltcat);

  // Headwind / crosswind components relative to runway heading
  let headwindKt: number | null = null;
  let crosswindKt: number | null = null;
  if (rwyHeading !== null && wdirNum !== null && wspd > 0) {
    const diffRad = ((wdirNum - rwyHeading) * Math.PI) / 180;
    headwindKt = Math.round(wspd * Math.cos(diffRad));
    crosswindKt = Math.round(Math.abs(wspd * Math.sin(diffRad)));
  }

  // Visibility formatting
  const visStr = (() => {
    if (metar.visib == null || metar.visib === '') return '—';
    const raw = String(metar.visib).trim();
    if (raw === '10+' || Number(raw) >= 10) return '10+ km';
    const num = parseFloat(raw);
    if (Number.isFinite(num)) return `${(num * 1.609).toFixed(1)} km`;
    return raw;
  })();

  // Wind gauge angle (0..45 kt mapped onto -125°..+125°)
  const gaugeAngle = (ktVal: number) => {
    const clamped = Math.max(0, Math.min(45, ktVal));
    return -125 + (clamped / 45) * 250;
  };
  const spdAngle = gaugeAngle(wspd);
  const gstAngle = wgst ? gaugeAngle(wgst) : null;

  const skySummary = (() => {
    if (cloudLayers.length === 0) return tr('Despejado', 'Clear', 'Céu limpo');
    const top = cloudLayers[0].cover;
    if (top === 'FEW') return tr('Pocas nubes', 'Few clouds', 'Poucas nuvens');
    if (top === 'SCT') return tr('Dispersas', 'Scattered', 'Esparsas');
    if (top === 'BKN') return tr('Fragmentado', 'Broken', 'Nublado');
    if (top === 'OVC') return tr('Cubierto', 'Overcast', 'Encoberto');
    return top;
  })();

  const windBoxText = wspd === 0
    ? tr('Calma', 'Calm', 'Calmo')
    : wgst && wgst > wspd
      ? `${wspd}–${wgst} kt`
      : `${wspd} kt`;

  return (
    <div
      className="rounded-[22px] p-4 flex flex-col gap-3.5 text-white overflow-hidden"
      style={{
        background: 'linear-gradient(155deg, #063875 0%, #054A91 55%, #035AA6 100%)',
        border: '1px solid rgba(56,189,248,0.28)',
        boxShadow: '0 10px 28px rgba(3, 45, 96, 0.35)',
      }}
    >
      {/* Nearest METAR station notice (for military bases / non-METAR aerodromes) */}
      {metar.nearbyStationIcao && typeof metar.nearbyDistanceKm === 'number' && (
        <div
          className="rounded-xl px-3 py-2 text-[11px] font-medium flex items-center gap-2"
          style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)' }}
        >
          <Info className="w-4 h-4 shrink-0 text-sky-200" />
          <span>
            {tr(
              `Estación METAR utilizada: ${metar.nearbyStationIcao} (a ${metar.nearbyDistanceKm} km del aeródromo)`,
              `METAR station used: ${metar.nearbyStationIcao} (${metar.nearbyDistanceKm} km away from the airport)`,
              `Estação METAR utilizada: ${metar.nearbyStationIcao} (a ${metar.nearbyDistanceKm} km do aeródromo)`,
            )}
          </span>
        </div>
      )}

      {/* 6-KPI Aviation Header Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {/* 1. Flight Category */}
        <div className="rounded-xl overflow-hidden" style={{ background: 'rgba(0,0,0,0.22)' }}>
          <div className="py-1.5 text-center font-extrabold text-[15px] tracking-wide" style={{ background: cat.bg }}>
            {cat.label}
          </div>
          <div className="py-1 text-center text-[10px] text-sky-100/90">
            {cat.label === 'VFR'
              ? tr('Sin alertas', 'No warnings', 'Sem alertas')
              : tr('Condición reducida', 'Reduced conditions', 'Condições reduzidas')}
          </div>
        </div>

        {/* 2. Temperature & Sky */}
        <div className="rounded-xl p-2 flex flex-col items-center justify-center" style={{ background: 'rgba(0,0,0,0.22)' }}>
          <div className="flex items-center gap-1.5 font-extrabold text-[15px] font-data">
            {cloudLayers.length === 0 ? <Sun className="w-4 h-4 text-amber-300" /> : <Cloud className="w-4 h-4 text-sky-200" />}
            {metar.temp != null ? `${Math.round(metar.temp)} °C` : '—'}
          </div>
          <div className="text-[10px] text-sky-100/85 mt-0.5">
            {skySummary}{metar.dewp != null ? ` · DP ${Math.round(metar.dewp)}°` : ''}
          </div>
        </div>

        {/* 3. Wind & Direction */}
        <div className="rounded-xl overflow-hidden" style={{ background: 'rgba(0,0,0,0.22)' }}>
          <div className="py-1.5 text-center font-extrabold text-[15px] font-data" style={{ background: '#0284C7' }}>
            {windBoxText}
          </div>
          <div className="py-1 text-center text-[10px] font-data text-sky-100/90">
            {wdirNum !== null ? `${wdirNum}°` : (metar.wdir === 'VRB' ? tr('Variable', 'Variable', 'Variável') : tr('Viento', 'Wind', 'Vento'))}
          </div>
        </div>

        {/* 4. Visibility */}
        <div className="rounded-xl overflow-hidden" style={{ background: 'rgba(0,0,0,0.22)' }}>
          <div className="py-1.5 text-center font-extrabold text-[15px] font-data" style={{ background: '#16A34A' }}>
            {visStr}
          </div>
          <div className="py-1 text-center text-[10px] text-sky-100/90">
            {tr('Visibilidad', 'Visibility', 'Visibilidade')}
          </div>
        </div>

        {/* 5. Ceiling */}
        <div className="rounded-xl overflow-hidden" style={{ background: 'rgba(0,0,0,0.22)' }}>
          <div
            className="py-1.5 text-center font-extrabold text-[14px] font-data"
            style={{ background: ceilingLayer ? '#D97706' : '#16A34A' }}
          >
            {ceilingLayer ? `${ceilingLayer.base.toLocaleString()} ft` : tr('Ninguno', 'None', 'Nenhum')}
          </div>
          <div className="py-1 text-center text-[10px] text-sky-100/90">
            {tr('Techo', 'Ceiling', 'Teto')}
          </div>
        </div>

        {/* 6. QNH / Pressure */}
        <div className="rounded-xl p-2 flex flex-col items-center justify-center" style={{ background: 'rgba(0,0,0,0.22)' }}>
          <div className="font-extrabold text-[15px] font-data">
            {qnh ? `${qnh} hPa` : '—'}
          </div>
          <div className="text-[10px] text-sky-100/85 mt-0.5">
            {tr('Presión QNH', 'QNH Pressure', 'Pressão QNH')}
          </div>
        </div>
      </div>

      {/* Avionics Instruments Row: Compass + Wind Gauge + Cloud Ceiling Profile */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-1">
        {/* Instrument 1: 360° Compass Rose + Runway + Wind Arrow */}
        <div className="flex flex-col items-center gap-1.5">
          <svg viewBox="0 0 180 180" className="w-40 h-40">
            <circle cx="90" cy="90" r="76" fill="rgba(0,0,0,0.16)" stroke="rgba(186,230,253,0.35)" strokeWidth="1.2" />
            {/* 36 tick marks */}
            {Array.from({ length: 36 }).map((_, i) => {
              const deg = i * 10;
              const rad = ((deg - 90) * Math.PI) / 180;
              const isMajor = deg % 30 === 0;
              const r1 = isMajor ? 66 : 71;
              const r2 = 76;
              return (
                <line
                  key={deg}
                  x1={90 + r1 * Math.cos(rad)}
                  y1={90 + r1 * Math.sin(rad)}
                  x2={90 + r2 * Math.cos(rad)}
                  y2={90 + r2 * Math.sin(rad)}
                  stroke={isMajor ? 'rgba(224,242,254,0.85)' : 'rgba(186,230,253,0.35)'}
                  strokeWidth={isMajor ? 1.5 : 0.9}
                />
              );
            })}
            {/* Cardinal & degree labels */}
            {([
              [0, 'N'], [30, '3'], [60, '6'], [90, 'E'],
              [120, '12'], [150, '15'], [180, 'S'],
              [210, '21'], [240, '24'], [270, 'W'], [300, '30'], [330, '33'],
            ] as const).map(([deg, lbl]) => {
              const rad = ((deg - 90) * Math.PI) / 180;
              return (
                <text
                  key={lbl}
                  x={90 + 56 * Math.cos(rad)}
                  y={90 + 56 * Math.sin(rad) + 3.5}
                  textAnchor="middle"
                  fill={deg % 90 === 0 ? '#FFFFFF' : 'rgba(186,230,253,0.85)'}
                  fontSize={deg % 90 === 0 ? '11' : '9'}
                  fontWeight={deg % 90 === 0 ? '800' : '600'}
                >
                  {lbl}
                </text>
              );
            })}

            {/* Runway strip aligned to real heading */}
            {rwyHeading !== null && (
              <g transform={`rotate(${rwyHeading} 90 90)`}>
                <rect x="83" y="42" width="14" height="96" rx="2" fill="#0B1220" stroke="#E2E8F0" strokeWidth="1" />
                <line x1="90" y1="50" x2="90" y2="130" stroke="#FFFFFF" strokeWidth="1.2" strokeDasharray="5 4" />
              </g>
            )}

            {/* Wind direction arrow (pointing from wind direction into center) */}
            {wdirNum !== null && wspd > 0 && (
              <g transform={`rotate(${wdirNum} 90 90)`}>
                <line x1="90" y1="16" x2="90" y2="38" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
                <polygon points="90,44 84,33 96,33" fill="#FFFFFF" />
              </g>
            )}
          </svg>
          <div className="flex items-center gap-3 text-[10px] font-data text-sky-100/90">
            {rwyLabel && <span className="px-2 py-0.5 rounded bg-black/25 font-bold">{tr('Pista', 'RWY', 'Pista')} {rwyLabel}</span>}
            {headwindKt !== null && crosswindKt !== null && (
              <span>
                {headwindKt >= 0 ? '↓' : '↑'} {Math.abs(headwindKt)} kt · ↔ {crosswindKt} kt
              </span>
            )}
          </div>
        </div>

        {/* Instrument 2: Semicircular Wind Speed Gauge (0–45 kt) */}
        <div className="flex flex-col items-center gap-1">
          <svg viewBox="0 0 180 140" className="w-40 h-32">
            {/* Scale ticks 0..45 kt */}
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45].map((v) => {
              const deg = gaugeAngle(v);
              const rad = ((deg - 90) * Math.PI) / 180;
              const x1 = 90 + 58 * Math.cos(rad);
              const y1 = 88 + 58 * Math.sin(rad);
              const x2 = 90 + 68 * Math.cos(rad);
              const y2 = 88 + 68 * Math.sin(rad);
              const tx = 90 + 46 * Math.cos(rad);
              const ty = 88 + 46 * Math.sin(rad) + 3;
              return (
                <g key={v}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(224,242,254,0.8)" strokeWidth="1.5" />
                  <text x={tx} y={ty} textAnchor="middle" fill="rgba(224,242,254,0.85)" fontSize="9" fontWeight="600">
                    {v}
                  </text>
                </g>
              );
            })}
            <text x="90" y="64" textAnchor="middle" fill="rgba(186,230,253,0.9)" fontSize="11" fontWeight="700">
              kt
            </text>
            {/* Gust marker triangle */}
            {gstAngle !== null && (
              <g transform={`rotate(${gstAngle} 90 88)`}>
                <polygon points="90,26 85,17 95,17" fill="#FBBF24" />
              </g>
            )}
            {/* Main wind speed needle */}
            <g transform={`rotate(${spdAngle} 90 88)`}>
              <line x1="90" y1="88" x2="90" y2="28" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
              <circle cx="90" cy="88" r="7" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2.5" />
            </g>
          </svg>
          <p className="text-[10px] text-sky-100/85 font-semibold">
            {tr('Velocidad del viento', 'Wind speed', 'Velocidade do vento')}
          </p>
        </div>

        {/* Instrument 3: Cloud Ceiling Profile (0–5,000 ft) */}
        <div className="flex flex-col gap-1.5">
          <div className="relative h-36 rounded-xl px-2.5 py-2 flex flex-col justify-between" style={{ background: 'rgba(0,0,0,0.18)' }}>
            {[5000, 4000, 3000, 2000, 1000, 0].map((alt) => (
              <div key={alt} className="flex items-center gap-2 text-[9px] font-data text-sky-100/75">
                <span className="w-10 text-right shrink-0">{alt === 0 ? '0 ft' : alt.toLocaleString()}</span>
                <div className="flex-1 h-px" style={{ background: 'rgba(186,230,253,0.2)' }} />
              </div>
            ))}

            {cloudLayers.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4">
                <span className="px-3 py-1 rounded-full text-[10px] font-bold text-center" style={{ background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(186,230,253,0.3)' }}>
                  {tr('Sin nubes significativas', 'No significant clouds observed', 'Sem nuvens significativas')}
                </span>
              </div>
            ) : (
              cloudLayers.slice(0, 3).map((c, idx) => {
                const pctFromBottom = Math.max(8, Math.min(92, (c.base / 5000) * 100));
                return (
                  <div
                    key={`${c.cover}-${c.base}-${idx}`}
                    className="absolute left-14 right-3 px-2 py-0.5 rounded-md text-[9px] font-bold font-data flex items-center justify-between"
                    style={{
                      bottom: `${pctFromBottom}%`,
                      background: c.cover === 'BKN' || c.cover === 'OVC' ? 'rgba(251,191,36,0.85)' : 'rgba(224,242,254,0.85)',
                      color: '#0F172A',
                    }}
                  >
                    <span>{c.cover}</span>
                    <span>{c.base.toLocaleString()} ft</span>
                  </div>
                );
              })
            )}
          </div>
          <p className="text-[10px] text-center text-sky-100/85 font-semibold">
            {tr('Perfil de nubes (AGL)', 'Cloud ceiling profile (AGL)', 'Perfil de nuvens (AGL)')}
          </p>
        </div>
      </div>

      {/* Raw METAR Bar */}
      {metar.rawOb && (
        <div
          className="rounded-xl px-3 py-2 font-mono text-[11px] leading-relaxed break-words"
          style={{ background: 'rgba(7, 18, 38, 0.72)', border: '1px solid rgba(56,189,248,0.22)', color: '#E0F2FE' }}
        >
          {metar.rawOb}
        </div>
      )}
    </div>
  );
}

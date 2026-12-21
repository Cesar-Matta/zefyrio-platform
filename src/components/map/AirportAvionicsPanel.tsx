"use client";
// AirportAvionicsPanel — Refined cockpit-style visual METAR instrument panel:
//   - Nearest-station banner (for military bases / non-METAR aerodromes)
//   - 6-KPI single-row aviation header (Category, Temp, Wind/Gusts, Visibility, Ceiling, QNH)
//   - Large 360° Compass Rose with real asphalt Runway (threshold stripes + numbers) & Wind Arrow
//   - Sleek 0–45 kt Avionics Wind Speed Arc Gauge with gust marker
//   - 0–5,000 ft Cloud Ceiling Profile + Raw METAR bar
// 100% localized in ES / EN / PT-BR.

import { useState } from 'react';
import { Info, Sun, Cloud } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { metarVisKm } from '@/lib/weather/metarView';
import { formatVisibility } from '@/lib/units';
import { placeHm, zoneLabel } from '@/lib/placeTime';
import { usePlaceClock } from '@/lib/usePlaceClock';
import { normalizeRunways } from '@/lib/airportRunways';

export interface AvionicsCloudLayer {
  cover?: string;
  base?: number | null;
}

export interface AvionicsMetarInput {
  icaoId: string;
  source?: string;
  rawOb?: string;
  /** Seconds since 1970. */
  obsTime?: number;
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
  headingEstimated?: boolean;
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

function parseRunwayInfo(rwy?: AvionicsRunwayInput): { heading: number | null; endA: string; endB: string; label: string | null } {
  if (!rwy?.designator) return { heading: null, endA: '', endB: '', label: null };
  const parts = rwy.designator.split('/').map((s) => s.trim());
  const endA = parts[0] || '';
  const endB = parts[1] || '';
  if (typeof rwy.trueHeading === 'number' && Number.isFinite(rwy.trueHeading)) {
    return { heading: ((rwy.trueHeading % 360) + 360) % 360, endA, endB, label: rwy.designator };
  }
  const m = endA.match(/^(\d{2})/);
  if (m) {
    const hdg = (parseInt(m[1], 10) * 10) % 360;
    return { heading: hdg, endA, endB, label: rwy.designator };
  }
  return { heading: null, endA, endB, label: rwy.designator };
}

function catStyle(fltcat?: string): { bg: string; label: string } {
  const c = (fltcat || 'VFR').toUpperCase();
  if (c === 'LIFR') return { bg: '#9333EA', label: 'LIFR' };
  if (c === 'IFR') return { bg: '#DC2626', label: 'IFR' };
  if (c === 'MVFR') return { bg: '#2563EB', label: 'MVFR' };
  return { bg: '#22C55E', label: 'VFR' };
}

export default function AirportAvionicsPanel({
  metar,
  runways,
}: {
  metar: AvionicsMetarInput;
  runways?: AvionicsRunwayInput[];
}) {
  const { tr } = useTranslation();
  const clock = usePlaceClock();
  const [rwyIdx, setRwyIdx] = useState(0);

  const safeRunways = normalizeRunways(runways ?? []);
  const activeRunway = safeRunways[rwyIdx % Math.max(1, safeRunways.length)];
  const { heading: rwyHeading, endA, endB, label: rwyLabel } = parseRunwayInfo(activeRunway);

  const wspd = typeof metar.wspd === 'number' && Number.isFinite(metar.wspd) ? Math.round(metar.wspd) : 0;
  const wgst = parseGustKt(metar.rawOb, metar.wgst);
  const wdirNum = typeof metar.wdir === 'number' && Number.isFinite(metar.wdir)
    ? ((metar.wdir % 360) + 360) % 360
    : null;
  const qnh = parseQnhHpa(metar.rawOb, metar.altim);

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

  const visKm = metarVisKm(metar);
  const visStr = visKm === null ? '—' : formatVisibility(visKm);

  // Left-side avionics semicircle (0 kt at bottom 170° sweeping clockwise up to 45 kt at 10°)
  const gaugeAngle = (ktVal: number) => {
    const clamped = Math.max(0, Math.min(45, ktVal));
    return 175 + (clamped / 45) * 170;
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
      className="rounded-[22px] p-4 sm:p-5 flex flex-col gap-4 text-white overflow-hidden"
      style={{
        background: 'linear-gradient(155deg, #04326B 0%, #054488 55%, #0652A0 100%)',
        border: '1px solid rgba(125,211,252,0.22)',
        boxShadow: '0 12px 32px rgba(2, 32, 71, 0.32)',
      }}
    >
      {/* Nearest METAR station banner (for military bases / non-METAR aerodromes) */}
      {metar.nearbyStationIcao && typeof metar.nearbyDistanceKm === 'number' && (
        <div
          className="rounded-xl px-3.5 py-2 text-[11px] font-medium flex items-center gap-2"
          style={{ background: 'rgba(255,255,255,0.11)', border: '1px solid rgba(255,255,255,0.18)' }}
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

      {metar.obsTime && (
        <p className="text-[12px] text-sky-100/85">
          {tr('Observado a las', 'Observed at', 'Observado às')} {placeHm(metar.obsTime * 1000, clock)} {zoneLabel(clock)}
        </p>
      )}

      {/* Compact 6-KPI Single Row on Desktop */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {/* 1. Category */}
        <div className="rounded-xl overflow-hidden flex flex-col" style={{ background: 'rgba(3,22,52,0.45)' }}>
          <div className="py-1.5 text-center font-extrabold text-[14px] tracking-wide" style={{ background: cat.bg }}>
            {cat.label}
          </div>
          <div className="py-1.5 px-1 text-center text-[10px] text-sky-100/85 truncate">
            {cat.label === 'VFR'
              ? tr('Sin alertas', 'No warnings', 'Sem alertas')
              : tr('Condición reducida', 'Reduced', 'Reduzida')}
          </div>
        </div>

        {/* 2. Temperature */}
        <div className="rounded-xl p-2 flex flex-col items-center justify-center" style={{ background: 'rgba(3,22,52,0.45)' }}>
          <div className="flex items-center gap-1.5 font-extrabold text-[15px] font-data">
            {cloudLayers.length === 0 ? <Sun className="w-4 h-4 text-amber-300 shrink-0" /> : <Cloud className="w-4 h-4 text-sky-200 shrink-0" />}
            <span>{metar.temp != null ? `${Math.round(metar.temp)} °C` : '—'}</span>
          </div>
          <div className="text-[10px] text-sky-100/80 mt-0.5 truncate max-w-full">
            {skySummary}{metar.dewp != null ? ` · ${Math.round(metar.dewp)}°` : ''}
          </div>
        </div>

        {/* 3. Wind */}
        <div className="rounded-xl overflow-hidden flex flex-col" style={{ background: 'rgba(3,22,52,0.45)' }}>
          <div className="py-1.5 text-center font-extrabold text-[14px] font-data" style={{ background: '#0284C7' }}>
            {windBoxText}
          </div>
          <div className="py-1.5 px-1 text-center text-[10px] font-data text-sky-100/85">
            {wspd === 0 ? tr('Sin viento', 'No wind', 'Sem vento') : wdirNum !== null ? `${wdirNum}°` : tr('Variable', 'Variable', 'Variável')}
          </div>
        </div>

        {/* 4. Visibility */}
        <div className="rounded-xl overflow-hidden flex flex-col" style={{ background: 'rgba(3,22,52,0.45)' }}>
          <div className="py-1.5 text-center font-extrabold text-[14px] font-data" style={{ background: '#16A34A' }}>
            {visStr}
          </div>
          <div className="py-1.5 px-1 text-center text-[10px] text-sky-100/85">
            {tr('Visibilidad', 'Visibility', 'Visibilidade')}
          </div>
        </div>

        {/* 5. Ceiling */}
        <div className="rounded-xl overflow-hidden flex flex-col" style={{ background: 'rgba(3,22,52,0.45)' }}>
          <div
            className="py-1.5 text-center font-extrabold text-[14px] font-data"
            style={{ background: ceilingLayer ? '#D97706' : '#16A34A' }}
          >
            {ceilingLayer ? `${ceilingLayer.base.toLocaleString()} ft` : tr('Ninguno', 'None', 'Nenhum')}
          </div>
          <div className="py-1.5 px-1 text-center text-[10px] text-sky-100/85">
            {tr('Techo', 'Ceiling', 'Teto')}
          </div>
        </div>

        {/* 6. QNH */}
        <div className="rounded-xl p-2 flex flex-col items-center justify-center" style={{ background: 'rgba(3,22,52,0.45)' }}>
          <div className="font-extrabold text-[15px] font-data">
            {qnh ? `${qnh} hPa` : '—'}
          </div>
          <div className="text-[10px] text-sky-100/80 mt-0.5">
            {tr('Presión QNH', 'QNH Pressure', 'Pressão QNH')}
          </div>
        </div>
      </div>

      {/* Balanced Avionics Instruments Deck */}
      <div className="grid grid-cols-1 md:grid-cols-[216px_172px_1fr] gap-4 items-center pt-1">
        {/* Instrument 1: Large 360° Compass Rose + Real Runway Strip */}
        <div className="flex flex-col items-center gap-1.5">
          <svg viewBox="0 0 220 220" className="w-[208px] h-[208px]" role="img" aria-label={tr('Rosa de vientos y orientación de pista', 'Compass rose and runway orientation', 'Rosa dos ventos e orientação da pista')}>
            <circle cx="110" cy="110" r="94" fill="rgba(2,18,44,0.22)" stroke="rgba(186,230,253,0.28)" strokeWidth="1" />
            {/* 72 crisp degree ticks */}
            {Array.from({ length: 72 }).map((_, i) => {
              const deg = i * 5;
              const rad = ((deg - 90) * Math.PI) / 180;
              const isMajor = deg % 30 === 0;
              const isMid = deg % 10 === 0;
              const r1 = isMajor ? 82 : isMid ? 87 : 90;
              const r2 = 94;
              return (
                <line
                  key={deg}
                  x1={110 + r1 * Math.cos(rad)}
                  y1={110 + r1 * Math.sin(rad)}
                  x2={110 + r2 * Math.cos(rad)}
                  y2={110 + r2 * Math.sin(rad)}
                  stroke={isMajor ? 'rgba(224,242,254,0.85)' : 'rgba(186,230,253,0.35)'}
                  strokeWidth={isMajor ? 1.5 : 0.8}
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
              const isCard = deg % 90 === 0;
              return (
                <text
                  key={lbl}
                  x={110 + 70 * Math.cos(rad)}
                  y={110 + 70 * Math.sin(rad) + 4}
                  textAnchor="middle"
                  fill={isCard ? '#FFFFFF' : 'rgba(186,230,253,0.85)'}
                  fontSize={isCard ? '13' : '10'}
                  fontWeight={isCard ? '800' : '600'}
                >
                  {lbl}
                </text>
              );
            })}

            {/* Real Black Asphalt Runway with Piano-Key Threshold Stripes & Runway Numbers */}
            {rwyHeading !== null ? (
              <g data-testid="runway-axis" data-runway={rwyLabel} transform={`rotate(${rwyHeading} 110 110)`}>
                <rect x="99" y="48" width="22" height="124" rx="2.5" fill="#0A0F1A" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
                {/* Top threshold piano keys */}
                <line x1="103" y1="51" x2="103" y2="57" stroke="#FFFFFF" strokeWidth="1.4" />
                <line x1="106.5" y1="51" x2="106.5" y2="57" stroke="#FFFFFF" strokeWidth="1.4" />
                <line x1="113.5" y1="51" x2="113.5" y2="57" stroke="#FFFFFF" strokeWidth="1.4" />
                <line x1="117" y1="51" x2="117" y2="57" stroke="#FFFFFF" strokeWidth="1.4" />
                {/* Bottom threshold piano keys */}
                <line x1="103" y1="163" x2="103" y2="169" stroke="#FFFFFF" strokeWidth="1.4" />
                <line x1="106.5" y1="163" x2="106.5" y2="169" stroke="#FFFFFF" strokeWidth="1.4" />
                <line x1="113.5" y1="163" x2="113.5" y2="169" stroke="#FFFFFF" strokeWidth="1.4" />
                <line x1="117" y1="163" x2="117" y2="169" stroke="#FFFFFF" strokeWidth="1.4" />
                {/* Centerline */}
                <line x1="110" y1="73" x2="110" y2="147" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="6 5" />
                {/* Runway end numbers */}
                {endB && (
                  <text x="110" y="68" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800" transform="rotate(180 110 65)">
                    {endB}
                  </text>
                )}
                {endA && (
                  <text x="110" y="159" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
                    {endA}
                  </text>
                )}
              </g>
            ) : (
              /* Subtle center crosshair when airport has no published runway axis */
              <g opacity="0.35">
                <line x1="110" y1="74" x2="110" y2="146" stroke="#BAE6FD" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="74" y1="110" x2="146" y2="110" stroke="#BAE6FD" strokeWidth="1" strokeDasharray="3 3" />
                <circle cx="110" cy="110" r="4" fill="#38BDF8" />
              </g>
            )}

            {/* Wind Direction Arrow */}
            {wdirNum !== null && wspd > 0 && (
              <g transform={`rotate(${wdirNum} 110 110)`}>
                <line x1="110" y1="14" x2="110" y2="38" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
                <polygon points="110,46 102,32 118,32" fill="#FFFFFF" />
              </g>
            )}
          </svg>

          {/* Runway label / switcher + headwind & crosswind */}
          <div className="flex items-center flex-wrap justify-center gap-2 text-[11px] font-data text-sky-100/90">
            {rwyLabel && (
              safeRunways.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setRwyIdx((i) => (i + 1) % safeRunways.length)}
                  className="min-h-11 px-2.5 py-0.5 rounded-full font-bold transition hover:bg-white/20"
                  style={{ background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.22)' }}
                >
                  {tr('Pista', 'RWY', 'Pista')} {rwyLabel} ↻
                </button>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full font-bold" style={{ background: 'rgba(0,0,0,0.28)' }}>
                  {tr('Pista', 'RWY', 'Pista')} {rwyLabel}
                </span>
              )
            )}
            {headwindKt !== null && crosswindKt !== null && (
              <span className="opacity-90">
                {headwindKt >= 0 ? '↓' : '↑'} {Math.abs(headwindKt)} kt · ↔ {crosswindKt} kt
              </span>
            )}
            {rwyHeading === null && <span>{tr('Sin datos de pista disponibles', 'No runway data available', 'Sem dados de pista disponíveis')}</span>}
            {activeRunway?.headingEstimated && <span>{tr('Eje aproximado por designador', 'Axis estimated from designator', 'Eixo aproximado pelo designador')}</span>}
          </div>
        </div>

        {/* Instrument 2: Sleek Left-Arc Wind Speed Dial (0–45 kt) */}
        <div className="flex flex-col items-center gap-1">
          <svg viewBox="0 0 170 210" className="w-[162px] h-[200px]">
            {/* Subtle arc track */}
            <path
              d="M 118 24 A 82 82 0 0 0 118 186"
              fill="none"
              stroke="rgba(186,230,253,0.22)"
              strokeWidth="2"
            />
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45].map((v) => {
              const deg = gaugeAngle(v);
              const rad = ((deg - 90) * Math.PI) / 180;
              const cx = 122, cy = 105;
              const x1 = cx + 74 * Math.cos(rad);
              const y1 = cy + 74 * Math.sin(rad);
              const x2 = cx + 84 * Math.cos(rad);
              const y2 = cy + 84 * Math.sin(rad);
              const tx = cx + 96 * Math.cos(rad);
              const ty = cy + 96 * Math.sin(rad) + 3.5;
              return (
                <g key={v}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(224,242,254,0.8)" strokeWidth="1.5" />
                  <text x={tx} y={ty} textAnchor="middle" fill="rgba(224,242,254,0.9)" fontSize="10" fontWeight="600">
                    {v}
                  </text>
                </g>
              );
            })}
            <text x="122" y="66" textAnchor="middle" fill="rgba(186,230,253,0.9)" fontSize="12" fontWeight="700">
              kt
            </text>
            {/* Gust marker */}
            {gstAngle !== null && (
              <g transform={`rotate(${gstAngle} 122 105)`}>
                <polygon points="122,22 117,12 127,12" fill="#FBBF24" />
              </g>
            )}
            {/* Main white needle */}
            <g transform={`rotate(${spdAngle} 122 105)`}>
              <line x1="122" y1="105" x2="122" y2="30" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" />
              <circle cx="122" cy="105" r="8.5" fill="#0B1220" stroke="#FFFFFF" strokeWidth="2.5" />
            </g>
          </svg>
          <p className="text-[11px] text-sky-100/85 font-semibold -mt-2">
            {tr('Velocidad del viento', 'Wind speed', 'Velocidade do vento')}
          </p>
        </div>

        {/* Instrument 3: Cloud Ceiling Profile (0–5,000 ft) */}
        <div className="flex flex-col gap-1.5">
          <div className="relative h-[196px] rounded-2xl px-3 py-3 flex flex-col justify-between" style={{ background: 'rgba(2,18,44,0.28)', border: '1px solid rgba(186,230,253,0.14)' }}>
            {[5000, 4000, 3000, 2000, 1000, 0].map((alt) => (
              <div key={alt} className="flex items-center gap-2.5 text-[10px] font-data text-sky-100/80">
                <span className="w-11 text-right shrink-0">{alt === 0 ? '0 ft' : alt.toLocaleString()}</span>
                <div className="flex-1 h-px" style={{ background: 'rgba(186,230,253,0.2)' }} />
              </div>
            ))}

            {cloudLayers.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4">
                <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold text-center" style={{ background: 'rgba(4,26,58,0.85)', border: '1px solid rgba(186,230,253,0.28)' }}>
                  {tr('Sin nubes significativas', 'No significant clouds observed', 'Sem nuvens significativas')}
                </span>
              </div>
            ) : (
              cloudLayers.slice(0, 3).map((c, idx) => {
                const pctFromBottom = Math.max(8, Math.min(92, (c.base / 5000) * 100));
                return (
                  <div
                    key={`${c.cover}-${c.base}-${idx}`}
                    className="absolute left-16 right-4 px-2.5 py-1 rounded-lg text-[10px] font-bold font-data flex items-center justify-between shadow"
                    style={{
                      bottom: `${pctFromBottom}%`,
                      background: c.cover === 'BKN' || c.cover === 'OVC' ? 'rgba(251,191,36,0.92)' : 'rgba(224,242,254,0.92)',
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
          <p className="text-[11px] text-center text-sky-100/85 font-semibold">
            {tr('Perfil de nubes (AGL)', 'Cloud ceiling profile (AGL)', 'Perfil de nuvens (AGL)')}
          </p>
        </div>
      </div>

      {/* Raw METAR Bar */}
      {metar.rawOb && (
        <div
          className="rounded-xl px-3.5 py-2.5 font-mono text-[11px] leading-relaxed break-words"
          style={{ background: 'rgba(4, 15, 34, 0.72)', border: '1px solid rgba(125,211,252,0.2)', color: '#E0F2FE' }}
        >
          {metar.rawOb}
        </div>
      )}
    </div>
  );
}

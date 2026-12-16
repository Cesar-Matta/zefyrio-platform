// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — 9:16 Shareable Flight Story Card (1080 × 1920 PNG)
//
// Generates an Instagram Stories / WhatsApp-ready flight summary card
// purely on client Canvas (0 server cost, works offline).
// ═══════════════════════════════════════════════════════════════════
import type { FlightSessionRow } from '@/lib/api/sessions';
import { flightSeconds, formatHours, hasRealTime } from '@/lib/flightTotals';
import { fromFt } from '@/lib/flightForm';
import { kt } from '@/lib/units';
import type { Locale } from '@/store/useStore';

export interface FlightStoryOptions {
  session: FlightSessionRow;
  droneName: string;
  pilotName: string;
  unit: 'ft' | 'm';
  locale: Locale;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 3 && ctx.measureText(`${s}…`).width > maxW) {
    s = s.slice(0, -1);
  }
  return `${s}…`;
}

export async function shareOrDownloadFlightStory(opts: FlightStoryOptions): Promise<'shared' | 'downloaded'> {
  const { session: s, droneName, pilotName, unit, locale } = opts;
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  // 1. Deep aerospace gradient background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#050b18');
  bg.addColorStop(0.45, '#0b1e3d');
  bg.addColorStop(1, '#041022');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle cyan & indigo ambient glows
  const glow1 = ctx.createRadialGradient(840, 320, 40, 840, 320, 520);
  glow1.addColorStop(0, 'rgba(14, 165, 233, 0.28)');
  glow1.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(220, 1480, 40, 220, 1480, 560);
  glow2.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
  glow2.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Subtle aviation grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  for (let x = 90; x < W; x += 120) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 120; y < H; y += 120) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  const PAD = 76;
  const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  // 2. Top Header: ZEFYRIO badge + date
  roundRect(ctx, PAD, 110, 248, 56, 28);
  ctx.fillStyle = 'rgba(14, 165, 233, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('✦  ZEFYRIO', PAD + 34, 147);

  const dateStr = new Date(s.started_at).toLocaleDateString(locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es-CO', {
    day: '2-digit', month: 'short', year: 'numeric',
  }).toUpperCase();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = `700 24px ${FONT}`;
  const dateW = ctx.measureText(dateStr).width;
  ctx.fillText(dateStr, W - PAD - dateW, 147);

  // 3. Status pill
  const statusColor = s.status === 'NO-GO' ? '#ef4444' : s.status === 'CAUTION' ? '#f59e0b' : '#22c55e';
  const statusLabel = s.status === 'NO-GO'
    ? tr('NO VOLAR AQUÍ', 'DO NOT FLY HERE', 'NÃO VOAR AQUI')
    : s.status === 'CAUTION'
      ? tr('PRECAUCIÓN', 'CAUTION', 'ATENÇÃO')
      : tr('VUELO VERIFICADO', 'VERIFIED FLIGHT', 'VOO VERIFICADO');

  roundRect(ctx, PAD, 224, 340, 52, 26);
  ctx.fillStyle = `${statusColor}28`;
  ctx.fill();
  ctx.strokeStyle = `${statusColor}99`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = statusColor;
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText(`●  ${statusLabel}`, PAD + 26, 258);

  // 4. Location Hero
  const place = s.place_name || tr('Misión RPAS', 'RPAS Mission', 'Missão RPAS');
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 66px ${FONT}`;
  ctx.fillText(fitText(ctx, place, W - PAD * 2), PAD, 370);

  const coordText = s.latitude != null && s.longitude != null
    ? `${s.latitude.toFixed(4)}°, ${s.longitude.toFixed(4)}°`
    : tr('Bitácora de vuelo RPAS', 'RPAS Flight Log', 'Diário de voo RPAS');
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 28px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(coordText, PAD, 425);

  // Drone pill
  roundRect(ctx, PAD, 468, W - PAD * 2, 86, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(tr('AERONAVE', 'AIRCRAFT', 'AERONAVE'), PAD + 28, 502);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText(fitText(ctx, droneName || 'RPAS', W - PAD * 2 - 56), PAD + 28, 538);

  // 5. 4-tile Metrics Grid (2×2)
  const durationLabel = hasRealTime(s) ? formatHours(flightSeconds(s)) : '—';
  const altLabel = s.max_altitude_ft != null ? `${fromFt(s.max_altitude_ft, unit)} ${unit}` : '—';
  const batLabel = s.batteries_used != null ? `${s.batteries_used}` : '1';
  const photosLabel = s.conditions?.mission?.photosCount != null ? `${s.conditions.mission.photosCount}` : '—';

  const tiles = [
    { label: tr('DURACIÓN', 'DURATION', 'DURAÇÃO'), value: durationLabel, accent: '#38bdf8' },
    { label: tr('ALTURA MÁX.', 'MAX ALTITUDE', 'ALTITUDE MÁX.'), value: altLabel, accent: '#34d399' },
    { label: tr('BATERÍAS', 'BATTERIES', 'BATERIAS'), value: batLabel, accent: '#a78bfa' },
    { label: tr('FOTOS / TOMAS', 'PHOTOS', 'FOTOS'), value: photosLabel, accent: '#fbbf24' },
  ];

  const cardW = (W - PAD * 2 - 28) / 2;
  const cardH = 200;
  tiles.forEach((tile, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = PAD + col * (cardW + 28);
    const y = 602 + row * (cardH + 28);

    roundRect(ctx, x, y, cardW, cardH, 32);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.065)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = tile.accent;
    ctx.font = `800 21px ${FONT}`;
    ctx.fillText(tile.label, x + 32, y + 58);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 62px ${FONT}`;
    ctx.fillText(fitText(ctx, tile.value, cardW - 64), x + 32, y + 148);
  });

  // 6. Weather & Conditions Panel
  const wxY = 1076;
  roundRect(ctx, PAD, wxY, W - PAD * 2, 310, 34);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText(tr('CONDICIONES DEL VUELO', 'FLIGHT CONDITIONS', 'CONDIÇÕES DO VOO'), PAD + 36, wxY + 56);

  const windNum = parseFloat(String(s.conditions?.wind ?? ''));
  const gustNum = parseFloat(String(s.conditions?.gusts ?? ''));
  const wxItems = [
    { k: tr('VIENTO', 'WIND', 'VENTO'), v: Number.isFinite(windNum) ? `${kt(windNum)} kt` : '—' },
    { k: tr('RÁFAGAS', 'GUSTS', 'RAJADAS'), v: Number.isFinite(gustNum) ? `${kt(gustNum)} kt` : '—' },
    { k: tr('ÍNDICE KP', 'KP INDEX', 'ÍNDICE KP'), v: s.conditions?.kp != null ? s.conditions.kp.toFixed(1) : '—' },
    { k: tr('TEMP.', 'TEMP.', 'TEMP.'), v: s.conditions?.temp != null ? `${Math.round(s.conditions.temp)}°C` : '—' },
  ];

  const colW = (W - PAD * 2 - 72) / 2;
  wxItems.forEach((it, i) => {
    const c = i % 2;
    const r = Math.floor(i / 2);
    const x = PAD + 36 + c * colW;
    const y = wxY + 122 + r * 92;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(it.k, x, y);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 38px ${FONT}`;
    ctx.fillText(it.v, x, y + 46);
  });

  // 7. Airspace & Risk badge (if available)
  const riskLevel = s.conditions?.mission?.riskLevel;
  const infoY = 1434;
  roundRect(ctx, PAD, infoY, W - PAD * 2, 130, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const airLabel = s.conditions?.airspace?.short || tr('Verificado por el piloto', 'Pilot verified', 'Verificado pelo piloto');
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(tr('ESPACIO AÉREO & SEGURIDAD', 'AIRSPACE & SAFETY', 'ESPAÇO AÉREO & SEGURANÇA'), PAD + 34, infoY + 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 30px ${FONT}`;
  const extraRisk = riskLevel ? ` · ${tr('Riesgo', 'Risk', 'Risco')} ${riskLevel}` : '';
  ctx.fillText(fitText(ctx, `${airLabel}${extraRisk}`, W - PAD * 2 - 68), PAD + 34, infoY + 96);

  // 8. Footer: Pilot + Zefyrio URL
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(PAD, 1690, W - PAD * 2, 2);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(tr('PILOTO RPAS', 'RPAS PILOT', 'PILOTO RPAS'), PAD, 1748);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 36px ${FONT}`;
  ctx.fillText(fitText(ctx, pilotName || 'Piloto Zefyrio', 580), PAD, 1798);

  const urlText = 'zefyrio.nodyt.com';
  ctx.fillStyle = '#38bdf8';
  ctx.font = `700 26px ${FONT}`;
  const urlW = ctx.measureText(urlText).width;
  ctx.fillText(urlText, W - PAD - urlW, 1796);

  // Export PNG blob
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
  );
  const fileName = `zefyrio-flight-${s.started_at.slice(0, 10)}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  // Try native mobile share sheet (Instagram Stories / WhatsApp) first
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({
        files: [file],
        title: `Zefyrio · ${place}`,
      });
      return 'shared';
    }
  } catch {
    // Fall back to direct download if user cancels or platform blocks file share
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

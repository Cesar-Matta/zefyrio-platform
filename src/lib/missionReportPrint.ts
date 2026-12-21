// Printable "Reporte de Misión · Zefyrio" — US Letter (8.5 × 11 in) PDF with
// an executive Master's-thesis-style Cover Page (Page 1) + full technical report (Page 2+),
// 100% localized in Spanish, English, or Brazilian Portuguese.

import type { FlightSessionRow } from '@/lib/api/sessions';
import { signedUrls, type Drone } from '@/lib/api/pilot';
import { hasRealTime, flightSeconds, formatHours } from '@/lib/flightTotals';
import { fromFt, OPERATION_TYPES, CREW_ROLES, labelOf } from '@/lib/flightForm';
import { kt } from '@/lib/units';
import { PREFLIGHT_ITEMS, POSTFLIGHT_ITEMS, countChecked, localizeChecklistItem, type ChecklistItem } from '@/lib/mission';
import { printReportHtml } from '@/lib/printHtml';
import { localizeText } from '@/lib/i18n/localizeDynamic';
import type { VerifiedMissionPayload } from '@/lib/reportVerify';
import type { Locale } from '@/store/useStore';
import QRCode from 'qrcode';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const ktOf = (v: string | number | undefined) => {
  const n = typeof v === 'number' ? v : parseFloat(v ?? '');
  return Number.isFinite(n) ? `${kt(n)} kt` : '—';
};

export interface MissionReportOptions {
  session: FlightSessionRow;
  pilotName?: string | null;
  licenseNumber?: string | null;
  licenseAuthority?: string | null;
  drone?: Drone | null;
  droneLabel?: string | null;
  unit: 'ft' | 'm';
  locale?: Locale;
}

function renderChecklistTable(items: ChecklistItem[], checks: Record<string, boolean> | undefined, locale: Locale): string {
  return items
    .map((it) => {
      const ok = checks?.[it.id] === true;
      const loc = localizeChecklistItem(it, locale);
      return `<tr><td class="chk ${ok ? 'ok' : ''}">${ok ? '✓' : '—'}</td><td><strong>${esc(loc.label)}</strong><span class="hint"> · ${esc(loc.hint)}</span></td></tr>`;
    })
    .join('');
}

function renderPhotosGrid(title: string, paths: string[], urls: Record<string, string>): string {
  const imgs = paths.map((p) => urls[p]).filter(Boolean);
  if (!imgs.length) return '';
  return `<div class="photo-block"><h3>${esc(title)}</h3><div class="photos">${imgs
    .map((u) => `<div class="photo"><img src="${esc(u)}" alt="" /></div>`)
    .join('')}</div></div>`;
}

const MISSION_CSS = `
#zefyrio-print-root .zpr-doc {
  font: 10.5px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
  color: #0f172a;
  background: #ffffff;
  max-width: 8.5in;
  margin: 0 auto;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

/* ─── Page 1: Executive Master's-Thesis-Style Cover Page (US Letter) ─── */
#zefyrio-print-root .cover {
  position: relative;
  min-height: 9.2in;
  break-inside: avoid;
  page-break-inside: avoid;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  overflow: hidden;
  background: #ffffff;
  page-break-after: always;
  break-after: page;
}
#zefyrio-print-root .cover-banner {
  background: linear-gradient(135deg, #071226 0%, #0d2347 58%, #0369a1 100%);
  color: #ffffff;
  padding: 28px 34px 26px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 4px solid #38bdf8;
}
#zefyrio-print-root .cover-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}
#zefyrio-print-root .cover-brand img {
  height: 44px;
  width: auto;
}
#zefyrio-print-root .cover-brand .name {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
#zefyrio-print-root .cover-brand .sub {
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #bae6fd;
  margin-top: 2px;
}
#zefyrio-print-root .cover-folio {
  text-align: right;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
#zefyrio-print-root .cover-folio .code {
  font-size: 12px;
  font-weight: 700;
  color: #38bdf8;
  letter-spacing: 0.06em;
}
#zefyrio-print-root .cover-folio .date {
  font-size: 10.5px;
  color: #e2e8f0;
  margin-top: 3px;
}
#zefyrio-print-root .cover-body {
  padding: 28px 32px 20px;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
#zefyrio-print-root .cover-kicker {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #0284c7;
  margin-bottom: 12px;
}
#zefyrio-print-root .cover-title {
  font-size: 32px;
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -0.025em;
  color: #091326;
  margin: 0 0 12px;
}
#zefyrio-print-root .cover-place {
  font-size: 17px;
  font-weight: 600;
  color: #334155;
  margin: 0 0 6px;
}
#zefyrio-print-root .cover-client {
  font-size: 12.5px;
  color: #64748b;
  margin: 0 0 28px;
}
#zefyrio-print-root .cover-rule {
  height: 2px;
  width: 72px;
  background: linear-gradient(90deg, #0284c7, #38bdf8);
  margin-bottom: 28px;
}
#zefyrio-print-root .cover-kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 24px;
}
#zefyrio-print-root .cover-kpi {
  border: 1px solid #e2e8f0;
  border-top: 3px solid #0284c7;
  border-radius: 8px;
  padding: 12px 14px;
  background: #f8fafc;
}
#zefyrio-print-root .cover-kpi .k {
  font-size: 8.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #64748b;
}
#zefyrio-print-root .cover-kpi .v {
  font-size: 16px;
  font-weight: 800;
  color: #0f172a;
  margin-top: 4px;
}
#zefyrio-print-root .cover-meta {
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  padding: 16px 32px 18px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 28px;
}
#zefyrio-print-root .cover-meta .item .lbl {
  font-size: 8.5px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #64748b;
  font-weight: 700;
}
#zefyrio-print-root .cover-meta .item .val {
  font-size: 12px;
  font-weight: 700;
  color: #0f172a;
  margin-top: 2px;
}
#zefyrio-print-root .cover-verify {
  border-top: 1px solid #cbd5e1;
  background: #ffffff;
  padding: 16px 40px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}
#zefyrio-print-root .cover-verify-text {
  flex: 1;
}
#zefyrio-print-root .cover-verify-badge {
  display: inline-block;
  font-size: 8.5px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #86efac;
  border-radius: 999px;
  padding: 3px 9px;
  margin-bottom: 6px;
}
#zefyrio-print-root .cover-verify-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 800;
  color: #091326;
}
#zefyrio-print-root .cover-verify-desc {
  font-size: 9px;
  color: #475569;
  margin-top: 3px;
  line-height: 1.4;
}
#zefyrio-print-root .cover-qr {
  width: 132px;
  height: 132px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 6px;
  background: #ffffff;
  flex-shrink: 0;
}
#zefyrio-print-root .cover-qr img,
#zefyrio-print-root .cover-qr svg {
  width: 100%;
  height: 100%;
  display: block;
}

/* ─── Page 2+: Technical Report Body ─── */
#zefyrio-print-root .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #091326; padding-bottom: 8px; margin-bottom: 12px; }
#zefyrio-print-root .brand { display: flex; align-items: center; gap: 10px; }
#zefyrio-print-root .brand img { height: 28px; width: auto; }
#zefyrio-print-root .brand h1 { font-size: 14px; margin: 0; letter-spacing: -0.01em; text-transform: uppercase; color: #091326; }
#zefyrio-print-root .brand p { margin: 1px 0 0; font-size: 9px; color: #475569; }
#zefyrio-print-root .folio { text-align: right; }
#zefyrio-print-root .folio .id { font-family: ui-monospace, monospace; font-size: 10.5px; font-weight: 700; color: #0369a1; }
#zefyrio-print-root .folio .dt { font-size: 9px; color: #475569; margin-top: 1px; }
#zefyrio-print-root h2 { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.08em; color: #fff; background: #091326; padding: 5px 9px; margin: 11px 0 6px; border-radius: 4px; }
#zefyrio-print-root h3 { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; margin: 8px 0 4px; }
#zefyrio-print-root .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#zefyrio-print-root .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
#zefyrio-print-root .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; background: #f8fafc; }
#zefyrio-print-root .lbl { font-size: 8px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; font-weight: 700; }
#zefyrio-print-root .val { font-size: 10.5px; font-weight: 700; color: #0f172a; margin-top: 1px; word-break: break-word; }
#zefyrio-print-root .val.mono { font-family: ui-monospace, monospace; font-size: 9.5px; }
#zefyrio-print-root table { width: 100%; border-collapse: collapse; font-size: 9px; }
#zefyrio-print-root td, #zefyrio-print-root th { border: 1px solid #cbd5e1; padding: 3.5px 6px; vertical-align: top; text-align: left; }
#zefyrio-print-root td.chk { width: 22px; text-align: center; font-weight: 800; color: #94a3b8; }
#zefyrio-print-root td.chk.ok { color: #15803d; background: #f0fdf4; }
#zefyrio-print-root .hint { color: #64748b; font-size: 8px; }
#zefyrio-print-root .narrative { border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 9px; background: #fff; min-height: 34px; white-space: pre-wrap; }
#zefyrio-print-root .incident { border: 1px solid #f59e0b; background: #fffbeb; border-radius: 6px; padding: 7px 9px; white-space: pre-wrap; }
#zefyrio-print-root .photo-block { page-break-inside: avoid; margin-top: 6px; }
#zefyrio-print-root .photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
#zefyrio-print-root .photo { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; height: 110px; background: #f1f5f9; }
#zefyrio-print-root .photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
#zefyrio-print-root .sigs-wrap { break-inside: avoid; page-break-inside: avoid; }
#zefyrio-print-root .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 10px; page-break-inside: avoid; }
#zefyrio-print-root .sig { border-top: 1.5px solid #091326; padding-top: 4px; margin-top: 22px; font-size: 9.5px; }
#zefyrio-print-root .sig .role { color: #64748b; font-size: 8.5px; }
#zefyrio-print-root .ft { margin-top: 8px; padding-top: 5px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 8.5px; color: #64748b; }
#zefyrio-print-root .report-section { break-inside: avoid; page-break-inside: avoid; }
#zefyrio-print-root h2, #zefyrio-print-root h3 { break-after: avoid; page-break-after: avoid; }
#zefyrio-print-root tr, #zefyrio-print-root .box, #zefyrio-print-root .photo { break-inside: avoid; page-break-inside: avoid; }
#zefyrio-print-root .narrative, #zefyrio-print-root .incident { orphans: 3; widows: 3; overflow-wrap: anywhere; }
#zefyrio-print-root .cover-meta .val, #zefyrio-print-root .cover-client, #zefyrio-print-root .cover-place { overflow-wrap: anywhere; }
#zefyrio-print-root .cover-banner, #zefyrio-print-root .cover-meta, #zefyrio-print-root .cover-verify { flex-shrink: 0; }
`;

function buildMissionReportBody(
  opts: MissionReportOptions,
  photoUrls: Record<string, string>,
  verifyInfo?: { qrDataUrl: string; sigShort: string; folio: string } | null,
  unverifiedReason: 'stale' | 'busy' | null = null,
): { folio: string; html: string; fileTitle: string; verifyPayload: VerifiedMissionPayload } {
  const { session: s, drone, unit } = opts;
  const locale: Locale = opts.locale ?? 'es';
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const dateLoc = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';

  const fmtDateTime = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleString(dateLoc, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
  const fmtTime = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleTimeString(dateLoc, { hour: '2-digit', minute: '2-digit' }) : '—';
  const fmtDateOnly = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString(dateLoc, { day: '2-digit', month: 'long', year: 'numeric' }) : '—';

  const m = s.conditions?.mission ?? {};
  const c = s.conditions ?? {};
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const pilot = s.pilot_name || opts.pilotName || tr('Piloto al mando', 'Pilot in command', 'Piloto em comando');
  const role = labelOf(CREW_ROLES, s.crew_role, locale) || tr('Piloto al mando', 'Pilot in command', 'Piloto em comando');
  const opType = labelOf(OPERATION_TYPES, s.operation_type, locale) || '—';
  const droneName = opts.droneLabel || s.drone_label || '—';
  const droneSerial = drone?.serial_number ? `${tr('Serie', 'Serial', 'Série')}: ${drone.serial_number}` : '';
  const droneReg = drone?.registration ? `${tr('Matrícula', 'Reg.', 'Matrícula')}: ${drone.registration}` : '';
  const droneMeta = [droneName, droneSerial, droneReg].filter(Boolean).join(' · ');

  const flightTimeStr = hasRealTime(s) ? formatHours(flightSeconds(s)) : '—';
  const missionTotalStr = m.missionMinutes != null && m.missionMinutes > 0
    ? formatHours(m.missionMinutes * 60)
    : m.arrivedAt && s.ended_at && Date.parse(s.ended_at) > Date.parse(m.arrivedAt)
      ? formatHours(Math.round((Date.parse(s.ended_at) - Date.parse(m.arrivedAt)) / 1000))
      : flightTimeStr;

  const coordsStr = s.latitude != null && s.longitude != null
    ? `${s.latitude.toFixed(5)}, ${s.longitude.toFixed(5)}`
    : tr('Sin coordenadas', 'No coordinates', 'Sem coordenadas');
  const altStr = s.max_altitude_ft != null ? `${fromFt(s.max_altitude_ft, unit)} ${unit}` : '—';
  // Only the server assigns official folios; an unsigned copy is marked as such.
  const folio = verifyInfo?.folio ?? tr('SIN VERIFICAR', 'UNVERIFIED', 'NÃO VERIFICADO');
  const hasWeather = c.wind != null || c.gusts != null || c.temp != null || c.kp != null || c.visibility != null;

  const licenseLine = opts.licenseNumber
    ? [opts.licenseAuthority, opts.licenseNumber].filter(Boolean).join(' · ')
    : tr('No registrada', 'Not registered', 'Não registrada');

  const riskLocalized = m.riskLevel === 'ALTO'
    ? tr('ALTO', 'HIGH', 'ALTO')
    : m.riskLevel === 'MEDIO'
      ? tr('MEDIO', 'MEDIUM', 'MÉDIO')
      : m.riskLevel === 'BAJO'
        ? tr('BAJO', 'LOW', 'BAIXO')
        : '—';

  const evidenceHtml = renderPhotosGrid(
    tr('Evidencia fotográfica de la misión', 'Mission photographic evidence', 'Evidência fotográfica da missão'),
    m.evidencePhotos ?? [],
    photoUrls,
  );
  const incidentPhotosHtml = renderPhotosGrid(
    tr('Fotografías del incidente / novedad', 'Incident / occurrence photos', 'Fotos do incidente / ocorrência'),
    m.incidentPhotos ?? [],
    photoUrls,
  );

  const clientLine = [m.company || s.client_job, m.contractNumber ? `${tr('Contrato', 'Contract', 'Contrato')} ${m.contractNumber}` : '']
    .filter(Boolean)
    .join('  ·  ');

  const weatherSummaryPlain = s.weather_attached === false
    ? tr('Vuelo registrado posteriormente sin lectura meteorológica adjunta.', 'Flight logged afterwards without weather snapshot.', 'Voo registrado posteriormente sem leitura meteorológica.')
    : !hasWeather
      ? tr('Sin lectura meteorológica registrada.', 'No weather reading recorded.', 'Sem leitura meteorológica registrada.')
      : `${tr('Viento', 'Wind', 'Vento')}: ${ktOf(c.wind)} · ${tr('Ráfagas', 'Gusts', 'Rajadas')}: ${ktOf(c.gusts)} · Temp: ${c.temp != null ? `${Math.round(c.temp)} °C` : '—'} · ${tr('Visibilidad', 'Visibility', 'Visibilidade')}: ${c.visibility ? `${c.visibility} km` : '—'} · Kp: ${c.kp != null ? c.kp.toFixed(1) : '—'}${c.metarStation ? ` · METAR ${c.metarStation}` : ''}`;

  const airspaceSummaryPlain = c.airspace
    ? `${localizeText(c.airspace.short, locale)}${c.airspace.message ? ` — ${localizeText(c.airspace.message, locale)}` : ''}`
    : tr('No verificado al momento del registro.', 'Not verified when logged.', 'Não verificado no momento do registro.');

  const checklistsSummary = `Pre ${countChecked(m.preflightChecks, PREFLIGHT_ITEMS)}/${PREFLIGHT_ITEMS.length} · Post ${countChecked(m.postflightChecks, POSTFLIGHT_ITEMS)}/${POSTFLIGHT_ITEMS.length}`;

  const verifyPayload: VerifiedMissionPayload = {
    folio,
    startedAt: s.started_at,
    ...(s.ended_at ? { endedAt: s.ended_at } : {}),
    place: s.place_name || tr('Sin nombre', 'Unnamed', 'Sem nome'),
    coords: coordsStr,
    pilot,
    license: licenseLine,
    drone: droneMeta,
    ...(m.company || s.client_job ? { client: m.company || s.client_job || undefined } : {}),
    ...(m.contractNumber ? { contract: m.contractNumber } : {}),
    duration: flightTimeStr,
    maxAlt: altStr,
    flightsBat: `${m.flightsCount ?? 1} · ${s.batteries_used ?? '—'} bat.`,
    media: `${m.photosCount ?? 0} ${tr('fotos', 'photos', 'fotos')} · ${m.videosCount ?? 0} ${tr('videos', 'videos', 'vídeos')}`,
    weather: weatherSummaryPlain,
    airspace: airspaceSummaryPlain,
    ...(m.riskLevel ? { risk: m.riskLevel } : {}),
    ...(m.missionRadiusM ? { radiusM: m.missionRadiusM } : {}),
    checklists: checklistsSummary,
    hasIncident: Boolean(s.incidents?.trim()),
    issuedAt: new Date().toISOString(),
  };

  const verifyBlockHtml = verifyInfo
    ? `<div class="cover-verify">
        <div class="cover-verify-text">
          <div class="cover-verify-badge">✓ ${esc(tr('Verificación criptográfica Zefyrio', 'Zefyrio Cryptographic Verification', 'Verificação criptográfica Zefyrio'))}</div>
          <div class="cover-verify-code">${esc(verifyInfo.folio)}  ·  SHA-256: ${esc(verifyInfo.sigShort)}</div>
          <div class="cover-verify-desc">
            ${esc(tr(
              'Escanea este código QR para confirmar la autenticidad del reporte en la plataforma Zefyrio y comparar su copia oficial.',
              'Scan this QR code to confirm report authenticity on Zefyrio and compare against the official platform copy.',
              'Escaneie este QR para confirmar a autenticidade do relatório na plataforma Zefyrio e comparar com a cópia oficial.'
            ))}
          </div>
        </div>
        <div class="cover-qr"><img src="${esc(verifyInfo.qrDataUrl)}" alt="QR" /></div>
      </div>`
    : `<div class="cover-verify">
        <div class="cover-verify-text">
          <div class="cover-verify-badge">${esc(tr('Copia sin verificación', 'Unverified copy', 'Cópia sem verificação'))}</div>
          <div class="cover-verify-desc">
            ${esc(unverifiedReason === 'busy' ? tr(
              'Generaste muchos reportes verificados en poco tiempo. Vuelve a generarlo en unos 10 minutos para obtener la versión con QR.',
              'You generated many verified reports in a short time. Generate it again in about 10 minutes to get the QR version.',
              'Você gerou muitos relatórios verificados em pouco tempo. Gere-o novamente em cerca de 10 minutos para obter a versão com QR.'
            ) : unverifiedReason === 'stale' ? tr(
              'Este vuelo cambió en otro dispositivo. Actualiza la bitácora y vuelve a generar el reporte para obtener la versión con QR.',
              'This flight changed on another device. Refresh your logbook and generate the report again to get the QR version.',
              'Este voo mudou em outro dispositivo. Atualize o diário de bordo e gere o relatório novamente para obter a versão com QR.'
            ) : tr(
              'Este reporte no se pudo verificar al generarlo (vuelo sin sincronizar, sin conexión o sesión vencida). Genéralo de nuevo con la sesión iniciada y conexión para obtener la versión con QR.',
              'This report could not be verified when generated (flight not synced, no connection or expired session). Generate it again while signed in and online to get the QR version.',
              'Este relatório não pôde ser verificado ao ser gerado (voo não sincronizado, sem conexão ou sessão expirada). Gere-o novamente com sessão iniciada e conexão para obter a versão com QR.'
            ))}
          </div>
        </div>
      </div>`;

  const html = `
  <!-- PAGE 1: EXECUTIVE COVER PAGE (US LETTER) -->
  <section class="cover">
    <div class="cover-banner">
      <div class="cover-brand">
        <img src="${esc(origin)}/logo-dark.png" alt="Zefyrio" />
        <div>
          <div class="name">ZEFYRIO</div>
          <div class="sub">${esc(tr('Centro de Operaciones RPAS', 'RPAS Operations Center', 'Central de Operações RPAS'))}</div>
        </div>
      </div>
      <div class="cover-folio">
        <div class="code">${esc(folio)}</div>
        <div class="date">${esc(fmtDateOnly(s.started_at))}</div>
      </div>
    </div>

    <div class="cover-body">
      <div class="cover-kicker">${esc(tr('Documento técnico oficial de operación', 'Official technical flight operations record', 'Documento técnico oficial de operação'))}</div>
      <h1 class="cover-title">${esc(tr('Reporte de Misión RPAS', 'RPAS Mission Report', 'Relatório de Missão RPAS'))}</h1>
      <p class="cover-place">${esc(s.place_name || tr('Operación aérea no tripulada', 'Unmanned aerial operation', 'Operação aérea não tripulada'))}</p>
      <p class="cover-client">${esc(clientLine || opType)}</p>
      <div class="cover-rule"></div>

      <div class="cover-kpis">
        <div class="cover-kpi">
          <div class="k">${esc(tr('Tiempo de vuelo', 'Flight time', 'Tempo de voo'))}</div>
          <div class="v">${esc(flightTimeStr)}</div>
        </div>
        <div class="cover-kpi">
          <div class="k">${esc(tr('Altura máxima', 'Max altitude', 'Altitude máx.'))}</div>
          <div class="v">${esc(altStr)}</div>
        </div>
        <div class="cover-kpi">
          <div class="k">${esc(tr('Vuelos / Bat.', 'Flights / Bat.', 'Voos / Bat.'))}</div>
          <div class="v">${esc(m.flightsCount ?? 1)} · ${esc(s.batteries_used ?? '—')}</div>
        </div>
        <div class="cover-kpi">
          <div class="k">${esc(tr('Riesgo pre-vuelo', 'Pre-flight risk', 'Risco pré-voo'))}</div>
          <div class="v">${esc(riskLocalized)}</div>
        </div>
      </div>
    </div>

    <div class="cover-meta">
      <div class="item">
        <div class="lbl">${esc(tr('Piloto al mando', 'Pilot in command', 'Piloto em comando'))}</div>
        <div class="val">${esc(pilot)}</div>
      </div>
      <div class="item">
        <div class="lbl">${esc(tr('Licencia RPAS', 'RPAS License', 'Licença RPAS'))}</div>
        <div class="val">${esc(licenseLine)}</div>
      </div>
      <div class="item">
        <div class="lbl">${esc(tr('Aeronave (Dron)', 'Aircraft (Drone)', 'Aeronave (Drone)'))}</div>
        <div class="val">${esc(droneMeta)}</div>
      </div>
      <div class="item">
        <div class="lbl">${esc(tr('Ubicación GPS', 'GPS Coordinates', 'Coordenadas GPS'))}</div>
        <div class="val">${esc(coordsStr)}</div>
      </div>
    </div>
    ${verifyBlockHtml}
  </section>

  <!-- PAGE 2+: FULL TECHNICAL REPORT -->
  <div class="head">
    <div class="brand">
      <img src="${esc(origin)}/logo-light.png" alt="Zefyrio" />
      <div>
        <h1>${esc(tr('Reporte de Misión · Zefyrio', 'Mission Report · Zefyrio', 'Relatório de Missão · Zefyrio'))}</h1>
        <p>${esc(tr('Registro oficial de operación de aeronaves pilotadas a distancia (RPAS)', 'Official remotely piloted aircraft (RPAS) operations record', 'Registro oficial de operação de aeronaves remotamente pilotadas (RPAS)'))}</p>
      </div>
    </div>
    <div class="folio">
      <div class="id">${esc(folio)}</div>
      <div class="dt">${esc(fmtDateOnly(s.started_at))}</div>
    </div>
  </div>

  <h2>1. ${esc(tr('Orden de vuelo y cliente', 'Flight order & client', 'Ordem de voo e cliente'))}</h2>
  <div class="grid4">
    <div class="box"><div class="lbl">${esc(tr('Empresa / Cliente', 'Company / Client', 'Empresa / Cliente'))}</div><div class="val">${esc(m.company || s.client_job || '—')}</div></div>
    <div class="box"><div class="lbl">${esc(tr('Ordenado por', 'Ordered by', 'Solicitado por'))}</div><div class="val">${esc(m.orderedBy || '—')}</div></div>
    <div class="box"><div class="lbl">${esc(tr('N.º Contrato / Orden', 'Contract / Work Order', 'N.º Contrato / Ordem'))}</div><div class="val mono">${esc(m.contractNumber || '—')}</div></div>
    <div class="box"><div class="lbl">${esc(tr('Tipo de operación', 'Operation type', 'Tipo de operação'))}</div><div class="val">${esc(opType)}</div></div>
  </div>

  <h2>2. ${esc(tr('Piloto, tripulación y aeronave', 'Pilot, crew & aircraft', 'Piloto, tripulação e aeronave'))}</h2>
  <div class="grid2">
    <div class="box">
      <div class="lbl">${esc(tr('Piloto al mando', 'Pilot in command', 'Piloto em comando'))} (${esc(role)})</div>
      <div class="val">${esc(pilot)}</div>
      <div class="hint" style="margin-top:2px">${esc(tr('Licencia', 'License', 'Licença'))}: <strong>${esc(licenseLine)}</strong>${s.observer_name ? ` · ${esc(tr('Observador', 'Observer', 'Observador'))}: ${esc(s.observer_name)}` : ''}</div>
    </div>
    <div class="box">
      <div class="lbl">${esc(tr('Aeronave (Dron) y permiso', 'Aircraft (Drone) & permit', 'Aeronave (Drone) e autorização'))}</div>
      <div class="val">${esc(droneMeta)}</div>
      <div class="hint" style="margin-top:2px">${esc(tr('Autorización', 'Authorization', 'Autorização'))}: ${esc([s.permit_authority, s.permit_number].filter(Boolean).join(' · ') || tr('No aplica', 'N/A', 'Não aplicável'))}</div>
    </div>
  </div>

  <h2>3. ${esc(tr('Lugar, tiempos de misión y ejecución', 'Location, mission timings & execution', 'Local, tempos de missão e execução'))}</h2>
  <div class="grid4" style="margin-bottom:6px">
    <div class="box"><div class="lbl">${esc(tr('Lugar', 'Location', 'Local'))}</div><div class="val">${esc(s.place_name || tr('Sin nombre', 'Unnamed', 'Sem nome'))}</div></div>
    <div class="box"><div class="lbl">${esc(tr('Coordenadas', 'Coordinates', 'Coordenadas'))}</div><div class="val mono">${esc(coordsStr)}</div></div>
    <div class="box"><div class="lbl">${esc(tr('Llegada / Checklist', 'Arrival / Checklist', 'Chegada / Checklist'))}</div><div class="val mono">${esc(fmtTime(m.arrivedAt))} / ${esc(fmtTime(m.checklistStartedAt))}</div></div>
    <div class="box"><div class="lbl">${esc(tr('Despegue – Aterrizaje', 'Takeoff – Landing', 'Decolagem – Pouso'))}</div><div class="val mono">${esc(fmtTime(s.started_at))} – ${esc(fmtTime(s.ended_at))}</div></div>
  </div>
  <div class="grid4">
    <div class="box"><div class="lbl">${esc(tr('Tiempo vuelo / misión', 'Flight / mission time', 'Tempo voo / missão'))}</div><div class="val">${esc(flightTimeStr)} / ${esc(missionTotalStr)}</div></div>
    <div class="box"><div class="lbl">${esc(tr('Vuelos / Baterías', 'Flights / Batteries', 'Voos / Baterias'))}</div><div class="val">${esc(m.flightsCount ?? 1)} ${esc(tr('vuelos', 'flights', 'voos'))} · ${esc(s.batteries_used ?? '—')} bat.${s.battery_end_pct != null ? ` (${s.battery_end_pct}%)` : ''}</div></div>
    <div class="box"><div class="lbl">${esc(tr('Altura máxima', 'Max altitude', 'Altitude máxima'))}</div><div class="val">${esc(altStr)}</div></div>
    <div class="box"><div class="lbl">${esc(tr('Capturas', 'Media captures', 'Capturas'))}</div><div class="val">${esc(m.photosCount ?? 0)} ${esc(tr('fotos', 'photos', 'fotos'))} · ${esc(m.videosCount ?? 0)} ${esc(tr('videos', 'videos', 'vídeos'))}</div></div>
  </div>

  <h2>4. ${esc(tr('Qué se hizo y cómo se voló', 'Mission scope & flight method', 'O que foi feito e como voou'))}</h2>
  <div class="narrative">${esc([
    m.missionSummary ? `${tr('Actividad realizada', 'Activity performed', 'Atividade realizada')}: ${m.missionSummary}` : '',
    m.flightMethod ? `${tr('Modo / procedimiento de vuelo', 'Flight mode / method', 'Modo / procedimento de voo')}: ${m.flightMethod}` : '',
    s.notes ? `${tr('Observaciones', 'Remarks', 'Observações')}: ${s.notes}` : '',
    m.importedFrom ? `${tr('Datos importados del dron', 'Imported drone telemetry', 'Dados importados do drone')}: ${m.importedFrom}` : '',
  ].filter(Boolean).join('\n') || tr('Sin observaciones adicionales registradas.', 'No additional remarks recorded.', 'Sem observações adicionais registradas.'))}</div>

  <h2>5. ${esc(tr('Condiciones meteorológicas y espacio aéreo verificados', 'Verified weather & airspace conditions', 'Condições meteorológicas e espaço aéreo verificados'))}</h2>
  <div class="grid2">
    <div class="box">
      <div class="lbl">${esc(tr('Clima al operar', 'Operating weather', 'Clima na operação'))}</div>
      <div class="val" style="font-weight:500;font-size:10px">
        ${s.weather_attached === false
          ? esc(tr('Vuelo registrado posteriormente sin lectura meteorológica adjunta.', 'Flight logged afterwards without weather snapshot.', 'Voo registrado posteriormente sem leitura meteorológica.'))
          : !hasWeather
            ? esc(tr('Sin lectura meteorológica registrada.', 'No weather reading recorded.', 'Sem leitura meteorológica registrada.'))
            : `${esc(tr('Viento', 'Wind', 'Vento'))}: ${esc(ktOf(c.wind))} · ${esc(tr('Ráfagas', 'Gusts', 'Rajadas'))}: ${esc(ktOf(c.gusts))} · Temp: ${c.temp != null ? `${Math.round(c.temp)} °C` : '—'} · ${esc(tr('Visibilidad', 'Visibility', 'Visibilidade'))}: ${c.visibility ? `${esc(c.visibility)} km` : '—'} · Kp: ${c.kp != null ? c.kp.toFixed(1) : '—'}${c.metarStation ? ` · METAR ${esc(c.metarStation)}` : ''}`}
      </div>
    </div>
    <div class="box">
      <div class="lbl">${esc(tr('Espacio aéreo y matriz de riesgo', 'Airspace & risk matrix', 'Espaço aéreo e matriz de risco'))}</div>
      <div class="val" style="font-weight:500;font-size:10px">
        ${c.airspace
          ? `${esc(localizeText(c.airspace.short, locale))}${c.airspace.message ? ` — ${esc(localizeText(c.airspace.message, locale))}` : ''}`
          : esc(tr('No verificado al momento del registro.', 'Not verified when logged.', 'Não verificado no momento do registro.'))}
        ${m.riskLevel ? `<br/><strong>${esc(tr('Evaluación de riesgo', 'Risk assessment', 'Avaliação de risco'))}: ${esc(riskLocalized)}</strong>${m.missionRadiusM ? ` · ${esc(tr('Radio de misión', 'Mission radius', 'Raio da missão'))}: ${esc(m.missionRadiusM)} m` : ''}` : m.missionRadiusM ? `<br/>${esc(tr('Radio de misión', 'Mission radius', 'Raio da missão'))}: ${esc(m.missionRadiusM)} m` : ''}
      </div>
    </div>
  </div>

  <h2>6. ${esc(tr('Checklist de seguridad (Pre-vuelo y Post-vuelo)', 'Safety checklist (Pre-flight & Post-flight)', 'Checklist de segurança (Pré-voo e Pós-voo)'))}</h2>
  <div class="grid2">
    <div>
      <h3>${esc(tr('Pre-vuelo', 'Pre-flight', 'Pré-voo'))}</h3>
      <table><tbody>${renderChecklistTable(PREFLIGHT_ITEMS, m.preflightChecks, locale)}</tbody></table>
    </div>
    <div>
      <h3>${esc(tr('Post-vuelo', 'Post-flight', 'Pós-voo'))}</h3>
      <table><tbody>${renderChecklistTable(POSTFLIGHT_ITEMS, m.postflightChecks, locale)}</tbody></table>
    </div>
  </div>

  <h2>7. ${esc(tr('Incidentes, accidentes y evidencia fotográfica', 'Incidents, accidents & photographic evidence', 'Incidentes, acidentes e evidência fotográfica'))}</h2>
  ${s.incidents
    ? `<div class="incident"><strong>${esc(tr('Incidente / Novedad reportada:', 'Incident / Occurrence reported:', 'Incidente / Ocorrência registrada:'))}</strong>\n${esc(s.incidents)}</div>`
    : `<div class="narrative">${esc(tr('Sin incidentes ni accidentes reportados durante la operación.', 'No incidents or accidents reported during the operation.', 'Sem incidentes ou acidentes registrados durante a operação.'))}</div>`}
  ${evidenceHtml}
  ${incidentPhotosHtml}

  <div class="sigs-wrap">
  <div class="sigs">
    <div>
      <div class="sig">
        <strong>${esc(pilot)}</strong>
        <div class="role">${esc(tr('Piloto al mando · Licencia', 'Pilot in command · License', 'Piloto em comando · Licença'))}: ${esc(licenseLine)}</div>
      </div>
    </div>
    <div>
      <div class="sig">
        <strong>${esc(m.orderedBy || m.company || s.client_job || tr('Responsable / Cliente', 'Client / Supervisor', 'Responsável / Cliente'))}</strong>
        <div class="role">${esc(tr('Firma de conformidad', 'Approval signature', 'Assinatura de conformidade'))} · ${esc(m.contractNumber ? `${tr('Contrato', 'Contract', 'Contrato')} ${m.contractNumber}` : fmtDateOnly(s.started_at))}</div>
      </div>
    </div>
  </div>

  <div class="ft">
    <span>${esc(tr('Reporte de Misión · Zefyrio', 'Mission Report · Zefyrio', 'Relatório de Missão · Zefyrio'))}</span>
    <span>${esc(tr('Generado el', 'Generated on', 'Gerado em'))} ${esc(fmtDateTime(new Date().toISOString()))}</span>
  </div>
  </div>`;

  const fileId = verifyInfo?.folio ?? `${(s.started_at || '').slice(0, 10)}_${tr('sin_verificar', 'unverified', 'nao_verificado')}`;
  const fileTitle = locale === 'en'
    ? `Zefyrio_Mission_Report_${fileId}`
    : locale === 'pt'
      ? `Relatorio_de_Missao_Zefyrio_${fileId}`
      : `Reporte_de_Mision_Zefyrio_${fileId}`;

  // Keep each heading with its complete section when it fits on one sheet.
  // Oversized narratives can continue naturally, with table rows kept intact.
  const groupedHtml = html.replace(
    /(<h2>[1-7]\. [\s\S]*?)(?=<h2>[1-7]\. |<div class="sigs-wrap">)/g,
    '<section class="report-section">$1</section>',
  );
  return { folio, html: groupedHtml, fileTitle, verifyPayload };
}

export async function printMissionReport(opts: MissionReportOptions): Promise<void> {
  const m = opts.session.conditions?.mission;
  const allPaths = [...(m?.evidencePhotos ?? []), ...(m?.incidentPhotos ?? [])];
  const photoUrls = allPaths.length ? await signedUrls(allPaths).catch(() => ({})) : {};

  // First build payload to sign with server HMAC-SHA256 & generate scannable QR code
  const draft = buildMissionReportBody(opts, photoUrls, null);
  let verifyInfo: { qrDataUrl: string; sigShort: string; folio: string } | null = null;
  let unverifiedReason: 'stale' | 'busy' | null = null;
  // A flight that isn't on the server yet (or has an unsynced edit) can't be verified.
  const synced = !opts.session._local && !opts.session._pending && !opts.session._editPending;
  if (synced) try {
    const res = await fetch('/api/verify/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: opts.session.id, payload: draft.verifyPayload }),
    });
    unverifiedReason = res.status === 409 ? 'stale' : res.status === 429 ? 'busy' : null;
    if (res.ok) {
      const { folio, shortUrl, stored, token, sigShort } = (await res.json()) as {
        folio?: string;
        shortUrl?: string;
        stored?: boolean;
        token?: string;
        sigShort?: string;
      };
      if (folio && sigShort && ((stored && shortUrl) || token)) {
        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://zefyrio.nodyt.com';
        const verifyUrl = stored && shortUrl
          ? `${origin}${shortUrl}`
          : `${origin}/verify?t=${encodeURIComponent(token!)}`;
        const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
          width: 512,
          margin: 4,
          errorCorrectionLevel: 'M',
          color: { dark: '#000000', light: '#ffffff' },
        });
        verifyInfo = { qrDataUrl, sigShort, folio };
      }
    }
  } catch {
    // Offline fallback: print report cleanly without QR if signing endpoint unreachable
  }

  const { html, fileTitle } = verifyInfo || unverifiedReason ? buildMissionReportBody(opts, photoUrls, verifyInfo, unverifiedReason) : draft;

  printReportHtml({
    title: fileTitle,
    pageCss: '@page { size: letter portrait; margin: 14mm; }',
    scopedCss: MISSION_CSS,
    bodyHtml: html,
    lang: opts.locale ?? 'es',
  });
}

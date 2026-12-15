// Printable "Reporte de Misión · Zefyrio" (A4 portrait PDF via top-level @media print).
// Includes Zefyrio logo, pilot license, flight order & contract, mission stopwatch timings,
// drone & execution stats, weather & airspace, pre/post checklists, incidents, photos & signature block.

import type { FlightSessionRow } from '@/lib/api/sessions';
import { signedUrls, type Drone } from '@/lib/api/pilot';
import { hasRealTime, flightSeconds, formatHours } from '@/lib/flightTotals';
import { fromFt, OPERATION_TYPES, CREW_ROLES, labelOf } from '@/lib/flightForm';
import { kt } from '@/lib/units';
import { PREFLIGHT_ITEMS, POSTFLIGHT_ITEMS, type ChecklistItem } from '@/lib/mission';
import { printReportHtml } from '@/lib/printHtml';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const fmtDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('es', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const fmtTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) : '—';

const fmtDateOnly = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' }) : '—';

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
}

function renderChecklistTable(items: ChecklistItem[], checks?: Record<string, boolean>): string {
  return items
    .map((it) => {
      const ok = checks?.[it.id] === true;
      return `<tr><td class="chk ${ok ? 'ok' : ''}">${ok ? '✓' : '—'}</td><td><strong>${esc(it.label)}</strong><span class="hint"> · ${esc(it.hint)}</span></td></tr>`;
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
#zefyrio-print-root .zpr-doc { font: 10.5px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: #0f172a; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
#zefyrio-print-root .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2.5px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; }
#zefyrio-print-root .brand { display: flex; align-items: center; gap: 10px; }
#zefyrio-print-root .brand img { height: 34px; width: auto; }
#zefyrio-print-root .brand h1 { font-size: 16px; margin: 0; letter-spacing: -0.02em; text-transform: uppercase; }
#zefyrio-print-root .brand p { margin: 1px 0 0; font-size: 9.5px; color: #475569; }
#zefyrio-print-root .folio { text-align: right; }
#zefyrio-print-root .folio .id { font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; color: #0369a1; }
#zefyrio-print-root .folio .dt { font-size: 9.5px; color: #475569; margin-top: 2px; }
#zefyrio-print-root h2 { font-size: 10px; text-transform: uppercase; letter-spacing: 0.07em; color: #fff; background: #0f172a; padding: 4px 8px; margin: 10px 0 6px; border-radius: 4px; }
#zefyrio-print-root h3 { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; margin: 8px 0 4px; }
#zefyrio-print-root .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#zefyrio-print-root .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
#zefyrio-print-root .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; background: #f8fafc; }
#zefyrio-print-root .lbl { font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; font-weight: 600; }
#zefyrio-print-root .val { font-size: 11px; font-weight: 700; color: #0f172a; margin-top: 1px; word-break: break-word; }
#zefyrio-print-root .val.mono { font-family: ui-monospace, monospace; font-size: 10px; }
#zefyrio-print-root table { width: 100%; border-collapse: collapse; font-size: 9.5px; }
#zefyrio-print-root td, #zefyrio-print-root th { border: 1px solid #cbd5e1; padding: 3.5px 6px; vertical-align: top; text-align: left; }
#zefyrio-print-root td.chk { width: 22px; text-align: center; font-weight: 800; color: #94a3b8; }
#zefyrio-print-root td.chk.ok { color: #15803d; background: #f0fdf4; }
#zefyrio-print-root .hint { color: #64748b; font-size: 8.5px; }
#zefyrio-print-root .narrative { border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 9px; background: #fff; min-height: 36px; white-space: pre-wrap; }
#zefyrio-print-root .incident { border: 1px solid #f59e0b; background: #fffbeb; border-radius: 6px; padding: 7px 9px; white-space: pre-wrap; }
#zefyrio-print-root .photo-block { page-break-inside: avoid; margin-top: 6px; }
#zefyrio-print-root .photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
#zefyrio-print-root .photo { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; height: 110px; background: #f1f5f9; }
#zefyrio-print-root .photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
#zefyrio-print-root .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 18px; page-break-inside: avoid; }
#zefyrio-print-root .sig { border-top: 1px solid #0f172a; padding-top: 5px; margin-top: 34px; font-size: 9.5px; }
#zefyrio-print-root .sig .role { color: #64748b; font-size: 8.5px; }
#zefyrio-print-root .ft { margin-top: 14px; padding-top: 6px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 8.5px; color: #64748b; }
`;

function buildMissionReportBody(opts: MissionReportOptions, photoUrls: Record<string, string>): { folio: string; html: string } {
  const { session: s, drone, unit } = opts;
  const m = s.conditions?.mission ?? {};
  const c = s.conditions ?? {};
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const pilot = s.pilot_name || opts.pilotName || 'Piloto al mando';
  const role = labelOf(CREW_ROLES, s.crew_role) || 'Piloto al mando';
  const opType = labelOf(OPERATION_TYPES, s.operation_type) || '—';
  const droneName = opts.droneLabel || s.drone_label || '—';
  const droneSerial = drone?.serial_number ? `Serie: ${drone.serial_number}` : '';
  const droneReg = drone?.registration ? `Matrícula: ${drone.registration}` : '';
  const droneMeta = [droneName, droneSerial, droneReg].filter(Boolean).join(' · ');

  const flightTimeStr = hasRealTime(s) ? formatHours(flightSeconds(s)) : '—';
  const missionTotalStr = m.missionMinutes != null && m.missionMinutes > 0
    ? formatHours(m.missionMinutes * 60)
    : m.arrivedAt && s.ended_at && Date.parse(s.ended_at) > Date.parse(m.arrivedAt)
      ? formatHours(Math.round((Date.parse(s.ended_at) - Date.parse(m.arrivedAt)) / 1000))
      : flightTimeStr;

  const coordsStr = s.latitude != null && s.longitude != null
    ? `${s.latitude.toFixed(5)}, ${s.longitude.toFixed(5)}`
    : 'Sin coordenadas';
  const altStr = s.max_altitude_ft != null ? `${fromFt(s.max_altitude_ft, unit)} ${unit}` : '—';
  const startDateObj = new Date(s.started_at);
  const dateStamp = Number.isFinite(startDateObj.getTime())
    ? startDateObj.toISOString().slice(0, 10).replace(/-/g, '')
    : new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const folio = `ZEF-${dateStamp}-${s.id.slice(0, 4).toUpperCase()}`;
  const hasWeather = c.wind != null || c.gusts != null || c.temp != null || c.kp != null || c.visibility != null;

  const licenseLine = opts.licenseNumber
    ? [opts.licenseAuthority, opts.licenseNumber].filter(Boolean).join(' · ')
    : 'No registrada';

  const evidenceHtml = renderPhotosGrid('Evidencia fotográfica de la misión', m.evidencePhotos ?? [], photoUrls);
  const incidentPhotosHtml = renderPhotosGrid('Fotografías del incidente / novedad', m.incidentPhotos ?? [], photoUrls);

  const html = `
  <div class="head">
    <div class="brand">
      <img src="${esc(origin)}/logo-light.png" alt="Zefyrio" />
      <div>
        <h1>Reporte de Misión · Zefyrio</h1>
        <p>Registro oficial de operación de aeronaves pilotadas a distancia (RPAS)</p>
      </div>
    </div>
    <div class="folio">
      <div class="id">${esc(folio)}</div>
      <div class="dt">${esc(fmtDateOnly(s.started_at))}</div>
    </div>
  </div>

  <h2>1. Orden de vuelo y cliente</h2>
  <div class="grid4">
    <div class="box"><div class="lbl">Empresa / Cliente</div><div class="val">${esc(m.company || s.client_job || '—')}</div></div>
    <div class="box"><div class="lbl">Ordenado por</div><div class="val">${esc(m.orderedBy || '—')}</div></div>
    <div class="box"><div class="lbl">N.º Contrato / Orden</div><div class="val mono">${esc(m.contractNumber || '—')}</div></div>
    <div class="box"><div class="lbl">Tipo de operación</div><div class="val">${esc(opType)}</div></div>
  </div>

  <h2>2. Piloto, tripulación y aeronave</h2>
  <div class="grid2">
    <div class="box">
      <div class="lbl">Piloto al mando (${esc(role)})</div>
      <div class="val">${esc(pilot)}</div>
      <div class="hint" style="margin-top:2px">Licencia: <strong>${esc(licenseLine)}</strong>${s.observer_name ? ` · Observador: ${esc(s.observer_name)}` : ''}</div>
    </div>
    <div class="box">
      <div class="lbl">Aeronave (Dron) y permiso</div>
      <div class="val">${esc(droneMeta)}</div>
      <div class="hint" style="margin-top:2px">Autorización: ${esc([s.permit_authority, s.permit_number].filter(Boolean).join(' · ') || 'No aplica')}</div>
    </div>
  </div>

  <h2>3. Lugar, tiempos de misión y ejecución</h2>
  <div class="grid4" style="margin-bottom:6px">
    <div class="box"><div class="lbl">Lugar</div><div class="val">${esc(s.place_name || 'Sin nombre')}</div></div>
    <div class="box"><div class="lbl">Coordenadas</div><div class="val mono">${esc(coordsStr)}</div></div>
    <div class="box"><div class="lbl">Llegada / Checklist</div><div class="val mono">${esc(fmtTime(m.arrivedAt))} / ${esc(fmtTime(m.checklistStartedAt))}</div></div>
    <div class="box"><div class="lbl">Despegue – Aterrizaje</div><div class="val mono">${esc(fmtTime(s.started_at))} – ${esc(fmtTime(s.ended_at))}</div></div>
  </div>
  <div class="grid4">
    <div class="box"><div class="lbl">Tiempo vuelo / misión</div><div class="val">${esc(flightTimeStr)} / ${esc(missionTotalStr)}</div></div>
    <div class="box"><div class="lbl">Vuelos / Baterías</div><div class="val">${esc(m.flightsCount ?? 1)} vuelos · ${esc(s.batteries_used ?? '—')} bat.${s.battery_end_pct != null ? ` (${s.battery_end_pct}%)` : ''}</div></div>
    <div class="box"><div class="lbl">Altura máxima</div><div class="val">${esc(altStr)}</div></div>
    <div class="box"><div class="lbl">Capturas</div><div class="val">${esc(m.photosCount ?? 0)} fotos · ${esc(m.videosCount ?? 0)} videos</div></div>
  </div>

  <h2>4. Qué se hizo y cómo se voló</h2>
  <div class="narrative">${esc([
    m.missionSummary ? `Actividad realizada: ${m.missionSummary}` : '',
    m.flightMethod ? `Modo / procedimiento de vuelo: ${m.flightMethod}` : '',
    s.notes ? `Observaciones: ${s.notes}` : '',
    m.importedFrom ? `Datos importados del dron: ${m.importedFrom}` : '',
  ].filter(Boolean).join('\n') || 'Sin observaciones adicionales registradas.')}</div>

  <h2>5. Condiciones meteorológicas y espacio aéreo verificados</h2>
  <div class="grid2">
    <div class="box">
      <div class="lbl">Clima al operar</div>
      <div class="val" style="font-weight:500;font-size:10px">
        ${s.weather_attached === false
          ? 'Vuelo registrado posteriormente sin lectura meteorológica adjunta.'
          : !hasWeather
            ? 'Sin lectura meteorológica registrada.'
            : `Viento: ${esc(ktOf(c.wind))} · Ráfagas: ${esc(ktOf(c.gusts))} · Temp: ${c.temp != null ? `${Math.round(c.temp)} °C` : '—'} · Visibilidad: ${c.visibility ? `${esc(c.visibility)} km` : '—'} · Kp: ${c.kp != null ? c.kp.toFixed(1) : '—'}${c.metarStation ? ` · METAR ${esc(c.metarStation)}` : ''}`}
      </div>
    </div>
    <div class="box">
      <div class="lbl">Espacio aéreo y matriz de riesgo</div>
      <div class="val" style="font-weight:500;font-size:10px">
        ${c.airspace ? `${esc(c.airspace.short)}${c.airspace.message ? ` — ${esc(c.airspace.message)}` : ''}` : 'No verificado al momento del registro.'}
        ${m.riskLevel ? `<br/><strong>Evaluación de riesgo: ${esc(m.riskLevel)}</strong>${m.missionRadiusM ? ` · Radio de misión: ${esc(m.missionRadiusM)} m` : ''}` : m.missionRadiusM ? `<br/>Radio de misión: ${esc(m.missionRadiusM)} m` : ''}
      </div>
    </div>
  </div>

  <h2>6. Checklist de seguridad (Pre-vuelo y Post-vuelo)</h2>
  <div class="grid2">
    <div>
      <h3>Pre-vuelo</h3>
      <table><tbody>${renderChecklistTable(PREFLIGHT_ITEMS, m.preflightChecks)}</tbody></table>
    </div>
    <div>
      <h3>Post-vuelo</h3>
      <table><tbody>${renderChecklistTable(POSTFLIGHT_ITEMS, m.postflightChecks)}</tbody></table>
    </div>
  </div>

  <h2>7. Incidentes, accidentes y evidencia fotográfica</h2>
  ${s.incidents
    ? `<div class="incident"><strong>Incidente / Novedad reportada:</strong>\n${esc(s.incidents)}</div>`
    : `<div class="narrative">Sin incidentes ni accidentes reportados durante la operación.</div>`}
  ${evidenceHtml}
  ${incidentPhotosHtml}

  <div class="sigs">
    <div>
      <div class="sig">
        <strong>${esc(pilot)}</strong>
        <div class="role">Piloto al mando · Licencia: ${esc(licenseLine)}</div>
      </div>
    </div>
    <div>
      <div class="sig">
        <strong>${esc(m.orderedBy || m.company || s.client_job || 'Responsable / Cliente')}</strong>
        <div class="role">Firma de conformidad · ${esc(m.contractNumber ? `Contrato ${m.contractNumber}` : fmtDateOnly(s.started_at))}</div>
      </div>
    </div>
  </div>

  <div class="ft">
    <span>Reporte de Misión · Zefyrio</span>
    <span>Generado el ${esc(fmtDateTime(new Date().toISOString()))}</span>
  </div>`;

  return { folio, html };
}

export async function printMissionReport(opts: MissionReportOptions): Promise<void> {
  const m = opts.session.conditions?.mission;
  const allPaths = [...(m?.evidencePhotos ?? []), ...(m?.incidentPhotos ?? [])];
  const photoUrls = allPaths.length ? await signedUrls(allPaths).catch(() => ({})) : {};
  const { folio, html } = buildMissionReportBody(opts, photoUrls);

  await printReportHtml({
    title: `Reporte_de_Mision_Zefyrio_${folio}`,
    pageCss: '@page { size: A4 portrait; margin: 12mm; }',
    scopedCss: MISSION_CSS,
    bodyHtml: html,
  });
}

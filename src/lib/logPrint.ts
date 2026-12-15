// Printable Official RPAS Flight Logbook — US Letter Landscape (11 × 8.5 in)
// Premium aerospace header, KPI summary strip, clean readable columns,
// page/carried/cumulative totals, 100% localized in ES / EN / PT-BR.
import type { FlightSessionRow } from '@/lib/api/sessions';
import { hasRealTime, flightSeconds } from '@/lib/flightTotals';
import { kt } from '@/lib/units';
import { fromFt } from '@/lib/flightForm';
import { printReportHtml } from '@/lib/printHtml';
import { localizeText } from '@/lib/i18n/localizeDynamic';
import type { Locale } from '@/store/useStore';

const ROWS_PER_PAGE = 10;

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ktOf = (v: string | number | undefined) => {
  const n = typeof v === 'number' ? v : parseFloat(v ?? '');
  return Number.isFinite(n) ? `${kt(n)} kt` : '';
};
const clip = (t: string | null | undefined, max: number) => {
  const v = t ?? '';
  return v.length > max ? `${v.slice(0, max - 1)}…` : v;
};
const minutesStr = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;

export interface PrintOptions {
  pilotName: string | null;
  droneName: (s: FlightSessionRow) => string | null;
  unit: 'ft' | 'm';
  locale?: Locale;
}

const LOG_CSS = `
#zefyrio-print-root .zpr-doc {
  font: 10px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
  color: #0f172a;
  background: #ffffff;
  max-width: 10.6in;
  margin: 0 auto;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
#zefyrio-print-root .page {
  page-break-after: always;
  break-after: page;
  padding-bottom: 6px;
}
#zefyrio-print-root .page:last-child {
  page-break-after: auto;
  break-after: auto;
}
#zefyrio-print-root .banner {
  background: linear-gradient(135deg, #071226 0%, #0d2347 58%, #0369a1 100%);
  color: #ffffff;
  padding: 16px 22px;
  border-radius: 10px;
  border-bottom: 3.5px solid #38bdf8;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
#zefyrio-print-root .brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
#zefyrio-print-root .brand img {
  height: 32px;
  width: auto;
}
#zefyrio-print-root .brand h1 {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
#zefyrio-print-root .brand p {
  font-size: 9.5px;
  margin: 2px 0 0;
  color: #bae6fd;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
#zefyrio-print-root .meta {
  text-align: right;
  font-size: 10px;
  color: #e2e8f0;
}
#zefyrio-print-root .meta strong {
  display: block;
  font-size: 12px;
  color: #ffffff;
}
#zefyrio-print-root .kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 12px;
}
#zefyrio-print-root .kpi {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-top: 3px solid #0284c7;
  border-radius: 8px;
  padding: 8px 12px;
}
#zefyrio-print-root .kpi .k {
  font-size: 8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #64748b;
}
#zefyrio-print-root .kpi .v {
  font-size: 14px;
  font-weight: 800;
  color: #091326;
  margin-top: 2px;
}
#zefyrio-print-root table.log {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  overflow: hidden;
  table-layout: fixed;
}
#zefyrio-print-root table.log thead th {
  background: #091326;
  color: #ffffff;
  font-size: 8.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 7px 6px;
  text-align: left;
  border-right: 1px solid rgba(255, 255, 255, 0.12);
}
#zefyrio-print-root table.log thead th:last-child { border-right: none; }
#zefyrio-print-root table.log tbody td {
  padding: 6px 6px;
  vertical-align: top;
  border-top: 1px solid #e2e8f0;
  border-right: 1px solid #f1f5f9;
  font-size: 9.5px;
  overflow-wrap: break-word;
}
#zefyrio-print-root table.log tbody td:last-child { border-right: none; }
#zefyrio-print-root table.log tbody tr:nth-child(even) { background: #f8fafc; }
#zefyrio-print-root td.n, #zefyrio-print-root td.c { text-align: center; white-space: nowrap; }
#zefyrio-print-root .sub { display: block; font-size: 8.5px; color: #64748b; margin-top: 1px; }
#zefyrio-print-root .pill {
  display: inline-block;
  padding: 1.5px 6px;
  border-radius: 999px;
  font-size: 8.5px;
  font-weight: 700;
  background: #e0f2fe;
  color: #0369a1;
}
#zefyrio-print-root .pill.warn { background: #fef3c7; color: #b45309; }
#zefyrio-print-root .pill.bad { background: #fee2e2; color: #b91c1c; }
#zefyrio-print-root .pill.ok { background: #dcfce7; color: #15803d; }
#zefyrio-print-root .totals-bar {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 10px;
}
#zefyrio-print-root .tot-box {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 6px 12px;
  text-align: right;
}
#zefyrio-print-root .tot-box.accent {
  background: #091326;
  border-color: #091326;
  color: #ffffff;
}
#zefyrio-print-root .tot-box .k {
  font-size: 8px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #64748b;
  font-weight: 700;
}
#zefyrio-print-root .tot-box.accent .k { color: #bae6fd; }
#zefyrio-print-root .tot-box .v {
  font-size: 12px;
  font-weight: 800;
  margin-top: 1px;
}
#zefyrio-print-root .ft {
  margin-top: 10px;
  padding-top: 6px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  color: #64748b;
  font-size: 8.5px;
}
`;

export function printLog(rows: FlightSessionRow[], opts: PrintOptions): void {
  const locale: Locale = opts.locale ?? 'es';
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const dateLoc = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';

  const hm = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString(dateLoc, { hour: '2-digit', minute: '2-digit' }) : '');
  const day = (iso: string) => new Date(iso).toLocaleDateString(dateLoc, { day: '2-digit', month: 'short', year: 'numeric' });

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const flights = [...rows].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
  const pages: FlightSessionRow[][] = [];
  for (let i = 0; i < flights.length; i += ROWS_PER_PAGE) pages.push(flights.slice(i, i + ROWS_PER_PAGE));
  if (pages.length === 0) pages.push([]);

  const totalMinAll = flights.reduce((a, s) => a + (hasRealTime(s) ? Math.round(flightSeconds(s) / 60) : 0), 0);
  const totalBatAll = flights.reduce((a, s) => a + (s.batteries_used ?? 0), 0);
  const maxAltFtAll = flights.reduce((m, s) => (s.max_altitude_ft != null && s.max_altitude_ft > m ? s.max_altitude_ft : m), 0);
  const periodLabel = flights.length
    ? `${day(flights[0].started_at)} – ${day(flights[flights.length - 1].started_at)}`
    : '—';

  const COLS = [11, 6, 13, 14, 13, 13, 12, 6, 12].map((w) => `<col style="width:${w}%">`).join('');

  let carried = 0;
  const bodyHtml = pages.map((page, p) => {
    const pageMin = page.reduce((a, s) => a + (hasRealTime(s) ? Math.round(flightSeconds(s) / 60) : 0), 0);
    const brought = carried;
    carried += pageMin;

    const trs = page.map((s) => {
      const c = s.conditions ?? {};
      const min = hasRealTime(s) ? `${Math.round(flightSeconds(s) / 60)} min` : '—';
      const airText = localizeText(c.airspace?.short, locale) || tr('No verificado', 'Unverified', 'Não verificado');
      const airClass = c.airspace?.level === 'NO-GO' ? 'bad' : c.airspace?.level === 'CAUTION' ? 'warn' : c.airspace?.level === 'GO' ? 'ok' : '';
      const permit = [s.permit_authority, s.permit_number].filter(Boolean).join(' ');
      const wx = s.weather_attached === false
        ? tr('Sin clima', 'No weather', 'Sem clima')
        : [
            ktOf(c.wind) && `${tr('V', 'W', 'V')} ${ktOf(c.wind)}`,
            ktOf(c.gusts) && `${tr('R', 'G', 'R')} ${ktOf(c.gusts)}`,
            c.kp != null && `Kp ${c.kp.toFixed(1)}`,
          ].filter(Boolean).join(' · ') || '—';
      const checks = s.preflight_done == null && s.airspace_checked == null
        ? '—'
        : `${s.preflight_done ? '✓' : '—'} / ${s.airspace_checked ? '✓' : '—'}`;
      const alt = s.max_altitude_ft != null ? `${fromFt(s.max_altitude_ft, opts.unit)} ${opts.unit}` : '—';
      const place = s.place_name ?? (s.latitude != null && s.longitude != null ? `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}` : '—');
      const pilotCell = s.pilot_name || opts.pilotName || '—';
      const droneCell = opts.droneName(s) || '—';
      const notes = [
        s.incidents && `${tr('Incidente', 'Incident', 'Incidente')}: ${s.incidents}`,
        s.notes,
        s.battery_end_pct != null && `${tr('Bat. final', 'End bat.', 'Bat. final')} ${s.battery_end_pct}%`,
      ].filter(Boolean).join(' · ') || '—';

      return `<tr>
        <td><strong>${esc(day(s.started_at))}</strong><span class="sub">${esc(hm(s.started_at))} – ${esc(hm(s.ended_at))}</span></td>
        <td class="n"><strong>${esc(min)}</strong><span class="sub">${esc(alt)}</span></td>
        <td><strong>${esc(clip(pilotCell, 32))}</strong><span class="sub">${esc(clip(droneCell, 32))}</span></td>
        <td><strong>${esc(clip(place, 42))}</strong>${s.client_job ? `<span class="sub">${esc(clip(s.client_job, 38))}</span>` : ''}</td>
        <td><span class="pill ${airClass}">${esc(clip(airText, 26))}</span>${permit ? `<span class="sub">${esc(clip(permit, 30))}</span>` : ''}</td>
        <td>${esc(clip(wx, 45))}</td>
        <td class="c">${esc(checks)}</td>
        <td class="c">${esc(s.batteries_used ?? '—')}</td>
        <td>${esc(clip(notes, 90))}</td>
      </tr>`;
    }).join('');

    return `<section class="page">
      <div class="banner">
        <div class="brand">
          <img src="${esc(origin)}/logo-dark.png" alt="Zefyrio" />
          <div>
            <h1>${esc(tr('Bitácora Oficial de Vuelos RPAS', 'Official RPAS Flight Logbook', 'Diário Oficial de Voos RPAS'))}</h1>
            <p>${esc(tr('Registro cronológico de operaciones aéreas · Zefyrio', 'Chronological flight operations record · Zefyrio', 'Registro cronológico de operações aéreas · Zefyrio'))}</p>
          </div>
        </div>
        <div class="meta">
          <strong>${esc(opts.pilotName || tr('Piloto RPAS', 'RPAS Pilot', 'Piloto RPAS'))}</strong>
          <span>${esc(tr(`Página ${p + 1} de ${pages.length}`, `Page ${p + 1} of ${pages.length}`, `Página ${p + 1} de ${pages.length}`))}</span>
        </div>
      </div>

      ${p === 0 ? `
      <div class="kpis">
        <div class="kpi"><div class="k">${esc(tr('Total de vuelos', 'Total flights', 'Total de voos'))}</div><div class="v">${flights.length}</div></div>
        <div class="kpi"><div class="k">${esc(tr('Horas acumuladas', 'Total flight time', 'Horas acumuladas'))}</div><div class="v">${esc(minutesStr(totalMinAll))}</div></div>
        <div class="kpi"><div class="k">${esc(tr('Baterías / Alt. máx.', 'Batteries / Max alt.', 'Baterias / Alt. máx.'))}</div><div class="v">${totalBatAll} · ${maxAltFtAll > 0 ? `${fromFt(maxAltFtAll, opts.unit)} ${opts.unit}` : '—'}</div></div>
        <div class="kpi"><div class="k">${esc(tr('Periodo registrado', 'Logged period', 'Período registrado'))}</div><div class="v" style="font-size:11px;margin-top:4px">${esc(periodLabel)}</div></div>
      </div>` : ''}

      <table class="log">
        <colgroup>${COLS}</colgroup>
        <thead>
          <tr>
            <th>${esc(tr('Fecha / Hora', 'Date / Time', 'Data / Hora'))}</th>
            <th style="text-align:center">${esc(tr('Dur. / Alt.', 'Dur. / Alt.', 'Dur. / Alt.'))}</th>
            <th>${esc(tr('Piloto / Dron', 'Pilot / Drone', 'Piloto / Drone'))}</th>
            <th>${esc(tr('Lugar / Cliente', 'Location / Client', 'Local / Cliente'))}</th>
            <th>${esc(tr('Espacio aéreo', 'Airspace', 'Espaço aéreo'))}</th>
            <th>${esc(tr('Clima', 'Weather', 'Clima'))}</th>
            <th style="text-align:center">${esc(tr('Checklists', 'Checklists', 'Checklists'))}</th>
            <th style="text-align:center">${esc(tr('Bat.', 'Bat.', 'Bat.'))}</th>
            <th>${esc(tr('Incidentes / Notas', 'Incidents / Notes', 'Incidentes / Notas'))}</th>
          </tr>
        </thead>
        <tbody>${trs}</tbody>
      </table>

      <div class="totals-bar">
        <div class="tot-box"><div class="k">${esc(tr('Total esta página', 'Page total', 'Total desta página'))}</div><div class="v">${esc(minutesStr(pageMin))}</div></div>
        <div class="tot-box"><div class="k">${esc(tr('Traído anterior', 'Brought forward', 'Transportado'))}</div><div class="v">${esc(minutesStr(brought))}</div></div>
        <div class="tot-box accent"><div class="k">${esc(tr('Total acumulado', 'Cumulative total', 'Total acumulado'))}</div><div class="v">${esc(minutesStr(carried))}</div></div>
      </div>

      <div class="ft">
        <span>Zefyrio · ${esc(tr('Bitácora oficial RPAS (Formato Carta)', 'Official RPAS Logbook (US Letter)', 'Diário oficial RPAS (Formato Carta)'))}</span>
        <span>${esc(tr('Generado el', 'Generated on', 'Gerado em'))} ${esc(day(new Date().toISOString()))}</span>
      </div>
    </section>`;
  }).join('');

  const fileTitle = locale === 'en'
    ? 'Zefyrio_Flight_Logbook'
    : locale === 'pt'
      ? 'Diario_de_Voos_Zefyrio'
      : 'Bitacora_de_Vuelos_Zefyrio';

  printReportHtml({
    title: fileTitle,
    pageCss: '@page { size: letter landscape; margin: 10mm; }',
    scopedCss: LOG_CSS,
    bodyHtml,
    lang: locale,
  });
}

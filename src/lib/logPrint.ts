// Printable flight log: one row per flight, 10 rows per A4 landscape page,
// with page totals, carried-forward totals and cumulative totals.
import type { FlightSessionRow } from '@/lib/api/sessions';
import { hasRealTime, flightSeconds } from '@/lib/flightTotals';
import { kt } from '@/lib/units';
import { fromFt } from '@/lib/flightForm';
import { printReportHtml } from '@/lib/printHtml';

const ROWS_PER_PAGE = 10;

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hm = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) : '');
const day = (iso: string) => new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
const ktOf = (v: string | number | undefined) => {
  const n = typeof v === 'number' ? v : parseFloat(v ?? '');
  return Number.isFinite(n) ? `${kt(n)} kt` : '';
};
const clip = (t: string | null | undefined, max: number) => { const v = t ?? ''; return v.length > max ? `${v.slice(0, max - 1)}…` : v; };
const minutesStr = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;

export interface PrintOptions {
  pilotName: string | null;
  droneName: (s: FlightSessionRow) => string | null;
  unit: 'ft' | 'm';
}

const COLS = [7, 8, 3, 9, 7, 10, 12, 8, 9, 6, 5, 16].map((w) => `<col style="width:${w}%">`).join('');

const LOG_CSS = `
#zefyrio-print-root .zpr-doc { font: 9px/1.35 system-ui, -apple-system, "Segoe UI", sans-serif; color: #0f172a; background: #fff; }
#zefyrio-print-root .page { page-break-after: always; }
#zefyrio-print-root .page:last-child { page-break-after: auto; }
#zefyrio-print-root .hd { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 2px solid #0f172a; }
#zefyrio-print-root .brand { display: flex; align-items: center; gap: 8px; }
#zefyrio-print-root .brand img { height: 24px; width: auto; }
#zefyrio-print-root h1 { font-size: 14px; margin: 0; font-weight: 700; }
#zefyrio-print-root table { width: 100%; border-collapse: collapse; }
#zefyrio-print-root table.log { table-layout: fixed; }
#zefyrio-print-root td { overflow-wrap: anywhere; }
#zefyrio-print-root th, #zefyrio-print-root td { border: 1px solid #cbd5e1; padding: 3px 4px; vertical-align: top; text-align: left; }
#zefyrio-print-root thead th { background: #0f172a; color: #fff; font-weight: 600; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
#zefyrio-print-root td.n, #zefyrio-print-root td.c { text-align: center; white-space: nowrap; }
#zefyrio-print-root tbody tr { height: 26px; }
#zefyrio-print-root .tot { width: auto; margin-top: 6px; }
#zefyrio-print-root .tot th { background: #f1f5f9; font-weight: 600; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
#zefyrio-print-root .ft { margin-top: 6px; color: #64748b; font-size: 8.5px; }
`;

export function printLog(rows: FlightSessionRow[], opts: PrintOptions): void {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const flights = [...rows].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
  const pages: FlightSessionRow[][] = [];
  for (let i = 0; i < flights.length; i += ROWS_PER_PAGE) pages.push(flights.slice(i, i + ROWS_PER_PAGE));
  if (pages.length === 0) pages.push([]);

  let carried = 0;
  const bodyHtml = pages.map((page, p) => {
    const pageMin = page.reduce((a, s) => a + (hasRealTime(s) ? Math.round(flightSeconds(s) / 60) : 0), 0);
    const brought = carried;
    carried += pageMin;
    const trs = page.map((s) => {
      const c = s.conditions ?? {};
      const min = hasRealTime(s) ? Math.round(flightSeconds(s) / 60) : '';
      const air = [c.airspace?.short, [s.permit_authority, s.permit_number].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
      const wx = s.weather_attached === false ? 'sin clima' : [ktOf(c.wind) && `viento ${ktOf(c.wind)}`, ktOf(c.gusts) && `ráf. ${ktOf(c.gusts)}`, c.kp != null && `Kp ${c.kp.toFixed(1)}`].filter(Boolean).join(', ');
      const checks = s.preflight_done == null && s.airspace_checked == null ? '' : `${s.preflight_done ? '✓' : '—'} / ${s.airspace_checked ? '✓' : '—'}`;
      const alt = s.max_altitude_ft != null ? `${fromFt(s.max_altitude_ft, opts.unit)} ${opts.unit}` : '';
      const notes = [s.incidents && `Incidente: ${s.incidents}`, s.notes, s.battery_end_pct != null && `Batería al aterrizar ${s.battery_end_pct} %`].filter(Boolean).join('. ');
      return `<tr><td>${esc(day(s.started_at))}</td><td>${esc(hm(s.started_at))}–${esc(hm(s.ended_at))}</td><td class="n">${esc(min)}</td>`
        + `<td>${esc(clip([s.pilot_name, s.observer_name && `obs. ${s.observer_name}`].filter(Boolean).join(' · '), 50))}</td>`
        + `<td>${esc(clip(opts.droneName(s), 30))}</td><td>${esc(clip(s.place_name ?? (s.latitude != null && s.longitude != null ? `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}` : ''), 50))}</td>`
        + `<td>${esc(clip(air, 70))}</td><td>${esc(clip(s.client_job, 50))}</td><td>${esc(clip(wx, 50))}</td><td class="c">${esc(checks)}</td><td class="n">${esc(alt)}</td><td>${esc(clip(notes, 100))}</td></tr>`;
    }).join('');
    return `<section class="page"><div class="hd"><div class="brand"><img src="${esc(origin)}/logo-light.png" alt="Zefyrio" /><h1>Registro de Vuelos · Zefyrio</h1></div><span>${esc(opts.pilotName ?? '')} · página ${p + 1} de ${pages.length}</span></div>`
      + `<table class="log"><colgroup>${COLS}</colgroup><thead><tr><th>Fecha</th><th>Despegue / aterrizaje</th><th>Min</th><th>Piloto</th><th>Dron</th><th>Lugar</th><th>Espacio aéreo / permiso</th><th>Cliente o trabajo</th><th>Viento / clima</th><th>Dron / zonas revisados</th><th>Altura máx.</th><th>Incidentes y notas</th></tr></thead>`
      + `<tbody>${trs}</tbody></table>`
      + `<table class="tot"><tr><th>Total de esta página</th><td>${minutesStr(pageMin)}</td><th>Traído de antes</th><td>${minutesStr(brought)}</td><th>Total a la fecha</th><td>${minutesStr(carried)}</td></tr></table>`
      + `<div class="ft">Zefyrio · generado el ${esc(day(new Date().toISOString()))}. Min: minutos de vuelo. Revisados: dron / zonas y avisos antes de despegar.</div></section>`;
  }).join('');

  void printReportHtml({
    title: 'Registro_de_Vuelos_Zefyrio',
    pageCss: '@page { size: A4 landscape; margin: 10mm; }',
    scopedCss: LOG_CSS,
    bodyHtml,
  });
}

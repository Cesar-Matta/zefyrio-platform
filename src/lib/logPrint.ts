// Printable flight log: one row per flight, 14 rows a page, with the page
// total, the total brought forward and the total to date. The browser's print
// dialog saves it as PDF, so the app needs no PDF library.
import type { FlightSessionRow } from '@/lib/api/sessions';
import { hasRealTime, flightSeconds } from '@/lib/flightTotals';
import { kt } from '@/lib/units';
import { fromFt } from '@/lib/flightForm';

// With fixed column widths and each cell clipped to about 4 lines, 10 rows
// plus the totals fit one A4 landscape sheet, so page totals match the paper
// (checked with every text field at its longest).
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
  /** The pilot's altitude unit, as the app shows it. */
  unit: 'ft' | 'm';
}

// Column widths, %: the free-text columns get the room.
const COLS = [7, 8, 3, 9, 7, 10, 12, 8, 9, 6, 5, 16].map((w) => `<col style="width:${w}%">`).join('');

function buildLogHtml(rows: FlightSessionRow[], opts: PrintOptions): string {
  // Oldest first, like a paper log.
  const flights = [...rows].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
  const pages: FlightSessionRow[][] = [];
  for (let i = 0; i < flights.length; i += ROWS_PER_PAGE) pages.push(flights.slice(i, i + ROWS_PER_PAGE));
  if (pages.length === 0) pages.push([]);

  let carried = 0;
  const body = pages.map((page, p) => {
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
    return `<section class="page"><header><h1>Bitácora de vuelo</h1><span>${esc(opts.pilotName ?? '')} · página ${p + 1} de ${pages.length}</span></header>`
      + `<table class="log"><colgroup>${COLS}</colgroup><thead><tr><th>Fecha</th><th>Despegue / aterrizaje</th><th>Min</th><th>Piloto</th><th>Dron</th><th>Lugar</th><th>Espacio aéreo / permiso</th><th>Cliente o trabajo</th><th>Viento / clima</th><th>Dron / zonas revisados</th><th>Altura máx.</th><th>Incidentes y notas</th></tr></thead>`
      + `<tbody>${trs}</tbody></table>`
      + `<table class="tot"><tr><th>Total de esta página</th><td>${minutesStr(pageMin)}</td><th>Traído de antes</th><td>${minutesStr(brought)}</td><th>Total a la fecha</th><td>${minutesStr(carried)}</td></tr></table>`
      + `<footer>Zefyrio · generada el ${esc(day(new Date().toISOString()))}. Min: minutos de vuelo. Revisados: dron / zonas y avisos antes de despegar.</footer></section>`;
  }).join('');

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Bitácora de vuelo</title><style>
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 9px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif; color: #111; margin: 0; }
.page { page-break-after: always; }
.page:last-child { page-break-after: auto; }
header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; }
h1 { font-size: 15px; margin: 0; }
table { width: 100%; border-collapse: collapse; }
table.log { table-layout: fixed; }
td { overflow-wrap: anywhere; }
th, td { border: 1px solid #bbb; padding: 3px 4px; vertical-align: top; text-align: left; }
thead th { background: #1f2937; color: #fff; font-weight: 600; }
td.n, td.c { text-align: center; white-space: nowrap; }
tbody tr { height: 26px; }
.tot { width: auto; margin-top: 6px; }
.tot th { background: #f3f0ea; font-weight: 600; }
footer { margin-top: 6px; color: #666; }
</style></head><body>${body}</body></html>`;
}

// The last print frame. It is removed on the next print, not on a timer or on
// afterprint: phone browsers fire afterprint early and keep the sheet open.
let lastFrame: HTMLIFrameElement | null = null;

/** Opens the print dialog for the log (the pilot picks "Save as PDF"). */
export function printLog(rows: FlightSessionRow[], opts: PrintOptions): void {
  lastFrame?.remove();
  const frame = document.createElement('iframe');
  lastFrame = frame;
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc || !frame.contentWindow) { frame.remove(); return; }
  doc.open();
  doc.write(buildLogHtml(rows, opts));
  doc.close();
  const w = frame.contentWindow;
  w.focus();
  w.print();
}

// Printable Pilot Pride Card & Analytics Summary ("Resumen de Piloto · Zefyrio").
// Opens the browser print dialog so the pilot can save as PDF or print directly.
import { formatHours, type FlightTotals } from '@/lib/flightTotals';
import { fromFt } from '@/lib/flightForm';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface PilotCardPrintOptions {
  pilotName: string;
  cityCountry?: string | null;
  licenseNumber?: string | null;
  unit: 'ft' | 'm';
  totals: FlightTotals;
}

function buildPilotCardHtml({ pilotName, cityCountry, licenseNumber, unit, totals }: PilotCardPrintOptions): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const totalHoursStr = formatHours(totals.seconds + totals.priorHours * 3600);
  const todayStr = new Date().toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' });
  const maxAltStr = totals.maxAltitudeFt != null ? `${fromFt(totals.maxAltitudeFt, unit)} ${unit}` : '—';

  const droneRows = totals.byDrone
    .slice(0, 8)
    .map((d) => `<tr><td>${esc(d.label)}</td><td class="n">${d.flights}</td><td class="n">${esc(formatHours(d.seconds))}</td></tr>`)
    .join('');

  const monthRows = totals.byMonth
    .filter((m) => m.flights > 0)
    .map((m) => `<tr><td style="text-transform:capitalize">${esc(m.label)}</td><td class="n">${m.flights}</td><td class="n">${esc(formatHours(m.seconds))}</td></tr>`)
    .join('');

  const placeRows = totals.visitedPlaces
    .slice(0, 15)
    .map((p) => {
      const dt = new Date(p.lastDate).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
      return `<tr><td>${esc(p.name)}</td><td class="mono">${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}</td><td class="n">${p.flights}</td><td class="n">${esc(formatHours(p.seconds))}</td><td class="n">${esc(dt)}</td></tr>`;
    })
    .join('');

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Resumen de Piloto · Zefyrio</title><style>
@page { size: A4 portrait; margin: 14mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 11px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #111827; margin: 0; }
.head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
.brand { display: flex; align-items: center; gap: 10px; }
.brand img { height: 34px; width: auto; }
.brand h1 { font-size: 18px; margin: 0; letter-spacing: -0.02em; }
.brand p { margin: 2px 0 0; font-size: 10px; color: #64748b; }
.pilot { text-align: right; }
.pilot .name { font-size: 16px; font-weight: 700; }
.pilot .meta { font-size: 10px; color: #475569; }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
.kpi { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; }
.kpi .lbl { font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; }
.kpi .val { font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 2px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #334155; margin: 0 0 6px; }
table { width: 100%; border-collapse: collapse; font-size: 10px; }
th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
thead th { background: #0f172a; color: #fff; font-weight: 600; }
td.n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
td.mono { font-family: ui-monospace, monospace; font-size: 9px; color: #475569; }
footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 9px; color: #64748b; }
</style></head><body>
  <div class="head">
    <div class="brand">
      <img src="${esc(origin)}/logo-light.png" alt="Zefyrio" />
      <div>
        <h1>Resumen de Piloto · Zefyrio</h1>
        <p>Historial de vuelos y lugares volados</p>
      </div>
    </div>
    <div class="pilot">
      <div class="name">${esc(pilotName || 'Piloto de Dron')}</div>
      ${cityCountry ? `<div class="meta">${esc(cityCountry)}</div>` : ''}
      ${licenseNumber ? `<div class="meta">Licencia: ${esc(licenseNumber)}</div>` : ''}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="lbl">Horas totales</div><div class="val">${esc(totalHoursStr)}</div></div>
    <div class="kpi"><div class="lbl">Vuelos</div><div class="val">${totals.flights}</div></div>
    <div class="kpi"><div class="lbl">Lugares volados</div><div class="val">${totals.places}</div></div>
    <div class="kpi"><div class="lbl">Altura máx.</div><div class="val">${esc(maxAltStr)}</div></div>
  </div>

  <div class="grid2">
    <div>
      <h2>Horas por dron</h2>
      <table>
        <thead><tr><th>Dron</th><th class="n">Vuelos</th><th class="n">Tiempo</th></tr></thead>
        <tbody>${droneRows || '<tr><td colspan="3">Sin vuelos registrados</td></tr>'}</tbody>
      </table>
    </div>
    <div>
      <h2>Actividad reciente por mes</h2>
      <table>
        <thead><tr><th>Mes</th><th class="n">Vuelos</th><th class="n">Tiempo</th></tr></thead>
        <tbody>${monthRows || '<tr><td colspan="3">Sin actividad en los últimos 12 meses</td></tr>'}</tbody>
      </table>
    </div>
  </div>

  <div>
    <h2>Lugares donde he volado</h2>
    <table>
      <thead><tr><th>Lugar</th><th>Coordenadas</th><th class="n">Vuelos</th><th class="n">Tiempo</th><th class="n">Último vuelo</th></tr></thead>
      <tbody>${placeRows || '<tr><td colspan="5">Todavía no hay vuelos con posición guardada</td></tr>'}</tbody>
    </table>
  </div>

  <footer>
    <span>Zefyrio · Bitácora de Piloto RPAS</span>
    <span>Generado el ${esc(todayStr)}</span>
  </footer>
</body></html>`;
}

let lastCardFrame: HTMLIFrameElement | null = null;

export function printPilotCard(opts: PilotCardPrintOptions): void {
  lastCardFrame?.remove();
  const frame = document.createElement('iframe');
  lastCardFrame = frame;
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc || !frame.contentWindow) { frame.remove(); return; }
  doc.open();
  doc.write(buildPilotCardHtml(opts));
  doc.close();
  const w = frame.contentWindow;
  setTimeout(() => { w.focus(); w.print(); }, 180);
}

export function buildPilotShareText(pilotName: string, totals: FlightTotals): string {
  const totalStr = formatHours(totals.seconds + totals.priorHours * 3600);
  const topPlaces = totals.visitedPlaces.slice(0, 3).map((p) => p.name).join(', ');
  return [
    `🚁 Bitácora de ${pilotName || 'Piloto'} en Zefyrio`,
    `⏱ ${totalStr} de vuelo · ${totals.flights} ${totals.flights === 1 ? 'vuelo' : 'vuelos'} · ${totals.places} ${totals.places === 1 ? 'lugar' : 'lugares'}`,
    topPlaces ? `📍 Lugares: ${topPlaces}` : '',
  ].filter(Boolean).join('\n');
}

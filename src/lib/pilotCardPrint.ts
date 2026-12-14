// Printable Drone Flight Summary & Analytics ("Resumen de Vuelos · Zefyrio").
import { formatHours, type FlightTotals } from '@/lib/flightTotals';
import { fromFt } from '@/lib/flightForm';
import { printReportHtml } from '@/lib/printHtml';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface PilotCardPrintOptions {
  pilotName: string;
  cityCountry?: string | null;
  licenseNumber?: string | null;
  unit: 'ft' | 'm';
  totals: FlightTotals;
}

const CARD_CSS = `
#zefyrio-print-root .zpr-doc { font: 11px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #111827; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
#zefyrio-print-root .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
#zefyrio-print-root .brand { display: flex; align-items: center; gap: 10px; }
#zefyrio-print-root .brand img { height: 34px; width: auto; }
#zefyrio-print-root .brand h1 { font-size: 18px; margin: 0; letter-spacing: -0.02em; }
#zefyrio-print-root .brand p { margin: 2px 0 0; font-size: 10px; color: #64748b; }
#zefyrio-print-root .pilot { text-align: right; }
#zefyrio-print-root .pilot .name { font-size: 16px; font-weight: 700; }
#zefyrio-print-root .pilot .meta { font-size: 10px; color: #475569; }
#zefyrio-print-root .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
#zefyrio-print-root .kpi { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; }
#zefyrio-print-root .kpi .lbl { font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; }
#zefyrio-print-root .kpi .val { font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 2px; }
#zefyrio-print-root .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
#zefyrio-print-root h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #334155; margin: 0 0 6px; }
#zefyrio-print-root table { width: 100%; border-collapse: collapse; font-size: 10px; }
#zefyrio-print-root th, #zefyrio-print-root td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
#zefyrio-print-root thead th { background: #0f172a; color: #fff; font-weight: 600; }
#zefyrio-print-root td.n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
#zefyrio-print-root td.mono { font-family: ui-monospace, monospace; font-size: 9px; color: #475569; }
#zefyrio-print-root .ft { margin-top: 18px; padding-top: 8px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 9px; color: #64748b; }
`;

function buildPilotCardBody({ pilotName, cityCountry, licenseNumber, unit, totals }: PilotCardPrintOptions): string {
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

  return `
  <div class="head">
    <div class="brand">
      <img src="${esc(origin)}/logo-light.png" alt="Zefyrio" />
      <div>
        <h1>Resumen de Vuelos con Dron · Zefyrio</h1>
        <p>Estadísticas acumuladas y zonas operadas</p>
      </div>
    </div>
    <div class="pilot">
      <div class="name">${esc(pilotName || 'Piloto de Dron')}</div>
      ${cityCountry ? `<div class="meta">${esc(cityCountry)}</div>` : ''}
      ${licenseNumber ? `<div class="meta">Licencia: ${esc(licenseNumber)}</div>` : ''}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="lbl">Horas acumuladas</div><div class="val">${esc(totalHoursStr)}</div></div>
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

  <div class="ft">
    <span>Zefyrio · Resumen de Operaciones RPAS</span>
    <span>Generado el ${esc(todayStr)}</span>
  </div>`;
}

export function printPilotCard(opts: PilotCardPrintOptions): void {
  void printReportHtml({
    title: 'Resumen_de_Vuelos_Zefyrio',
    pageCss: '@page { size: A4 portrait; margin: 14mm; }',
    scopedCss: CARD_CSS,
    bodyHtml: buildPilotCardBody(opts),
  });
}

export function buildPilotShareText(pilotName: string, totals: FlightTotals): string {
  const totalStr = formatHours(totals.seconds + totals.priorHours * 3600);
  const topPlaces = totals.visitedPlaces.slice(0, 3).map((p) => p.name).join(', ');
  return [
    `Información de vuelos con dron · ${pilotName || 'Piloto'} (Zefyrio)`,
    `Tiempo acumulado: ${totalStr} · ${totals.flights} ${totals.flights === 1 ? 'vuelo' : 'vuelos'} · ${totals.places} ${totals.places === 1 ? 'lugar' : 'lugares'}`,
    topPlaces ? `Lugares operados: ${topPlaces}` : '',
  ].filter(Boolean).join('\n');
}

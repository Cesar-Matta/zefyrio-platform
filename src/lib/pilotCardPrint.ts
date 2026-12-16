// Printable Drone Flight Summary & Analytics ("Resumen de Vuelos · Zefyrio"),
// fully localized in ES / EN / PT-BR.
import { formatHours, type FlightTotals } from '@/lib/flightTotals';
import { fromFt } from '@/lib/flightForm';
import { printReportHtml } from '@/lib/printHtml';
import type { Locale } from '@/store/useStore';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface PilotCardPrintOptions {
  pilotName: string;
  cityCountry?: string | null;
  licenseNumber?: string | null;
  unit: 'ft' | 'm';
  totals: FlightTotals;
  locale?: Locale;
}

function detectLocale(explicit?: Locale): Locale {
  if (explicit === 'en' || explicit === 'pt' || explicit === 'es') return explicit;
  if (typeof document !== 'undefined') {
    const l = (document.documentElement.lang || '').toLowerCase();
    if (l.startsWith('en')) return 'en';
    if (l.startsWith('pt')) return 'pt';
  }
  return 'es';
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

function formatMonthKey(key: string, intlLocale: string, fallback: string): string {
  const m = key.match(/^(\d{4})-(\d{2})$/);
  if (!m) return fallback;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return Number.isNaN(d.getTime()) ? fallback : d.toLocaleDateString(intlLocale, { month: 'long', year: 'numeric' });
}

function buildPilotCardBody({ pilotName, cityCountry, licenseNumber, unit, totals, locale: explicitLocale }: PilotCardPrintOptions): string {
  const locale = detectLocale(explicitLocale);
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const intlLocale = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const totalHoursStr = formatHours(totals.seconds + totals.priorHours * 3600);
  const todayStr = new Date().toLocaleDateString(intlLocale, { day: '2-digit', month: 'long', year: 'numeric' });
  const maxAltStr = totals.maxAltitudeFt != null ? `${fromFt(totals.maxAltitudeFt, unit)} ${unit}` : '—';
  const noDroneLabel = tr('Sin dron anotado', 'No drone logged', 'Sem drone registrado');

  const droneRows = totals.byDrone
    .slice(0, 8)
    .map((d) => {
      const label = d.key === '—' || d.label === 'Sin dron anotado' ? noDroneLabel : d.label;
      return `<tr><td>${esc(label)}</td><td class="n">${d.flights}</td><td class="n">${esc(formatHours(d.seconds))}</td></tr>`;
    })
    .join('');

  const monthRows = totals.byMonth
    .filter((m) => m.flights > 0)
    .map((m) => {
      const mLabel = formatMonthKey(m.key, intlLocale, m.label);
      return `<tr><td style="text-transform:capitalize">${esc(mLabel)}</td><td class="n">${m.flights}</td><td class="n">${esc(formatHours(m.seconds))}</td></tr>`;
    })
    .join('');

  const placeRows = totals.visitedPlaces
    .slice(0, 15)
    .map((p) => {
      const dt = new Date(p.lastDate).toLocaleDateString(intlLocale, { day: '2-digit', month: 'short', year: 'numeric' });
      return `<tr><td>${esc(p.name)}</td><td class="mono">${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}</td><td class="n">${p.flights}</td><td class="n">${esc(formatHours(p.seconds))}</td><td class="n">${esc(dt)}</td></tr>`;
    })
    .join('');

  return `
  <div class="head">
    <div class="brand">
      <img src="${esc(origin)}/logo-light.png" alt="Zefyrio" />
      <div>
        <h1>${esc(tr('Resumen de Vuelos con Dron · Zefyrio', 'Drone Flight Summary · Zefyrio', 'Resumo de Voos com Drone · Zefyrio'))}</h1>
        <p>${esc(tr('Estadísticas acumuladas y zonas operadas', 'Cumulative flight statistics & operated zones', 'Estatísticas acumuladas e áreas operadas'))}</p>
      </div>
    </div>
    <div class="pilot">
      <div class="name">${esc(pilotName || tr('Piloto de Dron', 'Drone Pilot', 'Piloto de Drone'))}</div>
      ${cityCountry ? `<div class="meta">${esc(cityCountry)}</div>` : ''}
      ${licenseNumber ? `<div class="meta">${esc(tr('Licencia', 'License', 'Licença'))}: ${esc(licenseNumber)}</div>` : ''}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="lbl">${esc(tr('Horas acumuladas', 'Total flight time', 'Horas acumuladas'))}</div><div class="val">${esc(totalHoursStr)}</div></div>
    <div class="kpi"><div class="lbl">${esc(tr('Vuelos', 'Flights', 'Voos'))}</div><div class="val">${totals.flights}</div></div>
    <div class="kpi"><div class="lbl">${esc(tr('Lugares volados', 'Locations flown', 'Locais voados'))}</div><div class="val">${totals.places}</div></div>
    <div class="kpi"><div class="lbl">${esc(tr('Altura máx.', 'Max altitude', 'Altitude máx.'))}</div><div class="val">${esc(maxAltStr)}</div></div>
  </div>

  <div class="grid2">
    <div>
      <h2>${esc(tr('Horas por dron', 'Hours by drone', 'Horas por drone'))}</h2>
      <table>
        <thead><tr><th>${esc(tr('Dron', 'Drone', 'Drone'))}</th><th class="n">${esc(tr('Vuelos', 'Flights', 'Voos'))}</th><th class="n">${esc(tr('Tiempo', 'Time', 'Tempo'))}</th></tr></thead>
        <tbody>${droneRows || `<tr><td colspan="3">${esc(tr('Sin vuelos registrados', 'No flights logged', 'Sem voos registrados'))}</td></tr>`}</tbody>
      </table>
    </div>
    <div>
      <h2>${esc(tr('Actividad reciente por mes', 'Recent monthly activity', 'Atividade recente por mês'))}</h2>
      <table>
        <thead><tr><th>${esc(tr('Mes', 'Month', 'Mês'))}</th><th class="n">${esc(tr('Vuelos', 'Flights', 'Voos'))}</th><th class="n">${esc(tr('Tiempo', 'Time', 'Tempo'))}</th></tr></thead>
        <tbody>${monthRows || `<tr><td colspan="3">${esc(tr('Sin actividad en los últimos 12 meses', 'No activity in the last 12 months', 'Sem atividade nos últimos 12 meses'))}</td></tr>`}</tbody>
      </table>
    </div>
  </div>

  <div>
    <h2>${esc(tr('Lugares donde he volado', 'Places flown', 'Locais onde voei'))}</h2>
    <table>
      <thead><tr><th>${esc(tr('Lugar', 'Location', 'Local'))}</th><th>${esc(tr('Coordenadas', 'Coordinates', 'Coordenadas'))}</th><th class="n">${esc(tr('Vuelos', 'Flights', 'Voos'))}</th><th class="n">${esc(tr('Tiempo', 'Time', 'Tempo'))}</th><th class="n">${esc(tr('Último vuelo', 'Last flight', 'Último voo'))}</th></tr></thead>
      <tbody>${placeRows || `<tr><td colspan="5">${esc(tr('Todavía no hay vuelos con posición guardada', 'No flights with saved GPS location yet', 'Ainda não há voos com posição salva'))}</td></tr>`}</tbody>
    </table>
  </div>

  <div class="ft">
    <span>${esc(tr('Zefyrio · Resumen de Operaciones RPAS', 'Zefyrio · RPAS Operations Summary', 'Zefyrio · Resumo de Operações RPAS'))}</span>
    <span>${esc(tr('Generado el', 'Generated on', 'Gerado em'))} ${esc(todayStr)}</span>
  </div>`;
}

export function printPilotCard(opts: PilotCardPrintOptions): void {
  const locale = detectLocale(opts.locale);
  const title = locale === 'en'
    ? 'Zefyrio_Drone_Flight_Summary'
    : locale === 'pt'
      ? 'Resumo_de_Voos_Zefyrio'
      : 'Resumen_de_Vuelos_Zefyrio';
  void printReportHtml({
    title,
    pageCss: '@page { size: letter portrait; margin: 14mm; }',
    scopedCss: CARD_CSS,
    bodyHtml: buildPilotCardBody({ ...opts, locale }),
    lang: locale,
  });
}

export function buildPilotShareText(pilotName: string, totals: FlightTotals, explicitLocale?: Locale): string {
  const locale = detectLocale(explicitLocale);
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const totalStr = formatHours(totals.seconds + totals.priorHours * 3600);
  const topPlaces = totals.visitedPlaces.slice(0, 3).map((p) => p.name).join(', ');
  const flightWord = totals.flights === 1 ? tr('vuelo', 'flight', 'voo') : tr('vuelos', 'flights', 'voos');
  const placeWord = totals.places === 1 ? tr('lugar', 'location', 'local') : tr('lugares', 'locations', 'locais');
  return [
    `${tr('Información de vuelos con dron', 'Drone flight summary', 'Resumo de voos com drone')} · ${pilotName || tr('Piloto', 'Pilot', 'Piloto')} (Zefyrio)`,
    `${tr('Tiempo acumulado', 'Total flight time', 'Tempo acumulado')}: ${totalStr} · ${totals.flights} ${flightWord} · ${totals.places} ${placeWord}`,
    topPlaces ? `${tr('Lugares operados', 'Operated locations', 'Locais operados')}: ${topPlaces}` : '',
  ].filter(Boolean).join('\n');
}

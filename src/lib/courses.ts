// Drone Pilot Courses, Specializations & Auto-Generated RPAS Pilot CV (PDF).

import { printReportHtml } from '@/lib/printHtml';
import { DOC_KIND_LABEL, droneLabel, type Drone, type PilotDocument, type PilotProfile } from '@/lib/api/pilot';
import { formatHours } from '@/lib/flightTotals';

export interface PilotCourse {
  id: string;
  category: string;
  title: string;
  institution: string;
  hours?: number | null;
  completedOn?: string | null;   // YYYY-MM-DD
  certificateNumber?: string | null;
  notes?: string | null;
}

export const COURSE_CATEGORIES = [
  'Fotogrametría y Mapeo 2D/3D',
  'Termografía Infrarroja Aérea',
  'LiDAR Aéreo y Topografía (RTK/PPK)',
  'Inspección Industrial e Infraestructura',
  'Agricultura de Precisión / Fumigación',
  'Cinematografía Aérea / FPV Profesional',
  'Habilitación de Vuelo Nocturno',
  'Habilitación BVLOS / Categoría Específica',
  'Certificación HSE / Seguridad Industrial',
  'Primeros Auxilios y Manejo de LiPo',
  'Mantenimiento y Reparación de RPAS',
  'Otro curso o certificación',
] as const;

function esc(s: string | null | undefined): string {
  return String(s ?? '')
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = Date.parse(iso + 'T12:00:00');
  if (!Number.isFinite(t)) return iso;
  return new Date(t).toLocaleDateString('es', { month: 'short', year: 'numeric' });
}

export function printPilotCvPdf(opts: {
  profile: PilotProfile | null;
  avatarUrl: string | null;
  totalSeconds: number;
  totalFlights: number;
  places: string[];
  drones: Drone[];
  documents: PilotDocument[];
  courses: PilotCourse[];
}) {
  const { profile, avatarUrl, totalSeconds, totalFlights, places, drones, documents, courses } = opts;
  const name = profile?.full_name?.trim() || 'Piloto RPAS';
  const loc = [profile?.city, profile?.country].filter(Boolean).join(', ') || 'Operador de Drones RPAS';
  const activeDrones = drones.filter((d) => !d.retired);

  const photoHtml = avatarUrl
    ? `<img src="${esc(avatarUrl)}" alt="${esc(name)}" style="width:74px;height:90px;border-radius:12px;object-fit:cover;border:2px solid #e2e8f0;" />`
    : '';

  const docsHtml = documents.length
    ? documents.map((d) => `
        <div class="cv-item">
          <div class="cv-item-head">
            <strong>${esc(d.title || DOC_KIND_LABEL[d.kind])}</strong>
            <span class="cv-meta">${d.expires_on ? `Vigencia: ${esc(fmtDate(d.expires_on))}` : 'Vigente'}</span>
          </div>
          <div class="cv-sub">
            ${esc([d.authority, d.category, d.number ? `N.º ${d.number}` : null].filter(Boolean).join(' · ') || 'Documento registrado')}
          </div>
        </div>
      `).join('')
    : '<p class="cv-empty">Sin licencias o certificados registrados.</p>';

  const coursesHtml = courses.length
    ? courses.map((c) => `
        <div class="cv-item">
          <div class="cv-item-head">
            <strong>${esc(c.title || c.category)}</strong>
            <span class="cv-meta">${esc([c.hours ? `${c.hours} h` : null, c.completedOn ? fmtDate(c.completedOn) : null].filter(Boolean).join(' · '))}</span>
          </div>
          <div class="cv-sub">
            ${esc([c.institution, c.category !== c.title ? c.category : null, c.certificateNumber ? `Cert. ${c.certificateNumber}` : null].filter(Boolean).join(' · '))}
          </div>
        </div>
      `).join('')
    : '<p class="cv-empty">Sin cursos o especializaciones registrados todavía.</p>';

  const dronesHtml = activeDrones.length
    ? activeDrones.map((d) => `<span class="cv-pill">${esc(droneLabel(d))}${d.registration ? ` (${esc(d.registration)})` : ''}</span>`).join('')
    : '<p class="cv-empty">Sin aeronaves registradas.</p>';

  const placesHtml = places.length
    ? places.slice(0, 16).map((p) => `<span class="cv-pill">${esc(p)}</span>`).join('')
    : '';

  const bodyHtml = `
    <div class="cv-page">
      <div class="cv-header">
        <div style="display:flex;gap:16px;align-items:center;">
          ${photoHtml}
          <div>
            <div class="cv-kicker">HOJA DE VIDA · PILOTO DE DRONES (RPAS)</div>
            <h1 class="cv-name">${esc(name)}</h1>
            <div class="cv-contact">
              ${esc([loc, profile?.phone, profile?.operator_name ? `Operador: ${profile.operator_name}` : null].filter(Boolean).join('  ·  '))}
            </div>
            ${profile?.doc_number ? `<div class="cv-contact">${esc([profile.doc_type, profile.doc_number].filter(Boolean).join(' '))}</div>` : ''}
          </div>
        </div>
        <img src="/logo-light.png" alt="Zefyrio" style="height:26px;width:auto;opacity:0.9;" />
      </div>

      <div class="cv-kpis">
        <div class="cv-kpi"><div class="cv-kpi-v">${esc(formatHours(totalSeconds))}</div><div class="cv-kpi-k">Horas de vuelo</div></div>
        <div class="cv-kpi"><div class="cv-kpi-v">${totalFlights}</div><div class="cv-kpi-k">Operaciones</div></div>
        <div class="cv-kpi"><div class="cv-kpi-v">${activeDrones.length}</div><div class="cv-kpi-k">Aeronaves</div></div>
        <div class="cv-kpi"><div class="cv-kpi-v">${courses.length}</div><div class="cv-kpi-k">Cursos / Cert.</div></div>
      </div>

      <div class="cv-section">
        <h2>Licencias, habilitaciones y pólizas</h2>
        ${docsHtml}
      </div>

      <div class="cv-section">
        <h2>Cursos y especializaciones RPAS</h2>
        ${coursesHtml}
      </div>

      <div class="cv-section">
        <h2>Flota y experiencia en equipos</h2>
        <div class="cv-pills">${dronesHtml}</div>
      </div>

      ${placesHtml ? `
        <div class="cv-section">
          <h2>Zonas y ciudades operadas</h2>
          <div class="cv-pills">${placesHtml}</div>
        </div>
      ` : ''}

      <div class="cv-footer">
        Hoja de vida generada automáticamente con bitácora verificada en Zefyrio · ${new Date().toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' })}
      </div>
    </div>
  `;

  const scopedCss = `
    #zefyrio-print-root .cv-page { font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; color:#0f172a; max-width:740px; margin:0 auto; padding:24px; }
    #zefyrio-print-root .cv-header { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; border-bottom:2px solid #0A84FF; padding-bottom:16px; margin-bottom:18px; }
    #zefyrio-print-root .cv-kicker { font-size:10px; font-weight:800; letter-spacing:0.12em; color:#0A84FF; }
    #zefyrio-print-root .cv-name { font-size:24px; font-weight:800; margin:2px 0 4px; }
    #zefyrio-print-root .cv-contact { font-size:12px; color:#475569; margin-top:2px; }
    #zefyrio-print-root .cv-kpis { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:20px; }
    #zefyrio-print-root .cv-kpi { background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px; text-align:center; }
    #zefyrio-print-root .cv-kpi-v { font-size:18px; font-weight:800; color:#0f172a; }
    #zefyrio-print-root .cv-kpi-k { font-size:10px; color:#64748b; text-transform:uppercase; font-weight:700; margin-top:2px; }
    #zefyrio-print-root .cv-section { margin-bottom:18px; }
    #zefyrio-print-root .cv-section h2 { font-size:12px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#0369a1; border-bottom:1px solid #e2e8f0; padding-bottom:4px; margin:0 0 10px; }
    #zefyrio-print-root .cv-item { padding:6px 0; border-bottom:1px solid #f1f5f9; }
    #zefyrio-print-root .cv-item-head { display:flex; justify-content:space-between; gap:8px; font-size:13px; }
    #zefyrio-print-root .cv-meta { font-size:11px; color:#64748b; font-weight:600; }
    #zefyrio-print-root .cv-sub { font-size:11.5px; color:#475569; margin-top:2px; }
    #zefyrio-print-root .cv-pills { display:flex; flex-wrap:wrap; gap:6px; }
    #zefyrio-print-root .cv-pill { background:#f1f5f9; border:1px solid #e2e8f0; border-radius:999px; padding:4px 10px; font-size:11px; font-weight:600; color:#1e293b; }
    #zefyrio-print-root .cv-empty { font-size:12px; color:#94a3b8; margin:0; }
    #zefyrio-print-root .cv-footer { margin-top:24px; padding-top:10px; border-top:1px solid #e2e8f0; font-size:10.5px; color:#64748b; text-align:center; }
  `;

  printReportHtml({
    title: `Hoja_de_Vida_RPAS_${name.replace(/\s+/g, '_')}`,
    pageCss: '@page { size: A4; margin: 12mm; }',
    scopedCss,
    bodyHtml,
  });
}

// Drone Pilot Courses, Specializations & Professional 2-Column RPAS Pilot Resume / CV (US Letter PDF).

import { printReportHtml } from '@/lib/printHtml';
import { DOC_KIND_LABEL, droneLabel, type Drone, type PilotDocument, type PilotProfile } from '@/lib/api/pilot';
import { formatHours } from '@/lib/flightTotals';
import type { Locale } from '@/store/useStore';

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

const COURSE_CAT_I18N: Record<string, { en: string; pt: string }> = {
  'Fotogrametría y Mapeo 2D/3D': { en: 'Photogrammetry & 2D/3D Mapping', pt: 'Fotogrametria e Mapeamento 2D/3D' },
  'Termografía Infrarroja Aérea': { en: 'Aerial Infrared Thermography', pt: 'Termografia Infravermelha Aérea' },
  'LiDAR Aéreo y Topografía (RTK/PPK)': { en: 'Aerial LiDAR & Surveying (RTK/PPK)', pt: 'LiDAR Aéreo e Topografia (RTK/PPK)' },
  'Inspección Industrial e Infraestructura': { en: 'Industrial & Infrastructure Inspection', pt: 'Inspeção Industrial e Infraestrutura' },
  'Agricultura de Precisión / Fumigación': { en: 'Precision Agriculture / Spraying', pt: 'Agricultura de Precisão / Pulverização' },
  'Cinematografía Aérea / FPV Profesional': { en: 'Aerial Cinematography / Pro FPV', pt: 'Cinematografia Aérea / FPV Profissional' },
  'Habilitación de Vuelo Nocturno': { en: 'Night Flight Rating', pt: 'Habilitação de Voo Noturno' },
  'Habilitación BVLOS / Categoría Específica': { en: 'BVLOS / Specific Category Rating', pt: 'Habilitação BVLOS / Categoria Específica' },
  'Certificación HSE / Seguridad Industrial': { en: 'HSE / Industrial Safety Certification', pt: 'Certificação HSE / Segurança Industrial' },
  'Primeros Auxilios y Manejo de LiPo': { en: 'First Aid & LiPo Battery Safety', pt: 'Primeiros Socorros e Manejo de LiPo' },
  'Mantenimiento y Reparación de RPAS': { en: 'RPAS Maintenance & Repair', pt: 'Manutenção e Reparo de RPAS' },
  'Otro curso o certificación': { en: 'Other Course or Certification', pt: 'Outro curso ou certificação' },
};

export function localizeCourseCategory(cat: string, locale: Locale): string {
  if (locale === 'es') return cat;
  const hit = COURSE_CAT_I18N[cat];
  return hit ? hit[locale] : cat;
}

function esc(s: string | null | undefined): string {
  return String(s ?? '')
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

export interface PilotCvPdfInput {
  profile: PilotProfile | null;
  avatarUrl: string | null;
  documents: PilotDocument[];
  drones: Drone[];
  courses: PilotCourse[];
  totalSeconds: number;
  totalFlights: number;
  places: string[];
  locale?: Locale;
}

const CV_CSS = `
#zefyrio-print-root .zpr-doc {
  font: 10.5px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
  color: #0f172a;
  background: #ffffff;
  max-width: 8.5in;
  margin: 0 auto;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
#zefyrio-print-root .cv-sheet {
  display: grid;
  grid-template-columns: 2.55in 1fr;
  min-height: 9.75in;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  overflow: hidden;
  background: #ffffff;
}
#zefyrio-print-root .cv-side {
  background: linear-gradient(180deg, #071226 0%, #0d2244 65%, #091830 100%);
  color: #e2e8f0;
  padding: 26px 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
#zefyrio-print-root .cv-photo {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid #38bdf8;
  margin: 0 auto;
  display: block;
}
#zefyrio-print-root .cv-avatar-ph {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: rgba(56, 189, 248, 0.16);
  border: 2.5px solid #38bdf8;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  font-weight: 800;
  color: #38bdf8;
}
#zefyrio-print-root .cv-side-h {
  font-size: 9px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: #38bdf8;
  border-bottom: 1px solid rgba(56, 189, 248, 0.3);
  padding-bottom: 4px;
  margin-bottom: 8px;
}
#zefyrio-print-root .cv-kv {
  font-size: 10px;
  margin-bottom: 6px;
  line-height: 1.35;
}
#zefyrio-print-root .cv-kv span {
  display: block;
  font-size: 8.5px;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
#zefyrio-print-root .cv-stat-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}
#zefyrio-print-root .cv-stat {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  padding: 7px 6px;
  text-align: center;
}
#zefyrio-print-root .cv-stat .n {
  font-size: 14px;
  font-weight: 800;
  color: #ffffff;
}
#zefyrio-print-root .cv-stat .l {
  font-size: 7.5px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #bae6fd;
  margin-top: 2px;
}
#zefyrio-print-root .cv-pill {
  display: inline-block;
  padding: 2.5px 7px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.3);
  color: #e0f2fe;
  font-size: 8.5px;
  font-weight: 600;
  margin: 2px 3px 2px 0;
}
#zefyrio-print-root .cv-main {
  padding: 28px 30px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
#zefyrio-print-root .cv-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 2.5px solid #091326;
  padding-bottom: 12px;
}
#zefyrio-print-root .cv-header .kicker {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #0284c7;
}
#zefyrio-print-root .cv-header h1 {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #091326;
  margin: 3px 0 2px;
}
#zefyrio-print-root .cv-header .role {
  font-size: 11.5px;
  color: #475569;
  font-weight: 600;
}
#zefyrio-print-root .cv-sec-h {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: #091326;
  border-left: 3.5px solid #0284c7;
  padding-left: 8px;
  margin: 0 0 8px;
}
#zefyrio-print-root .cv-summary {
  font-size: 10.5px;
  color: #334155;
  line-height: 1.55;
  margin: 0;
}
#zefyrio-print-root .cv-entry {
  padding: 7px 10px;
  border: 1px solid #e2e8f0;
  border-radius: 7px;
  background: #f8fafc;
  margin-bottom: 6px;
}
#zefyrio-print-root .cv-entry-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
#zefyrio-print-root .cv-entry-title {
  font-size: 11px;
  font-weight: 700;
  color: #0f172a;
}
#zefyrio-print-root .cv-entry-date {
  font-size: 9px;
  font-weight: 700;
  color: #0284c7;
  white-space: nowrap;
}
#zefyrio-print-root .cv-entry-sub {
  font-size: 9.5px;
  color: #475569;
  margin-top: 2px;
}
#zefyrio-print-root .cv-empty {
  font-size: 10px;
  color: #64748b;
  font-style: italic;
}
#zefyrio-print-root .cv-foot {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  font-size: 8.5px;
  color: #64748b;
}
`;

export function printPilotCvPdf(input: PilotCvPdfInput): void {
  const { profile, avatarUrl, documents, drones, courses, totalSeconds, totalFlights, places } = input;
  const locale: Locale = input.locale ?? 'es';
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const dateLoc = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';

  const pilotName = profile?.full_name?.trim() || tr('Piloto RPAS', 'RPAS Pilot', 'Piloto RPAS');
  const initials = pilotName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'RP';
  const location = [profile?.city, profile?.country].filter(Boolean).join(', ');
  const activeDrones = drones.filter((d) => !d.retired);
  const hoursStr = formatHours(totalSeconds);

  const docKindLoc = (k: string): string => {
    const map: Record<string, string> = {
      license: tr('Licencia de piloto RPAS', 'RPAS Pilot License', 'Licença de piloto RPAS'),
      medical: tr('Certificado médico', 'Medical Certificate', 'Certificado médico'),
      insurance: tr('Seguro de responsabilidad civil', 'Liability Insurance', 'Seguro RETA / RC'),
      operator: tr('Registro de operador', 'Operator Registration', 'Registro de operador'),
      id: tr('Documento de identidad', 'ID Document', 'Documento de identidade'),
      other: tr('Certificado / Documento', 'Certificate / Document', 'Certificado / Documento'),
    };
    return map[k] ?? DOC_KIND_LABEL[k as keyof typeof DOC_KIND_LABEL] ?? k;
  };

  const summaryText = tr(
    `Piloto profesional de sistemas de aeronaves pilotadas a distancia (RPAS) con ${hoursStr} de vuelo verificadas en ${totalFlights} ${totalFlights === 1 ? 'operación' : 'operaciones'} registradas en bitácora digital Zefyrio${activeDrones.length ? `, experiencia operando ${activeDrones.map((d) => droneLabel(d)).slice(0, 3).join(', ')}` : ''}${courses.length ? ` y formación certificada en ${courses.map((c) => localizeCourseCategory(c.category, locale)).slice(0, 2).join(' y ')}` : ''}. Operación bajo protocolos de seguridad pre-vuelo, evaluación de riesgo y cumplimiento normativo.`,
    `Certified Remotely Piloted Aircraft Systems (RPAS) pilot with ${hoursStr} of verified flight time across ${totalFlights} ${totalFlights === 1 ? 'operation' : 'operations'} logged in Zefyrio${activeDrones.length ? `, experienced operating ${activeDrones.map((d) => droneLabel(d)).slice(0, 3).join(', ')}` : ''}${courses.length ? ` and specialized training in ${courses.map((c) => localizeCourseCategory(c.category, locale)).slice(0, 2).join(' and ')}` : ''}. Operates under pre-flight safety checklists, risk assessment, and airspace compliance protocols.`,
    `Piloto profissional de aeronaves remotamente pilotadas (RPAS) com ${hoursStr} de voo verificadas em ${totalFlights} ${totalFlights === 1 ? 'operação' : 'operações'} registradas no diário digital Zefyrio${activeDrones.length ? `, experiência operando ${activeDrones.map((d) => droneLabel(d)).slice(0, 3).join(', ')}` : ''}${courses.length ? ` e formação em ${courses.map((c) => localizeCourseCategory(c.category, locale)).slice(0, 2).join(' e ')}` : ''}. Operação com checklists pré-voo, avaliação de risco e conformidade regulatória.`
  );

  const coreSkills = [
    tr('Operación VLOS', 'VLOS Operations', 'Operação VLOS'),
    tr('Checklists Pre/Post-vuelo', 'Pre/Post-flight Checklists', 'Checklists Pré/Pós-voo'),
    tr('Análisis METAR / Clima', 'METAR & Weather Analysis', 'Análise METAR / Clima'),
    tr('Espacio Aéreo y NOTAMs', 'Airspace & NOTAMs', 'Espaço Aéreo e NOTAMs'),
    tr('Matriz de Riesgo RPAS', 'RPAS Risk Assessment', 'Matriz de Risco RPAS'),
    ...courses.map((c) => localizeCourseCategory(c.category, locale)).slice(0, 4),
  ];

  const docsHtml = documents.length
    ? documents
        .map(
          (d) => `<div class="cv-entry">
            <div class="cv-entry-top">
              <span class="cv-entry-title">${esc(d.title || docKindLoc(d.kind))}</span>
              <span class="cv-entry-date">${d.expires_on ? `${tr('Vence', 'Exp.', 'Val.')} ${esc(d.expires_on)}` : tr('Vigente', 'Active', 'Vigente')}</span>
            </div>
            <div class="cv-entry-sub">${esc([d.authority, d.category, d.number ? `N.º ${d.number}` : ''].filter(Boolean).join(' · ') || docKindLoc(d.kind))}</div>
          </div>`
        )
        .join('')
    : `<p class="cv-empty">${esc(tr('Agrega tu licencia RPAS, certificado médico y póliza en Mi Perfil → Licencias.', 'Add your RPAS license, medical certificate & insurance in My Profile → Licenses.', 'Adicione sua licença RPAS, certificado médico e seguro em Meu Perfil → Licenças.'))}</p>`;

  const coursesHtml = courses.length
    ? courses
        .map(
          (c) => `<div class="cv-entry">
            <div class="cv-entry-top">
              <span class="cv-entry-title">${esc(c.title)}</span>
              <span class="cv-entry-date">${esc([c.hours ? `${c.hours} h` : '', c.completedOn || ''].filter(Boolean).join(' · '))}</span>
            </div>
            <div class="cv-entry-sub">${esc([localizeCourseCategory(c.category, locale), c.institution, c.certificateNumber ? `Cert. ${c.certificateNumber}` : ''].filter(Boolean).join(' · '))}</div>
            ${c.notes ? `<div class="cv-entry-sub" style="color:#64748b">${esc(c.notes)}</div>` : ''}
          </div>`
        )
        .join('')
    : `<p class="cv-empty">${esc(tr('Sin cursos registrados aún. Agrégalos en Cursos y Hoja de Vida.', 'No courses registered yet. Add them in Courses & Resume.', 'Sem cursos registrados ainda. Adicione em Cursos e Currículo.'))}</p>`;

  const dronesHtml = activeDrones.length
    ? activeDrones
        .map(
          (d) => `<div class="cv-entry">
            <div class="cv-entry-top">
              <span class="cv-entry-title">${esc(droneLabel(d))}</span>
              <span class="cv-entry-date">${d.mtow_g != null ? `${d.mtow_g} g MTOW` : ''}</span>
            </div>
            <div class="cv-entry-sub">${esc([d.registration ? `${tr('Matrícula', 'Reg.', 'Matrícula')}: ${d.registration}` : '', d.serial_number ? `${tr('Serie', 'Serial', 'Série')}: ${d.serial_number}` : ''].filter(Boolean).join(' · ') || tr('Aeronave activa en flota', 'Active fleet aircraft', 'Aeronave ativa na frota'))}</div>
          </div>`
        )
        .join('')
    : `<p class="cv-empty">${esc(tr('Sin aeronaves registradas aún en Mis Drones.', 'No aircraft registered yet in My Drones.', 'Sem aeronaves registradas ainda em Meus Drones.'))}</p>`;

  const bodyHtml = `
    <div class="cv-sheet">
      <aside class="cv-side">
        ${avatarUrl ? `<img src="${esc(avatarUrl)}" alt="" class="cv-photo" />` : `<div class="cv-avatar-ph">${esc(initials)}</div>`}

        <div>
          <div class="cv-side-h">${esc(tr('Contacto e Identidad', 'Contact & Identity', 'Contato e Identidade'))}</div>
          ${location ? `<div class="cv-kv"><span>${esc(tr('Ubicación', 'Location', 'Localização'))}</span>${esc(location)}</div>` : ''}
          ${profile?.phone ? `<div class="cv-kv"><span>${esc(tr('Teléfono', 'Phone', 'Telefone'))}</span>${esc(profile.phone)}</div>` : ''}
          ${profile?.doc_number ? `<div class="cv-kv"><span>${esc(profile.doc_type || tr('Documento', 'ID', 'Documento'))}</span>${esc(profile.doc_number)}</div>` : ''}
          ${profile?.operator_name ? `<div class="cv-kv"><span>${esc(tr('Operador / Empresa', 'Operator / Company', 'Operador / Empresa'))}</span>${esc(profile.operator_name)}${profile.operator_number ? ` · ${esc(profile.operator_number)}` : ''}</div>` : ''}
        </div>

        <div>
          <div class="cv-side-h">${esc(tr('Experiencia Verificada', 'Verified Experience', 'Experiência Verificada'))}</div>
          <div class="cv-stat-grid">
            <div class="cv-stat"><div class="n">${esc(hoursStr)}</div><div class="l">${esc(tr('Horas', 'Hours', 'Horas'))}</div></div>
            <div class="cv-stat"><div class="n">${totalFlights}</div><div class="l">${esc(tr('Vuelos', 'Flights', 'Voos'))}</div></div>
            <div class="cv-stat"><div class="n">${activeDrones.length}</div><div class="l">${esc(tr('Drones', 'Drones', 'Drones'))}</div></div>
            <div class="cv-stat"><div class="n">${courses.length}</div><div class="l">${esc(tr('Cursos', 'Courses', 'Cursos'))}</div></div>
          </div>
        </div>

        <div>
          <div class="cv-side-h">${esc(tr('Competencias RPAS', 'RPAS Skills', 'Competências RPAS'))}</div>
          <div>${coreSkills.map((sk) => `<span class="cv-pill">${esc(sk)}</span>`).join('')}</div>
        </div>

        ${places.length ? `
        <div>
          <div class="cv-side-h">${esc(tr('Zonas Operadas', 'Areas Operated', 'Locais Operados'))}</div>
          <div>${places.slice(0, 12).map((pl) => `<span class="cv-pill">${esc(pl)}</span>`).join('')}</div>
        </div>` : ''}
      </aside>

      <main class="cv-main">
        <div class="cv-header">
          <div>
            <div class="kicker">${esc(tr('Curriculum Vitae · Piloto de Drones (RPAS)', 'Resume / CV · Certified Drone Pilot (RPAS)', 'Currículo · Piloto de Drones (RPAS)'))}</div>
            <h1>${esc(pilotName)}</h1>
            <div class="role">${esc(profile?.operator_name || tr('Piloto Profesional de Aeronaves No Tripuladas (RPAS)', 'Professional Unmanned Aircraft Pilot (RPAS)', 'Piloto Profissional de Aeronaves Não Tripuladas (RPAS)'))}</div>
          </div>
          <img src="/logo-light.png" alt="Zefyrio" style="height:26px;width:auto" />
        </div>

        <section>
          <h2 class="cv-sec-h">${esc(tr('Perfil Profesional', 'Professional Profile', 'Perfil Profissional'))}</h2>
          <p class="cv-summary">${esc(summaryText)}</p>
        </section>

        <section>
          <h2 class="cv-sec-h">${esc(tr('Licencias, Habilitaciones y Pólizas', 'Licenses, Ratings & Insurance', 'Licenças, Habilitações e Seguros'))}</h2>
          ${docsHtml}
        </section>

        <section>
          <h2 class="cv-sec-h">${esc(tr('Formación, Cursos y Especializaciones', 'Training, Courses & Specializations', 'Formação, Cursos e Especializações'))}</h2>
          ${coursesHtml}
        </section>

        <section>
          <h2 class="cv-sec-h">${esc(tr('Flota y Experiencia en Equipos', 'Fleet & Aircraft Experience', 'Frota e Experiência em Equipamentos'))}</h2>
          ${dronesHtml}
        </section>

        <div class="cv-foot">
          <span>Zefyrio · ${esc(tr('Bitácora digital verificada (Formato Carta)', 'Verified digital logbook (US Letter)', 'Diário digital verificado (Formato Carta)'))}</span>
          <span>${esc(new Date().toLocaleDateString(dateLoc, { day: '2-digit', month: 'long', year: 'numeric' }))}</span>
        </div>
      </main>
    </div>
  `;

  const fileTitle = locale === 'en'
    ? `RPAS_Pilot_Resume_${pilotName.replace(/\s+/g, '_')}`
    : locale === 'pt'
      ? `Curriculo_Piloto_RPAS_${pilotName.replace(/\s+/g, '_')}`
      : `Hoja_de_Vida_Piloto_RPAS_${pilotName.replace(/\s+/g, '_')}`;

  printReportHtml({
    title: fileTitle,
    pageCss: '@page { size: letter portrait; margin: 10mm; }',
    scopedCss: CV_CSS,
    bodyHtml,
    lang: locale,
  });
}

// Printable two-sided CR80 (85.6mm x 54mm) RPAS Pilot ID Card (Anverso + Reverso).
// Uses mobile-safe `printReportHtml` so it works reliably on iOS, Android and Desktop.

import { printReportHtml } from '@/lib/printHtml';
import { droneLabel, type Drone, type PilotDocument, type PilotProfile } from '@/lib/api/pilot';

function esc(s: string | null | undefined): string {
  return String(s ?? '')
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = Date.parse(iso + 'T12:00:00');
  if (!Number.isFinite(t)) return iso;
  return new Date(t).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function printCarnetPdf(opts: {
  profile: PilotProfile | null;
  avatarUrl: string | null;
  hoursLabel: string;
  complianceLabel: string;
  licenseDoc: PilotDocument | null;
  medicalDoc: PilotDocument | null;
  insuranceDoc: PilotDocument | null;
  selectedDrone: Drone | null;
}) {
  const { profile, avatarUrl, hoursLabel, complianceLabel, licenseDoc, medicalDoc, insuranceDoc, selectedDrone } = opts;
  const pilotName = profile?.full_name?.trim() || 'Piloto RPAS';
  const idLine = [profile?.doc_type, profile?.doc_number].filter(Boolean).join(' · ') || 'Documento no registrado';
  const locLine = [profile?.city, profile?.country].filter(Boolean).join(', ') || '—';
  const todayStr = new Date().toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });

  const photoHtml = avatarUrl
    ? `<img src="${esc(avatarUrl)}" alt="${esc(pilotName)}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
    : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#1e293b;color:#94a3b8;font-size:9px;text-align:center;padding:4px;">SIN FOTO</div>`;

  const bodyHtml = `
    <div class="carnet-sheet">
      <div class="sheet-title">
        <strong>Carnet de Piloto RPAS · Zefyrio</strong>
        <span>Tamaño estándar CR80 (85.6 × 54 mm) · Recorta por la línea punteada y plastifica</span>
      </div>

      <div class="cards-grid">
        <!-- ANVERSO (FRENTE) -->
        <div class="card-wrap">
          <div class="side-label">ANVERSO (FRENTE)</div>
          <div class="cr80 front">
            <div class="front-head">
              <div class="brand">
                <img src="/logo-dark.png" alt="Zefyrio" class="logo" />
                <span>CARNET DE PILOTO RPAS</span>
              </div>
              <span class="pill">${esc(complianceLabel)}</span>
            </div>

            <div class="front-body">
              <div class="photo-box">${photoHtml}</div>
              <div class="id-col">
                <div class="pilot-name">${esc(pilotName)}</div>
                <div class="pilot-sub">${esc(idLine)}</div>
                <div class="pilot-loc">${esc(locLine)} · ${esc(hoursLabel)}</div>

                <div class="meta-grid">
                  <div>
                    <div class="k">LICENCIA RPAS</div>
                    <div class="v mono">${esc(licenseDoc?.number || 'No registrada')}</div>
                    <div class="s">${esc([licenseDoc?.authority, licenseDoc?.category].filter(Boolean).join(' · ') || '—')}</div>
                  </div>
                  <div>
                    <div class="k">VENCIMIENTO LIC.</div>
                    <div class="v mono">${esc(fmtDate(licenseDoc?.expires_on))}</div>
                    <div class="s">Operador: ${esc(profile?.operator_name || 'Independiente')}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- REVERSO (DORSO) -->
        <div class="card-wrap">
          <div class="side-label">REVERSO (DORSO)</div>
          <div class="cr80 back">
            <div class="back-head">
              <span>INFORMACIÓN OPERATIVA Y CREDENCIALES</span>
              <span>Zefyrio RPAS</span>
            </div>

            <div class="back-rows">
              <div class="row">
                <span class="bk">AERONAVE PRINCIPAL</span>
                <span class="bv">${esc(selectedDrone ? droneLabel(selectedDrone) : 'Sin dron registrado')}</span>
              </div>
              <div class="row two">
                <div>
                  <span class="bk">MATRÍCULA / REGISTRO</span>
                  <span class="bv mono">${esc(selectedDrone?.registration || '—')}</span>
                </div>
                <div>
                  <span class="bk">SERIE / MTOW</span>
                  <span class="bv mono">${esc([selectedDrone?.serial_number, selectedDrone?.mtow_g ? `${selectedDrone.mtow_g}g` : null].filter(Boolean).join(' · ') || '—')}</span>
                </div>
              </div>
              <div class="row two">
                <div>
                  <span class="bk">CERTIFICADO MÉDICO</span>
                  <span class="bv mono">${esc(medicalDoc?.number || '—')}</span>
                  <span class="bs">Vence: ${esc(fmtDate(medicalDoc?.expires_on))}</span>
                </div>
                <div>
                  <span class="bk">PÓLIZA SEGURO RC</span>
                  <span class="bv mono">${esc(insuranceDoc?.number || '—')}</span>
                  <span class="bs">Vence: ${esc(fmtDate(insuranceDoc?.expires_on))}</span>
                </div>
              </div>
              <div class="row two">
                <div>
                  <span class="bk">TELÉFONO / EMERGENCIAS</span>
                  <span class="bv mono">${esc(profile?.phone || '—')}</span>
                </div>
                <div>
                  <span class="bk">REG. OPERADOR</span>
                  <span class="bv mono">${esc(profile?.operator_number || '—')}</span>
                </div>
              </div>
            </div>

            <div class="back-foot">
              <div class="sig">Firma del titular</div>
              <div class="issued">Actualizado: ${esc(todayStr)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const scopedCss = `
    #zefyrio-print-root .carnet-sheet {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #0f172a;
      padding: 8mm 4mm;
    }
    #zefyrio-print-root .sheet-title {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-bottom: 8mm;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 3mm;
    }
    #zefyrio-print-root .sheet-title strong { font-size: 13pt; }
    #zefyrio-print-root .sheet-title span { font-size: 8.5pt; color: #64748b; }
    #zefyrio-print-root .cards-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 10mm;
      align-items: flex-start;
    }
    #zefyrio-print-root .card-wrap {
      display: flex;
      flex-direction: column;
      gap: 2mm;
    }
    #zefyrio-print-root .side-label {
      font-size: 7.5pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #64748b;
    }
    #zefyrio-print-root .cr80 {
      width: 85.6mm;
      height: 54mm;
      border-radius: 3.2mm;
      border: 0.4mm dashed #94a3b8;
      box-sizing: border-box;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    #zefyrio-print-root .front {
      background: linear-gradient(140deg, #0f172a 0%, #1e293b 55%, #0c4a6e 100%);
      color: #ffffff;
      padding: 3.2mm 3.6mm;
    }
    #zefyrio-print-root .front-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2.5mm;
    }
    #zefyrio-print-root .brand {
      display: flex;
      align-items: center;
      gap: 1.5mm;
      font-size: 6.5pt;
      font-weight: 800;
      letter-spacing: 0.1em;
      color: #bae6fd;
    }
    #zefyrio-print-root .logo { height: 3.8mm; width: auto; }
    #zefyrio-print-root .pill {
      font-size: 6pt;
      font-weight: 700;
      padding: 0.8mm 2mm;
      border-radius: 999px;
      background: rgba(255,255,255,0.14);
      color: #e2e8f0;
    }
    #zefyrio-print-root .front-body {
      display: flex;
      gap: 3mm;
      flex: 1;
      min-height: 0;
    }
    #zefyrio-print-root .photo-box {
      width: 21mm;
      height: 27mm;
      border-radius: 2mm;
      overflow: hidden;
      border: 0.4mm solid rgba(255,255,255,0.3);
      flex-shrink: 0;
    }
    #zefyrio-print-root .id-col {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    #zefyrio-print-root .pilot-name {
      font-size: 10pt;
      font-weight: 800;
      line-height: 1.15;
    }
    #zefyrio-print-root .pilot-sub {
      font-size: 6.8pt;
      color: #cbd5e1;
      margin-top: 0.6mm;
    }
    #zefyrio-print-root .pilot-loc {
      font-size: 6.5pt;
      color: #7dd3fc;
      margin-top: 0.4mm;
    }
    #zefyrio-print-root .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2mm;
      margin-top: auto;
      padding-top: 2mm;
      border-top: 0.25mm solid rgba(255,255,255,0.18);
    }
    #zefyrio-print-root .k { font-size: 5.2pt; font-weight: 700; color: #94a3b8; letter-spacing: 0.06em; }
    #zefyrio-print-root .v { font-size: 7.2pt; font-weight: 800; margin-top: 0.3mm; }
    #zefyrio-print-root .s { font-size: 5.5pt; color: #cbd5e1; margin-top: 0.2mm; }
    #zefyrio-print-root .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }

    #zefyrio-print-root .back {
      background: #ffffff;
      color: #0f172a;
      padding: 3mm 3.6mm;
    }
    #zefyrio-print-root .back-head {
      display: flex;
      justify-content: space-between;
      font-size: 5.8pt;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #0369a1;
      border-bottom: 0.3mm solid #e2e8f0;
      padding-bottom: 1.4mm;
      margin-bottom: 1.8mm;
    }
    #zefyrio-print-root .back-rows {
      display: flex;
      flex-direction: column;
      gap: 1.6mm;
      flex: 1;
    }
    #zefyrio-print-root .row { display: flex; flex-direction: column; }
    #zefyrio-print-root .row.two { display: grid; grid-template-columns: 1fr 1fr; gap: 2mm; }
    #zefyrio-print-root .bk { display: block; font-size: 5pt; font-weight: 700; color: #64748b; letter-spacing: 0.05em; }
    #zefyrio-print-root .bv { display: block; font-size: 7pt; font-weight: 700; color: #0f172a; }
    #zefyrio-print-root .bs { display: block; font-size: 5.4pt; color: #475569; }
    #zefyrio-print-root .back-foot {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: auto;
      padding-top: 1.5mm;
    }
    #zefyrio-print-root .sig {
      width: 34mm;
      border-top: 0.3mm solid #475569;
      font-size: 5.5pt;
      color: #64748b;
      padding-top: 0.6mm;
    }
    #zefyrio-print-root .issued { font-size: 5.5pt; color: #64748b; }
  `;

  void printReportHtml({
    title: `Carnet_Piloto_RPAS_${pilotName.replace(/\s+/g, '_')}`,
    pageCss: '@page { size: A4; margin: 10mm; }',
    scopedCss,
    bodyHtml,
  });
}

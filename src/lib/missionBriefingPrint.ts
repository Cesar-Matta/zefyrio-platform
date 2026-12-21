import type { Locale } from '@/store/useStore';
import { missionBriefingCss, missionBriefingHtml, type MissionBriefing } from './missionBriefing';
import type { IssuedPlanningReport } from './planningReport';

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const planningPrintCss = missionBriefingCss + `
.planning-print{color:#172554;background:#fff;font:12px/1.45 Arial,sans-serif}
.planning-page{width:215.9mm;height:279.4mm;box-sizing:border-box;padding:14mm 14mm 16mm;position:relative;background:#fff;overflow:hidden;break-inside:avoid;page-break-inside:avoid;break-after:page;page-break-after:always;margin:0 auto 12px}
.planning-page:last-child{break-after:auto;page-break-after:auto}
.planning-brand{height:22mm;display:flex;gap:12px;align-items:flex-start;border-bottom:2px solid #007aff;box-sizing:border-box;padding-bottom:10px}
.planning-brand img{width:34px;height:34px;object-fit:contain}.planning-brand b{font-size:20px}.planning-brand small{display:block;font-size:10px;line-height:1.5}.planning-brand .identifiers{margin-left:auto;text-align:right;font-size:10px;line-height:1.6}
.planning-page-content.mission-briefing{height:calc(100% - 22mm);padding:10px 0 0;box-sizing:border-box;overflow:hidden;font:12px/1.45 Arial,sans-serif}
.planning-page-content h1{font-size:22px;margin:10px 0}.planning-page-content h2{font-size:15px;margin:18px 0 8px;break-after:avoid}.planning-page-content section:first-child h2{margin-top:4px}
.planning-page-content p{margin:8px 0;orphans:3;widows:3}.planning-page-content figure{margin:12px 0;text-align:center}.planning-page-content svg{height:155px;width:100%}
.planning-page-content .metrics{gap:8px}.planning-page-content .metrics div{padding:9px;break-inside:avoid}.planning-page-content .metrics strong{font-size:19px}
.planning-page-content table{font-size:11px;line-height:1.35;width:100%;table-layout:fixed}.planning-page-content th,.planning-page-content td{padding:7px;overflow-wrap:anywhere}.planning-page-content tr{break-inside:avoid}
.planning-footer{position:absolute;bottom:8mm;left:14mm;right:14mm;border-top:1px solid #b8c7db;padding-top:6px;display:flex;justify-content:space-between;gap:12px;font:10px/1.4 Arial,sans-serif;color:#52647a}
.planning-signature{border:1px solid #b8c7db;border-radius:10px;padding:12px;margin-top:18px;break-inside:avoid}.planning-signature-line{border-bottom:1px solid #172554;height:42px;margin-bottom:7px;max-width:300px}.planning-draft{color:#9a3412;font-weight:bold}
@media print{.planning-page{margin:0;box-shadow:none}.planning-print{width:215.9mm}.planning-page-content{overflow:hidden}}
`;

/** Explicit physical pages keep numbering and row boundaries consistent across browsers. */
export function planningPrintDocument(report: MissionBriefing, issued: IssuedPlanningReport | null, locale: Locale, draftPilotName = '', draftOperationNumber = '') {
  const L = (es: string, en: string, pt: string) => locale === 'en' ? en : locale === 'pt' ? pt : es;
  const reportNumber = issued?.reportNumber ?? L('BORRADOR SIN CONSECUTIVO', 'DRAFT WITHOUT NUMBER', 'RASCUNHO SEM NÚMERO');
  const operation = issued?.operationNumber ?? (/^OP-\d{4}-\d{6,}$/.test(draftOperationNumber) ? draftOperationNumber : L('Por asignar al guardar', 'Assigned when saved', 'Atribuída ao salvar'));
  const pilot = issued?.pilotName ?? (draftPilotName.trim() || L('Nombre pendiente en Mi perfil', 'Name missing in My profile', 'Nome pendente em Meu perfil'));
  const content = { ...report, sections: [...report.sections, {
    title: L('Descargo de responsabilidad y alcance', 'Disclaimer and scope', 'Isenção de responsabilidade e escopo'),
    paragraphs: [L('Este informe es una ayuda para planificar. Sus cifras son estimaciones basadas en los datos y supuestos indicados; las condiciones pueden cambiar. No constituye autorización de vuelo ni garantiza seguridad, autonomía, enlace o cobertura. No sustituye la inspección en campo, las instrucciones del fabricante ni las comprobaciones y permisos exigidos para la operación. El piloto al mando debe revisar los datos, su vigencia, el equipo, el entorno y las restricciones antes de ejecutar el vuelo.',
      'This report supports planning. Its figures are estimates based on the stated data and assumptions; conditions may change. It is not a flight authorization or a guarantee of safety, endurance, radio link or coverage. It does not replace on-site inspection, manufacturer instructions or the checks and permissions required for the operation. The pilot in command must review the data, its currency, the equipment, surroundings and restrictions before flying.',
      'Este relatório apoia o planejamento. Seus valores são estimativas baseadas nos dados e hipóteses indicados; as condições podem mudar. Não constitui autorização de voo nem garante segurança, autonomia, enlace ou cobertura. Não substitui inspeção no local, instruções do fabricante nem verificações e permissões exigidas para a operação. O piloto em comando deve revisar os dados, sua validade, o equipamento, o entorno e as restrições antes de voar.')],
  }].map((section, i) => ({ ...section, title: `${i + 1}. ${section.title}` })) };
  const source = document.createElement('div');
  source.innerHTML = missionBriefingHtml(content);
  const signature = document.createElement('section');
  signature.className = 'planning-signature';
  signature.innerHTML = `<h2>${content.sections.length + 1}. ${esc(L('Declaración y firma del piloto', 'Pilot statement and signature', 'Declaração e assinatura do piloto'))}</h2><p>${esc(L(`Este informe de planificación fue elaborado por ${pilot} a través de la plataforma Zefyrio para la operación ${operation}. La firma del piloto deja constancia de su revisión.`, `This planning report was prepared by ${pilot} through the Zefyrio platform for operation ${operation}. The pilot’s signature records their review.`, `Este relatório de planejamento foi elaborado por ${pilot} por meio da plataforma Zefyrio para a operação ${operation}. A assinatura do piloto registra sua revisão.`))}</p><div class="planning-signature-line"></div><p><b>${esc(pilot)}</b><br/>${esc(L('Firma del piloto al revisar · Fecha:', 'Pilot signature upon review · Date:', 'Assinatura do piloto ao revisar · Data:'))} __________________</p>`;
  source.firstElementChild!.append(signature);
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none';
  const style = document.createElement('style'); style.textContent = planningPrintCss; host.append(style);
  document.body.append(host);
  const pages: HTMLElement[] = [];
  let slot: HTMLElement;
  function newPage() {
    const page = document.createElement('section'); page.className = 'planning-page';
    page.innerHTML = `<header class="planning-brand"><img src="/logo-light.png" alt="Zefyrio"/><div><b>Zefyrio</b><small>${esc(report.title)}</small></div><div class="identifiers"><strong class="${issued ? '' : 'planning-draft'}">${esc(reportNumber)}</strong><br/>${esc(L('Operación', 'Operation', 'Operação'))}: ${esc(operation)}</div></header><main class="planning-page-content mission-briefing"></main><footer class="planning-footer"><span>Zefyrio · ${esc(reportNumber)}</span><span class="planning-page-number"></span></footer>`;
    host.append(page); pages.push(page); slot = page.querySelector('main')!;
  }
  const fits = () => slot.scrollHeight <= slot.clientHeight + 1;
  function appendAtomic(node: HTMLElement) {
    slot.append(node);
    if (fits()) return;
    node.remove();
    if (slot.children.length) newPage();
    slot.append(node);
    if (!fits()) throw new Error('Report block exceeds a page');
  }
  function splitSection(section: HTMLElement) {
    const heading = section.querySelector('h2')!;
    let fragment: HTMLElement;
    function start(continued: boolean) {
      fragment = section.cloneNode(false) as HTMLElement;
      const h = heading.cloneNode(true) as HTMLElement;
      if (continued) h.textContent += L(' (continuación)', ' (continued)', ' (continuação)');
      fragment.append(h); slot.append(fragment);
    }
    start(false);
    for (const child of Array.from(section.children)) {
      if (child === heading) continue;
      if (child.tagName === 'TABLE') {
        const table = child as HTMLTableElement;
        let part: HTMLTableElement, tbody: HTMLTableSectionElement;
        const tableStart = () => { part = table.cloneNode(false) as HTMLTableElement; if (table.tHead) part.append(table.tHead.cloneNode(true)); tbody = document.createElement('tbody'); part.append(tbody); fragment.append(part); };
        tableStart();
        for (const row of Array.from(table.tBodies[0]?.rows ?? [])) {
          const cloned = row.cloneNode(true) as HTMLElement; tbody!.append(cloned);
          if (fits()) continue;
          cloned.remove(); if (!tbody!.children.length) part!.remove();
          if (fragment!.children.length === 1) fragment!.remove();
          newPage(); start(true); tableStart(); tbody!.append(cloned);
          if (!fits()) throw new Error('Report row exceeds a page');
        }
      } else {
        const copy = child.cloneNode(true) as HTMLElement; fragment!.append(copy);
        if (fits()) continue;
        copy.remove(); if (fragment!.children.length === 1) fragment!.remove();
        newPage(); start(true); fragment!.append(copy);
        if (!fits() && child.tagName === 'P') {
          copy.remove();
          const words = (child.textContent ?? '').split(/\s+/); let chunk = document.createElement('p'); fragment!.append(chunk);
          for (const word of words) {
            const before = chunk.textContent ?? ''; chunk.textContent = `${before} ${word}`.trim();
            if (!fits()) { chunk.textContent = before; newPage(); start(true); chunk = document.createElement('p'); chunk.textContent = word; fragment!.append(chunk); }
          }
        } else if (!fits()) throw new Error('Report content exceeds a page');
      }
    }
  }
  try {
    newPage();
    for (const original of Array.from(source.firstElementChild!.children)) {
      const block = original.cloneNode(true) as HTMLElement;
      slot!.append(block);
      if (fits()) continue;
      block.remove(); if (slot!.children.length) newPage(); slot!.append(block);
      if (fits()) continue;
      block.remove();
      if (block.tagName === 'SECTION' && !block.classList.contains('planning-signature')) splitSection(block);
      else appendAtomic(block);
    }
    pages.forEach((p, i) => { p.querySelector('.planning-page-number')!.textContent = L(`Página ${i + 1} de ${pages.length}`, `Page ${i + 1} of ${pages.length}`, `Página ${i + 1} de ${pages.length}`); });
    return { title: `${reportNumber} · Zefyrio`, bodyHtml: `<div class="planning-print">${pages.map(p => p.outerHTML).join('')}</div>`, pageCss: '@page{size:Letter;margin:0}', scopedCss: planningPrintCss, lang: locale };
  } finally { host.remove(); }
}

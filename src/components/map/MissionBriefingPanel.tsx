'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import { FileDown, BatteryMedium, Loader2 } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { printReportHtml } from '@/lib/printHtml';
import { missionRouteSvg, type BriefingInput, type MissionBriefing } from '@/lib/missionBriefing';
import { planningPrintDocument } from '@/lib/missionBriefingPrint';
import { planningReceipt, type PlanningIssueDraft } from '@/lib/planningReport';
import { fetchWithTimeout } from '@/lib/api/fetchWithTimeout';
import { missionDecision } from '@/lib/missionDecision';

export default function MissionBriefingPanel({ report: draftReport, input, revision, operationId, pilotName, issuance, setIssuance, beforeIssue, operationNumber }: { report: MissionBriefing; input: BriefingInput; revision: string; operationId: string; pilotName: string; issuance: PlanningIssueDraft | null; setIssuance: Dispatch<SetStateAction<PlanningIssueDraft | null>>; beforeIssue: () => Promise<boolean>; operationNumber?: string }) {
  const { tr, locale } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const record = issuance?.revision === revision ? issuance.receipt ?? null : null;
  const report = record?.snapshot ?? draftReport;
  const decision = missionDecision(input, locale);
  function preview(numbered = false) {
    if (!numbered && !decision.canSave) return;
    try { printReportHtml(planningPrintDocument(report, numbered ? record : null, locale, pilotName, operationNumber)); }
    catch { setError(tr('No se pudo preparar el PDF. Inténtalo de nuevo.', 'Could not prepare the PDF. Try again.', 'Não foi possível preparar o PDF. Tente novamente.')); }
  }
  async function issue() {
    if (record) { preview(true); return; }
    if (busy || !decision.canSave) return;
    const { drone, ...data } = input;
    const pending = issuance?.revision === revision ? issuance : { revision, body: JSON.stringify({ requestId: crypto.randomUUID(), operationId, locale, input: { ...data, droneId: drone?.id } }) };
    if (pending !== issuance) setIssuance(pending);
    setBusy(true); setError('');
    try {
      if (!(await beforeIssue())) return;
      const response = await fetchWithTimeout('/api/planning-reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: pending.body }, 18_000);
      const data = await response.json();
      if (!response.ok) {
        setError(data.error === 'pilot_name' ? tr('Completa tu nombre en Mi perfil para emitir el informe.', 'Complete your name in My profile to issue the report.', 'Preencha seu nome em Meu perfil para emitir o relatório.')
          : data.error === 'auth' ? tr('Inicia sesión con tu cuenta para obtener el consecutivo.', 'Sign in to your account to obtain a report number.', 'Entre na sua conta para obter o número do relatório.')
          : tr('No se pudo emitir el informe. Revisa los datos e inténtalo de nuevo; el reintento conserva su identificador.', 'Could not issue the report. Review the data and retry; the retry keeps its identifier.', 'Não foi possível emitir o relatório. Revise os dados e tente novamente; a nova tentativa mantém seu identificador.'));
        return;
      }
      const receipt = planningReceipt(data);
      if (!receipt) throw new Error('Invalid receipt');
      const confirmed = { ...pending, receipt };
      setIssuance(current => current?.body === pending.body ? confirmed : current);
      printReportHtml(planningPrintDocument(receipt.snapshot, receipt, locale));
    } catch { setError(tr('La emisión no se confirmó. Reintenta para recuperar el mismo informe sin duplicarlo.', 'Issuance was not confirmed. Retry to retrieve the same report without duplicating it.', 'A emissão não foi confirmada. Tente novamente para recuperar o mesmo relatório sem duplicá-lo.')); }
    finally { setBusy(false); }
  }
  return <div className="space-y-3 sm:space-y-5" aria-live="polite" data-testid="mission-briefing">
    <section className="space-y-4 rounded-3xl border bg-[var(--z-card)] p-5 shadow-sm" style={{ borderColor: 'var(--z-border)' }}>
      <div className="flex items-center gap-2"><BatteryMedium size={21} className="text-[var(--z-cyan)]" /><h3 className="text-lg font-semibold">{report.title}</h3></div>
      <p className="break-words text-xs leading-relaxed text-[var(--z-muted)]">{report.subtitle}</p>
      <div role={decision.level === 'blocked' ? 'alert' : 'status'} className="rounded-2xl border-2 p-4" style={{ borderColor: decision.level === 'blocked' ? 'var(--color-system-red)' : 'var(--color-system-orange)', background: 'var(--z-surface)' }}>
        <p className="text-xl font-bold" style={{ color: decision.level === 'blocked' ? 'var(--color-system-red)' : 'var(--z-text)' }}>{decision.title}</p>
        {decision.reasons.length > 0 && <ol className="mt-4 space-y-4">{decision.reasons.map(r => <li key={r.code}><p className="text-sm font-semibold">{r.text}</p><p className="mt-1 text-sm leading-relaxed text-[var(--z-muted)]">{r.action}</p></li>)}</ol>}
        {!decision.canSave && <p className="mt-4 text-sm font-semibold">{tr('Corrige las causas y vuelve a calcular. Guardar y emitir el plan están bloqueados.', 'Correct the causes and recalculate. Saving and issuing the plan are blocked.', 'Corrija as causas e recalcule. Salvar e emitir o plano estão bloqueados.')}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">{report.metrics.map(m => <div key={m.label} className="rounded-2xl bg-[var(--z-surface)] p-3"><p className="text-xs leading-relaxed text-[var(--z-muted)]">{m.label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{m.value}</p></div>)}</div>
      {record && <p className="rounded-xl bg-[var(--z-surface)] p-3 text-sm font-semibold">{record.reportNumber}<br />{tr('Operación', 'Operation', 'Operação')} {record.operationNumber}<br /><span className="text-xs font-normal">{record.pilotName} · {tr('Firma pendiente de revisión', 'Signature pending review', 'Assinatura pendente de revisão')}</span></p>}
      <button type="button" disabled={busy || !input.drone?.id || !decision.canSave && !record} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-[var(--z-cyan)] disabled:opacity-40" style={{ borderColor: 'var(--z-border)' }} onClick={issue}>{busy ? <Loader2 size={18} className="animate-spin" /> : <FileDown size={18} />}{busy ? tr('Emitiendo informe…', 'Issuing report…', 'Emitindo relatório…') : record ? tr('Abrir informe con consecutivo', 'Open numbered report', 'Abrir relatório numerado') : tr('Emitir informe con consecutivo', 'Issue numbered report', 'Emitir relatório numerado')}</button>
      <button type="button" disabled={!decision.canSave} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-[var(--z-cyan)] disabled:opacity-40" style={{ borderColor: 'var(--z-border)' }} onClick={() => preview(false)}>{tr('Vista previa / PDF borrador', 'Preview / draft PDF', 'Prévia / PDF rascunho')}</button>
      {error && <p role="alert" className="text-sm text-[var(--color-system-orange)]">{error}</p>}
    </section>
    <figure className="rounded-3xl border bg-[var(--z-card)] p-5" style={{ borderColor: 'var(--z-border)' }}>
      <div className="mx-auto max-w-[260px]" role="img" aria-label={report.routeLabel} dangerouslySetInnerHTML={{ __html: missionRouteSvg(report.routePoints) }} />
      <figcaption className="text-center text-xs text-[var(--z-muted)]">{report.routeLabel}</figcaption>
    </figure>
    {report.sections.map((section, index) => <details key={section.title} className="rounded-3xl border bg-[var(--z-card)] px-4" style={{ borderColor: 'var(--z-border)' }}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]">{section.title}</summary>
      <div className="space-y-3 pb-4">
        {section.paragraphs?.map((p, i) => <p key={i} className="text-sm leading-relaxed text-[var(--z-muted)]">{p}</p>)}
        {index === 2 && <div className="max-h-80 space-y-3 overflow-y-auto" aria-label={tr('Evolución de batería', 'Battery progression', 'Evolução da bateria')}>{report.batteries.map((p, i) => <div key={i} className="text-xs">
          <div className="mb-1 flex justify-between gap-3"><span>{p.label}</span><span>{p.pct === null ? '—' : `${p.pct.toFixed(1)} %`}</span></div>
          <div className="relative h-3 overflow-hidden rounded-full bg-[var(--z-surface)]"><span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, p.pct ?? 0))}%`, background: p.pct !== null && p.pct < report.reservePct ? 'var(--color-system-red)' : 'var(--z-cyan)' }} /><span className="absolute inset-y-0 border-l-2 border-dashed border-[var(--z-text)]" style={{ left: `${report.reservePct}%` }} /></div>
        </div>)}</div>}
        {section.rows && section.columns && <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--z-border)' }} tabIndex={0} role="region" aria-label={section.title}>
          <table className="w-full min-w-[520px] text-left text-xs"><thead className="bg-[var(--z-surface)]"><tr>{section.columns.map(c => <th scope="col" key={c} className="px-3 py-3 font-semibold">{c}</th>)}</tr></thead><tbody>{section.rows.map((row, i) => <tr key={i} className="border-t" style={{ borderColor: 'var(--z-border)' }}>{row.map((c, j) => <td key={j} className="px-3 py-3 align-top tabular-nums">{c}</td>)}</tr>)}</tbody></table>
        </div>}
      </div>
    </details>)}
  </div>;
}

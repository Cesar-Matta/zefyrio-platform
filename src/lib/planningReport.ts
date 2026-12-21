import type { MissionBriefing } from './missionBriefing';
import { missionRouteSvg } from './missionBriefing';
import { validPoint } from './missionPlanner';

export interface IssuedPlanningReport {
  id: string; operationId: string; operationNumber: string; reportNumber: string;
  pilotName: string; issuedAt: string; snapshot: MissionBriefing;
}
export interface PlanningIssueDraft { revision: string; body: string; receipt?: IssuedPlanningReport }
export const PLANNING_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validBriefing(report: MissionBriefing): boolean {
  const strings = (a: unknown, max: number) => Array.isArray(a) && a.length <= max && a.every(s => typeof s === 'string' && s.length <= 20000);
  return !!report && ['title', 'subtitle', 'status', 'routeLabel'].every(k => typeof report[k as keyof MissionBriefing] === 'string')
    && strings(report.alerts, 50) && Array.isArray(report.routePoints) && report.routePoints.length <= 200 && report.routePoints.every(validPoint)
    && Array.isArray(report.metrics) && report.metrics.length <= 12 && report.metrics.every(m => typeof m.label === 'string' && typeof m.value === 'string')
    && Array.isArray(report.sections) && report.sections.length <= 20 && report.sections.every(s => typeof s.title === 'string' && (!s.paragraphs || strings(s.paragraphs, 1100)) && (!s.columns || strings(s.columns, 10)) && (!s.rows || Array.isArray(s.rows) && s.rows.length <= 1000 && s.rows.every(r => strings(r, 10))))
    && Array.isArray(report.batteries) && report.batteries.length <= 201 && report.batteries.every(b => typeof b.label === 'string' && (b.pct === null || Number.isFinite(b.pct))) && Number.isFinite(report.reservePct);
}

export function planningReceipt(raw: unknown): IssuedPlanningReport | null {
  const r = raw as Partial<IssuedPlanningReport> & { snapshot?: { report?: MissionBriefing } };
  if (!r || !PLANNING_UUID.test(r.id ?? '') || !PLANNING_UUID.test(r.operationId ?? '')
    || !/^OP-\d{4}-\d{6,}$/.test(r.operationNumber ?? '') || !/^IPV-\d{4}-\d{6,}$/.test(r.reportNumber ?? '')
    || typeof r.pilotName !== 'string' || !r.pilotName || !Number.isFinite(Date.parse(r.issuedAt ?? '')) || !r.snapshot?.report || !validBriefing(r.snapshot.report)) return null;
  return { id: r.id!, operationId: r.operationId!, operationNumber: r.operationNumber!, reportNumber: r.reportNumber!, pilotName: r.pilotName, issuedAt: r.issuedAt!, snapshot: { ...r.snapshot.report, routeSvg: missionRouteSvg(r.snapshot.report.routePoints) } };
}

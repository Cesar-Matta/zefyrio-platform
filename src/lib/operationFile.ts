import { DEFAULT_MISSION_SETTINGS, routeProblem, settingsValid, type MissionPoint, type MissionSettings, type MissionWind } from './missionPlanner';
import { PLANNING_UUID } from './planningReport';
import { PREFLIGHT_ITEMS, POSTFLIGHT_ITEMS } from './mission';

export interface OperationPermit {
  id: string; title: string; authority: string; reference: string;
  status: 'pending' | 'attached' | 'not-required'; note: string; paths: string[];
  validFrom: string; validUntil: string;
}
export interface MissionCameraPlan {
  sensorWidthMm: number; sensorHeightMm: number; focalLengthMm: number;
  imageWidthPx: number; imageHeightPx: number;
  frontalOverlapPct: number; sideOverlapPct: number; intervalSec: number;
  /** Optional measured/planned gap between parallel flight lines. */
  lineSpacingM?: number;
  parallelLines?: number;
  capture: 'photo' | 'video';
}
export interface OperationMeta {
  name: string; notes: string; windowStart: string; windowEnd: string;
  status: 'planned' | 'in-progress' | 'closed' | 'cancelled';
  permits: OperationPermit[]; preflight: Record<string, boolean>; postflight: Record<string, boolean>;
  sessionIds: string[];
  camera?: MissionCameraPlan;
}
export interface OperationAnalysis {
  winds: (MissionWind | null)[]; checkedAt: number | null;
  coverage: 'pending' | 'available' | 'partial' | 'unavailable'; restrictions: string[];
}
export interface OperationDraft extends OperationMeta {
  schema: 1; points: MissionPoint[]; droneId: string; settings: MissionSettings; analysis: OperationAnalysis | null;
}
export interface OperationRecord {
  id: string; number: string; revision: number; updatedAt: string; copiedFrom: string | null; draft: OperationDraft;
}
export interface OperationSummary { id: string; number: string; revision: number; name: string; updatedAt: string }
export interface OperationReport { id: string; number: string; issuedAt: string; pilotName: string }
export const operationNumber = (year: number, n: number | string) => `OP-${year}-${String(n).padStart(6, '0')}`;
export const emptyOperationMeta = (): OperationMeta => ({ name: '', notes: '', windowStart: '', windowEnd: '', status: 'planned', permits: [], preflight: {}, postflight: {}, sessionIds: [] });
export const operationMeta = (d: OperationMeta): OperationMeta => ({ name: d.name, notes: d.notes, windowStart: d.windowStart, windowEnd: d.windowEnd, status: d.status, permits: d.permits, preflight: d.preflight, postflight: d.postflight, sessionIds: d.sessionIds, ...(d.camera ? { camera: d.camera } : {}) });
export function operationFingerprint(value: unknown): string {
  const sorted = (v: unknown): unknown => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted((v as Record<string, unknown>)[k])])) : v;
  return JSON.stringify(sorted(value));
}
export function sameOperationPlan(a: OperationDraft, b: OperationDraft): boolean {
  const plan = (d: OperationDraft) => ({ points: d.points, droneId: d.droneId, settings: d.settings, windowStart: d.windowStart, windowEnd: d.windowEnd, camera: d.camera });
  return operationFingerprint(plan(a)) === operationFingerprint(plan(b));
}
export function reuseOperation(d: OperationDraft, name: string): OperationDraft {
  return { ...structuredClone(d), name, status: 'planned', windowStart: '', windowEnd: '', sessionIds: [], preflight: {}, postflight: {}, analysis: null,
    settings: { ...d.settings, batteryPct: DEFAULT_MISSION_SETTINGS.batteryPct },
    permits: d.permits.map(p => ({ ...p, id: crypto.randomUUID(), reference: '', status: 'pending', paths: [], validFrom: '', validUntil: '', note: '' })) };
}
const text = (s: unknown, max: number): s is string => typeof s === 'string' && s.length <= max;
const date = (s: unknown) => s === '' || typeof s === 'string' && Number.isFinite(Date.parse(s));
export function validOperationAnalysis(a: unknown): a is OperationAnalysis {
  const x = a as OperationAnalysis;
  return !!x && [null, 'number'].includes(x.checkedAt === null ? null : typeof x.checkedAt) && (x.checkedAt === null || Number.isFinite(x.checkedAt))
    && ['pending', 'available', 'partial', 'unavailable'].includes(x.coverage) && Array.isArray(x.winds) && x.winds.length <= 399
    && x.winds.every(w => w === null || typeof w === 'object' && [w.speedKmh, w.directionDeg, w.time].every(Number.isFinite) && w.speedKmh >= 0 && w.speedKmh <= 400 && w.directionDeg >= 0 && w.directionDeg <= 360 && (w.gustKmh === null || Number.isFinite(w.gustKmh) && w.gustKmh! >= 0 && w.gustKmh! <= 400))
    && Array.isArray(x.restrictions) && x.restrictions.length <= 1000 && x.restrictions.every(s => text(s, 10000));
}
export function validMissionCameraPlan(value: unknown): value is MissionCameraPlan {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const c = value as MissionCameraPlan;
  return [c.sensorWidthMm, c.sensorHeightMm].every(n => Number.isFinite(n) && n >= 1 && n <= 100)
    && Number.isFinite(c.focalLengthMm) && c.focalLengthMm >= 1 && c.focalLengthMm <= 500
    && [c.imageWidthPx, c.imageHeightPx].every(n => Number.isInteger(n) && n >= 100 && n <= 100_000)
    && [c.frontalOverlapPct, c.sideOverlapPct].every(n => Number.isFinite(n) && n >= 0 && n <= 90)
    && Number.isFinite(c.intervalSec) && c.intervalSec >= 0.2 && c.intervalSec <= 120
    && (c.lineSpacingM === undefined || Number.isFinite(c.lineSpacingM) && c.lineSpacingM > 0 && c.lineSpacingM <= 10_000)
    && (c.parallelLines === undefined || Number.isInteger(c.parallelLines) && c.parallelLines >= 1 && c.parallelLines <= 500)
    && ['photo', 'video'].includes(c.capture);
}
export function validOperationDraft(value: unknown, owner?: string): value is OperationDraft {
  const d = value as OperationDraft;
  const checks = (v: unknown, ids: string[]) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([k, b]) => ids.includes(k) && typeof b === 'boolean');
  if (!d || d.schema !== 1 || !text(d.name, 150) || !d.name.trim() || !text(d.notes, 5000) || !date(d.windowStart) || !date(d.windowEnd)
    || d.windowStart && d.windowEnd && Date.parse(d.windowEnd) < Date.parse(d.windowStart)
    || !['planned', 'in-progress', 'closed', 'cancelled'].includes(d.status) || !PLANNING_UUID.test(d.droneId)
    || !Array.isArray(d.points) || d.points.length < 2 || routeProblem(d.points) !== null || !d.settings || !settingsValid(d.settings)
    || !checks(d.preflight, PREFLIGHT_ITEMS.map(i => i.id)) || !checks(d.postflight, POSTFLIGHT_ITEMS.map(i => i.id))
    || d.camera !== undefined && !validMissionCameraPlan(d.camera)
    || !Array.isArray(d.sessionIds) || d.sessionIds.length > 100 || !d.sessionIds.every(i => PLANNING_UUID.test(i))
    || d.analysis !== null && !validOperationAnalysis(d.analysis) || !Array.isArray(d.permits) || d.permits.length > 20) return false;
  return d.permits.every(p => !!p && PLANNING_UUID.test(p.id) && text(p.title, 150) && text(p.authority, 200) && text(p.reference, 200) && text(p.note, 2000)
    && !!p.title.trim() && ['pending', 'attached', 'not-required'].includes(p.status) && (p.status !== 'not-required' || !!p.note.trim())
    && date(p.validFrom) && date(p.validUntil) && (!p.validFrom || !p.validUntil || Date.parse(p.validUntil) >= Date.parse(p.validFrom))
    && Array.isArray(p.paths) && p.paths.length <= 6 && p.paths.every(path => text(path, 300) && !path.includes('..') && !path.includes('://') && (!owner || path.startsWith(owner + '/'))));
}

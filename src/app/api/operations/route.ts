import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { hitUserLimit, tooManyRequests } from '@/lib/rateLimit';
import { validOperationDraft, sameOperationPlan, operationNumber, type OperationDraft } from '@/lib/operationFile';
import { PLANNING_UUID } from '@/lib/planningReport';
import { missionDroneSettings } from '@/lib/missionDrone';
import { missionDecision } from '@/lib/missionDecision';
import { limitsFor } from '@/lib/limits';
import type { Drone, PilotSettings } from '@/lib/api/pilot';

const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (error: { code?: string }) => json({ error: error.code === '40001' || error.code === '22023' ? 'conflict' : 'unavailable' }, error.code === '40001' || error.code === '22023' ? 409 : 503);
function record(r: { id: string; year: number; number: string; revision: number; updated_at: string; copied_from: string | null; draft: OperationDraft }) {
  return { id: r.id, number: operationNumber(r.year, r.number), revision: r.revision, updatedAt: r.updated_at, copiedFrom: r.copied_from, draft: r.draft };
}

export async function GET(request: Request) {
  try {
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user || user.is_anonymous) return json({ error: 'auth' }, 401);
    const u = new URL(request.url), id = u.searchParams.get('id'), reportId = u.searchParams.get('reportId');
    if (id !== null && !PLANNING_UUID.test(id) || reportId !== null && !PLANNING_UUID.test(reportId)) return json({ error: 'input' }, 400);
    if (id) {
      const result = await db.from('planning_operations').select('*').eq('id', id).eq('user_id', user.id).maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) return json({ error: 'missing' }, 404);
      if (reportId) {
        const r = await db.from('planning_reports').select('*').eq('id', reportId).eq('operation_id', id).eq('user_id', user.id).maybeSingle();
        if (r.error) throw r.error;
        if (!r.data) return json({ error: 'missing' }, 404);
        const row = r.data;
        return json({ id: row.id, operationId: id, operationNumber: operationNumber(result.data.year, result.data.number),
          reportNumber: `IPV-${row.year}-${String(row.number).padStart(6, '0')}`, pilotName: row.pilot_name, issuedAt: row.created_at, snapshot: row.snapshot });
      }
      const reportOffset = Number(u.searchParams.get('reportOffset') ?? 0);
      if (!Number.isInteger(reportOffset) || reportOffset < 0 || reportOffset > 10000) return json({ error: 'input' }, 400);
      const reports = await db.from('planning_reports').select('id,year,number,pilot_name,created_at').eq('operation_id', id).eq('user_id', user.id).order('created_at', { ascending: false }).order('id').range(reportOffset, reportOffset + 49);
      if (reports.error) throw reports.error;
      return json({ operation: record(result.data), hasMoreReports: reports.data?.length === 50, reports: (reports.data ?? []).map(r => ({ id: r.id, number: `IPV-${r.year}-${String(r.number).padStart(6, '0')}`, pilotName: r.pilot_name, issuedAt: r.created_at })) });
    }
    const offset = Number(u.searchParams.get('offset') ?? 0);
    if (!Number.isInteger(offset) || offset < 0 || offset > 10000) return json({ error: 'input' }, 400);
    const result = await db.from('planning_operations').select('id,year,number,revision,updated_at,draft->>name').eq('user_id', user.id).gt('revision', 0).order('updated_at', { ascending: false }).order('id').range(offset, offset + 49);
    if (result.error) throw result.error;
    return json({ operations: (result.data ?? []).map(r => ({ id: r.id, number: operationNumber(r.year, r.number), revision: r.revision, updatedAt: r.updated_at, name: r.name })), hasMore: result.data?.length === 50 });
  } catch { return json({ error: 'unavailable' }, 503); }
}

export async function POST(request: Request) {
  try {
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user || user.is_anonymous) return json({ error: 'auth' }, 401);
    if (!(await hitUserLimit(request, user, 'operation-save', 60, 600))) return tooManyRequests(600);
    const raw = await request.text(); if (new TextEncoder().encode(raw).length > 2_000_000) return json({ error: 'size' }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ error: 'input' }, 400); }
    if (!b || !PLANNING_UUID.test(b.id) || !PLANNING_UUID.test(b.requestId) || !Number.isInteger(b.expectedRevision) || b.expectedRevision < 0
      || b.copiedFrom != null && !PLANNING_UUID.test(b.copiedFrom) || !validOperationDraft(b.draft, user.id)) return json({ error: 'input' }, 400);
    const previous = await db.from('planning_operation_revisions').select('operation_id,draft,request_text').eq('user_id', user.id).eq('request_id', b.requestId).maybeSingle();
    if (previous.error) throw previous.error;
    if (previous.data && (previous.data.request_text !== raw || previous.data.operation_id !== b.id)) return json({ error: 'conflict' }, 409);
    let draft: OperationDraft = previous.data?.draft ?? b.draft;
    if (!previous.data && b.documentationOnly === true) {
      const current = await db.from('planning_operations').select('*').eq('id', b.id).eq('user_id', user.id).maybeSingle();
      if (current.error) throw current.error;
      if (!current.data || !validOperationDraft(current.data.draft, user.id) || !sameOperationPlan(draft, current.data.draft)
        || draft.status !== current.data.draft.status && !['closed', 'cancelled'].includes(draft.status)) return json({ error: 'conflict' }, 409);
      draft = { ...draft, analysis: current.data.draft.analysis };
    }
    if (!previous.data && b.documentationOnly !== true) {
      const [dr, pr] = await Promise.all([
        db.from('drones').select('*').eq('id', draft.droneId).eq('user_id', user.id).maybeSingle(),
        db.from('pilot_profiles').select('settings').eq('user_id', user.id).maybeSingle(),
      ]);
      if (dr.error || pr.error) throw dr.error ?? pr.error;
      const drone = dr.data as Drone | null;
      if (!drone || drone.retired) return json({ error: 'drone' }, 400);
      const defaults = missionDroneSettings(drone), pilotSettings = (pr.data?.settings ?? {}) as PilotSettings;
      draft = { ...draft, settings: { ...draft.settings, enduranceMin: defaults.enduranceMin, airspeedKmh: defaults.airspeedKmh } };
      const limits = limitsFor(drone, pilotSettings), analysis = draft.analysis;
      const decision = missionDecision({ points: draft.points, settings: draft.settings, drone, now: Date.now(), winds: analysis?.winds ?? [], checkedAt: analysis?.checkedAt ?? null,
        coverage: analysis?.coverage ?? 'pending', restrictions: analysis?.restrictions ?? [], windLimitKmh: draft.settings.heightM === 10 ? limits.windSfcKmh : limits.wind120mKmh, gustLimitKmh: limits.gustsKmh });
      if (!decision.canSave) return json({ error: 'mission_not_ready', decision }, 422);
    }
    if (!previous.data && draft.sessionIds.length) {
        const flights = await db.from('flight_sessions').select('id').eq('user_id', user.id).in('id', draft.sessionIds);
        if (flights.error) throw flights.error;
        if (new Set(flights.data?.map(r => r.id)).size !== new Set(draft.sessionIds).size) return json({ error: 'flights' }, 400);
      }
    const result = await db.rpc('save_operation_file', { p_id: b.id, p_expected_revision: b.expectedRevision, p_request_id: b.requestId, p_draft: draft, p_copied_from: b.copiedFrom ?? null, p_request_text: raw });
    if (result.error) return fail(result.error);
    return json({ operation: record(result.data) });
  } catch { return json({ error: 'unavailable' }, 503); }
}

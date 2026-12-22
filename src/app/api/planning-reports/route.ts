import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { hitUserLimit, tooManyRequests } from '@/lib/rateLimit';
import { buildMissionBriefing, type BriefingInput } from '@/lib/missionBriefing';
import { missionDroneSettings } from '@/lib/missionDrone';
import { routeProblem, settingsValid, type MissionSettings, type MissionWind } from '@/lib/missionPlanner';
import { limitsFor } from '@/lib/limits';
import { PLANNING_UUID } from '@/lib/planningReport';
import { missionDecision } from '@/lib/missionDecision';
import { validOperationDraft, operationMeta, operationFingerprint } from '@/lib/operationFile';
import type { Drone, PilotSettings } from '@/lib/api/pilot';

export async function POST(request: Request) {
  let raw: string, body: Record<string, unknown>;
  try {
    raw = await request.text();
    if (new TextEncoder().encode(raw).length > 1_000_000) return NextResponse.json({ error: 'size' }, { status: 413 });
    body = JSON.parse(raw);
  } catch { return NextResponse.json({ error: 'input' }, { status: 400 }); }
  if (!body || !PLANNING_UUID.test(String(body.operationId)) || !PLANNING_UUID.test(String(body.requestId))
    || !['es', 'en', 'pt'].includes(String(body.locale))) return NextResponse.json({ error: 'input' }, { status: 400 });
  try {
    const db = await createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError?.name === 'AuthRetryableFetchError') throw authError;
    if (!user || user.is_anonymous) return NextResponse.json({ error: 'auth' }, { status: 401 });
    if (!(await hitUserLimit(request, user, 'planning-report', 20, 600))) return tooManyRequests(600);
    const previous = await db.from('planning_reports').select('operation_id,snapshot').eq('id', body.requestId).maybeSingle();
    if (previous.error) throw previous.error;
    if (previous.data) {
      if (previous.data.operation_id !== body.operationId || previous.data.snapshot?.request !== raw) return NextResponse.json({ error: 'conflict' }, { status: 409 });
      const retry = await db.rpc('issue_planning_report', { p_operation_id: body.operationId, p_request_id: body.requestId, p_snapshot: previous.data.snapshot });
      if (retry.error) throw retry.error;
      return NextResponse.json(retry.data, { headers: { 'Cache-Control': 'no-store' } });
    }
    const input = body.input as Partial<BriefingInput> & { droneId?: unknown };
    if (!input || !PLANNING_UUID.test(String(input.droneId)) || !Array.isArray(input.points) || input.points.length < 2 || routeProblem(input.points) !== null
      || !Array.isArray(input.winds) || input.winds.length > 399 || !Array.isArray(input.restrictions)
      || input.restrictions.length > 1000 || input.restrictions.some(s => typeof s !== 'string' || s.length > 10000)
      || !['pending', 'available', 'partial', 'unavailable'].includes(String(input.coverage))) return NextResponse.json({ error: 'input' }, { status: 400 });
    const [droneResult, profileResult] = await Promise.all([
      db.from('drones').select('*').eq('id', input.droneId).eq('user_id', user.id).maybeSingle(),
      db.from('pilot_profiles').select('full_name,settings').eq('user_id', user.id).maybeSingle(),
    ]);
    if (droneResult.error || profileResult.error) throw droneResult.error ?? profileResult.error;
    const drone = droneResult.data as Drone | null;
    if (!drone || drone.retired) return NextResponse.json({ error: 'drone' }, { status: 400 });
    if (!profileResult.data?.full_name?.trim()) return NextResponse.json({ error: 'pilot_name' }, { status: 400 });
    const p = input.settings;
    const settings: MissionSettings = { ...missionDroneSettings(drone), batteryPct: p?.batteryPct ?? NaN, reservePct: p?.reservePct ?? NaN, workMin: p?.workMin ?? NaN, overheadMin: p?.overheadMin ?? NaN, heightM: p?.heightM as MissionSettings['heightM'], rthHeightM: p?.rthHeightM ?? null };
    if (!settingsValid(settings)) return NextResponse.json({ error: 'input' }, { status: 400 });
    const winds = input.winds.map((w): MissionWind | null => {
      if (!w || ![w.speedKmh, w.directionDeg, w.time].every(Number.isFinite) || w.speedKmh < 0 || w.speedKmh > 400 || w.directionDeg < 0 || w.directionDeg > 360) return null;
      return { speedKmh: w.speedKmh, directionDeg: w.directionDeg, time: w.time, gustKmh: Number.isFinite(w.gustKmh) && w.gustKmh! >= 0 ? w.gustKmh : null };
    });
    const pilotSettings = (profileResult.data.settings ?? {}) as PilotSettings;
    const limits = limitsFor(drone, pilotSettings);
    const operation = await db.from('planning_operations').select('revision,draft').eq('id', body.operationId).eq('user_id', user.id).maybeSingle();
    if (operation.error) throw operation.error;
    const savedDraft = validOperationDraft(operation.data?.draft, user.id) ? operation.data!.draft : null;
    if (savedDraft && (savedDraft.droneId !== input.droneId || operationFingerprint(savedDraft.points) !== operationFingerprint(input.points) || operationFingerprint(savedDraft.settings) !== operationFingerprint(settings))) return NextResponse.json({ error: 'operation_changed' }, { status: 409 });
    const briefingInput: BriefingInput = { points: input.points, settings, drone, winds, now: Date.now(), checkedAt: typeof input.checkedAt === 'number' && Number.isFinite(input.checkedAt) ? input.checkedAt : null,
      coverage: input.coverage!, restrictions: input.restrictions, operation: savedDraft ? operationMeta(savedDraft) : undefined, routeName: String(input.routeName ?? '').slice(0, 250), pilotSettings,
      windLimitKmh: settings.heightM === 10 ? limits.windSfcKmh : limits.wind120mKmh, gustLimitKmh: limits.gustsKmh };
    const decision = missionDecision(briefingInput, body.locale as 'es' | 'en' | 'pt');
    if (!decision.canSave) return NextResponse.json({ error: 'mission_not_ready', decision }, { status: 422 });
    const report = buildMissionBriefing(briefingInput, body.locale as 'es' | 'en' | 'pt');
    const result = await db.rpc('issue_planning_report', { p_operation_id: body.operationId, p_request_id: body.requestId, p_snapshot: { version: 1, request: raw, operationRevision: operation.data?.revision ?? null, report } });
    if (result.error) throw result.error;
    return NextResponse.json(result.data, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}

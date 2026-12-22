const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function loader(stubs = {}) {
  const cache = new Map();
  function load(file) {
    const absolute = path.resolve(file);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const mod = { exports: {} }; cache.set(absolute, mod);
    const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
    const localRequire = id => id in stubs ? stubs[id] : id.startsWith('@/') ? load('src/' + id.slice(2) + '.ts') : id.startsWith('.') ? load(path.resolve(path.dirname(absolute), id + '.ts')) : require(id);
    new Function('require', 'module', 'exports', code)(localRequire, mod, mod.exports); return mod.exports;
  }
  return load;
}
async function main() {
  const bounded = loader()('src/lib/api/boundedFetch.ts').boundedFetch;
  const start = Date.now();
  await assert.rejects(bounded('https://qa.invalid', {}, 20, () => new Promise(() => {})), { name: 'TimeoutError' });
  await assert.rejects(bounded('https://qa.invalid', {}, 20, async () => ({ status: 200, headers: new Headers(), arrayBuffer: () => new Promise(() => {}) })), { name: 'TimeoutError' });
  assert.ok(Date.now() - start < 1000);
  const ctrl = new AbortController(); ctrl.abort(); let called = false;
  await assert.rejects(bounded('https://qa.invalid', { signal: ctrl.signal }, 100, () => { called = true; }), { name: 'AbortError' });
  assert.equal(called, false);
  const ctrl2 = new AbortController();
  const aborted = bounded('https://qa.invalid', { signal: ctrl2.signal }, 500, () => new Promise(() => {}));
  ctrl2.abort(); await assert.rejects(aborted, { name: 'AbortError' });
  const complete = await bounded('https://qa.invalid', {}, 500, async () => new Response('{"ok":true}', { status: 201, headers: { 'Content-Type': 'application/json' } }));
  assert.equal(complete.status, 201); assert.deepEqual(await complete.json(), { ok: true });
  const empty = await bounded('https://qa.invalid', {}, 500, async () => new Response(null, { status: 204 }));
  assert.equal(empty.status, 204);

  const uid = '00000000-0000-4000-8000-000000000123';
  const droneId = '00000000-0000-4000-8000-000000000124';
  let authed = true, limited = false, hasDrone = true, hasName = true;
  const rows = new Map(), filters = [], rpcCalls = [];
  const db = { auth: { getUser: async () => ({ data: { user: authed ? { id: uid } : null } }) },
    from(table) { const query = { select() { return query; }, eq(k, v) { filters.push([table, k, v]); return query; }, async maybeSingle() {
      const data = table === 'planning_reports' ? rows.get('report') ?? null : table === 'drones' ? hasDrone ? { id: droneId, user_id: uid, model: 'Mini 4 Pro', manufacturer: 'DJI', flight_time_min: 25, cruise_speed_kmh: 30, retired: false } : null : { full_name: hasName ? 'Piloto QA' : '', settings: {} };
      return { data, error: null };
    } }; return query; },
    async rpc(name, args) { rpcCalls.push(args); assert.equal(name, 'issue_planning_report');
      const result = rows.get('receipt') ?? { id: args.p_request_id, operationId: args.p_operation_id, operationNumber: 'OP-2026-000001', reportNumber: 'IPV-2026-000001', pilotName: 'Piloto QA', issuedAt: new Date().toISOString(), snapshot: args.p_snapshot };
      rows.set('report', { operation_id: args.p_operation_id, snapshot: args.p_snapshot }); rows.set('receipt', result);
      return { data: result, error: null };
    },
  };
  const route = loader({ 'next/server': { NextResponse: { json: (body, init = {}) => new Response(JSON.stringify(body), { ...init, headers: { 'Content-Type': 'application/json' } }) } }, '@/lib/supabase/server': { createClient: async () => db }, '@/lib/rateLimit': { hitUserLimit: async () => !limited, tooManyRequests: () => new Response('{}', { status: 429 }) } })('src/app/api/planning-reports/route.ts');
  const now = Date.now();
  const payload = { operationId: '00000000-0000-4000-8000-000000000125', requestId: '00000000-0000-4000-8000-000000000126', locale: 'es', input: {
    droneId, points: [{ lat: 4.6, lon: -74 }, { lat: 4.601, lon: -74 }], settings: { enduranceMin: 999, airspeedKmh: 999, batteryPct: 65, reservePct: 25, workMin: 0, overheadMin: 2, heightM: 80, rthHeightM: 50 },
    winds: Array.from({ length: 3 }, () => ({ speedKmh: 10, directionDeg: 0, gustKmh: 14, time: now })), checkedAt: now, restrictions: ['<script>'], coverage: 'available', routeName: '<img src=x onerror=alert(1)>' } };
  const request = (data = payload) => new Request('https://qa.invalid/api/planning-reports', { method: 'POST', body: JSON.stringify(data) });
  authed = false; assert.equal((await route.POST(request())).status, 401); authed = true;
  limited = true; assert.equal((await route.POST(request())).status, 429); limited = false;
  hasName = false; assert.equal((await (await route.POST(request())).json()).error, 'pilot_name'); hasName = true;
  hasDrone = false; assert.equal((await (await route.POST(request())).json()).error, 'drone'); hasDrone = true;
  assert.equal((await route.POST(request({ ...payload, input: { ...payload.input, settings: { ...payload.input.settings, batteryPct: 150 } } }))).status, 400);
  const pendingResponse = await route.POST(request({ ...payload, input: { ...payload.input, settings: { ...payload.input.settings, rthHeightM: null } } }));
  assert.equal(pendingResponse.status, 422);
  const pendingBody = await pendingResponse.json();
  assert.equal(pendingBody.error, 'mission_not_ready'); assert.equal(pendingBody.decision.level, 'pending');
  assert.match(pendingBody.decision.title, /unverified|sin verificar|faltam verificações/i);
  const first = await route.POST(request()); assert.equal(first.status, 200); const issued = await first.json();
  assert.ok(filters.some(([t, k, v]) => t === 'drones' && k === 'user_id' && v === uid));
  assert.equal(issued.snapshot.report.sections[0].rows[1][1], '25.0 min');
  const retry = await (await route.POST(request())).json(); assert.equal(retry.reportNumber, issued.reportNumber);
  assert.deepEqual(rpcCalls[1].p_snapshot, rpcCalls[0].p_snapshot);
  assert.equal((await route.POST(request({ ...payload, locale: 'en' }))).status, 409);
  const receipt = loader()('src/lib/planningReport.ts');
  const valid = receipt.planningReceipt(issued); assert.ok(valid);
  assert.equal(receipt.planningReceipt({ ...issued, snapshot: { report: {} } }), null);
  const changed = structuredClone(issued); changed.snapshot.report.routeSvg = '<script>bad</script>';
  assert.ok(!receipt.planningReceipt(changed).snapshot.routeSvg.includes('<script>'));
  console.log('PASS bounded headers/body, aborts, report ownership, server drone settings, retry identity, numbering receipt and HTML safety');
}
main().catch(e => { console.error(e); process.exitCode = 1; });

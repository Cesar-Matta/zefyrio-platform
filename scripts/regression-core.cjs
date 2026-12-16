// Real TypeScript modules, isolated network/storage for reproducible failure cases.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function loader(stubs = {}) {
  const cache = new Map();
  function load(file) {
    if (file in stubs) return stubs[file];
    const absolute = path.resolve(file);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const mod = { exports: {} };
    cache.set(absolute, mod);
    const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    function localRequire(id) {
      if (id in stubs) return stubs[id];
      if (id.startsWith('@/')) return load('src/' + id.slice(2) + '.ts');
      if (id.startsWith('.')) return load(path.resolve(path.dirname(absolute), id + '.ts'));
      return require(id);
    }
    new Function('require', 'module', 'exports', code)(localRequire, mod, mod.exports);
    return mod.exports;
  }
  return load;
}
async function main() {
  const load = loader();
  const mapText = load('src/lib/i18n/mapText.ts');
  const point = { id: 'test', name: 'Palmetto (Edificio alto)', typeLabel: 'Edificio', heightM: 120, elevationM: 25 };
  for (const [locale, expected] of [['es', 'Edificio alto'], ['en', 'Tall building'], ['pt', 'Edifício alto']]) {
    const tooltip = mapText.pointTooltip('obstacles', point, '#E74C3C', locale);
    assert.ok(tooltip.includes(expected));
    assert.ok(tooltip.includes('120 m'));
    assert.ok(tooltip.includes('Palmetto'));
  }
  assert.equal(mapText.localizeMapText('Torre del Mar', 'en'), 'Torre del Mar');
  assert.equal(mapText.localizeMapText('VOR-DME', 'pt'), 'VOR-DME');
  assert.ok(mapText.pointTooltip('navaids', { ...point, name: '<script>', identifier: 'ABC', typeLabel: 'VOR', frequency: '113.5 MHz' }, '#fff', 'en').includes('ABC · &#60;script&#62;'));
  const rule = 'No se permite volar drones a menos de 3 km de un aeródromo';
  assert.equal(mapText.localizeMapRemark(rule, 'en'), 'Drone flights are not permitted within 3 km of an aerodrome');
  assert.ok(mapText.localizeMapRemark(rule, 'pt').includes('3 km de um aeródromo'));
  assert.equal(mapText.localizeMapRemark('Texto externo no catalogado', 'en'), 'Texto externo no catalogado');
  assert.ok(mapText.pointTooltip('hang-glidings', { ...point, typeLabel: 'Despegue · parapente y ala delta', windDirs: 'O, SO, NO' }, '#fff', 'en').includes('W, SW, NW'));
  const air = load('src/lib/airspaceDecision.ts');
  const input = { kind: 'ready', verified: true, zones: [{ type: 1, name: 'Test', distanceNm: 0.8, floorAtGround: true }] };
  assert.equal(air.airspaceSnapshot(input, null, new Date(), 2).level, 'CAUTION');
  assert.equal(air.airspaceVerdict({ ...input, verified: false, zones: [] }).level, 'CAUTION');
  const csv = load('src/lib/droneImport.ts');
  const rows = ['latitude,longitude,height_above_takeoff(feet),battery_percent'];
  for (let i = 0; i < 6000; i++) rows.push(`4,-74,${i === 5999 ? 395 : 85},${i === 5999 ? 19 : 55}`);
  const imported = csv.parseCsvFlightLog(rows.join('\n'), 'flight.csv');
  assert.equal(imported.maxAltitudeFt, 395);
  assert.equal(imported.batteryEndPct, 19);
  const form = load('src/lib/flightForm.ts');
  const start = new Date('2026-12-15T14:00:07Z');
  const end = new Date(start.getTime() + 353000);
  assert.equal((form.fromLocalInput(form.toLocalInput(end)) - form.fromLocalInput(form.toLocalInput(start))) / 1000, 353);
  const map = new Map();
  let full = false;
  global.window = { localStorage: {
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => { if (full) throw Error('Quota'); map.set(k, v); },
    removeItem: k => map.delete(k),
  } };
  const sessions = loader({ '@/lib/supabase/client': { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'test' } } } }) } }) } })('src/lib/api/sessions.ts');
  const row = { id: 'same', started_at: start.toISOString(), duration_seconds: 353, status: null, conditions: {}, latitude: 4, longitude: -74, profile: 'dron' };
  global.fetch = async () => { throw Error('Offline'); };
  const pending = await sessions.createSession(row);
  assert.equal(pending._pending, true);
  global.fetch = async (_url, options) => Response.json(options?.method === 'POST' ? { source: 'live', session: row } : { source: 'live', sessions: [row] });
  assert.equal((await sessions.fetchSessions()).rows.length, 1);
  global.fetch = async () => { throw Error('Offline'); };
  assert.equal(await sessions.deleteSession('same'), false);
  assert.equal(sessions.loadCachedSessions().length, 1);
  full = true;
  await assert.rejects(sessions.createSession({ ...row, id: 'unsaved' }));
  await assert.rejects(sessions.updateSession(row, row));
  full = false;
  for (let i = 0; i < 205; i++) await sessions.createSession({ ...row, id: `pending-${i}` });
  assert.equal(sessions.loadCachedSessions().filter(r => r._pending).length, 205);
  const limits = load('src/lib/limits.ts');
  const hours = load('src/lib/bestHours.ts');
  const h = { time: start.toISOString(), speed10m: 18, speed120m: 10, direction: 0, gusts: 19, precipMm: 0, visM: 10000 };
  const alert = load('src/lib/weather/alertEval.ts');
  const weather = { precipMm: 0, gustsKmh: 19, windKmh: 18, wind120Kmh: 10, visM: 10000, kp: 2, tempC: 20, cloudPct: 10, wind80Kmh: 10 };
  assert.equal(alert.evaluateForAlert(weather, { ...limits.DRONE_LIMITS, gustsKmh: 16 }).status, 'NO-GO');
  assert.equal(alert.evaluateForAlert(weather, { ...limits.DRONE_LIMITS, windSfcKmh: 14 }).status, 'CAUTION');
  assert.equal(alert.evaluateForAlert({ ...weather, tempC: null }).status, 'CAUTION');
  assert.equal(alert.evaluateForAlert({ ...weather, tempC: 45 }).status, 'CAUTION');
  assert.equal(alert.evaluateForAlert({ ...weather, windKmh: null }).status, 'CAUTION');
  assert.equal(alert.evaluateForAlert(weather).status, 'GO');
  assert.equal(form.weatherFits({ endIso: end.toISOString(), flightLat: null, flightLon: null, readingLat: 4, readingLon: -74, isSample: false, now: end }).ok, false);
  const kp = [{ time: '2026-12-15T12:00:00Z', kp: 2 }];
  assert.equal(hours.judgeHours([h], kp, { ...limits.DRONE_LIMITS, windSfcKmh: 14 }, 4, -74)[0].status, 'CAUTION');
  assert.equal(hours.judgeHours([h], kp, { ...limits.DRONE_LIMITS, gustsKmh: 16 }, 4, -74)[0].status, 'NO-GO');
  // Run the actual airspace hook's effect with controlled fetch responses.
  for (const response of [() => Response.json({ error: 'offline' }, { status: 503 }), () => Response.json({ items: [] }), () => Response.json({ items: [], verified: true }), () => Response.json({ verified: true })]) {
    let result;
    let effect;
    const hooks = loader({ react: { useState: () => [{ key: '', data: null }, v => { result = v; }], useEffect: fn => { effect = fn; } }, '@/lib/countryCode': { notamsUrl: async () => '/test' } })('src/components/vuelo/useNearby.ts');
    global.fetch = async () => response();
    hooks.useAirspaceSummary(4, -74);
    effect();
    await new Promise(resolve => setImmediate(resolve));
    if (result.data) assert.equal(result.data.verified, response().status === 200 && (await response().json()).verified === true);
    else assert.equal(result.error, true);
  }
  console.log('PASS airspace failures, explicit verification, saved buffer, full CSV, seconds, sync deduplication, failed deletion, storage exhaustion, pending retention, hourly limits');
}
module.exports = { loader };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });

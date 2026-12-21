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
    const hooks = loader({ react: { useState: () => [{ key: '', data: null }, v => { result = v; }], useEffect: fn => { effect = fn; }, useCallback: fn => fn }, '@/lib/countryCode': { notamsUrl: async () => '/test' } })('src/components/vuelo/useNearby.ts');
    global.fetch = async () => response();
    hooks.useAirspaceSummary(4, -74);
    effect();
    await new Promise(resolve => setImmediate(resolve));
    if (result.data) assert.equal(result.data.verified, response().status === 200 && (await response().json()).verified === true);
    else assert.equal(result.error, true);
  }
  // Local time of the place, whatever the computer's zone is.
  const pt = load('src/lib/placeTime.ts');
  const bogota = pt.placeClock(-18000, -74.08);
  assert.equal(pt.placeHm('2026-12-20T11:05:00Z', bogota), '06:05');
  assert.equal(pt.zoneLabel(bogota), 'UTC−5');
  assert.equal(pt.zoneLabel(pt.placeClock(19800, 77)), 'UTC+5:30');
  assert.equal(pt.zoneLabel(pt.placeClock(null, -74.08)), '≈UTC−5');
  assert.equal(pt.placeDayWord('2026-12-21T03:00:00Z', bogota, 'es', Date.parse('2026-12-20T15:00:00Z')), 'Hoy');
  // Best window: all hours calm, so only the sun limits it.
  for (const [name, lat, lon, off] of [['Bogotá', 4.6097, -74.0817, -18000], ['Barichara', 6.634, -73.223, -18000], ['Los Ángeles', 34.05, -118.24, -28800]]) {
    for (let first = 0; first < 24; first++) {
      const t0 = Date.parse('2026-12-20T00:00:00Z') + first * 3600000;
      const day = Array.from({ length: 24 }, (_, i) => ({ time: new Date(t0 + i * 3600000).toISOString(), speed10m: 5, speed120m: 5, direction: 0, gusts: 6, precipMm: 0, precipProb: 0, visM: 10000 }));
      const blocks = Array.from({ length: 10 }, (_, i) => ({ time: new Date(Date.parse('2026-12-20T00:00:00Z') + i * 10800000 * 1).toISOString(), kp: 2 })).concat(Array.from({ length: 10 }, (_, i) => ({ time: new Date(Date.parse('2026-12-21T06:00:00Z') + i * 10800000).toISOString(), kp: 2 })));
      const judged = hours.judgeHours(day, blocks, limits.DRONE_LIMITS, lat, lon);
      const win = hours.bestWindow(judged);
      assert.ok(win, name);
      const c = pt.placeClock(off, lon);
      assert.ok(pt.placeHour(judged[win.start].time, c) >= 6, `${name} starts before sunrise`);
      assert.ok(pt.placeHour(judged[win.end].time, c) <= 17, `${name} ends after sunset`);
      for (const j of judged) if (pt.placeHour(j.time, c) === 16 && off === -18000) assert.equal(j.night, false);
    }
  }
  // One count of zones, and one reading of a METAR, for every screen.
  const { uniqueZones } = load('src/lib/airspace.ts');
  const zone = (name, distanceNm, airspaceType) => ({ properties: { notamNumber: name, zoneName: name, distanceNm, airspaceType } });
  assert.equal(uniqueZones([zone('CTR', 2, 4), zone('CTR', 2, 4), zone('SKP1', 1, 3), zone('A1234/26', 1, undefined)]).length, 2);
  const { realNotices } = load('src/lib/airspace.ts');
  const notice = (n, type, text = 'TEXT') => ({ properties: { notamNumber: n, notamEvent: { type, text } } });
  assert.equal(realNotices([notice('A1/26', 'N'), notice('A1/26', 'N'), notice('ZONA', 'AIP'), notice('V', 'AEROCIVIL'), zone('CTR', 2, 4)]).length, 1);
  const metar = load('src/lib/weather/metarView.ts');
  assert.equal(metar.metarVisKm({ visib: '6+' }), 10);
  assert.equal(metar.metarVisKm({ visib: null, rawOb: 'SKBO 201200Z 9999 SCT017' }), 10);
  assert.equal(metar.metarVisKm({}), null);
  assert.equal(metar.metarCeilingFt({ clouds: [{ cover: 'SCT', base: 1700 }, { cover: 'BKN', base: 2500 }] }), 2500);
  assert.equal(metar.metarCeilingFt({ clouds: [{ cover: 'FEW', base: 1700 }] }), 'none');
  assert.equal(metar.metarCeilingFt({ clouds: [{ cover: 'VV', base: null }] }), null);
  assert.equal(metar.metarCeilingFt({}), null);
  // Settings saves that overlap: both refused leaves nothing, a late answer keeps the newer change.
  for (const [answers, expected] of [[[false, false], {}], [[true, true], { batteries: [2], courses: [1] }], [[true, false], { batteries: [1] }]]) {
    let n = 0, settings;
    const account = { full_name: 'x', settings: {} };
    const pilotApi = new Proxy({
      loadDrones: async () => ({ data: [], state: 'live', userId: 'u' }), loadDocuments: async () => ({ data: [], state: 'live' }),
      loadProfile: async () => ({ data: account, state: 'live', userId: 'u' }), readLocalSettings: () => ({}), cachedDrones: () => [], cachedDocuments: () => [], cachedProfile: () => null,
      saveProfile: async (p) => { const ok = answers[n++]; await new Promise(r => setImmediate(r)); return ok ? { data: p } : { data: null }; },
      writeLocalSettings: (s) => { settings = s; },
    }, { get: (t, k) => t[k] ?? (() => undefined) });
    const store = loader({ react: {}, '@/lib/api/pilot': pilotApi, '@/lib/supabase/client': { createClient: () => ({}) }, '@/store/useStore': { useStore: () => null } })('src/components/profile/usePilotData.ts');
    await store.reloadPilotData();
    const second = answers[0] && answers[1] ? { batteries: [2], courses: [1] } : { batteries: [2] };
    const results = await Promise.all([store.savePilotSettings({ batteries: [1] }), store.savePilotSettings(second)]);
    assert.deepEqual(results, answers);
    assert.deepEqual(settings, expected);
  }
  // Paused time is not flight time.
  const totals = load('src/lib/flightTotals.ts');
  const flown = { ...row, ended_at: end.toISOString() };
  assert.equal(totals.flightSeconds(flown), 353);
  assert.equal(totals.flightSeconds({ ...flown, conditions: { mission: { pausedSeconds: 53 } } }), 300);
  console.log('PASS place time, daylight window, zone count, METAR, paused time');
  console.log('PASS airspace failures, explicit verification, saved buffer, full CSV, seconds, sync deduplication, failed deletion, storage exhaustion, pending retention, hourly limits');
}
module.exports = { loader };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });

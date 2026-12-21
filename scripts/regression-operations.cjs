const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
function loader(stubs = {}) { const cache = new Map(); function load(file) { const absolute=path.resolve(file); if(cache.has(absolute))return cache.get(absolute).exports; const mod={exports:{}};cache.set(absolute,mod);const code=ts.transpileModule(fs.readFileSync(absolute,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;new Function('require','module','exports',code)(id=>id in stubs?stubs[id]:id.startsWith('@/')?load('src/'+id.slice(2)+'.ts'):id.startsWith('.')?load(path.resolve(path.dirname(absolute),id+'.ts')):require(id),mod,mod.exports);return mod.exports; } return load; }
async function main(){
 const pure=loader(), ops=pure('src/lib/operationFile.ts'), decision=pure('src/lib/missionDecision.ts').missionDecision;
 const uid='00000000-0000-4000-8000-000000000321',droneId='00000000-0000-4000-8000-000000000322',opId='00000000-0000-4000-8000-000000000331';
 const now=Date.now(), drone={id:droneId,user_id:uid,model:'Mini 4 Pro',manufacturer:'DJI',flight_time_min:25,cruise_speed_kmh:30,max_wind120_kmh:30,max_gust_kmh:40};
 const points=[{lat:4,lon:-74},{lat:4.001,lon:-74}], settings={enduranceMin:25,airspeedKmh:30,batteryPct:65,reservePct:25,workMin:0,overheadMin:2,heightM:80};
 const winds=Array.from({length:3},()=>({speedKmh:0,directionDeg:0,gustKmh:0,time:now}));
 const draft={...ops.emptyOperationMeta(),name:'Prueba de operación',schema:1,points,settings,droneId,analysis:{winds,checkedAt:now,coverage:'available',restrictions:[]}};
 const input={...draft,drone,...draft.analysis,now};
 assert.equal(decision(input).canSave,true);
 const bad={...input,settings:{...settings,workMin:90}};const denied=decision(bad);assert.equal(denied.level,'blocked');assert.ok(denied.reasons.some(r=>r.code==='energy'));assert.ok(denied.deficitMin>80);
 for(const locale of ['es','en','pt'])assert.ok(decision(bad,locale).title.length>20);
 assert.equal(decision({...input,coverage:'partial'}).level,'pending');
 assert.equal(decision({...input,checkedAt:now-16*60000}).canSave,false);
 assert.equal(decision({...input,winds:winds.map(w=>({...w,speedKmh:40}))}).level,'blocked');
 const brief=pure('src/lib/missionBriefing.ts').buildMissionBriefing(bad,'es');
 assert.ok(brief.status.includes('no viable'));assert.ok(!brief.metrics.some(m=>/^-[0-9]/.test(m.value)));assert.ok(brief.alerts.some(a=>a.includes('Faltan')));
 const negativeHtml=pure('src/lib/missionBriefing.ts').missionBriefingHtml(brief);assert.ok(!negativeHtml.match(/-\d+\.\d+ %/));
 assert.equal(ops.validOperationDraft(draft,uid),true);
 const copied=ops.reuseOperation({...draft,preflight:{airspace:true},permits:[{id:crypto.randomUUID(),title:'Permiso',reference:'123',authority:'QA',status:'attached',note:'',validFrom:'2026-01-01',validUntil:'2026-12-31',paths:[uid+'/documents/qa.pdf']}],sessionIds:[crypto.randomUUID()]},'Copia');
 assert.deepEqual(copied.preflight,{});assert.deepEqual(copied.sessionIds,[]);assert.equal(copied.analysis,null);assert.equal(copied.permits[0].status,'pending');assert.deepEqual(copied.permits[0].paths,[]);assert.equal(copied.permits[0].reference,'');assert.deepEqual(copied.points,points);
 assert.equal(ops.operationFingerprint({a:1,b:{x:2,y:3}}),ops.operationFingerprint({b:{y:3,x:2},a:1}));
 let authed=true,limited=false;const rows=new Map(), retries=new Map(), filters=[], rpcCalls=[];
 function result(table,f){if(table==='drones')return drone;if(table==='pilot_profiles')return {settings:{}};if(table==='planning_operation_revisions')return retries.get(f.request_id)??null;if(table==='planning_operations')return rows.get(f.id)??null;return null;}
 const db={auth:{getUser:async()=>({data:{user:authed?{id:uid}:null}})},from(table){const f={};const q={select(){return q},eq(k,v){f[k]=v;filters.push([table,k,v]);return q},async maybeSingle(){return {data:result(table,f),error:null}}};return q;},async rpc(name,args){rpcCalls.push(args);assert.equal(name,'save_operation_file');const old=retries.get(args.p_request_id);if(old)return {data:old.record,error:null};let row=rows.get(args.p_id);if((row?.revision??0)!==args.p_expected_revision)return {data:null,error:{code:'40001'}};row={id:args.p_id,year:2026,number:1,revision:(row?.revision??0)+1,updated_at:new Date().toISOString(),copied_from:null,draft:args.p_draft};rows.set(row.id,row);retries.set(args.p_request_id,{operation_id:row.id,draft:row.draft,request_text:args.p_request_text,record:row});return {data:row,error:null};}};
 const route=loader({'next/server':{NextResponse:{json:(b,o={})=>new Response(JSON.stringify(b),{status:o.status??200})}},'@/lib/supabase/server':{createClient:async()=>db},'@/lib/rateLimit':{hitUserLimit:async()=>!limited,tooManyRequests:()=>new Response('{}',{status:429})}})('src/app/api/operations/route.ts');
 const body={id:opId,requestId:crypto.randomUUID(),expectedRevision:0,copiedFrom:null,draft};const req=(b=body)=>new Request('https://qa.invalid/api/operations',{method:'POST',body:JSON.stringify(b)});
 authed=false;assert.equal((await route.POST(req())).status,401);authed=true;
 limited=true;assert.equal((await route.POST(req())).status,429);limited=false;
 assert.equal((await route.POST(req({...body,draft:{...draft,settings:{...settings,workMin:90}}}))).status,422);assert.equal(rpcCalls.length,0);
 assert.equal((await route.POST(req({...body,draft:{...draft,analysis:{...draft.analysis,coverage:'partial'}}}))).status,422);
 const foreign=structuredClone(copied);foreign.analysis=draft.analysis;foreign.permits[0].paths=['another-owner/documents/file.pdf'];assert.equal((await route.POST(req({...body,draft:foreign}))).status,400);
 body.draft={...draft,settings:{...settings,enduranceMin:120,airspeedKmh:100}};
 const r=await route.POST(req());assert.equal(r.status,200);const first=await r.json();assert.equal(first.operation.draft.settings.enduranceMin,25);assert.equal(first.operation.draft.settings.airspeedKmh,30);
 const oldNow=Date.now;Date.now=()=>now+16*60000;const retry=await route.POST(req());Date.now=oldNow;assert.equal(retry.status,200);assert.deepEqual(await retry.json(),first);
 assert.equal((await route.POST(req({...body,draft:{...body.draft,name:'different'}}))).status,409);
 assert.equal((await route.POST(req({...body,requestId:crypto.randomUUID()}))).status,409);
 const next=await route.POST(req({...body,expectedRevision:1,requestId:crypto.randomUUID(),draft:{...body.draft,notes:'segunda revisión'}}));assert.equal(next.status,200);assert.equal((await next.json()).operation.revision,2);
 assert.ok(filters.some(([t,k,v])=>t==='drones'&&k==='user_id'&&v===uid));assert.ok(filters.some(([t,k,v])=>t==='planning_operation_revisions'&&k==='user_id'&&v===uid));
 const saved=rows.get(opId).draft;
 const docs={...body,documentationOnly:true,expectedRevision:2,requestId:crypto.randomUUID(),draft:{...saved,analysis:null,status:'closed',notes:'post-flight documentation'}};
 const documented=await route.POST(req(docs));assert.equal(documented.status,200);assert.equal((await documented.json()).operation.draft.analysis.checkedAt,now);
 assert.equal((await route.POST(req({...docs,requestId:crypto.randomUUID(),expectedRevision:3,draft:{...docs.draft,points:[points[0],{lat:4.1,lon:-74}]}}))).status,409);
 assert.equal((await route.POST(req({...docs,id:crypto.randomUUID(),requestId:crypto.randomUUID(),expectedRevision:0}))).status,409);
 console.log('PASS mission admission, actionable deficits, no negative battery display, draft validation, reuse resets, canonical equality, server drone data, owner filters, save retries and revision conflicts');
}
main().catch(e=>{console.error(e);process.exitCode=1});

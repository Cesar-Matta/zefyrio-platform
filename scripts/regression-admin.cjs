const assert = require('node:assert/strict');
const { loader } = require('./regression-core.cjs');
const next = { NextResponse: { json: (body, init) => Response.json(body, init) } };
const auth = admin => ({
  requireSuperadmin: async () => ({ ok: true, email: 'admin@example.test', userId: 'admin' }),
  createServiceRoleClient: () => admin,
  isSuperadminEmail: email => email === 'admin@example.test',
});
function route(file, admin) {
  return loader({ 'next/server': next, '@/lib/admin/auth': auth(admin),
    '@/lib/admin/audit': { writeAuditLog: async () => {}, isMissingTableError: () => false },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) },
  })(file);
}
const request = body => new Request('https://example.test/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
async function main() {
  const input = { id: 'deadbeef-0000-4000-8000-000000000001', amount: 4.99, userId: 'pilot', status: 'paid', activatePlan: true, planGranted: 'pro_monthly', periodDays: 30 };
  let sent;
  let fail = true;
  const payments = route('src/app/api/admin/payments/route.ts', { rpc: async (name, args) => {
    assert.equal(name, 'record_admin_payment'); sent = args;
    return fail ? { error: { message: 'Synthetic activation failure' } } : { data: { id: input.id, planActivated: true } };
  } });
  assert.equal((await payments.POST(request(input))).status, 500);
  fail = false;
  const ok = await (await payments.POST(request(input))).json();
  assert.equal(ok.planActivated, true); assert.equal(sent.p_payment.id, input.id);
  assert.equal((await payments.POST(request({ ...input, userId: null }))).status, 400);
  const chain = { select() { return this; }, order() { return this; }, limit() { return this; }, eq() { return this; }, then(resolve) { return Promise.resolve({ data: [], error: null }).then(resolve); } };
  const summary = { paidCount: 206, totalUsdCents: 20999, monthUsdCents: 20999, pendingCount: 0, refundedCount: 0 };
  const listing = route('src/app/api/admin/payments/route.ts', { from: () => chain, rpc: async () => ({ data: summary, error: null }) });
  const listingBody = await (await listing.GET(new Request('https://example.test/api?status=paid'))).json();
  assert.equal(listingBody.summary.paidCount, 206); assert.equal(listingBody.payments.length, 0);
  const activity = route('src/app/api/telemetry/activity/route.ts', { from: () => ({ insert: async () => ({ error: { message: 'Synthetic insert failure' } }) }) });
  const log = await activity.POST(request({ events: [{ eventType: 'click', action: 'Synthetic', route: '/' }] }));
  assert.equal(log.status, 503); assert.equal((await log.json()).recorded, 0);
  let target;
  const actions = route('src/app/api/admin/actions/route.ts', { rpc: async (name, args) => { assert.equal(name, 'revoke_pilot_sessions'); target = args.p_user_id; return { data: { sessions: 2 }, error: null }; } });
  assert.equal((await actions.POST(request({ action: 'sign_out_user', targetUserId: 'pilot' }))).status, 200);
  assert.equal(target, 'pilot');
  assert.equal((await actions.POST(request({ action: 'sign_out_all_users' }))).status, 200);
  assert.equal(target, null);
  for (const [active, error, expected] of [[true, null, true], [false, null, false], [null, { message: 'offline' }, false]]) {
    const client = { auth: { getUser: async () => ({ data: { user: { id: 'pilot' } }, error: null }) }, rpc: async () => ({ data: active, error }) };
    const server = loader({ '@supabase/ssr': { createServerClient: () => client }, 'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) } })('src/lib/supabase/server.ts');
    const checked = await (await server.createClient()).auth.getUser();
    assert.equal(!!checked.data.user, expected);
    if (error) assert.equal(checked.error.status, 503);
    if (active === false) assert.equal(checked.error.name, 'AuthSessionMissingError');
  }
  console.log('PASS atomic payment errors, confirmed activation, retry identity, complete totals, activity errors, targeted/global revocation and server session guard');
}
main().catch(error => { console.error(error); process.exitCode = 1; });

-- Run as the database owner. All synthetic changes are rolled back.
BEGIN;
DO $$
DECLARE uid uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid(); failed_id uuid:=gen_random_uuid();
  p jsonb; r jsonb; before_count bigint;
BEGIN
  SELECT (public.admin_payment_summary()->>'paidCount')::bigint INTO before_count;
  INSERT INTO public.admin_user_meta(user_id,plan,plan_expires_at) VALUES(uid,'pro_monthly',now()+interval '60 days');
  p:=jsonb_build_object('id',pid,'user_id',uid,'amount_cents',499,'currency','USD','amount_usd_cents',499,
    'plan_granted','pro_monthly','period_days',30,'status','paid','provider','manual','created_by','regression-test');
  r:=public.record_admin_payment(p,true);
  ASSERT (r->>'planActivated')::boolean;
  ASSERT (SELECT plan_expires_at>=now()+interval '89 days' FROM public.admin_user_meta WHERE user_id=uid);
  r:=public.record_admin_payment(p,true);
  ASSERT (r->>'replayed')::boolean;
  ASSERT (SELECT count(*)=1 FROM public.payments WHERE id=pid);
  BEGIN
    PERFORM public.record_admin_payment(p||jsonb_build_object('id',failed_id,'period_days',2147483647),true);
    RAISE EXCEPTION 'Expected activation failure';
  EXCEPTION WHEN datetime_field_overflow THEN NULL; END;
  ASSERT NOT EXISTS(SELECT 1 FROM public.payments WHERE id=failed_id);
  INSERT INTO public.payments(id,user_id,amount_cents,currency,amount_usd_cents,status,provider)
    SELECT gen_random_uuid(),uid,100,'USD',100,'paid','manual' FROM generate_series(1,205);
  ASSERT (public.admin_payment_summary()->>'paidCount')::bigint=before_count+206;
  ASSERT NOT has_function_privilege('anon','public.revoke_pilot_sessions(uuid)','EXECUTE');
  ASSERT NOT has_function_privilege('authenticated','public.record_admin_payment(jsonb,boolean)','EXECUTE');
END $$;
SELECT 'PASS atomic billing, renewals, idempotency, complete totals and permissions' AS result;
ROLLBACK;

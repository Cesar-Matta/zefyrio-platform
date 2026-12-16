-- Atomic billing, complete summaries and revocable pilot sessions.
BEGIN;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS activation_requested boolean NOT NULL DEFAULT false;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS plan_activated_at timestamptz;

CREATE OR REPLACE FUNCTION public.has_active_pilot_session()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id = s.user_id
    WHERE s.user_id = auth.uid() AND s.id::text = (auth.jwt()->>'session_id')
      AND NOT coalesce(u.is_anonymous, false) AND nullif(u.email, '') IS NOT NULL
      AND (s.not_after IS NULL OR s.not_after > now())
  );
$$;
REVOKE ALL ON FUNCTION public.has_active_pilot_session() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_active_pilot_session() TO authenticated, service_role;

-- Restrictive policies preserve all existing ownership policies.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['pilot_profiles','flight_sessions','drones','pilot_documents','push_subscriptions'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS active_session_required ON public.%I', t);
      EXECUTE format('CREATE POLICY active_session_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.has_active_pilot_session())) WITH CHECK ((select public.has_active_pilot_session()))', t);
    END IF;
  END LOOP;
END $$;
ALTER VIEW IF EXISTS public.flight_sessions_recent SET (security_invoker = true);
DROP POLICY IF EXISTS active_pilot_file_session ON storage.objects;
CREATE POLICY active_pilot_file_session ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
  USING (bucket_id <> 'pilot-files' OR (select public.has_active_pilot_session()))
  WITH CHECK (bucket_id <> 'pilot-files' OR (select public.has_active_pilot_session()));

CREATE OR REPLACE FUNCTION public.revoke_pilot_sessions(p_user_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE session_count bigint; token_count bigint; BEGIN
  -- A null target deliberately includes administrators as well as pilots.
  DELETE FROM auth.refresh_tokens WHERE p_user_id IS NULL OR user_id = p_user_id::text;
  GET DIAGNOSTICS token_count = ROW_COUNT;
  DELETE FROM auth.sessions WHERE p_user_id IS NULL OR user_id = p_user_id;
  GET DIAGNOSTICS session_count = ROW_COUNT;
  RETURN jsonb_build_object('sessions', session_count, 'refreshTokens', token_count);
END $$;
REVOKE ALL ON FUNCTION public.revoke_pilot_sessions(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_pilot_sessions(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.record_admin_payment(p_payment jsonb, p_activate boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.payments; existing public.payments; current_meta public.admin_user_meta;
  payment_id uuid := (p_payment->>'id')::uuid; target uuid := nullif(p_payment->>'user_id','')::uuid;
  expiry timestamptz; activated boolean := false;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(payment_id::text, 0));
  SELECT * INTO existing FROM public.payments WHERE id = payment_id;
  IF FOUND THEN
    IF existing.user_id IS DISTINCT FROM target
      OR existing.amount_cents IS DISTINCT FROM (p_payment->>'amount_cents')::integer
      OR existing.currency IS DISTINCT FROM (p_payment->>'currency')
      OR existing.amount_usd_cents IS DISTINCT FROM (p_payment->>'amount_usd_cents')::integer
      OR existing.plan_granted IS DISTINCT FROM (p_payment->>'plan_granted')
      OR existing.period_days IS DISTINCT FROM (p_payment->>'period_days')::integer
      OR existing.activation_requested IS DISTINCT FROM p_activate
      OR existing.status IS DISTINCT FROM (p_payment->>'status') THEN
      RAISE EXCEPTION 'Payment identifier already used with different details';
    END IF;
    RETURN jsonb_build_object('id', existing.id, 'planActivated', existing.plan_activated_at IS NOT NULL, 'replayed', true);
  END IF;
  IF p_activate AND (target IS NULL OR p_payment->>'status' <> 'paid' OR p_payment->>'plan_granted' IS NULL) THEN
    RAISE EXCEPTION 'Plan activation requires a paid payment, user and plan';
  END IF;
  IF target IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(target::text, 1));
  END IF;
  INSERT INTO public.payments(id,user_id,user_email,amount_cents,currency,amount_usd_cents,plan_granted,period_days,status,provider,reference,notes,created_by,activation_requested)
  VALUES(payment_id,target,p_payment->>'user_email',(p_payment->>'amount_cents')::integer,p_payment->>'currency',
    (p_payment->>'amount_usd_cents')::integer,p_payment->>'plan_granted',(p_payment->>'period_days')::integer,
    p_payment->>'status',p_payment->>'provider',p_payment->>'reference',coalesce(p_payment->>'notes',''),p_payment->>'created_by',p_activate)
  RETURNING * INTO r;
  IF p_activate THEN
    SELECT * INTO current_meta FROM public.admin_user_meta WHERE user_id = target FOR UPDATE;
    expiry := CASE
      WHEN r.period_days IS NULL THEN NULL
      WHEN current_meta.plan = r.plan_granted AND current_meta.plan <> 'free' AND current_meta.plan_expires_at IS NULL THEN NULL
      ELSE greatest(now(), coalesce(current_meta.plan_expires_at, now())) + make_interval(days => r.period_days)
    END;
    INSERT INTO public.admin_user_meta(user_id,plan,plan_expires_at,updated_by,updated_at)
    VALUES(target,r.plan_granted,expiry,r.created_by,now())
    ON CONFLICT(user_id) DO UPDATE SET plan=EXCLUDED.plan,plan_expires_at=EXCLUDED.plan_expires_at,updated_by=EXCLUDED.updated_by,updated_at=EXCLUDED.updated_at;
    UPDATE public.payments SET plan_activated_at=now() WHERE id=payment_id;
    activated := true;
  END IF;
  RETURN jsonb_build_object('id',payment_id,'planActivated',activated,'replayed',false);
END $$;
REVOKE ALL ON FUNCTION public.record_admin_payment(jsonb,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_payment(jsonb,boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_payment_summary()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT jsonb_build_object(
   'monthUsdCents',coalesce(sum(amount_usd_cents) FILTER(WHERE status='paid' AND paid_at >= date_trunc('month',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'),0),
   'totalUsdCents',coalesce(sum(amount_usd_cents) FILTER(WHERE status='paid'),0),
   'paidCount',count(*) FILTER(WHERE status='paid'),
   'pendingCount',count(*) FILTER(WHERE status='pending'),
   'refundedCount',count(*) FILTER(WHERE status='refunded'))
 FROM public.payments;
$$;
REVOKE ALL ON FUNCTION public.admin_payment_summary() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_payment_summary() TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;

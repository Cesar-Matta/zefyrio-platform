begin;
do $$
declare
  v_uid uuid; v_sid uuid; v_uid2 uuid; v_sid2 uuid;
  v_operation uuid := gen_random_uuid(); v_request uuid := gen_random_uuid();
  v_other_operation uuid := gen_random_uuid();
  a jsonb; b jsonb; c jsonb;
begin
  select s.user_id,s.id into v_uid,v_sid from auth.sessions s
  join auth.users u on u.id=s.user_id join public.pilot_profiles p on p.user_id=u.id
  where not coalesce(u.is_anonymous,false) and nullif(u.email,'') is not null
    and nullif(btrim(p.full_name),'') is not null and (s.not_after is null or s.not_after>now()) limit 1;
  if v_uid is null then raise exception 'No eligible test session; no test was run'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',v_uid,'session_id',v_sid,'role','authenticated')::text,true);
  perform set_config('request.jwt.claim.sub',v_uid::text,true);
  execute 'set local role authenticated';
  a := public.issue_planning_report(v_operation,v_request,'{"test":"rollback-only"}');
  b := public.issue_planning_report(v_operation,v_request,'{"test":"rollback-only"}');
  if a<>b then raise exception 'Retry changed the issued report'; end if;
  c := public.issue_planning_report(v_operation,gen_random_uuid(),'{"test":"revision-2"}');
  if a->>'operationNumber'<>c->>'operationNumber' then raise exception 'Operation changed'; end if;
  if split_part(c->>'reportNumber','-',3)::bigint<>split_part(a->>'reportNumber','-',3)::bigint+1 then raise exception 'Report consecutive failed'; end if;
  begin
    perform public.issue_planning_report(v_operation,v_request,'{"test":"different"}');
    raise exception 'Conflict accepted';
  exception when sqlstate '22023' then null;
  end;
  if exists(select 1 from public.planning_reports where user_id<>v_uid) then raise exception 'Owner isolation failed'; end if;
  begin
    perform 1 from public.planning_counters;
    raise exception 'Counter readable';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';
  select s.user_id,s.id into v_uid2,v_sid2 from auth.sessions s join auth.users u on u.id=s.user_id
    where s.user_id<>v_uid and not coalesce(u.is_anonymous,false) and nullif(u.email,'') is not null
      and (s.not_after is null or s.not_after>now()) limit 1;
  if v_uid2 is null then raise exception 'A second account is required for isolation test'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',v_uid2,'session_id',v_sid2,'role','authenticated')::text,true);
  perform set_config('request.jwt.claim.sub',v_uid2::text,true);
  execute 'set local role authenticated';
  if exists(select 1 from public.planning_reports where operation_id=v_operation) then raise exception 'Cross-account report visible'; end if;
  begin
    perform public.issue_planning_report(v_operation,gen_random_uuid(),'{"test":"wrong-owner"}');
    raise exception 'Cross-account operation accepted';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',v_uid,'session_id',gen_random_uuid(),'role','authenticated')::text,true);
  perform set_config('request.jwt.claim.sub',v_uid::text,true);
  execute 'set local role authenticated';
  begin
    perform public.issue_planning_report(v_other_operation,gen_random_uuid(),'{"test":"inactive-session"}');
    raise exception 'Inactive session accepted';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';
end $$;
rollback;
select 'PASS consecutive numbers, immutable retry, revision, owner isolation, private counters and inactive sessions; all writes rolled back' as result;

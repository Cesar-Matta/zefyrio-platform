begin;
do $$
declare
 v_uid uuid; v_sid uuid; v_drone uuid; v_uid2 uuid; v_sid2 uuid;
 v_op uuid:=gen_random_uuid(); v_copy uuid:=gen_random_uuid(); v_req uuid:=gen_random_uuid();
 d jsonb; a jsonb; b jsonb; c jsonb; r jsonb;
begin
 select s.user_id,s.id,d.id into v_uid,v_sid,v_drone from auth.sessions s join auth.users u on u.id=s.user_id join public.drones d on d.user_id=u.id
 where not coalesce(u.is_anonymous,false) and nullif(u.email,'') is not null and (s.not_after is null or s.not_after>now()) limit 1;
 if v_uid is null then raise exception 'No eligible session/drone; no tests ran'; end if;
 d:=jsonb_build_object('schema',1,'name','Prueba rollback','droneId',v_drone);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',v_uid,'session_id',v_sid,'role','authenticated')::text,true);
 perform set_config('request.jwt.claim.sub',v_uid::text,true);execute 'set local role authenticated';
 a:=public.save_operation_file(v_op,0,v_req,d,null,'request-1');
 b:=public.save_operation_file(v_op,0,v_req,d,null,'request-1');
 if a->>'revision'<>b->>'revision' or a->>'number'<>b->>'number' or a->'draft'<>b->'draft' then raise exception 'Retry changed operation';end if;
 c:=public.save_operation_file(v_op,1,gen_random_uuid(),d||'{"name":"Revisión 2"}',null,'request-2');
 if (c->>'revision')::integer<>2 or a->>'number'<>c->>'number' then raise exception 'Revision changed identity';end if;
 begin perform public.save_operation_file(v_op,1,gen_random_uuid(),d,null,'stale');raise exception 'Stale save accepted';exception when sqlstate '40001' then null;end;
 begin perform public.save_operation_file(v_op,0,v_req,d||'{"name":"different"}',null,'request-1');raise exception 'Reused request accepted';exception when sqlstate '22023' then null;end;
 b:=public.save_operation_file(v_copy,0,gen_random_uuid(),d,v_op,'copy');
 if b->>'copied_from'<>v_op::text or (b->>'number')::bigint<>(a->>'number')::bigint+1 then raise exception 'Copy identity failed';end if;
 if (select count(*) from public.planning_operation_revisions where operation_id=v_op)<>2 then raise exception 'History failed';end if;
 begin update public.planning_operations set draft='{}' where id=v_op;raise exception 'Direct writes allowed';exception when insufficient_privilege then null;end;
 execute 'reset role';
 select s.user_id,s.id into v_uid2,v_sid2 from auth.sessions s join auth.users u on u.id=s.user_id where s.user_id<>v_uid and not coalesce(u.is_anonymous,false) and (s.not_after is null or s.not_after>now()) limit 1;
 if v_uid2 is null then raise exception 'Second account required';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',v_uid2,'session_id',v_sid2,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',v_uid2::text,true);execute 'set local role authenticated';
 if exists(select 1 from public.planning_operations where id=v_op) or exists(select 1 from public.planning_operation_revisions where operation_id=v_op) then raise exception 'Cross-account visibility';end if;
 begin perform public.save_operation_file(v_op,2,gen_random_uuid(),d,null,'wrong-owner');raise exception 'Wrong owner saved';exception when insufficient_privilege then null;end;
 execute 'reset role';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',v_uid,'session_id',gen_random_uuid(),'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',v_uid::text,true);execute 'set local role authenticated';
 begin perform public.save_operation_file(v_op,2,gen_random_uuid(),d,null,'inactive');raise exception 'Inactive session saved';exception when insufficient_privilege then null;end;
 execute 'reset role';
end $$;
rollback;
select 'PASS operation numbers, retry identity, revision history, stale conflict, reuse identity, RLS and inactive sessions; all test writes rolled back' as result;

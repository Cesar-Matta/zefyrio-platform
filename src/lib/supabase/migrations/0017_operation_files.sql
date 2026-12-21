alter table public.planning_operations
  add column if not exists draft jsonb not null default '{}'::jsonb,
  add column if not exists revision integer not null default 0,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists copied_from uuid references public.planning_operations(id) on delete set null;
create index if not exists planning_operations_owner_updated on public.planning_operations(user_id,updated_at desc);
create table public.planning_operation_revisions (
  operation_id uuid not null references public.planning_operations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  revision integer not null,
  request_id uuid not null,
  draft jsonb not null,
  request_text text not null,
  created_at timestamptz not null default now(),
  primary key(operation_id,revision),
  unique(user_id,request_id)
);
alter table public.planning_operation_revisions enable row level security;
revoke all on public.planning_operation_revisions from anon,authenticated;
grant select on public.planning_operation_revisions to authenticated;
create policy operation_revisions_read on public.planning_operation_revisions for select to authenticated
using(user_id=auth.uid() and public.has_active_pilot_session());

create or replace function public.save_operation_file(p_id uuid,p_expected_revision integer,p_request_id uuid,p_draft jsonb,p_copied_from uuid default null,p_request_text text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_uid uuid:=auth.uid(); v_op public.planning_operations; v_old public.planning_operation_revisions;
  v_year integer:=extract(year from now() at time zone 'UTC'); v_number bigint;
begin
  if v_uid is null or not public.has_active_pilot_session() then raise exception 'Active session required' using errcode='42501'; end if;
  if p_id is null or p_request_id is null or p_expected_revision is null or p_expected_revision<0 or p_draft is null
    or jsonb_typeof(p_draft)<>'object' or pg_column_size(p_draft)>2000000 or p_draft->>'schema' is distinct from '1'
    or p_request_text is null or octet_length(p_request_text)>2000000 or nullif(btrim(p_draft->>'name'),'') is null then raise exception 'Invalid operation' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text,0));
  select * into v_old from public.planning_operation_revisions where user_id=v_uid and request_id=p_request_id;
  if found then
    if v_old.operation_id<>p_id or v_old.draft<>p_draft or v_old.request_text<>p_request_text then raise exception 'Request reused' using errcode='22023'; end if;
    select * into v_op from public.planning_operations where id=p_id and user_id=v_uid;
    return jsonb_build_object('id',v_op.id,'year',v_op.year,'number',v_op.number,'revision',v_old.revision,'updated_at',v_old.created_at,'copied_from',v_op.copied_from,'draft',v_old.draft);
  end if;
  select * into v_op from public.planning_operations where id=p_id;
  if found and v_op.user_id<>v_uid then raise exception 'Operation unavailable' using errcode='42501'; end if;
  if (found and v_op.revision<>p_expected_revision) or (not found and p_expected_revision<>0) then raise exception 'Operation changed' using errcode='40001'; end if;
  if not exists(select 1 from public.drones where id=(p_draft->>'droneId')::uuid and user_id=v_uid) then raise exception 'Drone unavailable' using errcode='42501'; end if;
  if p_copied_from is not null and not exists(select 1 from public.planning_operations where id=p_copied_from and user_id=v_uid) then raise exception 'Source unavailable' using errcode='42501'; end if;
  if v_op.id is null then
    insert into public.planning_counters(year,purpose,last_number) values(v_year,'operation',1)
    on conflict(year,purpose) do update set last_number=public.planning_counters.last_number+1 returning last_number into v_number;
    insert into public.planning_operations(id,user_id,year,number,copied_from) values(p_id,v_uid,v_year,v_number,p_copied_from) returning * into v_op;
  end if;
  update public.planning_operations set draft=p_draft,revision=revision+1,updated_at=now() where id=p_id returning * into v_op;
  insert into public.planning_operation_revisions(operation_id,user_id,revision,request_id,draft,request_text) values(p_id,v_uid,v_op.revision,p_request_id,p_draft,p_request_text);
  return to_jsonb(v_op)-'user_id';
end $$;
revoke all on function public.save_operation_file(uuid,integer,uuid,jsonb,uuid,text) from public,anon;
grant execute on function public.save_operation_file(uuid,integer,uuid,jsonb,uuid,text) to authenticated;

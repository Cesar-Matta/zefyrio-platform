create table if not exists public.planning_counters (
  year integer not null,
  purpose text not null check (purpose in ('operation','report')),
  last_number bigint not null check (last_number > 0),
  primary key(year,purpose)
);
create table if not exists public.planning_operations (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  year integer not null,
  number bigint not null,
  created_at timestamptz not null default now(),
  unique(year,number)
);
create table if not exists public.planning_reports (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null references public.planning_operations(id) on delete cascade,
  year integer not null,
  number bigint not null,
  pilot_name text not null,
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object'),
  created_at timestamptz not null default now(),
  unique(year,number)
);
create index if not exists planning_reports_owner_date on public.planning_reports(user_id,created_at desc);
alter table public.planning_counters enable row level security;
alter table public.planning_operations enable row level security;
alter table public.planning_reports enable row level security;
revoke all on public.planning_counters, public.planning_operations, public.planning_reports from anon, authenticated;
grant select on public.planning_operations, public.planning_reports to authenticated;
create policy planning_operations_read on public.planning_operations for select to authenticated
  using (user_id=auth.uid() and public.has_active_pilot_session());
create policy planning_reports_read on public.planning_reports for select to authenticated
  using (user_id=auth.uid() and public.has_active_pilot_session());

create or replace function public.issue_planning_report(p_operation_id uuid,p_request_id uuid,p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_uid uuid := auth.uid();
  v_year integer := extract(year from now() at time zone 'UTC');
  v_number bigint;
  v_pilot text;
  v_operation public.planning_operations;
  v_report public.planning_reports;
begin
  if v_uid is null or not public.has_active_pilot_session() then
    raise exception 'Active session required' using errcode='42501';
  end if;
  if p_operation_id is null or p_request_id is null or p_snapshot is null
    or jsonb_typeof(p_snapshot)<>'object' or pg_column_size(p_snapshot)>1048576 then
    raise exception 'Invalid report' using errcode='22023';
  end if;
  -- Serialize retries for this owner before reserving any consecutive number.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text,0));
  select * into v_report from public.planning_reports where id=p_request_id and user_id=v_uid;
  if found then
    if v_report.operation_id<>p_operation_id or v_report.snapshot<>p_snapshot then
      raise exception 'Request already used for different data' using errcode='22023';
    end if;
    select * into v_operation from public.planning_operations where id=v_report.operation_id and user_id=v_uid;
  else
    select nullif(btrim(full_name),'') into v_pilot from public.pilot_profiles where user_id=v_uid;
    if v_pilot is null then raise exception 'Pilot name required' using errcode='22023'; end if;
    select * into v_operation from public.planning_operations where id=p_operation_id;
    if found and v_operation.user_id<>v_uid then
      raise exception 'Operation unavailable' using errcode='42501';
    end if;
    if not found then
      insert into public.planning_counters(year,purpose,last_number) values(v_year,'operation',1)
      on conflict(year,purpose) do update set last_number=public.planning_counters.last_number+1
      returning last_number into v_number;
      insert into public.planning_operations(id,user_id,year,number) values(p_operation_id,v_uid,v_year,v_number)
      returning * into v_operation;
    end if;
    insert into public.planning_counters(year,purpose,last_number) values(v_year,'report',1)
    on conflict(year,purpose) do update set last_number=public.planning_counters.last_number+1
    returning last_number into v_number;
    insert into public.planning_reports(id,user_id,operation_id,year,number,pilot_name,snapshot)
    values(p_request_id,v_uid,p_operation_id,v_year,v_number,v_pilot,p_snapshot) returning * into v_report;
  end if;
  return jsonb_build_object('id',v_report.id,'operationId',v_operation.id,
    'operationNumber','OP-'||v_operation.year||'-'||lpad(v_operation.number::text,greatest(6,length(v_operation.number::text)),'0'),
    'reportNumber','IPV-'||v_report.year||'-'||lpad(v_report.number::text,greatest(6,length(v_report.number::text)),'0'),
    'pilotName',v_report.pilot_name,'issuedAt',v_report.created_at,'snapshot',v_report.snapshot);
end $$;
revoke all on function public.issue_planning_report(uuid,uuid,jsonb) from public,anon;
grant execute on function public.issue_planning_report(uuid,uuid,jsonb) to authenticated;

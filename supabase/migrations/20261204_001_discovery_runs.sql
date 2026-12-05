create table public.discovery_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  provider_key text not null check (provider_key = 'synthetic'),
  query_text text not null check (char_length(query_text) between 2 and 160),
  operation_key uuid not null,
  input_hash text not null check (input_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'running',
  started_at timestamptz not null default now(),
  lease_expires_at timestamptz not null,
  finished_at timestamptz,
  expires_at timestamptz not null default (now() + interval '30 days'),
  retry_of uuid,
  result_count integer not null default 0 check (result_count between 0 and 20),
  duplicate_count integer not null default 0 check (duplicate_count >= 0),
  invalid_count integer not null default 0 check (invalid_count >= 0),
  error_code text,
  unique (owner_id, id),
  unique (owner_id, operation_key),
  foreign key (owner_id, retry_of) references public.discovery_runs (owner_id, id)
    on delete set null (retry_of),
  check (retry_of is distinct from id),
  check (started_at < lease_expires_at and lease_expires_at < expires_at),
  check (finished_at is null or finished_at >= started_at),
  constraint discovery_run_outcome check (
    case status
      when 'running' then finished_at is null and error_code is null
        and result_count = 0 and duplicate_count = 0 and invalid_count = 0
      when 'succeeded' then finished_at is not null and error_code is null
      when 'partial' then finished_at is not null and error_code is not null and result_count > 0
      when 'failed' then finished_at is not null and error_code is not null and result_count = 0
      when 'expired' then finished_at is not null and error_code is not distinct from 'RUN_EXPIRED'
        and result_count = 0 and duplicate_count = 0 and invalid_count = 0
      else false
    end
  ),
  check (error_code in ('PROVIDER_AUTH', 'PROVIDER_FAILED', 'PROVIDER_TIMEOUT',
                       'PROVIDER_RATE_LIMITED', 'RUN_EXPIRED')),
  check (error_code is distinct from 'RUN_EXPIRED' or status = 'expired')
);

create unique index discovery_runs_active_owner on public.discovery_runs (owner_id)
  where status = 'running';
create index discovery_runs_owned_history on public.discovery_runs (owner_id, started_at desc, id desc);
create index discovery_runs_retry on public.discovery_runs (owner_id, retry_of) where retry_of is not null;
create index discovery_runs_expiry on public.discovery_runs (expires_at);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  request_id uuid not null,
  action text not null check (action in ('discovery.started', 'discovery.finished')),
  entity_kind text not null check (entity_kind = 'discovery_run'),
  entity_id uuid not null,
  from_state text check (from_state = 'running'),
  to_state text not null check (to_state in ('running', 'succeeded', 'partial', 'failed', 'expired')),
  reason_code text check (reason_code in ('PROVIDER_AUTH', 'PROVIDER_FAILED', 'PROVIDER_TIMEOUT',
                                        'PROVIDER_RATE_LIMITED', 'RUN_EXPIRED')),
  operation_key uuid,
  input_hash text check (input_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  unique (owner_id, id),
  check ((operation_key is null) = (input_hash is null))
);

create unique index audit_events_operation on public.audit_events (owner_id, action, operation_key)
  where operation_key is not null;
create index audit_events_owned_history on public.audit_events (owner_id, created_at desc, id desc);
create index audit_events_expiry on public.audit_events (expires_at);

alter table public.discovery_runs enable row level security;
alter table public.audit_events enable row level security;

revoke all on public.discovery_runs, public.audit_events from public, anon, authenticated, service_role;
grant select (
  id, owner_id, provider_key, query_text, status, started_at, lease_expires_at,
  finished_at, expires_at, retry_of, result_count, duplicate_count, invalid_count, error_code
) on public.discovery_runs to authenticated;
grant select (
  id, owner_id, request_id, action, entity_kind, entity_id, from_state, to_state,
  reason_code, created_at, expires_at
) on public.audit_events to authenticated;
grant select, insert, update on public.discovery_runs to service_role;
grant insert on public.audit_events to service_role;

create policy discovery_runs_read_owned on public.discovery_runs
  for select to authenticated
  using (owner_id = (select auth.uid()) and expires_at > now());

create policy audit_events_read_owned on public.audit_events
  for select to authenticated
  using (owner_id = (select auth.uid()) and expires_at > now());

create function public.reserve_discovery(
  p_owner_id uuid,
  p_provider_key text,
  p_query_text text,
  p_operation_key uuid,
  p_input_hash text,
  p_request_id uuid,
  p_retry_of uuid default null
)
returns table (outcome text, run_id uuid, retry_after_seconds integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_day timestamptz;
  v_existing public.discovery_runs%rowtype;
  v_lease timestamptz;
  v_minute_count integer;
  v_day_count integer;
  v_first_recent timestamptz;
  v_retry_seconds integer := 0;
  v_run_id uuid;
begin
  if p_owner_id is null or p_request_id is null or p_operation_key is null
    or p_provider_key is distinct from 'synthetic'
    or char_length(coalesce(p_query_text, '')) not between 2 and 160
    or coalesce(p_input_hash, '') !~ '^[0-9a-f]{64}$' then
    return query select 'INVALID_INPUT', null::uuid, null::integer;
    return;
  end if;

  -- Both mutations take this owner lock before reading or changing run state.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 27809));
  v_now := clock_timestamp();
  v_day := date_trunc('day', v_now, 'UTC');

  with expired as (
    update public.discovery_runs
    set status = 'expired', finished_at = v_now, error_code = 'RUN_EXPIRED'
    where owner_id = p_owner_id and status = 'running' and lease_expires_at <= v_now
    returning id
  )
  insert into public.audit_events (
    owner_id, request_id, action, entity_kind, entity_id, from_state, to_state, reason_code
  )
  select p_owner_id, p_request_id, 'discovery.finished', 'discovery_run',
    id, 'running', 'expired', 'RUN_EXPIRED'
  from expired;

  select * into v_existing from public.discovery_runs
  where owner_id = p_owner_id and operation_key = p_operation_key;

  if found then
    if v_existing.expires_at <= v_now then
      return query select 'NOT_FOUND', null::uuid, null::integer;
    elsif v_existing.input_hash <> p_input_hash
      or v_existing.provider_key <> p_provider_key or v_existing.query_text <> p_query_text
      or v_existing.retry_of is distinct from p_retry_of then
      return query select 'CONFLICT', null::uuid, null::integer;
    else
      return query select 'replayed', v_existing.id, null::integer;
    end if;
    return;
  end if;

  if p_retry_of is not null and not exists (
    select 1 from public.discovery_runs
    where owner_id = p_owner_id and id = p_retry_of and expires_at > v_now
      and status in ('failed', 'partial', 'expired')
      and query_text = p_query_text and provider_key = p_provider_key
  ) then
    return query select 'NOT_FOUND', null::uuid, null::integer;
    return;
  end if;

  select lease_expires_at into v_lease from public.discovery_runs
  where owner_id = p_owner_id and status = 'running';

  if found then
    return query select 'BUSY', null::uuid,
      greatest(1, ceil(extract(epoch from v_lease - v_now))::integer);
    return;
  end if;

  select
    count(*) filter (where started_at > v_now - interval '1 minute'),
    count(*) filter (where started_at >= v_day),
    min(started_at) filter (where started_at > v_now - interval '1 minute')
  into v_minute_count, v_day_count, v_first_recent
  from public.discovery_runs
  where owner_id = p_owner_id and started_at >= least(v_day, v_now - interval '1 minute');

  if v_minute_count >= 5 then
    v_retry_seconds := greatest(1, ceil(extract(epoch from v_first_recent + interval '1 minute' - v_now))::integer);
  end if;
  if v_day_count >= 30 then
    v_retry_seconds := greatest(v_retry_seconds, ceil(extract(epoch from v_day + interval '1 day' - v_now))::integer);
  end if;
  if v_retry_seconds > 0 then
    return query select 'RATE_LIMITED', null::uuid, v_retry_seconds;
    return;
  end if;

  insert into public.discovery_runs (
    owner_id, provider_key, query_text, operation_key, input_hash,
    started_at, lease_expires_at, expires_at, retry_of
  )
  values (p_owner_id, p_provider_key, p_query_text, p_operation_key, p_input_hash,
    v_now, v_now + interval '30 seconds', v_now + interval '30 days', p_retry_of)
  returning id into v_run_id;

  insert into public.audit_events (
    owner_id, request_id, action, entity_kind, entity_id, to_state, operation_key, input_hash
  )
  values (p_owner_id, p_request_id, 'discovery.started', 'discovery_run', v_run_id,
    'running', p_operation_key, p_input_hash);

  return query select 'reserved', v_run_id, null::integer;
end;
$$;

revoke all on function public.reserve_discovery(uuid, text, text, uuid, text, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.reserve_discovery(uuid, text, text, uuid, text, uuid, uuid)
  to service_role;

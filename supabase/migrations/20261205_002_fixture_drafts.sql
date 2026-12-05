create table public.ai_executions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  run_id uuid not null,
  conversation_id uuid not null,
  assessment_id uuid not null,
  source_version integer not null check (source_version > 0),
  policy_version text not null default 'eligibility-v1' check (policy_version = 'eligibility-v1'),
  operation text not null default 'generate' check (operation = 'generate'),
  operation_key uuid not null,
  request_id uuid not null,
  input_hash text not null check (input_hash ~ '^[0-9a-f]{64}$'),
  attempt smallint not null default 1 check (attempt = 1),
  engine text not null default 'fixture' check (engine = 'fixture'),
  model_id text not null default 'fixture-draft-v1' check (model_id = 'fixture-draft-v1'),
  prompt_version text not null default 'draft-v1' check (prompt_version = 'draft-v1'),
  status text not null default 'reserved',
  reserved_microusd integer not null default 0 check (reserved_microusd = 0),
  started_at timestamptz not null,
  lease_expires_at timestamptz not null check (lease_expires_at > started_at),
  finished_at timestamptz,
  latency_ms integer check (latency_ms >= 0),
  error_code text check (error_code in ('AI_FAILED', 'INVALID_OUTPUT', 'UNSAFE_DRAFT', 'STALE_SOURCE', 'NOT_FOUND', 'INELIGIBLE', 'CONFLICT')),
  result_id uuid,
  unique (owner_id, id),
  unique (owner_id, operation, operation_key, attempt),
  constraint ai_executions_membership_fkey foreign key (owner_id, run_id, conversation_id)
    references public.run_results (owner_id, run_id, conversation_id) on delete cascade,
  constraint ai_executions_assessment_fkey foreign key (owner_id, assessment_id, conversation_id, source_version)
    references public.assessments (owner_id, id, conversation_id, source_version) on delete cascade,
  check (
    case status
      when 'reserved' then finished_at is null and latency_ms is null and result_id is null and error_code is null
      when 'succeeded' then finished_at is not null and latency_ms is not null and result_id is not null and error_code is null
      when 'failed' then finished_at is not null and latency_ms is not null and result_id is null and error_code is not null
      when 'expired' then finished_at is not null and latency_ms is not null and result_id is null and error_code = 'AI_FAILED' and error_code is not null
      else false
    end
  )
);

create unique index ai_executions_owner_reserved on public.ai_executions (owner_id) where status = 'reserved';
create index ai_executions_owner_day on public.ai_executions (owner_id, started_at);
create index ai_executions_membership on public.ai_executions (owner_id, run_id, conversation_id);
create index ai_executions_assessment on public.ai_executions (owner_id, assessment_id, conversation_id, source_version);

create table public.response_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  conversation_id uuid not null,
  assessment_id uuid not null,
  source_version integer not null check (source_version > 0),
  revision integer not null check (revision > 0),
  state text not null default 'pending',
  body text,
  origin text not null default 'generated' check (origin = 'generated'),
  validation_version text not null default 'draft-policy-v1' check (validation_version = 'draft-policy-v1'),
  ai_execution_id uuid,
  created_at timestamptz not null default now(),
  state_changed_at timestamptz not null default now(),
  unique (owner_id, id),
  unique (owner_id, conversation_id, revision),
  unique (owner_id, ai_execution_id),
  constraint response_drafts_assessment_fkey foreign key (owner_id, assessment_id, conversation_id, source_version)
    references public.assessments (owner_id, id, conversation_id, source_version) on delete cascade,
  constraint response_drafts_execution_fkey foreign key (owner_id, ai_execution_id)
    references public.ai_executions (owner_id, id) on delete set null (ai_execution_id),
  check (
    (state = 'pending' and body is not null and char_length(body) between 40 and 600)
    or (state = 'withdrawn' and body is null)
  )
);

create unique index response_drafts_one_pending on public.response_drafts (owner_id, conversation_id) where state = 'pending';
create index response_drafts_owned_inbox on public.response_drafts (owner_id, state, state_changed_at desc, id desc);
create index response_drafts_assessment on public.response_drafts (owner_id, assessment_id, conversation_id, source_version);

alter table public.ai_executions enable row level security;
alter table public.response_drafts enable row level security;
revoke all on public.ai_executions, public.response_drafts from public, anon, authenticated, service_role;
grant select, insert on public.ai_executions, public.response_drafts to service_role;
grant update (status, finished_at, latency_ms, error_code, result_id) on public.ai_executions to service_role;
grant update (state, body, state_changed_at) on public.response_drafts to service_role;
grant select (
  id, owner_id, conversation_id, assessment_id, source_version, revision,
  state, body, origin, validation_version, state_changed_at
) on public.response_drafts to authenticated;

create policy response_drafts_read_owned_current on public.response_drafts
  for select to authenticated
  using (
    owner_id = (select auth.uid()) and state = 'pending' and validation_version = 'draft-policy-v1'
    and exists (
      select 1 from public.assessments as assessment
      where assessment.owner_id = response_drafts.owner_id and assessment.id = response_drafts.assessment_id
        and assessment.conversation_id = response_drafts.conversation_id and assessment.source_version = response_drafts.source_version
        and assessment.policy_version = 'eligibility-v1' and assessment.eligibility = 'eligible'
        and jsonb_array_length(assessment.evidence) > 0
    )
  );

alter table public.audit_events
  drop constraint audit_events_action_check,
  drop constraint audit_events_entity_kind_check,
  drop constraint audit_events_to_state_check,
  drop constraint audit_events_reason_code_check,
  add constraint audit_events_action_check check (action in (
    'discovery.started', 'discovery.finished', 'assessment.recorded', 'draft.generated', 'draft.generation_failed'
  )),
  add constraint audit_events_entity_kind_check check (entity_kind in ('discovery_run', 'assessment', 'response_draft', 'ai_execution')),
  add constraint audit_events_to_state_check check (to_state in (
    'running', 'succeeded', 'partial', 'failed', 'expired', 'eligible', 'view_only', 'excluded', 'pending'
  )),
  add constraint audit_events_reason_code_check check (reason_code in (
    'PROVIDER_AUTH', 'PROVIDER_FAILED', 'PROVIDER_TIMEOUT', 'PROVIDER_RATE_LIMITED', 'RUN_EXPIRED',
    'explicit_request', 'education_only', 'life_event_only', 'irrelevant', 'ambiguous', 'insufficient_context',
    'unsupported_language', 'missing_attribution', 'vulnerable_context', 'minor_context', 'unsafe_input',
    'source_unavailable', 'policy_uncertain', 'AI_FAILED', 'INVALID_OUTPUT', 'UNSAFE_DRAFT',
    'STALE_SOURCE', 'NOT_FOUND', 'INELIGIBLE', 'CONFLICT'
  ));

create function public.withdraw_stale_drafts()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.response_drafts
  set state = 'withdrawn', body = null, state_changed_at = clock_timestamp()
  where owner_id = new.owner_id and conversation_id = new.id and state = 'pending'
    and (source_version <> new.source_version or new.availability <> 'available' or new.expires_at <= clock_timestamp());
  return new;
end;
$$;

create trigger conversations_withdraw_stale_drafts
after update of source_version, availability, expires_at on public.conversations
for each row
when (old.source_version is distinct from new.source_version
  or old.availability is distinct from new.availability
  or old.expires_at is distinct from new.expires_at)
execute function public.withdraw_stale_drafts();

-- Called under the same owner lock as discovery. Hold the source row until the write commits.
create function public.check_draft_subject(
  p_owner_id uuid, p_run_id uuid, p_conversation_id uuid, p_assessment_id uuid, p_source_version integer
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_version integer;
  v_availability text;
  v_source_expiry timestamptz;
  v_run_expiry timestamptz;
begin
  select source.source_version, source.availability, source.expires_at, run.expires_at
  into v_version, v_availability, v_source_expiry, v_run_expiry
  from public.run_results as membership
  join public.discovery_runs as run on run.owner_id = membership.owner_id and run.id = membership.run_id
  join public.conversations as source on source.owner_id = membership.owner_id and source.id = membership.conversation_id
  where membership.owner_id = p_owner_id and membership.run_id = p_run_id
    and membership.conversation_id = p_conversation_id and run.status in ('succeeded', 'partial')
  for update of source;

  if not found or v_run_expiry <= clock_timestamp() then return 'NOT_FOUND'; end if;
  if v_version <> p_source_version or v_availability <> 'available' or v_source_expiry <= clock_timestamp() then
    return 'STALE_SOURCE';
  end if;
  if not exists (
    select 1 from public.assessments as assessment
    where assessment.owner_id = p_owner_id and assessment.id = p_assessment_id
      and assessment.conversation_id = p_conversation_id and assessment.source_version = p_source_version
      and assessment.policy_version = 'eligibility-v1' and assessment.eligibility = 'eligible'
      and jsonb_array_length(assessment.evidence) > 0
  ) then return 'INELIGIBLE'; end if;
  return 'ready';
end;
$$;

create function public.reserve_draft_generation(
  p_owner_id uuid, p_run_id uuid, p_conversation_id uuid, p_assessment_id uuid, p_source_version integer,
  p_operation_key uuid, p_request_id uuid, p_input_hash text
)
returns table (outcome text, execution_id uuid, draft_id uuid, request_id uuid, retry_after_seconds integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_day timestamptz;
  v_gate text;
  v_attempt public.ai_executions%rowtype;
  v_busy_until timestamptz;
  v_execution_id uuid;
begin
  if p_owner_id is null or p_run_id is null or p_conversation_id is null or p_assessment_id is null
     or p_source_version is null or p_source_version < 1 or p_operation_key is null or p_request_id is null
     or coalesce(p_input_hash, '') !~ '^[0-9a-f]{64}$' then
    return query select 'INVALID_INPUT', null::uuid, null::uuid, p_request_id, null::integer;
    return;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 27809));
  v_gate := public.check_draft_subject(p_owner_id, p_run_id, p_conversation_id, p_assessment_id, p_source_version);
  if v_gate <> 'ready' then
    return query select v_gate, null::uuid, null::uuid, p_request_id, null::integer;
    return;
  end if;
  v_now := clock_timestamp();
  v_day := date_trunc('day', v_now, 'UTC');

  with expired as (
    update public.ai_executions as execution
    set status = 'expired', finished_at = v_now, error_code = 'AI_FAILED',
        latency_ms = (extract(epoch from (lease_expires_at - started_at)) * 1000)::integer
    where execution.owner_id = p_owner_id and execution.status = 'reserved' and execution.lease_expires_at <= v_now
    returning execution.id, execution.request_id, execution.operation_key, execution.input_hash
  )
  insert into public.audit_events (owner_id, request_id, action, entity_kind, entity_id, to_state, reason_code, operation_key, input_hash)
  select p_owner_id, expired.request_id, 'draft.generation_failed', 'ai_execution', expired.id,
    'expired', 'AI_FAILED', expired.operation_key, expired.input_hash
  from expired;

  select * into v_attempt from public.ai_executions as execution
  where execution.owner_id = p_owner_id and execution.operation = 'generate'
    and execution.operation_key = p_operation_key and execution.attempt = 1;
  if found then
    if v_attempt.input_hash <> p_input_hash then
      return query select 'CONFLICT', null::uuid, null::uuid, p_request_id, null::integer;
    elsif v_attempt.status = 'succeeded' then
      return query select 'recorded', null::uuid, v_attempt.result_id, v_attempt.request_id, null::integer;
    elsif v_attempt.status = 'reserved' then
      return query select 'BUSY', null::uuid, null::uuid, v_attempt.request_id,
        greatest(1, ceil(extract(epoch from (v_attempt.lease_expires_at - v_now)))::integer);
    else
      return query select v_attempt.error_code, null::uuid, null::uuid, v_attempt.request_id, null::integer;
    end if;
    return;
  end if;

  if exists (
    select 1 from public.response_drafts as draft
    where draft.owner_id = p_owner_id and draft.conversation_id = p_conversation_id and draft.state = 'pending'
  ) then
    return query select 'CONFLICT', null::uuid, null::uuid, p_request_id, null::integer;
    return;
  end if;
  select execution.lease_expires_at into v_busy_until from public.ai_executions as execution
  where execution.owner_id = p_owner_id and execution.status = 'reserved';
  if found then
    return query select 'BUSY', null::uuid, null::uuid, p_request_id,
      greatest(1, ceil(extract(epoch from (v_busy_until - v_now)))::integer);
    return;
  end if;
  if (select count(*) from public.ai_executions where owner_id = p_owner_id and run_id = p_run_id) >= 6 then
    return query select 'RATE_LIMITED', null::uuid, null::uuid, p_request_id, null::integer;
    return;
  end if;
  if (select count(*) from public.ai_executions where owner_id = p_owner_id and started_at >= v_day) >= 20 then
    return query select 'RATE_LIMITED', null::uuid, null::uuid, p_request_id,
      greatest(1, ceil(extract(epoch from (v_day + interval '24 hours' - v_now)))::integer);
    return;
  end if;

  insert into public.ai_executions (
    owner_id, run_id, conversation_id, assessment_id, source_version,
    operation_key, request_id, input_hash, started_at, lease_expires_at
  ) values (
    p_owner_id, p_run_id, p_conversation_id, p_assessment_id, p_source_version,
    p_operation_key, p_request_id, p_input_hash, v_now, v_now + interval '12 seconds'
  ) returning id into v_execution_id;
  return query select 'reserved', v_execution_id, null::uuid, p_request_id, null::integer;
end;
$$;

create function public.finish_draft_generation(
  p_owner_id uuid, p_execution_id uuid, p_body text default null, p_error_code text default null
)
returns table (outcome text, draft_id uuid, request_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_attempt public.ai_executions%rowtype;
  v_gate text;
  v_code text;
  v_now timestamptz;
  v_status text;
  v_revision integer;
  v_draft_id uuid;
begin
  if p_owner_id is null or p_execution_id is null or (p_body is null) = (p_error_code is null)
     or (p_body is not null and char_length(p_body) not between 40 and 600)
     or (p_error_code is not null and p_error_code not in ('AI_FAILED', 'INVALID_OUTPUT', 'UNSAFE_DRAFT')) then
    return query select 'INVALID_INPUT', null::uuid, null::uuid;
    return;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 27809));
  select * into v_attempt from public.ai_executions as execution
  where execution.owner_id = p_owner_id and execution.id = p_execution_id;
  if not found then
    return query select 'NOT_FOUND', null::uuid, null::uuid;
    return;
  end if;
  if v_attempt.status = 'succeeded' then
    return query select 'recorded', v_attempt.result_id, v_attempt.request_id;
    return;
  elsif v_attempt.status <> 'reserved' then
    return query select v_attempt.error_code, null::uuid, v_attempt.request_id;
    return;
  end if;

  v_gate := public.check_draft_subject(p_owner_id, v_attempt.run_id, v_attempt.conversation_id, v_attempt.assessment_id, v_attempt.source_version);
  v_now := clock_timestamp();
  if v_attempt.lease_expires_at <= v_now then
    v_code := 'AI_FAILED';
    v_status := 'expired';
  elsif v_gate <> 'ready' then
    v_code := v_gate;
    v_status := 'failed';
  elsif p_error_code is not null then
    v_code := p_error_code;
    v_status := 'failed';
  elsif exists (
    select 1 from public.response_drafts as draft
    where draft.owner_id = p_owner_id and draft.conversation_id = v_attempt.conversation_id and draft.state = 'pending'
  ) then
    v_code := 'CONFLICT';
    v_status := 'failed';
  else
    select coalesce(max(revision), 0) + 1 into v_revision from public.response_drafts
    where owner_id = p_owner_id and conversation_id = v_attempt.conversation_id;
    insert into public.response_drafts (
      owner_id, conversation_id, assessment_id, source_version, revision, body, ai_execution_id, created_at, state_changed_at
    ) values (
      p_owner_id, v_attempt.conversation_id, v_attempt.assessment_id, v_attempt.source_version,
      v_revision, p_body, v_attempt.id, v_now, v_now
    ) returning id into v_draft_id;
    v_status := 'succeeded';
  end if;

  update public.ai_executions as execution
  set status = v_status, finished_at = v_now, error_code = v_code, result_id = v_draft_id,
      latency_ms = greatest(0, extract(epoch from (least(v_now, v_attempt.lease_expires_at) - v_attempt.started_at)) * 1000)::integer
  where execution.id = v_attempt.id and execution.owner_id = p_owner_id;

  insert into public.audit_events (
    owner_id, request_id, action, entity_kind, entity_id, to_state, reason_code, operation_key, input_hash
  ) values (
    p_owner_id, v_attempt.request_id,
    case when v_code is null then 'draft.generated' else 'draft.generation_failed' end,
    case when v_code is null then 'response_draft' else 'ai_execution' end,
    coalesce(v_draft_id, v_attempt.id), case when v_code is null then 'pending' else v_status end,
    v_code, v_attempt.operation_key, v_attempt.input_hash
  );

  return query select coalesce(v_code, 'recorded'), v_draft_id, v_attempt.request_id;
end;
$$;

revoke all on function public.withdraw_stale_drafts(), public.check_draft_subject(uuid, uuid, uuid, uuid, integer),
  public.reserve_draft_generation(uuid, uuid, uuid, uuid, integer, uuid, uuid, text),
  public.finish_draft_generation(uuid, uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.withdraw_stale_drafts(), public.check_draft_subject(uuid, uuid, uuid, uuid, integer),
  public.reserve_draft_generation(uuid, uuid, uuid, uuid, integer, uuid, uuid, text),
  public.finish_draft_generation(uuid, uuid, text, text) to service_role;

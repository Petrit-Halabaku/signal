-- L6 records which trusted engine produced each generated revision and makes
-- every generation attempt state its identity. Fixture mode stays the only
-- executable engine: the database refuses any other identity. Activating a
-- model therefore needs a reviewed forward migration in addition to code,
-- configuration and owner approval. Spend stays at zero. Rate limits, leases,
-- replay rules and retention behavior are unchanged.

-- Every generated or regenerated revision so far was produced by the fixture
-- engine: ai_executions has accepted only engine 'fixture' since it was
-- created, and only finish_draft_generation inserts those origins. Operator
-- edits have no engine.
alter table public.response_drafts add column engine text;

update public.response_drafts set engine = 'fixture'
where origin in ('generated', 'regenerated');

alter table public.response_drafts
  add constraint response_drafts_engine_check check (
    (origin = 'operator_edit' and engine is null)
    or (origin <> 'operator_edit' and engine is not distinct from 'fixture')
  );

-- Owners read provenance with the rest of their revision. Nothing updates it.
grant select (engine) on public.response_drafts to authenticated;

-- No attempt is attributed to the fixture by default. Each insert must name
-- its identity, and the existing checks still allow only the fixture.
alter table public.ai_executions
  alter column engine drop default,
  alter column model_id drop default,
  alter column prompt_version drop default;

drop function public.reserve_draft_generation(uuid, uuid, uuid, uuid, integer, uuid, uuid, text, uuid, integer);

-- The identity comes from the server's trusted adapter configuration. Any
-- identity other than the fixture is refused before any lock or write.
create function public.reserve_draft_generation(
  p_owner_id uuid, p_run_id uuid, p_conversation_id uuid, p_assessment_id uuid, p_source_version integer,
  p_operation_key uuid, p_request_id uuid, p_input_hash text,
  p_engine text, p_model_id text, p_prompt_version text,
  p_parent_id uuid default null, p_expected_revision integer default null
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
  v_operation text;
  v_attempt public.ai_executions%rowtype;
  v_busy_until timestamptz;
  v_execution_id uuid;
begin
  if p_owner_id is null or p_run_id is null or p_conversation_id is null or p_assessment_id is null
     or p_source_version is null or p_source_version < 1 or p_operation_key is null or p_request_id is null
     or coalesce(p_input_hash, '') !~ '^[0-9a-f]{64}$'
     or (p_parent_id is null) <> (p_expected_revision is null)
     or coalesce(p_expected_revision, 1) < 1 then
    return query select 'INVALID_INPUT', null::uuid, null::uuid, p_request_id, null::integer;
    return;
  end if;
  if p_engine is distinct from 'fixture' or p_model_id is distinct from 'fixture-draft-v1'
     or p_prompt_version is distinct from 'draft-v1' then
    return query select 'AI_DISABLED', null::uuid, null::uuid, p_request_id, null::integer;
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
  v_operation := case when p_parent_id is null then 'generate' else 'regenerate' end;

  with expired as (
    update public.ai_executions as execution
    set status = 'expired', finished_at = v_now, error_code = 'AI_FAILED',
        latency_ms = (extract(epoch from (lease_expires_at - started_at)) * 1000)::integer
    where execution.owner_id = p_owner_id and execution.status = 'reserved' and execution.lease_expires_at <= v_now
    returning execution.id, execution.request_id, execution.operation, execution.operation_key, execution.input_hash
  )
  insert into public.audit_events (owner_id, request_id, action, entity_kind, entity_id, to_state, reason_code, operation_key, input_hash)
  select p_owner_id, expired.request_id,
    case when expired.operation = 'regenerate' then 'draft.regeneration_failed' else 'draft.generation_failed' end,
    'ai_execution', expired.id,
    'expired', 'AI_FAILED', expired.operation_key, expired.input_hash
  from expired;

  select * into v_attempt from public.ai_executions as execution
  where execution.owner_id = p_owner_id and execution.operation = v_operation
    and execution.operation_key = p_operation_key and execution.attempt = 1;
  if found then
    if v_attempt.input_hash is distinct from p_input_hash then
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

  if not public.can_write_generated_draft(
    p_owner_id, p_conversation_id, p_source_version, p_assessment_id, p_parent_id, p_expected_revision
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
    owner_id, run_id, conversation_id, assessment_id, source_version, parent_id, expected_revision,
    operation, operation_key, request_id, input_hash, engine, model_id, prompt_version, started_at, lease_expires_at
  ) values (
    p_owner_id, p_run_id, p_conversation_id, p_assessment_id, p_source_version, p_parent_id, p_expected_revision,
    v_operation, p_operation_key, p_request_id, p_input_hash, p_engine, p_model_id, p_prompt_version,
    v_now, v_now + interval '12 seconds'
  ) returning id into v_execution_id;
  return query select 'reserved', v_execution_id, null::uuid, p_request_id, null::integer;
end;
$$;

revoke all on function public.reserve_draft_generation(
  uuid, uuid, uuid, uuid, integer, uuid, uuid, text, text, text, text, uuid, integer
) from public, anon, authenticated, service_role;
grant execute on function public.reserve_draft_generation(
  uuid, uuid, uuid, uuid, integer, uuid, uuid, text, text, text, text, uuid, integer
) to service_role;

-- A revision takes its engine from the reserved attempt, never from a caller.
create or replace function public.finish_draft_generation(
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
  if v_attempt.detached_at is not null then
    return query select 'STALE_SOURCE', null::uuid, v_attempt.request_id;
    return;
  elsif v_attempt.status = 'succeeded' then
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
  elsif not public.can_write_generated_draft(
    p_owner_id, v_attempt.conversation_id, v_attempt.source_version, v_attempt.assessment_id,
    v_attempt.parent_id, v_attempt.expected_revision
  ) then
    v_code := 'CONFLICT';
    v_status := 'failed';
  else
    select coalesce(max(revision), 0) + 1 into v_revision from public.response_drafts
    where owner_id = p_owner_id and conversation_id = v_attempt.conversation_id;
    if v_attempt.parent_id is not null then
      update public.response_drafts as parent
      set state = 'superseded', state_changed_at = v_now
      where parent.owner_id = p_owner_id and parent.id = v_attempt.parent_id;
    end if;
    insert into public.response_drafts (
      owner_id, conversation_id, assessment_id, source_version, revision, parent_id, origin, engine,
      body, ai_execution_id, created_at, state_changed_at
    ) values (
      p_owner_id, v_attempt.conversation_id, v_attempt.assessment_id, v_attempt.source_version,
      v_revision, v_attempt.parent_id, case when v_attempt.operation = 'regenerate' then 'regenerated' else 'generated' end,
      v_attempt.engine, p_body, v_attempt.id, v_now, v_now
    ) returning id into v_draft_id;
    v_status := 'succeeded';
  end if;

  update public.ai_executions as execution
  set status = v_status, finished_at = v_now, error_code = v_code, result_id = v_draft_id,
      latency_ms = greatest(0, extract(epoch from (least(v_now, v_attempt.lease_expires_at) - v_attempt.started_at)) * 1000)::integer
  where execution.id = v_attempt.id and execution.owner_id = p_owner_id;

  insert into public.audit_events (
    owner_id, request_id, action, entity_kind, entity_id, from_state, to_state, reason_code, operation_key, input_hash
  ) values (
    p_owner_id, v_attempt.request_id,
    case when v_attempt.operation = 'regenerate'
      then case when v_code is null then 'draft.regenerated' else 'draft.regeneration_failed' end
      else case when v_code is null then 'draft.generated' else 'draft.generation_failed' end
    end,
    case when v_code is null then 'response_draft' else 'ai_execution' end,
    coalesce(v_draft_id, v_attempt.id),
    case when v_code is null and v_attempt.operation = 'regenerate' then 'pending' end,
    case when v_code is null then 'pending' else v_status end,
    v_code, v_attempt.operation_key, v_attempt.input_hash
  );

  return query select coalesce(v_code, 'recorded'), v_draft_id, v_attempt.request_id;
end;
$$;

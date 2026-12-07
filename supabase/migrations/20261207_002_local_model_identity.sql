-- P2-04 local-model pilot (D-32). The owner approved exactly one model
-- identity for synthetic inference: IBM Granite 4.2 3B, Q4_K_M, served by a
-- pinned llama.cpp runtime on loopback, under prompt `draft-v1`. Attempts and
-- generated revisions may now record that identity or the fixture, and the
-- reservation refuses every other identity before any lock or write. Spend
-- stays at zero, and rate limits, the twelve-second lease, replay, retention
-- and evidence references are unchanged. Existing rows already satisfy the
-- narrower checks they replace, so nothing is rewritten.
alter table public.ai_executions
  drop constraint ai_executions_engine_check,
  drop constraint ai_executions_model_id_check,
  add constraint ai_executions_identity_check check (
    (engine = 'fixture' and model_id = 'fixture-draft-v1')
    or (engine = 'model' and model_id = 'granite-4.2-3b-q4-k-m')
  );

alter table public.response_drafts
  drop constraint response_drafts_engine_check,
  add constraint response_drafts_engine_check check (
    (origin = 'operator_edit' and engine is null)
    or (origin <> 'operator_edit' and engine is not null and engine in ('fixture', 'model'))
  );

-- Only the identity condition differs from `20261206_004_engine_provenance.sql`.
create or replace function public.reserve_draft_generation(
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
  if not (
       (p_engine, p_model_id) is not distinct from ('fixture', 'fixture-draft-v1')
       or (p_engine, p_model_id) is not distinct from ('model', 'granite-4.2-3b-q4-k-m')
     ) or p_prompt_version is distinct from 'draft-v1' then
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

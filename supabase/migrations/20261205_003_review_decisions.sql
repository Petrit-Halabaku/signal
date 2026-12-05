alter table public.response_drafts
  add column parent_id uuid,
  add constraint response_drafts_parent_fkey foreign key (owner_id, parent_id)
    references public.response_drafts (owner_id, id) on delete set null (parent_id),
  add constraint response_drafts_generated_has_no_parent check (origin <> 'generated' or parent_id is null),
  drop constraint response_drafts_origin_check,
  drop constraint response_drafts_check,
  add constraint response_drafts_origin_check check (origin in ('generated', 'regenerated', 'operator_edit')),
  add constraint response_drafts_state_body_check check (
    case state
      when 'pending' then body is not null and char_length(body) between 40 and 600
      when 'withdrawn' then body is null
      when 'superseded' then body is null or char_length(body) between 40 and 600
      when 'approved' then body is null or char_length(body) between 40 and 600
      when 'rejected' then body is null or char_length(body) between 40 and 600
      else false
    end
  );

create index response_drafts_parent on public.response_drafts (owner_id, parent_id);
create unique index response_drafts_one_decided_version
  on public.response_drafts (owner_id, conversation_id, source_version) where state in ('approved', 'rejected');

alter table public.ai_executions
  add column parent_id uuid,
  add column expected_revision integer,
  add constraint ai_executions_parent_fkey foreign key (owner_id, parent_id)
    references public.response_drafts (owner_id, id) on delete cascade,
  drop constraint ai_executions_operation_check,
  add constraint ai_executions_operation_check check (
    (operation = 'generate' and parent_id is null and expected_revision is null)
    or (operation = 'regenerate' and parent_id is not null and expected_revision is not null and expected_revision > 0)
  );

create index ai_executions_parent on public.ai_executions (owner_id, parent_id);

create table public.review_decisions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  draft_id uuid not null,
  outcome text not null,
  reason_code text,
  review_attested boolean not null,
  created_at timestamptz not null default now(),
  unique (owner_id, draft_id),
  constraint review_decisions_draft_fkey foreign key (owner_id, draft_id)
    references public.response_drafts (owner_id, id) on delete cascade,
  check (
    (outcome = 'approved' and review_attested and reason_code is null)
    or (outcome = 'rejected' and not review_attested and reason_code is not null
      and reason_code in ('inaccurate', 'unsafe', 'irrelevant', 'other'))
  )
);

alter table public.review_decisions enable row level security;
revoke all on public.review_decisions from public, anon, authenticated, service_role;
grant select (id, owner_id, draft_id, outcome, reason_code, created_at) on public.review_decisions to authenticated;
grant select, insert on public.review_decisions to service_role;
grant select (parent_id) on public.response_drafts to authenticated;
grant select (created_at) on public.run_results to authenticated;
grant select (request_id) on public.audit_events to service_role;

drop policy response_drafts_read_owned_current on public.response_drafts;
create policy response_drafts_read_owned on public.response_drafts
  for select to authenticated
  using (
    owner_id = (select auth.uid()) and (
      (body is null and exists (
        select 1 from public.conversations as source
        where source.owner_id = response_drafts.owner_id and source.id = response_drafts.conversation_id
          and source.expires_at > now()
      )) or (body is not null and exists (
        select 1 from public.assessments as assessment
        where assessment.owner_id = response_drafts.owner_id and assessment.id = response_drafts.assessment_id
          and assessment.conversation_id = response_drafts.conversation_id and assessment.source_version = response_drafts.source_version
          and assessment.policy_version = 'eligibility-v1' and assessment.eligibility = 'eligible'
          and jsonb_array_length(assessment.evidence) > 0
      ))
    )
  );

create policy review_decisions_read_owned on public.review_decisions
  for select to authenticated
  using (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.response_drafts as draft
      where draft.owner_id = review_decisions.owner_id and draft.id = review_decisions.draft_id
    )
  );

alter table public.audit_events
  drop constraint audit_events_action_check,
  drop constraint audit_events_entity_kind_check,
  drop constraint audit_events_from_state_check,
  drop constraint audit_events_to_state_check,
  drop constraint audit_events_reason_code_check,
  add constraint audit_events_action_check check (action in (
    'discovery.started', 'discovery.finished', 'assessment.recorded', 'draft.generated', 'draft.generation_failed',
    'draft.edited', 'draft.regenerated', 'draft.regeneration_failed', 'draft.decided'
  )),
  add constraint audit_events_entity_kind_check check (entity_kind in (
    'discovery_run', 'assessment', 'response_draft', 'ai_execution', 'review_decision'
  )),
  add constraint audit_events_from_state_check check (from_state in ('running', 'pending')),
  add constraint audit_events_to_state_check check (to_state in (
    'running', 'succeeded', 'partial', 'failed', 'expired', 'eligible', 'view_only', 'excluded',
    'pending', 'approved', 'rejected'
  )),
  add constraint audit_events_reason_code_check check (reason_code in (
    'PROVIDER_AUTH', 'PROVIDER_FAILED', 'PROVIDER_TIMEOUT', 'PROVIDER_RATE_LIMITED', 'RUN_EXPIRED',
    'explicit_request', 'education_only', 'life_event_only', 'irrelevant', 'ambiguous', 'insufficient_context',
    'unsupported_language', 'missing_attribution', 'vulnerable_context', 'minor_context', 'unsafe_input',
    'source_unavailable', 'policy_uncertain', 'AI_FAILED', 'INVALID_OUTPUT', 'UNSAFE_DRAFT',
    'STALE_SOURCE', 'NOT_FOUND', 'INELIGIBLE', 'CONFLICT', 'inaccurate', 'unsafe', 'irrelevant', 'other'
  ));

create or replace function public.withdraw_stale_drafts()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.response_drafts
  set state = case when state = 'pending' then 'withdrawn' else state end,
      body = null,
      state_changed_at = case when state = 'pending' then clock_timestamp() else state_changed_at end
  where owner_id = new.owner_id and conversation_id = new.id and body is not null
    and (source_version <> new.source_version or new.availability <> 'available' or new.expires_at <= clock_timestamp());
  return new;
end;
$$;

-- Both callers already hold the owner and source locks before checking the draft slot.
create function public.can_write_generated_draft(
  p_owner_id uuid, p_conversation_id uuid, p_source_version integer, p_assessment_id uuid,
  p_parent_id uuid, p_expected_revision integer
)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select case when p_parent_id is null then not exists (
    select 1 from public.response_drafts as draft
    where draft.owner_id = p_owner_id and draft.conversation_id = p_conversation_id
      and (draft.state = 'pending' or (draft.source_version = p_source_version and draft.state in ('approved', 'rejected')))
  ) else exists (
    select 1 from public.response_drafts as draft
    where draft.owner_id = p_owner_id and draft.conversation_id = p_conversation_id and draft.source_version = p_source_version
      and draft.assessment_id = p_assessment_id and draft.id = p_parent_id
      and draft.revision = p_expected_revision and draft.state = 'pending'
      and draft.validation_version = 'draft-policy-v1' and draft.body is not null
  ) end;
$$;

create function public.record_draft_review(
  p_owner_id uuid, p_draft_id uuid, p_expected_revision integer,
  p_operation_key uuid, p_request_id uuid, p_input_hash text, p_action text,
  p_body text default null, p_review_attested boolean default false, p_reason_code text default null
)
returns table (outcome text, draft_id uuid, decision_id uuid, request_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_event text;
  v_state text;
  v_receipt record;
  v_current public.response_drafts%rowtype;
  v_source public.conversations%rowtype;
  v_draft_id uuid;
  v_decision_id uuid;
begin
  if p_owner_id is null or p_draft_id is null or p_expected_revision is null or p_expected_revision < 1
     or p_operation_key is null or p_request_id is null or coalesce(p_input_hash, '') !~ '^[0-9a-f]{64}$'
     or not (case p_action
       when 'edit' then p_body is not null and char_length(p_body) between 40 and 600
         and p_review_attested is false and p_reason_code is null
       when 'approve' then p_body is null and p_review_attested is true and p_reason_code is null
       when 'reject' then p_body is null and p_review_attested is false and p_reason_code is not null
         and p_reason_code in ('inaccurate', 'unsafe', 'irrelevant', 'other')
       else false end) then
    return query select 'INVALID_INPUT', null::uuid, null::uuid, p_request_id;
    return;
  end if;
  v_event := case when p_action = 'edit' then 'draft.edited' else 'draft.decided' end;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 27809));

  select audit.entity_id, audit.input_hash, audit.request_id, audit.expires_at into v_receipt
  from public.audit_events as audit
  where audit.owner_id = p_owner_id and audit.action = v_event and audit.operation_key = p_operation_key;
  if found then
    if v_receipt.input_hash <> p_input_hash or v_receipt.expires_at <= clock_timestamp() then
      return query select 'CONFLICT', null::uuid, null::uuid, p_request_id;
    elsif p_action = 'edit' then
      return query select 'recorded', v_receipt.entity_id, null::uuid, v_receipt.request_id;
    else
      select decision.draft_id into v_draft_id from public.review_decisions as decision
      where decision.owner_id = p_owner_id and decision.id = v_receipt.entity_id and decision.draft_id = p_draft_id;
      if found then
        return query select 'recorded', v_draft_id, v_receipt.entity_id, v_receipt.request_id;
      else
        return query select 'NOT_FOUND', null::uuid, null::uuid, p_request_id;
      end if;
    end if;
    return;
  end if;

  select * into v_current from public.response_drafts as draft
  where draft.owner_id = p_owner_id and draft.id = p_draft_id;
  if not found then
    return query select 'NOT_FOUND', null::uuid, null::uuid, p_request_id;
    return;
  end if;

  select * into v_source from public.conversations as source
  where source.owner_id = p_owner_id and source.id = v_current.conversation_id for update;
  v_now := clock_timestamp();
  if not found or v_source.availability <> 'available' or v_source.source_version <> v_current.source_version
     or v_source.expires_at <= v_now or v_current.state = 'withdrawn' then
    return query select 'STALE_SOURCE', null::uuid, null::uuid, p_request_id;
    return;
  end if;
  if not exists (
    select 1 from public.assessments as assessment
    where assessment.owner_id = p_owner_id and assessment.id = v_current.assessment_id
      and assessment.conversation_id = v_current.conversation_id and assessment.source_version = v_current.source_version
      and assessment.policy_version = 'eligibility-v1' and assessment.eligibility = 'eligible'
      and jsonb_array_length(assessment.evidence) > 0
  ) then
    return query select 'INELIGIBLE', null::uuid, null::uuid, p_request_id;
    return;
  end if;

  v_state := case p_action when 'edit' then 'superseded' when 'approve' then 'approved' else 'rejected' end;
  update public.response_drafts as draft
  set state = v_state, state_changed_at = v_now
  where draft.owner_id = p_owner_id and draft.id = p_draft_id and draft.revision = p_expected_revision
    and draft.state = 'pending' and draft.validation_version = 'draft-policy-v1' and draft.body is not null;
  if not found then
    return query select 'CONFLICT', null::uuid, null::uuid, p_request_id;
    return;
  end if;

  if p_action = 'edit' then
    insert into public.response_drafts (
      owner_id, conversation_id, assessment_id, source_version, revision, parent_id, origin, body, created_at, state_changed_at
    ) values (
      p_owner_id, v_current.conversation_id, v_current.assessment_id, v_current.source_version,
      v_current.revision + 1, v_current.id, 'operator_edit', p_body, v_now, v_now
    ) returning id into v_draft_id;
  else
    v_draft_id := v_current.id;
    insert into public.review_decisions (owner_id, draft_id, outcome, reason_code, review_attested, created_at)
    values (p_owner_id, v_draft_id, v_state, p_reason_code, p_review_attested, v_now)
    returning id into v_decision_id;
  end if;

  insert into public.audit_events (
    owner_id, request_id, action, entity_kind, entity_id, from_state, to_state, reason_code, operation_key, input_hash
  ) values (
    p_owner_id, p_request_id, v_event, case when p_action = 'edit' then 'response_draft' else 'review_decision' end,
    coalesce(v_decision_id, v_draft_id), 'pending', case when p_action = 'edit' then 'pending' else v_state end,
    p_reason_code, p_operation_key, p_input_hash
  );
  return query select 'recorded', v_draft_id, v_decision_id, p_request_id;
end;
$$;

drop function public.reserve_draft_generation(uuid, uuid, uuid, uuid, integer, uuid, uuid, text);

create function public.reserve_draft_generation(
  p_owner_id uuid, p_run_id uuid, p_conversation_id uuid, p_assessment_id uuid, p_source_version integer,
  p_operation_key uuid, p_request_id uuid, p_input_hash text,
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
    operation, operation_key, request_id, input_hash, started_at, lease_expires_at
  ) values (
    p_owner_id, p_run_id, p_conversation_id, p_assessment_id, p_source_version, p_parent_id, p_expected_revision,
    v_operation, p_operation_key, p_request_id, p_input_hash, v_now, v_now + interval '12 seconds'
  ) returning id into v_execution_id;
  return query select 'reserved', v_execution_id, null::uuid, p_request_id, null::integer;
end;
$$;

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
      owner_id, conversation_id, assessment_id, source_version, revision, parent_id, origin, body, ai_execution_id, created_at, state_changed_at
    ) values (
      p_owner_id, v_attempt.conversation_id, v_attempt.assessment_id, v_attempt.source_version,
      v_revision, v_attempt.parent_id, case when v_attempt.operation = 'regenerate' then 'regenerated' else 'generated' end,
      p_body, v_attempt.id, v_now, v_now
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

revoke all on function public.record_draft_review(uuid, uuid, integer, uuid, uuid, text, text, text, boolean, text),
  public.can_write_generated_draft(uuid, uuid, integer, uuid, uuid, integer),
  public.reserve_draft_generation(uuid, uuid, uuid, uuid, integer, uuid, uuid, text, uuid, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.record_draft_review(uuid, uuid, integer, uuid, uuid, text, text, text, boolean, text),
  public.can_write_generated_draft(uuid, uuid, integer, uuid, uuid, integer),
  public.reserve_draft_generation(uuid, uuid, uuid, uuid, integer, uuid, uuid, text, uuid, integer)
  to service_role;

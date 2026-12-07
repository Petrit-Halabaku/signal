-- L6 evidence grounding. Each generated or regenerated revision records which
-- verified evidence its output cited, as positions in its assessment's
-- evidence list. That list holds at most three ranges, is immutable for its
-- source version and is scrubbed when the source changes, so approval can
-- resolve the references against the current source and refuse them once the
-- evidence is gone. The references hold no source text or personal data.
--
-- Revisions saved before this migration keep null references: nothing is
-- inferred or backfilled. Operator edits never carry references. A model
-- revision must carry them, although the reservation still refuses every
-- non-fixture identity.
alter table public.response_drafts add column evidence_refs smallint[];

alter table public.response_drafts
  add constraint response_drafts_evidence_refs_check check (
    evidence_refs is null
    or (
      array_ndims(evidence_refs) = 1
      and array_lower(evidence_refs, 1) = 1
      and cardinality(evidence_refs) between 1 and 3
      and array_position(evidence_refs, null) is null
      and 0 <= all (evidence_refs)
      and 2 >= all (evidence_refs)
      and (cardinality(evidence_refs) < 2 or evidence_refs[1] <> evidence_refs[2])
      and (
        cardinality(evidence_refs) < 3
        or (evidence_refs[3] <> evidence_refs[1] and evidence_refs[3] <> evidence_refs[2])
      )
    )
  ),
  add constraint response_drafts_evidence_provenance_check check (
    (origin <> 'operator_edit' or evidence_refs is null)
    and (engine is distinct from 'model' or evidence_refs is not null)
  );

grant select (evidence_refs) on public.response_drafts to authenticated;

-- Completion now takes the cited positions with the validated wording. The
-- shape is checked before the lock. After the subject gate, each position
-- must exist in the reserved attempt's assessment; otherwise the attempt
-- fails as INVALID_OUTPUT and no revision is written.
drop function public.finish_draft_generation(uuid, uuid, text, text);

create function public.finish_draft_generation(
  p_owner_id uuid, p_execution_id uuid, p_body text default null, p_error_code text default null,
  p_evidence_refs smallint[] default null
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
  v_ranges integer;
begin
  if p_owner_id is null or p_execution_id is null or (p_body is null) = (p_error_code is null)
     or (p_body is not null and char_length(p_body) not between 40 and 600)
     or (p_error_code is not null and p_error_code not in ('AI_FAILED', 'INVALID_OUTPUT', 'UNSAFE_DRAFT'))
     or (p_body is null) <> (p_evidence_refs is null)
     or (
       p_evidence_refs is not null
       and not coalesce(
         array_ndims(p_evidence_refs) = 1
         and cardinality(p_evidence_refs) between 1 and 3
         and array_position(p_evidence_refs, null) is null
         and 0 <= all (p_evidence_refs)
         and 2 >= all (p_evidence_refs)
         and (select count(distinct ref) from unnest(p_evidence_refs) as ref) = cardinality(p_evidence_refs),
         false
       )
     ) then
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
  if p_evidence_refs is not null then
    select jsonb_array_length(assessment.evidence) into v_ranges
    from public.assessments as assessment
    where assessment.owner_id = p_owner_id and assessment.id = v_attempt.assessment_id;
  end if;
  if v_attempt.lease_expires_at <= v_now then
    v_code := 'AI_FAILED';
    v_status := 'expired';
  elsif v_gate <> 'ready' then
    v_code := v_gate;
    v_status := 'failed';
  elsif p_error_code is not null then
    v_code := p_error_code;
    v_status := 'failed';
  elsif v_ranges is null
        or exists (select 1 from unnest(p_evidence_refs) as ref where ref >= v_ranges) then
    v_code := 'INVALID_OUTPUT';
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
      evidence_refs, body, ai_execution_id, created_at, state_changed_at
    ) values (
      p_owner_id, v_attempt.conversation_id, v_attempt.assessment_id, v_attempt.source_version,
      v_revision, v_attempt.parent_id, case when v_attempt.operation = 'regenerate' then 'regenerated' else 'generated' end,
      v_attempt.engine, p_evidence_refs, p_body, v_attempt.id, v_now, v_now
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

revoke all on function public.finish_draft_generation(uuid, uuid, text, text, smallint[])
  from public, anon, authenticated, service_role;
grant execute on function public.finish_draft_generation(uuid, uuid, text, text, smallint[])
  to service_role;

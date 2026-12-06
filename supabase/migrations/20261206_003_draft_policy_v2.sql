-- draft-policy-v2 strengthens the server-side wording checks applied to
-- generated, regenerated and edited revisions and to approval. The database
-- cannot evaluate wording. It records which policy version saved each new
-- revision and which version the server applied to each new approval.
-- Historical v1 revisions and earlier decisions keep their original metadata.

alter table public.response_drafts
  drop constraint response_drafts_validation_version_check,
  add constraint response_drafts_validation_version_check
    check (validation_version in ('draft-policy-v1', 'draft-policy-v2')),
  alter column validation_version set default 'draft-policy-v2';

create function public.require_current_draft_policy()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.validation_version is distinct from 'draft-policy-v2' then
    raise exception 'New draft revisions require the current draft policy' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.require_current_draft_policy() from public, anon, authenticated, service_role;
create trigger require_current_draft_policy before insert on public.response_drafts
for each row execute function public.require_current_draft_policy();

-- Earlier decisions have no recorded wording policy. Rejections do not
-- certify wording, so only approvals record the version applied.
alter table public.review_decisions
  add column validation_version text,
  add constraint review_decisions_validation_version_check check (
    validation_version is null or (outcome = 'approved' and validation_version = 'draft-policy-v2')
  );

create function public.require_approval_policy()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.outcome = 'approved' and new.validation_version is distinct from 'draft-policy-v2' then
    raise exception 'New approvals require the current draft policy' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.require_approval_policy() from public, anon, authenticated, service_role;
create trigger require_approval_policy before insert on public.review_decisions
for each row execute function public.require_approval_policy();

grant select (validation_version) on public.review_decisions to authenticated;

-- A v1 parent stays replaceable. Its replacement is saved under v2.
create or replace function public.can_write_generated_draft(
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
      and draft.validation_version in ('draft-policy-v1', 'draft-policy-v2') and draft.body is not null
  ) end;
$$;

-- A v1 pending revision can still be edited or rejected. The server applies
-- draft-policy-v2 to its saved wording before an approval reaches this function.
create or replace function public.record_draft_review(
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
    and draft.state = 'pending' and draft.validation_version in ('draft-policy-v1', 'draft-policy-v2')
    and draft.body is not null;
  if not found then
    return query select 'CONFLICT', null::uuid, null::uuid, p_request_id;
    return;
  end if;

  if p_action = 'edit' then
    insert into public.response_drafts (
      owner_id, conversation_id, assessment_id, source_version, revision, parent_id, origin, body,
      validation_version, created_at, state_changed_at
    ) values (
      p_owner_id, v_current.conversation_id, v_current.assessment_id, v_current.source_version,
      v_current.revision + 1, v_current.id, 'operator_edit', p_body, 'draft-policy-v2', v_now, v_now
    ) returning id into v_draft_id;
  else
    v_draft_id := v_current.id;
    insert into public.review_decisions (
      owner_id, draft_id, outcome, reason_code, review_attested, validation_version, created_at
    ) values (
      p_owner_id, v_draft_id, v_state, p_reason_code, p_review_attested,
      case when v_state = 'approved' then 'draft-policy-v2' end, v_now
    )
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

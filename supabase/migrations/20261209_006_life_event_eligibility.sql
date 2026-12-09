-- D-47: eligibility-v2. A first-person life event is eligible with the
-- reason `life_event_signal` and the intent `life_event`, beside a direct
-- life-insurance question. Life-event drafts use the prompt `opener-v1`;
-- question drafts keep `draft-v1`. Rows written under eligibility-v1 stay
-- as they are; the app reads only the current policy.

-- 1. Assessments: the new reason code, and the eligible rule for each kind.
do $$
declare
  v_name text;
begin
  for v_name in
    select conname from pg_catalog.pg_constraint
    where conrelid = 'public.assessments'::regclass and contype = 'c'
      and (pg_catalog.pg_get_constraintdef(oid) like '%reason_codes <@%'
        or pg_catalog.pg_get_constraintdef(oid) like '%CASE eligibility%')
  loop
    execute pg_catalog.format('alter table public.assessments drop constraint %I', v_name);
  end loop;
end;
$$;

alter table public.assessments
  add constraint assessments_reason_codes_check check (
    cardinality(reason_codes) between 1 and 5
    and array_position(reason_codes, null) is null
    and reason_codes <@ array[
      'explicit_request', 'life_event_signal', 'education_only', 'life_event_only', 'irrelevant',
      'ambiguous', 'insufficient_context', 'unsupported_language', 'missing_attribution',
      'vulnerable_context', 'minor_context', 'unsafe_input', 'source_unavailable', 'policy_uncertain',
      'model_declined'
    ]
  ),
  add constraint assessments_check check (
    case eligibility
      when 'eligible' then relevance = 'relevant' and (
        (intent = 'explicit_question' and reason_codes = array['explicit_request'])
        or (intent = 'life_event' and reason_codes = array['life_event_signal'])
      )
      when 'excluded' then reason_codes && array[
        'missing_attribution', 'vulnerable_context', 'minor_context', 'unsafe_input', 'source_unavailable'
      ]
      when 'view_only' then not reason_codes && array[
        'explicit_request', 'life_event_signal', 'missing_attribution', 'vulnerable_context',
        'minor_context', 'unsafe_input', 'source_unavailable'
      ]
      else false
    end
  );

alter table public.audit_events
  drop constraint audit_events_reason_code_check,
  add constraint audit_events_reason_code_check check (reason_code in (
    'PROVIDER_AUTH', 'PROVIDER_FAILED', 'PROVIDER_TIMEOUT', 'PROVIDER_RATE_LIMITED', 'RUN_EXPIRED',
    'explicit_request', 'education_only', 'life_event_only', 'irrelevant', 'ambiguous', 'insufficient_context',
    'unsupported_language', 'missing_attribution', 'vulnerable_context', 'minor_context', 'unsafe_input',
    'source_unavailable', 'policy_uncertain', 'AI_FAILED', 'INVALID_OUTPUT', 'UNSAFE_DRAFT',
    'STALE_SOURCE', 'NOT_FOUND', 'INELIGIBLE', 'CONFLICT', 'inaccurate', 'unsafe', 'irrelevant', 'other',
    'model_declined', 'life_event_signal'
  ));

-- 2. Draft attempts: the new policy and prompt versions. Earlier rows keep
-- the values they were written with.
alter table public.ai_executions
  drop constraint ai_executions_policy_version_check,
  drop constraint ai_executions_prompt_version_check,
  add constraint ai_executions_policy_version_check
    check (policy_version in ('eligibility-v1', 'eligibility-v2')),
  add constraint ai_executions_prompt_version_check
    check (prompt_version in ('draft-v1', 'opener-v1')),
  alter column policy_version set default 'eligibility-v2';

-- 3. Functions: change only the version checks named below. Each function's
-- current definition is read from the catalog, the one expected text is
-- replaced, and the migration fails unless that text occurs exactly once.
create function pg_temp.replace_once(p_function regprocedure, p_from text, p_to text)
returns void
language plpgsql
as $$
declare
  v_definition text := pg_catalog.pg_get_functiondef(p_function);
  v_count integer;
begin
  v_count := (pg_catalog.length(v_definition)
    - pg_catalog.length(pg_catalog.replace(v_definition, p_from, '')))
    / pg_catalog.length(p_from);
  if v_count <> 1 then
    raise exception '% contains % copies of the text to replace, expected 1', p_function, v_count;
  end if;
  execute pg_catalog.replace(v_definition, p_from, p_to);
end;
$$;

select pg_temp.replace_once(
  'public.record_assessment(uuid,uuid,uuid,integer,text,uuid,uuid,text,text,text,text,text,text[],jsonb)',
  $q$p_policy_version is distinct from 'eligibility-v1'$q$,
  $q$p_policy_version is distinct from 'eligibility-v2'$q$
);
select pg_temp.replace_once(
  'public.check_draft_subject(uuid,uuid,uuid,uuid,integer)',
  $q$assessment.policy_version = 'eligibility-v1'$q$,
  $q$assessment.policy_version = 'eligibility-v2'$q$
);
select pg_temp.replace_once(
  'public.record_draft_review(uuid,uuid,integer,uuid,uuid,text,text,text,boolean,text)',
  $q$assessment.policy_version = 'eligibility-v1'$q$,
  $q$assessment.policy_version = 'eligibility-v2'$q$
);
select pg_temp.replace_once(
  'public.reserve_draft_generation(uuid,uuid,uuid,uuid,integer,uuid,uuid,text,text,text,text,uuid,integer)',
  $q$p_prompt_version is distinct from 'draft-v1'$q$,
  $q$not coalesce(p_prompt_version in ('draft-v1', 'opener-v1'), false)$q$
);

-- 4. Row access: a saved draft stays readable by its owner when its
-- assessment was eligible under either policy version, so drafts written
-- before this migration keep their history. Approval still needs the current
-- policy (check_draft_subject and record_draft_review above).
drop policy response_drafts_read_owned on public.response_drafts;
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
          and assessment.policy_version in ('eligibility-v1', 'eligibility-v2') and assessment.eligibility = 'eligible'
          and jsonb_array_length(assessment.evidence) > 0
      ))
    )
  );

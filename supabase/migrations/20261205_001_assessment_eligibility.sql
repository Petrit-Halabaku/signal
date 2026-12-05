create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null,
  source_version integer not null check (source_version > 0),
  policy_version text not null check (policy_version ~ '^eligibility-v[1-9][0-9]*$'),
  engine text not null check (engine in ('rules', 'fixture')),
  relevance text not null check (relevance in ('relevant', 'unrelated', 'uncertain')),
  intent text not null check (intent in ('explicit_question', 'education', 'life_event', 'ambiguous', 'unrelated')),
  eligibility text not null check (eligibility in ('eligible', 'view_only', 'excluded')),
  reason_codes text[] not null,
  evidence jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique (owner_id, id),
  unique (owner_id, id, conversation_id, source_version),
  unique (owner_id, conversation_id, source_version, policy_version),
  constraint assessments_conversation_fkey foreign key (owner_id, conversation_id)
    references public.conversations (owner_id, id) on delete cascade,
  check (
    cardinality(reason_codes) between 1 and 5
    and array_position(reason_codes, null) is null
    and reason_codes <@ array[
      'explicit_request', 'education_only', 'life_event_only', 'irrelevant', 'ambiguous',
      'insufficient_context', 'unsupported_language', 'missing_attribution', 'vulnerable_context',
      'minor_context', 'unsafe_input', 'source_unavailable', 'policy_uncertain'
    ]
  ),
  check (
    case when jsonb_typeof(evidence) = 'array' then jsonb_array_length(evidence) <= 3
         else false end
  ),
  check (
    case eligibility
      when 'eligible' then relevance = 'relevant' and intent = 'explicit_question'
        and reason_codes = array['explicit_request']
      when 'excluded' then reason_codes && array['missing_attribution', 'vulnerable_context', 'minor_context', 'unsafe_input', 'source_unavailable']
      when 'view_only' then not reason_codes && array['explicit_request', 'missing_attribution', 'vulnerable_context', 'minor_context', 'unsafe_input', 'source_unavailable']
      else false
    end
  )
);

alter table public.assessments enable row level security;

revoke all on public.assessments from public, anon, authenticated, service_role;
grant select (
  id, owner_id, conversation_id, source_version, policy_version, engine,
  relevance, intent, eligibility, reason_codes, evidence
) on public.assessments to authenticated;
grant select, insert on public.assessments to service_role;
grant update (evidence) on public.assessments to service_role;
grant select (language) on public.conversations to authenticated;
grant select (owner_id, run_id, conversation_id) on public.run_results to service_role;
grant select (owner_id, action, entity_id, operation_key, input_hash, expires_at)
  on public.audit_events to service_role;

create policy assessments_read_owned_current on public.assessments
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.conversations as source
      where source.owner_id = assessments.owner_id and source.id = assessments.conversation_id
        and source.source_version = assessments.source_version
        and source.body is not null and source.expires_at > now()
    )
  );

alter table public.audit_events
  drop constraint audit_events_action_check,
  drop constraint audit_events_entity_kind_check,
  drop constraint audit_events_to_state_check,
  drop constraint audit_events_reason_code_check,
  add constraint audit_events_action_check check (action in ('discovery.started', 'discovery.finished', 'assessment.recorded')),
  add constraint audit_events_entity_kind_check check (entity_kind in ('discovery_run', 'assessment')),
  add constraint audit_events_to_state_check check (to_state in ('running', 'succeeded', 'partial', 'failed', 'expired', 'eligible', 'view_only', 'excluded')),
  add constraint audit_events_reason_code_check check (reason_code in (
    'PROVIDER_AUTH', 'PROVIDER_FAILED', 'PROVIDER_TIMEOUT', 'PROVIDER_RATE_LIMITED', 'RUN_EXPIRED',
    'explicit_request', 'education_only', 'life_event_only', 'irrelevant', 'ambiguous',
    'insufficient_context', 'unsupported_language', 'missing_attribution', 'vulnerable_context',
    'minor_context', 'unsafe_input', 'source_unavailable', 'policy_uncertain'
  ));

create function public.scrub_stale_assessment_evidence()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.assessments
  set evidence = '[]'
  where owner_id = new.owner_id and conversation_id = new.id and evidence <> '[]'
    and (source_version <> new.source_version or new.availability = 'withheld');
  return new;
end;
$$;

revoke all on function public.scrub_stale_assessment_evidence() from public, anon, authenticated, service_role;
grant execute on function public.scrub_stale_assessment_evidence() to service_role;

create trigger conversations_scrub_stale_assessment_evidence
after update of source_version, availability on public.conversations
for each row
when (old.source_version is distinct from new.source_version or old.availability is distinct from new.availability)
execute function public.scrub_stale_assessment_evidence();

create function public.record_assessment(
  p_owner_id uuid,
  p_run_id uuid,
  p_conversation_id uuid,
  p_source_version integer,
  p_policy_version text,
  p_operation_key uuid,
  p_request_id uuid,
  p_input_hash text,
  p_engine text,
  p_relevance text,
  p_intent text,
  p_eligibility text,
  p_reason_codes text[],
  p_evidence jsonb
)
returns table (outcome text, assessment_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_source public.conversations%rowtype;
  v_receipt_id uuid;
  v_receipt_hash text;
  v_receipt_expiry timestamptz;
  v_assessment public.assessments%rowtype;
  v_range jsonb;
  v_body_units integer;
begin
  if p_owner_id is null or p_run_id is null or p_conversation_id is null
     or p_source_version is null or p_source_version < 1
     or p_operation_key is null or p_request_id is null
     or coalesce(p_input_hash, '') !~ '^[0-9a-f]{64}$'
     or p_policy_version is distinct from 'eligibility-v1' then
    return query select 'INVALID_INPUT', null::uuid;
    return;
  end if;

  -- Serialize with discovery so a result cannot be stored against superseded source text.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 27809));
  v_now := clock_timestamp();

  select source.* into v_source
  from public.run_results as membership
  join public.discovery_runs as run on run.owner_id = membership.owner_id and run.id = membership.run_id
  join public.conversations as source on source.owner_id = membership.owner_id and source.id = membership.conversation_id
  where membership.owner_id = p_owner_id and membership.run_id = p_run_id
    and membership.conversation_id = p_conversation_id and run.expires_at > v_now
  for update of source;

  if not found then
    return query select 'NOT_FOUND', null::uuid;
    return;
  end if;
  if v_source.expires_at <= v_now or v_source.availability <> 'available'
     or v_source.source_version <> p_source_version then
    return query select 'STALE_SOURCE', null::uuid;
    return;
  end if;

  select entity_id, input_hash, expires_at into v_receipt_id, v_receipt_hash, v_receipt_expiry
  from public.audit_events
  where owner_id = p_owner_id and action = 'assessment.recorded' and operation_key = p_operation_key;

  if found then
    if v_receipt_hash <> p_input_hash or v_receipt_expiry <= v_now then
      return query select 'CONFLICT', null::uuid;
    elsif exists (
      select 1 from public.assessments
      where owner_id = p_owner_id and id = v_receipt_id and conversation_id = p_conversation_id
        and source_version = p_source_version and policy_version = p_policy_version
    ) then
      return query select 'recorded', v_receipt_id;
    else
      return query select 'NOT_FOUND', null::uuid;
    end if;
    return;
  end if;

  select * into v_assessment from public.assessments
  where owner_id = p_owner_id and conversation_id = p_conversation_id
    and source_version = p_source_version and policy_version = p_policy_version;

  if not found then
    if jsonb_typeof(p_evidence) is distinct from 'array' then
      return query select 'INVALID_OUTPUT', null::uuid;
      return;
    end if;

    if jsonb_array_length(p_evidence) > 3 or (p_eligibility = 'eligible' and jsonb_array_length(p_evidence) = 0) then
      return query select 'INVALID_OUTPUT', null::uuid;
      return;
    end if;

    -- Each supplementary code point occupies two UTF-16 code units in the app.
    v_body_units := char_length(v_source.body) + regexp_count(v_source.body collate "C", U&'[\+010000-\+10FFFF]');
    for v_range in select value from jsonb_array_elements(p_evidence) loop
      if jsonb_typeof(v_range) is distinct from 'object'
         or (v_range - array['start', 'end']) <> '{}'::jsonb
         or jsonb_typeof(v_range->'start') is distinct from 'number'
         or jsonb_typeof(v_range->'end') is distinct from 'number'
         or coalesce(v_range->>'start', '') !~ '^[0-9]{1,4}$'
         or coalesce(v_range->>'end', '') !~ '^[0-9]{1,4}$' then
        return query select 'INVALID_OUTPUT', null::uuid;
        return;
      end if;
      if (v_range->>'end')::integer > v_body_units
         or (v_range->>'end')::integer - (v_range->>'start')::integer < 2 then
        return query select 'INVALID_OUTPUT', null::uuid;
        return;
      end if;
    end loop;

    insert into public.assessments (
      owner_id, conversation_id, source_version, policy_version, engine, relevance, intent, eligibility, reason_codes, evidence
    )
    values (
      p_owner_id, p_conversation_id, p_source_version, p_policy_version, p_engine,
      p_relevance, p_intent, p_eligibility, p_reason_codes, p_evidence
    ) returning * into v_assessment;
  end if;

  insert into public.audit_events (
    owner_id, request_id, action, entity_kind, entity_id, to_state, reason_code, operation_key, input_hash
  )
  values (
    p_owner_id, p_request_id, 'assessment.recorded', 'assessment', v_assessment.id,
    v_assessment.eligibility, v_assessment.reason_codes[1], p_operation_key, p_input_hash
  );

  return query select 'recorded', v_assessment.id;
end;
$$;

revoke all on function public.record_assessment(uuid, uuid, uuid, integer, text, uuid, uuid, text, text, text, text, text, text[], jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.record_assessment(uuid, uuid, uuid, integer, text, uuid, uuid, text, text, text, text, text, text[], jsonb)
  to service_role;

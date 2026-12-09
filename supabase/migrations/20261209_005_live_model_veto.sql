-- D-46: the local model may veto a live post that the rules found eligible.
-- Assessments record the engine `rules_model` when the model answered, and a
-- veto is the view-only reason `model_declined`.
do $$
declare
  v_name text;
begin
  for v_name in
    select conname from pg_catalog.pg_constraint
    where conrelid = 'public.assessments'::regclass and contype = 'c'
      and (pg_catalog.pg_get_constraintdef(oid) like '%engine%'
        or pg_catalog.pg_get_constraintdef(oid) like '%reason_codes <@%')
  loop
    execute pg_catalog.format('alter table public.assessments drop constraint %I', v_name);
  end loop;
end;
$$;

alter table public.assessments
  add constraint assessments_engine_check check (engine in ('rules', 'fixture', 'rules_model')),
  add constraint assessments_reason_codes_check check (
    cardinality(reason_codes) between 1 and 5
    and array_position(reason_codes, null) is null
    and reason_codes <@ array[
      'explicit_request', 'education_only', 'life_event_only', 'irrelevant', 'ambiguous',
      'insufficient_context', 'unsupported_language', 'missing_attribution', 'vulnerable_context',
      'minor_context', 'unsafe_input', 'source_unavailable', 'policy_uncertain', 'model_declined'
    ]
  );

alter table public.audit_events
  drop constraint audit_events_reason_code_check,
  add constraint audit_events_reason_code_check check (reason_code in (
    'PROVIDER_AUTH', 'PROVIDER_FAILED', 'PROVIDER_TIMEOUT', 'PROVIDER_RATE_LIMITED', 'RUN_EXPIRED',
    'explicit_request', 'education_only', 'life_event_only', 'irrelevant', 'ambiguous', 'insufficient_context',
    'unsupported_language', 'missing_attribution', 'vulnerable_context', 'minor_context', 'unsafe_input',
    'source_unavailable', 'policy_uncertain', 'AI_FAILED', 'INVALID_OUTPUT', 'UNSAFE_DRAFT',
    'STALE_SOURCE', 'NOT_FOUND', 'INELIGIBLE', 'CONFLICT', 'inaccurate', 'unsafe', 'irrelevant', 'other',
    'model_declined'
  ));

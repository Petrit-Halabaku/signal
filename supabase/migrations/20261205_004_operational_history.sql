alter table public.discovery_runs
  add column expired_source_count integer check (expired_source_count between 0 and 20);
-- Older runs lack evidence for this count. Start counting on new runs.
alter table public.discovery_runs alter column expired_source_count set default 0;
grant select (expired_source_count) on public.discovery_runs to authenticated;

alter policy run_results_read_owned on public.run_results using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.discovery_runs as run
    where run.owner_id = run_results.owner_id and run.id = run_results.run_id and run.expires_at > now()
  )
  and exists (
    select 1 from public.conversations as conversation
    where conversation.owner_id = run_results.owner_id and conversation.id = run_results.conversation_id
      and conversation.expires_at > now()
  )
);

alter table public.audit_events
  drop constraint audit_events_action_check,
  drop constraint audit_events_to_state_check,
  add constraint audit_events_action_check check (action in (
    'discovery.started', 'discovery.finished', 'assessment.recorded', 'draft.generated', 'draft.generation_failed',
    'draft.edited', 'draft.regenerated', 'draft.regeneration_failed', 'draft.decided', 'draft.withdrawn'
  )),
  add constraint audit_events_to_state_check check (to_state in (
    'running', 'succeeded', 'partial', 'failed', 'expired', 'eligible', 'view_only', 'excluded',
    'pending', 'approved', 'rejected', 'withdrawn'
  ));

create index audit_events_owned_entity_history on public.audit_events (owner_id, entity_id, created_at desc, id desc);

create or replace function public.withdraw_stale_drafts()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
begin
  with withdrawn as (
    update public.response_drafts
    set state = 'withdrawn', body = null, state_changed_at = v_now
    where owner_id = new.owner_id and conversation_id = new.id and state = 'pending'
      and (source_version <> new.source_version or new.availability <> 'available' or new.expires_at <= v_now)
    returning id
  )
  insert into public.audit_events (owner_id, request_id, action, entity_kind, entity_id, from_state, to_state, reason_code)
  select new.owner_id, gen_random_uuid(), 'draft.withdrawn', 'response_draft', withdrawn.id, 'pending', 'withdrawn', 'STALE_SOURCE'
  from withdrawn;

  update public.response_drafts set body = null
  where owner_id = new.owner_id and conversation_id = new.id and state <> 'pending' and body is not null
    and (source_version <> new.source_version or new.availability <> 'available' or new.expires_at <= v_now);
  return new;
end;
$$;

create function public.readiness_probe()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$ select true $$;

revoke all on function public.readiness_probe() from public, anon, authenticated, service_role;
grant execute on function public.readiness_probe() to anon;

create or replace function public.finalize_discovery(
  p_owner_id uuid,
  p_run_id uuid,
  p_request_id uuid,
  p_records jsonb,
  p_duplicate_count integer,
  p_invalid_count integer,
  p_error_code text default null
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_run public.discovery_runs%rowtype;
  v_record record;
  v_conversation_id uuid;
  v_source_version integer;
  v_result_count integer := 0;
  v_expired_source_count integer := 0;
  v_duplicate_count integer := p_duplicate_count;
  v_seen text[] := '{}';
  v_error_code text := p_error_code;
  v_status text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 27809));
  v_now := clock_timestamp();
  select * into v_run from public.discovery_runs
  where owner_id = p_owner_id and id = p_run_id and status = 'running'
  for update;

  if not found then
    return false;
  end if;

  if v_run.lease_expires_at <= v_now then
    v_status := 'expired';
    v_error_code := 'RUN_EXPIRED';
    v_duplicate_count := 0;
    p_invalid_count := 0;
  else
    if jsonb_typeof(p_records) is distinct from 'array'
      or p_duplicate_count is null or p_duplicate_count < 0
      or p_invalid_count is null or p_invalid_count < 0
      or p_error_code = 'RUN_EXPIRED' then
      raise exception 'Invalid discovery outcome' using errcode = '22023';
    end if;
    if jsonb_array_length(p_records) > 20 then
      raise exception 'Discovery result limit exceeded' using errcode = '22023';
    end if;

    for v_record in
      select fields.*
      from jsonb_array_elements(p_records) with ordinality as item(value, position)
      cross join lateral jsonb_to_record(item.value) as fields(
        external_id text, source_url text, body text, content_hash text,
        language text, tags text[], posted_at timestamptz
      )
      order by item.position
    loop
      if v_record.external_id = any(v_seen) then
        v_duplicate_count := v_duplicate_count + 1;
        continue;
      end if;
      v_seen := array_append(v_seen, v_record.external_id);

      insert into public.conversations as stored (
        owner_id, provider_key, external_id, source_url, body, content_hash,
        language, tags, posted_at, first_seen_at, last_seen_at, expires_at
      )
      values (
        p_owner_id, v_run.provider_key, v_record.external_id, v_record.source_url,
        v_record.body, v_record.content_hash, v_record.language, v_record.tags,
        v_record.posted_at, v_now, v_now, v_now + interval '30 days'
      )
      on conflict (owner_id, provider_key, external_id) do update set
        source_url = excluded.source_url,
        body = excluded.body,
        availability = excluded.availability,
        content_hash = excluded.content_hash,
        language = excluded.language,
        tags = excluded.tags,
        posted_at = excluded.posted_at,
        last_seen_at = excluded.last_seen_at,
        source_version = stored.source_version
          + case when stored.content_hash <> excluded.content_hash
              or stored.availability <> excluded.availability then 1 else 0 end
      where stored.expires_at > v_now
      returning id, source_version into v_conversation_id, v_source_version;

      if found then
        v_result_count := v_result_count + 1;
        insert into public.run_results (owner_id, run_id, conversation_id, position, seen_version)
        values (p_owner_id, p_run_id, v_conversation_id, v_result_count, v_source_version);
      else
        -- The conditional upsert skipped a retained but expired source.
        v_expired_source_count := v_expired_source_count + 1;
      end if;
    end loop;

    v_status := case
      when v_error_code is null then 'succeeded'
      when v_result_count > 0 then 'partial'
      else 'failed'
    end;
  end if;

  update public.discovery_runs
  set status = v_status, finished_at = v_now, error_code = v_error_code,
    result_count = v_result_count, duplicate_count = v_duplicate_count, invalid_count = p_invalid_count,
    expired_source_count = v_expired_source_count
  where owner_id = p_owner_id and id = p_run_id;

  insert into public.audit_events (
    owner_id, request_id, action, entity_kind, entity_id, from_state, to_state, reason_code
  )
  values (p_owner_id, p_request_id, 'discovery.finished', 'discovery_run', p_run_id,
    'running', v_status, v_error_code);

  return v_status <> 'expired';
end;
$$;

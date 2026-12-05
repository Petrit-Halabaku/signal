create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  provider_key text not null check (provider_key = 'synthetic'),
  external_id text not null check (char_length(external_id) between 1 and 512),
  source_url text check (source_url is null),
  body text check (char_length(body) between 1 and 4000),
  source_version integer not null default 1 check (source_version > 0),
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  language text check (char_length(language) <= 35),
  tags text[] not null default '{}'
    check (cardinality(tags) <= 10 and array_position(tags, null) is null),
  posted_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  availability text not null default 'available',
  unique (owner_id, id),
  unique (owner_id, provider_key, external_id),
  check (first_seen_at <= last_seen_at and last_seen_at < expires_at),
  check (
    (availability = 'available' and body is not null)
    or (availability = 'withheld' and body is null and source_url is null)
  )
);

create index conversations_expiry on public.conversations (expires_at);
create index conversations_owned_recent on public.conversations (owner_id, last_seen_at desc, id desc);

create table public.run_results (
  owner_id uuid not null references auth.users (id) on delete cascade,
  run_id uuid not null,
  conversation_id uuid not null,
  position smallint not null check (position between 1 and 20),
  seen_version integer not null check (seen_version > 0),
  created_at timestamptz not null default now(),
  primary key (owner_id, run_id, conversation_id),
  unique (owner_id, run_id, position),
  constraint run_results_run_fkey foreign key (owner_id, run_id)
    references public.discovery_runs (owner_id, id) on delete cascade,
  constraint run_results_conversation_fkey foreign key (owner_id, conversation_id)
    references public.conversations (owner_id, id) on delete cascade
);

create index run_results_conversation on public.run_results (owner_id, conversation_id);

alter table public.conversations enable row level security;
alter table public.run_results enable row level security;

revoke all on public.conversations, public.run_results from public, anon, authenticated, service_role;
grant select (
  id, owner_id, provider_key, external_id, source_url, body, source_version, tags, posted_at, expires_at
) on public.conversations to authenticated;
grant select (owner_id, run_id, conversation_id, position, seen_version)
  on public.run_results to authenticated;
grant select, insert, update on public.conversations to service_role;
grant insert on public.run_results to service_role;

create policy conversations_read_owned on public.conversations
  for select to authenticated
  using (owner_id = (select auth.uid()) and expires_at > now());

create policy run_results_read_owned on public.run_results
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.discovery_runs as run
      where run.owner_id = run_results.owner_id and run.id = run_results.run_id
        and run.expires_at > now()
    )
    and exists (
      select 1 from public.conversations as conversation
      where conversation.owner_id = run_results.owner_id and conversation.id = conversation_id
        and conversation.expires_at > now()
    )
  );

create function public.finalize_discovery(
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
    result_count = v_result_count, duplicate_count = v_duplicate_count, invalid_count = p_invalid_count
  where owner_id = p_owner_id and id = p_run_id;

  insert into public.audit_events (
    owner_id, request_id, action, entity_kind, entity_id, from_state, to_state, reason_code
  )
  values (p_owner_id, p_request_id, 'discovery.finished', 'discovery_run', p_run_id,
    'running', v_status, v_error_code);

  return v_status <> 'expired';
end;
$$;

revoke all on function public.finalize_discovery(uuid, uuid, uuid, jsonb, integer, integer, text)
  from public, anon, authenticated, service_role;
grant execute on function public.finalize_discovery(uuid, uuid, uuid, jsonb, integer, integer, text)
  to service_role;

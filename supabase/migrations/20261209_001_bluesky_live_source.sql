-- L2-01 / D-38: admit public Bluesky posts as a second, read-only discovery
-- source. Synthetic records keep their existing rules. A Bluesky record must
-- carry its AT URI and the matching bsky.app link, and it expires 24 hours
-- after it is first stored (synthetic records keep 30 days). Expired Bluesky
-- records are deleted, not only hidden, whenever a discovery run finishes.
-- Assessment and draft paths are unchanged and still accept synthetic only.

alter table public.discovery_runs
  drop constraint discovery_runs_provider_key_check,
  add constraint discovery_runs_provider_key_check
    check (provider_key in ('synthetic', 'bluesky'));

alter table public.conversations
  drop constraint conversations_provider_key_check,
  add constraint conversations_provider_key_check
    check (provider_key in ('synthetic', 'bluesky')),
  drop constraint conversations_source_url_check,
  add constraint conversations_source_url_check check (
    (provider_key = 'synthetic' and source_url is null)
    or (provider_key = 'bluesky' and (
      source_url is null
      or source_url ~ '^https://bsky\.app/profile/did:(plc|web):[a-z0-9._:%-]{1,200}/post/[a-z2-7]{13}$'
    ))
  ),
  add constraint conversations_bluesky_identity_check check (
    provider_key <> 'bluesky'
    or external_id ~ '^at://did:(plc|web):[a-z0-9._:%-]{1,200}/app\.bsky\.feed\.post/[a-z2-7]{13}$'
  );

-- Deletes expired live records for every owner, at most 500 per call. Their
-- run memberships cascade. It runs as the table owner because the service
-- role has no delete grant on conversations, and it touches nothing else.
create function public.purge_expired_live_sources()
returns integer
language sql
security definer
set search_path = ''
as $$
  with expired as (
    select id from public.conversations
    where provider_key = 'bluesky' and expires_at <= clock_timestamp()
    order by expires_at
    limit 500
  ), deleted as (
    delete from public.conversations as source
    using expired
    where source.id = expired.id
    returning 1
  )
  select count(*)::integer from deleted;
$$;

revoke all on function public.purge_expired_live_sources()
  from public, anon, authenticated, service_role;
grant execute on function public.purge_expired_live_sources() to service_role;

-- The two discovery functions change in one place each. Rewriting the stored
-- definition keeps every other line, grant and setting exactly as migrated,
-- and the checks stop the migration if the expected text is not found.
do $migration$
declare
  v_definition text;
  v_updated text;
begin
  v_definition := pg_get_functiondef(
    'public.reserve_discovery(uuid, text, text, uuid, text, uuid, uuid)'::regprocedure);
  v_updated := replace(v_definition,
    $old$or p_provider_key is distinct from 'synthetic'$old$,
    $new$or coalesce(p_provider_key, '') not in ('synthetic', 'bluesky')$new$);
  if v_updated = v_definition then
    raise exception 'reserve_discovery provider guard not found';
  end if;
  execute v_updated;

  v_definition := pg_get_functiondef(
    'public.finalize_discovery(uuid, uuid, uuid, jsonb, integer, integer, text)'::regprocedure);
  v_updated := replace(v_definition,
    $old$v_record.posted_at, v_now, v_now, v_now + interval '30 days'$old$,
    $new$v_record.posted_at, v_now, v_now, v_now + case
          when v_run.provider_key = 'bluesky' then interval '24 hours'
          else interval '30 days'
        end$new$);
  if v_updated = v_definition then
    raise exception 'finalize_discovery retention expression not found';
  end if;
  v_definition := v_updated;
  v_updated := replace(v_definition,
    $old$  if not found then
    return false;
  end if;
$old$,
    $new$  if not found then
    return false;
  end if;

  perform public.purge_expired_live_sources();
$new$);
  if v_updated = v_definition then
    raise exception 'finalize_discovery run lookup not found';
  end if;
  execute v_updated;
end;
$migration$;

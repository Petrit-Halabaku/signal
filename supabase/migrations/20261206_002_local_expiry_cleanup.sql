-- This schema is outside the Data API. Only the local database administrator
-- used by the maintenance command can invoke the function.
create schema signal_maintenance;
revoke all on schema signal_maintenance from public, anon, authenticated, service_role;

create function signal_maintenance.purge_expired(
  p_owner_id uuid, p_cutoff timestamptz, p_execute boolean default false
)
returns table (sources integer, runs integer, executions_detached integer, executions_purged integer, audit_purged integer)
language plpgsql
security invoker
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_sources uuid[];
  v_runs uuid[];
  v_detach uuid[];
  v_executions uuid[];
  v_audit uuid[];
begin
  if p_owner_id is null or p_cutoff is null or p_cutoff > clock_timestamp() or p_execute is null
     -- The native loopback listener connects to PostgreSQL through a Unix socket.
     or inet_client_addr() is not null or inet_server_addr() is not null then
    raise exception 'Invalid local retention request' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 27809));
  if not exists (select 1 from auth.users where id = p_owner_id) then
    raise exception 'Invalid local retention request' using errcode = '22023';
  end if;

  v_sources := array(
    select source.id from public.conversations source
    where source.owner_id = p_owner_id and (source.expires_at <= p_cutoff or source.availability = 'withheld')
      and not exists (
        select 1 from public.ai_executions execution
        where execution.owner_id = p_owner_id and execution.conversation_id = source.id
          and execution.status = 'reserved' and execution.lease_expires_at > p_cutoff
      )
    order by source.expires_at, source.id limit 20
  );
  v_runs := array(
    select run.id from public.discovery_runs run
    where run.owner_id = p_owner_id and run.expires_at <= p_cutoff
      and not exists (
        select 1 from public.ai_executions execution
        where execution.owner_id = p_owner_id and execution.run_id = run.id
          and execution.status = 'reserved' and execution.lease_expires_at > p_cutoff
      )
    order by run.expires_at, run.id limit 20
  );
  v_detach := array(
    select id from public.ai_executions
    where owner_id = p_owner_id and (run_id = any(v_runs) or conversation_id = any(v_sources))
  );
  -- Do not touch unresolved accounting. Fixture attempts reserve zero spend.
  v_executions := array(
    select id from public.ai_executions
    where owner_id = p_owner_id and detached_at is not null
      and started_at <= p_cutoff - interval '30 days'
      and started_at < date_trunc('day', p_cutoff)
      and status <> 'reserved' and reserved_microusd = 0
    order by started_at, id limit 20
  );
  v_audit := array(
    select id from public.audit_events
    where owner_id = p_owner_id and expires_at <= p_cutoff
    order by expires_at, id limit 20
  );

  if p_execute then
    -- A lease that is still valid defers its roots. Expired fixture leases can
    -- be settled under the same lock without releasing the daily attempt.
    update public.ai_executions execution
    set status = 'expired', finished_at = lease_expires_at, error_code = 'AI_FAILED',
        latency_ms = (extract(epoch from (lease_expires_at - started_at)) * 1000)::integer
    where owner_id = p_owner_id and id = any(v_detach) and status = 'reserved';

    -- Source expiry removes all subject links. Run-only expiry keeps the
    -- assessment, parent and draft result while their source remains live.
    update public.ai_executions execution
    set run_id = null,
        conversation_id = case when execution.conversation_id = any(v_sources) then null else execution.conversation_id end,
        assessment_id = case when execution.conversation_id = any(v_sources) then null else execution.assessment_id end,
        source_version = case when execution.conversation_id = any(v_sources) then null else execution.source_version end,
        parent_id = case when execution.conversation_id = any(v_sources) then null else execution.parent_id end,
        expected_revision = case when execution.conversation_id = any(v_sources) then null else execution.expected_revision end,
        result_id = case when execution.conversation_id = any(v_sources) then null else execution.result_id end,
        input_hash = null, detached_at = coalesce(execution.detached_at, p_cutoff)
    where owner_id = p_owner_id and id = any(v_detach);

    delete from public.audit_events where owner_id = p_owner_id and id = any(v_audit);
    delete from public.ai_executions where owner_id = p_owner_id and id = any(v_executions);
    delete from public.conversations where owner_id = p_owner_id and id = any(v_sources);
    delete from public.discovery_runs where owner_id = p_owner_id and id = any(v_runs);

    insert into public.audit_events (owner_id, request_id, action, entity_kind, entity_id, to_state)
    select p_owner_id, gen_random_uuid(), 'retention.purged', kind, id, 'purged'
    from (
      select 'conversation' as kind, unnest(v_sources) as id
      union all select 'discovery_run', unnest(v_runs)
      union all select 'ai_execution', unnest(v_executions)
    ) as removed;
  end if;

  return query select cardinality(v_sources), cardinality(v_runs), cardinality(v_detach),
    cardinality(v_executions), cardinality(v_audit);
end;
$$;

revoke all on function signal_maintenance.purge_expired(uuid, timestamptz, boolean)
  from public, anon, authenticated, service_role;

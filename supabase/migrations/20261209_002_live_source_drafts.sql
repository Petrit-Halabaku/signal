-- D-39: live Bluesky posts can now be assessed and drafted, so an expired
-- live post may have AI execution records that point at it. Those links use
-- "on delete no action", which would block the delete. This version detaches
-- them the same way signal_maintenance.purge_expired does locally, then
-- deletes the post. Its assessments, drafts and review decisions cascade.
-- A post whose generation lease is still running is left for the next run.

create or replace function public.purge_expired_live_sources()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_sources uuid[];
begin
  v_sources := array(
    select source.id from public.conversations as source
    where source.provider_key = 'bluesky' and source.expires_at <= v_now
      and not exists (
        select 1 from public.ai_executions as execution
        where execution.owner_id = source.owner_id
          and execution.conversation_id = source.id
          and execution.status = 'reserved' and execution.lease_expires_at > v_now
      )
    order by source.expires_at
    limit 500
  );
  if cardinality(v_sources) = 0 then
    return 0;
  end if;

  -- Settle any lapsed lease, then remove every subject link to the post.
  update public.ai_executions
  set status = 'expired', finished_at = lease_expires_at, error_code = 'AI_FAILED',
      latency_ms = (extract(epoch from (lease_expires_at - started_at)) * 1000)::integer
  where conversation_id = any(v_sources) and status = 'reserved';

  update public.ai_executions
  set run_id = null, conversation_id = null, assessment_id = null,
      source_version = null, parent_id = null, expected_revision = null,
      result_id = null, input_hash = null,
      detached_at = coalesce(detached_at, v_now)
  where conversation_id = any(v_sources);

  delete from public.conversations where id = any(v_sources);
  return cardinality(v_sources);
end;
$$;

revoke all on function public.purge_expired_live_sources()
  from public, anon, authenticated, service_role;
grant execute on function public.purge_expired_live_sources() to service_role;

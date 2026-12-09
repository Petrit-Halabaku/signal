-- D-40: a Bluesky search may store up to 100 posts, gathered over up to
-- three time-ordered pages. Synthetic runs keep their limit of 20. The 24-hour
-- lifetime and deletion of live posts are unchanged.

alter table public.run_results
  drop constraint run_results_position_check,
  add constraint run_results_position_check check (position between 1 and 100);

-- Rewrites the one limit check in the stored function, as in
-- 20261209_001, and stops if the expected text is not found.
do $migration$
declare
  v_definition text;
  v_updated text;
begin
  v_definition := pg_get_functiondef(
    'public.finalize_discovery(uuid, uuid, uuid, jsonb, integer, integer, text)'::regprocedure);
  v_updated := replace(v_definition,
    $old$if jsonb_array_length(p_records) > 20 then$old$,
    $new$if jsonb_array_length(p_records) >
      (case when v_run.provider_key = 'bluesky' then 100 else 20 end) then$new$);
  if v_updated = v_definition then
    raise exception 'finalize_discovery result limit not found';
  end if;
  execute v_updated;
end;
$migration$;

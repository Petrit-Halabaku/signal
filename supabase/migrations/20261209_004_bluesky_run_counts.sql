-- D-40 follow-up: 20261209_003 raised the per-run result limit for Bluesky
-- to 100, but the run's own counters were still capped at 20, so finishing a
-- 100-post run failed. The counters now allow 100. Synthetic runs still store
-- at most 20 results, which finalize_discovery enforces.

alter table public.discovery_runs
  drop constraint discovery_runs_result_count_check,
  add constraint discovery_runs_result_count_check
    check (result_count between 0 and 100),
  drop constraint discovery_runs_expired_source_count_check,
  add constraint discovery_runs_expired_source_count_check
    check (expired_source_count between 0 and 100);

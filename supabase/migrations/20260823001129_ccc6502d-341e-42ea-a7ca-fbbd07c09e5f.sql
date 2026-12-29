alter table public.job_sync_state enable row level security;
create policy "sync_state_internal_only" on public.job_sync_state for all to authenticated using (false) with check (false);
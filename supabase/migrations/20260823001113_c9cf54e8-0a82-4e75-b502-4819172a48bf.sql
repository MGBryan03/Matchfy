alter table public.job_sync_state disable row level security;
drop extension if exists pg_net;
create schema if not exists extensions;
create extension if not exists pg_net with schema extensions;
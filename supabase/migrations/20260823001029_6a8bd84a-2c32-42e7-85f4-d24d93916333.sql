create extension if not exists pg_cron;
create extension if not exists pg_net;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles_owner" on public.profiles for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.resumes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index resumes_user_idx on public.resumes (user_id);
grant select, insert, update, delete on public.resumes to authenticated;
grant all on public.resumes to service_role;
alter table public.resumes enable row level security;
create policy "resumes_owner" on public.resumes for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.applications (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index applications_user_idx on public.applications (user_id);
grant select, insert, update, delete on public.applications to authenticated;
grant all on public.applications to service_role;
alter table public.applications enable row level security;
create policy "applications_owner" on public.applications for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.saved_jobs (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
grant select, insert, update, delete on public.saved_jobs to authenticated;
grant all on public.saved_jobs to service_role;
alter table public.saved_jobs enable row level security;
create policy "saved_jobs_owner" on public.saved_jobs for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.jobs (
  id text primary key,
  source text not null,
  external_id text not null,
  title text not null,
  company_name text not null default '',
  company_website text not null default '',
  area text not null default 'Outros',
  description text not null default '',
  responsibilities jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '[]'::jsonb,
  desirable jsonb not null default '[]'::jsonb,
  keywords jsonb not null default '[]'::jsonb,
  location text not null default 'Não informado',
  work_model text not null default 'Presencial',
  seniority text not null default 'Pleno',
  min_years integer not null default 0,
  salary_min integer,
  salary_max integer,
  url text not null default '',
  published_at date,
  is_active boolean not null default true,
  synced_at timestamptz not null default now(),
  unique (source, external_id)
);
create index jobs_active_idx on public.jobs (is_active, published_at desc);
grant select on public.jobs to anon;
grant select on public.jobs to authenticated;
grant all on public.jobs to service_role;
alter table public.jobs enable row level security;
create policy "jobs_public_read" on public.jobs for select to anon, authenticated
  using (is_active);

create table public.job_sync_state (
  id smallint primary key default 1 check (id = 1),
  lease_owner text,
  lease_expires_at timestamptz,
  last_run_at timestamptz,
  last_result jsonb,
  paused boolean not null default false
);
grant all on public.job_sync_state to service_role;
alter table public.job_sync_state enable row level security;
insert into public.job_sync_state (id) values (1);
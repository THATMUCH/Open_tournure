-- File de publication. La relecture humaine reste le défaut (force_review).

alter table public.brand_profiles add column if not exists force_review boolean not null default true;

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  kind text not null check (kind in ('produce', 'publish')),
  status text not null default 'queued' check (status in ('queued', 'running', 'failed', 'done', 'cancelled')),
  article_id uuid references public.articles (id) on delete set null,
  topic_id uuid references public.strategy_topics (id) on delete set null,
  scheduled_for timestamptz,
  run_after timestamptz not null default now(),
  attempts integer not null default 0,
  max_attempts integer not null default 4,
  last_error text,
  model text,
  tokens_in integer,
  tokens_out integer,
  run_log jsonb not null default '[]'::jsonb,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists jobs_due_idx on public.jobs (status, run_after);
create index if not exists jobs_profile_idx on public.jobs (profile_id, created_at desc);

alter table public.jobs enable row level security;

drop policy if exists "jobs : tout" on public.jobs;
create policy "jobs : tout" on public.jobs for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

drop trigger if exists aa_force_owner on public.jobs;
create trigger aa_force_owner before insert on public.jobs
  for each row execute function public.force_workspace_owner();

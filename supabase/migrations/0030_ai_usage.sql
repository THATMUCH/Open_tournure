-- Estimated AI spend. Amounts are estimates from the price table, not invoices.

alter table public.brand_profiles add column if not exists spend_limit_usd numeric;

create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid references public.brand_profiles (id) on delete set null,
  article_id uuid references public.articles (id) on delete set null,
  provider text not null,
  model text not null,
  kind text not null default 'text' check (kind in ('text', 'image')),
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  cost_usd numeric not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_month_idx on public.ai_usage (user_id, created_at desc);
create index if not exists ai_usage_article_idx on public.ai_usage (article_id);

alter table public.ai_usage enable row level security;

drop policy if exists "usage : tout" on public.ai_usage;
create policy "usage : tout" on public.ai_usage for all
  using (user_id = public.workspace_owner())
  with check (user_id = public.workspace_owner());

drop trigger if exists aa_force_owner on public.ai_usage;
create trigger aa_force_owner before insert on public.ai_usage
  for each row execute function public.force_workspace_owner();

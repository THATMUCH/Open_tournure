-- Stratégie éditoriale : sujets proposés, validés puis planifiés.
create table if not exists public.strategy_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  keyword text not null,
  title text not null default '',
  reason text not null default '',
  intent text not null default 'informer' check (intent in ('informer', 'comparer', 'acheter')),
  source text not null default 'ia' check (source in ('ia', 'manuel')),
  planned_for date,
  status text not null default 'propose'
    check (status in ('propose', 'valide', 'ecarte', 'en_redaction', 'pret', 'publie', 'echec')),
  article_id uuid references public.articles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists strategy_topics_profile_idx on public.strategy_topics (profile_id, planned_for);

alter table public.strategy_topics enable row level security;

drop policy if exists "strategie : tout" on public.strategy_topics;
create policy "strategie : tout" on public.strategy_topics for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = auth.uid())
  );

-- Cache des analyses SERP, une entrée par mot-clé, langue et pays, dans l'espace de travail.
-- Évite de rappeler un fournisseur payant pour la même requête pendant 7 jours (filtré par l'application).

create table if not exists public.serp_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  cache_key text not null,
  keyword text not null,
  language text not null,
  country text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, cache_key)
);

create index if not exists serp_cache_lookup_idx on public.serp_cache (user_id, cache_key, created_at desc);

alter table public.serp_cache enable row level security;

drop policy if exists "serp : tout" on public.serp_cache;
create policy "serp : tout" on public.serp_cache for all
  using (user_id = public.workspace_owner())
  with check (user_id = public.workspace_owner());

drop trigger if exists aa_force_owner on public.serp_cache;
create trigger aa_force_owner before insert on public.serp_cache
  for each row execute function public.force_workspace_owner();

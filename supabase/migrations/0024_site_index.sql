-- Index des pages d'un site, pour les liens internes. Pas d'embedding : le classement se fait dans l'application.

create table if not exists public.site_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  url text not null,
  title text not null default '',
  h1 text not null default '',
  summary text not null default '',
  priority boolean not null default false,
  indexed_at timestamptz not null default now(),
  unique (profile_id, url)
);

create index if not exists site_pages_profile_idx on public.site_pages (profile_id, indexed_at desc);

alter table public.site_pages enable row level security;

drop policy if exists "index : tout" on public.site_pages;
create policy "index : tout" on public.site_pages for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

drop trigger if exists aa_force_owner on public.site_pages;
create trigger aa_force_owner before insert on public.site_pages
  for each row execute function public.force_workspace_owner();

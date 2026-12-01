-- Connexion Google Search Console, une par profil de marque.
create table if not exists public.gsc_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  property text not null,
  google_email text,
  refresh_token_encrypted text not null,
  created_at timestamptz not null default now(),
  unique (profile_id)
);

alter table public.gsc_connections enable row level security;

drop policy if exists "search console : tout" on public.gsc_connections;
create policy "search console : tout" on public.gsc_connections for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = auth.uid())
  );

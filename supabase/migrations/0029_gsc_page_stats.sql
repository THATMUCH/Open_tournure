-- Weekly Search Console snapshots per URL, used to spot decay and striking-distance queries.

create table if not exists public.gsc_page_stats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  url text not null,
  title text not null default '',
  week_start date not null,
  clicks integer not null default 0,
  previous_clicks integer not null default 0,
  impressions integer not null default 0,
  position numeric not null default 0,
  query text not null default '',
  unique (profile_id, url, week_start)
);

alter table public.gsc_page_stats enable row level security;

drop policy if exists "gsc stats : tout" on public.gsc_page_stats;
create policy "gsc stats : tout" on public.gsc_page_stats for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

drop trigger if exists aa_force_owner on public.gsc_page_stats;
create trigger aa_force_owner before insert on public.gsc_page_stats
  for each row execute function public.force_workspace_owner();

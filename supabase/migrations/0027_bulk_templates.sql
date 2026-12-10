create table if not exists public.bulk_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  name text not null,
  title_template text not null default '',
  outline_template text not null default '',
  created_at timestamptz not null default now()
);

alter table public.bulk_templates enable row level security;

drop policy if exists "lots : tout" on public.bulk_templates;
create policy "lots : tout" on public.bulk_templates for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

drop trigger if exists aa_force_owner on public.bulk_templates;
create trigger aa_force_owner before insert on public.bulk_templates
  for each row execute function public.force_workspace_owner();

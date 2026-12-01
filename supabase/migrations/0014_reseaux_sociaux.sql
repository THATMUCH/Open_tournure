-- Textes pour les réseaux sociaux, écrits à partir d'un article (forfait Complet).
create table if not exists public.article_social_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  article_id uuid not null references public.articles (id) on delete cascade,
  network text not null check (network in ('linkedin', 'instagram', 'facebook', 'x')),
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (article_id, network)
);
create index if not exists article_social_posts_article_idx on public.article_social_posts (article_id);

drop trigger if exists aa_force_owner on public.article_social_posts;
create trigger aa_force_owner before insert on public.article_social_posts for each row execute function public.force_workspace_owner();
drop trigger if exists social_posts_touch on public.article_social_posts;
create trigger social_posts_touch before update on public.article_social_posts for each row execute function public.touch_updated_at();

alter table public.article_social_posts enable row level security;
drop policy if exists "reseaux : tout" on public.article_social_posts;
create policy "reseaux : tout" on public.article_social_posts for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.articles a where a.id = article_id and a.user_id = public.workspace_owner())
  );

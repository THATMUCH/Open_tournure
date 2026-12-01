-- Tournure : schéma initial
-- À exécuter dans Supabase > SQL Editor (ou via `supabase db push`).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Compte : plan et crédits
-- ---------------------------------------------------------------------------
create table if not exists public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  company text,
  plan text not null default 'essentiel' check (plan in ('essentiel', 'pro', 'agence')),
  monthly_credits integer not null default 10,
  credits_used integer not null default 0,
  period_start date not null default date_trunc('month', now())::date,
  created_at timestamptz not null default now()
);

-- Crée le compte à l'inscription
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.accounts (user_id, display_name)
  values (new.id, split_part(new.email, '@', 1))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Consomme un crédit de façon atomique. Remet le compteur à zéro au changement de mois.
-- Renvoie le nombre de crédits restants, ou -1 s'il n'y en a plus.
create or replace function public.consume_credit()
returns integer language plpgsql security definer set search_path = public as $$
declare
  acc public.accounts;
  current_period date := date_trunc('month', now())::date;
begin
  select * into acc from public.accounts where user_id = auth.uid() for update;
  if not found then
    insert into public.accounts (user_id) values (auth.uid()) returning * into acc;
  end if;

  if acc.period_start < current_period then
    update public.accounts set credits_used = 0, period_start = current_period
      where user_id = auth.uid() returning * into acc;
  end if;

  if acc.credits_used >= acc.monthly_credits then
    return -1;
  end if;

  update public.accounts set credits_used = credits_used + 1
    where user_id = auth.uid() returning * into acc;
  return acc.monthly_credits - acc.credits_used;
end;
$$;

-- Rend un crédit (échec de la génération)
create or replace function public.refund_credit()
returns void language sql security definer set search_path = public as $$
  update public.accounts set credits_used = greatest(0, credits_used - 1) where user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Profils de marque (un par site ou par public)
-- ---------------------------------------------------------------------------
create table if not exists public.brand_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null,
  site_url text,
  -- Identité de marque
  tones text[] not null default '{}',
  address text not null default 'vous' check (address in ('tu', 'vous')),
  words_preferred text[] not null default '{}',
  words_avoided text[] not null default '{}',
  instructions text,
  -- Business
  sector text,
  audience text,
  offers text[] not null default '{}',
  usp text,
  competitors text[] not null default '{}',
  -- Contraintes SEO
  keywords text[] not null default '{}',
  default_length integer not null default 1500,
  seo_rules jsonb not null default '{"single_h1": true, "h2_every_300": true, "faq": true, "toc": false}',
  priority_pages text[] not null default '{}',
  -- Sources de vérité : [{ url, title, text, fetched_at }] ou [{ title, text }] pour les notes collées
  sources jsonb not null default '[]',
  -- Articles de référence : [{ title, url, text }]
  examples jsonb not null default '[]',
  -- Auteur : { name, role, bio, url }
  author jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists brand_profiles_user_idx on public.brand_profiles (user_id);

-- ---------------------------------------------------------------------------
-- Articles
-- ---------------------------------------------------------------------------
create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  keyword text not null,
  intent text not null default 'informer' check (intent in ('informer', 'comparer', 'acheter')),
  target_length integer not null default 1500,
  title text not null,
  outline jsonb not null default '[]', -- [{ level: 2|3, text }]
  content_md text not null default '',
  meta_title text,
  meta_description text,
  status text not null default 'brouillon'
    check (status in ('brouillon', 'a_relire', 'valide', 'planifie', 'publie')),
  seo_score integer,
  word_count integer not null default 0,
  wp_post_id bigint,
  published_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists articles_user_idx on public.articles (user_id, updated_at desc);
create index if not exists articles_profile_idx on public.articles (profile_id);

-- ---------------------------------------------------------------------------
-- Connexions CMS (WordPress pour le MVP)
-- Le mot de passe d'application est chiffré côté serveur (AES-256-GCM) avant stockage.
-- ---------------------------------------------------------------------------
create table if not exists public.cms_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  kind text not null default 'wordpress' check (kind in ('wordpress')),
  site_url text not null,
  username text not null,
  secret_encrypted text not null,
  publish_mode text not null default 'draft' check (publish_mode in ('draft', 'publish')),
  created_at timestamptz not null default now(),
  unique (profile_id, kind)
);

-- ---------------------------------------------------------------------------
-- updated_at automatique
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists brand_profiles_touch on public.brand_profiles;
create trigger brand_profiles_touch before update on public.brand_profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists articles_touch on public.articles;
create trigger articles_touch before update on public.articles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Sécurité : chaque utilisateur ne voit que ses données
-- ---------------------------------------------------------------------------
alter table public.accounts enable row level security;
alter table public.brand_profiles enable row level security;
alter table public.articles enable row level security;
alter table public.cms_connections enable row level security;

drop policy if exists "compte : lecture" on public.accounts;
create policy "compte : lecture" on public.accounts for select using (user_id = auth.uid());
drop policy if exists "compte : nom" on public.accounts;
create policy "compte : nom" on public.accounts for update using (user_id = auth.uid())
  with check (user_id = auth.uid());
-- Le plan et les crédits ne sont modifiables que par les fonctions ci-dessus :
revoke update on public.accounts from authenticated;
grant update (display_name, company) on public.accounts to authenticated;

drop policy if exists "profils : tout" on public.brand_profiles;
create policy "profils : tout" on public.brand_profiles for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "articles : tout" on public.articles;
create policy "articles : tout" on public.articles for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = auth.uid())
  );

drop policy if exists "connexions : tout" on public.cms_connections;
create policy "connexions : tout" on public.cms_connections for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = auth.uid())
  );

-- Équipe : un compte propriétaire peut inviter des membres qui travaillent dans le même espace
-- (mêmes profils, articles, stratégie et connexions, et mêmes crédits).

create table if not exists public.team_members (
  member_id uuid primary key references auth.users (id) on delete cascade, -- un membre n'appartient qu'à une équipe
  owner_id uuid not null references auth.users (id) on delete cascade,
  email text not null default '',
  created_at timestamptz not null default now(),
  check (member_id <> owner_id)
);
create index if not exists team_members_owner_idx on public.team_members (owner_id);

create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);

-- Propriétaire de l'espace de travail de l'utilisateur connecté : lui-même, ou le propriétaire de son équipe.
create or replace function public.workspace_owner()
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce((select owner_id from public.team_members where member_id = auth.uid()), auth.uid());
$$;

alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;

drop policy if exists "equipe : voir" on public.team_members;
create policy "equipe : voir" on public.team_members for select
  using (owner_id = auth.uid() or member_id = auth.uid());
drop policy if exists "equipe : retirer ou quitter" on public.team_members;
create policy "equipe : retirer ou quitter" on public.team_members for delete
  using (owner_id = auth.uid() or member_id = auth.uid());

drop policy if exists "invitations : propriétaire" on public.team_invites;
create policy "invitations : propriétaire" on public.team_invites for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and public.workspace_owner() = auth.uid());

-- Rejoindre une équipe avec un lien d'invitation (usage unique, valable 7 jours).
create or replace function public.accept_team_invite(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  inv public.team_invites;
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Connexion requise'; end if;
  select * into inv from public.team_invites where token = p_token and expires_at > now() for update;
  if not found then raise exception 'Invitation invalide ou expirée'; end if;
  if inv.owner_id = me then raise exception 'C''est votre propre équipe'; end if;
  if exists (select 1 from public.team_members where member_id = me) then raise exception 'Vous faites déjà partie d''une équipe'; end if;
  if exists (select 1 from public.team_members where owner_id = me) then raise exception 'Votre équipe a déjà des membres : retirez-les avant de rejoindre une autre équipe'; end if;
  if exists (select 1 from public.brand_profiles where user_id = me) then
    raise exception 'Ce compte a déjà ses propres profils. Rejoignez l''équipe avec une autre adresse e-mail.';
  end if;
  if (select count(*) from public.team_members where owner_id = inv.owner_id) >= 5 then
    raise exception 'Cette équipe est complète (5 membres au maximum).';
  end if;
  insert into public.team_members (member_id, owner_id, email) values (me, inv.owner_id, coalesce(auth.jwt() ->> 'email', ''));
  delete from public.team_invites where id = inv.id;
  return inv.owner_id;
end;
$$;

-- Les données créées par un membre appartiennent à l'espace du propriétaire.
create or replace function public.force_workspace_owner()
returns trigger language plpgsql as $$
begin
  new.user_id := public.workspace_owner();
  return new;
end;
$$;

drop trigger if exists aa_force_owner on public.brand_profiles;
create trigger aa_force_owner before insert on public.brand_profiles for each row execute function public.force_workspace_owner();
drop trigger if exists aa_force_owner on public.articles;
create trigger aa_force_owner before insert on public.articles for each row execute function public.force_workspace_owner();
drop trigger if exists aa_force_owner on public.cms_connections;
create trigger aa_force_owner before insert on public.cms_connections for each row execute function public.force_workspace_owner();
drop trigger if exists aa_force_owner on public.gsc_connections;
create trigger aa_force_owner before insert on public.gsc_connections for each row execute function public.force_workspace_owner();
drop trigger if exists aa_force_owner on public.strategy_topics;
create trigger aa_force_owner before insert on public.strategy_topics for each row execute function public.force_workspace_owner();

-- Crédits : ceux de l'espace de travail (donc du propriétaire).
create or replace function public.consume_credit()
returns integer language plpgsql security definer set search_path = public as $$
declare
  acc public.accounts;
  owner uuid := public.workspace_owner();
  current_period date := date_trunc('month', now())::date;
begin
  select * into acc from public.accounts where user_id = owner for update;
  if not found then
    insert into public.accounts (user_id) values (owner) returning * into acc;
  end if;

  if acc.period_start < current_period then
    update public.accounts set credits_used = 0, period_start = current_period
      where user_id = owner returning * into acc;
  end if;

  if acc.credits_used >= acc.monthly_credits then
    return -1;
  end if;

  update public.accounts set credits_used = credits_used + 1
    where user_id = owner returning * into acc;
  return acc.monthly_credits - acc.credits_used;
end;
$$;

create or replace function public.refund_credit()
returns void language sql security definer set search_path = public as $$
  update public.accounts set credits_used = greatest(0, credits_used - 1) where user_id = public.workspace_owner();
$$;

-- Politiques d'accès : l'espace de travail, pas seulement l'utilisateur.
drop policy if exists "compte : lecture" on public.accounts;
create policy "compte : lecture" on public.accounts for select using (user_id = public.workspace_owner());

drop policy if exists "profils : tout" on public.brand_profiles;
create policy "profils : tout" on public.brand_profiles for all
  using (user_id = public.workspace_owner()) with check (user_id = public.workspace_owner());

drop policy if exists "articles : tout" on public.articles;
create policy "articles : tout" on public.articles for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

drop policy if exists "connexions : tout" on public.cms_connections;
create policy "connexions : tout" on public.cms_connections for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

drop policy if exists "search console : tout" on public.gsc_connections;
create policy "search console : tout" on public.gsc_connections for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

drop policy if exists "strategie : tout" on public.strategy_topics;
create policy "strategie : tout" on public.strategy_topics for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

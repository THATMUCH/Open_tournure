-- 1. Invitation par adresse e-mail : la personne invitée rejoint l'équipe dès qu'elle se connecte avec cette adresse.
-- 2. Un site (nom de domaine) appartient à un seul compte : un second compte ne peut pas créer un profil pour le même site,
--    il doit demander une invitation à son propriétaire.

-- Nom de domaine d'une adresse de site : sans http(s), sans www, sans chemin, en minuscules.
create or replace function public.site_host(p text)
returns text language sql immutable as $$
  select nullif(lower(regexp_replace(regexp_replace(trim(coalesce(p, '')), '^(https?://)?(www\.)?', '', 'i'), '[/?#].*$', '')), '');
$$;

-- t***@domaine.fr : indique à qui s'adresser sans dévoiler l'adresse entière.
create or replace function public.mask_email(e text)
returns text language sql immutable as $$
  select case when e is null or position('@' in e) = 0 then '' else left(e, 1) || '***@' || split_part(e, '@', 2) end;
$$;

create index if not exists brand_profiles_site_host_idx on public.brand_profiles (public.site_host(site_url));

-- Renvoie l'adresse masquée du propriétaire si ce site appartient à un autre compte, sinon null.
create or replace function public.site_taken(p_url text)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  h text := public.site_host(p_url);
  mine uuid := public.workspace_owner();
  other uuid;
  mail text;
begin
  if h is null then return null; end if;
  select user_id into other from public.brand_profiles where public.site_host(site_url) = h and user_id <> mine limit 1;
  if other is null then return null; end if;
  select email into mail from auth.users where id = other;
  return coalesce(nullif(public.mask_email(mail), ''), 'un autre compte');
end;
$$;

-- Garde-fou en base : même si l'application est contournée, un site ne peut pas passer chez deux comptes.
create or replace function public.brand_profiles_site_unique()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  h text := public.site_host(new.site_url);
  other uuid;
  mail text;
begin
  if h is null then return new; end if;
  select user_id into other from public.brand_profiles where public.site_host(site_url) = h and user_id <> new.user_id and id <> new.id limit 1;
  if other is not null then
    select email into mail from auth.users where id = other;
    raise exception 'SITE_DEJA_UTILISE|%', coalesce(nullif(public.mask_email(mail), ''), 'un autre compte') using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists brand_profiles_site_unique on public.brand_profiles;
create trigger brand_profiles_site_unique before insert or update of site_url on public.brand_profiles
  for each row execute function public.brand_profiles_site_unique();

-- Invitations liées à une adresse e-mail
alter table public.team_invites add column if not exists email text;
create unique index if not exists team_invites_owner_email on public.team_invites (owner_id, lower(email)) where email is not null;
create index if not exists team_invites_email_idx on public.team_invites (lower(email));

-- À appeler à chaque connexion : rattache l'utilisateur à l'équipe qui l'a invité par e-mail.
-- Sans effet s'il a déjà une équipe ou ses propres profils (ses données seraient masquées par le changement d'espace).
create or replace function public.claim_email_invites()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mail text := lower(auth.jwt() ->> 'email');
  inv public.team_invites;
begin
  if me is null or mail is null then return null; end if;
  if exists (select 1 from public.team_members where member_id = me) or exists (select 1 from public.team_members where owner_id = me) then return null; end if;
  if exists (select 1 from public.brand_profiles where user_id = me) then return null; end if;
  select * into inv from public.team_invites where lower(email) = mail and expires_at > now() order by created_at limit 1 for update;
  if not found then return null; end if;
  if (select count(*) from public.team_members where owner_id = inv.owner_id) >= 5 then return null; end if;
  insert into public.team_members (member_id, owner_id, email) values (me, inv.owner_id, mail);
  delete from public.team_invites where id = inv.id;
  return inv.owner_id;
end;
$$;

revoke execute on function public.site_taken(text) from public, anon;
revoke execute on function public.claim_email_invites() from public, anon;
grant execute on function public.site_taken(text) to authenticated;
grant execute on function public.claim_email_invites() to authenticated;

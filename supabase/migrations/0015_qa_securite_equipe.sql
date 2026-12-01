-- Suites du rapport QA du 18 octobre.
-- Les messages d'erreur sont des codes ASCII (INVITATION_EXPIREE...) traduits par l'application :
-- des accents colles dans l'editeur SQL ont deja ete deformes dans la base.

-- ---------------------------------------------------------------------------
-- TRN-003 : une invitation acceptee est conservee (accepted_at), jamais supprimee
-- ---------------------------------------------------------------------------
alter table public.team_invites add column if not exists accepted_at timestamptz;
alter table public.team_invites add column if not exists accepted_by uuid references auth.users (id) on delete set null;

drop index if exists public.team_invites_owner_email;
create unique index if not exists team_invites_owner_email on public.team_invites (owner_id, lower(email)) where email is not null and accepted_at is null;

create or replace function public.accept_team_invite(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  inv public.team_invites;
  me uuid := auth.uid();
begin
  if me is null then raise exception 'AUTH_REQUISE'; end if;
  select * into inv from public.team_invites where token = p_token for update;
  if not found then raise exception 'INVITATION_INCONNUE'; end if;
  -- Idempotent : accepter deux fois, ou apres un rattachement automatique, reste un succes
  if inv.accepted_by = me then return inv.owner_id; end if;
  if exists (select 1 from public.team_members where member_id = me and owner_id = inv.owner_id) then return inv.owner_id; end if;
  if inv.accepted_at is not null then raise exception 'INVITATION_UTILISEE'; end if;
  if inv.expires_at <= now() then raise exception 'INVITATION_EXPIREE'; end if;
  if inv.owner_id = me then raise exception 'INVITATION_PROPRE_EQUIPE'; end if;
  if exists (select 1 from public.team_members where member_id = me) then raise exception 'DEJA_EN_EQUIPE'; end if;
  if exists (select 1 from public.team_members where owner_id = me) then raise exception 'EQUIPE_NON_VIDE'; end if;
  if exists (select 1 from public.brand_profiles where user_id = me) then raise exception 'COMPTE_AVEC_PROFILS'; end if;
  if (select count(*) from public.team_members where owner_id = inv.owner_id) >= 5 then raise exception 'EQUIPE_COMPLETE'; end if;
  insert into public.team_members (member_id, owner_id, email) values (me, inv.owner_id, coalesce(auth.jwt() ->> 'email', ''));
  update public.team_invites set accepted_at = now(), accepted_by = me where id = inv.id;
  return inv.owner_id;
end;
$$;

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
  select * into inv from public.team_invites
    where lower(email) = mail and accepted_at is null and expires_at > now() order by created_at limit 1 for update;
  if not found then return null; end if;
  if (select count(*) from public.team_members where owner_id = inv.owner_id) >= 5 then return null; end if;
  insert into public.team_members (member_id, owner_id, email) values (me, inv.owner_id, mail);
  update public.team_invites set accepted_at = now(), accepted_by = me where id = inv.id;
  return inv.owner_id;
end;
$$;

-- Etat d'un jeton, pour la page d'invitation : valid, used, expired, unknown ou member.
create or replace function public.invite_status(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  inv public.team_invites;
  me uuid := auth.uid();
  owner_name text;
  st text;
begin
  select * into inv from public.team_invites where token = p_token;
  if not found then return jsonb_build_object('state', 'unknown'); end if;
  select display_name into owner_name from public.accounts where user_id = inv.owner_id;
  if inv.accepted_by = me or exists (select 1 from public.team_members where member_id = me and owner_id = inv.owner_id) then st := 'member';
  elsif inv.accepted_at is not null then st := 'used';
  elsif inv.expires_at <= now() then st := 'expired';
  else st := 'valid';
  end if;
  return jsonb_build_object('state', st, 'owner_name', owner_name);
end;
$$;

-- ---------------------------------------------------------------------------
-- TRN-036 : site_taken ne renvoie plus d'adresse e-mail, seulement oui ou non
-- ---------------------------------------------------------------------------
drop function if exists public.site_taken(text);
create or replace function public.site_taken(p_url text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  h text := public.site_host(p_url);
  mine uuid := public.workspace_owner();
begin
  if h is null then return false; end if;
  return exists (select 1 from public.brand_profiles where public.site_host(site_url) = h and user_id <> mine);
end;
$$;

create or replace function public.brand_profiles_site_unique()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  h text := public.site_host(new.site_url);
begin
  if h is null then return new; end if;
  if exists (select 1 from public.brand_profiles where public.site_host(site_url) = h and user_id <> new.user_id and id <> new.id) then
    raise exception 'SITE_DEJA_UTILISE' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- TRN-006 : deux creations simultanees ne peuvent plus depasser la limite de profils
-- ---------------------------------------------------------------------------
create or replace function public.limit_brand_profiles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  if (select count(*) from public.brand_profiles where user_id = new.user_id) >= 3 then
    raise exception 'PROFILS_LIMITE' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- TRN-037 et TRN-042 : fonctions internes non exposees, search_path fixe
-- ---------------------------------------------------------------------------
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.limit_brand_profiles() from public, anon, authenticated;
revoke execute on function public.brand_profiles_site_unique() from public, anon, authenticated;
revoke execute on function public.force_workspace_owner() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.workspace_owner() from public, anon;
grant execute on function public.workspace_owner() to authenticated;
revoke execute on function public.site_taken(text) from public, anon;
revoke execute on function public.invite_status(text) from public, anon;
grant execute on function public.site_taken(text) to authenticated;
grant execute on function public.invite_status(text) to authenticated;

alter function public.touch_updated_at() set search_path = '';
alter function public.force_workspace_owner() set search_path = public;
alter function public.site_host(text) set search_path = '';
alter function public.mask_email(text) set search_path = '';

-- ---------------------------------------------------------------------------
-- TRN-038 : images limitees en taille et en type, mise a jour autorisee dans le dossier de l'espace
-- ---------------------------------------------------------------------------
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = '{image/png,image/jpeg,image/webp}' where id = 'article-images';
drop policy if exists "images : modifier" on storage.objects;
create policy "images : modifier" on storage.objects for update to authenticated
  using (bucket_id = 'article-images' and (storage.foldername(name))[1] = public.workspace_owner()::text)
  with check (bucket_id = 'article-images' and (storage.foldername(name))[1] = public.workspace_owner()::text);

-- ---------------------------------------------------------------------------
-- TRN-044 : index sur les cles etrangeres, auth.uid() evalue une seule fois par requete
-- ---------------------------------------------------------------------------
create index if not exists article_images_user_idx on public.article_images (user_id);
create index if not exists article_social_posts_user_idx on public.article_social_posts (user_id);
create index if not exists cms_connections_user_idx on public.cms_connections (user_id);
create index if not exists credit_reservations_owner_idx on public.credit_reservations (owner_id);
create index if not exists gsc_connections_user_idx on public.gsc_connections (user_id);
create index if not exists keyword_opportunities_user_idx on public.keyword_opportunities (user_id);
create index if not exists strategy_topics_article_idx on public.strategy_topics (article_id);
create index if not exists strategy_topics_user_idx on public.strategy_topics (user_id);

-- Le nom de l'ancienne politique contenait un accent, peut-etre deforme : on les retire toutes avant de recreer
do $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = 'team_invites' loop
    execute format('drop policy %I on public.team_invites', r.policyname);
  end loop;
end $$;
create policy "invitations : proprietaire" on public.team_invites for all
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and (select public.workspace_owner()) = (select auth.uid()));

drop policy if exists "compte : nom" on public.accounts;
create policy "compte : nom" on public.accounts for update
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "equipe : voir" on public.team_members;
create policy "equipe : voir" on public.team_members for select
  using (owner_id = (select auth.uid()) or member_id = (select auth.uid()));
drop policy if exists "equipe : retirer ou quitter" on public.team_members;
create policy "equipe : retirer ou quitter" on public.team_members for delete
  using (owner_id = (select auth.uid()) or member_id = (select auth.uid()));

-- Les compteurs ne peuvent pas devenir negatifs
alter table public.accounts drop constraint if exists accounts_counters_nonneg;
alter table public.accounts add constraint accounts_counters_nonneg check (credits_used >= 0 and images_used >= 0 and analyses_used >= 0);

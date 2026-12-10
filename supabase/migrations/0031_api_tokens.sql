-- Personal API tokens. Only a hash is stored. The anon key can call the
-- SECURITY DEFINER functions below; they read and write just that token's workspace.
-- CMS secrets are never returned. Publishing enqueues a job instead.

create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null,
  token_hash text not null unique,
  prefix text not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists api_tokens_owner_idx on public.api_tokens (user_id, created_at desc);

alter table public.api_tokens enable row level security;

drop policy if exists "jetons : voir" on public.api_tokens;
create policy "jetons : voir" on public.api_tokens for select
  using (user_id = public.workspace_owner());
drop policy if exists "jetons : creer" on public.api_tokens;
create policy "jetons : creer" on public.api_tokens for insert
  with check (user_id = public.workspace_owner());
drop policy if exists "jetons : revoquer" on public.api_tokens;
create policy "jetons : revoquer" on public.api_tokens for update
  using (user_id = public.workspace_owner())
  with check (user_id = public.workspace_owner());

drop trigger if exists aa_force_owner on public.api_tokens;
create trigger aa_force_owner before insert on public.api_tokens
  for each row execute function public.force_workspace_owner();

-- A definer function may set tournure.owner for the current transaction after it
-- has checked the token. Clients cannot set this through the API.
create or replace function public.force_workspace_owner()
returns trigger language plpgsql as $$
declare
  forced text := current_setting('tournure.owner', true);
begin
  if forced is not null and forced <> '' then
    new.user_id := forced::uuid;
  else
    new.user_id := public.workspace_owner();
  end if;
  return new;
end;
$$;

create or replace function public.api_owner(p_hash text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  owner uuid;
begin
  if p_hash is null or length(p_hash) < 32 then
    raise exception 'invalid_token';
  end if;
  select user_id into owner from public.api_tokens
    where token_hash = p_hash and revoked_at is null;
  if owner is null then
    raise exception 'invalid_token';
  end if;
  update public.api_tokens set last_used_at = now() where token_hash = p_hash and revoked_at is null;
  return owner;
end;
$$;

create or replace function public.api_rate_ok(p_hash text, p_key text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  owner uuid := public.api_owner(p_hash);
  w timestamptz;
  h integer;
begin
  if p_max < 1 or p_window_seconds < 1 then raise exception 'invalid_request'; end if;
  w := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits (user_id, key, window_start, hits) values (owner, p_key, w, 1)
    on conflict (user_id, key, window_start) do update set hits = public.rate_limits.hits + 1
    returning hits into h;
  return h <= p_max;
end;
$$;

create or replace function public.api_list_sites(p_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  owner uuid := public.api_owner(p_hash);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'site_url', site_url) order by name)
    from public.brand_profiles where user_id = owner
  ), '[]'::jsonb);
end;
$$;

create or replace function public.api_get_article(p_hash text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  owner uuid := public.api_owner(p_hash);
  row jsonb;
begin
  select jsonb_build_object(
    'id', id, 'profile_id', profile_id, 'keyword', keyword, 'title', title,
    'content_md', content_md, 'status', status, 'published_url', published_url, 'word_count', word_count
  ) into row from public.articles where id = p_id and user_id = owner;
  if row is null then raise exception 'not_found'; end if;
  return row;
end;
$$;

create or replace function public.api_create_article(p_hash text, p_profile uuid, p_keyword text, p_title text, p_content text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  owner uuid := public.api_owner(p_hash);
  new_id uuid;
  title text := coalesce(nullif(btrim(p_title), ''), btrim(p_keyword));
begin
  if title = '' then raise exception 'invalid_request'; end if;
  if not exists (select 1 from public.brand_profiles where id = p_profile and user_id = owner) then
    raise exception 'not_found';
  end if;
  perform set_config('tournure.owner', owner::text, true);
  insert into public.articles (user_id, profile_id, keyword, title, content_md, status)
  values (owner, p_profile, btrim(p_keyword), title, coalesce(p_content, ''), 'brouillon')
  returning id into new_id;
  return public.api_get_article(p_hash, new_id);
end;
$$;

create or replace function public.api_publish_article(p_hash text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  owner uuid := public.api_owner(p_hash);
  site uuid;
  job_id uuid;
begin
  select profile_id into site from public.articles where id = p_id and user_id = owner;
  if site is null then raise exception 'not_found'; end if;
  perform set_config('tournure.owner', owner::text, true);
  insert into public.jobs (user_id, profile_id, kind, article_id, status)
  values (owner, site, 'publish', p_id, 'queued')
  returning id into job_id;
  return jsonb_build_object('queued', true, 'job_id', job_id, 'article_id', p_id);
end;
$$;

revoke all on function public.api_owner(text) from public, anon, authenticated;
revoke all on function public.api_rate_ok(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.api_list_sites(text) from public, anon, authenticated;
revoke all on function public.api_get_article(text, uuid) from public, anon, authenticated;
revoke all on function public.api_create_article(text, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.api_publish_article(text, uuid) from public, anon, authenticated;

grant execute on function public.api_rate_ok(text, text, integer, integer) to anon, authenticated;
grant execute on function public.api_list_sites(text) to anon, authenticated;
grant execute on function public.api_get_article(text, uuid) to anon, authenticated;
grant execute on function public.api_create_article(text, uuid, text, text, text) to anon, authenticated;
grant execute on function public.api_publish_article(text, uuid) to anon, authenticated;

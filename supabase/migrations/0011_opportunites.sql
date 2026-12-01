-- Opportunités de mots-clés : quota mensuel d'analyses et mots-clés trouvés (concurrents, suggestions Google).

alter table public.accounts add column if not exists monthly_analyses integer not null default 10;
alter table public.accounts add column if not exists analyses_used integer not null default 0;

-- Les réservations couvrent maintenant trois types : article, image, analyse.
alter table public.credit_reservations drop constraint if exists credit_reservations_kind_check;
alter table public.credit_reservations add constraint credit_reservations_kind_check check (kind in ('credit', 'image', 'analysis'));

-- reserve_credit et reserve_image remettent aussi les analyses à zéro au changement de mois
create or replace function public.reserve_credit()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  acc public.accounts;
  owner uuid := public.workspace_owner();
  current_period date := date_trunc('month', now())::date;
  rid uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into acc from public.accounts where user_id = owner for update;
  if not found then
    insert into public.accounts (user_id) values (owner) returning * into acc;
  end if;
  if acc.period_start < current_period then
    update public.accounts set credits_used = 0, images_used = 0, analyses_used = 0, period_start = current_period
      where user_id = owner returning * into acc;
  end if;
  if acc.credits_used >= acc.monthly_credits then
    return jsonb_build_object('left', -1, 'reservation', null);
  end if;
  update public.accounts set credits_used = credits_used + 1 where user_id = owner returning * into acc;
  insert into public.credit_reservations (user_id, owner_id, period, kind)
    values (auth.uid(), owner, current_period, 'credit') returning id into rid;
  return jsonb_build_object('left', acc.monthly_credits - acc.credits_used, 'reservation', rid);
end;
$$;

create or replace function public.reserve_image()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  acc public.accounts;
  owner uuid := public.workspace_owner();
  current_period date := date_trunc('month', now())::date;
  rid uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into acc from public.accounts where user_id = owner for update;
  if not found then
    insert into public.accounts (user_id) values (owner) returning * into acc;
  end if;
  if acc.period_start < current_period then
    update public.accounts set credits_used = 0, images_used = 0, analyses_used = 0, period_start = current_period
      where user_id = owner returning * into acc;
  end if;
  if acc.images_used >= acc.monthly_images then
    return jsonb_build_object('left', -1, 'reservation', null);
  end if;
  update public.accounts set images_used = images_used + 1 where user_id = owner returning * into acc;
  insert into public.credit_reservations (user_id, owner_id, period, kind)
    values (auth.uid(), owner, current_period, 'image') returning id into rid;
  return jsonb_build_object('left', acc.monthly_images - acc.images_used, 'reservation', rid);
end;
$$;

-- Consomme une analyse du quota mensuel et renvoie { left, reservation } (left = -1 s'il n'en reste plus).
create or replace function public.reserve_analysis()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  acc public.accounts;
  owner uuid := public.workspace_owner();
  current_period date := date_trunc('month', now())::date;
  rid uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into acc from public.accounts where user_id = owner for update;
  if not found then
    insert into public.accounts (user_id) values (owner) returning * into acc;
  end if;
  if acc.period_start < current_period then
    update public.accounts set credits_used = 0, images_used = 0, analyses_used = 0, period_start = current_period
      where user_id = owner returning * into acc;
  end if;
  if acc.analyses_used >= acc.monthly_analyses then
    return jsonb_build_object('left', -1, 'reservation', null);
  end if;
  update public.accounts set analyses_used = analyses_used + 1 where user_id = owner returning * into acc;
  insert into public.credit_reservations (user_id, owner_id, period, kind)
    values (auth.uid(), owner, current_period, 'analysis') returning id into rid;
  return jsonb_build_object('left', acc.monthly_analyses - acc.analyses_used, 'reservation', rid);
end;
$$;

create or replace function public.refund_analysis(p_reservation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.credit_reservations;
begin
  update public.credit_reservations set refunded_at = now()
    where id = p_reservation and user_id = auth.uid() and refunded_at is null and kind = 'analysis'
    returning * into r;
  if not found then return; end if;
  update public.accounts set analyses_used = greatest(0, analyses_used - 1)
    where user_id = r.owner_id and period_start = r.period;
end;
$$;

revoke execute on function public.reserve_credit() from public, anon;
revoke execute on function public.reserve_image() from public, anon;
revoke execute on function public.reserve_analysis() from public, anon;
revoke execute on function public.refund_analysis(uuid) from public, anon;
grant execute on function public.reserve_credit() to authenticated;
grant execute on function public.reserve_image() to authenticated;
grant execute on function public.reserve_analysis() to authenticated;
grant execute on function public.refund_analysis(uuid) to authenticated;

-- Mots-clés trouvés : un par profil et par mot-clé
create table if not exists public.keyword_opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  profile_id uuid not null references public.brand_profiles (id) on delete cascade,
  keyword text not null,
  intent text not null default 'informer' check (intent in ('informer', 'comparer', 'acheter')),
  reason text not null default '',
  source text not null default 'concurrent' check (source in ('concurrent', 'suggestion')),
  competitor text not null default '',
  status text not null default 'nouveau' check (status in ('nouveau', 'ajoute', 'ecarte')),
  created_at timestamptz not null default now()
);
create unique index if not exists keyword_opportunities_unique on public.keyword_opportunities (profile_id, lower(keyword));
create index if not exists keyword_opportunities_profile_idx on public.keyword_opportunities (profile_id, created_at desc);

drop trigger if exists aa_force_owner on public.keyword_opportunities;
create trigger aa_force_owner before insert on public.keyword_opportunities for each row execute function public.force_workspace_owner();

alter table public.keyword_opportunities enable row level security;
drop policy if exists "opportunites : tout" on public.keyword_opportunities;
create policy "opportunites : tout" on public.keyword_opportunities for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.brand_profiles p where p.id = profile_id and p.user_id = public.workspace_owner())
  );

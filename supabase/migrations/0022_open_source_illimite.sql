-- Suppression complète de la facturation Stripe et des forfaits payants pour la version open source.
-- Par défaut, les compteurs mensuels restent suivis mais l'usage est illimité.
-- Une instance auto-hébergée peut appliquer des plafonds optionnels via variables d'environnement (p_limit).

-- ---------------------------------------------------------------------------
-- Sites : plus de plafond codé en dur à 3 sites en base (géré par MAX_SITES côté app si configuré)
-- ---------------------------------------------------------------------------
drop trigger if exists brand_profiles_limit on public.brand_profiles;
drop function if exists public.limit_brand_profiles();

-- ---------------------------------------------------------------------------
-- Comptes : suppression des colonnes Stripe, d'essai et de forfait
-- ---------------------------------------------------------------------------
alter table public.accounts drop constraint if exists accounts_plan_check;
alter table public.accounts drop constraint if exists accounts_subscription_status_check;
alter table public.accounts
  drop column if exists plan,
  drop column if exists subscription_status,
  drop column if exists stripe_customer_id,
  drop column if exists stripe_subscription_id,
  drop column if exists current_period_end,
  drop column if exists cancel_at,
  drop column if exists monthly_credits,
  drop column if exists monthly_images,
  drop column if exists monthly_analyses;

-- ---------------------------------------------------------------------------
-- Quotas mensuels : illimités si p_limit est null (ou <= 0), plafonnés si configurés.
-- kind : credit, image ou analysis. Remise à zéro au 1er du mois.
-- ---------------------------------------------------------------------------
drop function if exists public.quota_left(text);
drop function if exists public.consume_quota(text);

create or replace function public.quota_left(p_kind text, p_limit integer default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  acc public.accounts;
  owner uuid := public.workspace_owner();
  cur date := date_trunc('month', now())::date;
  reset boolean;
  used integer;
  eff_limit integer := case when p_limit is not null and p_limit > 0 then p_limit else null end;
  remaining integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUISE'; end if;
  if p_kind not in ('credit', 'image', 'analysis') then raise exception 'QUOTA_INCONNU'; end if;
  select * into acc from public.accounts where user_id = owner;
  if not found then
    return jsonb_build_object('left', 0, 'used', 0, 'limit', eff_limit, 'unlimited', false, 'reason', 'no_account');
  end if;

  reset := acc.period_start < cur;
  if p_kind = 'credit' then used := case when reset then 0 else acc.credits_used end;
  elsif p_kind = 'image' then used := case when reset then 0 else acc.images_used end;
  else used := case when reset then 0 else acc.analyses_used end;
  end if;

  if eff_limit is null then
    return jsonb_build_object('left', null, 'used', used, 'limit', null, 'unlimited', true, 'reason', null);
  end if;

  remaining := greatest(0, eff_limit - used);
  return jsonb_build_object(
    'left', remaining,
    'used', used,
    'limit', eff_limit,
    'unlimited', false,
    'reason', case when remaining > 0 then null else 'quota' end
  );
end;
$$;

create or replace function public.consume_quota(p_kind text, p_limit integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  acc public.accounts;
  owner uuid := public.workspace_owner();
  cur date := date_trunc('month', now())::date;
  used integer;
  eff_limit integer := case when p_limit is not null and p_limit > 0 then p_limit else null end;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUISE'; end if;
  if p_kind not in ('credit', 'image', 'analysis') then raise exception 'QUOTA_INCONNU'; end if;
  select * into acc from public.accounts where user_id = owner for update;
  if not found then
    return jsonb_build_object('left', -1, 'used', 0, 'limit', eff_limit, 'unlimited', false, 'reason', 'no_account');
  end if;

  if acc.period_start < cur then
    update public.accounts set credits_used = 0, images_used = 0, analyses_used = 0, period_start = cur
      where user_id = owner returning * into acc;
  end if;

  if p_kind = 'credit' then used := acc.credits_used;
  elsif p_kind = 'image' then used := acc.images_used;
  else used := acc.analyses_used;
  end if;

  if eff_limit is not null and used >= eff_limit then
    return jsonb_build_object('left', -1, 'used', used, 'limit', eff_limit, 'unlimited', false, 'reason', 'quota');
  end if;

  if p_kind = 'credit' then update public.accounts set credits_used = credits_used + 1 where user_id = owner;
  elsif p_kind = 'image' then update public.accounts set images_used = images_used + 1 where user_id = owner;
  else update public.accounts set analyses_used = analyses_used + 1 where user_id = owner;
  end if;

  if eff_limit is null then
    return jsonb_build_object('left', null, 'used', used + 1, 'limit', null, 'unlimited', true, 'reason', null);
  end if;

  return jsonb_build_object('left', eff_limit - used - 1, 'used', used + 1, 'limit', eff_limit, 'unlimited', false, 'reason', null);
end;
$$;

revoke execute on function public.quota_left(text, integer) from public, anon;
revoke execute on function public.consume_quota(text, integer) from public, anon;
grant execute on function public.quota_left(text, integer) to authenticated;
grant execute on function public.consume_quota(text, integer) to authenticated;

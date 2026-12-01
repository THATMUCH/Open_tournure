-- Fin d'abonnement visible dans l'application et cycle de facturation Stripe.
-- Messages d'erreur en codes ASCII : l'application ecrit le texte francais.

-- Date de fin prevue quand l'abonnement est resilie en fin de periode (null = pas de resiliation prevue)
alter table public.accounts add column if not exists cancel_at timestamptz;

-- Un compte abonne via Stripe (current_period_end renseignee) est remis a zero par le webhook a chaque
-- renouvellement, a la date de facturation. Les comptes sans abonnement Stripe gardent le cycle par mois civil.

create or replace function public.quota_left(p_kind text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  acc public.accounts;
  owner uuid := public.workspace_owner();
  cur date := date_trunc('month', now())::date;
  reset boolean;
  total integer;
  used integer;
  remaining integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUISE'; end if;
  if p_kind not in ('credit', 'image', 'analysis') then raise exception 'QUOTA_INCONNU'; end if;
  select * into acc from public.accounts where user_id = owner;
  if not found then return jsonb_build_object('left', 0, 'reason', 'no_account'); end if;
  if acc.subscription_status not in ('active', 'trialing') then return jsonb_build_object('left', 0, 'reason', 'no_subscription'); end if;
  reset := acc.period_start < cur and acc.plan <> 'essai' and acc.current_period_end is null;
  if p_kind = 'credit' then total := acc.monthly_credits; used := case when reset then 0 else acc.credits_used end;
  elsif p_kind = 'image' then total := acc.monthly_images; used := case when reset then 0 else acc.images_used end;
  else total := acc.monthly_analyses; used := case when reset then 0 else acc.analyses_used end;
  end if;
  remaining := greatest(0, total - used);
  return jsonb_build_object('left', remaining, 'reason',
    case when remaining > 0 then null when acc.plan = 'essai' then 'trial_over' else 'quota' end);
end;
$$;

create or replace function public.consume_quota(p_kind text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  acc public.accounts;
  owner uuid := public.workspace_owner();
  cur date := date_trunc('month', now())::date;
  total integer;
  used integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUISE'; end if;
  if p_kind not in ('credit', 'image', 'analysis') then raise exception 'QUOTA_INCONNU'; end if;
  select * into acc from public.accounts where user_id = owner for update;
  if not found then return jsonb_build_object('left', -1, 'reason', 'no_account'); end if;
  if acc.subscription_status not in ('active', 'trialing') then return jsonb_build_object('left', -1, 'reason', 'no_subscription'); end if;
  if acc.period_start < cur and acc.plan <> 'essai' and acc.current_period_end is null then
    update public.accounts set credits_used = 0, images_used = 0, analyses_used = 0, period_start = cur
      where user_id = owner returning * into acc;
  end if;
  if p_kind = 'credit' then total := acc.monthly_credits; used := acc.credits_used;
  elsif p_kind = 'image' then total := acc.monthly_images; used := acc.images_used;
  else total := acc.monthly_analyses; used := acc.analyses_used;
  end if;
  if used >= total then
    return jsonb_build_object('left', -1, 'reason', case when acc.plan = 'essai' then 'trial_over' else 'quota' end);
  end if;
  if p_kind = 'credit' then update public.accounts set credits_used = credits_used + 1 where user_id = owner;
  elsif p_kind = 'image' then update public.accounts set images_used = images_used + 1 where user_id = owner;
  else update public.accounts set analyses_used = analyses_used + 1 where user_id = owner;
  end if;
  return jsonb_build_object('left', total - used - 1, 'reason', null);
end;
$$;

revoke execute on function public.quota_left(text) from public, anon;
revoke execute on function public.consume_quota(text) from public, anon;
grant execute on function public.quota_left(text) to authenticated;
grant execute on function public.consume_quota(text) to authenticated;

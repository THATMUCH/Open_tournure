-- Essai gratuit limite, statut d'abonnement, quotas verifies avant et consommes apres succes (aucun remboursement).
-- Rapport QA : TRN-001 (forfait actif sans paiement), TRN-005 (analyse de site non decomptee), TRN-035 (fonctions refund_*).
-- Messages d'erreur en codes ASCII : l'application ecrit le texte francais.

-- ---------------------------------------------------------------------------
-- Statut d'abonnement : les comptes existants restent actifs, les nouveaux sont en essai
-- ---------------------------------------------------------------------------
alter table public.accounts add column if not exists subscription_status text not null default 'none';
alter table public.accounts drop constraint if exists accounts_subscription_status_check;
alter table public.accounts add constraint accounts_subscription_status_check
  check (subscription_status in ('none', 'trialing', 'active', 'past_due', 'canceled'));
alter table public.accounts add column if not exists stripe_customer_id text unique;
alter table public.accounts add column if not exists stripe_subscription_id text unique;
alter table public.accounts add column if not exists current_period_end timestamptz;

-- Comptes existants : on ne coupe l'acces a personne
update public.accounts set subscription_status = 'active' where subscription_status = 'none';

-- Nouveaux comptes : essai gratuit, une seule fois (1 article, 1 image, 3 analyses), jamais remis a zero
alter table public.accounts drop constraint if exists accounts_plan_check;
alter table public.accounts add constraint accounts_plan_check check (plan in ('essai', 'essentiel', 'image'));
alter table public.accounts alter column plan set default 'essai';
alter table public.accounts alter column subscription_status set default 'trialing';
alter table public.accounts alter column monthly_credits set default 1;
alter table public.accounts alter column monthly_images set default 1;
alter table public.accounts alter column monthly_analyses set default 3;

-- ---------------------------------------------------------------------------
-- Quota restant, sans rien consommer. kind : credit, image ou analysis.
-- reason : trial_over (essai termine), quota (mensuel epuise), no_subscription, no_account.
-- ---------------------------------------------------------------------------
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
  -- L'essai n'est jamais remis a zero ; les forfaits repartent a zero chaque mois
  reset := acc.period_start < cur and acc.plan <> 'essai';
  if p_kind = 'credit' then total := acc.monthly_credits; used := case when reset then 0 else acc.credits_used end;
  elsif p_kind = 'image' then total := acc.monthly_images; used := case when reset then 0 else acc.images_used end;
  else total := acc.monthly_analyses; used := case when reset then 0 else acc.analyses_used end;
  end if;
  remaining := greatest(0, total - used);
  return jsonb_build_object('left', remaining, 'reason',
    case when remaining > 0 then null when acc.plan = 'essai' then 'trial_over' else 'quota' end);
end;
$$;

-- ---------------------------------------------------------------------------
-- Consomme une unite apres un travail reussi. Renvoie { left, reason } ; left = -1 si le quota est epuise.
-- ---------------------------------------------------------------------------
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
  if acc.period_start < cur and acc.plan <> 'essai' then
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

-- ---------------------------------------------------------------------------
-- Plus aucun remboursement possible : un quota consomme ne revient jamais.
-- Les anciennes reservations (reserve_*) ne servent plus a l'application.
-- ---------------------------------------------------------------------------
revoke execute on function public.refund_credit(uuid) from public, anon, authenticated;
revoke execute on function public.refund_image(uuid) from public, anon, authenticated;
revoke execute on function public.refund_analysis(uuid) from public, anon, authenticated;
revoke execute on function public.reserve_credit() from public, anon, authenticated;
revoke execute on function public.reserve_image() from public, anon, authenticated;
revoke execute on function public.reserve_analysis() from public, anon, authenticated;

revoke execute on function public.quota_left(text) from public, anon;
revoke execute on function public.consume_quota(text) from public, anon;
grant execute on function public.quota_left(text) to authenticated;
grant execute on function public.consume_quota(text) to authenticated;

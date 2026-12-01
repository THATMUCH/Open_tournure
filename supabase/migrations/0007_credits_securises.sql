-- Crédits : plus de remboursement libre.
-- Avant : refund_credit() était appelable par n'importe quel utilisateur connecté (rpc depuis le navigateur),
-- sans condition : le quota mensuel pouvait être remis à zéro à volonté.
-- Maintenant : chaque crédit consommé crée une réservation que seul le serveur connaît ; un remboursement
-- n'est possible qu'une fois, pour cette réservation, par son auteur, dans le même mois.

create table if not exists public.credit_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade, -- compte dont le crédit a été consommé
  period date not null,                                              -- mois de la consommation
  created_at timestamptz not null default now(),
  refunded_at timestamptz
);
create index if not exists credit_reservations_user_idx on public.credit_reservations (user_id, created_at desc);

-- Table interne : RLS activée sans aucune politique, et aucun droit direct pour les clients.
alter table public.credit_reservations enable row level security;
revoke all on table public.credit_reservations from anon, authenticated;

-- Remplace consume_credit() et refund_credit() (sans argument).
drop function if exists public.consume_credit();
drop function if exists public.refund_credit();

-- Consomme un crédit de façon atomique et renvoie { left, reservation }.
-- left = crédits restants, ou -1 s'il n'y en a plus (reservation vaut alors null).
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
    update public.accounts set credits_used = 0, period_start = current_period
      where user_id = owner returning * into acc;
  end if;

  if acc.credits_used >= acc.monthly_credits then
    return jsonb_build_object('left', -1, 'reservation', null);
  end if;

  update public.accounts set credits_used = credits_used + 1
    where user_id = owner returning * into acc;
  insert into public.credit_reservations (user_id, owner_id, period)
    values (auth.uid(), owner, current_period) returning id into rid;
  return jsonb_build_object('left', acc.monthly_credits - acc.credits_used, 'reservation', rid);
end;
$$;

-- Rend le crédit d'une réservation : une seule fois, par son auteur, et seulement dans le mois
-- où il a été consommé (le compteur du mois suivant n'est jamais touché).
create or replace function public.refund_credit(p_reservation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.credit_reservations;
begin
  update public.credit_reservations set refunded_at = now()
    where id = p_reservation and user_id = auth.uid() and refunded_at is null
    returning * into r;
  if not found then return; end if;
  update public.accounts set credits_used = greatest(0, credits_used - 1)
    where user_id = r.owner_id and period_start = r.period;
end;
$$;

-- Supabase accorde par défaut l'exécution à anon et public sur les nouvelles fonctions : on la retire.
revoke execute on function public.reserve_credit() from public, anon;
revoke execute on function public.refund_credit(uuid) from public, anon;
grant execute on function public.reserve_credit() to authenticated;
grant execute on function public.refund_credit(uuid) to authenticated;
revoke execute on function public.accept_team_invite(text) from public, anon;
grant execute on function public.accept_team_invite(text) to authenticated;

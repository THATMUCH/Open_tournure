-- Limite de débit par utilisateur : empêche qu'un compte (même gratuit) déclenche sans fin des appels
-- à l'IA ou des lectures de sites. Fenêtre fixe : au plus p_max appels par fenêtre de p_window_seconds.

create table if not exists public.rate_limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (user_id, key, window_start)
);

-- Table interne : RLS activée sans politique, aucun droit direct pour les clients.
alter table public.rate_limits enable row level security;
revoke all on table public.rate_limits from anon, authenticated;

-- Renvoie true si l'appel est autorisé, false si la limite est atteinte.
create or replace function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  w timestamptz;
  h integer;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_max < 1 or p_window_seconds < 1 then raise exception 'Paramètres invalides'; end if;

  w := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits (user_id, key, window_start, hits) values (auth.uid(), p_key, w, 1)
    on conflict (user_id, key, window_start) do update set hits = public.rate_limits.hits + 1
    returning hits into h;

  -- Ménage : de temps en temps, on supprime les fenêtres de plus de 2 jours
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return h <= p_max;
end;
$$;

revoke execute on function public.hit_rate_limit(text, integer, integer) from public, anon;
grant execute on function public.hit_rate_limit(text, integer, integer) to authenticated;

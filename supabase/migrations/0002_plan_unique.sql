-- Un seul abonnement : 29 € HT par mois, 15 articles par mois, 3 profils de marque au maximum.

alter table public.accounts alter column monthly_credits set default 15;
update public.accounts set plan = 'essentiel', monthly_credits = 15;

alter table public.accounts drop constraint if exists accounts_plan_check;
alter table public.accounts add constraint accounts_plan_check check (plan = 'essentiel');

create or replace function public.limit_brand_profiles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.brand_profiles where user_id = new.user_id) >= 3 then
    raise exception 'Votre abonnement inclut 3 profils de marque au maximum.';
  end if;
  return new;
end;
$$;

drop trigger if exists brand_profiles_limit on public.brand_profiles;
create trigger brand_profiles_limit before insert on public.brand_profiles
  for each row execute function public.limit_brand_profiles();

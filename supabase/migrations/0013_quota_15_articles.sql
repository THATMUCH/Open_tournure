-- Le forfait inclut 15 articles par mois (voir 0002). Certains comptes sont restés à 10, la valeur d'origine de la table.
alter table public.accounts alter column monthly_credits set default 15;
update public.accounts set monthly_credits = 15 where monthly_credits < 15;

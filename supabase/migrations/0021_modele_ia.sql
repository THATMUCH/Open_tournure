-- Modèle d'IA choisi par le titulaire du compte. Null = modèle par défaut du serveur.
-- Identifiant libre (défini par la configuration du serveur) : la route vérifie qu'il est disponible.
alter table public.accounts add column if not exists ai_model text;
alter table public.accounts drop constraint if exists accounts_ai_model_length;
alter table public.accounts add constraint accounts_ai_model_length check (ai_model is null or length(ai_model) between 1 and 100);
grant update (ai_model) on public.accounts to authenticated;

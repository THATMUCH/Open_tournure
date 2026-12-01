-- Images IA : quota mensuel, style d'image par profil, stockage et historique des images générées.

-- Forfaits : « essentiel » (texte, 29 €, quelques images incluses) et « image » (texte + images, 45 €).
alter table public.accounts drop constraint if exists accounts_plan_check;
alter table public.accounts add constraint accounts_plan_check check (plan in ('essentiel', 'image'));
alter table public.accounts add column if not exists monthly_images integer not null default 15;
alter table public.accounts add column if not exists images_used integer not null default 0;

-- Style visuel de la marque : { style, palette[], mood, avoid[], notes, aspect }
alter table public.brand_profiles add column if not exists image_style jsonb not null default '{}';

-- Les images suivent le même modèle sécurisé que les articles (voir 0007_credits_securises) :
-- chaque image consommée crée une réservation, seul son auteur peut la rembourser, une seule fois.
alter table public.credit_reservations add column if not exists kind text not null default 'credit';
alter table public.credit_reservations drop constraint if exists credit_reservations_kind_check;
alter table public.credit_reservations add constraint credit_reservations_kind_check check (kind in ('credit', 'image'));

-- Anciennes fonctions sans réservation (si une version précédente de cette migration a été exécutée)
drop function if exists public.consume_image();
drop function if exists public.refund_image();

-- reserve_credit : identique à 0007, avec la remise à zéro des images au changement de mois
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
    update public.accounts set credits_used = 0, images_used = 0, period_start = current_period
      where user_id = owner returning * into acc;
  end if;

  if acc.credits_used >= acc.monthly_credits then
    return jsonb_build_object('left', -1, 'reservation', null);
  end if;

  update public.accounts set credits_used = credits_used + 1
    where user_id = owner returning * into acc;
  insert into public.credit_reservations (user_id, owner_id, period, kind)
    values (auth.uid(), owner, current_period, 'credit') returning id into rid;
  return jsonb_build_object('left', acc.monthly_credits - acc.credits_used, 'reservation', rid);
end;
$$;

-- refund_credit : ne rembourse que les réservations d'articles
create or replace function public.refund_credit(p_reservation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.credit_reservations;
begin
  update public.credit_reservations set refunded_at = now()
    where id = p_reservation and user_id = auth.uid() and refunded_at is null and kind = 'credit'
    returning * into r;
  if not found then return; end if;
  update public.accounts set credits_used = greatest(0, credits_used - 1)
    where user_id = r.owner_id and period_start = r.period;
end;
$$;

-- Consomme une image du quota mensuel et renvoie { left, reservation } (left = -1 s'il n'en reste plus).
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
    update public.accounts set credits_used = 0, images_used = 0, period_start = current_period
      where user_id = owner returning * into acc;
  end if;

  if acc.images_used >= acc.monthly_images then
    return jsonb_build_object('left', -1, 'reservation', null);
  end if;

  update public.accounts set images_used = images_used + 1
    where user_id = owner returning * into acc;
  insert into public.credit_reservations (user_id, owner_id, period, kind)
    values (auth.uid(), owner, current_period, 'image') returning id into rid;
  return jsonb_build_object('left', acc.monthly_images - acc.images_used, 'reservation', rid);
end;
$$;

create or replace function public.refund_image(p_reservation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.credit_reservations;
begin
  update public.credit_reservations set refunded_at = now()
    where id = p_reservation and user_id = auth.uid() and refunded_at is null and kind = 'image'
    returning * into r;
  if not found then return; end if;
  update public.accounts set images_used = greatest(0, images_used - 1)
    where user_id = r.owner_id and period_start = r.period;
end;
$$;

revoke execute on function public.reserve_credit() from public, anon;
revoke execute on function public.refund_credit(uuid) from public, anon;
revoke execute on function public.reserve_image() from public, anon;
revoke execute on function public.refund_image(uuid) from public, anon;
grant execute on function public.reserve_credit() to authenticated;
grant execute on function public.refund_credit(uuid) to authenticated;
grant execute on function public.reserve_image() to authenticated;
grant execute on function public.refund_image(uuid) to authenticated;

-- Historique des images d'un article ; une seule image « à la une » sélectionnée.
create table if not exists public.article_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  article_id uuid not null references public.articles (id) on delete cascade,
  kind text not null default 'cover' check (kind in ('cover', 'inline')),
  path text not null,
  prompt text not null default '',
  alt text not null default '',
  selected boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists article_images_article_idx on public.article_images (article_id, created_at desc);

drop trigger if exists aa_force_owner on public.article_images;
create trigger aa_force_owner before insert on public.article_images for each row execute function public.force_workspace_owner();

alter table public.article_images enable row level security;
drop policy if exists "images : tout" on public.article_images;
create policy "images : tout" on public.article_images for all
  using (user_id = public.workspace_owner())
  with check (
    user_id = public.workspace_owner()
    and exists (select 1 from public.articles a where a.id = article_id and a.user_id = public.workspace_owner())
  );

-- Stockage : un dossier par espace de travail, lisible publiquement (les images sont publiées sur les sites).
insert into storage.buckets (id, name, public) values ('article-images', 'article-images', true)
  on conflict (id) do nothing;

drop policy if exists "images : ecrire" on storage.objects;
create policy "images : ecrire" on storage.objects for insert to authenticated
  with check (bucket_id = 'article-images' and (storage.foldername(name))[1] = public.workspace_owner()::text);
drop policy if exists "images : supprimer" on storage.objects;
create policy "images : supprimer" on storage.objects for delete to authenticated
  using (bucket_id = 'article-images' and (storage.foldername(name))[1] = public.workspace_owner()::text);

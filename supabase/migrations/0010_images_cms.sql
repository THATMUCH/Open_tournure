-- Mémorise les médias déjà envoyés vers le CMS, pour ne pas renvoyer une image à chaque mise à jour.
alter table public.article_images add column if not exists wp_media_id bigint;
alter table public.article_images add column if not exists wp_media_url text;
alter table public.article_images add column if not exists sanity_asset_id text;

-- Language of generated articles for a site. Independent from the interface locale.
alter table public.brand_profiles
  add column if not exists content_language text not null default 'fr';

alter table public.brand_profiles
  drop constraint if exists brand_profiles_content_language_check;

alter table public.brand_profiles
  add constraint brand_profiles_content_language_check
  check (content_language in ('fr', 'en'));

-- Article language for a site. Independent from the interface locale.
alter table public.brand_profiles
  add column if not exists content_language text not null default 'fr'
  check (content_language in ('fr', 'en'));

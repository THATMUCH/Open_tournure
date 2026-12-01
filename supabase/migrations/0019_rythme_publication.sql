-- Rythme de publication par site : réglé dans les paramètres du site, lu par la stratégie.
alter table public.brand_profiles
  add column if not exists publish_per_week smallint not null default 2 check (publish_per_week between 1 and 5),
  add column if not exists publish_weeks smallint not null default 4 check (publish_weeks between 1 and 8),
  add column if not exists auto_publish boolean not null default false;

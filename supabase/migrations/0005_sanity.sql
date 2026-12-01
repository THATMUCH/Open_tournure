-- Connexion Sanity : type de CMS supplémentaire et réglages propres à chaque site.
alter table public.cms_connections drop constraint if exists cms_connections_kind_check;
alter table public.cms_connections
  add constraint cms_connections_kind_check check (kind in ('wordpress', 'sanity'));

-- Sanity : { projectId, dataset, docType, urlPrefix, fields: { title, slug, body, excerpt, metaTitle, metaDescription } }
alter table public.cms_connections add column if not exists config jsonb not null default '{}';

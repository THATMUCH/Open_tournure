alter table public.cms_connections drop constraint if exists cms_connections_kind_check;
alter table public.cms_connections
  add constraint cms_connections_kind_check
  check (kind in ('wordpress', 'sanity', 'ghost', 'webhook', 'webflow', 'shopify', 'wix'));

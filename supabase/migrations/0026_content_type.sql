alter table public.articles add column if not exists content_type text not null default 'blog';

alter table public.articles drop constraint if exists articles_content_type_check;
alter table public.articles
  add constraint articles_content_type_check
  check (content_type in ('blog', 'howto', 'listicle', 'comparison', 'review', 'service', 'local', 'faq'));

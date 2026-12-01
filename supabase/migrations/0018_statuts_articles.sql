-- Statuts d'article : brouillon, brouillon_cms, planifie, publie.
-- « a_relire » disparaît (le brouillon du CMS joue ce rôle) ; « valide » (Prêt à publier) devient « brouillon_cms »,
-- l'article envoyé de Tournure vers le CMS et laissé en brouillon.
alter table public.articles drop constraint if exists articles_status_check;

update public.articles set status = 'brouillon' where status = 'a_relire';
update public.articles set status = 'brouillon_cms' where status = 'valide';

alter table public.articles
  add constraint articles_status_check check (status in ('brouillon', 'brouillon_cms', 'planifie', 'publie'));

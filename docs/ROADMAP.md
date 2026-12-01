# Roadmap

Public roadmap for Tournure. Order is **Now**, **Next**, and **Later**. This page sets no dates.

## Vision

Tournure writes SEO articles that sound like a brand. A person stays in charge of the outline, the facts and the publication. The same app runs against your own Supabase project and your own model keys.

## Now

- Finish moving every interface string into `messages/fr.json` and `messages/en.json`. The catalog covers navigation, errors, emails, quotas, the SEO panel and the article-language setting. Screen copy that is still hard-coded in French is listed in the open-source pull request.
- Keep the article language (`fr` or `en`) independent of the interface language.

## Next

- More interface languages. The message files are ready for `es`, `de`, `pt-BR` and `it`. Add a file and register the code in `i18n/locales.ts`.
- English social-post prompts, to match the English article path.
- A locale prefix in the URL (`/en/...`) for people who share a link in a chosen language. Today the locale is a cookie plus `Accept-Language`.

## Later

- More publishing connectors.
- A readability index for the languages added after English.
- Community proposals, voted on with reactions. See [CONTRIBUTING.md](../CONTRIBUTING.md).

# Roadmap

This is a direction, not a commitment. Proposals go through [Discussions](https://github.com/THATMUCH/Open_tournure/discussions) and the feature-proposal template.

## Now

- French and English interface ([English preview](screenshots/en/article-editor.webp), [aperçu français](screenshots/fr/article-editor.webp)), with a per-site article language (French prompts and Kandel–Moles, English prompts and Flesch).
- WordPress and Sanity publishing, teams, optional self-hosted quotas, Search Console.

## In review

- SERP content brief before the outline (optional provider, demo fixtures, cache). See `docs/INTEGRATIONS.md`.

## Next

- Finish moving every interface string into `messages/`. The catalogs and the switcher are in place. Screens that still contain French literals are listed in the open-source pull request until they are extracted.
- More interface languages. The loader already accepts a new `messages/<locale>.json` plus an entry in `i18n/config.ts`. Planned later: Spanish, German, Brazilian Portuguese, Italian. Ship them only with a complete catalog and the same key test.
- More article languages, each with its own prompts, stop words and readability formula. Do not reuse the French formula for another language.

## Later

- More publishing targets (the product has talked about Webflow, Shopify and HubSpot). Each one should be optional, like WordPress and Sanity.
- A documented self-host guide for backups and log access, which depend on the host and are not in this repo.

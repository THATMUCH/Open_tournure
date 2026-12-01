# Tournure

SEO articles that sound like your brand. Next.js 15, React 19, TypeScript, Supabase, and the model provider of your choice (Anthropic for text, Gemini for images).

The interface is in French and English. The language of the articles is a separate setting on each site.

## What this version does

- **Magic-link sign-in** (Supabase Auth, no password).
- **Sites** (brand profiles): guided setup from a URL, one active site at a time. Tournure reads a few pages and proposes tone, audience, offers and how to address the reader. Completeness indicator and autosave.
- **Article generation** in three steps: keyword, length and intent; an editable outline; streaming draft with a live SEO score (length, density, readability, headings, meta) and alerts for generic passages.
- **Rewrite** a passage in the brand voice.
- **Library**: filter, export Markdown, HTML, Word and PDF.
- **Publish** to WordPress (application password, encrypted before storage) or Sanity.
- **Quotas**: articles, images and analyses, checked before the work and consumed after it succeeds.
- **Team**: invite members to share sites and quotas.
- **Stripe** subscriptions. See [docs/STRIPE.md](docs/STRIPE.md).

## Start

Requirements: Node.js 22 or newer, a [Supabase](https://supabase.com) project and an [Anthropic](https://console.anthropic.com) API key.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

### 1. Supabase

1. Create a project. In the **SQL Editor**, run every file in `supabase/migrations/` in order (`0001` through `0020`).
2. **Authentication > URL Configuration**: set the Site URL and add `…/auth/callback` to the Redirect URLs.
3. Copy the project URL and the `anon` key into `.env.local`.

Auth email templates: [docs/AUTH-EMAILS.md](docs/AUTH-EMAILS.md).

### 2. Environment

See `.env.example`. `NEXT_PUBLIC_*` values are inlined at build time, so set them before `npm run build`.

The crawler `User-Agent` is `CRAWLER_USER_AGENT`, or `TournureBot/0.1 (+<NEXT_PUBLIC_SITE_URL>)` when that variable is empty.

### 3. Scripts

```bash
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

## Layout

```
app/            routes (App Router) and API handlers
components/     interface, atomic design
lib/            prompts, SEO score, billing, publishing
messages/       French (source) and English UI strings
supabase/       SQL migrations
```

Adding a language later means a new `messages/<locale>.json` with the same keys, and adding the code to `i18n/locales.ts`. Suggested next locales: `es`, `de`, `pt-BR`, `it`. Ship only `fr` and `en` for now.

Article language (`content_language` on a site) is not the interface language. French articles use the French prompts (tu/vous) and the Kandel-Moles readability score. English articles use the English prompts, Flesch reading ease and English stop words.

## Design tokens and fonts

Colors, spacing, radii, shadows and the type scale live in `app/styles/base/tokens.css`. The values match the token set the product was designed with. Fonts are free and self-hosted through Fontsource:

| Role | Family | License |
|---|---|---|
| Interface | Outfit | SIL Open Font License |
| Display | Syne | SIL Open Font License |
| Articles | Newsreader | SIL Open Font License |
| Code | Space Mono | SIL Open Font License |

## Deploy

This repository does not assume a host. Any Node.js 22 host that can run `npm run build` and `npm start` works.

- Set the variables from `.env.example` in the host. `NEXT_PUBLIC_*` must exist **before the build**.
- Apply the Supabase migrations and add the production URL to Authentication > URL Configuration.
- Long drafts can take more than a minute. Raise the proxy read timeout if a host cuts the connection. Batch production sends a heartbeat every 5 seconds.
- In-memory caches (Search Console) are per process.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) · [Security](SECURITY.md) · [Roadmap](docs/ROADMAP.md) · [Syncing from the private tree](docs/SYNC.md)

License: [MIT](LICENSE).

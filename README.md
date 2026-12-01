# Tournure

SEO articles that sound like your brand. A Next.js app with Supabase, Claude and Gemini.

The interface is in French and English. The first visit follows the browser language and falls back to French. The choice is stored in the `NEXT_LOCALE` cookie. The language of generated articles is chosen per site and is separate from the interface language.

## What it does

- Magic-link sign-in (Supabase Auth, no password).
- Sites (brand profiles): guided setup from a URL, one active site at a time, then an editor for identity, business, SEO rules, sources of truth, author and reference articles.
- Article generation in three steps: keyword, an editable outline, then streaming draft with a live SEO score.
- Rewrite a passage in the brand voice.
- Library with Markdown, HTML, Word and PDF export.
- Publish to WordPress (application password, encrypted before storage) or Sanity.
- Team invitations, Stripe subscriptions, and optional Google Search Console.

## Requirements

- Node.js 22 or newer
- A [Supabase](https://supabase.com) project
- An API key from at least one AI provider: [Anthropic](https://console.anthropic.com), [OpenAI](https://platform.openai.com), Google Gemini, [Mistral](https://console.mistral.ai), or any OpenAI-compatible endpoint (Ollama, OpenRouter…). Each user picks the model in their account.

Optional: Stripe, an SMTP server, Google OAuth (Search Console), a Gemini API key (article images). The app keeps working when an optional integration is not configured. See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Start

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

### 1. Supabase

1. Create a project. In the SQL editor, run every file in `supabase/migrations/` in order.
2. Authentication > URL configuration: set the site URL and add `<origin>/auth/callback` to the redirect URLs.
3. Copy the project URL and the `anon` key into `.env.local`.

Auth email templates (French and English) are in [docs/AUTH-EMAILS.md](docs/AUTH-EMAILS.md).

### 2. Environment

See `.env.example`. `NEXT_PUBLIC_*` values are inlined at build time, so set them before `npm run build`.

### 3. Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Layout

```
app/            routes (App Router) and API handlers
components/     interface
lib/            prompts, SEO scoring, publishing, billing
messages/       French and English catalogs (next-intl)
supabase/       schema and row-level security
```

Article prompts live in `lib/prompts.ts`. French articles use the Kandel–Moles readability score. English articles use Flesch reading ease. Both are in `lib/seo.ts`.

## Design tokens and fonts

Colours, spacing and type scales are CSS variables in `app/styles/base/foundations.css`. They are the values the interface already used. Fonts are open-license and self-hosted via Fontsource:

| Role | Face | Licence |
| --- | --- | --- |
| Interface | Plus Jakarta Sans | SIL Open Font License |
| Headings | Syne | SIL Open Font License |
| Code | Space Mono | SIL Open Font License |
| Article text | Newsreader | SIL Open Font License |

See [NOTICE](NOTICE).

## Deploy

Any Node.js 22 host. Steps, environment and long-request timeouts are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Stripe is in [docs/STRIPE.md](docs/STRIPE.md).

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md).

A French copy of this page is [README.fr.md](README.fr.md).

## Licence

[MIT](LICENSE). Copyright (c) 2026 THATMUCH / Thomas Millet.

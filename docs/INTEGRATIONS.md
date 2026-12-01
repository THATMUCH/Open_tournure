# Optional integrations

The app starts with Supabase and at least one AI provider key (Anthropic, OpenAI, Google Gemini, Mistral, or an OpenAI-compatible endpoint). Users choose their model in "Mon compte"; the server decides which models are offered. Everything below is optional. Missing configuration returns a clear error for that feature and leaves the rest of the product usable.

| Integration | Required variables | If missing |
| --- | --- | --- |
| Stripe billing | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ESSENTIEL`, `STRIPE_PRICE_COMPLET`, `SUPABASE_SERVICE_ROLE_KEY` | The subscription page explains that billing is not configured. |
| Email invitations | `SMTP_USER`, `SMTP_PASSWORD` | The invitation is still created. The owner can copy the link. |
| Search Console | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The connect button is hidden or reports that OAuth is not set. |
| Article images | `GOOGLE_AI_API_KEY` | Image generation responds with HTTP 502. Writing still works. |
| WordPress / Sanity | Stored per site, encrypted with `ENCRYPTION_KEY` | Publishing stays disabled until a connection is saved. |

`ENCRYPTION_KEY` is required before any CMS password is stored. Generate it with `openssl rand -base64 32`.

The crawler identifies itself with `CRAWLER_USER_AGENT`, or with `TournureBot/0.1 (+<NEXT_PUBLIC_SITE_URL>)` when that URL is absolute.

# Optional integrations and self-hosted quotas

The app starts with Supabase and at least one AI provider key (Anthropic, OpenAI, Google Gemini, Mistral, or an OpenAI-compatible endpoint). Users choose their model in "Mon compte"; the server decides which models are offered. To explore the interface without any AI key, set `AI_DEMO_MODE=1` in `.env.local` (returns canned responses; keep unset in production). Everything below is optional. Missing configuration returns a clear error for that feature and leaves the rest of the product usable.

| Integration | Required variables | If missing |
| --- | --- | --- |
| Email invitations | `SMTP_USER`, `SMTP_PASSWORD` | The invitation is still created. The owner can copy the link. |
| Search Console | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The connect button is hidden or reports that OAuth is not set. |
| Article images | `GOOGLE_AI_API_KEY` | Image generation responds with HTTP 502. Writing still works. |
| WordPress / Sanity | Stored per site, encrypted with `ENCRYPTION_KEY` | Publishing stays disabled until a connection is saved. |
| Search results (content brief) | `SERP_PROVIDER` (`serper`, `serpapi` or `dataforseo`) and `SERP_API_KEY`. Optional `SERP_COUNTRY` (default `fr`). Recommended provider: `serper` (free tier of 2,500 queries; SerpAPI's free plan is 100 searches, DataForSEO is prepaid) | The generator works as before and the brief panel explains that no provider is set. `AI_DEMO_MODE=1` shows sample results with no key and opens `/apercu` without signing in. Demo mode does not call a paid provider even if a key is set. Results are cached per keyword, language and country for 7 days. |
| Site index and internal links | Sitemap of the active site. No extra key. | Re-index from the SEO rules. `AI_DEMO_MODE=1` fills a sample index and never crawls. Unknown same-site links are removed before an article is saved. |
| Term coverage and one-click optimise | Uses the content brief above. No extra key. | Hidden until a brief exists. Demo mode proposes section diffs locally and does not change the draft until the user accepts. |

## Optional usage quotas

By default, self-hosted instances are **unlimited**: all features (including inline section images and social posts) are enabled with no billing or subscription gating. Monthly usage counters are still recorded and can optionally be capped via environment variables:

| Variable | Effect when set to a positive integer | Default |
| --- | --- | --- |
| `MONTHLY_ARTICLES_LIMIT` | Maximum articles generated per calendar month and workspace | Unlimited |
| `MONTHLY_IMAGES_LIMIT` | Maximum images generated per calendar month and workspace | Unlimited |
| `MONTHLY_ANALYSES_LIMIT` | Maximum site and competitor keyword analyses per calendar month | Unlimited |
| `MAX_SITES` | Maximum brand profiles (sites) per workspace | Unlimited |

`ENCRYPTION_KEY` is required before any CMS password is stored. Generate it with `openssl rand -base64 32`.

The crawler identifies itself with `CRAWLER_USER_AGENT`, or with `TournureBot/0.1 (+<NEXT_PUBLIC_SITE_URL>)` when that URL is absolute.

## Screenshots

- **AI model selector** (`Mon compte`): users choose among any AI providers enabled in the server environment ([account-ai-models.webp](screenshots/en/account-ai-models.webp)).
- **Team invitations without SMTP** (`Équipe`): invitations still create a copyable join link when SMTP is unconfigured ([team.webp](screenshots/en/team.webp)).

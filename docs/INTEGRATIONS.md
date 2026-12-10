# Optional integrations and self-hosted quotas

The app starts with Supabase and at least one AI provider key (Anthropic, OpenAI, Google Gemini, Mistral, or an OpenAI-compatible endpoint). Users choose their model in "Mon compte"; the server decides which models are offered. To explore the interface without any AI key, set `AI_DEMO_MODE=1` in `.env.local` (returns canned responses; keep unset in production). Everything below is optional. Missing configuration returns a clear error for that feature and leaves the rest of the product usable.

| Integration | Required variables | If missing |
| --- | --- | --- |
| Email invitations | `SMTP_USER`, `SMTP_PASSWORD` | The invitation is still created. The owner can copy the link. |
| Search Console | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The connect button is hidden or reports that OAuth is not set. |
| Article images | `GOOGLE_AI_API_KEY` | Image generation responds with HTTP 502. Writing still works. |
| WordPress / Sanity | Stored per site, encrypted with `ENCRYPTION_KEY` | Publishing stays disabled until a connection is saved. |
| Search results (content brief) | `SERP_PROVIDER` (`serper`, `serpapi` or `dataforseo`) and `SERP_API_KEY`. Optional `SERP_COUNTRY` (default `fr`). Recommended provider: `serper` (free tier of 2,500 queries; SerpAPI's free plan is 100 searches, DataForSEO is prepaid) | The generator works as before and the brief panel explains that no provider is set. `AI_DEMO_MODE=1` shows sample results with no key and opens `/apercu` without signing in. Demo mode does not call a paid provider even if a key is set. Results are cached per keyword, language and country for 7 days. |
| Public API and MCP | A personal token from the account page. | Hashed tokens. Demo mode creates a draft without a model call. Publishing queues a job. See `docs/API.md`. |
| AI spend | Your own model keys. | Each call stores tokens and an estimated cost (`docs/PRICING.md`). `MONTHLY_SPEND_LIMIT_USD` and an optional per-site cap block the next paid call. Demo mode records $0. |
| Content refresh | Search Console connection, or demo fixtures. | Without Search Console the list explains why it is hidden. Demo mode shows sample decay and striking-distance rows. Import from a URL creates an editable draft. |
| Ghost, webhook, Webflow, Shopify, Wix | Stored per site, encrypted with `ENCRYPTION_KEY`. See [docs/WEBHOOK.md](WEBHOOK.md). | Demo mode reports a successful test and does not call the target. WordPress and Sanity keep their existing connectors. |
| Bulk generation | No key. CSV or a keyword list, up to 100 rows. | Demo mode queues the rows and writes canned drafts when **Run due jobs** runs. `MONTHLY_ARTICLES_LIMIT` is enforced before the batch starts. |
| Duplicate topics | No key. Compares the keyword with existing articles. | Demo mode also compares with a sample matcha article. Optional Search Console rows can be sent to flag two URLs on one query. |
| Content types | No key. Eight types with French and English outlines. | The generator stores the type on the article. A search brief can preselect it. The GEO score tightens the FAQ and how-to checks for those types. |
| Structured data | No key. HTML export includes JSON-LD. | WordPress publish fills Yoast, Rank Math or SEOPress meta when the REST index exposes the plugin. Otherwise the post is still published. |
| GEO score | No key. See [docs/GEO.md](GEO.md). | A structure proxy in the SEO sidebar, not a ranking prediction. |
| Research facts | Brand sources of truth, plus sample web facts in demo mode. No extra key. | The outline step lists facts to approve or reject. A fact-check flags unsourced figures and old years. |
| Site index and internal links | Sitemap of the active site. No extra key. | Re-index from the SEO rules. `AI_DEMO_MODE=1` fills a sample index and never crawls. Unknown same-site links are removed before an article is saved. |
| Term coverage and one-click optimise | Uses the content brief above. No extra key. | Hidden until a brief exists. Demo mode proposes section diffs locally and does not change the draft until the user accepts. |

## Publishing queue

Accepted topics and scheduled articles can sit in the `jobs` table (`queued`, `running`, `failed`, `done`). Closing the browser does not delete them. Something has to call the worker:

- From the content calendar, **Run due jobs** processes the signed-in workspace.
- On a self-hosted server, call the worker every minute. Autopilot publishes a CMS draft unless **Require a human review** is turned off and auto-publish is on.

```bash
curl -X POST "$NEXT_PUBLIC_SITE_URL/api/jobs/run" \
  -H "cookie: <signed-in session cookie>" \
  -H "x-cron-secret: $CRON_SECRET"
```

`CRON_SECRET` is optional. When it is set, a wrong secret is rejected. Supabase `pg_cron` can call the same URL with `pg_net` if the host allows outbound HTTP. A small Node loop (`setInterval` + the same request) is enough on a VPS. Demo mode (`AI_DEMO_MODE=1`) marks jobs done without calling a model or a CMS and writes that into the run log (status, model `demo`, tokens, error, retry).

Failed jobs wait with exponential backoff (30s, 60s, 2min, capped at 1h) and can be retried from the calendar.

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

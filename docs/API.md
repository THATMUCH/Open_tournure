# Public API and MCP

Personal tokens let a script or an assistant list sites, create a draft, read an article, and queue publishing. Create and revoke tokens on the account page. The plaintext is shown once.

## Default: hashed tokens, no service role

The database stores `sha256(token)` in `api_tokens`. `/api/v1` sends that hash to `SECURITY DEFINER` functions (`api_list_sites`, `api_get_article`, `api_create_article`, `api_publish_article`) using the anon key.

Those functions resolve the token, ignore revoked rows, and touch only that workspace's rows. `api_owner` is not granted to the anon role. A token for workspace A cannot read workspace B, which is the same rule as row-level security, checked inside the function because a raw token is not a Supabase session.

**Trade-off.** `SUPABASE_SERVICE_ROLE_KEY` stays optional. The service role would bypass row-level security, so it is not required for this API. In exchange, `publish_article` does **not** call the CMS itself and does **not** return connection secrets. It inserts a `publish` job. Run due jobs with the in-app button, or with a host cron:

```bash
curl -X POST -H "x-cron-secret: $CRON_SECRET" https://your-host/api/jobs/run
```

The cron still needs a signed-in session today, because CMS secrets are readable only through that user's row-level security. The in-app **Run due jobs** button is the supported trigger. `CRON_SECRET` rejects a wrong `x-cron-secret` when you add a host cron next to that session.

## Demo mode

With `AI_DEMO_MODE=1`, `create_article` stores the sentence "Demo draft. No model was called and no API key was used." It does not call a provider. Publishing still only queues a job. The queue's own demo path marks the article without calling a CMS.

## REST

OpenAPI: `GET /api/v1/openapi`

| Method | Path | |
| --- | --- | --- |
| GET | `/api/v1/sites` | Sites for this token |
| POST | `/api/v1/articles` | `{ "profile_id", "keyword", "title?" }` |
| GET | `/api/v1/articles/:id` | One article, or 404 outside the workspace |
| POST | `/api/v1/articles/:id/publish` | `{ "queued": true, "job_id" }` |

```bash
curl -H "Authorization: Bearer $TOURNURE_API_TOKEN" "$TOURNURE_API_URL/api/v1/sites"
```

Sixty calls per tool per hour, using the same rate-limit table as the app.

## MCP

HTTP: `POST /api/mcp` with the same bearer token and a JSON-RPC body (`initialize`, `tools/list`, `tools/call`).

stdio, for an assistant on the same machine:

```bash
TOURNURE_API_URL=http://localhost:3000 TOURNURE_API_TOKEN=trn_... npm run mcp
```

Tools: `list_sites`, `create_article`, `get_article`, `publish_article`.

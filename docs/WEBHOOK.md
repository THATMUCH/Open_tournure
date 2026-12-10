# Generic webhook

Tournure can POST each article to any URL. The body is JSON:

```json
{
  "event": "article.upsert",
  "title": "Article title",
  "html": "<p>…</p>",
  "markdown": "…",
  "excerpt": "…",
  "slug": "article-title",
  "status": "draft",
  "date": "2026-12-12",
  "meta": { "title": "…", "description": "…", "keyword": "…" },
  "images": [{ "url": "https://…", "alt": "…" }]
}
```

`status` is `draft` unless human review is off and auto-publish is on.

The request header `X-Tournure-Signature` is `sha256=` plus the hex HMAC-SHA256 of the raw body, using the secret stored on the connection. A failed delivery is retried three times (0.5s, 1s, 2s).

`AI_DEMO_MODE=1` does not call the URL. The connection test reports success locally.

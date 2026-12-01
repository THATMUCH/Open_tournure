# Deployment

Tournure is a Next.js 15 application. It runs as a single Node.js process (`next start`) on any host that can build a Node 22 app and set environment variables.

## Build

```bash
npm ci
npm run build
npm start
```

Set every variable from `.env.example` in the host's environment **before** the build. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SITE_URL` are inlined into the client bundle. Changing them later requires a new build.

Node 22 is required (`engines` in `package.json` and `.nvmrc`). Select it in the host's Node setting as well. A value in `package.json` alone is not enough on many panels.

## Database

Apply `supabase/migrations/` in filename order before serving traffic. Add the public origin to Supabase Authentication (site URL and `<origin>/auth/callback`).

## Long requests

Drafting an article can take more than a minute. `maxDuration` on the API routes is a Vercel hint and does nothing on a generic Node host. What matters is the proxy read timeout in front of the process. Batch production sends a heartbeat every 5 seconds. If the proxy still cuts the connection, raise its read timeout.

## One process

Small in-memory caches (Search Console) are per process. One Node process is the expected setup. Several processes each keep their own cache.

## Secrets

Never commit `.env`, `.env.local` or a filled `.mcp.json`. The service role key, SMTP password, AI provider keys and encryption key are server-only.

## Optional services

SMTP, Google OAuth, the image API and optional usage quotas (`MONTHLY_*_LIMIT`, `MAX_SITES`) can be left empty. Behaviour is described in [INTEGRATIONS.md](INTEGRATIONS.md).

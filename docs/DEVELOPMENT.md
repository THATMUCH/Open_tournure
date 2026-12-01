# Development

Node.js 22 or newer (`.nvmrc`, `engines` in `package.json`).

```bash
npm ci
npm run dev          # http://localhost:3000
npm run typecheck
npm run lint
npm test
npm run build
```

Environment variables: [.env.example](../.env.example).

## Session

In the interface, a brand profile is called a **site**. The database, the types and `/api/profils` keep the name `profile`. Pages live under `/sites` (`/profils` redirects there).

The active site is the cookie `tournure-site` (`lib/active-site.ts`). The interface language is the cookie `tournure-locale` (`fr` or `en`). Article language is the `content_language` column on `brand_profiles`.

`lib/session.ts` loads the user and the account once per render. Client state lives in `lib/stores/session-store.tsx` (one Zustand store per React tree). API routes still call `getUserOr401`. They never trust the client store.

## API routes

Mutations are route handlers, not Server Actions. `api()` in `lib/api.ts` authenticates, rate-limits (`hit_rate_limit`), validates the body with zod (`lib/schemas.ts`) and returns a uniform error. `fail(status, message)` is a message for the user. `dbError` and `aiError` log the detail and show a generic message.

SQL functions raise ASCII codes (`INVITATION_EXPIREE`, and the others listed in `lib/errors.ts`). The application translates them. There are 36 `RAISE EXCEPTION` statements in `supabase/migrations/`; they collapse onto those codes, including the French sentences left by older migrations.

## Quotas

`lib/credits.ts` checks `quota_left` before the work and calls `consume_quota` after it succeeds. A failed model call costs nothing. There is no refund. The browser never consumes a quota.

## Encryption key rotation

1. `openssl rand -base64 32` for the new key.
2. Set `ENCRYPTION_KEY` to the new key and `ENCRYPTION_KEY_OLD` to the previous keys (comma-separated). Deploy. Old secrets stay readable. New secrets use the new key.
3. In a terminal that has `.env` or `.env.local` and `SUPABASE_SERVICE_ROLE_KEY` (never in the deployed app except the billing path): `npm run rotate-key -- --dry-run`, then `npm run rotate-key`.
4. When it reports nothing left to re-encrypt, remove `ENCRYPTION_KEY_OLD`.

## Schema

Migrations are numbered. Add a new file. Do not edit a migration that has already shipped.

## Style

No inline `style={…}`. Components live in `components/{atoms,molecules,organisms,templates}/`. Screen styles sit next to the screen. Tokens are in `app/styles/base/tokens.css`.

`params` is a Promise in pages and routes (Next.js 15).

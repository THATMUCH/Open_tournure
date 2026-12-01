# Syncing the public tree

The public repository is a clean export. It does not share git history with the private working repository. Future changes are copied across, then sanitised, then checked. Never push to the private repository from this process.

## Export

From a machine that can read the private checkout:

```bash
PRIVATE_SRC=/path/to/private/checkout \
PUBLIC_DEST=/path/to/open/worktree \
bash scripts/export-open.sh
```

`scripts/export-open.sh` copies the tree and drops:

- `.git`, `node_modules`, `.next`
- `.mcp.json` (a real project id). `.mcp.json.example` stays, with an environment placeholder.
- `.npmrc` (private package registry)
- `.DS_Store`
- `package-lock.json` (regenerate with `npm install` against the public registry)
- `skills-lock.json`, `CLAUDE.md`, `.claude/`, `.agents/` (agent tooling tied to a private setup; not reusable under this licence without a review)
- `docs/sources/` (private notes and third-party course material)
- `docs/AUDIT-UX.md`, `docs/RAPPORT-QA-SUIVI.md`, `docs/AMELIORATIONS.md`
- `app/fonts/` (a face whose licence forbids public redistribution)

The script does not rewrite product code. After it runs, repeat the manual steps below if the private tree reintroduced them.

## Sanitise

1. No private design-system package. Tokens live in `app/styles/base/foundations.css`. There is no registry config and no `overrides` block for that package.
2. Fonts are Fontsource packages listed in `NOTICE`. No private font host in `next.config.ts`.
3. Crawler `User-Agent` comes from `CRAWLER_USER_AGENT` or `NEXT_PUBLIC_SITE_URL` (`lib/crawler.ts`).
4. Tests and placeholders use `example.com`, not a real brand domain or a personal email.
5. Docs name no hosting vendor. `.env.example` is in English and lists each secret once.
6. Interface strings go through `messages/fr.json` and `messages/en.json`. Article language is `brand_profiles.content_language`.

## Gate

```bash
bash scripts/check-public.sh
gitleaks detect --source . --no-git --redact --verbose
```

`check-public.sh` fails on the private-name pattern, except:

- a copyright line
- the public repository URL
- `.mcp.json.example`, which must name the Supabase query parameter and the placeholder

Then `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.

Commit the result as new commits on this repository. Do not import the private history.

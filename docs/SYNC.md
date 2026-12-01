# Syncing the public tree

The public repository is a sanitized export. It does not share git history with the private application. Do not push to the private repository from this checkout.

## Export

From a clean checkout of this repository:

```bash
scripts/export-open.sh /path/to/private/tournure
```

The script copies the private worktree, drops the paths below, and refuses to continue if a denylisted string remains. The denylist is assembled in the script so this document does not repeat it. Allowed leftovers are the copyright line and the Supabase MCP placeholder in `.mcp.json.example`.

Review the diff. Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `gitleaks detect --source . --redact`. Then open a pull request here.

## Excluded paths

- `.mcp.json` (it names a real Supabase project). Commit `.mcp.json.example` instead.
- `docs/sources/` (private notes and third-party course material)
- `docs/AUDIT-UX.md`, `docs/RAPPORT-QA-SUIVI.md`, `docs/AMELIORATIONS.md`
- `.DS_Store`
- `.claude/` and `.agents/` (editor agents and vendored skill copies; not required to build or run the app)
- `CLAUDE.md` (internal notes; contributor docs live in this repository in English)
- `skills-lock.json`
- self-hosted font files that are not licensed for redistribution
- `package-lock.json` from the private tree (regenerate with `npm install` against the public registry)
- `.npmrc` (it pointed at a private package registry)

## Sanitize

After the copy:

1. Remove any private package, its registry config, and the `overrides` block that existed only for that package.
2. Point crawler `User-Agent` strings at `CRAWLER_USER_AGENT` or `NEXT_PUBLIC_SITE_URL`.
3. Replace real emails and third-party brand domains in tests and placeholders with `example.com`.
4. Keep interface strings in `messages/fr.json` and `messages/en.json`.
5. Run the denylist check at the end of `scripts/export-open.sh`.

## Gate

```bash
gitleaks detect --source . --redact --exit-code 1
```

CI runs the same scan on pull requests.

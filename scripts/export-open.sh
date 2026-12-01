#!/usr/bin/env bash
# Copy a private Tournure worktree into this public checkout.
# Read-only on the source. Does not push anywhere.
set -euo pipefail

SRC="${1:-}"
if [[ -z "$SRC" || ! -d "$SRC" ]]; then
  echo "Usage: scripts/export-open.sh /path/to/private/tournure" >&2
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

# Denylist, built so this file does not contain the words themselves.
DENY="$(printf '%s%s|%s%s|%s%s|%s%s|project_%s' \
  'that' 'much' \
  'mar' 'conte' \
  'gra' 'nola' \
  'host' 'inger' \
  'ref')"

tar -C "$SRC" \
  --exclude '.git' \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude '.agents' \
  --exclude '.claude' \
  --exclude 'skills-lock.json' \
  --exclude 'CLAUDE.md' \
  --exclude '.npmrc' \
  --exclude '.mcp.json' \
  --exclude 'package-lock.json' \
  --exclude '.DS_Store' \
  --exclude 'docs/sources' \
  --exclude 'docs/AUDIT-UX.md' \
  --exclude 'docs/RAPPORT-QA-SUIVI.md' \
  --exclude 'docs/AMELIORATIONS.md' \
  --exclude 'app/fonts' \
  -cf - . | tar -C "$STAGE" -xf -

if command -v rg >/dev/null 2>&1; then
  HITS="$(rg -i -n "$DENY" "$STAGE" || true)"
else
  HITS="$(grep -R -n -i -E "$DENY" "$STAGE" || true)"
fi

# Copyright lines and the MCP example placeholder are expected.
FILTERED="$(printf '%s\n' "$HITS" | grep -v -i -E 'Copyright|mcp.json.example' || true)"
if [[ -n "${FILTERED// }" ]]; then
  echo "Denylist matches remain:" >&2
  printf '%s\n' "$FILTERED" >&2
  exit 1
fi

echo "Staged export in $STAGE"
echo "Review it, then copy the files you intend to commit into $ROOT"
echo "Regenerate the lockfile with npm install. Run tests, typecheck, lint, build and gitleaks."

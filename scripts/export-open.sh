#!/usr/bin/env bash
# Copy a private checkout into a public worktree. Does not touch the source git repo.
# Usage: PRIVATE_SRC=/path/to/private PUBLIC_DEST=/path/to/open bash scripts/export-open.sh
set -euo pipefail

: "${PRIVATE_SRC:?Set PRIVATE_SRC to the private checkout}"
: "${PUBLIC_DEST:?Set PUBLIC_DEST to the public worktree}"

if [ ! -d "$PRIVATE_SRC" ]; then
  echo "PRIVATE_SRC is not a directory"
  exit 1
fi
mkdir -p "$PUBLIC_DEST"

tar -C "$PRIVATE_SRC" \
  --exclude '.git' \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude '.mcp.json' \
  --exclude '.npmrc' \
  --exclude '.DS_Store' \
  --exclude 'package-lock.json' \
  --exclude 'skills-lock.json' \
  --exclude 'CLAUDE.md' \
  --exclude '.claude' \
  --exclude '.agents' \
  --exclude 'docs/sources' \
  --exclude 'docs/AUDIT-UX.md' \
  --exclude 'docs/RAPPORT-QA-SUIVI.md' \
  --exclude 'docs/AMELIORATIONS.md' \
  --exclude 'app/fonts' \
  -cf - . | tar -C "$PUBLIC_DEST" -xf -

find "$PUBLIC_DEST" -name '.DS_Store' -delete

echo "Copied. Run the sanitise steps in docs/SYNC.md, then:"
echo "  bash scripts/check-public.sh"
echo "  gitleaks detect --source . --no-git --redact"

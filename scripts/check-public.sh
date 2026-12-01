#!/usr/bin/env bash
# Fails when a private marker is still in the tree.
# Copyright lines, links to this repository, and the MCP example placeholder are allowed.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"

pattern=$(printf '%s%s|%s%s|%s%s|%s%s|project_%s' that much mar conte gra nola host inger ref)
org=$(printf '%s%s' THAT MUCH)
repo_url="github.com/${org}/Open_tournure"

fail=0
while IFS= read -r line; do
  [ -n "$line" ] || continue
  file=${line%%:*}
  rest=${line#*:}
  rest=${rest#*:}
  if printf '%s' "$rest" | grep -qi 'copyright'; then
    continue
  fi
  scrubbed=$(printf '%s' "$rest" | sed "s|${repo_url}||gI")
  if [ "$file" = "./.mcp.json.example" ] || [ "$file" = ".mcp.json.example" ]; then
    query=$(printf 'project_%s' ref)
    placeholder=$(printf 'SUPABASE_%s' "$query")
    scrubbed=$(printf '%s' "$scrubbed" | sed -E "s/${query}//gI; s/${placeholder}//gI")
  fi
  if printf '%s' "$scrubbed" | grep -qiE "$pattern"; then
    printf '%s\n' "$line"
    fail=1
  fi
done < <(grep -RInE -i "$pattern" \
  --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.next \
  --exclude-dir=coverage --exclude=check-public.sh --exclude='*.tsbuildinfo' \
  . || true)

if [ "$fail" -ne 0 ]; then
  echo "Public-tree check failed."
  exit 1
fi
echo "Public-tree check passed."

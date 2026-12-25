#!/usr/bin/env bash
# `supabase db push` refuses a migration history that was rewritten or filled in
# out of order, so catch both on the pull request instead of during the deploy.
# Usage: check-migrations.sh <base commit>
set -euo pipefail
base=$1
dir=supabase/migrations

removed=$(git diff --no-renames --name-only --diff-filter=D "$base...HEAD" -- "$dir")
if [[ -n $removed ]]; then
  printf 'Do not delete or rename a migration that is on main:\n%s\n' "$removed"
  exit 1
fi

newest=$(git ls-tree --name-only "$base" "$dir/" | sort | tail -n 1)
status=0
for file in $(git diff --no-renames --name-only --diff-filter=A "$base...HEAD" -- "$dir"); do
  if [[ ! $file > $newest ]]; then
    echo "$file must be dated after $newest"
    status=1
  fi
done
exit $status

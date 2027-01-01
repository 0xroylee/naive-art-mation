#!/usr/bin/env bash
# Exercise the real starter in isolation, including a second create over existing work.
set -euo pipefail
cli="$PWD/bin/naiveit"
game=$(mktemp -d)
trap 'rm -rf "$game"' EXIT
"$cli" create "$game"
cd "$game"
"$cli" check
printf '\n// user edit\n' >> src/script.ts
if "$cli" create .; then
  echo 'Creating a game over an existing project must fail' >&2
  exit 1
fi
grep -Fxq '// user edit' src/script.ts

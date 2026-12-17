#!/bin/sh
# The border checks of iso-engine/ in one place. Run from anywhere:
#   sh iso-engine/.agent/check-border.sh
# Exit code 0 = clean. Suggested pre-commit hook: call this script.
cd "$(dirname "$0")/../.." || exit 2
fail=0
check() { # name, grep output that must be empty
  if [ -n "$2" ]; then echo "FAIL: $1"; echo "$2"; fail=1; else echo "ok:   $1"; fi
}

check "libs/ imports nothing from iso-engine/, @iso-web or apps/" \
  "$(grep -rnE "from [\"'].*(iso-engine|@iso-game|@iso-web|/apps/)" libs --include='*.ts' | grep -v '/tests/')"

check "iso-engine/ has no Deno.*, oak, document. or @iso-web (code, not comments)" \
  "$(grep -rnE "Deno\.|oak|document\.|@iso-web" iso-engine --include='*.ts' \
      --exclude-dir=tests --exclude-dir=.agent | grep -vE ':[0-9]+:\s*(//|\*|/\*)')"

check "no module global for the services (getInstance) outside persistence/ and runtime/services.ts" \
  "$(grep -rn "getInstance()" iso-engine --include='*.ts' --exclude-dir=tests \
      | grep -v "iso-engine/map/persistence/\|iso-engine/runtime/services.ts" \
      | grep -vE ":[0-9]+:\s*(//|\*|/\*)")"

check "no relative path into iso-engine/ from the apps (use @iso-game/)" \
  "$(grep -rnE "from [\"'](\.\./)+iso-engine/" apps --include='*.ts' | grep -v other-tools)"

# The rules written as tests: protocol border, no server code, layers.
deno test -A iso-engine/tests libs/engine/tests iso-engine/map/tests apps/game-iso/tests >/dev/null 2>&1 \
  && echo "ok:   deno tests (engine, map and protocol)" \
  || { echo "FAIL: deno test -A iso-engine/tests libs/engine/tests iso-engine/map/tests apps/game-iso/tests"; fail=1; }

exit $fail

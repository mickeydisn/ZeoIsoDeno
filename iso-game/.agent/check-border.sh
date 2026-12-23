#!/bin/sh
# The border checks of iso-game/ in one place. Run from anywhere:
#   sh iso-game/.agent/check-border.sh
# Exit code 0 = clean. Suggested pre-commit hook: call this script.
cd "$(dirname "$0")/../.." || exit 2
fail=0
check() { # name, grep output that must be empty
  if [ -n "$2" ]; then echo "FAIL: $1"; echo "$2"; fail=1; else echo "ok:   $1"; fi
}

check "libs/ imports nothing from iso-game/, @game-page or apps/" \
  "$(grep -rnE "from [\"'].*(iso-game|@iso-game|@game-page|/apps/)" libs --include='*.ts' | grep -v '/tests/')"

check "iso-game/ (outside 3d/) has no Deno.*, oak, document., three.js or @game-page (code, not comments)" \
  "$(grep -rnE "Deno\.|oak|document\.|@game-page|from [\"']three|/3d/" iso-game --include='*.ts' \
      --exclude-dir=tests --exclude-dir=.agent --exclude-dir=3d | grep -vE ':[0-9]+:\s*(//|\*|/\*)')"

check "no module global for the services (getInstance) outside persistence/ and runtime/services.ts" \
  "$(grep -rn "getInstance()" iso-game --include='*.ts' --exclude-dir=tests \
      | grep -v "iso-game/map/persistence/\|iso-game/runtime/services.ts" \
      | grep -vE ":[0-9]+:\s*(//|\*|/\*)")"

check "no relative path into iso-game/ from the apps (use @iso-game/)" \
  "$(grep -rnE "from [\"'](\.\./)+iso-game/" apps --include='*.ts' | grep -v other-tools)"

# The rules written as tests: protocol border, no server code, layers.
DENO_JOBS=4 deno test -A --no-lock --parallel iso-game libs/engine/map libs/tests apps/game-iso apps/game-iso2 >/dev/null 2>&1 \
  && echo "ok:   deno tests (engine, map and protocol)" \
  || { echo "FAIL: deno test -A --no-lock iso-game libs/engine/map libs/tests apps/game-iso apps/game-iso2"; fail=1; }

exit $fail

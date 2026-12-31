#!/bin/bash
# Puts the dungeon games as they are in the working tree (committed or not) on the Wi-Fi, port 8098, for the phone.
# bash agent-tools/browser-trials/dungeonWifi.sh      (from anywhere in the repo; about 10 s)
# Prints the address. The server that runs already is kept, whoever started it: only its files are replaced.
set -euo pipefail
PORT=8098
cd "$(git rev-parse --show-toplevel)"
KEEP="$HOME/Library/Caches/zeoiso-dungeon-wifi"
mkdir -p "$KEEP/site"

# one agent at a time: two copies at once would mix two versions
LOCK="$KEEP/lock"
for i in $(seq 1 60); do
  mkdir "$LOCK" 2>/dev/null && break
  [ "$i" = 60 ] && { echo "Another agent is still copying (or stopped half way: then remove $LOCK)"; exit 1; }
  sleep 1
done
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"; rmdir "$LOCK"' EXIT

# built aside first: what does not build never replaces what works
deno check --quiet apps/demo-dungeon/web/js/main.ts
deno run -A --no-lock apps/demo-dungeon/pages.ts "$TMP/site"
test -s "$TMP/site/demo-dungeon/js/main.js"

PID=$(lsof -nP -tiTCP:$PORT -sTCP:LISTEN | head -1 || true)
if [ -n "$PID" ]; then
  ARGS=$(ps -ww -o command= -p "$PID")
  DIR=$(sed -nE 's/.*--directory (.+)$/\1/p' <<<"$ARGS")
  IP=$(sed -nE 's/.*--bind ([0-9.]+).*/\1/p' <<<"$ARGS")
  if [[ "$ARGS" != *http.server* || ! -d "$DIR" || -z "$IP" ]]; then
    echo "Port $PORT is held by something else, nothing was changed: $ARGS"; exit 1
  fi
else
  DIR="$KEEP/site"
  IP=$(ipconfig getifaddr en0 || ipconfig getifaddr en1) || { echo "No Wi-Fi address"; exit 1; }
fi
rsync -a "$TMP/site/" "$DIR/"
if [ -z "$PID" ]; then
  nohup python3 -m http.server $PORT --bind "$IP" --directory "$DIR" >"$KEEP/server.log" 2>&1 </dev/null &
  sleep 1
fi

# what the phone gets is what was just built
URL="http://$IP:$PORT/demo-dungeon/"
curl -sf "${URL}js/main.js" | cmp - "$TMP/site/demo-dungeon/js/main.js" || { echo "$URL does not serve the new version"; exit 1; }
echo "On the Wi-Fi: $URL"

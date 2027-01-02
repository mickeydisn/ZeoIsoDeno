---
name: publish-dungeon-page
description: Use only when the user asks to put the dungeon games (demo-dungeon, « la page », « en ligne ») on the web. Builds the page and pushes it on gh-pages.
---
# Publish the dungeon page

https://mickeydisn.github.io/ZeoIsoDeno/demo-dungeon/ is the branch `gh-pages`: plain files written by `apps/demo-dungeon/pages.ts`.

## When to use / not
- **Only when the user says so, each time.** A commit or a push of the code publishes nothing (no automatic action
  since 30/12/2026).
- It publishes what is committed (`HEAD`), not the files being changed. Commit first, if the user agrees.

## Commands (bash, from the root, all in one go)
```bash
set -e
ROOT=$(git rev-parse --show-toplevel); REMOTE=$(git remote get-url origin); SHA=$(git rev-parse HEAD)
TMP=$(mktemp -d); mkdir "$TMP/src"
# 1. the committed code alone, without the work of the other sessions
git archive HEAD deno.json libs iso-game apps/demo-dungeon iso-config/asset-voxel-building-kit iso-config/game-rules iso-config/game-sounds | tar x -C "$TMP/src"
# 2. the page (a few seconds); the folder must be new
(cd "$TMP/src" && deno run -A --no-lock apps/demo-dungeon/pages.ts "$TMP/site")
test -s "$TMP/site/demo-dungeon/index.html" && test -s "$TMP/site/demo-dungeon/js/main.js"
# 3. one commit that takes the place of the one before: the branch never grows
git fetch -q origin gh-pages; WAS=$(git rev-parse FETCH_HEAD)
cd "$TMP/site" && git init -q -b gh-pages && git add -A && git commit -qm "Site of $SHA"
git push --force-with-lease=gh-pages:$WAS "$REMOTE" gh-pages
cd "$ROOT"
```
To try without publishing: leave out the `git push` line.

## Check
1. GitHub then runs its own « pages build and deployment », about one minute:
   `curl -s "https://api.github.com/repos/mickeydisn/ZeoIsoDeno/actions/runs?branch=gh-pages&per_page=1" | jq '.workflow_runs[0] | {status, conclusion, created_at}'`
2. `curl -sI https://mickeydisn.github.io/ZeoIsoDeno/demo-dungeon/ | grep -i last-modified` gives the new hour.
3. Browsers keep the old page up to 10 minutes. On an iPhone: close the application, open it again.

## If it does not come
- `queued` for more than a few minutes: GitHub gives no machine; the code is not the cause. `gh` is not signed in here: the
  user cancels the old runs on https://github.com/mickeydisn/ZeoIsoDeno/actions, and looks at Settings → Billing.
- `Module not found` at step 2: the game imports a new folder; add it to `git archive`.
- `.github/workflows/pages.yml` does the same from GitHub (Actions → pages → Run workflow), but the button only shows
  once that file is on `main`, and an agent cannot press it.

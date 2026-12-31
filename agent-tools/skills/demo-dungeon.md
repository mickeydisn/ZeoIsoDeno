---
name: demo-dungeon
description: Use for any work on the dungeon games (apps/demo-dungeon, « démo donjon », « le donjon », « le Wi-Fi », port 8098). How to change them, show them on the user's phone, push the code and put the page online.
---
# Work on the dungeon games

`apps/demo-dungeon/README.md` says what each file does: read only the part you need.

## Three places, three processes
| Where | What is in it | When | How |
|---|---|---|---|
| Computer, http://localhost:8090/demo-dungeon/ | the files being changed | always, by itself (main server) | nothing to do |
| Wi-Fi, port **8098**, the user's phone | a built copy of the files being changed, committed or not | **at the end of each job here, without being asked** | the command below |
| Web, https://mickeydisn.github.io/ZeoIsoDeno/demo-dungeon/ | what is committed | **only when the user asks, each time** | « Put it online » below |

## 1. The Wi-Fi
```bash
bash agent-tools/browser-trials/dungeonWifi.sh
```
It checks the types, builds the page aside with `pages.ts` (the same builder as the web), copies it into the folder the
server on 8098 serves, and checks that this version is served. Give the user the address it prints (it changes with the Wi-Fi).
- **One way for all agents**: never another port, another server or a copy by hand. The server that runs is kept, even if
  another session started it; if there is none (after a restart), the script starts one.
- It takes the whole working tree, so the unfinished work of the other sessions too. If the types or the build fail, the old
  version stays: say so, and do not mend the files of another session.
- The phone must be on the same Wi-Fi, and the page reloaded.
- A new worker must be in `WORKERS` of `pages.ts`; a new `api/` answer in `serve.ts` and in `pages.ts`. Else it works on 8090 and not on 8098.

## 2. Push the code on Git (only when the user asks)
1. `git status --short`: other sessions share the tree. Add your own files by name, never `git add -A` or `git add .`;
   a file that another session changed too: ask.
2. Tests of what changed: `deno test -A --no-check --reporter=dot apps/demo-dungeon/tests/<name>_test.ts`.
3. Commit with a French message that starts with « Démo donjon : », then `git push origin <current branch>`.

**A push of the code does not put the page online.**

## 3. Put it online (only when the user asks)
Follow [publish-dungeon-page](publish-dungeon-page.md), which has the commands. In short:
1. Commit first: it publishes `HEAD`, not the files being changed. What is seen on the Wi-Fi may not be in it.
2. The commands build the page and push it on the branch `gh-pages`. **This push is what starts the action** « pages build and
   deployment » of GitHub, about one minute. There is no button to press.
3. Check the action, then the page (section « Check » there), and only then say that it is online.

`.github/workflows/pages.yml` does the same from the site of GitHub (Actions → pages → Run workflow), but the button only shows
once that file is on `main`. `gh` is not signed in here, so an agent cannot press it.

## Report
What changed, the tests, the Wi-Fi address, and whether it is committed, pushed, online: three different things.

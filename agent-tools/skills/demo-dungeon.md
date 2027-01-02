---
name: demo-dungeon
description: Use for any work on the dungeon games (apps/demo-dungeon, « démo donjon », « le donjon », « le Wi-Fi », port 8098). How to change them, show them on the user's phone, push the code and put the page online.
---
# Work on the dungeon games

`apps/demo-dungeon/README.md` says what each file does: read only the part you need.
Things of the games, decks, links between games, the page « Documentation »: [dungeon-docs](dungeon-docs.md) first.

## Three places
| Where | What is in it | When | How |
|---|---|---|---|
| Computer, http://localhost:8090/demo-dungeon/ | the files being changed | always (main server) | nothing to do |
| Wi-Fi, port **8098**, the user's phone | a built copy of the files being changed, committed or not | **at the end of each job here, without being asked** | section 1 |
| Web, https://mickeydisn.github.io/ZeoIsoDeno/demo-dungeon/ | what is committed | **only when the user asks, each time** | section 3 |

## 1. The Wi-Fi
```bash
bash agent-tools/dungeon/dungeonWifi.sh
```
It checks the types, builds the page aside (same builder as the web), copies it into the folder served on 8098
and checks it. Give the user the address it prints (it changes with the Wi-Fi).
- **One way for all agents**: never another port, server or copy by hand. A running server is kept, even from
  another session; if there is none, the script starts one.
- It takes the whole working tree, with the other sessions' unfinished work. If types or build fail, the old
  version stays: say so, do not mend another session's files.
- The phone must be on the same Wi-Fi, and the page reloaded.
- A new worker must be in `WORKERS` of `apps/demo-dungeon/pages.ts`; a new `api/` answer in
  `apps/demo-dungeon/serve.ts` and in `pages.ts`. Else it works on 8090, not on 8098.

## 2. Push the code (only when the user asks)
1. `git status --short`: add your own files by name, never `git add -A` or `git add .`; a file that another
   session changed too: ask.
2. Tests of what changed: `deno test -A --no-check --reporter=dot apps/demo-dungeon/tests/<name>_test.ts`.
3. Commit with a French message starting with « Démo donjon : », then `git push origin <current branch>`.

**A push of the code does not put the page online.**

## 3. Put it online (only when the user asks)
Follow [publish-dungeon-page](publish-dungeon-page.md). It publishes `HEAD`, not the files being changed: commit
first. Say "online" only after its « Check » section passed.

## Report
What changed, the tests, the Wi-Fi address, and whether it is committed, pushed, online: three different things.

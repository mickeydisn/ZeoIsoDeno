---
name: try-interface
description: Use only when the task asks to see the 2D page or its drawing in a browser.
---
# Try the interface

## When to use / not
- Only on request. The owner does not want browser checks or screenshots otherwise: code tests are enough.
- One picture unless more are asked.

## Commands
Browser: an installed Chrome or Edge is found on Windows, Mac and Linux (`browser-trials/browser.ts`); `EDGE_PATH` wins.

| Command (from `agent-tools/browser-trials/`, with `deno run -A --no-lock --no-check`) | Does |
|---|---|
| `serveur.ts <repo root> [8105]` | server of game and editors; start it first |
| `deno run ... serveur.ts` then `debut.ts <port> <shots>` | title, walk, gather, save, load |
| `menus.ts desktop` or `phone` | every menu (server on 8105) |
| `newInAge.ts <port> <shots> <age> [1/2] [ids]` | what an age brings, under 4 min (needs kept games) |
| `effects.ts <port> <shots> shots\|stress\|same <age...>` | visual effects |
| `kept.ts` / `keptSpeed.ts <port> <shots> <game.json.gz>...` | kept games drawn; speed |
| `ouvrages.ts <part> <port> <shots>` | works on water, 5 min per part |
| `pageSteps.ts <url> <folder> name=js...` | any page: scripts, pictures, errors, overflows |
| `menuServer.ts [8129]` | interface trial page `ui-trial/` (page route changed on 30/12, untried) |
| `scene/server.ts [8123]`, `scene/measure.ts`, `scene/sheets/pictures.ts <folder>` | drawing alone on a false town; measure takes about 1 min |

Other trials (one per subject) are listed in `agent-tools/browser-trials/README.md`; each file header gives its arguments.

## Reads and writes
Reads configs and `img/`. Pictures go to the folder you give (or `SHOTS`, default a temp folder).
`serveur.ts` serves the editors too: the city editor can save configs.

## Memory
`../memory/interface.md`, `iso-game/.agent/builder/STORY_001.md` (checks done by hand),

## Pitfalls
- `serveur.ts` reads the repo given as argument, not its own folder.
- Trials use the real mouse: keep the window size they set. GPU flags follow the system.
- `menus.ts` has 2 type errors: run with `--no-check`.
- Always open the browser with `launchBrowser` (`agent-tools/browser-trials/browser.ts`), also from a scratch script: it closes
  Chrome by itself when the script ends or is killed. Never start Chrome by hand: 23 forgotten ones once filled the memory.
- Stop the server before you end.

## Hand back
The `ok` / `BAD` lines, one picture path, page errors. Pictures stay outside the repo.

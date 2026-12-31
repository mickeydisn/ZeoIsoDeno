---
name: try-interface
description: Use only when the task asks to see the 2D page or its drawing in a browser.
---
# Try the interface

Use only on request: the owner does not want browser checks or screenshots otherwise, code tests are enough.
One picture unless more are asked. Exception: tasks about panels ([check-panels](check-panels.md)) or speed
([measure-speed](measure-speed.md)) may open their headless Chrome.

## Commands
| Script in `agent-tools/browser-trials/` (`deno run -A --no-lock --no-check agent-tools/browser-trials/<script>`) | Does |
|---|---|
| `serveur.ts <repo root> [8105]` | server of game and editors; start it first |
| `debut.ts <port> <shots>` | title, walk, gather, save, load |
| `menus.ts desktop` or `phone` | every menu (server on 8105) |
| `newInAge.ts <port> <shots> <age> [1/2] [ids]` | what an age brings, under 4 min (needs kept games) |
| `effects.ts <port> <shots> shots\|stress\|same <age...>` | visual effects |
| `kept.ts`, `keptSpeed.ts <port> <shots> <game.json.gz>...` | kept games drawn; speed |
| `ouvrages.ts <part> <port> <shots>` | works on water, 5 min per part |
| `pageSteps.ts <url> <folder> name=js...` | any page: scripts, pictures, errors, overflows |
| `menuServer.ts [8129]` | interface trial page `ui-trial/` (not checked since its route changed, 30/12) |
| `scene/server.ts [8123]`, `scene/measure.ts`, `scene/pictures.ts <folder>` | drawing alone on a false town; measure takes about 1 min |

Other trials (one per subject): [the browser-trials README](../browser-trials/README.md); each file header gives
its arguments. Pictures go to the folder you give (or `SHOTS`, default a temp folder).

## Traps
- Open the browser only with `launchBrowser` of `agent-tools/browser-trials/browser.ts`, also from a scratch script:
  it closes Chrome when the script ends or is killed. Never start Chrome by hand (23 forgotten ones once filled
  the memory). It finds Chrome or Edge; `EDGE_PATH` wins.
- `serveur.ts` reads the repo given as argument, not its own folder. It serves the editors too: the city editor
  can save configs.
- Trials use the real mouse: keep the window size they set.
- `menus.ts` has 2 type errors: run with `--no-check`.
- Stop the server before you end.

## See also
[interface](../memory/interface.md); checks done by hand: `iso-game/.agent/builder/STORY_001.md`.

## Hand back
The `ok` / `BAD` lines, one picture path, page errors. Pictures stay outside the repo.

---
name: try-interface
description: Use only when the task asks to see the 2D page or its drawing in a browser.
---
# Try the interface

Use only on request: the owner does not want browser checks or screenshots otherwise, code tests are enough.
One picture unless more are asked. Exception: tasks about panels ([check-panels](check-panels.md)) or speed
([measure-speed](measure-speed.md)) may open their headless Chrome.

## Commands
`D` = `deno run -A --no-lock --no-check --config deno.json`. `<save>`: a `.json` or `.json.gz` of a game, only read.

| Command | Does |
|---|---|
| `D agent-tools/shared/server.ts . [8105]` | server of game and editors; start it first |
| `D agent-tools/panels/trials/start.ts <port> <shots>` | title, walk, gather, save, load |
| `D agent-tools/panels/trials/menus.ts desktop` or `phone` | menus of the creation mode (server on 8105) |
| `D agent-tools/panels/trials/sounds.ts <port> <shots> <save>` | sounds asked by the page |
| `D agent-tools/display/kept.ts <port> <shots> <save>...` | a save by day, night, near, far, in the rain |
| `D agent-tools/display/effects.ts <port> <shots> shots\|stress\|same <save>...` | visual effects |
| `D agent-tools/shared/pageSteps.ts <url> <folder> name=js...` | any page: scripts, pictures, errors, overflows |
| `D agent-tools/panels/trial-page/server.ts [8129]` | the interface alone on a false land |
| `D agent-tools/display/scene/measure.ts`, `scene/pictures.ts <folder>` | drawing alone on a false town, about 1 min |

A window of the game: `agent-tools/panels/run.ts --only=<panel>` ([check-panels](check-panels.md)). Something new to try with
the mouse: write it with `openGame` and `Player` of `agent-tools/shared/player.ts`.

## Traps
- Open the browser only with `launchBrowser` of `agent-tools/shared/browser.ts`, also from a scratch script:
  it closes Chrome when the script ends or is killed. Never start Chrome by hand (23 forgotten ones once filled
  the memory). It finds Chrome or Edge; `EDGE_PATH` wins.
- `server.ts` reads the repo given as argument, not its own folder. It serves the editors too: the city editor
  can save configs.
- Trials use the real mouse: keep the window size they set.
- Stop the server before you end.

## See also
[interface](../memory/interface.md); checks done by hand: `iso-game/.agent/builder/STORY_001.md`.

## Hand back
The `ok` / `BAD` lines, one picture path, page errors. Pictures stay outside the repo.

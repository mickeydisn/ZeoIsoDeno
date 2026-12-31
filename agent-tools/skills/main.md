---
name: main
description: Entry skill of agent-tools. Read first to pick the skill and the command for a job on this repo.
---
# Start here

ZeoIsoDeno: an isometric tile game ("Iso game 2", `apps/game-iso2`, 2D) with seven ages, and its editor apps.
Deno and TypeScript. Shared code `libs/`, configs `iso-config/`, saves `iso-saves/`. Run every command from the
root of the repo.

## Je veux… / I want to…
| I want to… | Path or command |
|---|---|
| change a building price | `iso-config/game-rules/age*.json`, `builds[].cost` ([which file wins](../memory/rules-and-balance.md)) |
| fix pixel snapping, trembling | `onPx` in `iso-game/render/scene/camera/screen.ts`; `slip.ts`, `glide.ts` beside it |
| see if blocks shift by 1 px while walking | `deno run -A --no-lock --no-check --config deno.json agent-tools/checks/pixelShift.ts <save.json>` ([measure-speed](measure-speed.md)) |
| change the minimap | play: `libs/web/gameUi/map/followMap.ts`; creation mode (only if asked): `apps/game-iso2/web/js/page/hud/minimap.ts` |
| draw one building | `deno run -A --no-lock --no-check --config deno.json agent-tools/pictures/building.ts <id> <out.png> [seed]` |
| technologies: list, graph | list: `unlocks` in `iso-config/game-rules/age*.json`; graph: `/quarter-inventory/` (Savoirs), in game `libs/web/gameUi/research/` |
| report on a saved game | `deno run -A --no-lock --no-check apps/game-mayor/tools/report.ts <save> --observe` |
| add a sound, or change when it plays | `iso-config/game-sounds/` and [sound](../memory/sound.md) |
| check configs, types | `deno task configs:check`, `deno task check [app...]` |
| server writing a save | `libs/server/saves/store.ts` (routes: `libs/server/saves/routes.ts`) |
| add an app to the shared menu | `APP_LINKS` in `libs/web/appNav.ts` (new app: `apps/.agent/app-builder/AGENT.md`, `webServer.ts`) |
| 2D creation mode against play | `apps/game-iso2/README.md` |
| test the quarters engine | `libs/engine/game/tests/quarters5_test.ts`, `quarters6_test.ts`, `quarter_heights_test.ts`, `apps/game-rules/tests/quarters_balance_test.ts` |

## Jobs
| Job | Skill | First command |
|---|---|---|
| check code, types, tests | [check-code](check-code.md) | `deno test -A --no-check --reporter=dot <test files>` |
| check a config | [check-code](check-code.md) | `deno task configs:check` |
| simulate a game, play an age | [simulate-game](simulate-game.md) | `deno run -A --no-lock agent-tools/maire-equilibre/whole_game.ts` |
| judge the rules, find waits | [check-balance](check-balance.md) | `deno task rules:analyze` |
| read a game report, find the cause, propose fixes | [read-game-report](read-game-report.md) | `deno run -A --no-lock --no-check apps/game-mayor/tools/report.ts <save file> --observe` |
| see which goods are used too much or too little in real games | [check-balance](check-balance.md) | `deno run -A --no-check agent-tools/maire-equilibre/resources.ts <round folder>` |
| change or unblock the mayor, play the 12-land round, report it | [update-mayor](update-mayor.md) | read the skill first: no game while coding |
| work on the trading outposts, check where they stand | [memoire](../base-echange/memoire.md) | `deno run -A --no-check agent-tools/base-echange/placement.ts` |
| judge how the mayor's towns look | [town-council](town-council.md) | `deno run -A --no-check agent-tools/maire-equilibre/moments.ts` |
| measure display speed, stutter | [measure-speed](measure-speed.md) | `deno run -A --no-lock --no-check --config deno.json agent-tools/display-speed/lag.ts <out> <save.json> light walk` |
| picture of a building, place or board | [make-pictures](make-pictures.md) | one building: `agent-tools/pictures/building.ts` |
| bring the picture archive up to date, sort it | [update-picture-archive](update-picture-archive.md) | `python3 agent-tools/pictures/archivePictures.py` |
| see every panel of the game, its code and what is wrong on it | [check-panels](check-panels.md) | `deno run -A --no-lock --no-check --config deno.json agent-tools/panels/run.ts` |
| see the page in a browser (only when asked) | [try-interface](try-interface.md) | `deno run -A --no-lock --no-check --config deno.json agent-tools/browser-trials/serveur.ts .` |
| work on the dungeon games, show them on the phone (Wi-Fi, 8098) | [demo-dungeon](demo-dungeon.md) | `bash agent-tools/browser-trials/dungeonWifi.sh` |
| put the dungeon page on the web (only when asked) | [publish-dungeon-page](publish-dungeon-page.md) | read the skill first: it pushes on `gh-pages` |
| design of the seven ages | [refonte-ages](refonte-ages.md) | read the skill first: the scripts write |

Elsewhere: module docs `apps/home/.agent/doc/SKILL-refrech-doc.md`, big plan
`apps/home/.agent/big-plan/SKILL-refrech-big-plan.md`, where a file goes `.agent/cleaner/SKILL-clean-structure.md`.

## Rules
- `CLAUDE.md` first: only what was asked, no browser or screenshot unless asked, short report.
- One heavy run at a time, with `nice -n 15`; stop your own processes.
- Outputs go outside the repo (scratchpad) unless the skill says otherwise.
- Never read in full `iso-saves/`, `iso-config/asset-composer/`, `grow_home4.json`; never touch the player's saves.
- No git command that undoes (`checkout`, `stash`, `reset`): other sessions share the tree.
- Before the job, read its subject in [../memory/](../memory/README.md).

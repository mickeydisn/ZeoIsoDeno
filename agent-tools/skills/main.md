---
name: main
description: Entry skill of agent-tools. Read first to pick the skill and the command for a job on this repo.
---
# Start here

ZeoIsoDeno: an isometric tile game ("Iso game 2", `apps/game-iso2`, 2D) with seven ages, and its editor apps.
Deno and TypeScript. Shared code `libs/`, configs `iso-config/`, saves `iso-saves/`. Run every command from the
root of the repo.

## Where is it in the code?
| I want to… | Path |
|---|---|
| change a building price | `iso-config/game-rules/age*.json`, `builds[].cost` ([which file wins](../memory/rules-and-balance.md)) |
| fix pixel snapping, trembling | `onPx` in `iso-game/render/scene/camera/screen.ts`; `slip.ts`, `glide.ts` beside it |
| see if blocks shift by 1 px while walking | `deno run -A --no-lock --no-check --config deno.json agent-tools/display/pixelShift.ts <save.json>` ([measure-speed](measure-speed.md)) |
| change the minimap | play: `libs/web/gameUi/map/followMap.ts`; creation mode (only if asked): `apps/game-iso2/web/js/page/hud/minimap.ts` |
| technologies: list, graph | list: `unlocks` in `iso-config/game-rules/age*.json`; graph: `/quarter-inventory/` (Savoirs), in game `libs/web/gameUi/research/` |
| add a sound, or change when it plays | `iso-config/game-sounds/` and [sound](../memory/sound.md) |
| server writing a save | `libs/server/saves/store.ts` (routes: `libs/server/saves/routes.ts`) |
| add an app to the shared menu | `APP_LINKS` in `libs/web/appNav.ts` (new app: `apps/.agent/app-builder/AGENT.md`, `webServer.ts`) |
| 2D creation mode against play | `apps/game-iso2/README.md` |
| test the quarters engine | `libs/engine/game/tests/quarters5_test.ts`, `quarters6_test.ts`, `quarter_heights_test.ts`, `apps/game-rules/tests/quarters_balance_test.ts` |

## Jobs
`D` = `deno run -A --no-lock --no-check --config deno.json`. Every script: the README of its folder, listed in [../README.md](../README.md).

| Job | Skill | First command |
|---|---|---|
| check code, types, tests, configs | [check-code](check-code.md) | `deno test -A --no-check --reporter=dot <test files>` |
| simulate a game, play an age | [simulate-game](simulate-game.md) | `D agent-tools/mayor/play/wholeGame.ts` |
| judge the rules, find waits, goods used too much or too little | [check-balance](check-balance.md) | `deno task rules:analyze` |
| read a game report, find the cause, propose fixes | [read-game-report](read-game-report.md) | `D apps/game-mayor/tools/report.ts <save file> --observe` |
| change or unblock the mayor, play the 12-land round, report it | [update-mayor](update-mayor.md) | read the skill first: no game while coding |
| judge how the mayor's towns look | [town-council](town-council.md) | `D agent-tools/mayor/check/moments.ts` |
| work on the trading outposts | [notes](../mayor/outposts/notes.md) | `D agent-tools/mayor/outposts/placement.ts` |
| measure display speed, stutter, uneven scrolling | [measure-speed](measure-speed.md) | `D agent-tools/display/lag.ts <out> <save.json> light walk` |
| see every panel of the game, its code and what is wrong on it | [check-panels](check-panels.md) | `D agent-tools/panels/run.ts` |
| study the dungeon games: mechanics, loops, effects, their panels | [audit](audit.md) | `D agent-tools/dungeon/audit/run.ts` |
| see the page in a browser (only when asked) | [try-interface](try-interface.md) | `D agent-tools/shared/server.ts .` |
| picture of a building, place or board | [make-pictures](make-pictures.md) | `D agent-tools/pictures/building.ts <id> <out.png>` |
| list all the reports, or write a new HTML report | [notebook](../notebook/skill.md) | `deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts` |
| bring the picture archive up to date, sort it | [update-picture-archive](update-picture-archive.md) | `python3 agent-tools/pictures/archivePictures.py --status` |
| close a job: memory, report, leftovers put away; or archive the pictures | [archive](archive.md) | `git status --short agent-tools` |
| work on the dungeon games, show them on the phone (Wi-Fi, 8098) | [demo-dungeon](demo-dungeon.md) | `bash agent-tools/dungeon/dungeonWifi.sh` |
| the « Documentation » of the dungeon games: a thing, a deck, a link, the page | [dungeon-docs](dungeon-docs.md) | `cd apps/demo-dungeon && deno test -A --no-check --reporter=dot tests/docs_test.ts tests/items_test.ts` |
| put the dungeon page on the web (only when asked) | [publish-dungeon-page](publish-dungeon-page.md) | read the skill first: it pushes on `gh-pages` |

Elsewhere: module docs `apps/home/.agent/doc/SKILL-refrech-doc.md`, big plan
`apps/home/.agent/big-plan/SKILL-refrech-big-plan.md`, where a file goes `.agent/cleaner/SKILL-clean-structure.md`.

## Rules
- `CLAUDE.md` first: only what was asked, no browser or screenshot unless asked, short report.
- One heavy run at a time, with `nice -n 15`; stop your own processes.
- Outputs go outside the repo (scratchpad) unless the skill says otherwise.
- Never read in full `iso-saves/`, `iso-config/asset-composer/`, `grow_home4.json`; never touch the player's saves.
- No git command that undoes (`checkout`, `stash`, `reset`): other sessions share the tree.
- An HTML report for the owner goes in `agent-tools/notebook/<subject>/` ([notebook](../notebook/skill.md)).
- Before the job, read its subject in [../memory/](../memory/README.md).
- A new script: folder of its subject, 3-line header, line in the README there, then `D agent-tools/checks/agentTools.ts`.

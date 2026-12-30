# agent-tools

Scripts, trial pages and tools that are not part of the game or its editors: mostly written by AI agents to test,
simulate, take pictures or make reports. Gathered here on 2026-12-30 so that the owner can sort them.

**How to use these tools: [skills/](skills/README.md)**, one file per job, with commands and memory.

What past agents learned (how to work here, how the project grew, lines of work): [memory/](memory/README.md).

**Nothing in the game or the editors may import from `agent-tools/`** (checked by `.agent/cleaner/check-deps.ts`,
run by `libs/tests/structure_test.ts`). The scripts here may read anything.

New trial, simulation, picture and report scripts go in one of these folders, with a line in the folder's README and a
3-line header (purpose, command, output). Run them from the root of the repo. No big files: split a document that grows.
State: `works` (run on 2026-12-30), `not tried` (at most type-checked), `needs reference games` (the robot's kept games
`apps/game-rules/tests/checkpoints/` were removed: `simulations/age_run.ts` makes them again). "Opinion" is a first guess.

| Folder | What is in it |
|---|---|
| [browser-trials/](browser-trials/README.md) | trials of the 2D page in a headless browser, shared browser and server |
| [display-speed/](display-speed/README.md) | measure smoothness, rules ticks, shaders, night |
| [simulations/](simulations/README.md) | the robot playing without a page |
| [pictures/](pictures/README.md) | pictures and comparison boards |
| [reports/](reports/README.md) | rules analysis, dead code, duplicates, unused kits |
| [checks/](checks/README.md) | compare or rewrite configs from the code |
| [one-shot/](one-shot/README.md) | writers run once |
| [refonte-ages/](refonte-ages/README.md) | design tools of the seven ages |
| [to-sort/](to-sort/README.md) | unused or replaced |
| [to-decide/](to-decide/README.md) | open questions on redundant tools |

## Stays in place (not moved)

| Path | Why |
|---|---|
| `apps/home/tools/checkApps.ts` | `deno task check`, CI |
| `apps/home/essai/pages.ts` | `deno task pages`, CI |
| `apps/game-iso2/tools/lightMasks.ts`, `iso-game/tools/plantVolumes.ts`, `iso-game/tools/pixelPalette.ts` | `deno task lights`, generated code |
| `apps/game-iso2/tools/quarterThumbs.ts` | run by `apps/quarter-inventory/serve.ts` |
| `apps/game-iso2/tools/isoLife/` | bakes sheets used by the asset editors and tests |
| `apps/generator-building-graph/tools/recipes.ts`, `matrix.ts` | `deno task building:*` |
| `apps/asset-voxel-building/tools/bakeSheets.ts` | bakes the sheets the tests check |
| `apps/game-rules/tools/playthrough.ts`, `balance.ts`, `startWalk.ts`, `robot/` | imported by tests (`deno task game:play`) |
| `apps/game-rules/tools/robot_saves.ts` | imported by `robot/`, which the tests use |
| `.agent/cleaner/check-deps.ts` | imported by `libs/tests/structure_test.ts` |

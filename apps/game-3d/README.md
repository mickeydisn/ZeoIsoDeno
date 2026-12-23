# The game in 3D (`/game-3d/`)

The real game: walk, harvest, build and run a village, seen from above. No editor and no render setting here.

## Open it
`deno task start`, then `/game-3d/`. `/game-3d/?direct` walks in without the title screen (used by the browser trials).

## Where things live
| What | Where |
|---|---|
| Rules (pure) and their values | `libs/engine/game/`, `iso-config/game-rules/` (edited in `/game-rules/`) |
| Screen: bag, build list, menus, keys, saves (no 3D) | `libs/web/gameUi/` |
| 3D world: scene, chunks, plants, buildings, characters | `iso-game/3d/`, on top of `libs/3d/` |
| Look of the render | `iso-config/3d-render/default.json` (edited in `/game-world3d/`) |
| What joins them | `web/`: `main.ts` (start, walking keys), `gameView.ts` (frame, mouse, actions), `aiming.ts`, `routeTool.ts`, `tips.ts`, `guideSpot.ts`, `works.ts` (what is built, drawn), `network.ts` (weather, lights, belts), `folk.ts` (citizens' looks), `soundScape.ts`, `stage3d.ts` (the scene as the menus see it) |

An iso version of the game can use the same screen: give `mountMenus` its own `GameStage` and `GameHost`
(`libs/web/gameUi/stage.ts`) and its pictures of the buildings with `useBuildModels` (`libs/web/gameUi/buildIcons.ts`).

## Check
- `tests/`: `deno test -A apps/game-3d libs/web/gameUi iso-game/3d libs/3d`
- `essai/`: trials in a real browser, `deno run -A --no-lock apps/game-3d/essai/all.ts` (see `essai/README.md`)
- Notes: `.agent/GAME.md`

## Tools (`tools/`)
- `writeConfigs.ts`: writes `iso-config/batiments-posables/` from `libs/engine/generator/voxelBuilding/placeable/placeableData.ts` (a test checks that both stay the same).
- `cut-icons.py`: cuts a sheet of icons on a magenta background into `libs/web/itemIconsData.ts`.

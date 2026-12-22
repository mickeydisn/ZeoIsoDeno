# The game added on top of the engine

The 3D world (`apps/game-world3d/`) can be played: « Jouer » puts the player in the world seen from above,
and a small game of camp building runs on the same terrain. This file says what is new, where it lives,
how it hooks into the existing tools, how to run the checks, and which existing files were changed and why.
Read `AGENT.md` of this folder first: it describes the world viewer itself.

## The idea in one picture

```
iso-config/game-rules/age*.json            every number and every text of the game (one file per age; `needs` says which ages it is built on)
        │ read, checked by
libs/engine/game/                          the rules: pure TypeScript, no DOM, no Deno, no three
        │ state = reduce(state, action)    the ONLY way the state changes
apps/game-world3d/web/game/                the page: shows the state, sends what the player asks
        │ draws with
apps/game-world3d/web/*.ts                 the existing 3D world (scene, chunks, flora, player...)
```

Rule of the code: the page shows and asks, only `libs/engine/game` decides. A cost, a reach, who needs a road:
none of it is computed in `apps/`. The rules file is edited with the app `apps/game-rules/` (a normal editor,
mounted like the others).

## Where things are

| Place | What |
| --- | --- |
| `libs/engine/game/` | The rules. `state.ts` (`newGame`, `reduce`: pure, the state given is never changed), `rules.ts` (read and check the rules file), `workers.ts`, `workshops.ts`, `porters.ts`, `jobs.ts` (the citizens at work), `graph.ts` (buildings are nodes, path tiles are links: no path, no work), `flows.ts` (what each item and building makes per minute, and why something stands still), `chain.ts` (the production chain for the editor), `objectives.ts`, `inventory.ts`, `save.ts`. Tests in `tests/`. See `libs/engine/game/RULES.md`. |
| `iso-config/game-rules/age*.json` | The rules, one file per age (settings and texts in age 1): items, recipes, buildings, researches, settings, all texts (French). |
| `apps/game-rules/` | The editor of that file (`serve.ts`, `configFiles.ts`, `web/`), and the tests that play a whole game with a robot (`tests/bot.ts`, `tests/game1.ts`). |
| `apps/game-world3d/web/game/` | The game page: `gameView.ts` (entry: frame loop, mouse and keys, building and path tools), `session.ts` (clock, save, new game), `works.ts` (draws buildings, citizens, ghost and paths in 3D), `hud.ts` and the windows (`bagWindow.ts`, `researchWindow.ts`, `journal.ts`, `flowsPanel.ts`), `menus.ts` (title, pause, settings), `settings.ts` (the keys and options), `aim.ts` (pure aiming), `tutorial*.ts`. |
| `apps/game-world3d/web/placeable*.ts` | The buildings the player can place: `placeableData.ts` is the source; `tools/write-configs.ts` writes it into `iso-config/batiments-posables/` in your formats. |
| `apps/game-world3d/tools/` | `write-configs.ts` (above), `cut-icons.py` (cuts a sheet of icons into `libs/web/itemIconsData.ts`). `apps/generator-map/tools/`: `biome-plants.py` (plants by biome of the `bois-vallee` map), `format-map.ts` (puts map files back in the stable writing). |
| `apps/game-world3d/tests/`, `apps/game-world3d/essai/` | Unit tests of the page's pure parts, and the browser trials. |

## How it hooks into your tools

- **Map generator** (`libs/engine/generator/map/`): the game reads the world through `ChunkWorld` as before. New in the map config: `deposits` (veins of ore by biome: rarity, size, distance from the camp, a first vein guaranteed) and `banks` (nothing grows in water). Rules and their tests: `libs/engine/generator/map/RULES.md`.
- **Voxel building kits** (`libs/engine/asset/voxelBuilding/`): the placeable buildings are a `generator-building` config of one tile plus a look and a kit of `asset-voxel-building`, so they are drawn by `cellsFaces` like the city's buildings. New kits: huts, cabins, camp props.
- **City generator**: the camp is a small city config (`generator/city/conf.ts`); `web/city.ts` and `web/buildings.ts` keep the two chains: the city's buildings (generated) and the player's (placed).
- **Config store**: `game-rules` is a normal domain (`libs/engine/config/paths.ts`, `pipeline.ts`, `libs/server/config/domains.ts`), mounted in `webServer.ts` and listed in `libs/web/appNav.ts`.
- **Characters**: the rigger characters (`libs/3d-web/character/`) walk as the player and the citizens; `species.ts` has the extra species.
- **The rest of the world** (`scene.ts`, `chunks.ts`, `flora.ts`, `player.ts`): the game adds a `player` mode with a top view, harvest of plants, collisions, and a few hooks the page uses (`world.plantAt`, `groundAt`, `trunksNear`).

## Run and check

```sh
deno test -A apps/game-world3d apps/game-rules libs/engine/game libs/tests   # all the tests
deno check apps/game-world3d/web/main.ts apps/game-world3d/web/worker.ts apps/game-world3d/serve.ts
deno run -A apps/game-world3d/essai/all.ts [port] [folder for the shots]       # every browser trial
```

- **Replay**: `apps/game-rules/tests/replay_test.ts` plays the first game with the robot and compares the final state with a fingerprint kept in `tests/fixtures/replay.hash`. If a refactor changes it, the rules changed. After a change of rules that is wanted: `REPLAY_UPDATE=1 deno test -A apps/game-rules/tests/replay_test.ts`, then commit the new fingerprint with the change.
- **Browser trials** (`essai/`): Edge without a window, started by `essai/lib.ts` (path in `EDGE_PATH` if it is not the usual one). `essai/serveur.ts` is a light server that adds `globalThis.__w3d` (the scene) and `globalThis.__jeu` (the game view) so the scripts can look inside; the game code is not changed. `all.ts` starts it, runs `menus.ts` (five suites), `gestes.ts`, `jouer.ts`, `collisions.ts`, and stops it. `construire.ts` is partly out of date. `fps.ts` measures images per second.
- **Structure**: `libs/tests/structure_test.ts` lists in `KNOWN` the imports of the game that break the 2D/3D rules (the `three` imports of `web/game/`, the look files). They leave with game-world3d at step 3b of `.agent/cleaner/REFACTOR-PLAN.md`.

## Rules for the game code

1. The page shows and asks; `libs/engine/game` decides; the state changes only through `reduce`.
2. One list per thing: keys in `settings.ts`, texts in the rules file, numbers in the rules file. A second list is a bug.
3. UI files of `web/game/` (DOM) do not need three.js, and the 3D views never dispatch an action. A file over 400 lines or with two jobs is split before a feature is added (`gameView.ts` and `works.ts` are the two to split first).
4. A change is proved by `deno test -A` (replay included) and the browser trials. Never change a save key (`zeoiso-partie-*`, `zeoiso-reglages`) or an id of the rules file: a player would lose a game.
5. New comments and names are in English.

## Your files we changed, and why

Lines added and removed since your first commit. The new files are not listed here.

| File | + / - | Why |
| --- | --- | --- |
| `web/chunks.ts` | +360 / -33 | Ore with a quantity on each tile, earth paths, collisions with trunks and buildings, trees that stay standing |
| `web/groundFx.ts` | +290 / -8 | Painted ground: grass, earth, rock, roads, water; the grain |
| `web/wallFx.ts` | +174 / -33 | Materials and patterns for the roles of the kits (wood, thatch, plaster, hide...) |
| `web/flora.ts` | +186 / -25 | Models of the plants for the game, small plants drawn smaller, trees that open for the player |
| `web/actors.ts` | +160 / -23 | Characters of the game: the player and the citizens, sized and moved by the game |
| `web/player.ts` | +107 / -27 | Top view, walk speed, collisions, the player's hooks for the game |
| `web/scene.ts` | +95 / -14 | `player` mode, the hooks the game page uses, the hint over the scene |
| `web/buildings.ts` | +90 / -12 | Looks and sizes of the buildings, nothing built in rivers |
| `web/main.ts` | +59 / -3 | Mounts the game page and its menus |
| `web/city.ts` | +52 / -23 | The camp as a small city, a circle, river with bends |
| `web/effects.ts` | +13 / -5 | Shadows of small objects, film light |
| `web/index.html`, `web/styles.css`, `web/worker.ts` | +9 / -6, +249 / -12, +2 / -2 | Game screen styles; the worker passes the camp and materials |
| `libs/3d-web/character/species.ts` | +157 / -9 | The extra species and the clothes of the player and citizens |
| `libs/engine/generator/map/{conf,generate,types}.ts` | +51, +37, +43 | `deposits` and `banks` of the map config |
| `libs/engine/generator/city/conf.ts` | +19 / -1 | The camp layout |
| `libs/engine/asset/voxelBuilding/*` (parts, kits/yard, archetypes, fields, conf, generate, types...) | about +190 | Wall options (timber frame), hut and cabin kits, camp props, materials by role |
| `libs/engine/asset/voxelEnv/generators/rock.ts` | +25 / -1 | Ore set into the earth, rich in the middle |
| `libs/engine/config/{paths,pipeline}.ts`, `libs/server/config/domains.ts`, `libs/web/appNav.ts`, `webServer.ts`, `apps/home/web/docs/catalog.ts` | 4 to 13 each | The `game-rules` domain and app, mounted and listed like the others |
| `iso-config/asset-*` (voxel-building, voxel-env, manager sheets) | data | Looks and sheets of the new buildings, ore and trees |
| `.agent/cleaner/*`, `libs/tests/structure_test.ts`, `apps/.agent/app-builder/AGENT.md`, `apps/game-world3d/.agent/AGENT.md` | a few lines | The path of the repo is decoded (a folder with a space broke the check), the known imports of the game, and the pointer to this file |

`git diff --numstat --diff-filter=M <your first commit> HEAD` gives the exact list at any time.

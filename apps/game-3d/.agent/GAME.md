# The game added on top of the engine

The game page (`apps/game-3d/`) puts the player in the 3D world seen from above, and a small game of camp building
runs on the same terrain. This file says what is new, where it lives,
how it hooks into the existing tools, how to run the checks, and which existing files were changed and why.
Read `apps/game-world3d/.agent/AGENT.md` first: it describes the 3D scene itself.

## The idea in one picture

```
iso-config/game-rules/age*.json            every number and every text of the game (one file per age; `needs` says which ages it is built on)
        │ read, checked by
libs/engine/game/                          the rules: pure TypeScript, no DOM, no Deno, no three
        │ state = reduce(state, action)    the ONLY way the state changes
libs/web/gameUi/  +  apps/game-3d/web/     the screen (no 3D) and the page: show the state, send what the player asks
        │ draws with
iso-game/3d/*.ts                           the 3D world (scene, chunks, flora, player...)
```

Rule of the code: the page shows and asks, only `libs/engine/game` decides. A cost, a reach, who needs a road:
none of it is computed in `apps/`. The rules file is edited with the app `apps/game-rules/` (a normal editor,
mounted like the others).

## Where things are

| Place | What |
| --- | --- |
| `libs/engine/game/` | The rules. `state.ts` (`newGame`, `reduce`: pure, the state given is never changed), `rules.ts` (read and check the rules file), `workers.ts`, `workshops.ts`, `porters.ts`, `jobs.ts` (the citizens at work), `graph.ts` (buildings are nodes, path tiles are links: no path, no work), `flows.ts` (what each item and building makes per minute, and why something stands still), `chain.ts` (the production chain for the editor), `objectives.ts`, `inventory.ts`, `save.ts`; one module each for the machines, the life systems, the world systems and the planets (tables in `RULES.md`). Tests in `tests/`. See `libs/engine/game/RULES.md`. |
| `iso-config/game-rules/age*.json` | The rules, one file per age (settings and texts in age 1): items, recipes, buildings, researches, settings, all texts (French). |
| `apps/game-rules/` | The editor of that file (`serve.ts`, `configFiles.ts`, `web/`), and the tests that play a whole game with a robot (`tests/bot.ts`, `tests/game1.ts`). |
| `libs/web/gameUi/` | The screen, without 3D: `session.ts` (clock, save, new game), `hud.ts` and the windows (`bagWindow.ts`, `researchWindow.ts`, `journal.ts`, `flowsPanel.ts`), `menus.ts` (title, pause, settings), `settings.ts` (the keys and options), `aim.ts` (pure aiming), `tutorial*.ts`, the later windows (`start/`, `day/`, `dock/`, `build/`, `map/`, `travel/`, `launch/`, `book/`, `help/`), small pieces (`autoText.ts`, `buildIcons.ts`, `oneBox.ts` one box at a time, `pinned.ts`, `rankBanner.ts`, `flyReward.ts`, `games.ts` and `outingView.ts` for outings), `sound/`, `stage.ts` (what a page gives it: the world drawn and the game). |
| `libs/web/gameUi/play/` | The game played, shared by the 3D and the 2D: `scene.ts` (what it asks to a world), `controller.ts` (frame, start and end of a game), `controls.ts` + `commands.ts` (buttons and keys), `hand.ts` (the tool in hand), `routeTool.ts` (drawing paths), `gather.ts` (the held click), `plants.ts` (plants hidden), `messages.ts` (events to words), `asks.ts` (what the windows ask), `tips.ts` (tooltips, reach), `guideSpot.ts` (where the tutorial points), `detailView.ts` (Alt), `trainDriver.ts`, `boarding.ts` (boats), `soundScape.ts`; in the page: `input.ts`, `walkKeys.ts`, `pageScreen.ts` (hud and windows), `loadPlay.ts`, `landDraw.ts` + `landWorker.ts` (small map of a new game). Tested without a picture: `tests/fakeScene.ts`. |
| `apps/game-3d/web/` | The page: `main.ts` (start), `gameView.ts` (the shared controller with this page's parts), `playScene.ts` (`GameScene` in 3D), `aiming.ts` (what is under the mouse), `works.ts` (draws buildings, citizens, ghost and paths), `stage3d.ts` (the scene and the player's settings, for the menus), `network.ts` (weather, lights and belts in 3D), `folk.ts` and `heroBody.ts` (how people look), `buildingGeometry.ts`, `buildPhoto.ts`, `logPath.ts`, `plantFx.ts`, `worldLink.ts`, `stuckSign.ts` (sign over a building that needs the player). |
| Page: start and lands | `libs/engine/game/startSpot.ts` (where a new game begins), `landOf.ts` (which land is drawn), `outingScene.ts` (the thing of the outing, in the world) |
| Page: town and city | `townBatch.ts` (one mesh a block), `townView.ts` and `townProps.ts` (second towns), `townLaying.ts` and `streetWidth.ts` (a street in one gesture), `streetSheet.ts`, `pathSheet.ts` and `pathLooks.ts` (paved streets and paths), `shopFronts.ts`, `strollers.ts`, `crowd.ts` (passers-by), `traffic.ts`, `quarterSign.ts`, `scaffolds.ts` (house that just grew), `feast.ts` (new rank) |
| Page: trains and belts | `trainView.ts`, `trainModels.ts`, `trainMesh.ts`, `trainTrack.ts`, `trainCurve.ts`, `trainStation.ts`, `trainLights.ts` (see `libs/engine/game/TRAINS.md`); `beltView.ts`, `beltArm.ts`, `movingParts.ts` (parts that turn or rock) |
| "To do" line | `libs/web/gameUi/todo.ts` (what to do now, tested alone), `tutorialView.ts` (the card: line, repair hint, visitor), `moments.ts` (banners); the tutorial (`tutorial.ts`) is its first steps |
| `libs/engine/game/freeSpot.ts` | The free place beside a refused click (`play/hand.ts`). |
| `libs/engine/generator/voxelBuilding/placeable/` | The buildings the player can place: `placeableData.ts` is the source (parts in `placeables/`: `industry`, `railway`, `signal`, `town`, `today`, `moving`, `spec`); `tools/writeConfigs.ts` writes it into `iso-config/batiments-posables/` in your formats. |
| `apps/game-3d/web/{townView,crops,townGround,townLights,townPort}.ts` | The towns drawn: fields (stage from `libs/engine/game/crops.ts`), ground, night windows, fishing port and the ship that calls. |
| `apps/game-3d/tools/` | `writeConfigs.ts` (above), `cut-icons.py` (cuts a sheet of icons into `libs/web/itemIconsData.ts`). `apps/generator-map/tools/`: `biome-plants.py` (plants by biome of the `bois-vallee` map), `formatMap.ts` (puts map files back in the stable writing). |
| `iso-game/3d/` (the other files) | The world drawn: `chunk*.ts` (ground, loading, plants, queries, state, types), `fusion.ts`, `lights.ts`, `night.ts`, `fogOfWar.ts`, `splash.ts`, `launchFx.ts`, `groundDecal.ts`, `groundPack.ts`, `texturePack.ts`, `wallFxPack.ts`, `wallFxWorks.ts`, `shaderWarm.ts` (a slow shader compiled behind the game), `shaderGate.ts` (no frame waits for a program still linking), `loadModels.ts`, `actorSave.ts` |
| Kits of the buildings (`libs/engine/generator/voxelBuilding/kits/`) | By theme: `age1`, `age1More`, `bourg`, `caravans`, `rustique`, `relics`, `outings`, `yardThings`, `paris`, `facade`, `industry`, `today`, `vehicles`, `fishing`, `harbour`; trains `railway`, `signal`, `trainEngine`, `trainLine`, `trainParts`, `trainWagons`; belts `beltParts`, `armParts`; worked-iron works `forged*` (`Pits`, `Kilns`, `Oil`, `Halls`, `Steam`, `Machines`, `Modern`, `Plants`, `Works`, `Parts`, `Moving`, `CraftParts`, `Round`, `Carriers`, `Makers`, `Workshops`, `ModernShops`, `Rails`, `Power`, `Space`, `Roads`, `Words`, `Sky`); small things of towns `town`; shared helpers `worksParts`, `worksPalette`. A building with its own shape: see the recipe of the docs page (`apps/home/web/docs/catalog.ts`). Sizes: `SCALE.md`. |
| `apps/game-3d/tests/`, `apps/game-3d/essai/` | Unit tests of the page's pure parts, and the browser trials (`essai/README.md`). Recent ones: `train_view_test.ts`, `belt_view_test.ts`, `town_view_test.ts`, `townLaying_test.ts`, `townBatch_test.ts`, `streetSheet_test.ts`, `movingParts_test.ts`, `worked_view_test.ts`, `firstMinutes_test.ts`, `scale_test.ts`, `guide_hidden_test.ts`, `folk_test.ts`, `landOf_test.ts`, `oceanIsles_test.ts`. |

## How it hooks into your tools

- **Map generator** (`libs/engine/generator/map/`): the game reads the world through `ChunkWorld` as before. New in the map config: `deposits` (veins of ore by biome: rarity, size, distance from the camp, a first vein guaranteed) and `banks` (nothing grows in water). Rules and their tests: `libs/engine/generator/map/RULES.md`.
- **Voxel building kits** (`libs/engine/generator/voxelBuilding/`): the placeable buildings are a building config of one tile (`iso-config/batiments-posables/`) plus a kit, so they are drawn by `cellsFaces` like the city's buildings. New kits: huts, cabins, camp props.
- **City generator**: the camp is a small city config (`generator/city/conf.ts`); `iso-game/3d/city.ts` and `buildings.ts` keep the two chains: the city's buildings (generated) and the player's (placed).
- **Calendar** (`libs/engine/game/clock.ts`): 24 minutes a day, a month a day; the page turns the hour into the hour of the light (`lightHour`) for `scene.setClock`, so dawn ends at sunrise and dusk starts at sunset; the plate shows the hour and month, the sun times on hover.
- **Paths** (`libs/engine/game/roads.ts`): three kinds; `routeTool.ts` keeps the kind in hand (the path key again: the next one) and shows the bill, `works.ts` draws planks and cobbles on the earth, `player.pace` makes the player faster on them.
- **Wrecked capsule** (the start): its own kit `voxelBuilding/kits/camp_capsule.ts` and configs in `batiments-posables/`; `works.ts` draws it instead of a building site, with its smoke (`CAPSULE_SMOKE`) and no flag; `tips.ts` (`siteText`) says it is searched, not built.
- **Fluidity**: in a crowd only the nearest citizens in view have a detailed model (`scene.citizenDetail`, the others are two instanced shapes, made in `works.ts`); what is only shown (signs over stuck buildings, alerts, sounds) reads `flows` through `libs/web/gameUi/flowsNow.ts`, once for all; `essai/fluidite.ts` measures it.
  - A town's buildings and their ground patches are one mesh per block of 12 x 12 tiles (`townBatch.ts`); the launch pad stays apart. `aBase` (wallFx.ts) keeps the height of each floor.
  - `flows` is read again for each new state only when it is cheap (under 4 ms); else every 750 ms at least.
  - Trial: `essai/grande-ville.ts` with `essai/probe.ts` (JS time, draws, triangles, programs, warm-up apart); `build-player.ts --readable` for profiles.
  - Figures (22/12, RTX 4050, shared PC, 300 buildings + 300 citizens), before then after: frame median 28.6 -> 23.5 ms, 95 % 169 -> 49 ms, worst 242 -> 78 ms. Batching alone (0 citizens): 699 -> 400 draws. At 500 + 300: 22 / 67 / 107 ms.
  - Left: loading still stops for 11 to 18 s (shaders compiled), the detailed citizens are most of the draws, no far model of the buildings.
- **Config store**: `game-rules` is a normal domain (`libs/engine/config/paths.ts`, `pipeline.ts`, `libs/server/rules/configHandler.ts`), mounted in `webServer.ts` and listed in `libs/web/appNav.ts`.
- **Characters**: the rigger characters (`libs/3d/character/`) walk as the player and the citizens; `species.ts` has the extra species.
- **The rest of the world** (`scene.ts`, `chunks.ts`, `flora.ts`, `player.ts`): the game adds a `player` mode with a top view, harvest of plants, collisions, and a few hooks the page uses (`world.plantAt`, `groundAt`, `trunksNear`).

## Run and check

```sh
deno test -A apps/game-3d libs/web/gameUi iso-game/3d libs/3d apps/game-rules libs/engine/game libs/tests   # all the tests
deno check apps/game-3d/web/main.ts apps/game-3d/web/worker.ts apps/game-3d/serve.ts
deno run -A apps/game-3d/essai/all.ts [port] [folder for the shots]       # every browser trial
```

- **Replay**: `apps/game-rules/tests/replay_test.ts` plays the first game with the robot and compares the final state with a fingerprint kept in `tests/fixtures/replay.hash`. If a refactor changes it, the rules changed. After a change of rules that is wanted: `REPLAY_UPDATE=1 deno test -A apps/game-rules/tests/replay_test.ts`, then commit the new fingerprint with the change.
- **Browser trials** (`essai/`): Edge without a window, started by `essai/lib.ts` (path in `EDGE_PATH` if it is not the usual one). `essai/serveur.ts` is a light server that adds `globalThis.__w3d` (the scene) and `globalThis.__jeu` (the game view) so the scripts can look inside; the game code is not changed. `all.ts` starts it, runs its list of checks, and stops it (`essai/README.md`). `construire.ts` is partly out of date. `fps.ts` measures images per second.
- **Structure**: `libs/tests/structure_test.ts` (who may import whom) and `libs/tests/no_3d_test.ts` (the 2D loads nothing of the 3D).

## Rules for the game code

1. The page shows and asks; `libs/engine/game` decides; the state changes only through `reduce`.
2. One list per thing: keys in `settings.ts`, texts in the rules file, numbers in the rules file. A second list is a bug.
3. `libs/web/gameUi/` never imports three.js nor a `3d/` folder, and the 3D views never dispatch an action. A file over 400 lines or with two jobs is split before a feature is added (`works.ts`, `menus.ts` and `logPath.ts` are the next ones).
4. A change is proved by `deno test -A` (replay included) and the browser trials. Never change a save key (`zeoiso-partie-*`, `zeoiso-reglages`) or an id of the rules file: a player would lose a game.
5. New comments and names are in English.

## Your files we changed, and why

Lines added and removed since your first commit. The new files are not listed here.

| File | + / - | Why |
| --- | --- | --- |
| `iso-game/3d/chunks.ts` | +360 / -33 | Ore with a quantity on each tile, earth paths, collisions with trunks and buildings, trees that stay standing |
| `iso-game/3d/groundFx.ts` | +290 / -8 | Painted ground: grass, earth, rock, roads, water; the grain |
| `iso-game/3d/wallFx.ts` | +174 / -33 | Materials and patterns for the roles of the kits (wood, thatch, plaster, hide...) |
| `iso-game/3d/flora.ts` | +186 / -25 | Models of the plants for the game, small plants drawn smaller, trees that open for the player |
| `iso-game/3d/actors.ts` | +160 / -23 | Characters of the game: the player and the citizens, sized and moved by the game |
| `iso-game/3d/player.ts` | +107 / -27 | Top view, walk speed, collisions, the player's hooks for the game |
| `iso-game/3d/scene.ts` | +95 / -14 | `player` mode, the hooks the game page uses, the hint over the scene |
| `iso-game/3d/buildings.ts` | +90 / -12 | Looks and sizes of the buildings, nothing built in rivers |
| `iso-game/3d/city.ts` | +52 / -23 | The camp as a small city, a circle, river with bends |
| `iso-game/3d/effects.ts` | +13 / -5 | Shadows of small objects, film light |
| `index.html`, `styles.css`, `worker.ts` of the first 3D page | +9 / -6, +249 / -12, +2 / -2 | Game screen styles; the worker passes the camp and materials |
| `libs/3d/character/species.ts` | +157 / -9 | The extra species and the clothes of the player and citizens |
| `libs/engine/generator/map/{conf,generate,types}.ts` | +51, +37, +43 | `deposits` and `banks` of the map config |
| `libs/engine/generator/city/conf.ts` | +19 / -1 | The camp layout |
| `libs/engine/generator/voxelBuilding/*` (parts, kits/yard, archetypes, fields, conf, generate, types...) | about +190 | Wall options (timber frame), hut and cabin kits, camp props, materials by role |
| `libs/engine/asset/voxelEnv/generators/rock.ts` | +25 / -1 | Ore set into the earth, rich in the middle |
| `libs/engine/config/{paths,pipeline}.ts`, `libs/server/rules/configHandler.ts`, `libs/web/appNav.ts`, `webServer.ts`, `apps/home/web/docs/catalog.ts` | 4 to 13 each | The `game-rules` domain and app, mounted and listed like the others |
| `iso-config/asset-*` (voxel-building, voxel-env, manager sheets) | data | Looks and sheets of the new buildings, ore and trees |
| `.agent/cleaner/*`, `libs/tests/structure_test.ts`, `apps/.agent/app-builder/AGENT.md`, `apps/game-world3d/.agent/AGENT.md` | a few lines | The path of the repo is decoded (a folder with a space broke the check), the known imports of the game, and the pointer to this file |

`git diff --numstat --diff-filter=M <your first commit> HEAD` gives the exact list at any time.

## Player build, placing help

- `deno task build:player` (`--zip`) writes `dist-player/`: this page without editors or server (`tools/build-player.ts`,
  the adapter in `player/`). Hosting: `apps/home/.agent/doc/hosting.md`. Trials: `essai/joueur.ts`, `essai/grande-ville.ts`.
- Placing: eye on the ground (water and slope refuse; rocks and trees are destroyed, `clearing.ts`) and a warning when no path is near (`libs/engine/game/placeAdvice.ts`).
  Key N on a building takes the same one in hand; once placed, the path to it draws itself (`libs/web/gameUi/build/extend.ts`).
- The wall, bench, fountain and lamp change model along the ages (`libs/web/gameUi/build/eraLook.ts`); a placed one keeps
  the age it was built in (`Placed.age`). Paved paths are dark asphalt from age 9. The 2D page keeps the player's place.

## Boats

- Models: kit `boats` (`libs/engine/generator/voxelBuilding/kits/boats.ts`, `ships.ts`, `boatParts.ts`), moving
  parts in `boatsMoving.ts`. No mirrored variant; the bow is +x, the water z = 0.
- Drawing: `iso-game/3d/movers.ts` (roll, moving parts, load), `moverLooks.ts` (load slots, size), `moverFx.ts`
  (wake, smoke), `cargo.ts` (shape of a load by item id).
- Links: `web/boatLinks.ts` (boats of a link, waiting at quays). The player aboard: `web/sailor.ts` and the
  `boat` hook of `player.ts`. Water anywhere on the map: `ChunkQueries.wetTile`.
- Pictures: `essai/flotte.ts <port> <folder>` (needs `serveur.ts`).

## Sounds (the Atelier de sons)

- **Today**: 73 sound files (short gestures and 22 loops), music written in the code. Tested without ears: the author has not listened to them all in the game.
- **Files**: `sound/` has `catalog` (names), `bank`, `draws`, `render` and `renderWorker` (computing), `player`, `scene`, `ambience`, `wild`, `moods` (what plays where), `conductor`, `arrange`, `compose`, `theme`, `scores`, `voices`, `samples` (music), `effects`, `steps`, `toolHeads`, `engine`. Listening page: `web/sons.ts`, `sonsPlaces.ts`, `sonsShared.ts`; its verdicts are kept by `libs/server/sound/soundRoutes.ts`.
- **One file per sound** in `iso-config/game-sounds/<name>.json` (config domain `game-sounds`):
  `{ "level": "gesture", "variants": 4, "gain": 0, "rate": 22050, "recipe": { ... } }`. `recipe` is exactly what the
  Atelier page exports. `level` (`menu`, `step`, `gesture`, `machine`, `ambient`, `loud`) sets the loudness, so a new
  recipe sits right at once; `gain` trims it (-12 to 12 dB); `variants` (1 to 5) are draws of the same recipe;
  a recipe with `boucle` loops; `rate` 32000 for bright sounds. Music stays in `sound/scores.ts`.
- **Change a sound**: export it from the Atelier, paste it over `recipe`, then
  `deno test -A --no-lock libs/web/gameUi/tests/atelier_test.ts` and listen on `/game-3d/sons.html`.
- **Add a sound**: the JSON file, its name in `sound/catalog.ts` (`RENDER_ORDER`, and `LOOP_NAMES` for a loop), for a
  short one its name and fallback bip in `sound/effects.ts`, then who plays it (`sound/player.ts`, `sound/scene.ts`,
  `play/soundScape.ts`). A module of his own (`mes-modules.js`): see `sound/atelier/README.md`.
- **How it plays**: `web/soundWorker.ts` computes all sounds once the world is entered; until one is ready the old bip
  plays. At most 24 sounds at once, 3 of the same, pitch within 4 % (tunes keep theirs).


## Saves and lands of a new game
- `libs/web/gameUi/packedStore.ts` is the one store of the game page: big values are compressed (`pack.ts`, about 6 to 8
  times), plain values of older versions are read as they are and packed once. A save that cannot be written keeps the one
  before and tells the player (`start/saveProblem.ts`): no room left, or the same game written by another tab.
- A new game has its own land, said by a code (`libs/engine/generator/map/lands.ts`); `landPicture.ts` draws the small
  map in `play/landWorker.ts`. The older saves stay on `vallee495`. `nature.ts` makes a drawn land look natural, `dryPoint.ts` keeps a place of the story
  out of the water, `landCheck.ts` says if a land is fair to start on; the choice on screen is `start/landPicker.ts`.

## People

Realistic people made from the CC0 Quaternius packs: `apps/game-3d/tools/people/convert.ts` writes
`iso-config/3d-people/` (both sexes, three details, clips); `libs/3d/character/people/` draws them.

- One person is one mesh (vertex colours, one atlas, what he holds on two extra joints). The poses of every clip are
  baked once in a texture: any number of citizens costs one draw a look and a detail, and no work per frame.
- Body and clothes: `garments`, `clothes`, `garb`, `merge`, `woman`, `hair`, `atlas`, `material`, `matter` (cloth, leather, skin), `contact`, `ik`, `hollow`. The survivor (the player): `survivorSuit`, `suitSew`, `suitSurface`, `survivorHead`, `survivorHelmet`, `survivorGlass`, `survivorKit`. Far lights: `libs/3d/look/glowPool.ts`.
- The converter's parts (`tools/people/`): `gltf`, `mesh`, `simplify`, `clips`, `heights`, `textures`, `wardrobe`, `garments` (see its `README.md`); `tools/playerData.ts` and `player/peopleFiles.ts` put the files in the player build.
- `outfit.ts` says what a look wears: clothes by age, one colour and a tool by trade, the player's suit.
- `herd.ts` draws many (the citizens), `character.ts` one (player, portraits, world page). The kit is loaded behind
  the title screen; until then nobody is drawn.
- Trials: `essai/peoplePerf.ts` (frame time), `essai/peopleShots.ts` (boards and a village).

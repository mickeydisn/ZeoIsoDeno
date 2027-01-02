# 3D side of the port: what game-iso2 must carry

Short names: E = `libs/engine/game/`, UI = `libs/web/gameUi/`, V = `apps/game-3d/web/`, R = `iso-config/game-rules/`.
Read-only work. I ran no test, server or browser. "(unverified)" marks what I did not confirm. In the section 1 table, engine and view files come from `GAME.md`, `RULES.md` and file names; I did not open every one.

## 0. Conclusions
- **The rules engine is view-free.** `reduce(state, action, rules, view)` is in E. The robot in `apps/game-rules/tools` plays it without a page.
- **All of UI is reusable.** A grep for three, `iso-game/3d`, `apps/` and `libs/server` finds only comments. `apps/game-3d/README.md:17-18` already says an iso version can use this screen.
- **The missing piece is a shared play controller.** `V/gameView.ts` (1275 lines) holds the controller inside a 3D app. By R4 (an app never imports an app), iso2 cannot import it, so it must be extracted to `libs/`.
- **`apps/game-iso` is a creative editor.** Its page starts tools, brushes and a worker (`web/js/main.ts:36-70`). A grep finds no GameSession, gameUi or engine/game import there. Copying it gives a renderer and a menu style, not a game.

## 1. Player-visible features
Rule data is in the eight R files `age1_prehistoire.json` to `age8_ailleurs.json`. The view column shows what 2D must redraw.

| System | Engine (E) | UI | 3D view (V unless noted) |
|---|---|---|---|
| Start, capsule wreck, salvage | state, building | start/*, summary | startSpot, works (`capsule` + smoke) |
| Gathering (hold), regrowth, game meat | tools, field, nourriture | hud, aim | aiming, plantFx, `iso-game/3d` flora |
| Bag, crafting, tools | inventory, tools | bagWindow, bagLogic, hotbar | none |
| Build: ghost, rotate, row, copy, extend, undo, blueprint | building, footprints, placeAdvice, freeSpot, builders, blueprint, assistant | plansWindow, buildingExtras, copyConf, extend, undo | works, scaffolds |
| Posts, workshops, reserves, alerts | workers, workshops, stock, flows, supply, chain | machine, flowsPanel, alerts, status, rates | movingParts, stuckSign, fill levels |
| Citizens, houses, meals, trades | workers, jobs, needs, meals, growth, trades | buildingExtras, askPictures | folk, strollers, `iso-game/3d/actors.ts` |
| Paths (10 kinds), bridges, widths | roads, paths, graph, walking, street | routing, pathKinds, trails | routeTool, pathSheet, streetSheet, logPath |
| Relays, porters, robots | porters, robots | buildingExtras | network, movers |
| Straps, belts, arms, underground | belts, beltLine, beltLayout, beltEnds, arms, tunnels | buildingExtras | beltView |
| Trains (5 wagon kinds) | trains, trainActions, trainCargo, trainTypes, trainAside, railNet | trainsWindow, trainOrders | trainView, trainTrack, trainCurve, trainModels, trainDriver |
| Boats, waterways | sailing, waterway | buildingExtras | sailor, boatLinks |
| Steam and electric power, wires | power, flowsMachines | rates, alerts | network (poles) |
| Research, ages | research, milestones, biomeTiers | researchWindow, researchTree | none |
| Quests, tutorial, book, 6 outings | objectives, orderActions, book, visits, outings | tutorial, tutorialView, todo, quests, journal, bookWindow, livre, outingView | guideSpot, outingScene |
| Neighbours, settlers, road trips | neighbours, settlers, roadTrips | sendPeople, ordersWindow | villageView |
| Towns, 5 quarters, shops, feasts | towns, townLife, townPlan, townDay, quarters, feast | cityWindow | townView, townGround, townPort, crops, quarterSign, traffic, feast |
| Day, season, weather, night light | clock, weather, light | day/* | scene `setClock/setWeather/setLights` |
| Fog, map, relics | fog, parts | map/* | `setFogOfWar` |
| Lands, saves, sandbox, difficulty, skills | save, difficulty, skills | saves, start/*, freePlay, freePanel, settings, keyTexts | main, landOf, landDraw |
| Rocket, end, planets | ending, planets, planetRules | launch/*, travel/* | launch, planet map |
| Sound, Alt detail view, tips | none | sound/* | soundScape, detailView, tips |

## 2. UI seams and what must move
**Existing seams**
- `UI/stage.ts:14-74`: `GameStage` (mode, pause, loading, zoom, play, leave, apply), `GameLands`, `GameHost`.
- `UI/dock/windows.ts:11-25`: `WindowHost` (rules, state, view, act, arm, tool, ghost, look).
- `UI/buildIcons.ts:10-21`: `useBuildModels({has, photo})`.
- `E/types.ts:754-765`: `WorldView` = `near, amount, blocked, water, navigable`. All optional, all **synchronous**, called inside `reduce`.

**New seam to create.** `gameView.ts` really needs the camera only at l.436-441 (screen projection) and l.560 (`lookAt`). It uses these calls, which become the interface:
- *Land*: `plantAt, oreAt, groundAt, wetTile, trunksNear, taken, hide/showTiles, colorAt`
- *Drawing*: `ghost, zone, squares, showRoute, sync(state,rules), update(dt), groundOf, blocked, solidsNear`
- *Scene*: `setClock, setWeather, setLights, setFogOfWar, belts.set, movers.set, launch.start, screenOf, pick`
- *Player*: `pos, spawn, pace, solids, view`

**What moves.** V is 61 files and 7779 lines; 47 files touch 3D and 14 do not. My rough estimate is that 1300 to 2000 lines are shareable logic.

| To | Files |
|---|---|
| `UI/play/` (new) | controller from gameView, routeTool, tips, detailView, trainDriver, key/mouse mapping, event-to-message mapping, landDraw + landWorker, soundScape behind an interface |
| `E/` | townLaying, streetWidth, startSpot, trainCurve, path block signatures (`pathSheet.ts:27`), wire/shuttle logic of network, boat-link way logic, crop stages |
| `libs/engine/generator/map/` | landOf |
| `libs/engine/generator/voxelBuilding/placeable/` | `iso-game/3d/placeableData.ts`, `placeables/*`, the pure part of `placeable.ts`, `modelOf`/`cellsAt` (`V/works.ts:52,59`) |

The last row is mandatory. The code is pure but sits in a `3d/` folder that 2D may not import (R16, `libs/tests/no_3d_test.ts`).

**Rules and routes to update**
- `.agent/cleaner/check-deps.ts:87` allows only `apps/game-iso` and `apps/game-world` as game apps; add `game-iso2`.
- The alias `@game-page/` points to `apps/game-iso/web/` (l.17). iso2 needs its own alias, or the copy silently imports the original.
- Sound routes are hard-coded to `/game-3d/api/...` in `libs/server/sound/soundRoutes.ts:12-30` and `gameView.ts:304-305`. Take the mount as a parameter.

## 3. Land
- **3D**: `iso-game/3d/worker.ts:25-58` compiles the map once, calls `generateRegion` per chunk, then optionally lays a camp in the centre with `iso-game/3d/city.ts`.
- **2D**: `iso-game/runtime/mapModel.ts:7` uses `GeneratorSource` (`libs/engine/generator/map/source.ts`): **same generator, same smoothing**, chunk 32.
- **Config differs**: 2D loads `default`, 3D plays `bois-vallee` (`V/main.ts:39`). `?map=` already exists in 2D. `landConf(base, code)` (`map/lands.ts:68`) gives a conf that `setConf` accepts.
- **Water rule to share**: `floor(level) < waterLvl || peakType === 1` (`chunkQueries.ts:26,121`).
- **Missing in the 2D tile**: ore quantity; take it from `oreAmountAt` (`generate.ts:356`). Wild game needs nothing from the map: the engine adds `Faune` to `view.near` itself (`E/nourriture.ts:38-92`).
- **Differences to settle**: the camp overlay in the 3D centre; the half-tile `tileShift` (`chunks.ts:381`); the slope limit 0.75 in 3D units (`works.ts:161-187`), to convert to 2D levels.

**Recommended thread design**: run `GameSession` and a pure land cache on the page, as `UI/map/land.ts` already does for the map. Send the iso worker only a draw list. `reduce` and the UI both read synchronously, so a session in the worker would mean rewriting UI.

## 4. Saves
- JSON of GameState with `STATE_VERSION` and migrations (`E/save.ts:46-57`); compressed above 4000 characters (`UI/packedStore.ts`).
- World id is `<map>-<land code>`, checked on load (`UI/session.ts:79-84`). There is one game per land.
- Keys: `zeoiso-partie-<world>-1`, `zeoiso-auto-<world>-1..3` (every 120 s), `zeoiso-cartes-<map>`, `zeoiso-carte-<map>`, plus settings, hotbar, book, hero and actors keys.
- **Danger**: same origin and same keys, so iso2 would open and overwrite the 3D games. `dropOtherAuto` (`UI/saves.ts:57-66`) also deletes other autosaves.
- **Fix**: `games()` and the session already take a store. Give iso2 a prefixed store whose `key()/length` list only its own keys. Keep the file format, so export/import can carry a game between versions.
- **Not covered by that store**: direct `localStorage` calls in `helpCards.ts:55-59`, `endScreen.ts:41-42`, `mapWindow.ts:17,57`. They hold only "seen" flags and the mini-map toggle.

## 5. Visual needs in 2D

| What | Count |
|---|---|
| Buildings in the rules | **149** (per age: 21, 32, 13, 8, 12, 19, 10, 13, 15, 6) |
| Items | **138**. `itemIconsData.ts` has 202 painted pictures, 27 of them `build_*`; one-to-one item coverage unverified |
| Placeable voxel models | **176** (77 base, 88 later, 11 `bourgade_*`); about 145 used by buildings once looks by age are expanded |
| Footprints | 0x0: 17, 1x1: 27, 2x1: 2, 2x2: 36, 2x3: 2, 3x3: 80, 4x4: 9, 5x5: 3. Also in pure code: `E/footprints.ts` |
| Rotations / variants | 4 (non-square: half turns only) / 3 |
| Fill levels / site stages | 5 (0 to 100 %) / steps of 10 % on `chantier`; `pas_de_tir` has 5 stages |
| Models with moving parts | about 60, turning or swinging (exact count unverified) |
| Vehicles | 12 looks (`moverLooks.ts:6-35`, 7 are boats), plus 5 wagon kinds, engine, tender, electric body |
| People | 9 trades x age x 2 sexes; `perso-*`/PersoCity 2D sheets already exist |
| Plants and rocks | 2D sheets exist: VoxTree 37 labels, VoxRock 37, VoxFlower 26 |
| Animals | 20 decorative wanderers in 3D; I saw no `Faune` 2D sheet |
| Path kinds | 10, needing neighbour shapes, bridges, widths; rails also need curves, switches, buffer stops, level crossings |
| Lights | 3 light sources in the rules (radius 24, 10, 6), window glow, fires, chimney smoke |

**Main asset shortcut**: `libs/engine/generator/voxelBuilding/singleSheet.ts:18-50` already renders a voxel model to an iso sheet: 4 directions, 128x64 tiles, plus an Asset Manager group. I found no `Single_*` sheet in the config folders I searched, so the batch remains to be made. It covers one seed and the default fill: no variants, fill levels, moving parts or night light.

**Icons**: `V/buildPhoto.ts` uses offscreen WebGL (112 px). For iso2, implement `useBuildModels.photo` by cropping the baked sprite.

## 6. Where in-flight work lands
- **Building levels 2-3**: rules + `E/upgrade.ts`, `Placed`, `modelOf`/`eraLook.ts`, buildingExtras. For 2D: a level in the sprite key and more sheets.
- **Animals**: state and rules in E (`nourriture.ts`, outings `hunt`), then an "actors" draw list in the new seam. Pens and wolves must not live in `iso-game/3d/actors.ts`, or 2D gets nothing.
- **Tutorial**: `UI/tutorial.ts`, `tutorialView.ts`, `todo.ts`. iso2 inherits it if it supplies the pointer's screen position (`guideSpot.screen`).

## 7. Port order and risks
Each slice is playable and checkable.
0. **Extract** the controller and pure models; 3D behaves the same (deno tests, `essai/all.ts`, replay hash). Bake sprites in parallel.
1. **Page**: menus, new game, separate saves, same land by code, walking, clock.
2. **Age 1**: capsule, gathering, bag, crafting, building, earth paths, citizens, tutorial.
3. **Ages 2-3**: workshops, reserves, relays, bridges, book, map, research, night, weather.
4. **Ages 4-5**: neighbours, settlers, towns, boats.
5. **Age 6 and city**: quarters, shops, streets, feasts, belts, arms, steam.
6. **Ages 7-8**: trains, electricity, wires.
7. **Ages 9-10**: robots, underground belts, planes, rocket, planets.
8. **Finish**: sound, sandbox, performance, full playthrough.

**Ten biggest risks**
1. Two owners of the state (iso worker map and GameState). Only GameState may own buildings.
2. Save collision with the 3D game.
3. `gameView.ts` extraction while others edit it. Freeze it or do it first, in small commits.
4. Sprite explosion: 145 models x 3 x 4 x 5 is about 8700 images before night and moving parts. Start with one variant, bake on demand, draw fill, light and moving parts as overlays.
5. Pure models locked in `iso-game/3d/`: blocks all building art until moved.
6. Depth sorting, hiding and mouse picking behind 3x3 to 5x5 tall buildings.
7. Placement parity: slope, water, half-tile shift and camp overlay must give the same yes/no as 3D.
8. Curved trains, items on belts and crowds in a 2D canvas: measure early with a late-age save.
9. Accidental coupling: `@game-page` alias, hard-coded `/game-3d/api`, dependency checker.
10. No iso2 browser trials: the `essai` scripts read the 3D page's `__w3d`. Expose an equivalent handle from slice 1.

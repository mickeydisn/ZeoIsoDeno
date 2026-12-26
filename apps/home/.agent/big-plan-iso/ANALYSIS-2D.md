# 2D side: apps/game-iso + iso-game/ (read-only analysis)
All paths are relative to the root of the project. Read only: nothing was run, nothing was changed (state of 2026-12-23).

## 1. Architecture today
- **The worker owns state, world and canvas; the page sends intents.** `web/js/main.ts:36` starts `js/gameWorker.ts` (one import of `@iso-game/runtime/gameWorker.ts`). Boot is `main.ts:119-130`: initWorker, initCanvasMap {30, 1.5, 1}, centre, bag, clock, startRender, minimap.
- **Loop**, `iso-game/runtime/loop.ts:51-78`: rAF, with work only every 4th frame, so ~15 ticks and draws/s at 60 Hz. Clock, `world.tick()` and drawing share one thread. It stops when the tab is hidden (`main.ts:108`).
- **Protocol**: worker to page is typed in `iso-game/protocol/toScreen.ts:68`. Page to worker, `msgToWorker.x()`, is an untyped Proxy (`toWorker.ts:11-33`), checked only by `apps/game-iso/tests/protocol_test.ts`. Requests are answered by pingId (`core/bus/messageHandler.ts:60-85`).
- **World**: 32x32 chunks (`libs/engine/core/const.ts:2`) generated in the worker. Only deltas are saved: memory, then IndexedDB (authoritative), then server SQLite every 5 s (`mapSyncManager.ts:39`, `cachedPersistence.ts:36`). The world comes from the worker URL `?world=<name>&autoSync=0` (`runtime/services.ts:38`); a non-default world must already exist on the server, else 404 (`libs/server/world/mapRouter.ts:21-25`). For a non-default world, page `?map=` is ignored (`handlersInit.ts:40-48`).
- **Coordinates**: integer tiles, +x = up-right, +y = up-left, front = small x+y. Tile 64x32 px at scale 1 (128x64 in sheets); one level = 39 px x 1/3 x tileScale (`render/type.ts:15`, `iso/placement.ts:24-27`). Heights are relative to the view's average level, so the picture shifts vertically with the land.
- **Renderer**, `render/canvasMapDrawer.ts:145-189`: Canvas 2D, fixed 1600x800 (`core/constants.ts:2`), full redraw each tick. Painter by diagonals back to front: flat-colour vector grounds (no textures), then `SpriteQueue` flush per diagonal. No screen culling (the whole NxN grid: 784 tiles at 30, 9604 at 100), no static cache (`tileCache`, line 42, is declared and never used).
- **Camera** = player, always centred; no pan, no rotation. Zoom = 17 levels (`flyMenu.ts:6-24`), each rebuilding the drawer. Items draw only if grid <= 80 (`drawTile.ts:197`), player < 60 (`drawPlayer.ts:63`), box cards <= 40 (`drawTile.ts:170`).
- **Animation**: player only (4 frames x 8 dirs). Array-key animation reads `frameCount` (`drawAsset.ts:37`), which is set to 0 and never incremented, so it is dead. The clock (24 min day) moves citizens and a label; there is **no night drawing**.
- **Input**, `main/keyboard.ts`: arrows/ZQSD every 32 ms, mousemove, left click, Escape, touch arrows. No wheel, drag, right click, rotate key or hotkeys. Picking scans and sorts all N² tiles per mouse event (`iso/projector.ts:257`, 16 ms throttle).
- **Entities**: `CityEntity` (`world/entity/cityEntity.ts`) with path search and a daily plan; `initWorker` always spawns 21 (`handlersInit.ts:82-92`). **Item boxes**: `tile.itemsBox` = marker sprite + DOM card repositioned every tick.
- **Buildings** are stacks of 1-tile sprites pushed into `tile.items` (`generators/building/buildingActions.ts:53`) and saved as deltas. There is no single-sprite multi-tile building.

## 2. Interface
- **Look**: landscape touch game, big icons, little text (`js/menu/_archive/REVIEW-PROPOSAL.md:5`). Bars `#3A3A3A`, active `#000`, primary `#4a7`/border `#6c9`, disabled `#900`, inputs `#333`, dialog `rgba(58,58,58,.94)` radius 1rem, monospace, 24px pills, 48px minimum hit, spring easing, emoji icons as placeholders (`MenuIcon` also accepts `{src}`). English texts.
- **CSS**: 13 files ordered by `stylesIso.css`; variables in `styles/base.css:15-21` and `styles/headMenuBar.css:4-15`. z-index: hud 1400, dialog 1500, inspect 1600, menu 2000, start/error 3000, tooltip 4000.
- **Head menu** (`menu/headMenu.ts`, `head/{types,state,render,params,dom}.ts`): top tabs, bottom strip of tools, floating params.
- **Add a section**: `sections/x.ts` returning a `MenuTab` (`head/types.ts:38`), added to `tabs` (`main.ts:54`); `toolId` activates a worker tool (`control/toolController.ts`). **Add a dialog**: `dialogs.setPanel(title)` returns head/title/body/foot; use `.dlg-*` classes, then `dialogs.open()` (`menu/dialog.ts:58,97`; model: `dialogs/inventory/inventoryDialog.ts`). There is ONE shared non-modal `#mainDialog`.
- **Tabs**: Zoom; Inspect; Terrain (raise, lower, steps, flatten, smooth, plateau [hidden], freeze, block; brush 1-21); Colour (paint, remove, smooth, random shade [disabled]); Objects (remove, place, text boxes); Buildings (build + size, choose, tiles preview, JSON); Potions (craft, inventory, quick bar of 6); View (layers).
- **Dialogs**: asset picker, building picker, building tiles, building JSON, craft/edit potion, inventory (potions/items), item box view + edit, view layers.
- **HUD** (`js/hud/`): hudBar (Play/Create, inventory, help), start panel, minimap (41x41, tap = teleport), day label, inspect panel, tooltip, touch pad, rotate hint, error screen, fps; cards in `menu/infoCard.ts`.
- **`libs/web/gameUi` has a different look**: `.jeu-*`, Factorio panels, orange `--accent #e09a35` (`game.css:3-7`), French texts, plus menus/windows/map/book/day/launch/start css. Two ways: a scoped theme over its classes (cheap), or iso views over its pure logic (`bagLogic`, `hotbar`, `routing`, `quests`, `researchTree`, `session`).

## 3. App-specific vs shared, and registration
- **App only**: `web/`, `web/serveIso.ts`, `tests/`, `essai/`. **Shared**: all of `iso-game/`, also run headless by `apps/game-world` (`web/engineWorker.ts:9`).
- **iso2 may import** `libs/engine`, `libs/web` (incl. gameUi), `libs/server` (serve only), `iso-game/protocol` and `runtime`. **Never**: another app (R4), `iso-game/3d`, `libs/3d`, three (R16/R17), `iso-config` (R6: fetch it).
- **`@game-page/` = `apps/game-iso/web/`** (`deno.json:22`, `.agent/cleaner/check-deps.ts:17`), used by ~25 files. A plain copy silently runs game-iso's modules. Use relative imports in iso2; a second alias would also need check-deps, `no_game_imports_test.ts:15`, `check-border.sh:12,15`, `protocol_border_test.ts:50`.
- **Register in**:
  - `webServer.ts:13,131-136` (better: a `serve.ts` with `defineWebApp`, `libs/server/webApp.ts:132`)
  - `libs/web/appNav.ts:46` (R13: folder = mount = id)
  - `.agent/cleaner/check-deps.ts:87`; `SKILL-clean-structure.md` table 2.1 + R5
  - `iso-game/tests/protocol_border_test.ts:18` (hard-coded web path); a copy of `protocol_test.ts` (line 17)
  - `iso-game/.agent/check-border.sh:27` (test list)
  - `apps/home/web/docs/catalog.ts:63,614,638`; `apps/home/web/big-plan/model.ts:19,214` + `tests/big_plan_test.ts:60`
  - README.md:18, AGENT.md:9, `apps/.agent/app-builder/AGENT.md:19`
- **Automatic**: `checkApps.ts` (scans apps/ html), `no_3d_test.ts`, CI.
- **Rename in the copy**: `hud/storage.ts:2` prefix `"game-iso."`, the key in `control/brushMemory.ts`, the worker's world, and URLs in `essai/` (`outils.ts:5`, `lightServer.ts:31`, `serveur.ts:11,33`, `city.ts:53`).
- `build:player` is 3D only. The 2D needs server routes (`/api/asset-config`, map state, persistence), so there is no static build.

## 4. Plugging in the pure engine
- **Ready**: `reduce(state, action, rules, view)`; `GameSession` (`libs/web/gameUi/session.ts:35`; tick 0.25 s, save in localStorage `zeoiso-partie-<world>-<slot>`); seams `GameStage`/`GameHost` (`gameUi/stage.ts:17,55`). `WorldView` (`libs/engine/game/types.ts:754`) has 5 optional synchronous methods: near, amount, blocked, water, navigable.
- **Main decision**: I suggest GameSession in the page (gameUi reused as is; workers have no localStorage), posting compact snapshots to the worker, which draws. Catch: WorldView needs synchronous terrain, which lives in the worker. Either the page runs the pure generator itself, or the worker mirrors terrain to it.
- **Render seam**: an optional list of scene layers, empty by default, in `drawIso`:
  - ground pass after `drawTile` (line 175): roads, belts, rails, fields
  - sprite pass before `sprites.flush` (line 180) through `SpriteQueue.push`: buildings, people, trains
  - overlay near `drawHoverOverlay` (line 188): ghost, footprint, routes
  - night pass last
  
  Index by tile, so only visible tiles are read.
- **Do not** store engine things in `tile.items` (its setter marks the tile dirty and saves it, `libs/engine` `tile.ts:144`) nor in `temporaryItems` (cleared at the start of each draw).
- Put a new worker entry in `iso-game/runtime/`, without the citizen spawn and without dayClock; respect the layer order in `layers_test.ts:160`.
- **Missing**: multi-tile sprites, variable cells, road/belt/rail joints, belt items, trains/boats/animals/workers, progress and alert signs, ghost + rotation, drag lines, free camera + wheel, night/lights, weather, fog of war, water, sound hookup.
- **Performance**: each tile allocates Color/Shape/Point plus closures and save/restore. Hundreds of buildings as one sprite each should be lighter than today's stacks. Thousands of belt items need tiny pre-scaled bitmaps in a closure-free batch, screen culling, a cached static ground, drawing decoupled from the tick, and typed arrays in messages.

## 5. 2D assets today
- 179 configs in `iso-config/asset-manager`, 6476 label lines (grep counts):

| Family | Labels |
|---|---|
| Generated building parts `vb_*` (50 sheets) | 2847 |
| `3d-*` kits: house, yard, corridor, hut, fence (72 sheets; 2D PNGs despite the name) | 2450 |
| Nature + Vox: trees 92, rocks 90, flowers 65 | 247 |
| Structures: AstroBase, Town1/2, Wall, Fences | 180 |
| Old banana3 kits | 155 |
| Items: Item* 129, Astro 20, Train 27 (plus Gemini/Grok 269) | 445 |
| People: PersoCity 16 (still), emo 13, move 3, render 120 (animated) | 152 |

- **None for**: terrain, animals, boats, belts, engine items as sheets (UI icons: `libs/web/itemIconsData.ts`).
- **Naming** `<label>_<DIR>[_<frame>]`. Layouts (`libs/engine/asset/sheetConfig.ts:28-36`): 4 dirs NE NW SW SE; 8 axes; perso 2 rows; anim 8 dirs x 4 frames. Cell 192x224, drawn 96x112 x scale, anchor = front vertex at (96, 216).
- **`asset-voxel-building` export** (`libs/engine/generator/voxelBuilding/singleSheet.ts:18`): whole footprint as one still sprite, 1 row x 4 dirs, cells such as 384x288; writes `img/asset-opti/voxel-single/Single_<id>.png` + `asset-manager/Single_<id>.json`, label `bld_<id>`, one at a time from the page. **None is exported in this checkout.**
- **3D-to-2D without three.js**: `libs/engine/asset/voxelEnv/render.ts:75` `renderMesh` (accepts larger cells), `raster/png.ts`, `voxelBuilding/{generate,sheet}.ts`; `asset/isoExport.ts:20` tells whether an export is missing or stale. Faces come from `iso-game/3d/placeable.ts:131`, forbidden to the 2D at run time, so write a **batch export tool on the 3D side** (`apps/game-3d/tools/`) producing PNG + JSON. Building data is also JSON in `iso-config/batiments-posables/buildings/`; footprints in `libs/engine/game/footprints.ts` (not read). Characters: Voxel Rigger exports 8-direction sheets (three.js, in the browser).

## 6. Ten biggest risks
1. **`@game-page/` copied as is**: iso2 runs game-iso's code.
2. **Shared protocol**: any new `ToScreen` event forces a handler in game-iso (`protocol_test.ts:45,58`). Give iso2 its own message file and worker entry.
3. **Edits in `iso-game/`** also hit game-iso and game-world: additive and off by default only.
4. **Shared default world and storage prefix**: iso2 could overwrite game-iso's map. Needs its own server-created world and prefix.
5. **Large cells are cropped**: `assetLoaderOpti.ts:111` cuts to 192x224 and `drawAsset.ts:68` draws 96x112. Both need real cell sizes and an anchor for non-square footprints.
6. **Depth**: a sprite may be owned by at most one tile in front (`spriteQueue.ts:60`). 3x3 buildings, trains and walkers beside them will sort wrongly without a front-corner owner or slices.
7. **Memory**: the loader makes one canvas per cell for ALL sheets: ~29,800 cells x 172 KB, about 5 GB nominal (my calculation, not measured). Use a filtered list (`AssetLoaderOpti.create(assetList)`) and draw from sheet rectangles.
8. **Frame rate**: ~15 fps shared with simulation, no culling or cache. Measure with thousands of belt items before building the rest.
9. **3D wall**: useful code sits in `iso-game/3d` and `apps/game-3d/web`, not importable. Move pure parts to `libs/engine` or export data.
10. **Two of everything**: UI looks, languages, saves (map deltas / game state), clocks, citizen systems; plus the control gap (wheel, drag, right click, rotate, camera). Decide one of each before porting screens.

**Not checked**: `libs/engine/game/*` beyond a few types, most of `iso-game/3d`, bodies of several dialogs, remaining css. The anchor shift for non-square footprints is deduced from code, not tried.

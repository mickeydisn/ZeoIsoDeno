# STORY_001: One shared map for the game, the City editor and the Building editor

## Why

Today every tool has its own map:

- **Game:** `iso-engine/map/` (`FactoryMap`, `Chunk`, `Tile`, `TilesActions`, persistence).
- **City editor:** `SimWorld` / `SimTile` in `libs/engine/generator/city/sim/world.ts`. This is a second
  map, with a second copy of the tile-action rules (`lvlAvgSquare`, `colorSquare`, frise rules).
- **Building editor:** only the solver grid. It never sees real tiles. The translation
  "building cell → tile actions" lives in the game (`iso-engine/generators/building/buildingAdapter.ts`).

**Goal:** one map, in `libs/engine/map/`. The game, the City editor and the Building editor all run on it.
Each tool chooses only:

- **the source** of the terrain: the map generator for a config, a flat map, or a test terrain;
- **the sync**: `off` (memory only), `server` (the `/api/map` + SQLite worlds of the World app), or
  `cached` (the game: IndexedDB first, then the server).

**Also decided:** the city does **not** build buildings any more, in the game or in the City editor.
The feature is switched off (Phase 1). The player can still place buildings with the
`place_building` tool, and that must keep working.

## Rules for every phase

- Work on the `staging` branch, one commit per phase (or per step for big phases).
- Before each commit, everything below must be green:
  ```sh
  deno check iso-engine/runtime/gameWorker.ts webServer.ts apps/*/serve.ts apps/*/web/main.ts
  deno test -A libs iso-engine apps
  ```
  If `deno test -A` picks up `__archive__/`, run the folders one by one or add
  `"test": { "exclude": ["__archive__"] }` to `deno.json` (do this in Phase 0).
- **Never keep two paths.** When you move a file, update every importer and delete the old file
  in the same commit. No re-export "for compatibility" left behind at the end of a phase.
- `libs/engine/` must never import from `iso-engine/` or `apps/`
  (`libs/engine/tests/no_game_imports_test.ts` checks it). `fetch` is allowed in `libs/engine`. `Deno.*` and the DOM are not.
- To find every user of a symbol, use: `grep -rn "SymbolName" --include=*.ts iso-engine libs apps`.
- If a step says "should be N files" and you find more, stop and ask. Don't guess.

---

## Phase 0: Finish Review_03 (Phases 18–19)

Most of Review_03 Phases 18–19 is already in the working tree: `tileDelta.ts`, `runtime/mapModel.ts`,
`libs/engine/core/const.ts`, the types in `iso-engine/core/types.ts`, and no `getInstance` left. These steps are what is left.

- [ ] **0.1 Commit the Review_03 work in progress.** Run the checks above. If green, commit
  it ("Review_03 phases 18-19"). If something is red, fix it before you go on. Every step below assumes a green start.
- [ ] **0.2 `deno.json`: exclude the archive from tests.** Add `"test": { "exclude": ["__archive__/"] }`
  at the top level. Then check that a bare `deno test -A` runs and stays green.
- [ ] **0.3 `TilesMatrixAvg` overrides only `weight()`.** In `iso-engine/map/object/tilesMatrix.ts`
  (about lines 95–115), `TilesMatrixAvg` still has an `override update()` that only calls `super.update()`.
  Delete that method. Run the render by starting the game (`deno task start`) and check that the map still draws.
- [ ] **0.4 Finish the `wcBuild` → `building` rename.** The game side is done (`Tile.building`). The city code still says `wcBuild`:
  - `libs/engine/generator/city/sim/world.ts`: the `CityTile.wcBuild` field (about line 46) and the `SimTile.wcBuild` getter (about line 90) → `building`.
  - `libs/engine/generator/city/sim/path.ts` (about lines 79, 83) and `sim/graph.ts` (about line 114): read `.building`.
  - `apps/generator-city/tests/city_test.ts` (about lines 149–150).
  - Comments that say `WcBuildActions` (`world.ts` lines ~3, 188, 198, 206; `building/config/normalize.ts:81`;
    `building/generate/generator.ts:2`): write `BuildingActions`.
  - Check: `grep -rn "wcBuild\|WcBuild" --include=*.ts iso-engine libs apps` → only the
    `WcBuildConf_*` ids in `libs/engine/generator/city/conf.ts` are left (data, handled in Phase 1).
- [ ] **0.5 Two different types are called `TileDelta`.** `iso-engine/map/object/tileDelta.ts:6`
  (`DeltaData & {x, y}`, the flat form the game sends) and `libs/engine/world/types.ts:24`
  (`{x, y, data}`, a row of the server db). Rename the game one to `FlatTileDelta` and update its importers.
- [ ] **0.6 `check-border.sh`.** Open `iso-engine/.agent/check-border.sh` and check that it also runs
  `iso-engine/map/tests` and `apps/game-iso/tests`. Add them if they are missing.

**Done when:** the checks are green, and Review_03's checklist (§5, Phases 18–19) can be ticked, except
`RawTile`, which is deleted in Phase 3.

---

## Phase 1: Switch off buildings in the city

The city builds buildings in one place only: phase 2 of `SimCity.run()`
(`libs/engine/generator/city/sim/city.ts`, the loop over `param.mainBuilding.count`, about lines
146–153, which calls `createNewBuilding()` at ~255–278). Both the game (`GameCityWorld`) and the
editor (`SimWorld`) go through it.

**Keep working (do not touch):** the player's building tool and everything it uses:
`iso-engine/features/building/*`, `iso-engine/generators/building/*`, `iso-engine/runtime/services.ts`
(`buildActions`), `render/drawTile.ts` (`showIsBuilding`), the `generators_test.ts` tests
"every building type draws tiles…" and "a building marks its tiles…", and
`apps/game-iso/web/js/menu/sections/buildingMenu.ts`.

- [ ] **1.1 Remove the building phase from the algorithm.** In `libs/engine/generator/city/sim/city.ts`:
  - delete the phase-2 loop (`for (… param.mainBuilding.count …)`), `nextBestBuilding()`,
    `createNewBuilding()` and the `buildingCount` field;
  - remove `"building"` from the `StepKind` type and the `building?` field from `CityStep`;
  - update the header comment (line ~6, "2. `mainBuilding.count` buildings…").
  - Run `deno check` and fix each compile error it shows. Each one is a place that used buildings (the next steps list them).
- [ ] **1.2 Remove `createBuilding` from the city's world interface.** `libs/engine/generator/city/sim/world.ts`:
  - delete `createBuilding` from `CityWorld` (line ~63);
  - in `SimWorld`: delete `createBuilding()`, `coverTiles()`, the `build` array, the `buildSize` and
    `seed` constructor params, and the `build` layer of `Journal` / `newJournal()`;
  - keep `SimTile.building` but make it return `0`. The path finder still reads it, and in the game it reads the real `tile.building`.
  - `iso-engine/generators/city/cityAdapter.ts`: delete `GameCityWorld.createBuilding()` (lines ~31–41)
    and `buildActions` from the `CityModel` type (line ~16). Update the caller
    `iso-engine/handlers/game/handler/handlers-interaction.ts` (~line 32) if it passes `buildActions` explicitly.
- [ ] **1.3 Run and terrain code.**
  - `libs/engine/generator/city/sim/terrain.ts`: delete `buildSize` from `TerrainParams`,
    `DEFAULT_TERRAIN` and `TERRAIN_RANGES`, and delete `terrainSeed()` if nothing else uses it (grep first).
  - `libs/engine/generator/city/sim/run.ts`: `new SimWorld(terrain)` with no extra params. Delete the
    stats `buildings`, `idleBuildSteps`, `buildingsWithoutPath` and `buildTiles`, and the `world.build` count.
- [ ] **1.4 Config: the `mainBuilding` section goes.**
  - `libs/engine/generator/city/conf.ts`: delete `mainBuilding` from `CityPathParam`, the
    `CityPathParamSection_Building` type, the default values (lines ~101–130, which include the `WcBuildConf_*` ids),
    `"mainBuilding"` from `CitySectionKey`, and the UI section `key: "mainBuilding"` (lines ~232–250).
  - The config check must **accept old files that still contain `mainBuilding` and drop it silently**. Find where
    unknown keys are handled in `checkCityConf` / `parseCityConf` (same file or `model.ts`). Old saved configs must
    load with no error, and saving writes them without the section.
  - `libs/engine/generator/city/model.ts:102-106`: delete `unknownBuildTypes()`.
  - `apps/generator-city/configFiles.ts`: delete the building-types reading (`readBuildingTypes` /
    `parseBuildingTypes`) and the server check that uses it.
  - `iso-config/generator-city/default.json`: delete the `"mainBuilding"` block (lines ~40–58). Do **not** touch
    the top-level `"count"`: that is the road step count.
- [ ] **1.5 City editor UI.** In `apps/generator-city/web/`:
  - `index.html:27`: subtitle → "Roads of the city generator".
  - `app.ts`: delete the `buildings` layer toggle (~line 56), the building mention in the graph layer title (~58),
    `knownTypes` / `state.buildingTypes` (~117, ~205), the `buildList` argument of `setResult` (~415) and the buildList
    edit handlers (~572–575, ~618–619).
  - `ui/sidebar.ts`: delete the `buildSize` terrain field (~24–26) and the stats lines "Buildings",
    "Paths to buildings" and "Building tiles" (~92–109).
  - `ui/inspector.ts`: delete the `buildList()` editor (~58–85), its dispatch (~105) and `<datalist id="buildTypes">` (~142).
  - `ui/variations.ts`: delete the building colours (~17–18) and the "bld" count (~32).
  - `ui/render.ts`: delete `Layers.buildings`, the `build` array of `Frame` and its `apply`, `buildingTypeIndex()`,
    and the drawing of building tiles (~12, 18, 26, 33, 51, 66–82, 105, 120–125).
  - `ui/stage.ts`: delete the `mainBuilding` colour (~38), the type index in `setResult` (~42–45), the tooltip
    "building N" (~81–83) and the dashed style for `kind === "building"` (~150–151).
  - `ui/replay.ts`: delete the "building N…" step texts (~15–24).
  - `styles.css`: delete `--c-mainBuilding`, `.k-mainBuilding`, `.t-mainBuilding` and `.sec-mainBuilding`.
  - Check: `grep -rn "build" apps/generator-city/web` → nothing about buildings is left.
- [ ] **1.6 Tests.**
  - `apps/generator-city/tests/city_test.ts`:
    - "sim: same input, same city; the default config grows roads and buildings" (~215): rename it to "…grows roads" and
      replace `stats.buildings > 5` with a road assertion (for example, the node count > 5);
    - "replay: a frame is the same…" (~244): stop comparing the `build` layer and `buildTiles`;
    - "server: the game's building types…" (~104): delete;
    - "model: names, colours, building types, terrain clamp" (~131): delete the `unknownBuildTypes` part;
    - "check: bad, missing and unknown values…" (~61) and "format…" (~52): remove the `buildList` expectations;
    - **add** a test: a config text that still contains a `mainBuilding` block loads with no problem, and formatting it drops the block.
  - `iso-engine/map/tests/generators_test.ts`: "a city grows roads and buildings" (~126) → "a city grows roads", and
    assert that no tile of the city has `building` set. Remove `mainBuilding.count = 0` from the parity test (~161): the key is gone.
- [ ] **1.7 Manual check.**
  - `deno task start` → open the game → grow a city (the click handler in `handlers-interaction.ts`): only roads.
    Then use the `place_building` tool: a building is still placed.
  - Open the City editor: a preview draws with no "Buildings" anywhere in the UI, and replay forward/back works.

**Done when:** `grep -rn "mainBuilding\|createBuilding" libs/engine/generator/city apps/generator-city iso-engine/generators/city`
returns nothing, and the checks are green.

---

## Phase 2: Safety net (fixtures before the move)

These fixtures prove that Phases 3–7 change no result. Record them **now**, on the Phase 1 code.

- [ ] **2.1 Game tiles.** These are already covered by `iso-engine/map/tests/generatorParity_test.ts` (`golden_tiles.json`). Run it and check it is green.
- [ ] **2.2 City run fixture.** New test `libs/engine/generator/city/tests/city_golden_test.ts`:
  - input: the default city config, the `default` map config, `TEST_TERRAIN`-style terrain of size 80, start at its centre;
  - record: the final `lvl`, `color` and `frise` arrays (as plain number arrays) and the number of steps, into
    `city_golden.json` next to the test (a `--record` env flag writes the file, as in `generatorParity_test.ts`);
  - the test compares against the file (levels with `assertAlmostEquals` 1e-6).
- [ ] **2.3 Building action fixture.** New test in `iso-engine/map/tests/`: on a fresh map model (as
  `generators_test.ts` builds it), record every `doAction` config that `generateBuilding()` sends for
  `house_a` at (5, 5). Wrap `model.actions.doAction` to push into a list, and save it as `building_actions.json`.
  The test compares the list.
- [ ] **2.4** Commit the fixtures alone ("fixtures before shared map").

---

## Phase 3: The map core moves to `libs/engine/map`

Target files (new): `libs/engine/map/{types,tile,tileDelta,chunk,store,source}.ts`.
What blocks the move today: the map files import types from `iso-engine/core/types.ts`, and
`factoryMap.ts` imports the server persistence directly.

- [ ] **3.1 Shared map types first.** Create `libs/engine/map/types.ts` and **move** into it from
  `iso-engine/core/types.ts`: `ItemsBox` (and the types it uses), `TileInfo`, `TileEntityInfo`, `ActionField`,
  `ActionFieldType`. In `iso-engine/core/types.ts`, re-export them (`export type { … } from "@engine/map/types.ts"`).
  This re-export stays: `protocol/` and the page read them from `core/`. Check that `iso-engine/map/object/tile.ts`,
  `object/itemsBox.ts` and `action/utils/types.ts` now import from `@engine/map/types.ts`.
- [ ] **3.2 Move `GenCell` and the map generator.** Move `iso-engine/map/factory/mapGenerator.ts` to
  `libs/engine/map/source.ts`:
  - `export interface ChunkSource { chunk(cx, cy): GenCell[]; cellAt(x, y): GenCell }`;
  - `MapGenerator` becomes `GeneratorSource implements ChunkSource` (same code, same `setConf`);
  - `loadMapConf()` (it uses `fetch`) moves too;
  - add `FlatSource` (every cell: one level, one colour, no items) for the Building editor and tests.
  - Importers to update (4): `handlers/game/handler/handlers-init.ts`, `runtime/mapModel.ts`, `runtime/services.ts`, and
    `libs/engine/generator/map/generate.ts` (check what it imports: it must not import the game).
- [ ] **3.3 `Tile` without `RawTile`.** Move `object/tile.ts` and `object/tileDelta.ts` to `libs/engine/map/`.
  - `Tile` stores `readonly cell: GenCell` and gets **getters** for the fields read from `RawTile` today
    (`rLvl, rLvl2, rPeak, rErosion, rFlore, rBuildTile, fHydro, fTemp, fLvl, fDensity, peakValue, peakType, rawBiome, genLvl,
    genLvl2, genLvlWater, genColor, genItems`). Keep the same names, so callers don't change.
  - Delete `object/tileRaw.ts`. In `iso-engine/map/tests/generatorParity_test.ts`, replace `new RawTile(x, y, gen.cellAt(x, y))`
    with the cell itself (`gen.cellAt(x, y)`) and read its fields directly.
  - Runtime-only fields leave `Tile`: `entities`, `temporaryItems`, `cityNode`, `addEntity`, `removeEntity`,
    `clearTemporaryItems`. Create `iso-engine/map/gameTile.ts`: `class GameTile extends Tile` with exactly those.
  - `Tile.fm: FactoryMap` → `Tile.map: MapStore` (3.4). `nearTiles` etc. use `this.map.getTile`.
  - `toJsonInfo()` uses `entities`, so it moves to `GameTile`.
- [ ] **3.4 One `Chunk` class + `MapStore`.**
  - `libs/engine/map/chunk.ts`: **one** class `Chunk` (merge `BaseChunk`, `ChunkGen` and `Chunk`; delete `BaseTile`
    and the `export { CHUNK_SIZE }`). The constructor takes `(store, cx, cy)` and builds tiles with
    `store.newTile(x, y, cx, cy, cell)`. It keeps `getDeltas()`, `applyDeltas()` and `isLoaded`.
  - `libs/engine/map/store.ts`: `class MapStore` = today's `FactoryMap`, **without persistence**:
    - `constructor(source: ChunkSource, options?: { tileFactory?, sync?: MapSync })`. `tileFactory` defaults to
      `(…) => new Tile(…)`, and the game passes `GameTile`. `sync` arrives in Phase 5. For now keep the
      `setPersistence` behaviour but with **one** injected object: the "web first, then server" fallback
      (`factoryMap.ts` ~64–95) moves into `iso-engine/map/persistence/map/cachedPersistence.ts`, and `services.ts` builds it.
    - Same public methods: `getExistingChunk`, `getChunk`, `chunkPoint`, `getRoundTile`, `getTile`, `getTileNoGen`,
      `getTileColor`, `getTileLvl`. Rename `gen` → `source`.
    - Add `onChange(listener: (tile: Tile) => void)`: the tile setters (`lvl`, `color`, `isBlock`, `isFrise`, items) call
      `this.map.notify(this)`. This replaces `listTilesUpdated` in Phase 4.
  - Delete `iso-engine/map/factory/` and `iso-engine/map/object/{chunk,const,tile,tileDelta}.ts`.
    Importers to update: `factoryMap.ts` has 6 (`generators/building/buildingActions.ts`, `generators/city/cityAdapter.ts`,
    `handlers/game/handler/playerClimb.ts`, `world/entity/cityEntity.ts`, `runtime/mapModel.ts`, `runtime/services.ts`).
    `chunk.ts` has 2 (`features/itemsBox/itemsBox.tiles.ts`, `runtime/mapModel.ts`). `tile.ts` has 2
    (`generators/building/buildingAdapter.ts`, `world/entity/cityEntity.ts`). Game code that uses runtime fields types tiles as `GameTile`.
  - Replace imports of `object/const.ts` with `@engine/core/const.ts`.
- [ ] **3.5 `tilesMatrix.ts` → `iso-engine/render/tilesMatrix.ts`.** Only `render/` and one lvl action use it.
  The lvl action moves to libs in Phase 4, so give it its own square loop there (it reads a size×size square around (x, y)).
- [ ] **3.6** Tests: `iso-engine/map/tests/*` and `tileDelta_test.ts` move with their code
  (`libs/engine/map/tests/`) where they need only the map. Tests that need the game stay in `iso-engine/map/tests/`.
  All Phase 2 fixtures are still green.

**Done when:** `iso-engine/map/` holds only `gameTile.ts`, `action/` (moves in Phase 4) and `persistence/`.
`grep -rn "FactoryMap\|RawTile\|ChunkGen\|BaseChunk" --include=*.ts iso-engine libs apps` gives nothing (comments included).

---

## Phase 4: The tile actions move to `libs/engine/map/actions`

- [ ] **4.1 Move the folder.** Move `iso-engine/map/action/{actions,builder,structures,utils}` to
  `libs/engine/map/actions/`. Inside it, `ActionContext` becomes `{ map: MapStore }` (no more `fm`, `listTilesUpdated`,
  `listTilesWithTempItems`). Fix every `ctx.fm` → `ctx.map`.
- [ ] **4.2 `TilesActions` → `MapActions`** (`libs/engine/map/actions/mapActions.ts`):
  - `constructor(map: MapStore)`, plus `doAction(conf)`, `doActions(confs)` and `register(action)`;
  - no `ChunkSaver`: dirty chunks come from `map.onChange` (Phase 3.4). Move the "mark the chunk dirty" code
    (`tilesActions.ts` `handleAutoSave`, ~65–83) to the game. `runtime/services.ts` subscribes
    `map.onChange(tile => sync.markChunkDirty(chunk of tile))`.
- [ ] **4.3 Temporary preview items stay in the game.** The action `temporatyItemsForceKey`
  (`actions/item/item.action.ts` ~106–121; also fix the key typo → `temporaryItemsForceKey`, and grep for callers
  of the old key in `iso-engine` and `apps/game-iso`) moves to `iso-engine/map/gameActions.ts` and is added with
  `actions.register(…)` in `services.ts`. The game keeps its own `listTilesWithTempItems` and `clearAllTemporaryItems()`
  (used by `render/canvasMapDrawer.ts:156`).
- [ ] **4.4 Typed actions.** In `libs/engine/map/actions/registry.ts`, export
  `type MapAction = …` as the union of every action's config (the `cmd.ts` builder already infers each one).
  `doAction(conf: MapAction)`. Fix the compile errors this shows (they are real typos or missing fields).
- [ ] **4.5 Importers to update:** `features/{asset,color,layer,terrain}/*.tools.ts` (`cmd`), `tools/type.ts`,
  `generators/building/*`, `generators/city/cityAdapter.ts`, `runtime/*`, `iso-engine/tests/layers_test.ts`.
  Delete `iso-engine/map/action/`.

**Done when:** the Phase 2 fixtures are green, and in the game every tool (terrain, colour, asset, layer) still works by hand.

---

## Phase 5: Sync on/off

- [ ] **5.1 One API contract.** Create `libs/engine/world/api.ts` with the map routes and types:
  `GET /api/map/deltas?cx&cy&world` → `{ success, deltas: TileDelta[] }`;
  `GET /api/map/chunks?world` → `{ success, chunks: {cx, cy, updated}[] }`;
  `POST /api/map/deltas` body `{ world?, cx, cy, deltas, replace?, updatedAt? }` → `{ success }`.
  Export the paths as constants and the bodies as types.
- [ ] **5.2 Server.** `libs/server/world/mapRouter.ts`: use the constants and types, and read an optional `world`
  (default `"default"`). Open the db with the same rule as `apps/game-world/worldFiles.ts` `worldDb(name)` (~line 41):
  **move `worldDb()` into `libs/server/world/serverDatabase.ts`** so both use it, and keep the name check
  `isValidWorldName`. Note: `mapRouter` looks unmounted (grep finds no user). First find where
  `/api/map` is really served (`grep -rn "api/map" webServer.ts apps libs`). If another file serves it,
  remove the duplicate so there is **one** router, and mount that one.
- [ ] **5.3 `libs/engine/map/sync.ts`:**
  `interface MapSync { loadChunk(cx, cy): Promise<TileDelta[]>; saveChunk(cx, cy, deltas, opts): Promise<void>; }`,
  `noSync` (load → `[]`, save → nothing), and `serverSync(baseUrl, world)` (the code of
  `iso-engine/map/persistence/map/mapServerPersistence.ts`, using `api.ts`). `MapStore` takes `sync` in its options
  and calls `loadChunk` when it creates a chunk (today's `loadChunkDeltas`). The default is `noSync`.
- [ ] **5.4 Game.** `iso-engine/map/persistence/map/cachedPersistence.ts` (from 3.4) implements `MapSync`
  (IndexedDB first, then `serverSync(…, "default")`). Delete `mapServerPersistence.ts`. Update its users
  (`db/mapSyncManager.ts`, `map/syncChunks.ts`) to use `serverSync`. Delete `iso-engine/map/interface.ts`
  (`IMapPersistence`). Move `persistence/user/potionServerPersistence.ts` to `iso-engine/features/potion/`.
- [ ] **5.5 Check by hand:** edit tiles in the game, reload (IndexedDB path), clear site data, reload
  (server path). The World app still lists the saved tiles of `default`.

---

## Phase 6: The city runs on the shared map

- [ ] **6.1** `libs/engine/generator/city/mapWorld.ts`: `class MapCityWorld implements CityWorld` over a `MapStore` +
  `MapActions`. `getTile` → `map.getTile`, and `doActions` → `actions.doActions`. The journal comes from `map.onChange`:
  record `(x, y, field, value)` for lvl, colour and frise while a step is open.
- [ ] **6.2 The game.** `iso-engine/generators/city/cityAdapter.ts` becomes `new SimCity(new MapCityWorld(map, actions), x, y, param).run()`.
  Delete `GameCityWorld`.
- [ ] **6.3 The editor.** `libs/engine/generator/city/sim/run.ts`: build
  `new MapStore(new GeneratorSource(mapConf), { sync: noSync })` (or `testSource` for tests) instead of `mapTerrain` + `SimWorld`.
  The result the UI needs (`terrain.size`, `water`, `rgb`, `lvl`) is read from the store for the region.
  Add one helper `regionArrays(store, x, y, size)` in `run.ts` so the UI files keep reading arrays: `ui/render.ts`
  (`Frame`, `FrameCache.at`, `paintFrame`), `ui/stage.ts` (`describe`) and `ui/variations.ts` change only where they get the arrays.
  The worker (`simWorker.ts`) still posts plain arrays.
- [ ] **6.4 Delete the second map:** `SimWorld`, `SimTile` and the copied `doActions` in `sim/world.ts`; `mapTerrain` in `terrain.ts`
  (`makeTestTerrain` becomes a `TestSource` in `libs/engine/map/source.ts`). Keep `CityWorld` / `PathWorld` as
  the small interfaces the algorithm needs, but **typed from `Tile`** (`Pick<Tile, …>`), not written by hand.
- [ ] **6.5** The "city parity" test in `generators_test.ts` is deleted (there is only one map now). The city fixture (2.2) stays green.
  Test the editor by hand (preview, replay forward/back, variations). Then try sync on with `serverSync(world)` and open that world in the World app.

---

## Phase 7: The building generator runs on the shared map

- [ ] **7.1 Solver input.** In `libs/engine/generator/building/generate/generator.ts` (`GenerateOptions`, ~47–53) and
  `grid.ts`, replace `blocked: ReadonlySet<string>` with `isBlocked: (x: number, y: number) => boolean`. Update the
  Building editor (`apps/generator-building/web/app.ts` ~32, ~93, ~115: `isBlocked: (x, y) => state.blocked.has(cellKey(x, y))`)
  and the solver tests. The golden test `building/tests/generator_golden_test.ts` must stay green.
- [ ] **7.2 `placeBuilding` in libs.** New `libs/engine/generator/building/place.ts`. Move from
  `iso-engine/generators/building/buildingAdapter.ts`: `rotated()`, `drawTile()` (it returns `MapAction[]` instead of calling
  `doAction`), `withSteps()` and the seed-retry loop (`ATTEMPTS`). Signature:
  `placeBuilding(cfg, map: MapStore, x, y, steps) → { ok: true, actions, cells } | { ok: false, error }`.
  `isBlocked` = `map.getTile(x, y).isFrise`. The seed comes from `map.getTile(x, y).rBuildTile`, as today.
  `BuildingMark` moves too (it is plain data).
- [ ] **7.3 Game.** `iso-engine/generators/building/buildingActions.ts` calls `placeBuilding`, then
  `actions.doActions(result.actions)`, then sets `tile.building` marks. Delete `buildingAdapter.ts`.
  The building fixture (2.3) and the two building tests in `generators_test.ts` stay green.
- [ ] **7.4 Building editor.** In `apps/generator-building/web/app.ts`, keep a `MapStore(new FlatSource(...), { sync: noSync })`.
  After `regenerate()`, apply `placeBuilding`'s actions to it. Add a view option "tiles" in `ui/gridCanvas.ts` that draws
  each cell with the tile's colour and asset key from the store (next to today's face/edge view). Sync on
  (`serverSync(world)`, with a world picker) is a follow-up story: it is **not** in this phase.

---

## Phase 8: Guard rails and docs

- [ ] **8.1** New test `libs/engine/tests/one_map_test.ts`: no file other than `libs/engine/map/store.ts` declares a method
  `getChunk(` in `libs/`, `iso-engine/` or `apps/` (string search, same style as `no_game_imports_test.ts`).
- [ ] **8.2** `iso-engine/tests/layers_test.ts`: `iso-engine/map` may import only `@engine/…` and `iso-engine/core`.
- [ ] **8.3** Root `AGENT.md`: replace "The contract" with "One map: `libs/engine/map` (source + sync). Generators read and
  write it through `MapActions`." Add 3 lines on persistence: format in `libs/engine/world`, server in `libs/server/world`,
  client cache in `iso-engine/map/persistence`. Update `iso-engine/.agent/AGENT.md` and
  `apps/.agent/app-builder/AGENT.md` where they name `FactoryMap`, `TilesActions`, `SimWorld` or `wcBuild`.
- [ ] **8.4** Tick Review_03 §5 Phases 18–19 and link this story from it.

## End state

- [ ] One map implementation: `libs/engine/map`. `FactoryMap`, `SimWorld` and `RawTile` no longer exist.
- [ ] The game, the City editor and the Building editor build a `MapStore` with a source + a sync (`off` / `server` / `cached`).
- [ ] The city lays roads only. The player can still place buildings.
- [ ] The Phase 2 fixtures and `deno test -A` are green.

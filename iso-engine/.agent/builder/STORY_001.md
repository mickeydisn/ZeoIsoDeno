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

**Also decided:** the city keeps building buildings (the "switch off buildings" phase was dropped). So the shared
map must support both the city's `createBuilding` and the player's `place_building` tool.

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

- [x] **0.1 Commit the Review_03 work in progress.** Run the checks above. If green, commit
  it ("Review_03 phases 18-19"). If something is red, fix it before you go on. Every step below assumes a green start.
- [x] **0.2 `deno.json`: exclude the archive from tests.** Add `"test": { "exclude": ["__archive__/"] }`
  at the top level. Then check that a bare `deno test -A` runs and stays green.
- [x] **0.3 `TilesMatrixAvg` overrides only `weight()`.** In `iso-engine/map/object/tilesMatrix.ts`
  (about lines 95–115), `TilesMatrixAvg` still has an `override update()` that only calls `super.update()`.
  Delete that method. Run the render by starting the game (`deno task start`) and check that the map still draws.
- [x] **0.4 Finish the `wcBuild` → `building` rename.** The game side is done (`Tile.building`). The city code still says `wcBuild`:
  - `libs/engine/generator/city/sim/world.ts`: the `CityTile.wcBuild` field (about line 46) and the `SimTile.wcBuild` getter (about line 90) → `building`.
  - `libs/engine/generator/city/sim/path.ts` (about lines 79, 83) and `sim/graph.ts` (about line 114): read `.building`.
  - `apps/generator-city/tests/city_test.ts` (about lines 149–150).
  - Comments that say `WcBuildActions` (`world.ts` lines ~3, 188, 198, 206; `building/config/normalize.ts:81`;
    `building/generate/generator.ts:2`): write `BuildingActions`.
  - Check: `grep -rn "wcBuild\|WcBuild" --include=*.ts iso-engine libs apps` → only the
    `WcBuildConf_*` ids in `libs/engine/generator/city/conf.ts` are left (data, kept: the city still builds).
- [x] **0.5 Two different types are called `TileDelta`.** `iso-engine/map/object/tileDelta.ts:6`
  (`DeltaData & {x, y}`, the flat form the game sends) and `libs/engine/world/types.ts:24`
  (`{x, y, data}`, a row of the server db). Rename the game one to `FlatTileDelta` and update its importers.
- [x] **0.6 `check-border.sh`.** Open `iso-engine/.agent/check-border.sh` and check that it also runs
  `iso-engine/map/tests` and `apps/game-iso/tests`. Add them if they are missing.

**Done when:** the checks are green, and Review_03's checklist (§5, Phases 18–19) can be ticked, except
`RawTile`, which is deleted in Phase 3.

---

## Phase 1: dropped

Decided not to do it: the city keeps building buildings (game and City editor). The phase numbers below are unchanged.

---

## Phase 2: Safety net (fixtures before the move)

These fixtures prove that Phases 3–7 change no result. Record them **now**, on the current code.

- [x] **2.1 Game tiles.** Already covered by `iso-engine/map/tests/generatorParity_test.ts` (`golden_tiles.json`). Green.
- [x] **2.2 City run fixture.** Done: `libs/engine/generator/city/tests/city_golden_test.ts` + `city_golden.json` (re-record with `RECORD=1`; the env flag replaces `--record`):
  - input: the default city config, `TEST_TERRAIN` of size 80 (no map config: the terrain is the test one), start at its centre;
  - record: the final `lvl`, `color` and `frise` arrays (as plain number arrays) and the number of steps, into
    `city_golden.json` next to the test (a `--record` env flag writes the file, as in `generatorParity_test.ts`);
  - the test compares against the file (levels with `assertAlmostEquals` 1e-6).
- [x] **2.3 Building action fixture.** Done (`building_actions_test.ts`, `building_actions.json`, `RECORD=1` to re-record; actions are cloned through JSON so `undefined` fields are dropped). New test in `iso-engine/map/tests/`: on a fresh map model (as
  `generators_test.ts` builds it), record every `doAction` config that `generateBuilding()` sends for
  `house_a` at (5, 5). Wrap `model.actions.doAction` to push into a list, and save it as `building_actions.json`.
  The test compares the list.
- [x] **2.4** Committed (`0a97de9`, `92437a6`) the fixtures alone ("fixtures before shared map").

---

## Phase 3: The map core moves to `libs/engine/map`

Target files (new): `libs/engine/map/{types,tile,tileDelta,chunk,store,source}.ts`.
What blocks the move today: the map files import types from `iso-engine/core/types.ts`, and
`factoryMap.ts` imports the server persistence directly.

- [x] **3.1 Shared map types first.** Create `libs/engine/map/types.ts` and **move** into it from
  `iso-engine/core/types.ts`: `ItemsBox` (and the types it uses), `TileInfo`, `TileEntityInfo`, `ActionField`,
  `ActionFieldType`. In `iso-engine/core/types.ts`, re-export them (`export type { … } from "@engine/map/types.ts"`).
  This re-export stays: `protocol/` and the page read them from `core/`. Check that `iso-engine/map/object/tile.ts`,
  `object/itemsBox.ts` and `action/utils/types.ts` now import from `@engine/map/types.ts`.
- [x] **3.2 Move `GenCell` and the map generator.** Move `iso-engine/map/factory/mapGenerator.ts` to
  `libs/engine/map/source.ts`:
  - `export interface ChunkSource { chunk(cx, cy): GenCell[]; cellAt(x, y): GenCell }`;
  - `MapGenerator` becomes `GeneratorSource implements ChunkSource` (same code, same `setConf`);
  - `loadMapConf()` (it uses `fetch`) moves too;
  - add `FlatSource` (every cell: one level, one colour, no items) for the Building editor and tests.
  - Importers to update (4): `handlers/game/handler/handlers-init.ts`, `runtime/mapModel.ts`, `runtime/services.ts`, and
    `libs/engine/generator/map/generate.ts` (check what it imports: it must not import the game).
- [x] **3.3 `Tile` without `RawTile`.** Move `object/tile.ts` and `object/tileDelta.ts` to `libs/engine/map/`.
  - `Tile` stores `readonly cell: GenCell` and gets **getters** for the fields read from `RawTile` today
    (`rLvl, rLvl2, rPeak, rErosion, rFlore, rBuildTile, fHydro, fTemp, fLvl, fDensity, peakValue, peakType, rawBiome, genLvl,
    genLvl2, genLvlWater, genColor, genItems`). Keep the same names, so callers don't change.
  - Delete `object/tileRaw.ts`. In `iso-engine/map/tests/generatorParity_test.ts`, replace `new RawTile(x, y, gen.cellAt(x, y))`
    with the cell itself (`gen.cellAt(x, y)`) and read its fields directly.
  - Runtime-only fields leave `Tile`: `entities`, `temporaryItems`, `cityNode`, `addEntity`, `removeEntity`,
    `clearTemporaryItems`. Create `iso-engine/map/gameTile.ts`: `class GameTile extends Tile` with exactly those.
  - `Tile.fm: FactoryMap` → `Tile.map: MapStore` (3.4). `nearTiles` etc. use `this.map.getTile`.
  - `toJsonInfo()` uses `entities`, so it moves to `GameTile`.
- [x] **3.4 One `Chunk` class + `MapStore`.**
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
- [x] **3.5 `tilesMatrix.ts` → `iso-engine/render/tilesMatrix.ts`.** Only `render/` and one lvl action use it.
  Done now (the layers test forbids `map` → `render`): the lvl action has its own `squareAround` loop (it reads a size×size square around (x, y)).
- [x] **3.6** Tests: `iso-engine/map/tests/*` and `tileDelta_test.ts` move with their code
  (`libs/engine/map/tests/`) where they need only the map. Tests that need the game stay in `iso-engine/map/tests/`.
  All Phase 2 fixtures are still green.

**Done (note: `iso-engine/map/` also still holds `interface.ts` (Phase 5) and `object/itemsBox.ts`).**
**Done when:** `iso-engine/map/` holds only `gameTile.ts`, `action/` (moves in Phase 4) and `persistence/`.
`grep -rn "FactoryMap\|RawTile\|ChunkGen\|BaseChunk" --include=*.ts iso-engine libs apps` gives nothing (comments included).

---

## Phase 4: The tile actions move to `libs/engine/map/actions`

- [x] **4.1 Move the folder.** Move `iso-engine/map/action/{actions,builder,structures,utils}` to
  `libs/engine/map/actions/`. Inside it, `ActionContext` becomes `{ map: MapStore }` (no more `fm`, `listTilesUpdated`,
  `listTilesWithTempItems`). Fix every `ctx.fm` → `ctx.map`.
- [x] **4.2 `TilesActions` → `MapActions`** (`libs/engine/map/actions/mapActions.ts`):
  - `constructor(map: MapStore)`, plus `doAction(conf)`, `doActions(confs)` and `register(action)`;
  - no `ChunkSaver`: dirty chunks come from `map.onChange` (Phase 3.4). Move the "mark the chunk dirty" code
    (`tilesActions.ts` `handleAutoSave`, ~65–83) to the game. `runtime/services.ts` subscribes
    `map.onChange(tile => sync.markChunkDirty(chunk of tile))`.
- [x] **4.3 Temporary preview items stay in the game.** The action `temporatyItemsForceKey`
  (`actions/item/item.action.ts` ~106–121; also fix the key typo → `temporaryItemsForceKey`, and grep for callers
  of the old key in `iso-engine` and `apps/game-iso`) moves to `iso-engine/map/gameActions.ts` and is added with
  `actions.register(…)` in `services.ts`. The game keeps its own `listTilesWithTempItems` and `clearAllTemporaryItems()`
  (used by `render/canvasMapDrawer.ts:156`).
- [x] **4.4 Typed actions.** In `libs/engine/map/actions/registry.ts`, export
  `type MapAction = …` as the union of every action's config (the `cmd.ts` builder already infers each one).
  `doAction(conf: MapAction)`. Fix the compile errors this shows (they are real typos or missing fields).
- [x] **4.5 Importers to update:** `features/{asset,color,layer,terrain}/*.tools.ts` (`cmd`), `tools/type.ts`,
  `generators/building/*`, `generators/city/cityAdapter.ts`, `runtime/*`, `iso-engine/tests/layers_test.ts`.
  Delete `iso-engine/map/action/`.

**Notes:** `ActionContext` is `{ map }`; dirty chunks come from `map.onChange` (muted while saved deltas load: `MapStore.silently`). `MapAction` is the union of every config, but each config's `func` is still `string`, so it checks fields, not the key. `protocol/client.ts` exports `ACTION_REGISTRY` = map actions + `GAME_ACTIONS` so the craft dialog still lists the preview action.

**Done when:** the Phase 2 fixtures are green, and in the game every tool (terrain, colour, asset, layer) still works by hand.

---

## Phase 5: Sync on/off

- [x] **5.1 One API contract.** Create `libs/engine/world/api.ts` with the map routes and types:
  `GET /api/map/deltas?cx&cy&world` → `{ success, deltas: TileDelta[] }`;
  `GET /api/map/chunks?world` → `{ success, chunks: {cx, cy, updated}[] }`;
  `POST /api/map/deltas` body `{ world?, cx, cy, deltas, replace?, updatedAt? }` → `{ success }`.
  Export the paths as constants and the bodies as types.
- [x] **5.2 Server.** `libs/server/world/mapRouter.ts`: use the constants and types, and read an optional `world`
  (default `"default"`). Open the db with the same rule as `apps/game-world/worldFiles.ts` `worldDb(name)` (~line 41):
  **move `worldDb()` into `libs/server/world/serverDatabase.ts`** so both use it, and keep the name check
  `isValidWorldName`. Note: `mapRouter` looks unmounted (grep finds no user). First find where
  `/api/map` is really served (`grep -rn "api/map" webServer.ts apps libs`). If another file serves it,
  remove the duplicate so there is **one** router, and mount that one.
- [x] **5.3 `libs/engine/map/sync.ts`:**
  `interface MapSync { loadChunk(cx, cy): Promise<TileDelta[]>; saveChunk(cx, cy, deltas, opts): Promise<void>; }`,
  `noSync` (load → `[]`, save → nothing), and `serverSync(baseUrl, world)` (the code of
  `iso-engine/map/persistence/map/mapServerPersistence.ts`, using `api.ts`). `MapStore` takes `sync` in its options
  and calls `loadChunk` when it creates a chunk (today's `loadChunkDeltas`). The default is `noSync`.
- [x] **5.4 Game.** `iso-engine/map/persistence/map/cachedPersistence.ts` (from 3.4) implements `MapSync`
  (IndexedDB first, then `serverSync(…, "default")`). Delete `mapServerPersistence.ts`. Update its users
  (`db/mapSyncManager.ts`, `map/syncChunks.ts`) to use `serverSync`. Delete `iso-engine/map/interface.ts`
  (`IMapPersistence`). Move `persistence/user/potionServerPersistence.ts` to `iso-engine/features/potion/`.
**Notes (5.1–5.4):** `/api/map` was already served by `mapRouter` (mounted in `webServer.ts`): there was no duplicate. `worldDb`, `closeWorld`, `WORLD_DIR`, `worldFile` and `createWorldDb` now live in `libs/server/world/serverDatabase.ts`. `MapStore` takes `sync` in its options (`setPersistence` and `ChunkLoader` are gone); the game's `CachedSync` (`iso-engine/map/persistence/map/cachedPersistence.ts`) holds loads until `open()`, called after `syncAtStart`. `gameServer = serverSync("", "default")` is shared by `MapSyncManager` and `syncChunks`. `CachedSync.saveChunk` writes IndexedDB only; the batched push to the server stays in `MapSyncManager`. `libs/engine/map/tests/sync_test.ts` covers `noSync`, the store load and `serverSync`. The potion code in `MapSyncManager` (`markPotionDirty`, `markPotionDeleted`, `loadPotionsFromServer`, the potion push) had no caller, and a `map` → `features` import breaks the layers test, so it was deleted; `features/potion/potionServerPersistence.ts` (moved as asked) now has no user.

- [ ] **5.5 Check by hand (not done: needs the browser):** edit tiles in the game, reload (IndexedDB path), clear site data, reload
  (server path). The World app still lists the saved tiles of `default`.

---

## Phase 6: The city runs on the shared map

- [ ] **6.0 (added, since Phase 1 is dropped)** `CityWorld.createBuilding` must be implemented by `MapCityWorld` too (today `SimWorld.createBuilding/coverTiles` and `GameCityWorld.createBuilding`); decide there how the editor's building layer is kept.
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
- [ ] The city still builds, and the player can still place buildings.
- [ ] The Phase 2 fixtures and `deno test -A` are green.

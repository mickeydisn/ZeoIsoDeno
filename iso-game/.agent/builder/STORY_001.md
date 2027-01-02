# STORY_001: One shared map for the game, the City editor and the Building editor

## Why

Today every tool has its own map:

- **Game:** `iso-game/map/` (`FactoryMap`, `Chunk`, `Tile`, `TilesActions`, persistence).
- **City editor:** `SimWorld` / `SimTile` in `@iso-engine/generator/city/sim/world.ts`. This is a second
  map, with a second copy of the tile-action rules (`lvlAvgSquare`, `colorSquare`, frise rules).
- **Building editor:** only the solver grid. It never sees real tiles. The translation
  "building cell → tile actions" lives in the game (`iso-game/generators/building/buildingAdapter.ts`).

**Goal:** one map, in `@iso-engine/map/`. The game, the City editor and the Building editor all run on it.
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
  deno check iso-game/runtime/gameWorker.ts webServer.ts apps/*/serve.ts apps/*/web/main.ts
  deno test -A libs iso-game apps
  ```
  If `deno test -A` picks up `__archive__/`, run the folders one by one or add
  `"test": { "exclude": ["__archive__"] }` to `deno.json` (do this in Phase 0).
- **Never keep two paths.** When you move a file, update every importer and delete the old file
  in the same commit. No re-export "for compatibility" left behind at the end of a phase.
- `@iso-engine/` must never import from `iso-game/` or `apps/`
  (`@iso-engine/tests/no_game_imports_test.ts` checks it). `fetch` is allowed in `libs/engine`. `Deno.*` and the DOM are not.
- To find every user of a symbol, use: `grep -rn "SymbolName" --include=*.ts iso-game libs apps`.
- If a step says "should be N files" and you find more, stop and ask. Don't guess.

---

## Phase 0: Finish Review_03 (Phases 18–19)

Most of Review_03 Phases 18–19 is already in the working tree: `tileDelta.ts`, `runtime/mapModel.ts`,
`@iso-engine/core/const.ts`, the types in `iso-game/core/types.ts`, and no `getInstance` left. These steps are what is left.

- [x] **0.1 Commit the Review_03 work in progress.** Run the checks above. If green, commit
  it ("Review_03 phases 18-19"). If something is red, fix it before you go on. Every step below assumes a green start.
- [x] **0.2 `deno.json`: exclude the archive from tests.** Add `"test": { "exclude": ["__archive__/"] }`
  at the top level. Then check that a bare `deno test -A` runs and stays green.
- [x] **0.3 `TilesMatrixAvg` overrides only `weight()`.** In `iso-game/map/object/tilesMatrix.ts`
  (about lines 95–115), `TilesMatrixAvg` still has an `override update()` that only calls `super.update()`.
  Delete that method. Run the render by starting the game (`deno task start`) and check that the map still draws.
- [x] **0.4 Finish the `wcBuild` → `building` rename.** The game side is done (`Tile.building`). The city code still says `wcBuild`:
  - `@iso-engine/generator/city/sim/world.ts`: the `CityTile.wcBuild` field (about line 46) and the `SimTile.wcBuild` getter (about line 90) → `building`.
  - `@iso-engine/generator/city/sim/path.ts` (about lines 79, 83) and `sim/graph.ts` (about line 114): read `.building`.
  - `apps/generator-city/tests/city_test.ts` (about lines 149–150).
  - Comments that say `WcBuildActions` (`world.ts` lines ~3, 188, 198, 206; `building/config/normalize.ts:81`;
    `building/generate/generator.ts:2`): write `BuildingActions`.
  - Check: `grep -rn "wcBuild\|WcBuild" --include=*.ts iso-game libs apps` → only the
    `WcBuildConf_*` ids in `@iso-engine/generator/city/conf.ts` are left (data, kept: the city still builds).
- [x] **0.5 Two different types are called `TileDelta`.** `iso-game/map/object/tileDelta.ts:6`
  (`DeltaData & {x, y}`, the flat form the game sends) and `@iso-engine/world/types.ts:24`
  (`{x, y, data}`, a row of the server db). Rename the game one to `FlatTileDelta` and update its importers.
- [x] **0.6 `check-border.sh`.** Open `iso-game/.agent/check-border.sh` and check that it also runs
  `iso-game/map/tests` and `apps/game-iso/tests`. Add them if they are missing.

**Done when:** the checks are green, and Review_03's checklist (§5, Phases 18–19) can be ticked, except
`RawTile`, which is deleted in Phase 3.

---

## Phase 1: dropped

Decided not to do it: the city keeps building buildings (game and City editor). The phase numbers below are unchanged.

---

## Phase 2: Safety net (fixtures before the move)

These fixtures prove that Phases 3–7 change no result. Record them **now**, on the current code.

- [x] **2.1 Game tiles.** Already covered by `iso-game/map/tests/generatorParity_test.ts` (`golden_tiles.json`). Green.
- [x] **2.2 City run fixture.** Done: `@iso-engine/generator/city/tests/city_golden_test.ts` + `city_golden.json` (re-record with `RECORD=1`; the env flag replaces `--record`):
  - input: the default city config, `TEST_TERRAIN` of size 80 (no map config: the terrain is the test one), start at its centre;
  - record: the final `lvl`, `color` and `frise` arrays (as plain number arrays) and the number of steps, into
    `city_golden.json` next to the test (a `--record` env flag writes the file, as in `generatorParity_test.ts`);
  - the test compares against the file (levels with `assertAlmostEquals` 1e-6).
- [x] **2.3 Building action fixture.** Done (`building_actions_test.ts`, `building_actions.json`, `RECORD=1` to re-record; actions are cloned through JSON so `undefined` fields are dropped). New test in `iso-game/map/tests/`: on a fresh map model (as
  `generators_test.ts` builds it), record every `doAction` config that `generateBuilding()` sends for
  `house_a` at (5, 5). Wrap `model.actions.doAction` to push into a list, and save it as `building_actions.json`.
  The test compares the list.
- [x] **2.4** Committed (`0a97de9`, `92437a6`) the fixtures alone ("fixtures before shared map").

---

## Phase 3: The map core moves to `@iso-engine/map`

Target files (new): `@iso-engine/map/{types,tile,tileDelta,chunk,store,source}.ts`.
What blocks the move today: the map files import types from `iso-game/core/types.ts`, and
`factoryMap.ts` imports the server persistence directly.

- [x] **3.1 Shared map types first.** Create `@iso-engine/map/types.ts` and **move** into it from
  `iso-game/core/types.ts`: `ItemsBox` (and the types it uses), `TileInfo`, `TileEntityInfo`, `ActionField`,
  `ActionFieldType`. In `iso-game/core/types.ts`, re-export them (`export type { … } from "@iso-engine/map/types.ts"`).
  This re-export stays: `protocol/` and the page read them from `core/`. Check that `iso-game/map/object/tile.ts`,
  `object/itemsBox.ts` and `action/utils/types.ts` now import from `@iso-engine/map/types.ts`.
- [x] **3.2 Move `GenCell` and the map generator.** Move `iso-game/map/factory/mapGenerator.ts` to
  `@iso-engine/map/source.ts`:
  - `export interface ChunkSource { chunk(cx, cy): GenCell[]; cellAt(x, y): GenCell }`;
  - `MapGenerator` becomes `GeneratorSource implements ChunkSource` (same code, same `setConf`);
  - `loadMapConf()` (it uses `fetch`) moves too;
  - add `FlatSource` (every cell: one level, one colour, no items) for the Building editor and tests.
  - Importers to update (4): `handlers/game/handler/handlers-init.ts`, `runtime/mapModel.ts`, `runtime/services.ts`, and
    `@iso-engine/generator/map/generate.ts` (check what it imports: it must not import the game).
- [x] **3.3 `Tile` without `RawTile`.** Move `object/tile.ts` and `object/tileDelta.ts` to `@iso-engine/map/`.
  - `Tile` stores `readonly cell: GenCell` and gets **getters** for the fields read from `RawTile` today
    (`rLvl, rLvl2, rPeak, rErosion, rFlore, rBuildTile, fHydro, fTemp, fLvl, fDensity, peakValue, peakType, rawBiome, genLvl,
    genLvl2, genLvlWater, genColor, genItems`). Keep the same names, so callers don't change.
  - Delete `object/tileRaw.ts`. In `iso-game/map/tests/generatorParity_test.ts`, replace `new RawTile(x, y, gen.cellAt(x, y))`
    with the cell itself (`gen.cellAt(x, y)`) and read its fields directly.
  - Runtime-only fields leave `Tile`: `entities`, `temporaryItems`, `cityNode`, `addEntity`, `removeEntity`,
    `clearTemporaryItems`. Create `iso-game/map/gameTile.ts`: `class GameTile extends Tile` with exactly those.
  - `Tile.fm: FactoryMap` → `Tile.map: MapStore` (3.4). `nearTiles` etc. use `this.map.getTile`.
  - `toJsonInfo()` uses `entities`, so it moves to `GameTile`.
- [x] **3.4 One `Chunk` class + `MapStore`.**
  - `@iso-engine/map/chunk.ts`: **one** class `Chunk` (merge `BaseChunk`, `ChunkGen` and `Chunk`; delete `BaseTile`
    and the `export { CHUNK_SIZE }`). The constructor takes `(store, cx, cy)` and builds tiles with
    `store.newTile(x, y, cx, cy, cell)`. It keeps `getDeltas()`, `applyDeltas()` and `isLoaded`.
  - `@iso-engine/map/store.ts`: `class MapStore` = today's `FactoryMap`, **without persistence**:
    - `constructor(source: ChunkSource, options?: { tileFactory?, sync?: MapSync })`. `tileFactory` defaults to
      `(…) => new Tile(…)`, and the game passes `GameTile`. `sync` arrives in Phase 5. For now keep the
      `setPersistence` behaviour but with **one** injected object: the "web first, then server" fallback
      (`factoryMap.ts` ~64–95) moves into `iso-game/map/persistence/map/cachedPersistence.ts`, and `services.ts` builds it.
    - Same public methods: `getExistingChunk`, `getChunk`, `chunkPoint`, `getRoundTile`, `getTile`, `getTileNoGen`,
      `getTileColor`, `getTileLvl`. Rename `gen` → `source`.
    - Add `onChange(listener: (tile: Tile) => void)`: the tile setters (`lvl`, `color`, `isBlock`, `isFrise`, items) call
      `this.map.notify(this)`. This replaces `listTilesUpdated` in Phase 4.
  - Delete `iso-game/map/factory/` and `iso-game/map/object/{chunk,const,tile,tileDelta}.ts`.
    Importers to update: `factoryMap.ts` has 6 (`generators/building/buildingActions.ts`, `generators/city/cityAdapter.ts`,
    `handlers/game/handler/playerClimb.ts`, `world/entity/cityEntity.ts`, `runtime/mapModel.ts`, `runtime/services.ts`).
    `chunk.ts` has 2 (`features/itemsBox/itemsBox.tiles.ts`, `runtime/mapModel.ts`). `tile.ts` has 2
    (`generators/building/buildingAdapter.ts`, `world/entity/cityEntity.ts`). Game code that uses runtime fields types tiles as `GameTile`.
  - Replace imports of `object/const.ts` with `@iso-engine/core/const.ts`.
- [x] **3.5 `tilesMatrix.ts` → `iso-game/render/tilesMatrix.ts`.** Only `render/` and one lvl action use it.
  Done now (the layers test forbids `map` → `render`): the lvl action has its own `squareAround` loop (it reads a size×size square around (x, y)).
- [x] **3.6** Tests: `iso-game/map/tests/*` and `tileDelta_test.ts` move with their code
  (`@iso-engine/map/tests/`) where they need only the map. Tests that need the game stay in `iso-game/map/tests/`.
  All Phase 2 fixtures are still green.

**Done (note: `iso-game/map/` also still holds `interface.ts` (Phase 5) and `object/itemsBox.ts`).**
**Done when:** `iso-game/map/` holds only `gameTile.ts`, `action/` (moves in Phase 4) and `persistence/`.
`grep -rn "FactoryMap\|RawTile\|ChunkGen\|BaseChunk" --include=*.ts iso-game libs apps` gives nothing (comments included).

---

## Phase 4: The tile actions move to `@iso-engine/map/actions`

- [x] **4.1 Move the folder.** Move `iso-game/map/action/{actions,builder,structures,utils}` to
  `@iso-engine/map/actions/`. Inside it, `ActionContext` becomes `{ map: MapStore }` (no more `fm`, `listTilesUpdated`,
  `listTilesWithTempItems`). Fix every `ctx.fm` → `ctx.map`.
- [x] **4.2 `TilesActions` → `MapActions`** (`@iso-engine/map/actions/mapActions.ts`):
  - `constructor(map: MapStore)`, plus `doAction(conf)`, `doActions(confs)` and `register(action)`;
  - no `ChunkSaver`: dirty chunks come from `map.onChange` (Phase 3.4). Move the "mark the chunk dirty" code
    (`tilesActions.ts` `handleAutoSave`, ~65–83) to the game. `runtime/services.ts` subscribes
    `map.onChange(tile => sync.markChunkDirty(chunk of tile))`.
- [x] **4.3 Temporary preview items stay in the game.** The action `temporatyItemsForceKey`
  (`actions/item/item.action.ts` ~106–121; also fix the key typo → `temporaryItemsForceKey`, and grep for callers
  of the old key in `iso-game` and `apps/game-iso`) moves to `iso-game/map/gameActions.ts` and is added with
  `actions.register(…)` in `services.ts`. The game keeps its own `listTilesWithTempItems` and `clearAllTemporaryItems()`
  (used by `render/canvasMapDrawer.ts:156`).
- [x] **4.4 Typed actions.** In `@iso-engine/map/actions/registry.ts`, export
  `type MapAction = …` as the union of every action's config (the `cmd.ts` builder already infers each one).
  `doAction(conf: MapAction)`. Fix the compile errors this shows (they are real typos or missing fields).
- [x] **4.5 Importers to update:** `features/{asset,color,layer,terrain}/*.tools.ts` (`cmd`), `tools/type.ts`,
  `generators/building/*`, `generators/city/cityAdapter.ts`, `runtime/*`, `iso-game/tests/layers_test.ts`.
  Delete `iso-game/map/action/`.

**Notes:** `ActionContext` is `{ map }`; dirty chunks come from `map.onChange` (muted while saved deltas load: `MapStore.silently`). `MapAction` is the union of every config, but each config's `func` is still `string`, so it checks fields, not the key. `protocol/client.ts` exports `ACTION_REGISTRY` = map actions + `GAME_ACTIONS` so the craft dialog still lists the preview action.

**Done when:** the Phase 2 fixtures are green, and in the game every tool (terrain, colour, asset, layer) still works by hand.

---

## Phase 5: Sync on/off

- [x] **5.1 One API contract.** Create `@iso-engine/world/api.ts` with the map routes and types:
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
- [x] **5.3 `@iso-engine/map/sync.ts`:**
  `interface MapSync { loadChunk(cx, cy): Promise<TileDelta[]>; saveChunk(cx, cy, deltas, opts): Promise<void>; }`,
  `noSync` (load → `[]`, save → nothing), and `serverSync(baseUrl, world)` (the code of
  `iso-game/map/persistence/map/mapServerPersistence.ts`, using `api.ts`). `MapStore` takes `sync` in its options
  and calls `loadChunk` when it creates a chunk (today's `loadChunkDeltas`). The default is `noSync`.
- [x] **5.4 Game.** `iso-game/map/persistence/map/cachedPersistence.ts` (from 3.4) implements `MapSync`
  (IndexedDB first, then `serverSync(…, "default")`). Delete `mapServerPersistence.ts`. Update its users
  (`db/mapSyncManager.ts`, `map/syncChunks.ts`) to use `serverSync`. Delete `iso-game/map/interface.ts`
  (`IMapPersistence`). Move `persistence/user/potionServerPersistence.ts` to `iso-game/features/potion/`.
**Notes (5.1–5.4):** `/api/map` was already served by `mapRouter` (mounted in `webServer.ts`): there was no duplicate. `worldDb`, `closeWorld`, `WORLD_DIR`, `worldFile` and `createWorldDb` now live in `libs/server/world/serverDatabase.ts`. `MapStore` takes `sync` in its options (`setPersistence` and `ChunkLoader` are gone); the game's `CachedSync` (`iso-game/map/persistence/map/cachedPersistence.ts`) holds loads until `open()`, called after `syncAtStart`. `gameServer = serverSync("", "default")` is shared by `MapSyncManager` and `syncChunks`. `CachedSync.saveChunk` writes IndexedDB only; the batched push to the server stays in `MapSyncManager`. `@iso-engine/map/tests/sync_test.ts` covers `noSync`, the store load and `serverSync`. The potion code in `MapSyncManager` (`markPotionDirty`, `markPotionDeleted`, `loadPotionsFromServer`, the potion push) had no caller, and a `map` → `features` import breaks the layers test, so it was deleted; `features/potion/potionServerPersistence.ts` (moved as asked) now has no user.

- [ ] **5.5 Check by hand** (22/12/2026, `essai/sauvegarde.ts`: a raised tile is seen again after a reload and after clearing the site data (screenshots); the last scripted re-run is pending, the World app list is not checked): edit tiles in the game, reload (IndexedDB path), clear site data, reload
  (server path). The World app still lists the saved tiles of `default`.

---

## Phase 6: The city runs on the shared map

- [x] **6.0 (added, since Phase 1 is dropped)** `createBuilding` is a function given to `MapCityWorld` (`BuildingMaker`):
  the game passes one that calls its building generator; the editor passes `previewBuildings(size, seed)`
  (grows `size` free tiles from (x, y), sets a `tile.building` mark and writes the building layer to the journal).
- [x] **6.1** `@iso-engine/generator/city/mapWorld.ts`: `MapCityWorld implements CityWorld` over a `MapStore` + `MapActions`.
  With a `region` it listens to `map.onChange` and journals lvl, colour and frise changes (as region index + value,
  the format the replay already reads). Without one (the game) it adds no listener.
- [x] **6.2 The game.** `cityAdapter.ts` is `new SimCity(new MapCityWorld(map, actions, gameBuildings(model)), x, y, param).run()`. `GameCityWorld` is deleted.
- [x] **6.3 The editor.** `sim/run.ts`: `runSimulation` builds `MapStore(BoundedSource(GeneratorSource, x, y, size), { sync: noSync })`
  and calls `runOnStore` (the tests pass a `TestSource` store). `regionArrays(store, x, y, size, waterLvl)` reads the arrays.
  The city runs in world coordinates; `runOnStore` shifts the result back to the square's local coordinates, so the UI files did not change.
- [x] **6.4 Second map deleted:** `SimWorld`, `SimTile`, the copied `doActions` and `mapTerrain`. `makeTestTerrain` is now `TestSource`
  in `@iso-engine/map/source.ts`. `CityTile` is `Pick<Tile, …>` + neighbours. Small map changes this needed:
  `ChunkSource.contains?` (a map with edges: `Tile.isLoaded` is false outside; `BoundedSource`, `TestSource`) and
  `MapStore.getChunk` marks a chunk loaded at once when sync is `noSync` (nothing to wait for).
- [x] **6.5** The "city parity" test is deleted. The city fixture (2.2) is green on the shared map: steps, nodes, colours and frise
  are identical, levels within 1e-4 (the old map rounded levels to float32, the shared `Tile` keeps float64).
  The editor's source test now checks the preview against the game's chunk cells.
- [x] **6.6 Check by hand** (done 22/12/2026, `apps/game-iso/essai/ville.ts`: all good; sync to the World app not needed, it places cities in a chosen world): City editor preview, replay forward/back, variations. Then sync on with
  `serverSync(world)` and open that world in the World app (not wired yet: the editor uses `noSync`).

---

## Phase 7: The building generator runs on the shared map

- [x] **7.1 Solver input.** In `@iso-engine/generator/building/generate/generator.ts` (`GenerateOptions`, ~47–53) and
  `grid.ts`, replace `blocked: ReadonlySet<string>` with `isBlocked: (x: number, y: number) => boolean`. Update the
  Building editor (`apps/generator-building/web/app.ts` ~32, ~93, ~115: `isBlocked: (x, y) => state.blocked.has(cellKey(x, y))`)
  and the solver tests. The golden test `building/tests/generator_golden_test.ts` must stay green.
- [x] **7.2 `placeBuilding` in libs.** New `@iso-engine/generator/building/place.ts`. Move from
  `iso-game/generators/building/buildingAdapter.ts`: `rotated()`, `drawTile()` (it returns `MapAction[]` instead of calling
  `doAction`), `withSteps()` and the seed-retry loop (`ATTEMPTS`). Signature:
  `placeBuilding(cfg, map: MapStore, x, y, steps) → { ok: true, actions, cells } | { ok: false, error }`.
  `isBlocked` = `map.getTile(x, y).isFrise`. The seed comes from `map.getTile(x, y).rBuildTile`, as today.
  `BuildingMark` moves too (it is plain data).
- [x] **7.3 Game.** `iso-game/generators/building/buildingActions.ts` calls `placeBuilding`, then
  `actions.doActions(result.actions)`, then sets `tile.building` marks. Delete `buildingAdapter.ts`.
  The building fixture (2.3) and the two building tests in `generators_test.ts` stay green.
- [x] **7.4 Building editor.** In `apps/generator-building/web/app.ts`, keep a `MapStore(new FlatSource(...), { sync: noSync })`.
  After `regenerate()`, apply `placeBuilding`'s actions to it. Add a view option "tiles" in `ui/gridCanvas.ts` that draws
  each cell with the tile's colour and asset key from the store (next to today's face/edge view). Sync on
  (`serverSync(world)`, with a world picker) is a follow-up story: it is **not** in this phase.

**Notes (Phase 7):** `isBlocked(x, y)` replaced `blocked` everywhere (solver, link test, tests, editor). `placeBuilding(cfg, map, x, y, steps | null, { seed?, startTile? })`
in `@iso-engine/generator/building/place.ts`; the editor passes its own seed and start tile (one attempt, no retry) and `steps = null` (the config's phases as they are).
`BuildingActions.createBuilding` applies `result.actions` and sets the `BuildingMark`s. `buildingAdapter.ts` is deleted; the building fixture test goes through
`BuildingActions`. The editor's `drawOnMap()` builds a `FlatSource` store, marks blocked cells as frise, and the new "tiles (map view)" checkbox draws colour + first asset key.
New test `building/tests/place_test.ts`. Not checked by hand (needs the browser): the "tiles" view in the Building editor.

---

## Phase 8: Guard rails and docs

- [ ] **8.1** New test `@iso-engine/tests/one_map_test.ts`: no file other than `@iso-engine/map/store.ts` declares a method
  `getChunk(` in `libs/`, `iso-game/` or `apps/` (string search, same style as `no_game_imports_test.ts`).
- [ ] **8.2** `iso-game/tests/layers_test.ts`: `iso-game/map` may import only `@iso-engine/…` and `iso-game/core`.
- [ ] **8.3** Root `AGENT.md`: replace "The contract" with "One map: `@iso-engine/map` (source + sync). Generators read and
  write it through `MapActions`." Add 3 lines on persistence: format in `@iso-engine/world`, server in `libs/server/world`,
  client cache in `iso-game/map/persistence`. Update `iso-game/.agent/AGENT.md` and
  `apps/.agent/app-builder/AGENT.md` where they name `FactoryMap`, `TilesActions`, `SimWorld` or `wcBuild`.
- [ ] **8.4** Tick Review_03 §5 Phases 18–19 and link this story from it.

## End state

- [ ] One map implementation: `@iso-engine/map`. `FactoryMap`, `SimWorld` and `RawTile` no longer exist.
- [ ] The game, the City editor and the Building editor build a `MapStore` with a source + a sync (`off` / `server` / `cached`).
- [ ] The city still builds, and the player can still place buildings.
- [ ] The Phase 2 fixtures and `deno test -A` are green.

# Agent notes: `iso-engine/map/`

**What this file is.** A map of `iso-engine/map/` for an agent (or a person)
about to change it: what each folder does, how a tile is made, changed and
saved, and the rules the code relies on but doesn't state. Read it before
exploring; then open only the files it points to.

Keep it a reference, not a log. Add a fact when it would save the next reader
an exploration or prevent a bug. Don't add dated entries or a list of changes.
Git history already records those. When a fact here stops being true, fix or
remove it.

---

## 1. Role of the folder

`iso-engine/map/` is the game's **world model**. It covers:

- **Generation**: tiles from noise, seeded by `World.seed` (`iso-engine/world/world.ts`).
- **Storage in memory**: chunks of 32 × 32 tiles, made on demand.
- **Editing**: the tile actions that tools call.
- **Persistence**: IndexedDB in the browser, SQLite on the server, and the
  sync between them.
- **Older generators**: cities and buildings.

It runs inside the **game web worker** (`iso-engine/gameWorker.ts`). The
server side of the persistence (SQLite db, `/api/map` and `/api/potions`
routes) is not here: it lives in `libs/server/world/` and runs on the Deno
server (`webServer.ts`). Nothing in `iso-engine/` uses `Deno.*` or oak
(checked by `iso-engine/tests/no_server_code_test.ts`).

The import alias `@iso-game/` points to `./iso-engine/` (see `deno.json`).
Drawing the map is not done here. It lives in `iso-engine/render/`.

```
map/
  interface.ts         IMapPersistence only (stale: the classes are the truth). The other I* interfaces were removed.
  object/              data classes
    tileRaw.ts         RawTile: generated-only values (noise r*, f*, genLvl2, genColor, genItems, rawBiome)
    tile.ts            Tile extends RawTile: current state + dirty / delta logic; holds its `fm` (neighbours, chunk)
    chunk.ts           CHUNK_SIZE = 32; BaseChunk → ChunkGen (generate + smooth) → Chunk (getDeltas / applyDeltas)
    tilesMatrix.ts     TilesMatrix(fm, size, x, y): a square of tiles (avg lvl, ...); TilesMatrixAvg for the screen
    itemsBox.ts        ItemsBox: user content (title + text) placed on a tile
    const.ts           AXE_DIRECTION (4 sides), AXE_DIRECTION2 (4 diagonals)
  mapModel.ts          MapModel = { world, map, actions, buildActions }; createMapModel(saver) builds it with `new`
  factory/             the map and its terrain adapter
    factoryMap.ts      FactoryMap: chunk index, getTile / getChunk, delta loading
    mapGenerator.ts    adapter: MapGenerator runs libs/engine/generator/map for one tile
                       (cellAt) or one chunk (chunk, smoothed) and returns GenCell; RecordRawItem
                       type; loadMapConf() reads iso-config/generator-map/default from the server
                       (defaults when it cannot). The worker calls it in `initWorker` before any chunk.
                       (the terrain code and its defaults live in libs/engine/generator/map/: noise, relief,
                       biomes, items, smoothing; simplex noise in libs/engine/core/simplexNoise.ts)
  action/              current tile-edit system (section 4)
    tilesActions.ts    TilesActions(fm, saver): dispatch + autosave
    actions/           one module per family (block, item, lvl, color) + registry.ts
    builder/           cmd.ts (typed command factory), tileCommandBuilder.ts, assetKey.ts
    utils/             types.ts (defineAction, ActionContext), withShape.ts, geometry.ts, compass.ts
    structures/        scripted structures (`*.structure.ts`: oasis, maze, volcanic crater, ...) built from cmd lists; registry.ts: defineStructure + drawStructure(key, x, y, params). Not used by a tool yet.
  persistence/         section 5
    (const.ts moved to libs/engine/world/const.ts: SERVER_DB_PATH "map_data.db", WORLD_DB_DIR "world_data", WEB_DB_NAME / VERSION)
    db/                mapWebDatabase.ts (IndexedDB), mapSyncManager.ts
    map/               mapWebPersistence.ts, mapServerPersistence.ts (fetch), syncChunks.ts
    user/              potion inventory (potionServerPersistence.ts: fetch to /api/potions)
    (server side: libs/server/world/ serverDatabase.ts (SQLite), mapRouter.ts, userRouter.ts (oak))
```

The city and building generators are not in `map/` since Phase 11: they use
the model, so they sit above it in `iso-engine/generators/` (`city/`:
graph, path factory, nodes; params + config format in
`libs/engine/generator/city/conf.ts`. `building/`: wave-collapse style tiles,
`conf/` per building kind, `conf/assetsCollection/` assets). The world is in
`iso-engine/world/` (`world.ts`, `entity/`).

---

## 2. Coordinates and chunks

- A tile has world coordinates `(x, y)`, which can be negative. Its chunk is
  `(cx, cy) = (floor(x / 32), floor(y / 32))`. Its place inside the chunk is
  the positive modulo: `FactoryMap.chunkPoint`, `Chunk.applyDeltas`.
- `FactoryMap.getTile(x, y)` **creates** the chunk if it is missing. This
  generates the chunk and starts its saved deltas loading, without waiting.
  Use `getTileNoGen`, `getTileColor`, `getTileLvl` or `getExistingChunk` when
  you must not create chunks.
- `chunk.isLoaded` becomes true only once the saved deltas are applied. Until
  then the tiles hold generated values only.
- `Tile.getChunk` (sic) calls `getChunk`, so it also creates the chunk.
- Chunk ids are strings `"cx_cy"`, such as `"0_-1"`. Code splits them on
  `_`, which works for negative numbers.
- The terrain is made by `libs/engine/generator/map/` (one generator, also
  used by the Map Generator and World apps); `factory/mapGenerator.ts` is the
  adapter. `object/chunk.ts` (`ChunkGen`) asks it for a whole chunk, smoothed;
  `object/tileRaw.ts` reads one `GenCell`. To change the terrain, change the
  config in `iso-config/generator-map/default` or the generator there; the
  golden test (`tests/generatorParity_test.ts`, fixture `golden_tiles.json`)
  fails if the default config stops giving the old tiles.

---

## 3. Tile state: generated vs current

`RawTile` computes everything from the seed: `genLvl2`, `genColor` and
`genItems`. `Tile` adds the current state:

- `_currentLvl` (`lvl`) and `_currentColor` (`color`)
- `isBlock`, `isFrise` (a frozen tile: lvl, colour and items can't change)
- `items: RecordRawItem[]`: `{ t: "Svg" | "Asset", key, lvl, off? }`
- `itemsBox?`, `entities`, `temporaryItems` (sic: preview only, never saved)
- `wcBuild?`, `cityNode?`

**A delta is the difference between the current and the generated values.**

- `checkDirty()` and `toDeltaJson()` compare each field with its `gen*`
  value. The delta is `{ x, y, lvl?, color?, isBlock?, isFrise?, items?, itemsBox? }`,
  or `null` if nothing differs.
- `applyDelta()` accepts `{x, y, ...}` and the older `{x, y, data: {...}}`.
  It never touches the `gen*` values.
- Rule: **`gen*` values are references that must never be mutated.** `items`
  starts as a copy (`[...this.genItems]`) because actions edit it in place
  (`push`, `splice` in `clearItem`). If the two arrays were the same object,
  an edit would also change `genItems`. The tile would then never be dirty,
  and the change would silently not be saved. The same applies to
  `_currentColor` and `genColor`: the colour setter replaces the array, so
  keep it that way.
- With no `items` key in a delta, the generated items stay. Removed items
  are saved as `items: []`.

---

## 4. Editing tiles: actions

The current system lives in `action/`:

1. An action is `defineAction(key, execute(conf, ctx), meta?)` in
   `action/actions/<family>/`. `ctx` is `{ fm, listTilesUpdated, listTilesWithTempItems }`.
2. **Every tile it changes must be added to `ctx.listTilesUpdated`.** That
   list is how the change gets saved.
3. Append the action to `ACTION_REGISTRY` (`actions/registry.ts`). Then
   `cmd.<key>({...})` exists, fully typed (`builder/cmd.ts`). `meta.fields`
   describe the UI form (the craft dialog).
4. `withShape(base, key)` / `withLine` turn a single-tile action into a
   brush, shape or line action (`square`, `square2`, `diamond`, `circle`).
5. Call it through `ctx.services.actions.doAction(cmd.x({...}))` or
   `doActions([...])` (game code; the generators get it from the `MapModel`
   they are given). `TileCommandBuilder` collects lists
   for scripts such as `drawStructure/`.

After each `doAction`, `handleAutoSave()` marks the chunks of
`listTilesUpdated` dirty in `mapSyncManager` and clears the list.

Callers outside `action/` that change a tile directly must call
`markChunkDirty(chunk)` on the save queue themselves (game code:
`ctx.services.sync`). Example: the ItemsBox
feature does it in one place,
`iso-engine/features/itemsBox/itemsBox.tiles.ts`.

The tools (`iso-engine/features/<id>/<id>.tools.ts`) call actions. Example:
the Place Asset tool (`features/asset/asset.tools.ts`) calls
`cmd.itemForceKey`.

The older action class (`action_deprecated/`) was archived in Phase 10
(`__archive__/iso-engine/action_deprecated/`): `generators/city/` and `generators/building/` draw
through `TilesActions.doAction({ func, ... })` now. Don't import from it.

---

## 5. Persistence and sync

Two stores hold the same rows, **one row per changed tile**: data = the
delta without `x, y`. Each also keeps, per chunk, the time it last changed
(ms).

| Store | Where | Files | Per-chunk time |
| --- | --- | --- | --- |
| IndexedDB `ZeoIsoMapDB` | browser / worker | `db/mapWebDatabase.ts`, `map/mapWebPersistence.ts` | `MapChunks.timestamp` |
| SQLite `map_data.db` | Deno server | `libs/server/world/serverDatabase.ts`, `libs/server/world/mapRouter.ts`, `map/mapServerPersistence.ts` | `chunk_meta.updated` |

**Flow of a change:**

1. A tile changes. `markChunkDirty(chunk)` takes `at = Date.now()` and calls
   `chunk.getDeltas()` (all dirty tiles of the chunk).
2. It sends them to `mapWebPersistence.saveChunkDeltas`, debounced by 1 s.
   That call **replaces** all of the chunk's rows in IndexedDB and stores
   `at`.
3. Every 5 s, `MapSyncManager.syncToRemote()` POSTs `/api/map/deltas` with
   the chunk's current deltas and the same `at`. The server upserts per tile
   (`UNIQUE(cx, cy, x, y)`) and writes `chunk_meta`. If the POST fails, the
   chunk is queued again.

**Loading** (`FactoryMap.loadChunkDeltas`): IndexedDB first, as the source
of truth. The server is used only when IndexedDB has no rows for the chunk.

**Startup** (`handlers-init.ts` → `mapSyncManager.syncAtStart()` →
`syncChunks.ts`) runs before `FactoryMap.setPersistence`. For each local
chunk, it compares the local and server times:

- local newer, or missing on the server → push with `replace: true`
- server newer → pull
- same time → nothing

Chunks that exist only on the server stay there, and are read on demand.

**HTTP routes** (`libs/server/world/mapRouter.ts`, mounted in `webServer.ts`):

- `GET /api/map/deltas?cx&cy` → `{ deltas: [{ x, y, data }] }`
- `POST /api/map/deltas` with `{ cx, cy, deltas, replace?, updatedAt? }`
- `GET /api/map/chunks` → `{ chunks: [{ cx, cy, updated }] }`

**Saved worlds.** `apps/game-world/worldFiles.ts` opens one
`mapServerDatabase` per world (`world_data/<name>.db`). The default world is
`serverDataBase` / `map_data.db`. It uses `getChunkSummary`,
`getDeltasInRange`, `getMeta` and `setMeta` (the `world_meta` table).

**Known pitfalls:**

- A change that never makes `checkDirty()` true is never saved, by either
  store. When "a tile is not saved", check the tile's dirty detection first
  (section 3), before the sync code.
- If a chunk goes back to having **no** dirty tiles, `getDeltas()` returns
  `[]`. Both saves then return early, so the old rows stay and the change
  comes back on reload. This is a known gap: fixing it needs a "clear chunk"
  path in both stores.
- Without `replace`, the server upsert never deletes rows. A tile reset to
  its generated state keeps its old server row until the chunk is pushed
  with `replace` at startup.
- `IMapPersistence` (`interface.ts`) has only the two-argument
  `saveChunkDeltas`. The real implementations take `at` / `replace` /
  `updatedAt` too.

---

## 6. Singletons and globals

The map model has none of its own since Phase 10. `createMapModel(saver)`
(`map/mapModel.ts`) builds the world, the map (`FactoryMap` with its
`MapGenerator`), `TilesActions` and `WcBuildActions` with `new`, and every
generator, entity and `Tile` gets what it needs from its caller: `City(model,
x, y)`, `PathFactory(fm)`, `new CityEntity(world, fm)`, `new TilesMatrix(fm, …)`,
`tile.fm`. A test makes its own model with a fake saver.

Three lazy singletons are left, all in `map/persistence/`: `MapSyncManager`
(`getInstance()`, exported as `mapSyncManager`), `MapWebPersistence`
(`getInstance()`, exported as `mapWebPersistence`), and the `mapDB` instance
(also `serverDataBase` on the server).

Game code (`iso-engine/runtime/`, `handlers/`, `features/`, `tools/`,
`render/`) reads `ctx.services` (map, mapGen, actions, buildActions, sync,
persistence, db, world, state), built once by `createServices()` in
`iso-engine/runtime/services.ts`. Render code reads the game state from
`DrawContext.gameState`.

The seed of the terrain comes from the map config (`conf.world.seed`, `"mickey"`
in `iso-config/generator-map/default`). `World.seed` is not read any more.

`MapSyncManager` starts its `setInterval` when the module is imported.
Importing it in a test or on the server starts the timer.

---

## 7. Where to look first

| Question | Open |
| --- | --- |
| Why isn't an edit saved / why did it come back? | `object/tile.ts` (checkDirty, toDeltaJson), then `persistence/db/mapSyncManager.ts` |
| How is a tile's height / colour / flora made? | `object/tileRaw.ts` → `factory/mapGenerator.ts` → `libs/engine/generator/map/generate.ts` (config: `iso-config/generator-map/default`) |
| Add a brush or edit action | `action/actions/registry.ts` + a family module, `action/utils/withShape.ts` |
| Tool that edits tiles | `iso-engine/features/<id>/<id>.tools.ts` (e.g. `features/asset/asset.tools.ts`): `brushTool({...})` or `defineTool({...})` (`tools/type.ts`), added to the feature's tool list in the same file; a new feature is a folder + one line in `features/index.ts`. Run by `ctx.tools` (`tools/toolService.ts`) |
| Worker start, persistence wiring | `iso-engine/handlers/game/handler/handlers-init.ts` |
| Server db schema | `libs/server/world/serverDatabase.ts` (`initSchema`) |
| Map generator port / golden test | `libs/engine/generator/map/` |
| Building / city generators | `iso-engine/generators/building/`, `iso-engine/generators/city/`; the ported config editors are in `libs/engine/generator/{building,city}/` |

There are no tests inside `iso-engine/map/`. The checks that cover it are in
`libs/engine/generator/map/tests/` and
`apps/game-world/tests/`.

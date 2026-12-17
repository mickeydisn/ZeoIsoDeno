# Plan: a clean, scalable `iso-engine/`

Source: [Review.md](Review.md). Section numbers (§) point to it.

Target: one-way imports `apps → iso-engine → libs/engine → iso-config`, one
folder per feature, one tool system, typed messages both ways, no legacy
next to live code. "Add a tool" should mean editing one file.

---

## How to use this plan

**Each phase is independent.** You can start any phase from the current
`main`, in any order, and merge it alone. No phase needs another phase to
be done first. When two phases touch the same files, the phase says so under
**Overlaps** and explains what to do in either order.

Suggested order if you have no reason to choose another: 1 → 2 → 3 → 4 → 6 →
5 → 7 → 8 → 9 → 10 → 11. The early phases are small and remove noise for the
later ones. Phase 11 renames many files, so do it when no other phase is in
progress.

**Rules for every phase**

- One branch per phase. Commit file moves (`git mv` + import updates)
  separately from logic changes, so `git blame` stays readable.
- Do not change behaviour unless the step says so.
- Keep [`map/.agent/app-builder/AGENT.md`](../../map/.agent/app-builder/AGENT.md)
  true: if a step moves a path it names, update the path.
- Tick the boxes as you go. Add a line under the step if you had to do
  something different.

**Baseline (do once, before the first phase)**

- [x] Run the checks below on `main` and write down the results here (some
      may already fail). A phase must not add new failures.
      Result (2026-12-16, branch `2027` at `28f445d`):
      - `deno check`: **9 errors**, all known (0 since Phase 5). 8× `TS2305` "gameState.ts has
        no exported member 'Potion'" (importers: `craftPotionDialog.ts`,
        `dialogHelpers.ts`, `potionListDialog.ts`, `toolHandlers-potion.ts`,
        `handler-potions.ts`, `mapSyncManager.ts`, `mapWebDatabase.ts`,
        `potionServerPersistence.ts`) + 1× `TS7006` in
        `craftPotionDialog.ts:167` caused by the same missing type. Phase 5
        (`protocol/types.ts` with `Potion`) or Phase 7 (`potion.types.ts`)
        fixes them.
      - `deno test`: 30 passed, 0 failed.
- [ ] Note the steps of the manual smoke test below that work today.
      (Not done: needs a browser. Run it by hand.)

**Checks run at the end of every phase**

```sh
deno check iso-engine/gameWorker.ts apps/game-iso/web/js/main.ts webServer.ts
deno test -A libs/engine/generator/map/tests apps/generator-city/tests
# since Phase 3 (the golden test moved to the game, plus the import check):
deno test -A libs/engine/tests iso-engine/map/tests
# since Phase 4 (no Deno.* / oak in the game):
deno test -A iso-engine/tests
```

Manual smoke test (`deno task start`, open the game):

1. The map shows; moving and zooming work.
2. Raise terrain with brush size 1 and 3; paint a colour; place an asset.
3. Use a potion; place a building.
4. Reload: every change is still there.

---

## Phase 1: Fix the known bugs

**Goal:** remove the six bugs listed in the Review appendix.
**Overlaps:** Phase 6 rewrites the same tool and click code. If Phase 6 is
done first, bugs 2 and 4 are already gone: tick them and move on.

- [x] Bug 1: in `handlers/game/handler-tools/toolHandlers-attr.ts`
      (`setActiveTool`), store `data.potionId`, not `data.toolId`, as the
      active potion.
      Done. The menu (`potionListDialog.ts`) does send `potionId`.
- [x] Bug 2: remove the potion save after a click in `toolClick`
      (`toolHandlers-action.ts`) and `mouseClick` (`handlers-interaction.ts`).
      The check `"potionId" in result` never matches (the tool is `async`) and
      the tool already saves the potion itself.
      Done. Also removed `potionResult` from `toolExecuted` (worker sends and
      the screen type in `handlers/screen/handler/handler-tools.ts`); it was
      always `undefined`. Both handlers now `await executeAt(...)`, so
      `toolExecuted` is sent after the tool finishes (before: right away).
- [x] Bug 3: in `map/action/utils/withShape.ts`, build a new fields array
      (`[...(base.meta?.fields ?? []), sizeField]`) instead of pushing into
      `base.meta.fields`; handle a missing `meta`.
- [x] Bug 4: call `resetPlateauState()` when the active tool changes (in
      `setActiveTool`).
- [x] Bug 5: make the default building of `ToolStateBuilding` a registry id
      (for example `"lab_pipe_a"`), not `"WcBuildConf_LabPipeA"`.
      Done (`toolState.ts`). Confirmed: `wcBuildAction.ts` looks the id up
      with `getBuildingConfigEntry()` and returned early on the old default,
      so "Place Building" did nothing until a building was picked in the menu.
- [x] Bug 6: in `PlayerState.setXY`, compare `this.y != y`.
      Done as `this.x != x || this.y != y` (log when either changes). It only
      guards a `console.log`.
- [ ] Smoke test steps 2–3; check that the craft dialog no longer shows a
      "Brush Size" field on single-tile actions.
      (Not done: needs a browser. Run it by hand before merging.)

**Done when:** the six fixes are merged and the checks pass.

**Status (2026-12-16):** six fixes made in the working tree of branch
`2027` (not committed, no phase branch created). Checks: `deno check` = the
same 9 baseline errors, no new ones; `deno test` = 30 passed. Left: the manual
smoke test, then commit/merge.

---

## Phase 2: Delete dead code and duplicates

**Goal:** remove code nothing uses, so later phases move less (§4.7).
**Overlaps:** none. Before each delete, grep for the name across the whole
repo, not only `iso-engine/`.

- [x] Delete `tools/toolCmd.ts`.
- [x] Delete `etc/utils/SingletonBase.ts`.
- [x] Delete `map/factory/scripts/simplex-noise.js` (the `.ts` is used).
      Note: `apps/game-iso/web/js/simplex-noise.js` is another unused copy
      (nothing loads it). Left alone: outside `iso-engine/`.
- [x] Remove the unused `toolRegistry` import in `mapIso/render/drawHoverOverlay.ts`.
- [x] Structures: keep one of `drawStrucutre/vocanic.ts` and
      `actionDrawVocanic.ts`, and one `swapPoint.ts`; delete the copy in
      `action_deprecated/ex/` if nothing imports it.
      Done. Nothing imports any `drawStrucutre/` file. Kept the `actionDraw*`
      names (like the other files there): deleted `swapPoint.ts` (same as
      `actionDrawSwapPoint.ts` but for spaces), `vocanic.ts`, and
      `action_deprecated/ex/swapPoint.ts` (old `func:` format; `ex/` is gone).
      **Warning:** `vocanic.ts` was not the same as `actionDrawVocanic.ts`: it
      also raised the terrain (`lvlFlatSquare`/`lvlUpSquare`/`lvlRampShape`),
      where `actionDrawVocanic.ts` only paints circles and has the ramp
      commented out. If that version is wanted, get it back with
      `git show 28f445d:iso-engine/map/action/drawStrucutre/vocanic.ts`.
- [x] `wcBuilding2`: keep one asset set (`json/assets/` or
      `conf/assetsCollection/`), point the code at it, delete the other.
      Done. The code already used `conf/assetsCollection/`; deleted
      `json/assets/` and the unused `json/tile_type/` too. Kept
      `json/detail.md` (a doc of the tile types). AGENT.md updated.
- [x] `map/interface.ts`: delete the interfaces nothing imports; leave a
      comment on the rest saying they are stale.
      Done. Only `IMapPersistence` is left (imported by `factoryMap.ts` and
      `mapServerPersistence.ts`), with the stale note. AGENT.md updated.
- [x] Move `entity/cityEntity2.ts` and `entity/v2/` to `__archive__/iso-engine/`
      if nothing imports them (v1 is live, v3 is the target, see Phase 10).
      Done (`__archive__/iso-engine/entity/`). Only use was a commented-out
      block in `handlers-init.ts`; a comment there now says where v2 went.
      Note: `__archive__/` is in `.gitignore`, so git sees these files as
      deleted; the copy lives only on this disk (and in git history).
- [ ] Smoke test step 1–4.
      (Not done: needs a browser. Run it by hand before merging.)

**Done when:** every listed file is deleted or archived, or has a note
saying why it stays.

**Status (2026-12-16):** all deletes done in the working tree of branch
`2027`, on top of the Phase 1 changes (not committed, no phase branch).
Every target was grepped across the whole repo first. Checks: `deno check` =
the same 9 baseline errors, no new ones; `deno test` = 30 passed. Left: the
manual smoke test, then commit/merge.

---

## Phase 3: `libs/engine` stops importing the game

**Goal:** move the pure code that `libs/engine` reads from `iso-engine` into
`libs/engine` (§7.2, §7.4). After this phase the library no longer depends
on the game.
**Overlaps:** Phase 9 also touches `map/factory/`. Either order works: only
the import paths change.

- [x] Add `"@engine/": "./libs/engine/"` to the imports of `deno.json`.
      (esbuild's deno loader reads the same import map, so the browser
      bundles resolve it too.)
- [x] Move `mapIso/asset/assetOptiConfig.ts` → `libs/engine/asset/sheetConfig.ts`.
- [x] Move `mapIso/asset/assetPlacement.ts` → `libs/engine/asset/placement.ts`.
- [x] Move `mapIso/utils/simpleIso/IsometricProjector.ts` and the iso maths
      of `mapIso/utils/iso/` → `libs/engine/iso/`. Turn its `TilesMatrix`
      import into a type-only import of a small interface.
      Done: `libs/engine/iso/projector.ts`, with `IsoLevelGrid { size,
      avgLvl, tiles: {lvl}[][] }` in place of `TilesMatrix`.
      **Different:** `mapIso/utils/iso/` (isomer: Path, Shape, Color,
      canvas drawing) stays in the game. Only the game's renderer uses it
      and `libs/engine` never imported it, so moving it brings nothing here.
- [x] Merge `map/generator/city/cityConf.ts` + `pathConfig.ts` →
      `libs/engine/generator/city/conf.ts`.
      (`git mv cityConf.ts`, then `pathConfig.ts` pasted on top and deleted.
      The description string of `DEFAULT_CITY_PARAM` and
      `iso-config/generator-city/default.json` now name the new path.)
- [x] Move `map/factory/data/{biomes,items}.ts` →
      `libs/engine/generator/map/defaults.ts`.
      **Different:** `libs/engine/generator/map/defaults/{biomes,items}.ts`,
      two files kept apart (1000 lines together; `git log --follow` keeps
      working).
- [x] Move `map/factory/scripts/simplex-noise.ts` and `etc/utils/color.ts` →
      `libs/engine/core/`. (As `core/simplexNoise.ts` and `core/color.ts`;
      the empty `etc/utils/`, `factory/data/`, `factory/scripts/` are gone.)
- [x] Move `map/persistence/const.ts` → `libs/engine/world/const.ts`.
- [x] Remove the last imports of `word.ts` / `map/object/*` from
      `libs/engine/generator/map/conf.ts` (use a type, or a value from
      `iso-config`). The golden test may keep comparing against `iso-engine`:
      move that test to `iso-engine/` (it tests that the game and the library
      agree), so `libs/` stays clean.
      Done: `conf.ts` imports `./defaults/*`. The test was split: the 4
      tests that read `RawTile` / `Chunk` / `World` are in
      `iso-engine/map/tests/generatorParity_test.ts`; the curve, sampling
      and config tests stay in `libs/engine/generator/map/tests/map_test.ts`.
- [x] Update every importer to `@engine/...` (game, `libs/server`,
      `apps/asset-*`, `apps/generator-*`).
      Done by a script that resolves every relative / `@iso-game/` import.
      Code inside `libs/` keeps relative paths (`libs/server` included).
      Comments, both AGENT.md files and `iso-config/Constant.ts` updated.
- [x] Run the golden tests; they must pass unchanged.
- [x] Add a check (test file or pre-commit) that
      `grep -rE "iso-engine|@iso-game|@iso-web" libs/` is empty.
      Done: `libs/engine/tests/no_game_imports_test.ts` checks the import
      specifiers only (comments may name game files).
      **Different:** it covers `libs/engine`, not `libs/server`:
      `libs/server/config/` still imports `mapIso/asset/assetConfigFiles.ts`,
      which is server code and moves to `libs/server` in Phase 4. Phase 4
      should widen the check to all of `libs/`.

**Done when:** the grep is empty, the checks pass, smoke test steps 1–2 work.

- [ ] Smoke test steps 1–2.
      (Not done: needs a browser. Run it by hand before merging.)

**Status (2026-12-16):** done on branch `phase-3-engine-no-game` (from
`2027` at `dc29c6f`), staged, not committed. Checks: `deno check` = the 9
baseline errors; a `deno check` of all 474 `.ts` files gives the same 28
errors at the same places as before the phase; `deno test` = 31 passed (30
+ the import check). `apps/asset-manager/tests` has 1 failure
("every file valid, labels unique": `perso-move`) that exists before this
phase too: a config data problem, not from the moves.

---

## Phase 4: Server code leaves the engine

**Goal:** the engine runs in a browser worker; it must not hold oak routers,
SQLite or `Deno.*` (§7.2, §7.4).
**Overlaps:** none.

- [x] Move `mapIso/asset/assetConfigFiles.ts` → `libs/server/assetConfigFiles.ts`.
      Keep `ASSET_CONFIG_URL` (or whatever the client reads) in `iso-config`.
      `ASSET_CONFIG_URL` stays in `iso-config/Constant.ts`. Its `REPO_ROOT`
      is now `new URL("../../", import.meta.url)` (one level less deep).
- [x] Move `map/persistence/db/serverDatabase.ts`,
      `map/persistence/map/mapRouter.ts`, `map/persistence/user/userRouter.ts`
      → `libs/server/world/` (`apps/game-world` also opens the db, so a lib
      fits better than `apps/game-iso/server/`).
      Inside `libs/` the imports are relative (`./serverDatabase.ts`,
      `../../engine/world/const.ts`).
- [x] Update the importers: root `webServer.ts`, `apps/game-world/worldFiles.ts`,
      `libs/server/config`, `apps/asset-*`, `apps/generator-map`.
      Also `libs/server/config/tests/store_test.ts`,
      `apps/asset-manager/tests/model_test.ts`, the comments that named the
      old paths (`sheetConfig.ts`, `asset-manager/configFiles.ts`,
      `worldFiles.ts`), and both AGENT.md files.
- [x] Check that `map/persistence/` now holds only client code
      (`mapWebDatabase`, `mapWebPersistence`, `mapServerPersistence`,
      `mapSyncManager`, `syncChunks`, `potionServerPersistence`).
- [x] Add a check: `grep -rE "Deno\.|from \"[^\"]*oak" iso-engine/ --include=*.ts`
      is empty.
      **Different:** the check is a test,
      `iso-engine/tests/no_server_code_test.ts` (added to the checks block).
      The plain grep is not empty and cannot be: test files use
      `Deno.test`. The test skips `tests/` folders, `*_test.ts` files and
      comment lines.
- [x] If Phase 3 is done: widen `libs/engine/tests/no_game_imports_test.ts`
      to all of `libs/` (`libs/server` no longer imports `assetConfigFiles.ts`
      from the game). Note: `serverDatabase.ts` imports `SERVER_DB_PATH`
      from `@engine/world/const.ts` after Phase 3, from `../const.ts` before.
      It now scans `libs/engine`, `libs/server` and `libs/web` and passes.
      The file stays in `libs/engine/tests/` so the checks block is unchanged.
- [ ] Smoke test step 4 (reload keeps changes = server routes still work);
      open each asset tool app once.
      Partly done: the three moved routers, mounted alone on a spare port,
      answer `GET /api/potions`, `/api/map/chunks`, `/api/map/deltas` and
      `/api/asset-config` with data (200). Not done: the browser steps.

**Status (2026-12-16):** done in the working tree (on `staging`, after
`35e1475`), not committed, git not touched: the files were moved with
`mv`, so git sees delete + add until you `git add -A`. Checks: `deno check`
= the 9 baseline errors; the full `deno check` (same file list as Phase 3)
gives the same 23 errors at the same places. (Phase 3 said 28: 5 of those
were fake "Cannot find module 'copy.ts'" errors from file names with
spaces split by the shell, not real errors.) `deno test` (checks block) =
32 passed. All tests of `libs/ apps/ iso-engine/` = 191 passed, 1 failed:
the known `perso-move` config data failure.

**Done when:** the grep is empty and saving to the server still works.

---

## Phase 5: Typed border with the web app (`protocol/`)

**Goal:** the engine never imports `@iso-web`; the web app reaches the worker
only through typed messages and imports only types from `iso-engine/protocol/`
(§6.6, §7.2, §7.4).
**Overlaps:** Phase 7 moves handler files into `features/`; if it is done
first, the `ctx.emit` calls are made there instead. Phase 6 changes
`toolExecuted`; whichever phase is second adapts its type in
`protocol/toScreen.ts`.

- [x] Create `iso-engine/protocol/` with `input.ts`, `toWorker.ts`,
      `toScreen.ts`, `types.ts`, `index.ts`.
      Plus `client.ts`, see "Web app" below.
- [x] Move `TypeKeysActionUpdate` and the key names from
      `apps/game-iso/web/js/main/keyboad.ts` → `protocol/input.ts`; the DOM
      listener stays in the web app. Update the two engine importers.
      `KEY_BIND` + `TypeKeysActionUpdate`. The type is now
      `number | boolean` per key: the page always sent booleans and the
      worker only tests truthiness. `EventUpdateKeyboard.keys` uses it (no
      more cast).
- [x] `protocol/toWorker.ts`: re-export the message types derived from the
      game handler list (today in `handlers/handlers.ts`).
      `ToWorkerMsg` (type-only import, so no worker code reaches the page)
      and `msgToWorker`, a `Proxy` typed by that union:
      `msgToWorker.setActiveTool({ toolId })` → `{ toolId, action }`. The
      old `msgToWorker` / `msgToScreen` built from the handler lists are
      gone (only `canvasMapDrawer` used `msgToScreen`).
- [x] `protocol/toScreen.ts`: declare every event the worker sends (FPS,
      tileInfo, toolExecuted, potionDBSynced, itemsBox, assets…). Find them
      by grepping `action:` in sends from the worker.
      12 events: `FPS`, `tileInfo`, `infoCardPositions`, `assetGroups`,
      `assetPreview`, `toolExecuted`, `potionDBSynced`, `itemsBoxCreated`,
      `itemsBoxUpdated`, `itemsBoxPicked`, `itemsBoxOverlayOpen`,
      `itemsBoxCleared`. `ToScreen` maps name → payload; `ToScreenMsg` is
      the union; `ScreenHandlers<Ctx>` is what the page implements.
- [x] Add `ctx.emit(name, payload)` to the game context, typed by
      `toScreen.ts`. Replace each literal `{ action: "...", ... }` send with it.
      `TGameHandlerContext.emit` (set in `gameWorker.ts`) calls
      `GameMessageHandler.emit`. All 18 sends replaced: 14 in handlers,
      1 in `potionTool.ts`, 1 in `canvasMapDrawer.ts`, 2 in `gameWorker.ts`
      (which uses `this.gameHandler.emit`). `GameMessageHandler`'s outgoing
      type is now `TGameIncomingMessages | ToScreenMsg`.
- [x] `protocol/types.ts`: the plain types the UI needs (`Potion`,
      `PotionActionEntry` (one copy), the parts of `ItemsBox`, building config
      info, `ActionField`). The model classes import them from here too.
      `Potion`, `PotionActionEntry`, `ItemsBox*`, `ActionField*` are defined
      here; `payerState.ts`, `itemsBox.ts`, `action/utils/types.ts`
      re-export them (the duplicate in `gameState.ts` is gone). `TileInfo`
      and `WcConfTile` are type re-exports from the model (large types,
      moving them is Phase 7 work). Also `DEFAULT_USERNAME`
      (`"mickey-test"`), used by `PlayerState` and the page.
      This fixes the 9 baseline `deno check` errors (missing `Potion`).
- [x] Move `handlers/screen/` → `apps/game-iso/web/js/screen/`. The web app
      implements the handlers against `toScreen.ts`, so a missing handler is
      a type error.
      `screen/index.ts` now holds `indexScreenHandler` and
      `ScreenMessageHandler` (out of `handlers/handlers.ts`), and assigns
      the index to `ScreenHandlers<TScreenHandlerContext>`: removing a
      handler gives `TS2741 Property 'FPS' is missing` (tried). The
      handlers' `Event*` types are now aliases of `ToScreenMsgOf<…>`.
      **Different:** new `screen/screenState.ts` (`username`, `inventory`).
      The page kept its own `gobalGameState` instance (a second one, on the
      main thread) only for these two fields; it now uses this small object.
- [x] Menu: replace the 18 `postMessage({ action: "setActiveTool", ... })`
      and the `"updateKeyboard"` post in `keyboad.ts` with `msgToWorker.*`.
      **Different:** every `postMessage({ action })` of the page was
      converted, not only `setActiveTool`: 76 calls in 15 files. The types
      found two mismatches, fixed without behaviour change:
      `setBrushSize` got `number | string` (ranges always pass a number, so
      `Number(value)`); `setBuildingParams` was sent without `endLoop`,
      which the worker never reads (now optional).
- [x] Menu: replace the raw `MessageHandler` in `assetMenu`, `assetDialog`,
      `buildingMenu`, `building/states` with the typed `ScreenMessageHandler`.
- [x] Web app: import engine types only from `@iso-game/protocol/` (no more
      `../../../../../../iso-engine/` paths, no model classes).
      **Different:** the page still runs three engine things on the main
      thread. `protocol/client.ts` re-exports them so the border stays one
      folder: the bus (`MessageHandler`, `buildHandlerIndexes`), the action
      catalog `ACTION_REGISTRY` (its `meta` builds the craft form), and
      `loadLocalPotions()` (the potion list reads the browser db before the
      worker has synced; was a dynamic import of `mapWebDatabase.ts`).
      Result: the page bundle went from 506 KB to 244 KB (it no longer pulls
      the game handlers), the worker bundle from 437 KB to 357 KB (it no
      longer pulls the screen handlers and menu code).
- [x] Add checks: `grep -r "@iso-web" iso-engine/` is empty;
      `grep -rE "iso-engine/|@iso-game/" apps/game-iso/web/js/ | grep -v protocol/ | grep -v gameWorker.ts`
      lists only the bus (`handlers/handlers.ts`) if anything.
      **Different:** a test, `iso-engine/tests/protocol_border_test.ts`
      (run by `deno test -A iso-engine/tests`), reads the import specifiers
      (relative paths resolved), so comments do not count. Both lists are
      empty: the bus is reached through `protocol/` too. Checked that it
      fails on an added `@iso-game/word.ts` import.
- [ ] Smoke test steps 1–4 and every menu section once.
      Partly done: both entries bundle with the server's esbuild setup, and
      `msgToWorker` builds the same messages as the old literals. Not done:
      the browser steps.

**Status (2026-12-16):** done in the working tree (on `staging`, after
`a330e5f`), not committed, git not touched (`handlers/screen/` moved with
`mv`: run `git add -A` to see renames). Checks: `deno check` = **0 errors**
(baseline was 9, all fixed by `Potion` in `protocol/types.ts`). The full
`deno check` (Phase 4 file list, moved paths swapped) = 14 errors, the 23 of
Phase 4 minus those 9, no new ones (the 2 `keyboad.ts` DOM errors moved up
some lines). `deno test` (checks block) = 34 passed. All tests of
`libs/ apps/ iso-engine/` = 193 passed, 1 failed: the known `perso-move`
config data failure.

**Done when:** both greps pass and every menu action still reaches the worker.

---

## Phase 6: One tool system

**Goal:** one registry, one click pipeline, one tool shape with a typed
result and its own state; brush tools become data (§4.2, §4.4, §4.5, §6.2–6.4).
**Overlaps:** Phase 1 bugs 2 and 4 (this phase removes the same code; fine in
either order). Phase 7 moves tool files; if it is done first, rewrite the
tools where they are.

- [x] Write the `ToolService` (in `ctx`): index built from the tool list,
      duplicate keys throw at startup, `setActive(key)`, `active()`,
      `click(tile)` (always `await`s), feature state access.
      [`tools/toolService.ts`](../../tools/toolService.ts), in the context
      as `ctx.tools`, built in the `GameWorker` constructor from `TOOLS`
      ([`tools/register.ts`](../../tools/register.ts)).
      **Different:** `click(tile, ctx)` takes the context (the service is
      built before the context exists). The state is reached as fields
      (`ctx.tools.tileStates`, `.assetStates`, …), not `state<K>(id)`:
      there are no feature ids before Phase 7. Also `activeKey()`.
- [x] Delete the `ToolRegistry` singleton (`tools/toolRegistry.ts`); move
      what `ToolState` keeps (brush, colour, asset, potion, building) into
      the service or its state slices.
      `tools/toolRegistry.ts` and `handlers/game/states/toolState.ts` are
      gone; the slice classes moved unchanged to
      [`tools/toolStates.ts`](../../tools/toolStates.ts).
      `ctx.toolState` → `ctx.tools` everywhere (render `DrawContext` too).
      The `initRegistry()` call in `initWorker` is gone.
- [x] Write one `screenToWorldTile()` and use it in `mouseMove`,
      `mouseClick` and `GameWorker.sendHoveredTileInfo`.
      In [`handlers/game/handler/tileInput.ts`](../../handlers/game/handler/tileInput.ts)
      (`runtime/input/` does not exist yet). Returns `null` before the first
      frame; `mouseClick` used to throw there.
- [x] Make `mouseClick` and `toolClick` call the same path:
      `tile → tools.click(tile) → emit toolExecuted`. Remove the other code.
      `clickTile(tile, ctx)` in `tileInput.ts`. `toolClick` keeps its own
      way to get the tile (grid cell or x/y; the page never sends it today).
      **Different:** the "pick an ItemsBox on the map" check moved into
      `clickTile`, so `toolClick` respects it too. `toolExecuted` now sends
      `success: result.ok` and `reason` (was always `true`); the page only
      logs it.
- [x] Object-form `defineTool({ key, name, icon, category, brush, state, execute })`.
      `ToolResult = { ok: boolean; reason?: string }`. Other data for the UI
      goes through an event, not the return value.
      `execute(input, ctx, state)`, `input = { x, y, brush }`. The unused
      return values are dropped: `{ pickedColor }` (eyedropper),
      `{ activeAsset }` (asset picker), the potion result. No event added:
      the page never read them.
- [x] `category` becomes a string declared by each tool file (no closed
      union in `tools/type.ts`).
- [x] Tool state: created by the service, reset on activate (plateau's
      target moves there; remove the module globals).
      `resetPlateauState()` and the module globals are gone.
- [x] Add a test: `iterShape(x, y, 1, "square")` yields only `(x, y)`.
      In [`tests/tools_test.ts`](../../tests/tools_test.ts), with 7 more:
      unique game keys, duplicate throws, no active tool, async tool awaited
      with the brush size, state reset on switch (two-click tool), brush
      back to 1 for a tool without brush, `brushTool` sends the square
      action with `size` 1 and 3.
- [x] Write `brushTool({ key, name, icon, category, action })` that always
      calls the shape variant with `size = brush`.
      In [`tools/type.ts`](../../tools/type.ts). `size = max(1, brush)`
      (the slider's min is 1, so same as before).
- [x] Rewrite `layerTools.ts`, `terrainTools.ts`, `colorTools.ts`,
      `assetTools`, the building tool and the potion tool, one file per commit.
      15 tools are `brushTool`s (layer ×4, terrain ×5, colour ×4,
      clear_items); plateau, the pickers, place_asset, place_itemsbox,
      place_building and use_potion are `defineTool`s. Same keys, so the
      menu is unchanged (19 keys checked against the menu ids).
      **Different:** git was not touched, so no commits.
- [ ] Smoke test step 2 with each tool of the menu, brush 1 and 3; plateau
      twice, switching tool between the two clicks.
      (Not done: needs a browser. The plateau case is covered by the
      two-click test.)

**Status (2026-12-16):** done in the working tree (on `staging`, after
`c3b8ccc`), not committed, git not touched. Checks: `deno check` = 0
errors. Full `deno check` (Phase 5 list, deleted/new files swapped) = the
same 14 errors as Phase 5. `deno test` (checks block) = 42 passed (34 + 8
new). All tests of `libs/ apps/ iso-engine/` = 201 passed, 1 failed: the
known `perso-move` failure. Worker bundle 357 → 352 KB. `if (bsize <= 1)`
is gone from `tools/` (the hover overlay still reads the brush size to
draw it).
`map/.agent/app-builder/AGENT.md`: the "Tool that edits tiles" row names
`brushTool` / `defineTool` / `register.ts` / `ctx.tools`.

**Done when:** `toolRegistry.ts` is gone, no `if (bsize <= 1)` is left, there
is one click path, and every menu tool works.

---

## Phase 7: One folder per feature

**Goal:** a feature (tools + messages + state) lives in one folder and is
registered with one line; the three hand-written lists go away (§4.1, §5,
§6.1).
**Overlaps:** Phases 5 and 6 (see their notes). This phase works with the
tool shape that exists when you start it.

- [x] Write `defineFeature({ id, tools, handlers, state })` and a typed
      `mergeFeatures()` that keeps the literal handler types (so
      `msgToWorker.*` stays typed). Check with `deno check` before moving
      any file.
      In `tools/feature.ts`. `mergeFeatures()` returns the handlers typed as
      the union of the features' handlers, and throws on a duplicate feature
      id or handler action. Checked with a type test (scratch file, not kept):
      the 34 `ToWorkerName`s are the same before and after, payloads stay
      typed, an unknown action is an error.
      **Different:** a feature can also have `beforeClick(tile, ctx)`,
      which runs before the active tool and can take the click. The ItemsBox
      "pick on the map" mode uses it, so `clickTile` no longer knows about
      ItemsBox.
      **Different:** a feature's tool list is typed `readonly AnyTool[]`
      (and `beforeClick` has typed parameters). Inferred, it makes
      `FEATURES` refer to itself: a tool's type needs `ctx`, and
      `ctx.tools.state(id)` gets its type from `FEATURES`.
- [x] Create `features/index.ts` with `FEATURES = [...] as const`; derive
      the tool list and the game handler list from it.
      `FEATURE_HANDLERS = mergeFeatures(FEATURES).handlers`; the
      `ToolService` is built from `FEATURES` (`new ToolService(FEATURES)` in
      `gameWorker.ts`) and indexes the tools in list order (same order as
      the old `register.ts`, checked by a test).
      **Different:** feature state is reached as `ctx.tools.state(id)`,
      typed from `FEATURES` (`state("color")` is a `ColorState`, and
      `state("terrain")` is a type error). The slices `tileStates`,
      `assetStates`, `potionStates`, `itemsBoxStates` and `buildingStates`
      are gone. The tool service still has two core slices: `tileSelectStates`
      and `brushStates` (the old `tileStates` without the colour).
- [x] One commit per feature, moving its files into `features/<id>/`:
      `terrain`, `layer`, `color`, `asset`, `itemsBox`, `potion`, `building`,
      `view`, `query`. Name files `<id>.tools.ts`, `<id>.handlers.ts`,
      `<id>.state.ts` (§6.8).
      Each folder has an `index.ts` with its `defineFeature`. The tool list
      sits at the bottom of `<id>.tools.ts`, so adding a tool means editing
      that one file. Moves:
      - `tools/tiles/{terrain,layer,color,asset}Tools.ts` →
        `features/<id>/<id>.tools.ts`
      - `place_itemsbox` → `features/itemsBox/itemsBox.tools.ts`
      - `tools/building/structureTools.ts` →
        `features/building/building.tools.ts`
      - `tools/potions/potionTool.ts` → `features/potion/potion.tools.ts`
      - `toolHandlers-{asset,itemsBox,potion}.ts` →
        `features/<id>/<id>.handlers.ts`
      - `handlers-query-building.ts` and `setBuildingConfig` /
        `setBuildingParams` → `building.handlers.ts`
      - `setColor` → `color.handlers.ts`
      - `handlers-view.ts` → `features/view/view.handlers.ts`
      - `handlers-query.ts` → `features/query/query.handlers.ts`

      State classes: `color.state.ts`, `asset.state.ts`,
      `itemsBox.state.ts`, `potion.state.ts`, `building.state.ts`.
      **Different:** `tools/building/buildingConfigRegistry.ts` went to
      `map/generator/wcBuilding2/buildingConfigRegistry.ts`, not into the
      feature. `wcBuildAction.ts` (model) imports it, so the model no longer
      imports `tools/`. Its path is updated in `apps/generator-city/`
      (`configFiles.ts`, `tests/city_test.ts`) and in a field help text of
      `libs/engine/generator/city/conf.ts`.
      **Different:** `handlers-attr.ts` became the core
      `handlers/game/handler/handlers-tools.ts`: `toolClick`,
      `setActiveTool`, `setBrushSize`. `setActiveTool` still stores the
      optional `potionId` in `state("potion")`, because the message is
      shared by every tool. Its unused copy of `_getBlobUrlFromAsset` was
      dropped.
      **Different:** git was not touched: files were moved with `mv`, no
      commits.
- [x] Potion: one `potion.types.ts` (remove the second `PotionActionEntry`
      in `gameState.ts`), `potion.store.ts` for the database calls, drop the
      unused `activePotionId` in `PlayerState` if nothing reads it.
      `Potion` and `PotionActionEntry` now live in
      `features/potion/potion.types.ts`. `protocol/types.ts` re-exports them
      (type-only), so the page still imports only `protocol/`. The second
      copy had already gone in Phase 5.
      `potion.store.ts` holds `storePotion` / `removeStoredPotion`
      (mapDB).
      `PlayerState` loses `activePotionId` (nothing read it), `inventory`
      and the `Potion` re-export.
      **Different:** the inventory moved too, into `PotionState`
      (`state("potion").inventory`), because only the potion feature reads
      it.
      Seen, not changed: `mapSyncManager.markPotionDirty` /
      `markPotionDeleted` are never called, so the worker saves potions only
      in IndexedDB.
- [x] ItemsBox: tools that change tiles outside an action call
      `markChunkDirty` in one place (§3.2 rule 3).
      `features/itemsBox/itemsBox.tiles.ts`: `itemsBoxAt`, `setItemsBoxAt`
      (sets or clears, marks the chunk dirty) and `replaceItemsBox` (every
      loaded copy, marks their chunks dirty). The tool and the 4 handlers
      that wrote `tile.itemsBox` call these.
- [x] Delete `tools/register.ts`, `handlers/game/handler-tools/toolHandlers.ts`
      and the hand-written list in `handlers/game/index.ts` (keep the core
      handlers: init, render, view, input).
      Also deleted: `toolHandlers-action.ts` (moved into `handlers-tools.ts`)
      and the empty folders `handler-tools/`, `handler-query/`,
      `tools/{tiles,potions,building}/`.
      `handlers/game/index.ts` is now
      `gameHandlers = [...coreHandlers, ...FEATURE_HANDLERS]`, with
      `coreHandlers` = init, render, interaction (input), tools.
      **Different:** "view" is a feature (`setIsoConfigLayer` was its only
      handler), so the core keeps init, render, input and tools. This also
      fixes `setIsoConfigLayer` being listed twice before.
- [ ] Smoke test steps 1–4.
      (Not done: needs a browser.)

**Status (2026-12-16):** done in the working tree (on `staging`, after
`cb0f841`), not committed, git not touched. Checks:
- `deno check` on the 3 entry points: 0 errors.
- Full `deno check` (501 files: the Phase 6 list with moved files swapped
  and new files added): the same 14 errors, at the same places, as Phase 6.
- `deno test` (checks block): 46 passed. `iso-engine/tests/tools_test.ts`
  has 12 tests (4 new: same tool list as before, unique handler actions,
  `mergeFeatures` duplicates, `state(id)`, `beforeClick`).
- All tests of `libs/ apps/ iso-engine/`: 205 passed, 1 failed (the known
  `perso-move` failure).
- `deno lint` on the changed folders: only 3 old findings, in
  `gameState.ts` and `tickUpdateKeyboard.ts`, which this phase did not
  change.
- Bundles: `main.ts` 244,272 bytes (unchanged); worker 352 → 355 KB.
- `map/.agent/app-builder/AGENT.md`: the ItemsBox `markChunkDirty` note
  and the "Tool that edits tiles" row point to `features/`.

**Done when:** adding a tool to an existing feature means editing one file,
and adding a feature means one folder + one line in `features/index.ts`.

---

## Phase 8: Services in the context

**Goal:** code gets its dependencies from `ctx.services`, not from
singletons or module globals; the import cycles go away (§4.3, §6.5).
**Overlaps:** touches many files but only their imports and first lines;
rebase is easy. Can be spread over several merges: each module is one step.

**Scope (updated after Phase 7):** `getInstance()` is called ~70 times, but
most calls are inside the map model and the old generators (`map/factory/`,
`map/object/tile.ts`, `map/object/tilesMatrix.ts`, `map/generator/`,
`entity/`). Phases 9 and 10 rewrite or delete that code, so threading a
context through it now would be thrown away. This phase does the **game
layer**: `gameWorker.ts`, `handlers/`, `features/`, `tools/`, `mapIso/`.
The map model keeps its singletons; `createServices()` hands out the same
instances, so both sides share one map.

- [x] Write `GameServices` and `createServices()` in `runtime/services.ts`
      (map, actions, buildActions, sync, persistence, db, world, state). It
      calls the existing `getInstance()`s / module instances once. Tools
      stay at `ctx.tools` (Phase 6/7), not in services.
      Note: `MapWebDatabase` is now exported (as a type for `services.db`).
      `GameWorker` builds the services as a field: `createServices()`.
- [x] Add `services` to the game context; type the context without naming
      `GameWorker`: a `GameLoop` interface lists what handlers use from the
      worker (breaks the `contexts.ts` ↔ `gameWorker.ts` cycle).
      `GameLoop` (in `contexts.ts`): `assetLoader`, `canvasMap`,
      `canvasMapDrawer`, `startLoop()`, `stopLoop()`; `GameWorker implements
      GameLoop`. **Different:** `ctx.world` is removed; it is
      `ctx.services.world` (one way to reach it).
- [x] One `World`: the worker made `new World()` while the map code
      (`TilesActions`, generators) used `World.getInstance()`, so there
      were two. `createServices()` uses `World.getInstance()`.
      Behaviour change, but none visible: both had seed `"mickey"`; the NPCs
      were in the worker's copy, now in the shared one.
- [x] Replace in the game layer, module by module: `FactoryMap.getInstance()`,
      `TilesActions.getInstance()`, `WcBuildActions.getInstance()`,
      `mapSyncManager`, `mapWebPersistence`, `mapDB`, `gobalGameState`.
      Done: `gameWorker.ts`; handlers init, render, interaction, tools,
      `tileInput.ts`; features asset, terrain, color, building, potion,
      itemsBox, view, query; `brushTool` (`tools/type.ts`); render
      `canvasMapDrawer.ts`, `drawTile.ts`. Helpers take the services they
      need as first argument: `itemsBoxAt(s, x, y)` /
      `setItemsBoxAt` / `replaceItemsBox` (`Pick<GameServices, "map" |
      "sync">`), `storePotion(s, potion)` / `removeStoredPotion` (reads the
      username from `s.state`). The climb code gets the tile height as a
      function: `blockClimb(…, tileLvl)`, `tickUpdateKeyboard(state, keys,
      tileLvl)`, built by `tileLvlOn(services.map)`.
      **Different:** not one commit per module (git is not touched in this
      work); the steps are small enough to review as one diff.
      Left: `protocol/client.ts` (page side, not the worker) still imports
      `mapDB` lazily to read potions; the page has no services.
- [x] `GameState` has no `getInstance()` and no `gobalGameState`: one is
      made in `createServices()`. Render code reads it from `DrawContext`.
      `screenToWorldTile(drawCtx, state)`: `state` is now required.
- [x] Move `handlers/game/states/` → `runtime/state/` (`payerState.ts` →
      `playerState.ts`); remove the player's import of `mapIso/render/`
      (the animator lives in the draw context; the mouse helper gets the
      tile, not the `DrawContext`).
      `DrawContext.playerAnim` (made in `CanvasMapDrawers`);
      `playerUIState.setMouseScreen(toTile)` takes a function, still called
      only when not throttled; `mouseTileOnScreen(drawCtx, x, y)` in
      `tileInput.ts` does the projection. `runtime/state/` imports only a
      type from render (`IsoConfig`).
- [x] Check there is no cycle left: `deno info iso-engine/gameWorker.ts`
      shows no `contexts.ts` ↔ `gameWorker.ts` ↔ `handlers.ts` loop.
      Result (`deno info --json`, cycles found with Tarjan): no runtime
      cycle contains `gameWorker.ts`, `contexts.ts` or `handlers.ts`.
      Runtime cycles left: the map model (`factoryMap` ↔ generators ↔
      `entity/cityEntity`, 16 files: Phases 9–10), `wcAbstractBuildConf` ↔
      `wcUtils` (Phase 10), and `etc/handlers/` (`type` ↔ `messageHandler`
      ↔ `handlerCmd`, Phase 11). Type-only: `contexts.ts` ↔ `features/`
      (the context types `tools` from `FEATURES`, the features type their
      handlers with the context); erased at runtime, by design (Phase 7).
- [ ] Smoke test steps 1–4.
      (Not done: needs a browser. Run it by hand.)

**Status (Phase 8):** done in the working tree, not committed (git not
touched). The "done when" grep finds nothing in the game layer;
`getInstance()` in `runtime/` is only in `createServices()`.
Checks: `deno check` of the 3 entry points: 0 errors. Full `deno check`
(502 files): the same 14 errors as after Phase 7. Checks block: 46 passed.
All tests (`libs/ apps/ iso-engine/`): 205 passed, 1 failed (the known
`perso-move` one in `apps/asset-manager/tests/model_test.ts:177`). Lint of
the changed files: only old findings (the same 10 as on `HEAD`; the
unused `DrawContext` import in `gameState.ts` is gone). The brush test in
`tests/tools_test.ts` now passes a fake `services.actions` instead of
patching the `TilesActions` singleton. Bundles: page 244,312 bytes (+40),
worker 355,503 (+0.7 KB). Message names: the same 34, typed.

**Done when:** `grep -rn "getInstance()\|gobalGameState\|mapSyncManager\.\|mapDB\.\|mapWebPersistence\."`
over `gameWorker.ts handlers/ features/ tools/ mapIso/` finds nothing, and
`getInstance()` appears in `runtime/` only in `createServices()`. The map
model (`map/`, `entity/`) is left to Phases 9–10.

---

## Phase 9: The game uses the `libs/engine` map generator

**Goal:** one terrain generator; the map config edited in
`apps/generator-map` reaches the game (§7.3).
**Overlaps:** Phase 3 (import paths only).

- [x] Run the golden test `libs/engine/generator/map/tests/map_test.ts`: it
      must pass before you start.
      It passed (the checks block: 46 passed). The golden test that compares
      with the game's old code lives in `iso-engine/map/tests/` since Phase 3.
- [x] Before deleting anything: dump what the old generator makes.
      **Different:** a new step. The golden test compared the new generator
      with the old `RawTile` / `Chunk`; once the old code is gone it needs
      something to compare with. `iso-engine/map/tests/golden_tiles.json`
      holds 576 tiles, 616 tiles over every level byte (pins 64 and 196
      included) and 4 smoothed chunks (negative ones included), dumped from the
      old code. The test reads it (`generatorParity_test.ts`).
- [x] Write the adapter in `map/factory/`: generated cell → `RawTile`.
      `map/factory/mapGenerator.ts`: `MapGenerator.cellAt(x, y)` (one tile,
      not smoothed) and `.chunk(cx, cy)` (32 × 32 tiles, smoothed), both
      giving `GenCell`s. `RawTile` is now a plain holder of a `GenCell`.
      **Different:** it calls `noiseGrid` / `tilesGrid` / `smoothByChunk`, not
      `generateRegion`: that one stores Float32, the game used Float64, and
      I wanted the same numbers.
- [x] `ChunkGen` / `FactoryTile*` call `libs/engine/generator/map` through
      the adapter; read the `MapConf` from `iso-config` like the tools do.
      `ChunkGen` asks for a whole chunk (no more 36 × 36 tiles made then cut
      to 32 × 32). `loadMapConf()` reads `GET /generator-map/api/state` and
      takes `default` (the page and the worker have no disk); it falls back
      to the built-in defaults, with a warning, if the server does not
      answer or the files are bad. `initWorker` calls it before the first
      chunk. A new service, `ctx.services.mapGen`, holds the generator.
- [x] Golden test still passes; compare a few chunks by eye in the game.
      The golden test passes at 1e-9. Not done: the eye check needs a browser.
- [x] Check that saved deltas still apply (same `gen*` values = no visual
      change on an existing save).
      The values are the same (golden test), and a delta stores absolute
      values, so it applies as before. A tile that is not edited has no delta.
- [x] Delete the old generator code in `map/factory/` that nothing calls.
      Deleted: `factoryTileRawGenerator.ts`, `factoryTileGenerator.ts`,
      `factoryGenerator.ts`, `factoryBiomes.ts`, `object/biomes.ts`.
      `wcBuildTileDrawer` kept a `FactoryGenerator` field it never read;
      removed. `RecordRawItem` moved to `mapGenerator.ts`; `CHUNK_SIZE` to
      `object/const.ts` (re-exported by `chunk.ts`) to avoid an import loop.
- [ ] Change a value in `apps/generator-map`, reload the game, see it.
      Not done: needs a browser. Checked instead: `loadMapConf` reads the
      running server and gives the defaults back (same JSON); a test sets a
      new seed and the tiles change (`another map config reaches the tiles`).

**Done when:** `map/factory/` is only the adapter and the golden test passes.
`map/factory/` also holds `factoryMap.ts` (the chunk index); the adapter is the
only terrain code in it.

**Different:** `World.seed` ("mickey") is no longer read by the terrain: the
seed is `conf.world.seed`, which is the same value in `default/`. Phase 10
removes `World.seed` with the `World` singleton. `chunkSize` is fixed to
`CHUNK_SIZE` (32): the game's chunks and saves use it; another value in a map
config is ignored with a warning.

**Status (Phase 9):** type check of the 3 entry points: 0 errors; the full
check: the same 14 errors as before; checks block: 48 passed; all tests: 207
passed, 1 failed (the known `perso-move`); lint: only old `any` findings.
Bundles: page 246.4 KB (+2 KB), worker 378.9 KB (+23 KB: `conf.ts` and
`generate.ts` now ship in the worker). Not run: the browser smoke test.

---

## Phase 10: Generators and entities off the legacy code

**Goal:** remove `action_deprecated/`, the model → tools import, and the
old entity versions (§4.6, §4.7, §6.7).
**Overlaps:** none in code; it needs play-testing time.

- [x] Move `tools/building/buildingConfigRegistry.ts` next to the building
      generator (`map/generator/wcBuilding2/registry.ts`, or
      `generators/building/` after Phase 11). The tool imports the registry,
      never the reverse.
      Done in Phase 7: `map/generator/wcBuilding2/buildingConfigRegistry.ts`.
- [x] Add a header to `action_deprecated/`: "do not import from new code".
      **Different:** skipped: the folder was archived in the same phase (see
      below), with a `README.md` there saying the same.
- [x] City: replace `action_deprecated` calls with `cmd.*` + `TilesActions`,
      or call `libs/engine/generator/city/sim` (already a port). Run
      `apps/generator-city/tests/city_test.ts` before and after.
      The city draws through `TilesActions.doAction({ func, … })` of
      `map/action/` (every `func` it uses is in the registry). **Different:**
      `city_test.ts` tests the `libs/engine` port, not the game's city, so it
      cannot show a change here. Instead: the same scene on the last commit
      and on the working tree (a city at (-600, -600) and every building type,
      `Math.random` seeded): 42 nodes, 3997 edited tiles, same hash of
      their colours / items / flags, same sum of levels, both times.
      **Different:** the city and the buildings are now *saved*. The old
      `TilesActions` never marked chunks dirty, the new one does (autosave).
      `lvlSet` with level 0 now sets 0 (the old one ignored it); nothing
      calls it with 0.
- [x] Buildings: same for `wcBuilding2`. First decide (and write here)
      whether `libs/engine/generator/building` can replace it or not.
      **Decision: it cannot, now.** `libs/engine/generator/building` is another
      generator (solver, grow / close / repair phases, edge graph, its own
      random numbers, configs of `iso-config/generator-building`), not a port
      of `wcBuilding2`: the buildings would look different and need
      play-testing. `wcBuilding2` stays; it draws through the new actions.
- [x] Move `action_deprecated/` to `__archive__/iso-engine/`.
      `__archive__/iso-engine/action_deprecated/` (+ README).
      `WcConfTileFunction` gained the `func` field the data already had (the
      type hid it, and the old call passed no `func` as far as TypeScript
      knew).
- [x] Add `defineStructure(key, conf => TileCommandBuilder)` and register
      the structures of `drawStrucutre/`; optional `place_structure` tool.
      `map/action/drawStrucutre/registry.ts`: `defineStructure(key, draw)`,
      `STRUCTURE_REGISTRY` (10 structures), `drawStructure(key, x, y, params)`.
      **Different:** `draw` takes `(x, y, params)` and returns the action
      list, like the existing `actionDrawX` functions (a builder per config
      would have meant rewriting all ten). No `place_structure` tool: a tool
      needs a form in the web app. `tests/structures_test.ts`: every
      structure builds, and only with registered actions.
- [ ] Entities: wire v3 (goals + scripts) in place of `cityEntity.ts` (v1);
      archive v1.
      Not done. v3 is not a drop-in: it draws the `ghost` asset (v1: the
      `PersoCity-NN` sprites), has no `DirectionTurner` (smooth turning), is
      slower (0.015 vs 0.06), and the renderer, `Tile.toJsonInfo` and the
      NPC path code read v1's names (`items`, `assetkey`). Wiring it changes
      what the player sees: needs play-testing. Both versions now take the map
      as an argument (`new CityEntity(world, fm, conf)`).
- [ ] Play a city and a few buildings; reload; NPCs move.
      Not done: needs a browser.
- [x] Left over from Phase 8: the map model (`map/factory/`,
      `map/object/tile.ts`, `tilesMatrix.ts`, `map/generator/`, `entity/`)
      gets `FactoryMap` / `TilesActions` / `World` from its caller, not
      from `getInstance()`; then `createServices()` builds them with `new`
      and the `getInstance()`s go away.
      `map/mapModel.ts`: `MapModel` and `createMapModel(saver)`;
      `FactoryMap(gen)`, `Chunk(fm, …)`, `Tile(fm, …)` (it keeps `tile.fm`),
      `TilesActions(fm, saver)`, `WcBuildActions(model)`, `City(model, …)`,
      `PathFactory(fm)`, `new World()`, entities take `fm`. `getInstance()` is
      gone for `FactoryMap`, `TilesActions`, `WcBuildActions`, `World`,
      `MapGenerator`. **Not removed:** `MapSyncManager`, `MapWebPersistence`
      and `mapDB` (the browser side of saving, in `map/persistence/`): they
      are not model code. Dead code removed on the way:
      `TilesMatrixSelected`, the unused `world` fields.

**Done when:** no file imports `action_deprecated/`, `entity/` holds one
version, and the model imports nothing from `tools/`.
Two of three: `action_deprecated/` is archived and nothing imports it, and
the model imports nothing from `tools/` (checked with grep); `entity/` still
holds v1 and v3.

**Status (Phase 10):** type check of the 3 entry points: 0 errors; the full
check: the same 14 errors as before; checks block: 54 passed; all tests: 213
passed, 1 failed (the known `perso-move`); lint: 44 findings against 45 on
the last commit. Bundles: page 176 KB (-70 KB), worker 369 KB (-10 KB). New
tests: `generators_test.ts` (a building of every type, a city road, a whole
city: tiles change and chunks are marked for saving) and
`structures_test.ts`. Not run: the browser smoke test.

---

## Phase 11: Final shape, names and docs

**Goal:** the folder layout of §5.2 and the names of §4.8, plus the docs
that keep it that way. Pure renames: no logic change.
**Overlaps:** touches almost every file. Start it when no other phase branch
is open; any phase done later simply uses the new paths.

- [x] Layer folders (`git mv` + imports, one commit each):
      `etc/handlers/` → `core/bus/`, `etc/utils/` → `core/utils/`,
      `mapIso/` → `render/`, `map/generator/` → `generators/`,
      `word.ts` → `world/world.ts`, `entity/` → `world/entity/`,
      `gameWorker.ts` + loop + context → `runtime/` (`runtime/services.ts`
      and `runtime/state/` exist since Phase 8). Keep a one-line
      re-export at `iso-engine/gameWorker.ts` if the web bundler entry needs
      the old path.
      Done with one script that moved the files with plain `mv` and rewrote
      every relative and `@iso-game/` import (relative paths are recomputed
      from the new place): 79 files moved, 57 files rewritten. The type check
      gave the same 14 errors after the move.
      **Different:** (1) git was not touched, so no `git mv` and no commits:
      one working tree to commit as you like. (2) `etc/utils/` no longer
      exists (Phase 2 deleted it), so there is no `core/utils/`; the iso
      maths (`mapIso/utils/iso/`) went to `render/utils/iso/`. (3)
      `mapIso/render/*` became `render/*` (no `render/render/`);
      `mapIso/asset/` → `render/asset/`. (4) `wcBuilding2/` → `generators/building/`
      (`json/` and `conf/` moved with it). (5) `entity/CitienBheavior.ts` and
      `CitizenTrais.ts` became `world/entity/CitizenBehavior.ts` and
      `CitizenTraits.ts`. (6) `tools/` and `handlers/` stay top folders: moving
      them into `runtime/` is a rename with no gain until the layers are
      cleaner. (7) No re-export at `iso-engine/gameWorker.ts`: the page's
      worker entry (`apps/game-iso/web/js/gameWorker.ts`) imports
      `@iso-game/runtime/gameWorker.ts`, so nothing needs the old path.
- [x] Split the frame loop out of `gameWorker.ts` into `runtime/loop.ts`.
      `FrameLoop(services, emit, drawer)` owns the frame counter, the FPS,
      the world tick, the redraw and the hovered-tile info. `GameWorker` (now
      ~50 lines) builds the services, tools and handler and delegates
      `startLoop` / `stopLoop`. **Different:** no `runtime/context.ts`: the
      context type stays in `handlers/game/contexts.ts` (it is the type of the
      handlers, and moving it is another rename without gain).
- [x] Typos (one commit): ~~`gobalGameState`~~, ~~`payerState.ts`~~ (both
      gone in Phase 8), `drawStrucutre`,
      `vocanic`, `CitizenTrais`, `CitienBheavior`, `HandelersMap`,
      `temporatyItems`, `getChuck`, and `keyboad.ts` in the web app.
      All fixed: `structures/` (was `drawStrucutre/`), `volcanicCrater.structure.ts`,
      `CitizenTraits`, `CitizenBehavior`, `HandlersMap`, `temporaryItems`,
      `getChunk`, `keyboard.ts`. **Different:** the action keys
      `"temporatyItemsForceKey"` (item action) are kept: they are saved names,
      like the other keys, and renaming one would break saved potions.
- [x] Folder style: camelCase, no version suffixes (`wcBuilding2` →
      `building`, `cityEntity2` gone). One file suffix for actions
      (`.action.ts`).
      `*.actions.ts` → `*.action.ts` (8 files); the structures are
      `*.structure.ts` (§6.8), one per structure, registered in
      `structures/registry.ts`. The files inside `generators/building/`
      keep their `wcBuild*` names (they name the algorithm, not a version).
- [x] Replace the remaining `../../../../iso-engine/` paths repo-wide with
      `@iso-game/`.
      One import was left (`apps/generator-map/web/ui/assetThumbs.ts`);
      the two other relative strings (`apps/generator-city/configFiles.ts`
      and its test) are file paths read at run time (`Deno.readTextFile`),
      not imports, and stay.
- [x] Write `iso-engine/.agent/AGENT.md`: the layer rule (§5.1), the
      invariants (§3.2), the conventions table (§6.8), the "add a tool" and
      "add a feature" recipes (§6.9), and the border checks.
      It also lists where the tree differs from §5.2.
- [x] Update `map/.agent/app-builder/AGENT.md` paths.
- [x] Put the border greps of Phases 3–5 in one script (for example
      `iso-engine/.agent/check-border.sh`) and run it in a pre-commit hook or
      a test.
      `check-border.sh`: four greps (libs import nothing from the game; no
      `Deno.` / oak / DOM / `@iso-web` in the engine; no `getInstance()`
      outside `map/persistence/` and `runtime/services.ts`; no relative path
      into `iso-engine/` from the apps) and the border tests. New test
      `tests/layers_test.ts` checks the import rules between the top folders
      that the tree meets today. **Different:** no pre-commit hook was
      installed (it lives in `.git/`, and git is not touched); the script's
      header says how.
- [ ] Full smoke test.
      Not run in a browser. Checked instead: the running server serves
      `main.ts` (176,137 bytes) and `gameWorker.ts` (369,269 bytes) with
      status 200; the bundles build. Play a city, a building, a reload and a
      walking NPC in the browser.

**Done when:** the tree matches §5.2 (or this file says where and why it
differs) and the checks script passes.
Both are true: the differences are in step 1 above and in
`.agent/AGENT.md` §1; `check-border.sh` exits 0.

**Status:** all steps done except the browser smoke test. Type check: the
same 14 errors as before (all old); entry points 0 errors. Tests: 214 passed,
1 failed (the known `perso-move` label one). Bundles: page 176,137 bytes,
worker 368,914 (before: 176,180 and 369,321).

---

## End state (all phases done)

- [x] `libs/` imports nothing from `iso-engine/` or the apps.
- [x] `iso-engine/` has no `Deno.*`, oak, DOM or `@iso-web`.
- [x] The web app talks to the worker only through `msgToWorker` and imports
      only `iso-engine/protocol/`.
- [x] One tool system, one click pipeline, no tool module globals.
- [x] A feature is one folder + one line; a tool is one file.
- [x] One terrain generator; city and buildings off `action_deprecated`.
      (Entities v3 is still not wired: Phase 10, needs play-testing.)
- [x] Services come from `ctx` (checked by `check-border.sh`).
- [ ] No import cycles: not checked by any script yet (`deno info` per entry
      or a cycle test is the next step).
- [x] `iso-engine/.agent/AGENT.md` describes all of the above.

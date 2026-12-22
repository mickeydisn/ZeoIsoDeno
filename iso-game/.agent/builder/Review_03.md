# Review 03: `map/object/` and the state of Phases 12–17

Two questions:

1. **`iso-game/map/object/`** — is something duplicated there? (the part
   Review_02 left open and you were unsure about)
2. **The new phases (12–17) and the agent docs** — is what Review_02 ticked
   really true in the tree, and do `AGENT.md` / `PLAN.md` say the same?

Note: there is no `iso-game/` folder. `@iso-game/` is the import alias of
`iso-game/` (`deno.json`), so "the iso-game agent" is read here as
`iso-game/.agent/` (+ the root `AGENT.md`).

Method: reading the code, `grep`, and running the tests. Run on 2026-12-17:
`deno test -A iso-game/tests @iso-engine/tests iso-game/map/tests` →
32 passed, 0 failed; `apps/game-iso/tests` → 3 passed; `check-border.sh` → all `ok`.
Updated after Phase 19 on 2026-12-17: the targeted engine/map/protocol suite
passed 22 tests, root `deno test -A` passed, and `check-border.sh` passed.

1. [Verdict](#1-verdict)
2. [`map/object/`: what is duplicated](#2-mapobject-what-is-duplicated)
3. [Phases 12–17: ticked vs real](#3-phases-1217-ticked-vs-real)
4. [The agent docs](#4-the-agent-docs)
5. [Proposed phases](#5-proposed-phases)

---

## 1. Verdict

**`map/object/`: yes, there is duplication, but it is small and it is in one
place.** The folder layout (6 files, 721 lines) is fine; do not reorganise it.
The duplication is **the list of tile fields written out again and again**:
`lvl, color, isBlock, isFrise, items, itemsBox` appear in eight places (2.1).
Plus a few dead or copied bits (2.2–2.5). Fixing 2.1 is the one change worth
making; the rest is clean-up of 10–20 lines each.

**Phases 12–17: mostly real, with three gaps.**
Guard rails run and are green. Phase 19 closes the layer gap: the test now sees
type imports, `MapModel` has moved to `runtime/`, and shared plain-data types
live in `core/types.ts`. The remaining gaps are (a) the city still builds
nothing in the default game configuration (Phase 14 says so itself); and
(b) the docs (`AGENT.md`) still need to match the later phases.

| # | Finding | Weight |
|---|---|---|
| 1 | Tile fields repeated in 8 places; `Chunk` and `Tile` both normalise colour; 2 dead serializers | Medium |
| 2 | **Resolved by Phase 19:** the layer test counts type imports; `MapModel` moved to `runtime/` and shared plain data moved to `core/types.ts` | Medium |
| 3 | The default city `buildList` points at ids that are not building ids → the city builds nothing | **High (feature broken)** |
| 4 | `iso-game/.agent/AGENT.md` and root `AGENT.md` are stale; `PLAN.md` stops at Phase 11 | Medium |
| 5 | **Resolved by Phase 19/20 prep:** root tests exclude `__archive__/`, and `check-border.sh` now runs engine, map, and protocol tests | Low |
| 6 | Phase 17 left open on purpose (git work) — still open | Low |

---

## 2. `map/object/`: what is duplicated

```
object/
  const.ts        16   AXE_DIRECTION(2), CHUNK_SIZE
  tileRaw.ts      53   RawTile: the generator's cell, copied field by field
  tile.ts        303   Tile: state + dirty check + 4 serializers + neighbours
  chunk.ts       108   BaseChunk → ChunkGen → Chunk (3 classes)
  tilesMatrix.ts 143   TilesMatrix, TilesMatrixAvg
  itemsBox.ts     44   helpers; the type is defined elsewhere
```

### 2.1 The field list, written 8 times (the real duplication)

The saved state of a tile is six fields: `lvl`, `color`, `isBlock`, `isFrise`,
`items`, `itemsBox`. Each of these places names them again:

| # | Where | What it does with them |
|---|---|---|
| 1 | `Tile.checkDirty()` | compares each with its `gen*` baseline |
| 2 | `Tile.toDeltaJson()` | compares **the same way again**, builds the delta |
| 3 | `Tile.applyDelta()` | reads them back (and normalises colour) |
| 4 | `Chunk.applyDeltas()` | normalises colour **before** `applyDelta` does it a second time |
| 5 | `Tile.toJsonSave()` | writes them in a **different shape** (`currentLvl`, `currentColor`, `chunkId`…) |
| 6 | `Tile.fromJsonSave()` | reads that other shape |
| 7 | `@iso-engine/world/types.ts` `DeltaData` | the same six fields as a type |
| 8 | `@iso-engine/world/model.ts` `deltaData()` | parses the delta again, accepting both `{data:{…}}` and flat |

Consequences:

- **`checkDirty()` and `toDeltaJson()` are the same computation.** `checkDirty()`
  is just `toDeltaJson() !== null`. `Chunk.getDeltas()` calls both on each of
  the 1,024 tiles of a chunk, so every save compares items twice with
  `JSON.stringify`. (`mapSyncManager.ts:127` does `getDeltas()` again.)
- **`toJsonSave()` / `fromJsonSave()` are dead**: no caller anywhere (`grep` in
  `iso-game`, `apps`, `libs`). They are a second save format that nothing
  uses, and the only place with the names `currentLvl` / `currentColor`
  (which `TileInfo` also uses, a third spelling).
- **Colour is normalised twice** (3 → 4 numbers): `Chunk.applyDeltas` mutates
  the incoming delta, then `Tile.applyDelta` does it again.
- **Adding a field means touching 8 places.** `itemsBox` is the proof of the
  risk: `items` has an explicit "removed" form (`items: []`, noted in a
  comment in `chunk.ts`), but `itemsBox` has none. `checkDirty()` says
  `itemsBox !== undefined`, so a tile whose box was **removed** is clean, writes
  no delta, and (if an older delta was saved) the old box comes back on reload.
  *Not run, read only*: check `clearItem()` + save + reload before trusting it.

**Fix (one small module, ~60 lines):** `map/object/tileDelta.ts` with

```ts
export function diffTile(t: Tile): TileDeltaData | null      // replaces checkDirty + toDeltaJson
export function applyTileDelta(t: Tile, d: unknown): void    // replaces applyDelta (+ the colour code in Chunk)
```

`checkDirty()` becomes `diffTile(this) !== null`. `getDeltas()` calls
`diffTile` once. Delete `toJsonSave`/`fromJsonSave`. Move `DeltaData` into
`@iso-engine/world/types.ts` as the single definition and import it
(`iso-game/map` already imports `@iso-engine/…`). Give `itemsBox` the same
"removed" form as `items` (a `null` value in the delta). Add the missing test:
set → save delta → reload → equal, for each of the six fields, including
"removed". `map/tests/` has 14 tests and **none** on `Tile` deltas.

### 2.2 `RawTile` copies `GenCell`: 20 fields, mostly unread

`tileRaw.ts` copies all 20 fields of `GenCell` (`mapGenerator.ts:25`) into
`RawTile`, with one rename (`biome` → `rawBiome`). So the same shape exists as
`GenCell` (generator output), `RawTile` (copy), and `Tile` (extends the copy).

Readers outside the generator, in `iso-game` + `apps/game-iso`: `rLvl2`,
`rPeak`, `rErosion`, `fDensity`, `fLvl`, `genLvlWater`, `genLvl` are read in
**2 places each** (the info panel `toJsonInfo` and the parity test), `rFlore`
3, `peakValue`/`rawBiome` 4. So the game uses about 8 of the 20, and the
other 12 are copied on every tile of every chunk (1,024 × 20 assignments per
chunk, 20 properties per `Tile` object).

**Fix:** `Tile` keeps `readonly cell: GenCell` and exposes only what is used
(`genLvl2`, `genColor`, `genItems`, `rFlore`, `biome`, `fHydro`, `fTemp`,
`peakType`, `peakValue`). `toJsonInfo` reads from `cell`. Delete `RawTile`
(the parity test builds it from `gen.cellAt` — it can compare cells directly).
Smaller memory per tile and one type fewer. This is optional, after 2.1.

### 2.3 Dead and unclear fields on `Tile`

- `loaded` on `BaseChunk` is never read; the real flag is `Chunk.isLoaded`
  (set in `factoryMap.ts:49`). Two names for one idea — delete `loaded`.
- `Tile.cityNode?: any` and `temporaryItems: any[]` — `any`, 3 of the 5 `any`
  in `tile.ts`. `cityNode` is read by `render/drawTile.ts:137,165`
  (`cityNode.asset.key`); give it a type (`{ asset: { key: string } }`).
- `clearTemporatyItem` — typo in a public method (12 uses). `AGENT.md` §3 says
  "no typos in names: they become API". Rename to `clearTemporaryItems`.
- `TileEntity = TileEntityInfo` (one alias, `tile.ts:15`) — pick one name.
- `tile.ts:48,109` — two commented-out `cityNode` lines (Review_02 4.3 said to
  delete commented code).
- `TileInfo.wcBuildTile` and `Tile.wcBuild` keep the `wc` prefix that Review_02
  5.1 wanted gone (14 files still say `Wc…`/`wcBuild`; most are in
  `libs/` and the adapters). Rename in one sweep: `building`.

### 2.4 `TilesMatrix` and `TilesMatrixAvg`: one loop, twice

`TilesMatrixAvg.update()` re-implements the `rangeX × rangeY` fetch loop of
`TilesMatrix.update()` to add a border weight. It also computes `avgborder` and
`countborder`, which are **never used** (the only line that reads them is
commented out). Fix: `TilesMatrix.update()` calls a protected
`weight(idx, idy): number` (returns 1); `Avg` overrides only that. The class
drops to ~25 lines. Callers: only `render/` uses `Avg`; only `lvl.action.ts`
uses the plain one.

### 2.5 Three places say what a tile, a chunk and a direction are

| Constant | Where | Problem |
|---|---|---|
| `AXE_DIRECTION`, `AXE_DIRECTION2` | **Resolved by Phase 19:** both are exported once by `@iso-engine/core/const.ts`; `map/object/const.ts` re-exports them and the city simulator imports the shared constants. | One source for axes. |
| `CHUNK_SIZE` = 32 | **Resolved by Phase 19:** `@iso-engine/core/const.ts` owns the value; map code re-exports or imports it. The generator config may still describe the setting, but it is no longer a competing game constant. | One source for the game chunk width. |
| `ItemsBox` type | `protocol/types.ts:29` (definition), re-exported by `map/object/itemsBox.ts`, imported from both by `tile.ts` and handlers | Three import paths for one type. Keep the definition in `protocol/` (the page needs it), have `map` import it from there only, and drop the re-export. |

### 2.6 What is fine here — keep it

- `BaseChunk<ITile>` → `ChunkGen` → `Chunk`: three levels, but each has one job
  (matrix, generation, deltas). Not a duplicate; do not flatten.
- `Tile` navigation (`nearTiles`, `nearSquareTiles`) and `gen*` baselines are
  the right place for those (AGENT.md invariant 4 depends on them).
- `itemsBox.ts` helpers are small and pure.

---

## 3. Phases 12–17: ticked vs real

I checked each `[x]` against the tree.

| Phase | Claim | Reality |
|---|---|---|
| **12** guard rails | contract in `AGENT.md`, cycle test, layer rules, red test fixed, protocol test | ✅ All exist and pass (`layers_test.ts`, `apps/game-iso/tests/protocol_test.ts`). **But see 3.1.** |
| **13** break the cycle | `Tile` holds plain data; `MapModel` gets `World`/`BuildingActions` injected; `protocol` re-exports types only; `layers_test` green | ✅ Runtime cycles are gone. Phase 19 closed the type-level layer gaps: `MapModel` is in `runtime/`, shared types are in `core/types.ts`, and the layer test counts type imports. |
| **14** one city, one building generator | adapters only, `wc*` deleted, JSON configs | ✅ `iso-game/generators/` is 310 lines in 4 files (was ~3.2k + the city). ❌ **The city builds nothing**, 3.2. The `Wc` naming survives in 14 files. |
| **15** one iso/colour/rng/png | `@iso-engine/iso/`, `core/{color,rng,num}.ts`, `raster/png.ts` | ✅ `render/utils/iso/` is gone; `@iso-engine/iso/` has `isomer, point, path, shape, vector, projector, tileOutline, color`. Phase 19 also centralised `AXE_DIRECTION(2)` and `CHUNK_SIZE` in `@iso-engine/core/`. |
| **16** apps skeleton | `defineWebApp`, rename, singletons | ✅ `getInstance` is gone from `apps/`; `generator-animation` has no `annimation` left. ❌ God files not split (`[ ]` in the plan, correct). |
| **17** hygiene | `paths.ts`, `log`, v3 deleted | ✅ `console.*` in `iso-game` non-test: **0** (was 106); `any`: 35 (was 39); v3 gone. Phase 19 removed the persistence singletons and made `services.ts` create both services. ❌ `.db` files, `other-tools/`, `__archive__/` untouched (marked `[ ]`, correct). |

### 3.1 The layer test now counts type imports

**Resolved by Phase 19.** `layers_test.ts` now counts `import type` statements
for layer rules while continuing to ignore them for runtime cycle detection.
`MapModel` moved from `map/` to `runtime/mapModel.ts`, so `map/` no longer
names `World` or `BuildingActions`. `TileInfo`, `ItemsBox`, `Potion`, and
`ActionField` live in `core/types.ts`; `protocol/types.ts` re-exports the plain
data types but `map/` no longer imports `protocol/`.

### 3.2 The city builds nothing (open since Phase 14)

Phase 14 notes it: "The `WcBuildConf_*` ids in the city's `buildList` are not
building ids (`lab_border_a`…): the city still builds nothing until that
default is changed." That is a **visible regression** — the old game built
houses, the current one lays roads only. It is a one-line default plus a test.
Add it to the end state; it is the only item here a player would notice.
Also add a test that every id in a city config's `buildList` exists in
`iso-config/generator-building/` (this is the same check the `generator-city`
app should do when saving).

### 3.3 Tests: what runs and what does not

- **Resolved.** `check-border.sh` now runs
  `iso-game/tests`, `@iso-engine/tests`, `iso-game/map/tests`, and
  `apps/game-iso/tests`.
- **Resolved.** `deno.json` excludes `__archive__` from the default test
  discovery. Root `deno test -A` passed after the exclusion.

---

## 4. The agent docs

Three files say how the tree is shaped: `iso-game/.agent/AGENT.md`, the root
`AGENT.md`, `iso-game/map/.agent/app-builder/AGENT.md`. After Phases 12–17,
this is where they disagree with the tree:

| File | Says | True now |
|---|---|---|
| `AGENT.md` (root) | "…the city does too; **the building generator does not yet** (Phase 14)" | Phase 14 is done: both do. |
| `AGENT.md` (root) | layer test lists `PHASE_13`, "must only shrink" | `PHASE_13` is `[]`: say "empty; keep it empty". |
| `iso-game/.agent/AGENT.md` §1 | `generators/` "city/ and building/: draw on the map through the actions" | Adapters only (310 lines): they apply a `libs/` generator's output. |
| same, "Where the tree differs" | "`world/entity/` holds v1 and v3 (v3 is not wired)" | v3 is deleted. |
| same | "no `core/utils/` (the iso maths live in `render/utils/iso/`)" | They live in `@iso-engine/iso/`; `render/utils/iso/` does not exist. |
| same, §2 invariant 8 | "the only singletons are in `map/persistence/`" | Phase 19 removed the persistence exports; services create the sync and web-persistence instances directly. |
| same, §1 rule list | "`generators` only `map`/`world`/`core`" | Also imports `@iso-engine/…` (that is the point of an adapter): add it. |
| same, header | links `Review.md` only | Add `Review_02.md`, `Review_03.md`. |
| `map/.agent/app-builder/AGENT.md` ln 69, 110, 163, 237 | `wcBuild?`, "`WcBuildActions`", `__archive__/…/action_deprecated/` | Names changed in Phase 14 (`BuildingActions`); the `__archive__` path goes when Phase 17 is done. |
| `PLAN.md` | ends at Phase 11, "End state (all phases done)" | Phases 12–17 live only in `Review_02.md`. Two files now say "the plan". |

Recommendations:

1. **One plan file.** Move Phases 12–17 into `PLAN.md` (as "Part 2", ticked as
   they are) and keep `Review*.md` as dated reports that never change. Today
   a reader opens `PLAN.md`, sees "all phases done", and misses six phases.
2. **Facts that a test can check should be checked by a test.** Three of the
   rows above are lines like "`PHASE_13` lists…" or "v3 is not wired". Keep
   the docs short and let the tests carry the numbers (`layers_test.ts` is the
   source of truth for the layer rules; the doc links to it).
3. **Name the contract once.** The contract text is now in root `AGENT.md`
   (good) and echoed in three places. Keep one full copy; the others get one
   line and a link, as `@iso-engine/.agent/AGENT.md` already does.
4. The `.agent/builder/` files are named `Review.md`, `Review_02.md`,
   `PLAN.md` — use one pattern (`Review_01.md`, `Review_02.md`, `Review_03.md`).

---

## 5. Proposed phases

Same format as Review_02: independent, each ends with type check, tests and
`check-border.sh` green. Phase 18 is complete. Phase 19 is implemented;
Phase 20 is only partially started (test discovery and root tests are fixed).

### Phase 18: One tile delta, one place (small, do first)
- [x] `map/object/tileDelta.ts`: `diffTile` and `applyTileDelta`; `checkDirty`
  = `diffTile !== null`; `Chunk.getDeltas` calls it once; the colour code in
  `Chunk.applyDeltas` goes (2.1).
- [x] Delete `toJsonSave`, `fromJsonSave`, `BaseChunk.loaded`, `avgborder`,
  `countborder`, the two commented `cityNode` lines.
- [x] `DeltaData` defined once (`@iso-engine/world/types.ts`), imported by the
  game.
- [x] `itemsBox` gets a "removed" form; test: for each of the six fields,
  set → delta → reload → equal, and removed → reload → still removed.
- [x] `clearTemporatyItem` → `clearTemporaryItems`; `cityNode` typed;
  `TileEntity` alias dropped; `TilesMatrixAvg` overrides `weight()` only (2.3, 2.4).

### Phase 19: Make the layers true
- [x] `MapModel` moves to `runtime/` (3.1); `map/` no longer names `World` or
  `BuildingActions`.
- [x] `TileInfo`, `ItemsBox`, `Potion`, `ActionField` move to `core/types.ts`;
  `map/` stops importing `protocol/`.
- [x] `layers_test.ts` counts **type imports too** for layer rules (cycles keep
  ignoring them). `PHASE_13` stays `[]`.
- [x] `AXE_DIRECTION(2)` in `@iso-engine/core/`, one `CHUNK_SIZE` source (2.5).
- [x] The persistence `getInstance()` exports go; `services.ts` creates both.
- [x] The game-facing tile/building API uses `building` instead of `wcBuild`;
  remaining simulator and historical `Wc` names should be cleaned separately.
- [ ] *(Optional)* `Tile` holds `cell: GenCell`; `RawTile` deleted (2.2).
  **Decided (22/12/2026): not done.** No gain for the player; it changes the tile model that the
  renderer, the saves, the 3D and the golden / parity tests read. Do it only with a change that
  needs a new `GenCell` field in the tile.

### Phase 20: The city builds again, and the docs match
- [x] Default `buildList` uses real building ids; test that every id in any
  city config is a building of `iso-config/building-config/`
  (`libs/engine/generator/city/tests/city_buildings_test.ts`).
- [x] `check-border.sh` runs `iso-game/map/tests` and
  `apps/game-iso/tests`; `deno.json` excludes `__archive__` from `test` (3.3).
- [ ] The `AGENT.md` rows of section 4 fixed; Phases 12–20 in `PLAN.md`.

### End state (additions to Review_02)
- [x] The six tile fields are named in one module (`tileDelta.ts`) + one type.
- [x] `map/` imports nothing from `world/`, `generators/`, `protocol/`, **types included**.
- [x] A city generated in the game contains buildings (same test; browser trial:
  `apps/game-iso/essai/city.ts`).
- [x] `deno test -A` at the repo root passes.

---

## Appendix: how to reproduce the numbers

```bash
# the field list, 8 places
grep -rnE "isFrise" --include='*.ts' iso-game/map @iso-engine/world
# dead serializers / loaded flag
grep -rnE "toJsonSave|fromJsonSave" --include='*.ts' iso-game apps libs
grep -rnE "\.loaded\b" --include='*.ts' iso-game
# type-level upward imports from map/
grep -rEn 'from "[^"]*(generators|world|protocol)/' --include='*.ts' iso-game/map | grep -v /tests/
# RawTile field usage (change the field name)
grep -rnE "\.rErosion" --include='*.ts' iso-game apps/game-iso libs | grep -v "tileRaw.ts\|generator/"
# AXE copy
grep -rn "AXE" --include='*.ts' libs/engine iso-game
# what the tests cover
deno test -A iso-game/tests @iso-engine/tests iso-game/map/tests
deno test -A apps/game-iso/tests
deno test -A            # passes; __archive__/ is excluded
# console / any
grep -rEn 'console\.(log|warn|error)' --include='*.ts' iso-game | grep -v /tests/ | wc -l
grep -rEn ': any\b|as any|<any>' --include='*.ts' iso-game | wc -l
```

Not checked: whether the `itemsBox` removal bug (2.1) really happens in the
running game (read, not run); whether the game still plays in a browser after
Phases 12–17 (no browser run).

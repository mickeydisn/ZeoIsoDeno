# Review 03: `map/object/` and the state of Phases 12–17

Two questions:

1. **`iso-engine/map/object/`** — is something duplicated there? (the part
   Review_02 left open and you were unsure about)
2. **The new phases (12–17) and the agent docs** — is what Review_02 ticked
   really true in the tree, and do `AGENT.md` / `PLAN.md` say the same?

Note: there is no `iso-game/` folder. `@iso-game/` is the import alias of
`iso-engine/` (`deno.json`), so "the iso-game agent" is read here as
`iso-engine/.agent/` (+ the root `AGENT.md`).

Method: reading the code, `grep`, and running the tests. Run on 2026-12-17:
`deno test -A iso-engine/tests libs/engine/tests iso-engine/map/tests` →
32 passed, 0 failed; `apps/game-iso/tests` → 3 passed; `check-border.sh` → all `ok`.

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
Guard rails run and are green. But (a) the layer test cannot see
type-only imports, so "`map` imports nothing from `world`/`generators`" is
**not true yet**; (b) the city still builds nothing in the game (Phase 14 says
so itself); (c) the docs (`AGENT.md`) still describe the tree before Phases
14–15.

| # | Finding | Weight |
|---|---|---|
| 1 | Tile fields repeated in 8 places; `Chunk` and `Tile` both normalise colour; 2 dead serializers | Medium |
| 2 | `layers_test.ts` ignores `import type`: `map ↔ world / generators / protocol` still exist at type level | Medium |
| 3 | The default city `buildList` points at ids that are not building ids → the city builds nothing | **High (feature broken)** |
| 4 | `iso-engine/.agent/AGENT.md` and root `AGENT.md` are stale; `PLAN.md` stops at Phase 11 | Medium |
| 5 | Bare `deno test` fails (`__archive__/` tests are collected); `check-border.sh` skips the map tests | Low |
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
| 7 | `libs/engine/world/types.ts` `DeltaData` | the same six fields as a type |
| 8 | `libs/engine/world/model.ts` `deltaData()` | parses the delta again, accepting both `{data:{…}}` and flat |

Consequences:

- **`checkDirty()` and `toDeltaJson()` are the same computation.** `checkDirty()`
  is just `toDeltaJson() !== null`. `Chunk.getDeltas()` calls both on each of
  the 1,024 tiles of a chunk, so every save compares items twice with
  `JSON.stringify`. (`mapSyncManager.ts:127` does `getDeltas()` again.)
- **`toJsonSave()` / `fromJsonSave()` are dead**: no caller anywhere (`grep` in
  `iso-engine`, `apps`, `libs`). They are a second save format that nothing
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
`libs/engine/world/types.ts` as the single definition and import it
(`iso-engine/map` already imports `@engine/…`). Give `itemsBox` the same
"removed" form as `items` (a `null` value in the delta). Add the missing test:
set → save delta → reload → equal, for each of the six fields, including
"removed". `map/tests/` has 14 tests and **none** on `Tile` deltas.

### 2.2 `RawTile` copies `GenCell`: 20 fields, mostly unread

`tileRaw.ts` copies all 20 fields of `GenCell` (`mapGenerator.ts:25`) into
`RawTile`, with one rename (`biome` → `rawBiome`). So the same shape exists as
`GenCell` (generator output), `RawTile` (copy), and `Tile` (extends the copy).

Readers outside the generator, in `iso-engine` + `apps/game-iso`: `rLvl2`,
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
| `AXE_DIRECTION`, `AXE_DIRECTION2` | `map/object/const.ts` **and** `libs/engine/generator/city/sim/world.ts:15` (own copy, "the game's AXE_DIRECTION") | `libs/` cannot import the game, but the game **can** import `libs/`. Define it once in `libs/engine/core/` and import it in `const.ts`. |
| `CHUNK_SIZE` = 32 | `map/object/const.ts` (also re-exported from `chunk.ts`), and `conf.world.chunkSize` in the map config | `mapGenerator.setConf` already has to override the config and warn when they differ (`mapGenerator.ts:62`). That is the symptom: two sources. Move `CHUNK_SIZE` to `libs/engine/generator/map/` and let the config field go, or make the config the only source. |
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
| **13** break the cycle | `Tile` holds plain data; `MapModel` gets `World`/`BuildingActions` injected; `protocol` re-exports types only; `layers_test` green | ⚠️ Runtime cycles are gone (`KNOWN_CYCLE_FILES` has 5 files, all in `core/bus` and `map/action/utils`, none in `map/object`). Type-level cycles remain, 3.1. `Tile.wcBuild` is an interface now, but `cityNode` is still `any`. |
| **14** one city, one building generator | adapters only, `wc*` deleted, JSON configs | ✅ `iso-engine/generators/` is 310 lines in 4 files (was ~3.2k + the city). ❌ **The city builds nothing**, 3.2. The `Wc` naming survives in 14 files. |
| **15** one iso/colour/rng/png | `libs/engine/iso/`, `core/{color,rng,num}.ts`, `raster/png.ts` | ✅ `render/utils/iso/` is gone; `libs/engine/iso/` has `isomer, point, path, shape, vector, projector, tileOutline, color`. One leftover copy: `AXE` (2.5). |
| **16** apps skeleton | `defineWebApp`, rename, singletons | ✅ `getInstance` is gone from `apps/`; `generator-animation` has no `annimation` left. ❌ God files not split (`[ ]` in the plan, correct). |
| **17** hygiene | `paths.ts`, `log`, v3 deleted | ✅ `console.*` in `iso-engine` non-test: **0** (was 106); `any`: 35 (was 39); v3 gone. ⚠️ `mapSyncManager` and `mapWebPersistence` still `export const x = X.getInstance()` (Review_02 4.2 asked to remove both, and `mapSyncManager` imports the other). ❌ `.db` files, `tools-old/`, `__archive__/` untouched (marked `[ ]`, correct). |

### 3.1 The layer test cannot see type imports

`layers_test.ts` strips `import type` (it says so: "type-only imports are
erased at run time"). That is right for **cycles**, wrong for **layers**:
the rule `{ from: "map", never: [..., "world", "generators"] }` passes, yet:

```
map/mapModel.ts:11   import type { World }            from "../world/world.ts"
map/mapModel.ts:12   import type { BuildingActions }  from "../generators/building/buildingActions.ts"
map/object/itemsBox.ts, action/utils/types.ts, persistence/*  → protocol/types.ts (type)
protocol/types.ts:61  export type { TileInfo } from "../map/object/tile.ts"   (the other way)
```

So `map ↔ protocol` is a type cycle, and `map` still *depends on* `world` and
`generators` for the shape of `MapModel`. The code runs without a cycle, but a
change to `World` can still break `map` at compile time, and
`PHASE_13 = []` makes the doc say the work is finished. Two ways, pick one:

- **Honest test:** keep layer rules on **all** imports (types too), and move
  `MapModel` out of `map/` (it is an assembly of `map + world + building`, so
  it belongs in `runtime/`, next to `services.ts` which already builds it).
  That removes both `mapModel.ts` imports and leaves `map/` clean.
- **Looser rule:** state in `AGENT.md` that "type-only imports may go up".
  Cheaper, weaker. I do not recommend it: the goal was a bottom layer.

For `map ↔ protocol`: `TileInfo`, `ItemsBox`, `Potion`, `ActionField` are plain
data. Move them into `core/types.ts` (already exists, already used by
`protocol`), let both `map/` and `protocol/` import `core/`. Then `protocol`
re-exports and `map` never imports `protocol`.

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

- `check-border.sh` runs `deno test -A iso-engine/tests libs/engine/tests`.
  It does **not** run `iso-engine/map/tests` (golden parity of the map
  generator, structures, city on the real map) nor `apps/game-iso/tests`
  (protocol). Root `AGENT.md` lists the protocol test as a guard rail, so the
  one script that "runs the rules" does not run all of them. Add both paths.
- A bare `deno test -A` (the command anyone types) **fails type-checking**
  because it also collects `__archive__/IsoGame/worker/shared/test.ts` (module
  not found, 4 TS errors). One more reason to do the `__archive__/` delete of
  Phase 17, or at least `"test": { "exclude": ["__archive__"] }` in `deno.json`.

---

## 4. The agent docs

Three files say how the tree is shaped: `iso-engine/.agent/AGENT.md`, the root
`AGENT.md`, `iso-engine/map/.agent/app-builder/AGENT.md`. After Phases 12–17,
this is where they disagree with the tree:

| File | Says | True now |
|---|---|---|
| `AGENT.md` (root) | "…the city does too; **the building generator does not yet** (Phase 14)" | Phase 14 is done: both do. |
| `AGENT.md` (root) | layer test lists `PHASE_13`, "must only shrink" | `PHASE_13` is `[]`: say "empty; keep it empty". |
| `iso-engine/.agent/AGENT.md` §1 | `generators/` "city/ and building/: draw on the map through the actions" | Adapters only (310 lines): they apply a `libs/` generator's output. |
| same, "Where the tree differs" | "`world/entity/` holds v1 and v3 (v3 is not wired)" | v3 is deleted. |
| same | "no `core/utils/` (the iso maths live in `render/utils/iso/`)" | They live in `libs/engine/iso/`; `render/utils/iso/` does not exist. |
| same, §2 invariant 8 | "the only singletons are in `map/persistence/`" | True, but 4.2 asked to remove them; say "two, to remove". |
| same, §1 rule list | "`generators` only `map`/`world`/`core`" | Also imports `@engine/…` (that is the point of an adapter): add it. |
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
   line and a link, as `libs/engine/.agent/AGENT.md` already does.
4. The `.agent/builder/` files are named `Review.md`, `Review_02.md`,
   `PLAN.md` — use one pattern (`Review_01.md`, `Review_02.md`, `Review_03.md`).

---

## 5. Proposed phases

Same format as Review_02: independent, each ends with type check, tests and
`check-border.sh` green. Phase 18 is complete; Phases 19–20 are not started.

### Phase 18: One tile delta, one place (small, do first)
- [x] `map/object/tileDelta.ts`: `diffTile` and `applyTileDelta`; `checkDirty`
  = `diffTile !== null`; `Chunk.getDeltas` calls it once; the colour code in
  `Chunk.applyDeltas` goes (2.1).
- [x] Delete `toJsonSave`, `fromJsonSave`, `BaseChunk.loaded`, `avgborder`,
  `countborder`, the two commented `cityNode` lines.
- [x] `DeltaData` defined once (`libs/engine/world/types.ts`), imported by the
  game.
- [x] `itemsBox` gets a "removed" form; test: for each of the six fields,
  set → delta → reload → equal, and removed → reload → still removed.
- [x] `clearTemporatyItem` → `clearTemporaryItems`; `cityNode` typed;
  `TileEntity` alias dropped; `TilesMatrixAvg` overrides `weight()` only (2.3, 2.4).

### Phase 19: Make the layers true
- [ ] `MapModel` moves to `runtime/` (3.1); `map/` no longer names `World` or
  `BuildingActions`.
- [ ] `TileInfo`, `ItemsBox`, `Potion`, `ActionField` move to `core/types.ts`;
  `map/` stops importing `protocol/`.
- [ ] `layers_test.ts` counts **type imports too** for layer rules (cycles keep
  ignoring them). `PHASE_13` stays `[]`.
- [ ] `AXE_DIRECTION(2)` in `libs/engine/core/`, one `CHUNK_SIZE` source (2.5).
- [ ] The two `export const x = X.getInstance()` go; `services.ts` creates both.
- [ ] `Tile.cityNode`/`wcBuild` → one typed `building` field; the `Wc` prefix
  disappears (14 files).
- [ ] *(Optional)* `Tile` holds `cell: GenCell`; `RawTile` deleted (2.2).

### Phase 20: The city builds again, and the docs match
- [ ] Default `buildList` uses real building ids; test that every id in any
  city config exists in `iso-config/generator-building/` (3.2).
- [ ] `check-border.sh` also runs `iso-engine/map/tests` and
  `apps/game-iso/tests`; `deno.json` excludes `__archive__` from `test` (3.3).
- [ ] The `AGENT.md` rows of section 4 fixed; Phases 12–20 in `PLAN.md`.

### End state (additions to Review_02)
- [x] The six tile fields are named in one module (`tileDelta.ts`) + one type.
- [ ] `map/` imports nothing from `world/`, `generators/`, `protocol/`, **types included**.
- [ ] A city generated in the game contains buildings.
- [ ] `deno test -A` at the repo root passes.

---

## Appendix: how to reproduce the numbers

```bash
# the field list, 8 places
grep -rnE "isFrise" --include='*.ts' iso-engine/map libs/engine/world
# dead serializers / loaded flag
grep -rnE "toJsonSave|fromJsonSave" --include='*.ts' iso-engine apps libs
grep -rnE "\.loaded\b" --include='*.ts' iso-engine
# type-level upward imports from map/
grep -rEn 'from "[^"]*(generators|world|protocol)/' --include='*.ts' iso-engine/map | grep -v /tests/
# RawTile field usage (change the field name)
grep -rnE "\.rErosion" --include='*.ts' iso-engine apps/game-iso libs | grep -v "tileRaw.ts\|generator/"
# AXE copy
grep -rn "AXE" --include='*.ts' libs/engine iso-engine
# what the tests cover
deno test -A iso-engine/tests libs/engine/tests iso-engine/map/tests
deno test -A apps/game-iso/tests
deno test -A            # fails today: __archive__/
# console / any
grep -rEn 'console\.(log|warn|error)' --include='*.ts' iso-engine | grep -v /tests/ | wc -l
grep -rEn ': any\b|as any|<any>' --include='*.ts' iso-engine | wc -l
```

Not checked: whether the `itemsBox` removal bug (2.1) really happens in the
running game (read, not run); whether the game still plays in a browser after
Phases 12–17 (no browser run).

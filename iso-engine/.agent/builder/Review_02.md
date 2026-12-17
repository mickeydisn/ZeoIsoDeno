# Review 02: the repo after Phases 1–11

Scope: `iso-engine/`, `libs/engine/`, `libs/server/`, `libs/web/`, `apps/`, and
the repo root. Review.md (the first one) looked at `iso-engine/` alone, and
PLAN.md Phases 1–11 have since fixed most of what it found.
This one asks a different question: **is the repo clean and organised, and
who does what between `libs/engine/` and `iso-engine/`?**

Method: reading the code, plus `grep`, `wc` and `diff` for the numbers. No
program was run. Every number below can be reproduced with the command in
[the appendix](#appendix-how-to-reproduce-the-numbers).

1. [Verdict](#1-verdict)
2. [`libs/engine/` and `iso-engine/`: who does what](#2-libsengine-and-iso-engine-who-does-what)
3. [Duplication](#3-duplication)
4. [Anti-patterns](#4-anti-patterns)
5. [Bad structure](#5-bad-structure)
6. [What is good, keep it](#6-what-is-good-keep-it)
7. [Target shape](#7-target-shape)
8. [Proposed phases](#8-proposed-phases)
9. [Appendix](#appendix-how-to-reproduce-the-numbers)

Links are relative to this file.

---

## 1. Verdict

`iso-engine/` is now in good shape inside itself: layers, one tool system,
one folder per feature, services in the context. The remaining mess is
**between** the folders, not inside one:

| # | Problem | Weight |
|---|---|---|
| 1 | The **city generator exists twice** (a "port" in `libs/`), and the **building generator exists twice** with different algorithms. | High |
| 2 | **No contract** says what `libs/engine/` is and what `iso-engine/` is. Both have `core/`, `world/`, a generator folder, a colour module and an iso module. | High |
| 3 | **A real import cycle**: `map/` ↔ `generators/` and `map/` ↔ `world/`. The `layers_test.ts` of Phase 11 does not catch it, so "layers are clean" is only half true. | High |
| 4 | The **iso geometry is copied three times** (Isomer copy, `libs/engine/asset/tileIso/`, `libs/engine/iso/projector.ts`). | Medium |
| 5 | **Apps repeat the same server and client skeleton** 8–9 times (`configFiles.ts`, `serve*.ts`, `worker.ts`, 600–1200 line `app.ts`). | Medium |
| 6 | **Repo root clutter**: three `.db` files tracked, `__archive__/`, `apps/tools-old/` still served, 1.3 GB `img/`. | Medium |
| 7 | Small stuff: singletons left in the UI, 106 `console.*` in the engine, 39 `any`, legacy `wc*` names, game data written as TypeScript. | Low |

Problems 1–3 are the ones that stop the "clean scalable package" goal.

---

## 2. `libs/engine/` and `iso-engine/`: who does what

### 2.1 What each one is today

| | `libs/engine/` | `iso-engine/` |
|---|---|---|
| Size | 106 files, 17.1k lines | 177 files, 19.1k lines |
| Used by | the **editor apps** (generators, asset tools, game-world) and, for the map generator, the game | the **game** (worker + page protocol) and the apps that preview game code |
| Runs in | browser, worker, server (pure, no DOM, no `Deno.`) — **this is verified**: no hit | the game web worker only (no `Deno.`, no DOM — checked by `check-border.sh`) |
| Direction | imports nothing from the game (`libs/engine/tests/no_game_imports_test.ts` enforces it) | imports `libs/engine/` (map generator, city conf, world constants) |
| Has | config schemas + pure algorithms (map, WFC building, anim, city sim), asset models | the live game: world, map tiles, tools, features, render, worker |

That split is **good in principle** (libs = pure algorithms and data formats,
iso-engine = the running game). But it was never written down, and the code
does not follow it everywhere:

### 2.2 Where the line is blurred

| Concept | In `libs/engine/` | In `iso-engine/` | Problem |
|---|---|---|---|
| **Map generator** | `generator/map/` (generate, conf, layers, items) | `map/factory/mapGenerator.ts` only *calls* it | ✅ Phase 9 did it right: one generator, one adapter. This is the model to copy. |
| **City generator** | `generator/city/sim/` (city, graph, path, world, terrain, run) | `generators/city/` (city, graph, nodeMap, pathFactory, cityNode) | ❌ Two implementations. `libs/.../sim/city.ts` says "Port of City (iso-engine/map/generator/city/city.ts)". |
| **Building generator** | `generator/building/` (WFC solver, 15 files + 12 config files) | `generators/building/` (`wc*` classes, `buildConf_*`, `wcAsset_*`) | ❌ Two **different** algorithms for the same job. The game does not use the WFC one. |
| **"World"** | `world/` = saved worlds (db names, `world_meta`, chunk ranges) | `world/` = the live world (seed, entities, tick) | ❌ Same word, two meanings. Plus `libs/engine/generator/city/sim/world.ts` = a third `World` (a sim map). |
| **"core"** | `core/` = colour, path/name helpers, PNG header, simplex noise | `core/bus/` = typed message bus | ⚠️ Same folder name, nothing in common. |
| **Colour** | `core/color.ts` (82, HSL→RGB), `generator/anim/color.ts` (107) | `render/utils/iso/color.ts` (94, a `Color` class from Isomer) | ❌ 3 colour modules. |
| **Iso geometry** | `iso/tileOutline.ts` (was asset/tileIso/shape.ts), `iso/projector.ts` | `render/utils/iso/{shape,path,point,vector,isomer}.ts` | ❌ 3 copies, see 3.3. |
| **Asset model** | `asset/` (manager, sheet, composer, tileIso) | `render/asset/` (assetUtils 392 lines, loaders) | ⚠️ Two views of the same asset config. They work, but there is no single "asset" type shared by both. |
| **iso-config/Constant.ts** | imported by 39 files in `libs/` | imported by `render/anim` | ⚠️ `libs/` reaches into a root-level file. It is the only place where a lib depends on something that is neither a lib nor a std package. |

### 2.3 The contract to write down (proposal)

> **`libs/engine/`** — *what the game and the editors both need.* Pure
> TypeScript (no DOM, no `Deno.`, no game imports): data formats, config
> schemas and their `normalize/validate`, and every **algorithm that makes
> something** (map, city, building, animation). If an editor must run it, it
> lives here.
>
> **`iso-engine/`** — *the running game.* Everything with game state or a
> side effect: the world, the map model and its tiles, tools, features,
> rendering, the worker and its message protocol. It **calls** `libs/engine/`
> generators and **applies** their output to the map; it never re-implements
> them.

One rule makes the contract testable:
**a generator is a pure function `(config, seed, readonly view) → list of tile actions`, in `libs/`. The game owns only the adapter that applies the list.**
Phase 9 already did this for the map. The city and the building generators
are the two that still break it.

---

## 3. Duplication

### 3.1 The city generator, twice

| | `libs/engine/generator/city/sim/` | `iso-engine/generators/city/` |
|---|---|---|
| Entry | `city.ts` 281 lines | `city.ts` 514 lines |
| Graph | `graph.ts` 204 | `graph.ts` 306 + `nodeMap.ts` + `cityNode.ts` |
| Paths | `path.ts` 118 | `pathFactory.ts` 268 |
| World | `world.ts` 188 (`SimWorld`, `Journal`) | uses the real `MapModel` / `Tile` |
| Header | "Port of City (iso-engine/map/generator/city/city.ts)… Same steps, same order" | — |

Cost today: a fix to the road algorithm must be made twice, and nothing
proves the two still give the same city. (The map generator has
`generatorParity_test.ts` for exactly this. The city has no equivalent.)

Why it happened: the game's version writes straight into `Tile` objects
(`FactoryMap`, `TilesActions`), so the editor could not call it, and the
simulator was written beside it.

Fix: make the **sim the only algorithm** (it already records a journal of
`TileAction`s) and give the game an adapter, exactly like
`map/factory/mapGenerator.ts` does for the map. Then delete
`iso-engine/generators/city/{city,graph,nodeMap,cityNode,pathFactory}.ts`.
Their only outside users are `world/entity/cityEntity.ts`,
`world/entity/v3/goals/goals.ts` and
`handlers/game/handler/handlers-interaction.ts`.

### 3.2 The building generator, twice, differently

- **Game** (`iso-engine/generators/building/`, about 3.2k lines): `WcBuildFactory`,
  `WcBuildTile`, `WcBuildTileDrawer`, six `buildConf_*.ts` and eleven
  `wcAsset_*.ts` (1,871 lines of **data written as TypeScript**).
- **Editor** (`libs/engine/generator/building/`): a wave-function-collapse
  solver (`bitset`, `frontier`, `solver`, `growPhase`, `closePhase`, `repair`…)
  and a config model with a graph editor (`generator-building` app).

They solve the same problem and share nothing. The editor's config cannot
drive the game, so a designer who edits a building in the app changes
nothing in the game. `iso-engine/generators/building/json/detail.md` (206
lines, a design note inside a code folder) hints that the migration was
planned and never done.

Fix: decide which algorithm wins (the editor's is newer, tested and has a
config format), port the six game buildings to its JSON config in
`iso-config/generator-building/`, give the game an adapter, delete the `wc*`
classes. This is the largest item of this review (see Phase 14).

### 3.3 Iso geometry, three copies

| Copy | Where | Lines | Note |
|---|---|---|---|
| Isomer `Shape / Path / Point / Vector / Color` | `iso-engine/render/utils/iso/` | ~600 | A copy of the Isomer library. `shape.ts` still starts with the comment "Import Path and Point from the correct location". |
| Tile iso geometry (pure) | `libs/engine/asset/tileIso/shape.ts` | 231 | Different API (`Pt`, `TileIsoForm`), same job: tile outline and masks. |
| Projector | `libs/engine/iso/projector.ts` | ~120 | Starts with "`// --- 1. Copied Point Class ---`": it copies the point class instead of importing it. |

Plus the colour trio of 2.2.

Fix: one `libs/engine/iso/` (or `libs/engine/geometry/`) with `Point`,
`Path`, `Shape`, the projector and the tile outline; `render/` imports it.
Keep the Isomer copy as a single vendored file if it is third-party code,
and mark it as such.

### 3.4 Smaller duplicates (each one is a 10–30 line fix)

| What | Where | Fix |
|---|---|---|
| `lerp` ×4, `clamp` ×2 | `map/action/utils/geometry.ts`, `colorGradientShape.action.ts`, `lvlRamp.action.ts`, `lvlGradientShape.action.ts`, `colorNoise.action.ts` | One `core/num.ts` (it already exists in `libs/engine/core/num.ts`: import it). |
| `rng(seed)` ×2 | `libs/engine/generator/anim/clean.ts`, `generator/city/sim/terrain.ts` | One seeded-RNG in `libs/engine/core/`. Check also `generator/building/generate/rng.ts` and the simplex noise. |
| `hexToRgb` ×2 | `generator/anim/color.ts`, `generator/city/model.ts` | One in `core/color.ts`. |
| PNG | `core/png.ts` (20 lines: header size) and `raster/png.ts` (240: decode/encode) | One `raster/png.ts` with both. |
| `lerp`, `rgbToHex`, `hslToRgb`, `esc`, `el`, `fetchJson` | `libs/web/*`, apps | One `libs/web/dom.ts` / `http.ts` (they exist: use them). |
| Web workers | `libs/web/mapGenWorker.ts` + one `worker.ts` in each of `generator-map`, `generator-city`, `game-world` | Already centralised in `mapGenPool.ts`; the three `worker.ts` should be 3 lines each. Check. |
| `configFiles.ts` | 7 apps, 1,194 lines | They share `libs/server/config/` (good) but each still has its own file reader, name checks and route list. One `defineConfigApp({ dir, parse, format })` would cut this to ~20 lines per app. |
| `serve*.ts` | 9 apps, 22–26 lines each | Same: one helper. |
| Map renderers | `libs/web/blockMap.ts` (802 lines, editor view) and `iso-engine/render/canvasMapDrawer.ts` (game view) | Two views of the map. This is acceptable (different jobs) as long as **tile colour and height shading come from one function**. Check that they do. |

---

## 4. Anti-patterns

### 4.1 Import cycles and upward imports (the most serious one)

`layers_test.ts` allows `map → generators` and `map → world` because no rule
forbids them. Yet:

```
map/object/tile.ts          → world/entity/cityEntity.ts
map/object/tile.ts          → generators/building/wcBuildTile.ts   (… which imports map/object/tile.ts)
map/mapModel.ts             → world/world.ts, generators/building/wcBuildAction.ts
world/world.ts              → map/…                                 (8 imports from world/ into map/handlers/tools/render)
protocol/types.ts           → generators/building/wcAbstractBuildConf.ts   (a message type depends on a generator)
```

So the order in AGENT.md ("`generators` import only `map`, `world`, `core`")
and the real arrows disagree: **`map` is not at the bottom**. `Tile` knows
about city entities and building tiles, and those know `Tile`. This is what
makes the city generator impossible to move out (3.1): it is wired into the
tile.

Fix:
1. Make `map/` only know **data** (`Tile` holds a plain
   `building?: BuildingTileData` and `entityId?`, defined in `map/` or
   `core/`). The `WcBuildTile` class and `CityEntity` become consumers of it.
2. Add the missing rules to `layers_test.ts`: `map` never imports `world`,
   `generators`; `world` never imports `map` internals except its public
   `MapModel` type; `protocol` imports only types.
3. Add a cycle check (a 30-line script on `deno info --json`).
   Phase 11 left "No import cycles" unticked for this reason.

### 4.2 Singletons

| Where | What | Verdict |
|---|---|---|
| `map/persistence/db/mapSyncManager.ts:200`, `map/persistence/map/mapWebPersistence.ts:138` | `export const x = X.getInstance()` at module load | Still allowed by `check-border.sh` inside `map/persistence/` and `runtime/services.ts`. These are the **last two** in the engine. They should be created in `services.ts` only, with the const exports removed. |
| `apps/game-iso/web/js/menu/` | `DialogManager.getInstance()` ×10, `InfoCardManager.getInstance()` ×3 | The page side was never touched by Phases 1–11. One `dialogs` object created in `main.ts` and passed (or imported once) is enough. |
| `iso-engine/world/entity/v3/` | entities v3 (5 files) and goals | Not wired into the game (noted in Phase 10). It is dead weight until it is used or removed. |

### 4.3 Dead and half-finished code

- `iso-engine/world/entity/v3/` — not wired (above).
- `iso-engine/generators/building/json/detail.md` — a design note in a code folder.
- `apps/tools-old/` — 104 files, 1.5 MB, **still served**: `webServer.ts`
  imports its `servePallet.ts` and `libs/web/appNav.ts` links to it.
- `__archive__/` — 6.9 MB of an older engine copy (`__archive__/iso-engine`,
  `IsoGame`, `web`) inside the repo.
- Commented-out code: `generators/city/city.ts` (13 lines),
  `world/entity/cityEntity.ts` (6), `render/canvasMapDrawer.ts` (4), plus a
  few more files with 3. Git has the history; delete them.
- Old per-file `TODO`s are almost absent (1), which is good: the debt is in
  structure, not in notes.

### 4.4 Type safety and logging

| Pattern | `iso-engine/` | `libs/` | `apps/` |
|---|---|---|---|
| `: any`, `as any`, `<any>` | 39 (`tile.ts` 5, `drawTile.ts` 3, `chunk.ts` 3, `handlerCmd.ts` 3) | 9 | 3 |
| `@ts-ignore / -expect-error / -nocheck` | 1 | 6 | 0 |
| `console.log/warn/error` | **106** | 18 | 19 |
| `getInstance` | 8 | 0 | 14 |

106 `console.*` in a worker means any debug line goes to the user's console
and there is no level. The worst files are `mapSyncManager.ts` (7),
`factoryMap.ts` (7), `generators/city/city.ts` (7), `handlers-init.ts` (6). A
`core/log.ts` (`log.debug/info/warn`) with one switch is enough.

### 4.5 Data written as code

- 1,871 lines of `wcAsset_*.ts` + 6 `buildConf_*.ts` are *data* (tile
  faces, asset keys) compiled as TypeScript.
- `libs/engine/generator/map/defaults/items.ts` (717 lines) and `conf.ts`
  (776) are defaults and schema in one file. They are valid, but the
  defaults should be a JSON in `iso-config/` read through the schema, like
  the city and the building configs are. Check which of the two the editor
  and the game read: they must read the same.

### 4.6 A string path to a source file

`apps/generator-city/configFiles.ts` reads the game's
`buildingConfigRegistry.ts` **as text** (with a comment "not imported: it
pulls in the game") to find the building type names. That works, but it is a
parser by regex on source code. It is a symptom of 3.2: when the building
list is a JSON in `iso-config/`, the app lists the directory.

### 4.7 Tests that guard too little

- `layers_test.ts` (Phase 11) misses the real cycles (4.1).
- No parity test for the city (the map has one).
- `apps/game-iso/` has **zero** tests, and 30 files import `@iso-game/protocol`.
  A "protocol still matches" test (every message in `toWorker.ts` has a
  handler, every `toScreen.ts` message has a screen handler) would catch the
  most likely regression of the next refactor.
- The one failing test (`perso-move_003` label twice in `iso-config`) has
  been red since before Phase 1. A red test that everyone ignores hides the
  next red one.

---

## 5. Bad structure

### 5.1 Names that collide or lie

| Name | Problem | Proposal |
|---|---|---|
| `libs/engine/generator/` vs `iso-engine/generators/` | singular / plural for the same idea | After 3.1 and 3.2 the second disappears (only adapters remain, in `iso-engine/map/factory/`). |
| `libs/engine/world/` vs `iso-engine/world/` | saved worlds vs live world | Rename the lib one: `libs/engine/save/` (or `worldSave/`). |
| `libs/engine/core/` vs `iso-engine/core/` | colour/path helpers vs message bus | Rename `iso-engine/core/bus/` → `iso-engine/bus/`; keep `core/` for libs. |
| `libs/engine/asset/tileIso/` vs `iso-engine/render/asset/` | | Fine once 3.3 is done: one asset model. |
| `generator-animation` | typo in a folder, URL and config dir | `generator-animation` (URL + `iso-config/` + `appNav.ts`, one sweep). |
| `serve.ts`, `serve.ts`, `serve.ts`, `serve.ts` | four spellings for the same file | `serve.ts` in every app (the folder already names it). |
| `wc*`, `buildConf_HouseA`, `wcAsset_Fence2` | "wc" is a leftover prefix nobody can read | Disappear with 3.2. |
| `handlers/` and `tools/` as top folders | Phase 11 left them there (noted) | `handlers/game/` is the worker's wiring → `runtime/`. `tools/` is the tool kit → `features/` or `runtime/tools/`. |
| `handlers/game/handler/handlers-init.ts` | `handler/handlers-…` repeats itself; kebab-case among camelCase | One rule (see 5.3). |

### 5.2 God files

| File | Lines | Mix |
|---|---|---|
| `apps/game-iso/web/js/menu/headMenu.ts` | 1,194 | menu bar, dialogs, tool buttons, DialogManager calls |
| `apps/generator-map/web/app.ts` | 1,149 | state, events, DOM, drawing |
| `apps/generator-animation/web/app.ts` | 1,117 | same |
| `libs/web/blockMap.ts` | 802 | worker pool, filters, drawing, hooks |
| `libs/engine/generator/map/conf.ts` | 776 | schema + defaults + normalise + format |
| `iso-engine/world/entity/CitizenTraits.ts` | 609 | trait tables as code |

The apps share one skeleton (`app.ts` + `ui/*.ts` + `api.ts`); the newer ones
(`generator-city`, `generator-map`) already have `ui/` folders and still keep
600–1,100 lines in `app.ts`. The split is started; it is not finished.

### 5.3 No naming convention written for files

Suffixes now work in `iso-engine/` (`*.action.ts`, `*.structure.ts`,
`*.handlers.ts`), but the rest is mixed:

- camelCase: `mapModel.ts`, `canvasMapDrawer.ts`
- kebab: `handlers-init.ts`, `handler-tiles.ts`
- PascalCase: `CitizenTraits.ts`, `CitizenBehavior.ts`
- snake: `buildConf_HouseA.ts`, `wcAsset_Fence2.ts`
- tests: `*_test.ts` (Deno standard) — fine.

`iso-engine/.agent/AGENT.md` has a conventions table; add one line:
camelCase for modules, PascalCase only when the file is one class named the
same, and kebab/snake nowhere. A rename pass is mechanical (the Phase 11
script `mover.py` already rewrites every import).

### 5.4 Repo root

```
Dockerfile
__archive__/        6.9 MB   old engine copies
apps/               38k lines
  map_data.db        44 KB   tracked, apps/ is not a data folder
  tools-old/        1.5 MB   104 files, still served
documents/          9.1 MB
img/                1.3 GB   286 files tracked, not ignored
iso-config/         2.0 MB   the editors' JSON + Constant.ts (imported by libs/)
libs/
map_data.db         8.5 MB   tracked
map_data.session.sql         tracked (an editor session file)
world_data/                  tracked, 1 db
```

Tracked: `map_data.db` (8.5 MB), `apps/map_data.db`,
`map_data.session.sql`, `world_data/simple-flat-1.db`. They are runtime
data and an IDE session file, not source. Only `world_data/` has a purpose
(a sample world).

Proposal: `data/` (gitignored, created at start-up) for every `.db`;
`__archive__/` and `apps/tools-old/` out of the repo (they stay in git
history, and the user can tag the commit before the delete); move
`iso-config/Constant.ts` to `libs/engine/config/paths.ts` so `libs/` does not
reach outside itself.

### 5.5 Where a new person would look and get lost

Today, "I want to change how a city is built" has **three** answers
(`iso-engine/generators/city/`, `libs/engine/generator/city/sim/`,
`libs/engine/generator/city/conf.ts`), and "how a building is built" has
**two** (3.2). The target in section 7 gives one answer each.

---

## 6. What is good, keep it

- **Map generator** (Phase 9): one algorithm, one adapter, one parity test.
  The pattern to copy.
- **`libs/server/config/`**: one config store with cascade and image
  rebuilds; apps only push and listen.
- **`libs/engine/tests/no_game_imports_test.ts`**: a lib that cannot import
  the game is checked by a test, not by hope.
- **`iso-engine/protocol/`**: the only thing the page may import (30 imports,
  one folder). Keep this narrow.
- **`features/<name>/`**, **`ActionRegistry`**, **`defineTool`**, services
  in the context: the inside of `iso-engine/` reads well now.
- **`check-border.sh`** and `AGENT.md` exist: the rules are written, so
  extending them (4.1) is cheap.

---

## 7. Target shape

```
libs/engine/            PURE. Used by the game and the editors. No DOM, no Deno., no game.
  core/                 num, rng, color (one), path/name helpers, log
  geometry/             Point, Path, Shape, projector, tile outline   (was: 3 copies)
  raster/               png (decode, encode, header), raster
  asset/                asset models (manager, sheet, composer, tileIso)
  save/                 saved worlds (was libs/engine/world)
  config/               config bus, pipeline, relations, paths (was iso-config/Constant.ts)
  generator/
    map/  city/  building/  anim/      each: conf (schema), model, algorithm, tests, parity test

libs/server/            Deno-only helpers for the apps' servers (+ one defineConfigApp)
libs/web/               Browser-only helpers for the apps' pages

iso-engine/             THE GAME. Imports libs/engine; never re-implements it.
  core/                 (or bus/) typed message bus
  map/                  data only: Tile, Chunk, MapModel, actions, persistence. No import of world/, generators/.
  generators/           adapters only: apply a libs/ generator's output to the map  (one file each)
  world/                runtime world: seed, entities, tick
  render/               canvas drawing
  features/ + tools/    what a click or a message does
  runtime/              worker, loop, services (+ handlers wiring)
  protocol/             the page <-> worker types. Types only.
  tests/                layers (with the cycle rule), protocol

apps/                   one folder per app: serve.ts, web/, tests/
data/                   all .db files (gitignored)
```

Rules to add to `check-border.sh` and `layers_test.ts`:
1. `map/` imports nothing from `world/`, `generators/`, `render/`, and so on.
2. No import cycle in `iso-engine/` (script on `deno info`).
3. No `@iso-game/…` import from the page except `protocol/` and `runtime/`
   (today: true; make it a check).
4. A generator in `libs/` has a parity test against its game adapter.
5. File names follow 5.3.

---

## 8. Proposed phases

Each phase is independent and ends with the full type check, the tests and
`check-border.sh` green. Order is by value, not by dependency. Nothing here is started.

### Phase 12: Contract and guard rails (small, do first)
- [x] Write the `libs/engine/` vs `iso-engine/` contract (2.3) in a root
  `AGENT.md` and in both folders' `AGENT.md`.
- [x] Add a cycle check (4.1, rule 2) and make it a test.
- [x] Add the missing `layers_test.ts` rules (`map`, `protocol`) — it will
  **fail** today; write them as the target and list the failing imports as
  the work for Phase 13.
- [x] Fix the one red test (`perso-move_003`) 
- [x] A protocol test for `apps/game-iso` (4.7).

### Phase 13: Break the `map` ↔ `generators` / `world` cycle
- [x] `Tile` holds plain data for building and entity; `WcBuildTile` and
  `CityEntity` read it (4.1).
- [x] `map/mapModel.ts` stops importing `World` and `WcBuildActions`: they
  arrive through the constructor.
- [x] `protocol/types.ts` only re-exports types from `map/`, `core/`.
- [x] `layers_test.ts` is green with the new rules.

### Phase 14: One city generator, one building generator
- [x] City: parity test (sim vs game map on one terrain), game adapter on the
  sim (`generators/city/cityAdapter.ts`), `iso-engine/generators/city/{city,graph,nodeMap,cityNode,pathFactory}.ts`
  deleted. The algorithm is generic over `CityWorld` / `PathWorld`
  (`sim/world.ts`); the entities' path finding uses `sim/path.ts` too.
- [x] Building: the editor's solver (`libs/engine/generator/building`) wins. The six
  `buildConf_*` are `iso-config/generator-building/{grave_a,house_a,manor_a,lab_border_a,lab_pipe_a,rlab_a}.json`
  (`"game": true`); the game reads them from the server (`buildingConfs.ts`) and draws
  the result in `buildingAdapter.ts`. `wc*`, the registry and `json/detail.md` are deleted.
  Known change: the old random wall/fence colour (`#H<rand>…`) is now one fixed colour per
  config, and the shapes differ (another solver). The `WcBuildConf_*` ids in the city's
  `buildList` are not building ids (`lab_border_a`…): the city still builds nothing until
  that default is changed.
- [x] `apps/generator-city/configFiles.ts` lists building types from the JSON folder
  (`parseBuildingTypes`), not from a source file (4.6).
- [x] `iso-engine/generators/` holds only the adapters (`building/`, `city/`).

### Phase 15: One iso geometry, one colour, one RNG
- [x] One `libs/engine/iso/` (the folder is `iso/`, not `geometry/`): the Isomer copy (`isomer.ts`, vendored, marked),
  the projector (imports `Point`) and the tile outline (`tileOutline.ts`, was `asset/tileIso/shape.ts`) (3.3).
- [x] One `core/color.ts`, one `core/rng.ts`, one `core/num.ts` (3.4).
- [x] One `raster/png.ts`.
- [x] Delete the duplicates; `render/` imports `@engine/iso/` (the folder is `iso/`, not `geometry/`).

### Phase 16: Apps skeleton
- [x] `defineWebApp` (`libs/server/webApp.ts`) is the one `serve.ts` skeleton (9 apps, ~12 lines each, all named `serve.ts`);
  `addStoreRoutes` + `nameParam` (`libs/server/config/http.ts`) are the shared save/delete routes, used by
  generator-city, generator-map and generator-animation. Not yet: building (POST create), asset-manager,
  asset-composer, asset-sheet-editor keep their own routes (their bodies differ).
- [ ] Split the four god files (5.2) along the `ui/` pattern already used.
- [x] `generator-annimation` → `generator-animation` (5.1): folder, `iso-config/` dir, URL, domain id, `appNav.ts`.
- [x] Replace `DialogManager`/`InfoCardManager.getInstance()` (4.2): `dialogs` and `infoCards` are module constants.

### Phase 17: Repo hygiene
- [ ] `data/` for all `.db`; untrack `map_data.db`, `apps/map_data.db`,
  `map_data.session.sql` (5.4). *This touches git: do it by hand.*
- [ ] Remove `apps/tools-old/` (and its two references) and `__archive__/`.
- [x] `iso-config/Constant.ts` → `libs/engine/config/paths.ts` (43 imports rewritten).
- [x] Delete commented-out code and `json/detail.md` (4.3). (detail.md was already gone; commented code removed from 8 engine files.)
- [x] Decide `world/entity/v3/`: deleted (nothing imported it).
- [x] `libs/engine/core/log.ts`; 84 `console.*` in `iso-engine/` (non-test) replaced: `console.log` → `log.debug` (silent), warn/error kept.
- [~] File-name convention (5.3) written in `iso-engine/.agent/AGENT.md`; the rename pass is NOT done.

### End state
- [ ] Each generator exists once, in `libs/engine/generator/`, with a parity
  test, and the game only applies its output.
- [ ] `iso-engine/` has no import cycle (checked by a test).
- [ ] No two folders share a name (`world`, `core`, `generator`).
- [ ] No duplicate of `lerp`, `clamp`, `rng`, `hexToRgb`, PNG, colour, iso shapes.
- [ ] Repo root holds code, config, `data/` (ignored) and docs only.

---

## Appendix: how to reproduce the numbers

```bash
# sizes
find iso-engine libs/engine apps -name '*.ts' | xargs wc -l        # per folder: use -path filters
# duplicates by file name between the two engines
comm -12 <(cd iso-engine; find . -name '*.ts' | xargs -n1 basename | sort) \
         <(cd libs/engine; find . -name '*.ts' | xargs -n1 basename | sort)
# who calls the two city generators
grep -rEn "generators/city|@engine/generator/city" --include='*.ts' iso-engine apps libs
# upward imports from map/
grep -rEn 'from "[^"]*(generators|world)/' --include='*.ts' iso-engine/map
# anti-pattern counts
grep -rEn ': any\b|as any|<any>' --include='*.ts' iso-engine | wc -l
grep -rEn 'console\.(log|warn|error)' --include='*.ts' iso-engine | wc -l
grep -rn 'getInstance' --include='*.ts' iso-engine apps --exclude-dir=tools-old
# tracked data files
git ls-files | grep -E '\.db$|\.session\.sql$'
```

Not checked in this review: whether the two
map renderers share one tile-shading function, the real number of import
cycles (a script is Phase 12), and whether the game still plays in a
browser after Phase 11 (the smoke test is still open).

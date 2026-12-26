# Review: `iso-game/`

Scope: everything under `iso-game/` (about 200 files, 23k lines). The
review is based on reading the code. Nothing was run.

Plan of the document:

1. [The current structure](#1-the-current-structure)
2. [What is smart about it](#2-what-is-smart-about-it)
3. [The main concepts, and what matters](#3-the-main-concepts-and-what-matters)
4. [What hurts today](#4-what-hurts-today)
5. [Structure revision](#5-structure-revision)
6. [Pattern revision](#6-pattern-revision)
7. [Boundaries with `@iso-engine/` and `apps/game-iso/web/js/`](#7-boundaries-with-libsengine-and-appsgame-isowebjs)
8. [Migration plan](#8-migration-plan)
9. [Appendix: bugs found during the review](#appendix-bugs-found-during-the-review)

Links are relative to this file.

---

## 1. The current structure

```
iso-game/
  gameWorker.ts          Web-worker entry point: builds the context, owns the frame loop (FPS, tick, draw)
  word.ts                World singleton (seed, entities, tick). "word" = World

  etc/
    handlers/            Generic typed message bus (no game knowledge)
      type.ts              TBaseMessage, THandlerAction, THandlerContext
      handlerCmd.ts        buildHandlerIndexes / buildHandlerRegistry / buildMsgMap (type-level magic)
      messageHandler.ts    MessageHandler: postMessage + dispatch + request/response (pingId)
    utils/               color.ts, SingletonBase.ts (unused)

  handlers/              The two message endpoints
    handlers.ts            Builds GameMessageHandler / ScreenMessageHandler + msgToWorker / msgToScreen
    game/                  Runs IN THE WORKER
      contexts.ts            TGameHandlerContext + gameAction() helper
      index.ts               gameHandlers = [...] (the list)
      handler/               init, render, view, interaction (mouse, keyboard), playerClimb, tickUpdateKeyboard
      handler-tools/         tool messages: click, attr (brush, colour, active tool), asset, potion, itemsBox, + a view handler
      handler-query/         query cells / buildings
      states/                GameState (global singleton), PlayerState, ToolState (+ per-feature sub-states)
    screen/                Runs ON THE MAIN THREAD (DOM)
      contexts.ts            TScreenHandlerContext + screenAction()
      handler/               FPS, tileInfo, assets, tools, potions, itemsBox (imports @iso-web menus)

  tools/                 What a click does, per tool
    type.ts                defineTool(key, name, icon, category, execute, usesBrush)
    register.ts            TOOL_ACTION_REGISTRY = [...layer, terrain, color, asset, structure, potion]
    toolRegistry.ts        ToolRegistry singleton (active tool + executeAt)
    toolCmd.ts             typed factory over tools (unused)
    tiles/                 terrain, layer, color, asset tools
    building/              place_building tool + buildingConfigRegistry
    potions/               use_potion tool

  map/                   World model (documented in map/.agent/app-builder/AGENT.md)
    interface.ts           I* interfaces (partly stale)
    object/                RawTile → Tile, Chunk, TilesMatrix, ItemsBox, Biome
    factory/               FactoryMap + noise / tile / biome generators (+ data/, scripts/simplex-noise)
    action/                Current tile-edit system
      actions/               defineAction modules per family + registry.ts
      builder/               cmd.ts (typed command factory), TileCommandBuilder, assetKey
      utils/                 types, withShape / withLine, geometry, compass
      drawStrucutre/         scripted structures (oasis, maze, volcanic...) – not wired anywhere
      tilesActions.ts        TilesActions singleton: dispatch + autosave
    generator/
      action_deprecated/     old TilesActions, still used by city/ and wcBuilding2/
      city/                  city generator
      wcBuilding2/           building generator (conf/, json/)
    persistence/           IndexedDB + SQLite + sync + oak routers

  mapIso/                Rendering
    canvasMapDrawer.ts     CanvasMapDrawers: per-frame draw
    render/                drawTile, drawPlayer, overlays, sprite queue, anim
    asset/                 asset loader / config / placement
    utils/                 iso maths (isomer port, IsometricProjector)

  entity/                NPCs: v1 (cityEntity.ts, used), cityEntity2.ts, v2/, v3/ (goals + scripts)
```

Who imports it from outside: `apps/game-iso/web/` (main thread + worker
bootstrap), `apps/generator-city/`, and `webServer.ts` (persistence routers).
The alias is `@iso-game/` → `./iso-game/` in `deno.json`.

---

## 2. What is smart about it

### 2.1 The typed message bus is the backbone, and it is good

[`etc/handlers/`](../../../etc/handlers/) is the best piece of the engine.

- A handler is a plain function, tagged with its action name:
  `gameAction<EventX>("x", (data, ctx) => …)`. The `_action` tag lives on
  the function itself, so **the list of handlers is the whole registry**.
- The lists are `as const`. From them the types derive:
  the incoming-message union (`IncomingMessages`), the dispatch index
  (`IndexedHandlers`), and the message factories `msgToWorker.x({...})` /
  `msgToScreen.x({...})`. Adding a handler to a list makes it callable,
  typed, from the other side. No switch, no hand-written union.
- Request / response is built in (`pingId`, `sendMessageWithResponse`).
- The bus has no game knowledge. It could move to `libs/` as is.

### 2.2 Two layers for editing: Tools above, Actions below

This is the key design idea, and it is right:

| Layer | Knows about | Example |
| --- | --- | --- |
| **Tool** (`tools/`) | The user: active tool, brush size, colour, selected asset, clicks | `raise_terrain`: reads the brush size, picks single or square |
| **Action** (`map/action/`) | Only tiles: a pure, serializable command `{ func, x, y, ...conf }` | `lvlUpSquare({ x, y, lvl, size })` |

Because actions are **data** (`{ func: "lvlUpSquare", … }`):

- **Potions are free**: a potion is a stored list of action configs, replayed
  at a click ([`potionTool.ts`](../../../tools/potions/potionTool.ts)). Crafting
  = building a list of commands. Saving = JSON.
- **Structures are free**: `drawStrucutre/` builds a volcano or a maze as a
  list of commands with `TileCommandBuilder`.
- **UI forms are free**: `meta.fields` on an action describes its form
  (the craft dialog reads it).

### 2.3 `defineAction` + `ACTION_REGISTRY` + `cmd`

[`builder/cmd.ts`](../../../map/action/builder/cmd.ts) derives a fully typed
factory from the registry: add an action to the list, and
`cmd.myAction({...})` exists with the right config type. The literal key `K`
is kept through `defineAction<K, C>`, which is what makes it work.

### 2.4 Combinators over actions

`withShape(base, key)` and `withLine(base, key)` turn any single-tile action
into a brush, shape or line action. One tile rule, many variants, no copy.
This is the pattern the rest of the engine should copy.

### 2.5 The world is generated, only the difference is stored

- The world is a pure function of the seed (noise → `RawTile`). Nothing
  generated is ever saved.
- A `Tile` keeps its `gen*` values and its current values; **the delta is
  the difference**. Storage is small and a generator change "just works"
  for untouched tiles.
- Chunks (32 × 32) are made on demand, deltas are applied when loaded.
- Local-first: IndexedDB is the truth, the server is synced every 5 s.

### 2.6 One context object per endpoint

Handlers receive `ctx` (`TGameHandlerContext`: worker, world, gameloop,
toolState, handler). It is the right seam for dependency injection; it is
just not used for everything yet (see 4.3).

### 2.7 Rendering is separate from the model

`map/` knows nothing about drawing; `mapIso/` reads tiles and draws them.
The worker owns an `OffscreenCanvas`, so the main thread stays free.

### 2.8 The agent notes

[`map/.agent/app-builder/AGENT.md`](../../../map/.agent/app-builder/AGENT.md)
is an excellent reference: invariants, pitfalls, where to look first. The
other folders deserve the same.

---

## 3. The main concepts, and what matters

### 3.1 The concepts, in one picture

```
 main thread (apps/game-iso/web)                     game worker (iso-game)
 ───────────────────────────────                     ─────────────────────────────────────────────
  UI menus ── msgToWorker.setActiveTool ──────────▶  game handler ──▶ ToolState (active tool, brush, colour…)
  canvas  ── msgToWorker.mouseClick ──────────────▶  game handler ──▶ Tool.execute(x, y, ctx)
                                                                         │
                                                                         ▼
                                                           TilesActions.doAction(cmd.x({...}))     ◀── potions, structures
                                                                         │
                                                                         ▼
                                                           Action.execute → Tile mutated → listTilesUpdated
                                                                         │
                                                                         ▼
                                                           mapSyncManager → IndexedDB → server
  screen handlers ◀── msgToScreen.toolExecuted / tileInfo / FPS ──  ctx.handler.send(...)
                                                           frame loop: world.tick → draw (mapIso)
```

### 3.2 What matters (the invariants to protect in any refactor)

1. **A list is the registry.** Handlers, tools and actions are each declared
   once, in an `as const` array. Types and dispatch derive from it. Any new
   extension point should follow the same rule.
2. **Actions are serializable data.** Never give an action config a
   function, a class instance or a reference to a tile. Potions, structures
   and future features (undo, multiplayer replay, macros) depend on it.
3. **Every changed tile goes into `ctx.listTilesUpdated`**, or the change is
   not saved. Code that changes tiles outside an action must call
   `mapSyncManager.markChunkDirty` itself (today: itemsBox tools/handlers).
4. **`gen*` values are never mutated.** A change that leaves `checkDirty()`
   false is silently lost.
5. **`getTile` creates chunks.** Use `getTileNoGen` in hover / info / render
   paths.
6. **The worker owns the game state.** The main thread only sends intents
   and draws what it receives.
7. **The map generator is mirrored in `@iso-engine/generator/map/`** with a
   golden test. A noise or curve change must be made on both sides.

---

## 4. What hurts today

Grouped by cause. File links point to the clearest example.

### 4.1 Adding a feature touches many folders

Take "potion". Its code lives in:

- [`tools/potions/potionTool.ts`](../../../tools/potions/potionTool.ts) (the tool)
- [`handlers/game/handler-tools/toolHandlers-potion.ts`](../../../handlers/game/handler-tools/toolHandlers-potion.ts) (sync / save / delete messages)
- [`handlers/game/handler-tools/toolHandlers-action.ts`](../../../handlers/game/handler-tools/toolHandlers-action.ts) (potion persistence after a click)
- [`handlers/game/handler/handlers-interaction.ts`](../../../handlers/game/handler/handlers-interaction.ts) (potion result in `mouseClick`)
- [`handlers/game/states/toolState.ts`](../../../handlers/game/states/toolState.ts) (`ToolStatePotion`)
- [`handlers/game/states/payerState.ts`](../../../handlers/game/states/payerState.ts) (`Potion`, `inventory`, an unused `activePotionId`)
- [`handlers/game/states/gameState.ts`](../../../handlers/game/states/gameState.ts) (a second copy of `PotionActionEntry`)
- [`handlers/screen/handler/handlerPotions.ts`](../../../handlers/screen/handler/handlerPotions.ts) (UI side)
- `map/persistence/user/` + `mapWebDatabase.ts` (storage)

Plus the three lists to edit by hand: `tools/register.ts`,
`handlers/game/handler-tools/toolHandlers.ts`, `handlers/screen/handler/index.ts`.
ItemsBox and Building have the same spread. The folders are sliced **by
technical kind** (tools / handlers / states), so a feature is cut in pieces.
That is the main scalability problem.

### 4.2 Two tool registries for one job

[`tools/toolRegistry.ts`](../../../tools/toolRegistry.ts) (singleton) and
[`ToolState`](../../../handlers/game/states/toolState.ts) (in ctx) both hold an
index and an `activeTool`, with the same methods.
`setActiveTool` updates both; clicks execute through the singleton;
`ToolRegistry.ctx` (`ToolContext`) is never used;
[`drawHoverOverlay.ts`](../../../mapIso/render/drawHoverOverlay.ts) imports it
without using it. One of them must go.

### 4.3 Three ways to reach state

Code gets its dependencies in three ways, mixed in the same function:

- through `ctx` (`ctx.toolState`, `ctx.world`)
- through singletons (`FactoryMap.getInstance()`, `TilesActions.getInstance()`,
  `toolRegistry`, `mapSyncManager`)
- through module globals (`gobalGameState`, `mapDB`, `plateauTargetLevel`
  in [`terrainTools.ts`](../../../tools/tiles/terrainTools.ts))

Result: hard to test, impossible to run two worlds, and the import graph
has cycles (`contexts.ts` ↔ `gameWorker.ts` ↔ `handlers.ts` ↔ `canvasMapDrawer.ts`).

### 4.4 Tool contract is too loose

- `execute(): void` in the type, but tools return values
  (`{ pickedColor }`, `{ activeAsset }`, potion results) and some are `async`.
- The click handlers detect a potion with `"potionId" in result`. The potion
  tool is `async`, so `result` is a **Promise** and the check is always
  false: that persistence code is dead, and the tool already persists by
  itself. Three copies of "persist potion + send potionDBSynced" exist.
- Tool-local state (plateau's two clicks) lives in module globals, and
  nothing resets it on tool change.
- Every brush tool repeats the same `if (bsize <= 1) single else Square`
  block (≈ 15 times in [`layerTools.ts`](../../../tools/tiles/layerTools.ts),
  `terrainTools.ts`, `colorTools.ts`).
- `defineTool` takes six positional arguments; `ToolCategory` is a closed
  union in `tools/type.ts`, so a new category edits the core type.

### 4.5 Two click pipelines

`mouseClick` ([`handlers-interaction.ts`](../../../handlers/game/handler/handlers-interaction.ts))
and `toolClick` ([`toolHandlers-action.ts`](../../../handlers/game/handler-tools/toolHandlers-action.ts))
both run the active tool, with different coordinate maths and different
responses. The "mouse → world tile" computation is copied three times
(`mouseMove`, `mouseClick`, `GameWorker.sendHoveredTileInfo`).

### 4.6 Layering leaks

- The engine imports the web app: `@game-page/js/main/keyboad.ts`,
  `@game-page/js/menu/...` (from `handlers/game/` and `handlers/screen/`).
- `handlers/screen/` runs on the main thread, touches the DOM, and lives in
  the engine.
- `map/generator/wcBuilding2/wcBuildAction.ts` imports
  `tools/building/buildingConfigRegistry.ts`: the model depends on the tools
  layer (should be the other way).
- `handlers/game/states/` (game state) lives under `handlers/`, and imports
  from `mapIso/render/` (sprite animator) for the player.

### 4.7 Legacy kept next to the current code

| Legacy | Status |
| --- | --- |
| `map/generator/action_deprecated/` | still used by `city/` and `wcBuilding2/` |
| `entity/cityEntity.ts` (v1) vs `cityEntity2.ts`, `v2/`, `v3/` | only v1 is wired; v3 (goals + scripts) looks like the target |
| `drawStrucutre/vocanic.ts` vs `actionDrawVocanic.ts`, `swapPoint.ts` ×2 (+ one in `action_deprecated/ex/`) | duplicates, none wired |
| `wcBuilding2/json/assets/` vs `wcBuilding2/conf/assetsCollection/` | same asset sets twice |
| `factory/scripts/simplex-noise.js` | unused (the `.ts` is used) |
| `tools/toolCmd.ts`, `etc/utils/SingletonBase.ts` | unused |
| `map/interface.ts` | stale per AGENT.md |

### 4.8 Naming

Typos are now part of the API: `word.ts` (World), `gobalGameState`,
`payerState.ts`, `drawStrucutre`, `vocanic`, `CitizenTrais`,
`CitienBheavior`, `keyboad.ts`, `HandelersMap`, `temporatyItems`, `getChuck`.
Folder names mix styles (`handler-tools`, `handler-query`, `wcBuilding2`,
`mapIso`). File suffixes are inconsistent (`.action.ts` vs `.actions.ts`).

---

## 5. Structure revision

### 5.1 Principle

Split by **layer** at the top, and by **feature** inside the gameplay layer.
A layer may import only from layers below it.

```
  features/   (gameplay: tools + messages + state, one folder per feature)
      │
  runtime/    (worker, loop, context, services, dispatch of tools)
      │
  render/   world/   generators/
      │        │         │
      └──── map/ ────────┘     (model: tiles, chunks, actions, persistence)
               │
            core/              (bus, protocol types, utils: no game knowledge)
```

### 5.2 Proposed tree

```
iso-game/
  core/
    bus/                    ← etc/handlers/ (unchanged code, renamed folder)
    utils/                  ← etc/utils/color.ts (drop SingletonBase)

  protocol/                 Message TYPES only, shared with apps/game-iso/web
    toWorker.ts             union derived from the feature handlers
    toScreen.ts             every event the worker emits (FPS, tileInfo, toolExecuted, potionDBSynced…)
    input.ts                key / mouse types (moved from @game-page/keyboad.ts)

  runtime/
    gameWorker.ts           ← gameWorker.ts (entry only: create services, start bus)
    loop.ts                 frame loop + FPS (split from gameWorker.ts)
    context.ts              TGameContext = { bus, services, state }
    services.ts             createServices(): map, actions, sync, db, assets, world, tools
    input/                  mouse→tile (one function), keyboard, playerClimb
    tools/                  ToolService: registry, active tool, click pipeline, brush helpers
      defineTool.ts
      toolService.ts
    state/                  GameState, PlayerState (← handlers/game/states)

  features/                 One folder = one feature. Everything about it lives here.
    index.ts                FEATURES = [terrain, layer, color, asset, itemsBox, potion, building, view, debug]
    terrain/
      terrain.tools.ts
    layer/
      layer.tools.ts
    color/
      color.tools.ts
      color.state.ts        active colour
    asset/
      asset.tools.ts
      asset.handlers.ts     setActiveAsset, getAsset
      asset.state.ts
    itemsBox/
      itemsBox.tools.ts
      itemsBox.handlers.ts
      itemsBox.state.ts
      itemsBox.events.ts    events sent to the screen
    potion/
      potion.types.ts       Potion, PotionActionEntry (one copy)
      potion.tools.ts
      potion.handlers.ts    sync / save / delete
      potion.state.ts       inventory + active potion
      potion.store.ts       persistence calls (mapDB.savePotion…)
    building/
      building.tools.ts
      building.handlers.ts
      building.state.ts
    view/                   iso layers, render toggles
    query/                  cell / building queries

  map/                      Model (keeps its AGENT.md)
    object/  factory/  persistence/
    action/
      actions/              + structures/ (← drawStrucutre/, de-duplicated)
      builder/  utils/
    interface.ts            refreshed or removed

  generators/               ← map/generator/ (city, building), off map/ because they are consumers of actions
    city/
    building/               ← wcBuilding2/ (one asset set: conf/ OR json/)
      registry.ts           ← tools/building/buildingConfigRegistry.ts (the model owns its catalogue)

  world/
    world.ts                ← word.ts
    entity/                 ← entity/v3 only (v1 kept until v3 is wired, then removed)

  render/                   ← mapIso/ (same inner layout)

  .agent/
    builder/Review.md       this file
    AGENT.md                engine-level map (layers + "add a tool" recipe)
```

Moved **out** of the engine:

- `handlers/screen/` → `apps/game-iso/web/js/screen/`. It runs on the main
  thread and uses the DOM. The engine keeps only `protocol/toScreen.ts`, the
  types the screen handlers must implement.
- `__archive__/iso-game/` (repo root `__archive__` already exists) receives
  `action_deprecated/` once `city/` and `building/` are migrated,
  `entity/v1/v2`, `cityEntity2.ts`, `simplex-noise.js`, `toolCmd.ts`.

### 5.3 Why this shape

- **A new tool** = one file in `features/<x>/`, nothing else.
- **A new feature** = one folder + one line in `features/index.ts`.
- **A deletion** = remove the folder + the line. Today a feature can't be
  removed without searching six folders.
- The import rule (features → runtime → model → core) removes the cycles
  and the `@iso-web` imports.
- `generators/` above `map/` makes the "model imports the tools layer"
  inversion impossible.

---

## 6. Pattern revision

### 6.1 `defineFeature`: one registry made of features

Keep the existing idea ("a list is the registry") and raise it one level.

```ts
// runtime/feature.ts
export function defineFeature<
  const TTools extends readonly AnyTool[],
  const THandlers extends readonly AnyGameHandler[],
  TState,
>(f: {
  id: string;
  tools?: TTools;
  handlers?: THandlers;
  state?: () => TState;          // a slice of ToolState, owned by the feature
}) { return f; }
```

```ts
// features/potion/index.ts
export const potionFeature = defineFeature({
  id: "potion",
  tools: [usePotionTool],
  handlers: [syncInventory, savePotion, deletePotion],
  state: () => new PotionState(),
});
```

```ts
// features/index.ts
export const FEATURES = [terrainFeature, layerFeature, colorFeature,
  assetFeature, itemsBoxFeature, potionFeature, buildingFeature,
  viewFeature, queryFeature] as const;

export const TOOLS    = FEATURES.flatMap((f) => f.tools ?? []);
export const HANDLERS = [...coreHandlers, ...FEATURES.flatMap((f) => f.handlers ?? [])];
```

The typed message map still derives from `HANDLERS` (to keep the literal
types, either keep one `as const` tuple per feature and spread them, or use a
small `mergeFeatures()` helper typed with a mapped tuple). The three
hand-edited lists disappear.

### 6.2 One `ToolService`, in the context

Delete the `ToolRegistry` singleton. `ToolService` (in `ctx.services.tools`)
owns: the index, the active tool, the feature state slices, the click
pipeline. It checks for duplicate keys when built (a startup error beats a
silent overwrite).

```ts
interface ToolService {
  setActive(key: string): void;      // calls onDeactivate / onActivate
  active(): AnyTool | null;
  click(tile: Point): Promise<ToolResult>;   // the ONE click pipeline
  state<K extends FeatureId>(id: K): FeatureState<K>;
}
```

`mouseClick` and `toolClick` both become: compute the tile (one shared
`screenToWorldTile()` in `runtime/input/`), call `tools.click(tile)`, send
`toolExecuted`.

### 6.3 Tool definition: an object, a typed result, its own state

```ts
export const plateauTool = defineTool({
  key: "plateau",
  name: "Plateau",
  icon: "🏔️",
  category: "terrain",             // string, categories declared by features
  brush: true,                     // replaces usesBrushSize
  state: () => ({ target: null as number | null }),   // reset on activate
  async execute({ x, y, brush }, ctx, state): Promise<ToolResult> {
    if (state.target === null) {
      state.target = ctx.services.map.getTile(x, y).lvl;
      return { ok: true };
    }
    ctx.services.actions.run(cmd.lvlSetShape({ x, y, size: brush, lvl: state.target }));
    state.target = null;
    return { ok: true };
  },
});
```

- **Named fields** instead of six positional arguments.
- **`ToolResult`** is a declared type: `{ ok: boolean; reason?: string }`.
  Anything else a tool wants to tell the UI goes through `ctx.emit(...)`
  (typed by `protocol/toScreen.ts`), not through the return value. That
  removes the `"potionId" in result` checks.
- `execute` may be `async`; the service always awaits it.
- `brush` is read by the service and passed in the config: tools stop
  reading `ctx.toolState.tileStates.getBrushSize()`.
- **Tool-local state** is created by the service and reset on activation.
  No more module globals.

### 6.4 Brush tools are data, not code

Most tools are "run action X, single or square, with these params". Give
that its own helper, like `withShape` does for actions:

```ts
export const raiseTerrainTool = brushTool({
  key: "raise_terrain", name: "Raise Terrain", icon: "⬆️", category: "terrain",
  action: (p, ctx) => cmd.lvlUpSquare({ ...p, lvl: 1 }),
});
```

`brushTool` always calls the shape variant with `size = brush`. This works
because `iterShape(x, y, 1, "square")` yields exactly the centre tile
(`utils/geometry.ts`; worth a one-line test), so the single-tile branch is
never needed. The 15
`if (bsize <= 1)` blocks disappear, and a new brush tool is 5 lines.

### 6.5 Services in the context, singletons only as defaults

```ts
type GameServices = {
  map: FactoryMap; actions: TilesActions; sync: MapSyncManager;
  db: MapWebDatabase; assets: AssetLoaderOpti; world: World;
  tools: ToolService; state: GameState;
};
```

`createServices()` builds them once (still calling `getInstance()` inside at
first, so nothing breaks). New code reads `ctx.services.x`. Then, one module
at a time, replace `X.getInstance()` / `gobalGameState` with the service.
Gains: tests can pass fakes; the cycle `contexts.ts` ↔ `gameWorker.ts` goes
away (the context type no longer names `GameWorker`); a second world becomes
possible.

### 6.6 Typed outgoing events

Today the worker sends `{ action: "potionDBSynced", ... }` as a literal,
sometimes through `Record<string, unknown>`. Declare every worker → screen
event in `protocol/toScreen.ts` and expose `ctx.emit`:

```ts
ctx.emit("potionDBSynced", { potions });   // type-checked against protocol
```

The web app implements `ScreenHandlers<ToScreen>`: a missing handler becomes a
compile error on the web side, and the engine no longer imports `@iso-web`.

### 6.7 Actions: keep the system, finish it

- Fix `withShape` (it mutates `base.meta.fields`, see appendix) and make it
  safe when `meta` is missing.
- Add `defineStructure(key, (conf) => TileCommandBuilder)`: structures
  (volcano, maze, oasis…) become registered, typed commands like actions.
  Then a generic `place_structure` tool and potions can use them.
- Migrate `city/` and `building/` from `action_deprecated` to `cmd.*` +
  `TilesActions`, then archive the old class. Until then, a lint rule or a
  comment header in `action_deprecated/` ("do not import from new code").
- Optional but cheap once everything goes through `TilesActions`: record each
  `doAction` with the deltas it caused. That gives **undo/redo** and an action
  log almost for free, because actions are already data.

### 6.8 Conventions (to write in the engine AGENT.md)

| Kind | File suffix | Defined with |
| --- | --- | --- |
| Tool | `*.tools.ts` | `defineTool` / `brushTool` |
| Worker message handler | `*.handlers.ts` | `gameAction` |
| Feature state slice | `*.state.ts` | class, created by `state: () => …` |
| Event to the screen | `*.events.ts` | type in `protocol/toScreen.ts` |
| Tile action | `*.action.ts` | `defineAction`, `withShape`, `withLine` |
| Structure | `*.structure.ts` | `defineStructure` |

Plus: camelCase folders, no version suffixes in names (`wcBuilding2`,
`cityEntity2`): the old version goes to `__archive__`, the new one takes the
name.

### 6.9 Recipe after the revision: add a tool

1. Open (or create) `features/<feature>/<feature>.tools.ts`.
2. Write `brushTool({...})` or `defineTool({...})`.
3. Add it to the feature's `tools: [...]`.

The tool appears in the registry, is dispatched by the click pipeline, gets
its brush size and its own state, and can emit typed events. Nothing else to
edit.

---

## 7. Boundaries with `@iso-engine/` and `apps/game-iso/web/js/`

Scope: only the code that crosses the `iso-game/` border, found by
following imports in both directions. The insides of `@iso-engine/` and of
the menu were not reviewed (the menu has its own review in
`apps/game-iso2/web/js/menu/_archive/REVIEW-PROPOSAL.md`).

### 7.1 Who owns what (the target)

| Package | Owns | May import |
| --- | --- | --- |
| `iso-config/` | constants + the JSON configs | nothing |
| `@iso-engine/` | **pure, shared** code: config formats, generators, iso geometry, asset layout. Runs in the worker, the server, the tool apps and the tests | `iso-config/` only |
| `libs/server/`, `libs/web/` | server-only (Deno, oak, SQLite) / browser-only (DOM) helpers | `@iso-engine/`, `iso-config/` |
| `iso-game/` | **the game runtime**: world state, tools, actions, worker loop, render, persistence client, the `protocol/` | `@iso-engine/`, `iso-config/` |
| `apps/game-iso/` | the game page (DOM, menu, keyboard, screen handlers) and the game's server routes | `iso-game/protocol/`, `libs/web/`, `libs/server/` |
| other `apps/*` (tools) | their UI + config files | `libs/*`; **not** `iso-game/` |

So the arrows go one way: `apps → iso-game → libs/engine → iso-config`.
Today they go every way.

### 7.2 What crosses the border today

**`@iso-engine/` imports `iso-game/` (backwards: the library depends on the game).**
All with relative paths such as `../../../../iso-game/...`.

| `iso-game` module | Imported by |
| --- | --- |
| `mapIso/asset/assetOptiConfig.ts` (sheet layout, types) | `@iso-engine/asset/{composer,manager,…}`, `libs/server/config`, asset apps (11 imports) |
| `mapIso/asset/assetPlacement.ts` (where a cell is drawn on its tile) | `@iso-engine/asset/tileIso/*`, tests |
| `mapIso/utils/simpleIso/IsometricProjector.ts` | `@iso-engine/asset/tileIso` tests |
| `map/generator/city/cityConf.ts`, `pathConfig.ts` (city config format) | `@iso-engine/generator/city/*`, `libs/server/config`, `apps/generator-city` (13 imports) |
| `map/factory/scripts/simplex-noise.ts`, `etc/utils/color.ts` | `@iso-engine/generator/map/generate.ts` |
| `map/factory/data/{biomes,items}.ts` (default tables) | `@iso-engine/generator/map/conf.ts` |
| `word.ts`, `map/object/{chunk,tileRaw}.ts` | `@iso-engine/generator/map` (`conf.ts` + golden test) |

**Other packages that import `iso-game/`:**

| `iso-game` module | Imported by | Problem |
| --- | --- | --- |
| `mapIso/asset/assetConfigFiles.ts` | `libs/server/config`, `apps/asset-*`, `apps/generator-map` | an **oak router using `Deno.*`** inside the engine that runs in a worker |
| `map/persistence/map/mapRouter.ts`, `user/userRouter.ts`, `db/serverDatabase.ts` | root `webServer.ts`, `apps/game-world/worldFiles.ts` | **server code** (oak + SQLite) in the engine |
| `map/persistence/const.ts` | `@iso-engine/world`, `apps/game-world` | fine as a constant, wrong home |
| `mapIso/grid.ts`, `worker/main/InterfaceModule.ts`, `word.ts` | `apps/other-tools/web/_archive/` | archive only |

**`iso-game/` imports the web app** (already listed in 4.6):
`handlers/game/handler/{handlers-interaction,tickUpdateKeyboard}.ts` →
`@game-page/js/main/keyboad.ts` (only for the type `TypeKeysActionUpdate`);
`handlers/screen/handler/*` → `@game-page/js/menu/{sections/assetMenu,infoCard}.ts`.

**`apps/game-iso/web/js/` imports from `iso-game/`:**

| Import | Used for | Problem |
| --- | --- | --- |
| `handlers/handlers.ts` (`ScreenMessageHandler`, `indexScreenHandler`) | `main.ts`, `keyboad.ts` | fine, but the screen handlers themselves should live here |
| `etc/handlers/messageHandler.ts` (raw `MessageHandler`) | `assetMenu`, `assetDialog`, `buildingMenu`, `building/states` | **untyped** handle on the worker: these bypass the typed `ScreenMessageHandler` |
| `handlers/game/states/gameState.ts` (type `Potion`) | potion menu + dialogs | UI reaches into worker state for a type |
| `map/action/utils/types.ts`, `actions/registry.ts` | craft-potion form | good use (action metadata drives the form), should come from `protocol/` |
| `map/object/itemsBox.ts`, `map/generator/wcBuilding2/wcAbstractBuildConf.ts`, `map/persistence/...` | asset menu, building dialog, potion list | UI imports model classes for their types |
| `menu/sections/*` (18 times) | `postMessage({ action: "setActiveTool", toolId })` | raw `postMessage`, not the typed bus (also in `keyboad.ts`: `"updateKeyboard"`) |

Half of these use `@iso-game/`, half use `../../../../../../iso-game/`.

### 7.3 Two implementations of the same thing

`@iso-engine/` already holds newer, config-driven, tested versions of what
the game runs. The game still uses its own copy.

| Topic | Game (`iso-game/`) | Tools (`@iso-engine/`) | State |
| --- | --- | --- | --- |
| Terrain generator | `map/factory/` (`FactoryTile*`, `ChunkGen`), tables hard-coded in `factory/data/` | `generator/map/` driven by a `MapConf` from `iso-config/`, "pure: runs in the web worker" | golden test `generator/map/tests/map_test.ts` proves same tiles with the default config |
| City | `map/generator/city/` on `action_deprecated` | `generator/city/sim/` ("Port of City … same steps, same order") | golden test in `apps/generator-city/tests/` |
| Buildings | `map/generator/wcBuilding2/` + class configs `conf/buildConf_*.ts` + `tools/building/buildingConfigRegistry.ts` | `generator/building/` (solver, phases, config editor, JSON configs) | separate algorithms; not checked whether `libs` can replace `wcBuilding2` |
| Colour helpers | `etc/utils/color.ts` | none, imports the game's | — |

Each pair means two places to fix a bug, and a config edited in
`apps/generator-map` that the game does not read.

### 7.4 What moves where

**Out of `iso-game/` → `@iso-engine/`** (pure code shared with the tools;
breaks every backward import of 7.2):

| From `iso-game/` | To | Why |
| --- | --- | --- |
| `mapIso/asset/assetOptiConfig.ts` | `@iso-engine/asset/sheetConfig.ts` | sheet format, used by 4 apps + server |
| `mapIso/asset/assetPlacement.ts` | `@iso-engine/asset/placement.ts` | numbers shared by game render and asset tools |
| `mapIso/utils/simpleIso/IsometricProjector.ts` (+ the iso maths in `utils/iso/`) | `@iso-engine/iso/` | geometry, no state; drop its `TilesMatrix` import to a type |
| `map/generator/city/{cityConf,pathConfig}.ts` | `@iso-engine/generator/city/conf.ts` | config format, like `generator/map/conf.ts` |
| `map/factory/data/{biomes,items}.ts` | `@iso-engine/generator/map/defaults.ts` | default tables of the generator |
| `map/factory/scripts/simplex-noise.ts`, `etc/utils/color.ts` | `@iso-engine/core/` | pure helpers |
| `map/persistence/const.ts` | `@iso-engine/world/` | world db names, already read there |

**Out of `iso-game/` → `libs/server/` or `apps/game-iso/`** (not worker code):

| From `iso-game/` | To |
| --- | --- |
| `mapIso/asset/assetConfigFiles.ts` (oak router, `Deno.*`) | `libs/server/assetConfigFiles.ts` (keep `ASSET_CONFIG_URL` in `iso-config`) |
| `map/persistence/db/serverDatabase.ts`, `map/mapRouter.ts`, `user/userRouter.ts` | `apps/game-iso/server/` (or `libs/server/world/` since `apps/game-world` also opens the db) |
| `handlers/screen/` (DOM, main thread) | `apps/game-iso/web/js/screen/` |

What stays in `iso-game/map/persistence/`: the client side only
(`mapWebDatabase`, `mapWebPersistence`, `mapServerPersistence` (fetch),
`mapSyncManager`, `syncChunks`, `potionServerPersistence`).

**Into `iso-game/` from `apps/game-iso/web/js/`:**

| From the web app | To `iso-game/` | Why |
| --- | --- | --- |
| `TypeKeysActionUpdate` + the key names in `main/keyboad.ts` | `protocol/input.ts` | the worker needs the type; the DOM listener stays in the web app |
| the `"setActiveTool"` / `"updateKeyboard"` message shapes posted by hand | `protocol/toWorker.ts` (they already exist as handlers: use `msgToWorker`) | one typed path to the worker |
| the types the UI takes from model classes (`Potion`, `ItemsBox`, building config info, `ActionField`) | `protocol/types.ts` | UI imports types, never the model |
| `gameWorker.ts` (one line: `import "@iso-game/gameWorker.ts"`) | stays, it is the bundler entry | — |

Nothing else in `web/js/` belongs in the engine: the menu, dialogs and
`main.ts` are page code.

**Into `iso-game/` from `@iso-engine/` (use, not move):** once 7.3 is
settled, the game should call `@iso-engine/generator/map` instead of
`map/factory/` (same tiles, proven by the golden test), and read the map
config from `iso-config` like the tools do. `map/factory/` then shrinks to
the adapter that turns a generated cell into a `RawTile`. Same later for the
city (`generator/city/sim` is already a port) and, if the algorithms can be
matched, buildings.

### 7.5 Updated tree (border only)

```
@iso-engine/
  core/        num, path, png, + color, simplexNoise
  iso/         IsometricProjector, iso maths            ← from iso-game/mapIso/utils
  asset/       sheetConfig, placement, composer, …      ← from iso-game/mapIso/asset
  generator/
    map/       conf, generate, defaults                 ← defaults from iso-game/map/factory/data
    city/      conf (cityConf + pathConfig), sim
    building/
  world/       model, types, const                      ← from iso-game/map/persistence/const
libs/server/
  assetConfigFiles.ts                                   ← from iso-game/mapIso/asset
  world/       serverDatabase, mapRouter, userRouter    ← from iso-game/map/persistence
iso-game/
  protocol/    toWorker, toScreen, input, types         ← key types from web/js/main/keyboad.ts
  …            (no Deno.*, no oak, no DOM, no @iso-web)
apps/game-iso/web/js/
  screen/      the screen handlers                      ← from iso-game/handlers/screen
  main/ menu/  page code, imports iso-game/protocol only
```

### 7.6 Checks that keep the border clean

Two greps, cheap to add to a test or a pre-commit hook:

- `grep -rE "iso-game|@iso-game|@iso-web" libs/` must be empty.
- `grep -rE "Deno\.|oak|document\.|@iso-web" iso-game/ --include=*.ts`
  must be empty (outside `__archive__/`).

Also replace every `../../../../iso-game/` path with the `@iso-game/`
alias, or better, add `@iso-engine/` → `@iso-engine/` to `deno.json` so the
moves above are one-line import changes.

---

## 8. Migration plan

Each step leaves the game working and can be committed alone.

| # | Step | Risk | Notes |
| --- | --- | --- | --- |
| 1 | Fix the bugs in the appendix | low | small, independent |
| 2 | Delete dead code: `toolCmd.ts`, `SingletonBase.ts`, `simplex-noise.js`, unused imports of `toolRegistry`, duplicate structures | low | grep before each delete |
| 3 | Border, part 1: add `@iso-engine/` alias; move the pure files of 7.4 to `@iso-engine/` and the server files to `libs/server/`; add the greps of 7.6 | low | file moves + import updates; the golden tests cover the generator |
| 4 | Merge `ToolRegistry` into `ToolState` → `ToolService` with one `click()` and one `screenToWorldTile()` | low–mid | removes two click pipelines |
| 5 | Object-form `defineTool`, typed `ToolResult`, tool state, `brushTool` | mid | rewrite tools file by file |
| 6 | Border, part 2: `protocol/` + `ctx.emit`; move `handlers/screen/` to the web app; menu uses typed `msgToWorker`, imports types from `protocol/` only | mid | removes `@iso-web` imports and raw `postMessage` |
| 7 | `features/` folders + `defineFeature`; delete the three hand-written lists | mid | mostly file moves |
| 8 | `services` in context; replace singletons module by module | mid | can go on over time |
| 9 | Folder renames (`core/`, `runtime/`, `render/`, `world/`, `generators/`) + typo fixes | low, but noisy | one commit of pure `git mv` + import updates, so blame stays readable |
| 10 | Game uses `@iso-engine/generator/map` instead of `map/factory/` | mid | the golden test must pass before and after; then the map config edited in `apps/generator-map` reaches the game |
| 11 | Migrate `city/` + `building/` off `action_deprecated` (or onto `@iso-engine/generator/{city,building}`); wire entity v3; archive the rest | high | needs play-testing; the city golden test in `apps/generator-city/tests/` helps |

Keep `map/.agent/app-builder/AGENT.md` true at each step (it names paths), and
add an engine-level `AGENT.md` with section 5.1 and the recipe in 6.9.

---

## Appendix: bugs found during the review

Not verified by running the game.

1. **Wrong id stored as active potion.**
   [`toolHandlers-attr.ts`](../../../handlers/game/handler-tools/toolHandlers-attr.ts),
   `setActiveTool`: `setActivePotionId(data.toolId)` should be
   `setActivePotionId(data.potionId)`. As written, `use_potion` looks up a
   potion whose id is `"use_potion"` and clears the selection.
2. **Dead potion persistence after a click.** `usePotionTool.execute` is
   `async`, so `executeAt` returns a Promise; `"potionId" in result` is
   always false in `toolClick` and `mouseClick`. The tool already saves and
   sends `potionDBSynced` itself, so the visible effect is only that
   `toolExecuted.potionResult` is never filled. Remove the handler-side copy.
3. **`withShape` mutates the base action's meta.**
   [`withShape.ts`](../../../map/action/utils/withShape.ts) pushes a `size` field
   into `base.meta.fields` (same array). The single-tile action's form
   (`color`, `setBlocked`…) then shows a "Brush Size" field too. It also
   throws if `base.meta` is undefined. Use
   `fields: [...(base.meta?.fields ?? []), sizeField]`.
4. **Plateau state survives tool changes.** `plateauTargetLevel` is a module
   global; `resetPlateauState()` is never called. Switching tool after the
   first click leaves the next plateau use in "second click" mode.
5. **Building default id mismatch.** `ToolStateBuilding` defaults to
   `"WcBuildConf_LabPipeA"` while the registry ids are `"lab_pipe_a"` etc.
   It works only through the fallback `indexBuildingConfigClass` in
   `wcBuildAction.ts`. Use a registry id as default.
6. **`PlayerState.setXY` check.** `if (this.x != x && this.x != y)` compares
   `x` with `y`; probably meant `this.y != y`. Only affects a log line.

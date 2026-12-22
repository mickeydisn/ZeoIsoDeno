# iso-game: the game engine (worker side)

Everything that runs in the game's web worker: the map model, the tools, the
message handlers, the render code, the world and its entities. It has no DOM,
no `Deno.*`, no oak and imports nothing from `apps/`. The page
(`apps/game-iso/web/js/`) talks to it only through `protocol/`.

Reviews and reasons: [builder/Review_01.md](builder/Review_01.md), [Review_02](builder/Review_02.md), [Review_03](builder/Review_03.md).

**2D and 3D.** Everything here serves both versions of the game, except `3d/`:
what only the 3D version needs (three.js, the page) is in that folder, and
nothing outside it imports it (`libs/tests/no_3d_test.ts`).

**Contract with `@iso-engine/`:** this folder is the *running game*: state,
side effects, rendering, the worker. It calls the generators of `@iso-engine/`
and applies their output; it never re-implements them. Full text and the guard
rail tests: [/AGENT.md](../../AGENT.md).

## 1. The layers

```
iso-game/
  features/    gameplay, one folder per feature (tools + handlers + state)
  handlers/    the core message handlers (init, render, interaction, tools)
  tools/       ToolService, defineTool / brushTool, defineFeature, click pipeline
  runtime/     gameWorker.ts (entry), loop.ts (frame loop), services.ts, state/
  render/      canvas drawing (canvasMapDrawer, tiles, sprites, iso maths)
  world/       world.ts (World), entity/ (city entities, NPCs)
  generators/  city/ (draws the plan of engine city/plan.ts) and building/: draw on the map through the actions
  map/         the game's tile, its actions, the items box, persistence (the model is in libs/engine/map/)
  3d/          the 3D version only: scene, chunks, plants, buildings, characters, player (runs in the page, not the worker)
  protocol/    message TYPES shared with the page (no code that runs)
  core/        bus/ (typed message bus); no game knowledge
  tests/       border and layer tests
```

The rule: **a layer imports only from layers below it** (`features` →
`handlers`/`tools`/`runtime` → `render`/`world`/`generators` → `map` →
`core`). `tests/layers_test.ts` checks the rules the tree meets today
(`core` imports nothing; `generators` only `map`/`world`/`core`; `map`,
`world`, `render`, `tools` never import `features`; and so on). Add a rule
there when a layer becomes clean. Rules the tree does not meet yet (`map` must
not import `world`/`generators`, `protocol` only `map`/`core`) and the import
cycles are listed in the test (`PHASE_13`, `KNOWN_CYCLE_FILES`): those lists
may only shrink (Review_02 Phase 13).

**Where the tree differs from the plan (§5.2):** `tools/` and `handlers/` are
still top folders (not `runtime/tools/`, `runtime/input/`); there is no
`core/utils/` (the iso maths live in `libs/engine/iso/`); `world/entity/`
holds v1 and v3 of the entities (v3 is not wired, see Review_02);
`runtime/context.ts` does not exist, the context type is
`handlers/game/contexts.ts`.

## 2. Invariants (keep them in any refactor)

1. **A list is the registry.** Handlers, tools, actions, structures and
   features are each declared once, in an `as const` array or a registry;
   types and dispatch derive from it.
2. **Actions are serializable data.** No function, class instance or tile
   reference in an action config (potions, structures, undo and replay need it).
3. **Every changed tile is saved.** Edits go through `TilesActions`, which
   marks chunks for saving. Code that changes a tile on its own calls
   `ctx.services.sync.markChunkDirty`.
4. **`gen*` values are never mutated.** A change that leaves `checkDirty()`
   false is lost.
5. **`getTile` creates chunks.** Use `getTileNoGen` in hover, info and render.
6. **The worker owns the game state.** The page sends intents and draws what
   it receives.
7. **One terrain generator**: `@iso-engine/generator/map/`, reached through
   `libs/engine/map/`. Its golden test is
   `map/tests/generatorParity_test.ts`.
8. **Services come from `ctx.services`** (built by `createServices()` in
   `runtime/services.ts`). No `getInstance()` for the map model; the only
   singletons are in `map/persistence/`.

## 3. Conventions

| Kind | File suffix | Defined with |
| --- | --- | --- |
| Tool | `*.tools.ts` | `defineTool` / `brushTool` |
| Worker message handler | `*.handlers.ts` | `gameAction` |
| Feature state slice | `*.state.ts` | class, created by `state: () => …` |
| Event to the screen | typed in `protocol/toScreen.ts` | `ctx.emit` |
| Tile action | `*.action.ts` | `defineAction`, `withShape`, `withLine` |
| Structure | `*.structure.ts` | `defineStructure` |

camelCase folders; no version suffixes in names (the old version goes to
`/__archive__/`, the new one takes the name). No typos in names: they become
API.

**File names:** camelCase for modules; PascalCase only when the file is one class named the same; kebab-case and snake_case nowhere (tests stay `*_test.ts`, the Deno standard). Log with `log` from `@iso-engine/core/log.ts`, never `console.*` (`log.debug` is silent by default).

## 4. Recipes

**Add a tool.** Open `features/<feature>/<feature>.tools.ts`, write
`brushTool({ key, name, icon, category, action: (p) => cmd.… })` or
`defineTool({...})`, and add it to the feature's tool list. Nothing else:
the registry, the click pipeline, the brush size and the web menu's list pick it up.

**Add a feature.** Make `features/<id>/` with `index.ts`:

```ts
export const myFeature = defineFeature({
  id: "my",
  tools: myTools,            // optional
  handlers: myHandlers,      // optional: gameAction(...) list, becomes msgToWorker.*
  state: () => new MyState(), // optional: ctx.tools.state("my")
});
```

then add `myFeature` to `FEATURES` in `features/index.ts`. Removing a feature is
the same two edits.

**Add a tile action.** A `*.action.ts` in `libs/engine/map/actions/actions/<family>/`
with `defineAction`, one line in its `registry.ts`, and a
`cmd.<name>` is generated.

**Add a structure.** A `*.structure.ts` in `libs/engine/map/actions/structures/` and
one `defineStructure` line in its `registry.ts`.

**Add a message from the worker to the page.** Type it in
`protocol/toScreen.ts`, send it with `ctx.emit(name, payload)`.

## 5. Border checks

`sh iso-game/.agent/check-border.sh` (exit 0 = clean) runs:

- `libs/` imports nothing from `iso-game/`, `@iso-game`, `@iso-web`, `apps/`;
- `iso-game/` has no `Deno.*`, oak, `document.`, `@iso-web`;
- no `getInstance()` outside `map/persistence/` and `runtime/services.ts`;
- no `../../iso-game/` path from the apps (use `@iso-game/`);
- `deno test -A iso-game/tests @iso-engine/tests`: the protocol border
  (the page imports only `protocol/`), no server code, the layer rules,
  libs imports nothing from the game.

No git hook is installed; call the script from `.git/hooks/pre-commit` if you
want it on every commit.

## 6. One engine, several views (worlds, headless)

- `createServices({ world?, autoSync? })` (`runtime/services.ts`): defaults
  `"default"` / `true` = the game as before. Another world gets its own server
  client and its own IndexedDB (`<WEB_DB_NAME>__<world>`); with `autoSync` off
  nothing is pushed to the server on its own (no interval, no push at start).
  `MapSyncManager` has `pendingCount()` and `forceSync()` (`{ pushed, failed }`).
- `servicesOptionsFromSearch(search)` reads the worker URL query
  `?world=<name>&autoSync=0`, so the page picks the world when it starts the worker.
- `features/worldView/` is the headless top-down view of `apps/game-world`:
  `viewInit` boots the world and the entity loop with no canvas drawer, then
  `viewRegion`, `viewSelect`, `editTile`, `resetTiles`, `placeCity`, `syncNow`
  answer with `regionTiles`, `cellDetail`, `entities`, `syncStatus`,
  `worldReady`. Pure helpers: `libs/engine/world/view.ts` and `topdown.ts`.
- `sync.markChunkReset(chunk)` queues a chunk whose tiles went back to the
  generated terrain, so the reset is saved and synced (a reset tile has no delta
  left, item boxes included).
- Invariant 3 holds here too: the view edits go through the tile actions.

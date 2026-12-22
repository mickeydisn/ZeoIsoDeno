# game-world: Master Plan — the game engine in a world editor view

Date: 2026-12-20. Owner: Gaïlen. Read `apps/.agent/app-builder/AGENT.md` and
`iso-game/.agent/AGENT.md` first.

## Goal

`game-world` today is a read-only top-down map of saved worlds (the Map
Generator's endless map + saved tiles read from the db). It does **not** run
the game. The goal: run the **same engine** as `game-iso` (iso view) and
`game-world3d` (3D view) — the `iso-game` worker: `createServices()`, the
features and their tools, `World.tick()` and its entities — with a third point
of view: a **top-down world editor**. In it the user can:

1. **See** the world as the game holds it: terrain, buildings, cities (city
   nodes: centre, roads, its buildings), items, entities (citizens) moving.
2. **Act**: place a city, place a building, clean the terrain back to the
   original (drop the saved deltas of a tile / brush area / chunk), paint a
   colour, raise / lower / flatten (the game's existing tools).
3. **Select a cell** and see everything in it (height, colour, block / frise,
   items, building, entity on it), and **edit** it (colour, items, height,
   flags), from the inspector.
4. **Save**: edits are saved **locally** (IndexedDB, per world) at once; they
   are **not pushed to the server by default**. A "Sync to server" button pushes
   them; the header shows how many chunks are waiting.

## What the big plan says (apps/home/.agent/big-plan/plan.json)

Already in the game, reused here as is: chunked map + generator, tile actions
and tools (terrain, colour, layer, asset, place_building, itemsBox), city
generator click → `cityAdapter` (roads only; buildings not placed yet), 21
citizens with `CityEntity` + `PathFactory`, persistence IndexedDB → server
(auto every 5 s, world "default" only), saved worlds (one SQLite per world).

Sections this app serves (tick them in plan.json when done):

| plan.json section | Task served here |
| --- | --- |
| `sauvegarde-de-partie` | "Plusieurs emplacements de sauvegarde, liés à game-world" (engine per world, manual sync) |
| `interactions-joueur` | "Cliquer un bâtiment : infos et actions", "Cliquer un habitant : infos" (cell inspector) |
| `construction-en-jeu` | "Supprimer un bâtiment" (reset to original) — in creative / editor mode |
| `ville-dans-le-jeu` | shows what the city adapter lays down; building placement stays that section's job |
| `tests-des-apps` | "Plus de tests pour game-world" |
| `format-de-sauvegarde` | reset-to-original must clear deltas cleanly (item boxes too, Review_03) |

Out of scope (other sections own them): game loop / resources / quests,
fixing the city buildList ids, the building generator matrix, the 3D app.

## Architecture

```
apps/game-world/web/  (page)                     iso-game/  (worker, same engine as game-iso)
  app.ts  ── msgToWorker.* ──────────────────►   runtime/services.ts  createServices({ world, autoSync })
  ui/toolbar.ts   tools (select, place city,      features/worldView/  NEW feature: headless top-down view
                  building, reset, colour…)         worldView.handlers.ts  viewInit, viewRegion, viewSelect,
  ui/cellPanel.ts the selected cell + edits          editTile, resetTiles, syncNow, syncStatus
  ui/syncBar.ts   pending chunks + Sync button      worldView.state.ts     the watched region
  render/topDown.ts draws tiles, buildings,       protocol/toScreen.ts  NEW events: regionTiles, entities,
                  cities, entities on the canvas                        cellDetail, syncStatus, worldReady
  web/engineWorker.ts  boots the iso-game worker headless (no OffscreenCanvas drawer)
```

Rules (from the AGENT.md files, keep them):

- The page talks to the worker **only through `@iso-game/protocol/`**. The
  worker owns the game state (invariant 6). Every changed tile goes through
  the actions and is saved (invariant 3). `getTileNoGen` in view / info code.
- A new `ToScreen` event needs a handler in `apps/game-iso/web/js/screen/`
  (type error otherwise): add a no-op there.
- `game-iso` must behave exactly as before: `createServices()` with no
  argument = world "default", auto sync on.
- Pure helpers (tile → colour, region packing, reset rules) go in
  `libs/engine/world/` with tests; no DOM, no Deno there.
- All UI text in English. No `console.*` in iso-game (use `log`).

## Tasks (each one: one Sonnet agent, in waves)

### Wave 1 — engine (parallel, separate files)

**T1. Engine per world + manual sync** (`iso-game/runtime/services.ts`,
`iso-game/map/persistence/**`, `libs/engine/map/sync.ts` if needed).
- `createServices(opts?: { world?: string; autoSync?: boolean })`, defaults
  `"default"` / `true` (game-iso unchanged).
- The server client (`serverSync("", world)`) and the IndexedDB data are per
  world (namespace the db name or the keys by world; the default world keeps
  today's db so no saved game is lost).
- `MapSyncManager`: `autoSync` flag (no interval when false), `pendingCount()`,
  `forceSync()` returns `{ pushed, failed }`; `syncAtStart` only when autoSync
  (a manual world starts from local + server read, never pushes on its own).
- The map config of the world comes from the world's saved map files
  (`GET /game-world/api/worlds/:name`) instead of the game's default config,
  when a world name is given. Find how `handlersInit.ts` / `mapGen` get the
  config today and add the per-world path.
- Tests (Deno, pure parts): autoSync off never calls the server; forceSync
  pushes then empties the queue; default options = today's behaviour.

**T2. Headless world-view feature** (`iso-game/features/worldView/`,
`iso-game/protocol/toScreen.ts`, `apps/game-iso/web/js/screen/` no-ops,
pure helpers in `libs/engine/world/view.ts` + tests).
- An init path that needs **no OffscreenCanvas**: the loop ticks the world and
  entities without a drawer (the FrameLoop already tolerates `drawer()`
  undefined; check the init handler).
- Handlers: `viewRegion {x0,y0,x1,y1}` → `regionTiles` (packed arrays: height,
  rgb, flags block/frise/water, item count, building id) for a bounded area;
  `viewSelect {x,y}` → `cellDetail` (full tile: `toJsonInfo()` + items list +
  building info + entities on it + "changed from original" flag);
  `editTile {x,y, color?, items?, z?, block?, frise?}` through the actions;
  `resetTiles {x,y,size}` = back to the generated tile (drop deltas, mark the
  chunk so the reset is saved, item boxes removed);
  `placeCity {x,y,seed?}` using the existing city click path (`cityAdapter`).
- Periodic `entities` event (≤ 5 per second): id, x, y (float), type/name.
- `buildings` / `cities` lists for the watched region (id, footprint, config
  name, city centre).
- Tests: packing helpers, reset rule (a reset tile equals the generated one).

### Wave 2 — the app runs the engine (after wave 1)

**T3. Engine worker + top-down renderer in game-world**
(`apps/game-world/web/engineWorker.ts`, `web/render/topDown.ts`, `app.ts`).
- Boot the iso-game worker for the selected world (`viewInit {world,
  autoSync:false}`), request the visible region on pan / zoom, draw tiles from
  `regionTiles` (fall back to the existing generated map blocks while the
  region loads), then overlays: buildings (footprint outline + fill), cities
  (centre marker + name), entities (dots moving, interpolated), selection.
- Layer toggles in the existing "Map filters" section: Buildings, Cities,
  Entities, Changed tiles.
- Switching world restarts the worker cleanly (terminate + new).

### Wave 3 — interaction (after wave 2)

**T4. Tools, cell panel, sync bar** (`web/ui/toolbar.ts`, `web/ui/cellPanel.ts`,
`web/ui/syncBar.ts`, `index.html`, `styles.css`).
- Toolbar over the map: Select (default), Place city, Place building (picker
  of building configs, as game-iso's building menu), Reset to original (brush
  1/3/5), Paint colour, Raise / Lower / Flatten. Keyboard: Esc = Select.
- Cell panel (right column, replaces "Tile"): every field of `cellDetail`;
  editable colour (input type=color), items (list, remove, add with the asset
  picker `libs/web/asset/assetPicker.ts`), height, block / frise; "Reset this cell".
- Sync bar in the header: "N chunks not synced" + **Sync to server** button
  (disabled at 0), result in the status line; warn on page leave when N > 0.

### Wave 4 — check and document

**T5. Tests + docs** — `apps/game-world/tests/` (worker messages through a fake
ctx where possible), `deno check` of every entry, `sh iso-game/.agent/check-border.sh`,
`deno test -A`; update `apps/game-world/.agent/AGENT.md` (new), the World row
of `apps/.agent/app-builder/AGENT.md`, and tick the served tasks in plan.json.
**T6. Verification** (verificateur): game-iso still starts and auto-syncs;
game-world: open a world, see entities move, place city / building, reset,
edit a cell, sync; no console error.

## Done when

- [x] game-world runs the iso-game engine for the chosen world, headless.
- [x] Buildings, cities, entities (moving) drawn top-down, each toggleable.
- [x] Place city, place building, reset to original, colour / terrain tools work.
- [x] Select a cell: see and edit colour, items, height, flags.
- [x] Local save by default; Sync to server button with pending count.
- [ ] game-iso unchanged (default world, auto sync).
- [ ] Tests green, check-border clean, docs and plan.json updated, committed and pushed.

## Result

T1-T5 done: engine per world with manual sync, headless `worldView` feature,
the page runs it top-down (toolbar, cell panel, sync bar), docs and plan.json
updated. Checks (T6) and the commit come after. Limits:

- Cities live in the session's memory only (markers and names are lost on reload).
- The "not synced" counter counts the current session only.
- The engine view works only when at most 256 tiles wide.
- A building's outline is its bounding box.
- No undo; the building picker is a `<select>`.

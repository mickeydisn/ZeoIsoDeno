# World (`apps/game-world/`)

A top-down world editor that runs the **game engine**: the same `iso-game`
worker as `game-iso` (iso view) and `game-world3d` (3D view), here headless (no
canvas in the worker) with a third point of view. You see terrain, buildings,
cities and citizens moving, and you act: place a city or a building, paint,
raise / lower / flatten, reset a tile to the generated terrain, edit a cell.

Read `apps/.agent/app-builder/AGENT.md` first (server pattern, header, shared
helpers and CSS, section "World"), then `iso-game/.agent/AGENT.md`. Plan and
reasons: `MASTER-PLAN.md` in this folder.

## Run and check

```sh
deno run -A apps/game-world/serve.ts   # http://localhost:8089/game-world/
deno task start                        # main server, /game-world/ on SERVER_PORT
deno check apps/game-world/web/main.ts apps/game-world/web/worker.ts apps/game-world/web/engineWorker.ts apps/game-world/serve.ts
deno test -A apps/game-world/tests iso-game/map/tests libs/engine/world libs/engine/map
sh iso-game/.agent/check-border.sh
```

After a change, check in a browser (no console error):

- open a world: status shows the engine ready, terrain shows, citizens move;
- "Place city" then click: roads and buildings appear (cities are listed in the
  Cell panel and drawn with a centre marker);
- "Place building" with a pick in the building list, click: a building grows;
- "Reset to original" (brush 1 / 3 / 5): the tiles come back to the generated
  terrain, the "not synced" counter goes up;
- select a cell: the Cell panel shows height, colour, flags, items, building,
  entities; change the colour or height, the map redraws;
- "Sync to server": the counter goes to 0 and the status line says how many
  chunks were pushed (delete a test world afterwards:
  `DELETE /game-world/api/worlds/<name>`);
- Escape goes back to Select; layer toggles (Buildings, Cities, Entities,
  Changed tiles) work; switching world restarts the worker cleanly;
- `game-iso` still starts and auto-syncs (the default world).

## Files

| File | Role |
| --- | --- |
| `serve.ts` | Static routes + World API (`addWorldRoutes`) + `addAssetRoutes` (the asset picker of the Cell panel). Run alone, it also adds `mapRouter` (what "Sync to server" pushes to). The building list comes only from the main server (`deno task start`): an app never imports another app |
| `web/index.html` | Header (sync bar, status, engine status), left column (World, Loaded, Position, Map filters), map with the toolbar over it, right column (Config, Cell, Tile, Keys) |
| `web/main.ts`, `web/app.ts` | State, loading, world switching, layer toggles, map hooks, pointer handling for the tools, keyboard (Esc = Select) |
| `web/api.ts`, `web/types.ts` | `fetch` wrappers of the World API; types |
| `web/worker.ts` | The Map Generator's block worker (fallback map while the region loads) |
| `web/engineWorker.ts` | Entry of the engine worker: boots `iso-game/runtime/gameWorker.ts`; its URL carries `?world=<name>&autoSync=0` |
| `web/engine.ts` | `EngineClient`: one worker per open world, `start(world)` / `stop()`, `viewRegion`, `select`, `edit`, `reset`, `placeCity`, `syncNow`, `send` (any game message, with `pingId` answer), handlers `onReady / onRegion / onCell / onEntities / onSync / onTool / onState` |
| `web/tools.ts` | Pure: the toolbar's tools as data (select, city, building, reset, paint, raise, lower, flatten), brush sizes, and the messages each click sends (game tools: `setActiveTool` + `toolClick`; own actions: `placeCity`, `resetTiles`) |
| `web/render/topDown.ts` | Draws `regionTiles` (height shade, rgb, flags), building outlines + fill, city markers + names, entities (dots, interpolated between updates), the selection |
| `web/ui/toolbar.ts` | The tool buttons over the map, brush size, building picker (a `<select>`), colour input |
| `web/ui/cellPanel.ts` | The selected cell (`cellDetail`): colour, height, block / frise, items (list, remove, add with `libs/web/asset/assetPicker.ts`), building, entities, "changed from original", "Reset this cell" |
| `web/ui/syncBar.ts` | "N chunks not synced" + **Sync to server** button (disabled at 0), page-leave warning when N > 0 |
| `web/ui/sidebar.ts`, `web/ui/inspector.ts` | The World / Loaded sections; the Config and Tile sections |
| `tests/tools_test.ts`, `tests/world_app_test.ts` | Pure tool messages; the World API server side on real dbs |

## Data and API

Page to worker (only through `@iso-game/protocol/`): `viewInit {world,
autoSync}`, `viewStop`, `viewRegion {x0,y0,x1,y1}`, `viewSelect {x,y}`,
`editTile {x,y,color?,items?,z?,block?,frise?}`, `resetTiles {x,y,size}`,
`placeCity {x,y,seed?}`, `syncNow`, plus the game's own `setActiveTool`,
`toolClick`, `getBuildingConfigList`.

Worker to page: `worldReady {world, autoSync, pending}`, `regionTiles`
(packed arrays), `cellDetail`, `entities` (about 5 per second), `syncStatus
{pending, pushed?, failed?}`, `toolExecuted`.

- The worker URL is `engineWorker.ts?world=<name>&autoSync=0`. The query goes
  through `servicesOptionsFromSearch` into `createServices({ world, autoSync })`.
  One worker per open world.
- **Local save first.** Every edit goes through the game's tile actions and is
  saved at once in IndexedDB: `WEB_DB_NAME` for `default` (the game's own db),
  `<WEB_DB_NAME>__<world>` for any other world. Nothing is pushed to the server
  on its own (`autoSync` off, no interval, no push at start).
- **Sync to server** (`syncNow`) pushes the queued chunks to
  `/api/map/*` of the world's server db (`mapRouter`), then `syncStatus` says
  `pushed` / `failed`.
- The terrain config of a named world comes from its saved map files
  (`GET /game-world/api/worlds/:name`), not the game's default config.
- World API (`libs/server/world/worldFiles.ts`): unchanged, see the World
  section of the app-builder AGENT.md.

## How it works

- Layers: `apps/game-world/web` (page) -> protocol -> `iso-game` worker
  (`features/worldView/`) -> `libs/engine/world/` (pure helpers `view.ts`:
  region packing and reset rule; `topdown.ts`: tile to colour, shading).
- The page asks for the tiles on screen (plus a margin) when the view is at
  most 256 tiles wide, and redraws on `regionTiles`. While a region loads it
  shows the Map Generator's blocks (`web/worker.ts`).
- Entities (citizens) are ticked by the worker's `World.tick()` with no
  drawer; the page interpolates between `entities` events.
- A reset drops the tile's saved delta (back to the generated tile), removes
  its item boxes, and calls `markChunkReset` so the chunk is queued for sync.
- Switching world stops the worker (`viewStop`, terminate) and starts a new one.

## Known limits

- Cities are kept in the session's memory only (the worker's `World`): after a
  reload their markers and names are gone; their roads and buildings stay,
  because the tiles are saved.
- The "not synced" counter counts the current session only; a reload starts at
  0 even when chunks are still waiting in IndexedDB.
- The engine view works only when the screen is at most 256 tiles wide; zoom in
  to use the tools (the status line says so), zoomed out shows the generated map.
- A building's outline is its bounding box (the footprint rectangle), not the
  exact shape.
- No undo. Reset to original is the way back.
- The building picker is a plain `<select>`, without thumbnails.

## Rules

- All UI text in English. No `console.*` in `iso-game/` (use `log`).
- The page never imports the game except `@iso-game/protocol/`.
- Pure logic goes in `libs/engine/world/` with tests, never in the page.
- Never write a tile from the page: send `editTile` / a tool click.

# App builder: the tool apps of `apps/`

Rules to build or change a tool app (Asset Manager, Row Composer, Building Config...).
How a thing works is in the header comment of its file: read the file named here, not a copy.
Paths start at the repository root. `@iso-engine/` in an import is `libs/engine/`.
Who may import whom: `.agent/cleaner/SKILL-clean-structure.md`.

## Which app to copy

| For | Copy |
| --- | --- |
| A first simple app (list, view, inspector) | `apps/asset-manager/` |
| The header | `apps/generator-city/` |
| The side menus | `apps/asset-sheet-editor/` |
| An editor of one folder of configs | `apps/building-config/`, on the shared frame `libs/web/studio/` |
| A config made of several files, a worker | `apps/generator-map/` |

Not models: `apps/game-iso/`, `apps/game-iso2/`, `apps/other-tools/`.

An app's folder, mount and app-menu id are the same name, with a prefix for its kind:
`game-`, `asset-`, `generator-`. `building-config` and `home` are the exceptions.

## 1. Engine and interface

- **Engine**, `libs/engine/`: data model, config logic, generators. Pure TypeScript: no DOM, no `Deno.*`,
  no `fetch`, no oak. It never imports from `apps/`, `libs/web/`, `libs/server/` or `iso-game/`.
- **Interface**, `apps/<app>/`: routes, file reads, page, panels, canvas, browser storage.
- An app never imports another app. Code a second app needs goes to `libs/web/` (DOM), `libs/server/` (Deno)
  or `libs/engine/` (pure).
- Write a new pure function in the engine first, with its test, then call it from the app.
- Validation and formatting that need no file go in the engine; `configFiles.ts` keeps the routes and the files.
- An image the server makes from a config is drawn by engine code on a `Raster` (`libs/engine/raster/`), never a
  canvas. The browser preview and the engine render must give the same picture: change both together.
- Engine `types.ts` holds what the engine uses. Types only the app needs go in its `web/types.ts`, which
  re-exports the engine ones; app code imports `web/types.ts`.

## 2. Folder of an app

```
apps/<app>/
  serve.ts         mount, port, API routes
  configFiles.ts   the app's API: reads files, writes through the config store
  web/             index.html, styles.css, main.ts (entry), app.ts (state), api.ts, types.ts, ui/ (one file per panel)
  tests/           tests that need configFiles.ts or the real iso-config files
```

Functions in `ui/` read the state and call back into `app.ts`; they save nothing themselves.

## 3. Server

- `serve.ts` uses `defineWebApp` (`libs/server/webApp.ts`). API routes go in `routes`: they must come before
  the static route, which matches every path under the mount.
- There is no build step: each `.ts` is bundled on request. `<mount>/lib/*` serves `libs/web/*`.
- Mount the router in `webServer.ts`.
- A standalone port must be free: search `port:` in `apps/*/serve.ts`. 8082 to 8099 are taken; next: 8100.
- API URLs are under `<mount>/api/`. A `PUT` with `?new=1` answers 409 if the file exists.
- Reuse `libs/server/files.ts`; for an app that draws assets, `libs/server/asset/assetRoutes.ts`.
- Clean every path from the client with `cleanRel` (`libs/engine/core/path.ts`). Names match `ASSET_CONF_NAME`.
- Validate before writing; answer 400 with a message the page can show.
- Write JSON in a stable format (fixed key order, one item per line): saving an unchanged file gives the same bytes.
- Build absolute paths with `pathFrom(import.meta.url, ...)`, never `Deno.cwd()`.

### Config store and pipeline

All of `iso-config/` is one state, kept by the server: store and pipeline in `libs/server/config/`, domains in
`libs/engine/registry/domains.ts`, which config reads which in `libs/engine/registry/configGraph.ts`.

- **Never write or delete an iso-config file yourself**: go through `configStore`
  (`libs/server/config/index.ts`). Reading a file directly is fine.
- In a write route, pass `by: writerOf(ctx)` and catch with `answerStoreError` (`libs/server/config/http.ts`).
- An app only pushes its config, pulls the state and listens to events. It **never writes an output image**:
  the pipeline builds what changed, and what reads it, after each save.
- A domain has a handler, `libs/server/<domain>/configHandler.ts` (check and format), and, if files are made from
  its configs, builders in `libs/server/<domain>/builders.ts`. Both are listed in `libs/server/registry.ts`.
- A missing asset in a building is an issue of its build event, never a refused save.

## 4. Page

Use the `.shell` grid of `libs/web/css/base.css`; copy `apps/asset-manager/web/index.html`.

- **Header, one row**: `.brand` (title, one-line hint), `.params` (view settings only), `#status`. No file buttons.
- **App menu**: `mountAppNav("<app>")` (`libs/web/appNav.ts`) in `main.ts`. A new app gets an entry in `APP_LINKS`
  there; the home page follows. A new section also needs an entry in `SECTION_INFO` (`apps/home/web/main.ts`).
- **Help**: `mountHelpToggle("<app>")` (`libs/web/appShell.ts`), after the menu. Notes are `.help`, one short sentence
  under the setting they explain. Text that always shows is `.hint`. No other Help checkbox.
- **Config section**: always first in the right menu, `details.insp-sec.disclose.config-sec#secConfig`, open by
  default. In order: title and folder; picker; New, Duplicate, Rename, Delete; then Reload, Revert, Save all, Save,
  Force, Force all. Leave out what the app doesn't have. Save is `.primary` (Save all when there is no current item).
- **Side menu sections**, both columns: `details.insp-sec.disclose` with an `id` and an `.inspector-body`. Short
  nouns, never numbered. Call `rememberSections("<app>")`. No Expand all / Collapse all.
- **Trees**: every folder closed, except the one of the current item. Remember what the user opens.
- **Words**: English, sentence case, a verb on every button, no emoji.

## 5. Shared browser code: `libs/web/`

Look here before you write a helper. Add its test to `libs/tests/` or `libs/web/tests/`.

| File | For |
| --- | --- |
| `libs/web/dom.ts` | Elements, events, status line, local preferences, unsaved-changes warning |
| `libs/web/http.ts` | API calls and decoded images. No own `call()` helper in an `api.ts` |
| `libs/web/configClient.ts` | Config events, signed writes, builds |
| `libs/web/history.ts` | Undo / redo of a JSON value |
| `libs/web/icons.ts` | Icons: add new ones here, not in an app |
| `libs/web/fsAccess.ts` | Local folders, only for files the server doesn't own |
| `libs/web/idb.ts`, `libs/web/zip.ts` | IndexedDB key/value store; zip exports |
| `libs/web/asset/assetStack.ts` | Assets drawn as the game draws them: never a copy |
| `libs/web/asset/assetPicker.ts` | Any field that takes an asset label |
| `libs/web/asset/tileIso/` | The iso tile guide; its options are in `libs/engine/asset/tileIso/tileIsoConfig.ts` |
| `libs/web/map/navMap.ts` | Any page that shows the game's map, with its Position and Map filters panels |
| `libs/engine/core/num.ts`, `libs/engine/core/path.ts` | Typed numbers; paths, names, error text |

With the nav map, `web/worker.ts` only imports `libs/web/map/mapGenWorker.ts`; name any other worker differently.
No zoom buttons over the map or in its bar: they are in the Position panel.

## 6. CSS

- Colours and sizes come from the tokens of `libs/web/css/theme.css`. No hard-coded colour, no inline style.
- Components are in `libs/web/css/base.css`. An app's `styles.css` holds only its own components, its column widths
  (`--side-w`, `--insp-w`) and its density (`--control-h`, `--control-pad`, `--font-size`).
- No `.card` in a side menu: it is for boxes on a stage. Lists use `.folder` and `.menu-item`.
- A class that sets `display` overrides `hidden`: add `.thing[hidden] { display: none; }`.

## 7. Configs: `iso-config/`

- One folder per tool, with the app's name. Its constant goes in `libs/engine/config/paths.ts`, which stays
  browser-safe: no `Deno.*`, no imports.
- One file per logical group, named after it, with a `version` field. Paths in it are relative to a constant root.
- Code that reads files shared with the game is written once, in the engine, and used by both.
- The game reads the configs at start: reload it after a save.
- `iso-config/.pipeline/` is build state, git-ignored and safe to delete.

The asset pipeline, run by the server:

```
img/asset-gen/<dir>/<name>.png  -- Sheet Editor -->  <name>_fixed.png, same folder
img/asset-gen/<dir>/*.png       -- Row Composer -->  img/asset-opti/<dir>/<group>.png
img/asset-opti/<dir>/*.png      -- Asset Manager --> the game
```

### Rules of each tool

- **Sheet Editor**: sources are never `_fixed` files, already cut in 192×224 cells. It is the only place where a tile
  iso, a scale or a shift of a cell is set. Generated rows are read-only: edit their source row.
- **Row Composer**: a config never names a `_fixed` file; the server reads it in place of the source when it exists.
  A group holds one layout. Sheet scale and shift are set on the sheet, never on a group or a row. An animation group
  exports a folder of `anim-<n>.png`, not one sheet.
- **City**: the simulator (`libs/engine/generator/city/`) is shared with the game. Fields, checks and format come from
  its `conf.ts`. `default` cannot be deleted.
- **Map**: the generator (`libs/engine/generator/map/`) is the game's own, so `iso-config/generator-map/default/` changes
  the game. `iso-game/map/tests/generatorParity_test.ts` guards it: after a change made on purpose, dump
  `golden_tiles.json` again.
- **Buildings**: read `apps/building-config/README.md`. A graph draws nothing; another colour of a 3D kit is a set in
  `colors`, never another file; a 2D kit with `from` is written by the server, never by hand. Tile names are unique
  in a graph. A random pick is a hash of the seed, never `Math.random`.
- **World**: read `apps/game-world/.agent/AGENT.md`.

## 8. Behaviour

- Load everything at start, keep a saved copy of each config, show a dirty dot. Offer Save, Save all, Revert.
- Send writes with `configClient.sign(init)`. Listen with `configClient.onSettled`: read again what changed elsewhere;
  if the user has unsaved changes there, keep them and warn in the status line. On `resync`, read everything again.
- Save writes the config, nothing else. Show the pipeline's `build` and `error` events.
- Ctrl/Cmd+S saves the current item. Arrow keys move in the list unless `isTyping()`. Warn before leaving unsaved.
- Selection, filter, zoom: `localStorage`, one key per app, never in the config. Selected item: `location.hash`.
- Messages go to `#status` with `setStatusLine`; a validation problem also shows next to its field.
- A re-render must not lose focus or the cursor. Load big images lazily and cache them.

## 9. Tests

```sh
deno test -A --no-check --reporter=dot apps/<app>/tests   # plus the engine tests of what you changed
deno task check <app>                                     # type check
```

- Test the engine model and the server's checks and formats. One test loads the real `iso-config/<folder>/` files.
- A test that writes configs uses a `ConfigStore` on a temp folder, never the real `iso-config/`.
- A new relation or builder is tested in `libs/server/config/tests/pipeline_test.ts`.
- Write `window.addEventListener`, never a bare `addEventListener`: next to a worker its event types are wrong.
- Saving a server module restarts `deno task start` and its pipeline: check `git status img` afterwards.

## 10. Checklist for a new app

1. `apps/<app>/` (section 2) and its model in `libs/engine/`.
2. If it saves: the constant in `libs/engine/config/paths.ts`, the folder, the domain in
   `libs/engine/registry/domains.ts`, its handler listed in `libs/server/registry.ts`.
3. If it reads only some configs of a domain: a `READS` rule in `libs/engine/registry/configGraph.ts`.
4. If files are made from its configs: a builder in `libs/server/<domain>/builders.ts`.
5. The router in `webServer.ts`, the entry in `APP_LINKS`.
6. A new module folder in `libs/` or `iso-game/`: add it to `apps/home/web/docs/catalog.ts` (a test checks it).
7. Tests and type check (section 9).

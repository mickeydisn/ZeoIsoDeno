# App builder: apps web apps

How to build, or change, a tool app under `apps/` (Asset Manager, Row
Composer, Building Config Editor, ...). The apps share one server pattern, one
header with an app menu, one set of browser helpers, one CSS theme, and one
configuration root, `iso-config/`. Reuse these. Don't copy them into the app.

Reference apps, best one to copy first:

| App | Mount | Folder | Shows how to |
| --- | --- | --- | --- |
| Asset Manager | `/asset-manager/` | `apps/asset-manager/` | One JSON per group in `iso-config/asset-manager/`, a list / view / inspector layout, a pure model with tests (`@iso-engine/asset/manager/`) |
| Row Composer | `/asset-composer/` | `apps/asset-composer/` | Server configs only, Save writes the config and the server pipeline renders the changed PNG, left-column tabs, an inspector that follows what the stage shows (`@iso-engine/asset/composer/`) |
| Building Config Editor | `/generator-building/` | `apps/generator-building/` | A long side menu of `.insp-sec` sections next to a board, a generator with golden tests (`@iso-engine/generator/building/`) |
| Building Asset Editor | `/generator-building-asset/` | `apps/generator-building-asset/` | **The model for an app that edits part of another app's config**. Right menu in two scope tabs (Tile / Whole building), sticky on top; left list grouped by layout in folders (the drawing of the tiles of `generator-building`, the server keeps the rest). Assets drawn as the game does (`lib/web/assetStack.ts`), the asset picker (`lib/web/assetPicker.ts`), undo / redo (`lib/web/history.ts`), a link known both ways (`@iso-engine/generator/building/assets/`) |
| Sheet Editor | `/asset-sheet-editor/` | `apps/asset-sheet-editor/` | **The model for the side menus** (section 6). One config per folder, a stage drawn cell by cell, scope tabs (sheet / row / cell), Save writes the config and the server pipeline renders the `_fixed.png` (`@iso-engine/asset/sheet/`) |
| City Config Editor | `/generator-city/` | `apps/generator-city/` | **The model for the header** (section 4). A game generator ported to run on a square of the game's world in a web worker, drawn over the nav map (`lib/web/navMap.ts`), a replay of its steps, fields made from a spec shared with the game (`@iso-engine/generator/city/`) |
| Map Generator | `/generator-map/` | `apps/generator-map/` | A config **folder** of several files (one per step), a game generator ported with a golden test against the game, every intermediate layer shown on the endless map (`lib/web/worldView.ts`, `lib/web/mapGenPool.ts`), a worker that caches its first step (`@iso-engine/generator/map/`) |
| World | `/game-world/` | `apps/game-world/` | **The model for an app on the game's db, and the one that runs the game engine.** Saved worlds, one SQLite file each (`iso-game/map/persistence`); the Map Generator's endless map, plus the `iso-game` worker run headless per world as a top-down editor (place city / building, reset to original, cell panel, manual "Sync to server"). Notes: `apps/game-world/.agent/AGENT.md` (`@iso-engine/world/`) |

`apps/game-iso/` (the game page) and `apps/other-tools/` (older tools)
are older and don't follow this pattern. Don't use them as models.

**Naming.** An app's folder, its mount and its app-menu id are the same name,
with a prefix for its kind: `game-` (the game), `asset-` (the asset pipeline),
`generator-` (generator configs), `tools-` (other tools). `lib/` is the shared
code, not an app.

---

## 1. Engine and interface

Code is split in two:

- **Engine**, `@iso-engine/`: the data model, config logic and
  generators. Pure TypeScript: no DOM, no `Deno.*`, no `fetch`, no oak. It
  runs in the browser, in a web worker, on the server and in tests, and any
  app (or the game) can import it.
- **Interface**, `apps/<app>/`: the server (routes, file IO), the
  page, the panels, canvas rendering, browser storage.

```
libs/
  engine/
    core/              num.ts (clampNum, NumRange), path.ts (cleanRel, safeFileName, naturalCompare, errorText),
                       png.ts (isPng, pngHeaderSize)
    asset/
      fixedSheet.ts    <name>_fixed.png naming
      animFolder.ts    animation folders of img/asset-opti: <group lowercase>/anim-<n>.png naming
      composer/        Row Composer model: constants, types, layout, config, groups, summary,
                       export (export jobs, signatures, renderJob: a group's PNG as pixels) (+ tests/)
      manager/         Asset Manager model: model, types
      sheet/           Sheet Editor model: model (modifiers), types, pixels, rename (sheet names in the configs),
                       render (renderSheet: a sheet's <name>_fixed.png as pixels, the port of web/render.ts)
      tileIso/         The iso tile guide of the asset tools: tileIsoConfig.ts (THE config: geometry read from
                       the game, forms (box, wall corner, slope, roof corners, ...), presets, ranges, mask, fit
                       thresholds, colours), model (conf, file format),
                       shape (projection, forms, masks), fit (pixel stats, auto scale / shift),
                       derive (rows generated from a slope or a wall row) (+ tests/)
    generator/
      building/        types, config/ (model, normalize, graph checks, compose), generate/ (the solver) (+ tests/, golden/)
      city/            model (config edits, prepareConfig), sim/ (city simulator, preview terrain from map/)
      map/             types, conf (defaults, field specs, checks, format), generate (the game's terrain), layers, model,
                       paint (layer pixels, legend colours), view (block size, pixel sizes), items (asset index,
                       item rules, overlaps, mods) (+ tests/)
    world/             saved worlds: types, model (world_meta rows, saved tile data, chunk ranges) (+ tests/)
    config/            THE config state (section 3, "Config store and pipeline"): pipeline.ts (CONFIG_DOMAINS:
                       one entry per iso-config folder and the domains it reads), relations.ts (which config reads
                       which: ConfigGraph), bus.ts (ConfigBus, the change events), types.ts (ConfigEntry, ConfigChange,
                       RunReport, revs)
    raster/            raster.ts (Raster: pixels, nearest-neighbour draw, anti-aliased erase, canvas-like rounding),
                       png.ts (decodePng / encodePng): image work with no canvas, for the server's builders
  server/webApp.ts     shared server side of the apps (section 3)
  server/files.ts      exists, readPngSize, fail: helpers of every configFiles.ts
  server/config/       the config store and its pipeline (section 3): store.ts, domains.ts (each domain's check
                       and format), builders.ts (the images made from configs), pipeline.ts, routes.ts
                       (/api/config/*), http.ts (writerOf, answerStoreError), index.ts (configStore, configPipeline)
  web/                 shared browser UI helpers and CSS (sections 5, 6)
  tests/               tests of lib/web, lib/server/files.ts and @iso-engine/core
```

Rules:

- The engine never imports from an app folder, from `lib/web/`, from
  `lib/server/` or from the game (`iso-game/`); `@iso-engine/tests/
  no_game_imports_test.ts` checks it. It may import `@iso-engine/config/paths.ts`.
  The shared config modules live in the engine (e.g.
  `generator/city/conf.ts`, `asset/sheetConfig.ts`); the game imports them
  as `@iso-engine/...`.
- Group the engine by domain (`asset/`, `generator/`, later `map/`, `tile/`),
  one folder per domain, with its `types.ts` next to its code. A domain's
  pure tests go in its `tests/` folder.
- Code that needs a canvas, the DOM or the file system stays in the app
  (e.g. `asset-sheet-editor/web/render.ts`, `asset-composer/web/render/`,
  `asset-composer/web/io/`, every `configFiles.ts`). If part of it is pure
  (validation, formatting), move that part to the engine.
- An image the server must make from a config (a `_fixed.png`, an export) is
  drawn by pure engine code on a `Raster` (`@iso-engine/raster/`), never a
  canvas: `renderSheet`, `renderJob`. The browser's canvas preview and the
  engine render must give the same picture: change both together.
- Write a new pure function in the engine first, then call it from the app.
- **Types.** Engine `types.ts` holds what engine code uses. Types only an app
  needs (its API state, loaded images, the selection) go in the app's
  `web/types.ts`, which starts with `export * from "<engine types.ts>"`. App
  code (`web/`, `configFiles.ts`, tests) imports its own `web/types.ts`.

## 2. Folder layout of an app

```
apps/<app>/
  serve<App>.ts        router: API routes + mountWebApp; runs alone with `deno run`
  configFiles.ts       server side: the app's API; reads its iso-config files, writes them through the config store
  web/
    index.html         shell: header.top + the app's columns
    styles.css         this app's styles only (layout, its components)
    main.ts            browser entry: `new XxxApp().start(); mountAppNav("<app>");`
    app.ts             state, loading, saving, keyboard shortcuts
    api.ts             fetch() wrappers of the app's API
    types.ts           `export * from` the engine types + the app's own (API state, selection)
    ui/*.ts            one file per panel (list, view, inspector, ...)
  tests/               tests that need configFiles.ts, the app's io or real iso-config files
@iso-engine/<domain>/<app-model>/
  model.ts             pure functions on the data (no DOM): the code to test
  types.ts
  tests/model_test.ts
```

Keep the DOM out of the engine. Render functions in `ui/` read the state and
call back into `app.ts`. They don't save anything themselves.

An app is a push / pull machine on its configs: it pushes a config (Save), it
pulls the state (load, Reload), and it listens to the config events. It never
writes an output image itself: the server's config pipeline does (section 3).

## 3. Server side

### Router: `serve.ts`

```ts
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const MYAPP_MOUNT = "/my-app";
// API routes FIRST (`routes`), then the static routes of ./web.
const app = defineWebApp(import.meta.url, { mount: MYAPP_MOUNT, port: 8088, routes: addConfigRoutes });
export const myAppRouter = app.router;

if (import.meta.main) await app.serve();
```

`defineWebApp` calls `mountWebApp` (in `lib/server/webApp.ts`) serves:

- `<mount>/lib/*` from `libs/web/*`. This is how `index.html` loads
  `./lib/css/theme.css`.
- `<mount>/*` from `web/*`. A `.ts` file is bundled with esbuild **on each
  request**, so `./main.ts` arrives as one ES module with its imports, including
  `lib/web/*.ts`, `@iso-engine/**` and `@iso-engine/config/paths.ts`. There is no build
  step. A web worker is bundled the same way: `new Worker(new URL("./worker.ts",
  import.meta.url), { type: "module" })` (see `generator-city/web/simClient.ts`, whose worker is `simWorker.ts`:
  an app with the nav map keeps `web/worker.ts` for the map blocks).
- `<mount>` redirects to `<mount>/`, so relative URLs resolve.

Register API routes **before** `mountWebApp`: its static route matches every
path under the mount.

Then mount the router in `webServer.ts` (main server, `SERVER_PORT` = 8090,
started with `deno task start`, which uses `--watch`):

```ts
import { myAppRouter } from "./apps/my-app/serve.ts";
app.use(myAppRouter.routes());
app.use(myAppRouter.allowedMethods());
```

Standalone ports already taken: 8090 (main server), 8082 (asset-composer),
8083 (asset-manager), 8084 (generator-building), 8085 (asset-sheet-editor),
8086 (generator-city), 8087 (home), 8088 (generator-map), 8089 (game-world),
8090 (generator-building-asset), 8091 (game-world3d), 8095 (game-3d), 8092 (asset-voxel-env),
8093 (asset-voxel-building), 8094 (game-rules). The next free one is 8095.

### API: `configFiles.ts`

Conventions used by every app:

- Use `lib/server/files.ts` (`exists`, `readPngSize`, `fail`) and
  `cleanRel` from `@iso-engine/core/path.ts`. Don't copy them into the app.
- An app that draws assets adds `lib/server/assetRoutes.ts` to its router:
  `addAssetRoutes(router, "<mount>/api", configStore)` gives `GET <api>/assets`
  (the label index, `assetLabelIndex` of `@iso-engine/asset/assetLabel.ts`) and
  `GET <api>/image?path=<src>` (a sheet of img/asset-opti);
  `addAssetImageRoute` the image only. The page draws them with
  `lib/web/assetStack.ts` (section 5).
  Validation and formatting that need no file go in the engine (e.g.
  `prepareConfig` in `@iso-engine/generator/city/model.ts`, `summarize` in
  `@iso-engine/asset/composer/summary.ts`); `configFiles.ts` keeps the routes
  and the reads and writes.
- URLs are under `<mount>/api/...`: `GET /api/state` or `/api/configs`,
  `PUT /api/configs/:name` (`?new=1` returns 409 if the file exists),
  `DELETE /api/configs/:name`.
- File names match `^[A-Za-z0-9_-]{1,64}$` (`ASSET_CONF_NAME` in paths.ts).
- Clean every path from the client with `cleanRel()` (drops `..`, `.`,
  backslashes), so it cannot leave its root. Return 404 or 400 instead of
  touching anything outside the root.
- Validate on the server before writing, and answer 400 with a message the UI
  can show.
- Write JSON in a **stable, diff-friendly format**: known keys in a fixed
  order, one array item per line (see `formatAssetConf` in
  `libs/server/assetConfigFiles.ts`). Then saving an unchanged file
  rewrites the same bytes.
- Build absolute paths with `pathFrom(import.meta.url, "../../" + XXX_CONF_DIR)`.
  Don't use `Deno.cwd()`.
- **Never write or delete an iso-config file yourself**: go through the config
  store (next section). Reading a file directly is fine.

### Config store and pipeline: `lib/server/config/`, `@iso-engine/config/`

All the configs of `iso-config/` are one state, managed in one place. The
configs depend on each other, and the server keeps them in step:

```
asset-sheet-editor/<dir> --> asset-composer/<dir> --> asset-manager/<group> --> generator-map/<name>      --> generator-city/<name>
   (renders <name>_fixed.png)  (exports img/asset-opti)  (checked against its PNG)  generator-building/<name> -/
generator-animation/<name>   (reads nothing; its PNG exports into img/asset-gen start the chain above)
```

- **Domains** (`@iso-engine/config/pipeline.ts`, `CONFIG_DOMAINS`): one per
  iso-config folder, with its `dir`, its `label` and the domains it reads
  (`dependsOn`). A folder config (one folder of files per config, the Map
  Generator) lists its `parts`.
- **Relations** (`@iso-engine/config/relations.ts`, `READS`): which config
  reads which, config by config. A composer reads the Sheet Editor config of
  its source folder, an asset config the composer config that exports its
  sheet, a map the asset configs its items use, a building the ones its faces
  use. A domain with no rule reads every config of its `dependsOn`.
  `ConfigGraph` gives `upstream`, `downstream` and `impact` (a key and what
  reads it, in pipeline order).
- **Store** (`store.ts`, the instance is `configStore` in `index.ts`): `list`,
  `read`, `readAll`, `write(domain, name, value, { create, expect, by })`,
  `remove`. A write is checked and formatted by the domain's handler
  (`domains.ts`, which calls the app's own validate / format functions),
  written atomically (temp file + rename), and only when the bytes change.
  Each config has a `rev`; `expect` (HTTP `If-Match`) refuses a write over a
  newer one (409). A watcher on `iso-config/` reports hand edits too. Every
  change is a `ConfigChange` on `store.bus`.
- **Pipeline** (`pipeline.ts`, `builders.ts`): on each change, and on each
  new or changed PNG in `img/asset-gen`, it takes the impact of what changed
  and runs the builders in pipeline order: the Sheet Editor's renders the
  `_fixed.png`, the composer's exports the groups, the Asset Manager's checks
  rows and files. A config is looked at only if it is a root or something it
  reads changed in this run, so a view-only change stops there. A domain with
  no builder gets an `impact` event. Builds are kept by signature in
  `iso-config/.pipeline/builds.json` (git-ignored): an output is rendered again
  only when its inputs changed. At startup it checks every config
  (`check("startup")`) and catches up with what changed while it was off.
- **Buildings and assets, both ways** (`@iso-engine/generator/building/assets/`):
  a building reads the asset configs whose labels its tiles draw (`READS`
  uses `buildingLabels`; a building with a label found nowhere reads every
  asset config, so it is checked again when the label comes back).
  `usage.ts` is the index: `buildingAssetUses` (each use: label, building,
  tile, variant, asset), `assetUsage`, `assetConfigUsage`,
  `buildingAssetConfigs`. The builder of `generator-building` is a check
  (`kind: "check"`, `checkTileAssets` of `check.ts`): an unknown label, a
  variant with no asset, a weight 0 everywhere are `issues` of its `build`
  event, never a refused save. Renaming a label in the Asset Manager can
  rename it in the buildings too (`renameAssetLabel` of `rename.ts`,
  `POST /asset-manager/api/rename-label`).
- **HTTP** (`routes.ts`, mounted by `webServer.ts` and `serveStandalone`):
  `GET /api/config` (domains), `GET /api/config/:domain`,
  `GET|PUT|DELETE /api/config/:domain/:name` (`If-Match`, `?new=1`),
  `GET /api/config/events` (SSE of every `ConfigChange`),
  `GET /api/config/graph[/:domain/:name]`, `GET /api/config/usage` (every
  label and its uses), `GET /api/config/usage/:domain/:name` (an asset config:
  its labels and their uses; a building: the asset configs it reads and its
  unknown labels), `GET /api/config/pipeline` (last
  runs), `POST /api/config/build { key?, force? }` (build a config and what
  reads it, or check all; `force` renders every output again; answers with
  the `RunReport`s once done).
- **Events** (`ConfigChange.kind`): `put`, `delete` (a config changed:
  `source` store / disk / client), `build` (`files` written or removed,
  `issues`), `impact` (something it reads changed), `error`, `run` (a
  pipeline run starts / ends), `resync` (the browser lost the stream: read
  again). `by` is the page that made the change.

An app's routes keep their own URLs and answers, and call the store:

```ts
import { configStore } from "../lib/server/config/index.ts";
import { answerStoreError, writerOf } from "../lib/server/config/http.ts";

router.put("/my-app/api/configs/:name", async (ctx) => {
  try {
    const { entry, changed } = await configStore.write("my-app", ctx.params.name, await ctx.request.body.json(), {
      create: ctx.request.url.searchParams.has("new"),
      by: writerOf(ctx), // the page that saves: its own change is not echoed back to it
    });
    ctx.response.body = { saved: entry.name, changed, value: entry.value };
  } catch (error) {
    answerStoreError(ctx, error); // 400 invalid name or value / locked template, 404, 409 exists or changed since read
  }
});
```

## 4. The header and the app menu

Every app uses the same shell, the `.shell` grid from `base.css`. Every app
looks and works the same way, so a user who knows one app knows them all:

```html
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My App</title>
  <link rel="stylesheet" href="./lib/css/theme.css">
  <link rel="stylesheet" href="./lib/css/base.css">
  <link rel="stylesheet" href="./styles.css">
  <script type="module" src="./main.ts"></script>
</head>
<body>
<div class="shell">
  <header class="top">
    <div class="top-row">
      <div class="brand">
        <h1>My App</h1>
        <p>One line on what it edits and where it saves.</p>
        <!-- mountHelpToggle() adds the Help checkbox here, under the title -->
      </div>
      <div class="params">
        <label class="field inline">View <input id="viewScale" type="number" value="1"></label>
        <label class="check"><input type="checkbox" id="showGrid"> Grid</label>
      </div>
      <div class="status" id="status" role="status" aria-live="polite">Loading…</div>
    </div>
  </header>
  <div class="workspace">
    <aside class="sidebar">…</aside>
    <section class="main">…</section>
    <aside class="inspector">
      <details class="insp-sec disclose config-sec" id="secConfig" open>
        <summary><h2 id="configTitle">Config</h2><span class="hint">iso-config/my-app/</span></summary>
        <div class="inspector-body">
          <div class="config-pick"><select id="configSelect" aria-label="Current config"></select></div>
          <div class="btn-row">
            <button type="button" id="btnNew">New</button>
            <button type="button" id="btnDuplicate">Duplicate</button>
            <button type="button" id="btnRename">Rename</button>
            <button type="button" class="danger" id="btnDelete">Delete</button>
          </div>
          <div class="btn-row file-actions">
            <button type="button" id="btnReload">Reload</button>
            <button type="button" id="btnRevert" disabled>Revert</button>
            <button type="button" id="btnSaveAll" disabled>Save all</button>
            <button type="button" class="primary" id="btnSave" disabled>Save</button>
          </div>
        </div>
      </details>
      <details class="insp-sec disclose" id="secSomething" open>…</details>
    </aside>
  </div>
</div>
</body>
```

- **Header: one row.** The `.brand` (app menu button, title `h1`, a one-line
  hint `p`, and under them the **Help** checkbox), then `.params` (the app's
  own view settings: zoom, grid, guides; no file buttons), then the `#status`
  line. No buttons that act on files in the header.
- **Help.** In `main.ts`, call `mountHelpToggle("<app id>")` from
  `lib/web/appShell.ts` after `mountAppNav`. It puts the Help checkbox under
  the title, remembers it per app and sets `show-help` on `<body>`. Write the
  notes as `<p class="help">…</p>` (or any element with class `help`) under the
  setting they explain: one short sentence on what it does and its effect.
  They show only while Help is on. Text that must always show stays `.hint`.
  Never put a Help checkbox anywhere else.
- **Config section: always first in the right menu.** `details.insp-sec.disclose.config-sec#secConfig`,
  open by default, foldable, scrolling with the menu like every section, holds what is edited and
  every file action, in this order: title (what the item is: "City config",
  "Sheet", "Look", "World") and its folder as `.hint`; the picker (a `select`
  when the list is short, or `.config-name` with the current name when the left
  menu is a long list to browse, with search and filters); the item buttons
  **New · Duplicate · Rename · Delete** (`.danger`); then the file buttons
  **Reload · Revert · Save all · Save · Force · Force all** (`.file-actions`),
  leaving out those the app doesn't have. Save (current item, Ctrl+S) is the
  `.primary` one; when an app has no single current item, Save all is. An app
  without a right menu gets one, for this section.
- **Side menu sections, both columns.** `details.insp-sec.disclose` with an
  `id` (or `data-sec`), `<summary><h2>Title</h2><span class="hint">…</span></summary>`
  and an `.inspector-body`. Titles are short nouns, sentence case, **never
  numbered**. Call `rememberSections("<app id>")` (`lib/web/appShell.ts`):
  each section keeps its open state across reloads. **No Expand all /
  Collapse all buttons.**
- **Trees in a side menu** (folders of items: the Asset Manager sheets, the
  Sheet Editor files, building groups): every folder is **closed by default**;
  only the folder holding the current item opens, so it shows. What the user
  opens or closes is remembered.
- **Words.** English everywhere (labels, buttons, help notes, status and error messages built in TS), sentence case, a verb on every button ("Add layer", not
  "Layer +"), no emoji, no inline styles, colours from the tokens only.
- **App menu.** In `main.ts`, call `mountAppNav("<app id>")` from
  `lib/web/appNav.ts`. It puts a grid button before the title. The button opens
  a floating list of every app, with the current app highlighted. The list
  closes on Escape, on a click outside it, and when a link is followed. The
  HTML needs nothing extra. The menu needs a `header.top .brand` in the page.
- **Adding an app to the menu.** Add an entry to `APP_LINKS` in `appNav.ts`,
  with `id`, `name`, `path`, `hint` and `section` (one of `APP_SECTIONS`:
  "Game", "Asset", "2D Asset Creator", "3D Asset Creator", "Game Engine Config",
  "Building", "Other"). The `id`
  is the app's folder name, the value passed to `mountAppNav`. When an app
  runs standalone on another port, `appHref()` points the other links to the
  main server.
- **Home page** (`apps/home/`, served at `/` and `/home/`): a card per
  `APP_LINKS` entry, by section, with keys 1..n to open them. A new app in
  `APP_LINKS` shows up there too. A new section needs an entry in
  `SECTION_INFO` of `home/web/main.ts`. The menu's first link is `HOME_LINK`.
- **Module docs** (`/home/docs.html`): the feature list of `libs/` and
  `iso-game/`, written in `apps/home/web/docs/catalog.ts`, plus every file
  with its header comment and exports, read from the code
  (`GET /home/api/modules`, `apps/home/moduleIndex.ts`). A new module folder
  goes into the catalog: `apps/home/tests/catalog_test.ts` fails otherwise.

## 5. Shared browser code: `libs/web/`

Import these with relative paths (`../../../libs/web/dom.ts` from `web/`,
`../../../lib/web/dom.ts` from `web/ui/`).

| File | Use it for |
| --- | --- |
| `dom.ts` | `h(tag, props, ...children)` builds elements (`class`, `dataset`, `attrs`, `style`; other props are set as properties). `byId<T>(id)` throws if the element is missing. `esc()` escapes for innerHTML. `delegate(root, type, {selector: handler})` binds one listener that survives re-renders. `data/dataNum/dataPair` read `data-*`. `isTyping()` tells keyboard shortcuts to back off while an input has focus. `writeIdle(input, v)` sets an input's value unless it has focus. `setStatusLine(el, msg, "error"?)`. `downloadBlob/downloadText`. `readLocal(key)` / `writeLocal(key, value)`: the app's preferences in localStorage (never throws). `warnBeforeUnload(() => dirty)`. `rememberFolders(root)`: which `details[data-folder]` of a side menu the user opened or closed, across re-renders. |
| `http.ts` | The API client side of every app: `fetchJson<T>(url, init?)` throws the server's `{ error }` message (else the HTTP status); `jsonBody(method, body)` builds a JSON request; `okOrThrow(res)` for non-JSON answers (blobs, text). `BitmapCache`: decoded images by URL, loaded once. Don't write a `call()` / `answer()` helper in an app's `api.ts`. |
| `configClient.ts` | **The browser side of the config store** (`configClient`, one per page). `on(filter, fn, { others })` / `onSettled(...)` (once per burst of changes) hear the `ConfigChange` events; a filter is `{ domain, name, affecting }`, where `affecting: "<domain>"` is that domain and everything upstream; `others: true` skips the page's own writes. `list`, `get`, `put`, `remove` on `/api/config`. `build(key?, { force })` asks the pipeline to build and returns its reports (`describeReports` sums them up). `headers` / `sign(init)` add `X-Config-Client` to a write made through the app's own API, so the change is known as the page's. |
| `appNav.ts` | The header's app menu (section 4). |
| `appShell.ts` | `mountHelpToggle(app)` (the Help checkbox under the title) and `rememberSections(app)` (side menu sections keep their open state), section 4. |
| `assetStack.ts` | **Assets drawn as the game draws them**, never a copy: `isoPoint` / `tileDiamond` (the game's projection), `itemSprites` (map items) and `stackSprites(assets, r)` (a tile's stack turned by `r`, `rotated()` of the building engine) give `Sprite`s, `paintOrder` sorts them like the game's sprite queue, `AssetImages` cuts and colours the cells (`sufix` through `@iso-engine/asset/sufix.ts`, the game's filter), `drawSprites`, `spriteAt` (click on drawn pixels), `drawStackThumb`. Labels and sheets come from `lib/server/assetRoutes.ts` (section 3). |
| `assetPicker.ts` | **The asset picker** (a floating panel, `css/assetPicker.css`): every label of the Asset Manager, search, groups, recent, thumbnails; `open(anchor, { current, onPick })`. Use it wherever a field takes an asset label. |
| `history.ts` | `JsonHistory`: undo / redo of a JSON value (`push(before, label, coalesce?)`, `seal()` ends a run of slider edits, `undo`, `redo`, `canUndo`, `clear` on load). |
| `fsAccess.ts` | Local folder access (Chromium File System Access, with an `<input webkitdirectory>` read-only fallback). `pickDirectory`, `getDir`, `listFiles`, `readTextFile`, `writeFile`, and re-exports the path helpers of `@iso-engine/core/path.ts`. Use it only when the app works on a folder the server doesn't own. Otherwise go through the API. |
| `idb.ts` | `createKvStore(db)`: IndexedDB key/value store, e.g. to remember a folder handle. For simple UI preferences (selection, zoom, filter), `localStorage` under one key per app is enough. |
| `zip.ts` | `zipStore(entries)`: an uncompressed zip Blob, for exports. |
| `tileIso/` | **The iso tile guide** of the Row Composer and the Sheet Editor: `tileIsoDraw.ts` draws the game's tile (blue) and a row's form (red) over a cell, erases the mask (`applyTileIsoMask`, exported) and measures a cell (`cellPixelStats`); `tileIsoPanel.ts` gives the two right-menu sections of the Sheet Editor, "Tile iso set" (guides shown, form preset, its details folded by default, mask, form for every row) and "Tile iso apply" (auto fit); `tileIsoGuides.ts` is the "Show: Tile / Form" checks (both apps). The app owns the conf (one per row) and implements the panel's hooks (`ui/tileIsoSection.ts`); the Row Composer only shows the forms (view only). Every option is in `@iso-engine/asset/tileIso/tileIsoConfig.ts`. |
| `icons.ts` | Inline SVG icons that use `currentColor` (`gripIcon`; `animIcon`, the film strip that marks an animation group or folder in a menu). Add new icons here, not in an app. |
| `navMap.ts` | **The nav map**: what an app that shows the game's map uses, never a copy. `new NavMap(navMapParts(), prefs.filters, hooks, { position, extras, onFilter })` is a `BlockMap` (below) with its Position panel (`mapPosition.ts`), its Map filters panel (`mapFilters.ts`) and the + / − keys. The page has `<canvas id="map">` in a `.map-wrap`, and in the left side menu, after the app's map config, the sections `#mapPosition` ("Position") and `#mapFilters` ("Map filters"); no zoom buttons over the map. The app draws its own things over the map in the `draw` hook (the City Config Editor's city) or paints them in the blocks (`paint`: the World's saved tiles). Used by the Map Generator, the World and the City Config Editor. |
| `blockMap.ts` | **The endless map** under `navMap.ts`, of the Map Generator, the World and the City Config Editor: one component, so both look and behave the same. Blocks generated by `mapGenPool.ts` nearest the centre first, painted with `paintLayer`, drawn on a `WorldView`, with the shared filters (`MapFilters` in `@iso-engine/generator/map/view.ts`: shade, tile grid, chunks, items, height lines, smooth, steep), the pinned and hover tiles, the pixel size (`setView`, `setPixel`, `zoom`, `bindZoomButtons`), `sampleAt`, `loadInfo`. `setConf(conf, fresh)` generates every block again. The app plugs in through hooks: `layer`, its data per block (`newData`, `dataKey`, `onBlock`), its levels (`levels`), its paint (`paintKey`, `paintStats`, `paint`) and overlays (`draw`), a loaded `area`. Use it through `navMap.ts`. |
| `mapFilters.ts` | **The Map filters panel** of `navMap.ts`: `mountMapFilters(root, filters, { extras, onChange })` in a side menu section (`<div class="inspector-body filters" id="mapFilters">`). `extras` are the app's own toggles (the World's Saved, Frise, Block, Custom items; the City Config Editor's Roads, Buildings, Frise, Graph, Power). Styles in `css/mapView.css`. |
| `mapPosition.ts` | **The Position panel** of `navMap.ts` (`NavMap` mounts it: pass its options as `position`): `mountMapPosition(root, map, { fields, buttons, hint, onField, onAction })` in the left side menu, above the Map filters (`<div class="inspector-body" id="mapPosition">`). The centre (x, y), the pixel size, the − 1:1 + zoom buttons and Centre 0, 0; the app adds its own fields (`data-p`), buttons (`data-act`) and hint line. `NavMap` calls its `sync()` when the view changes (`map.position.sync()` after a change of the app's own fields). Never put the zoom buttons in the map bar. Styles in `css/mapView.css` (`.map-pos`, `.map-zoom`). |
| `worldView.ts` | The canvas under `blockMap.ts`: world tiles, drag to pan, wheel / − + to zoom (`onZoom`), `onPick`, `onHover`, `onMove`; the app draws everything in `draw(ctx, t)` with the `WorldTransform` (`sx/sy`, `wx/wy`, `ppt`). Pair it with `mapGenPool.ts` and `@iso-engine/generator/map/view.ts` (`BLOCK`, `PIXEL_STEPS`, `nextPixel`) and `paint.ts` (`paintLayer`). |
| `mapGenPool.ts`, `mapGenWorker.ts` | A pool of web workers that generate map blocks nearest the centre first (pull model: `next()` / `done()`). The app's `web/worker.ts` is one line, `import "../../../libs/web/mapGenWorker.ts"`: the pool opens `./worker.ts` next to the bundled `main.ts`. |

Pure helpers shared with the engine live in `@iso-engine/`, not here:

| File | Use it for |
| --- | --- |
| `@iso-engine/core/num.ts` | `clampNum(value, {min,max,step?}, fallback)`, `typedNum`, `round2`, for every number typed by the user. |
| `@iso-engine/core/path.ts` | `cleanRel`, `safeFileName`, `naturalCompare`, `errorText`. |
| `@iso-engine/asset/fixedSheet.ts` | `fixedName`, `isFixedName`, `originalName`, `sourceSheets`: the `<name>_fixed.png` of img/asset-gen, read in place of `<name>.png` (browser and server). |

Before you write a helper in an app, check whether one of these does the job.
If the helper is generic and a second app could use it, put it in `lib/web`
(needs the DOM) or `@iso-engine/core` (pure), and add a test to
`lib/tests/core_test.ts`.

## 6. Shared CSS: `lib/web/css/`

`theme.css` holds the **design tokens** only (dark olive surfaces, amber accent):

- Surfaces: `--bg`, `--surface`, `--surface-2`, `--line`, `--hover`.
- Text: `--text`, `--muted`.
- States: `--accent`, `--accent-ink`, `--danger`, `--warn`, `--ok`, `--info`.
- Type and sizes: `--sans`, `--mono`, `--font-size`, `--radius`, `--radius-sm`,
  `--gap`, `--control-h`, `--control-pad`.

An app may override `--control-h`, `--control-pad` or `--font-size` in its own
`:root` to change density. Don't hard-code colours in an app: use the tokens.

`base.css` holds the components:

| Class | What |
| --- | --- |
| `.shell`, `.top`, `.top-row`, `.brand` (+ `.help-toggle`), `.params`, `.status` (+ `.error`, `.warn`), `.field.inline`, `.help` | Page grid, header and help notes (section 4) |
| `.config-sec`, `.config-pick`, `.config-name`, `.file-actions` | The Config section, first in the right menu (section 4) |
| `.workspace`, `.sidebar`, `.main`, `.inspector`, `.stage-h` | The three columns under the header (stacked under 1100px). Widths: `--side-w`, `--insp-w` on `.workspace` |
| `.insp-sec` + `.inspector-body` (`.flush`), `.btn-row`, `dl.stats` | **Side menu sections, left and right** (below) |
| `.app-nav*`, `.app-link*` | App menu (from `appNav.ts`) |
| `button` / `.btn`, `.primary`, `.danger`, `.danger.solid`, `.ico` | Buttons; every `<button>` is already styled |
| `.field` (label above its control), `.field-row`, `.check` (checkbox and text) | Form controls |
| `.panel-h` (panel title row), `.sec` (small section title) | Panels |
| `.tabs` (a `role="tablist"` of `role="tab"` buttons, the selected one `aria-selected="true"`) | Tabs over a column; the app shows and hides the panels with `hidden` (the Row Composer's Groups / Sources) |
| `.disclose` (a `<details>` with a turning triangle), `.card` + `.card-b` | Disclosure and card sections |
| `.list-tools`, `.folder` (+ `.is-current`), `.folder-items`, `.menu-item` (+ `.is-active`, `.is-drop`, `.name`), `.badge` (`.used`, `.partial`, `.empty`, `.unused`), `.dirty-dot` | Side menu of folders and items: the Asset Manager sheet list and the Row Composer group menu. Reuse it for any left-column list |
| `.hint`, `.mono`, `.count`, `.empty`, `.accent`, `.is-drop`, `.is-dragging`, `.checker` (transparent-pixel backdrop) | Helpers |

**Side menus (the Sheet Editor model).** Both columns, `.sidebar` and
`.inspector`, are made of the same sections, flush, separated by a line:

```html
<details class="insp-sec disclose" open>
  <summary><h2>Modifiers</h2><span class="hint">right-aligned note</span></summary>
  <div class="inspector-body">
    <div class="field-row"><label class="field">X <input type="number"></label></div>
    <div class="btn-row"><button type="button">Apply</button></div>
  </div>
</details>
```

A left column that is a list starts with `.panel-h`, then `.list-tools` and the
`.folder` / `.menu-item` list (Sheet Editor, Asset Manager). Don't use `.card`
in a side menu: `.card` is for boxes on a stage or board (the Building editor's
layer graph and result).

App `styles.css` holds only the app's own components and, if needed, the
column widths (`.workspace { --side-w: 300px; --insp-w: 360px; }`). Don't copy
the workspace, section, status or stage-h rules into an app.

Components with their own file, linked by the pages that use them:
`css/mapView.css` (the nav map, section 5), `css/assetPicker.css` (the asset
picker).

**Gotcha:** a class that sets `display` overrides the `hidden` attribute. When
you hide such elements with `hidden`, add `.thing[hidden] { display: none; }`.

## 7. Configuration: `iso-config/`

```
iso-config/
  Constant.ts     app constants (paths, port, URLs, sheet geometry)
  asset-manager/       one JSON per asset group (one PNG sheet), read by the game, edited by asset-manager
  asset-composer/      Row Composer configs: one per folder of img/asset-gen (<dir>.json),
                       plus any other working folder (e.g. 2026-base.json)
  asset-sheet-editor/  Sheet Editor configs: one per folder of img/asset-gen (<dir>.json)
  generator-animation/ Animation Variants: one variant per file (<name>.json)
  generator-building/  building configs: the layout (generator-building app) and the drawing of
                       each tile (generator-building-asset app), one file per building
  generator-city/      City Config Editor: one CityPathParam per city style (<name>.json)
  generator-map/       Map Generator: one folder per map style (<name>/world.json, noise.json,
                       relief.json, biomes.json, items.json); default/ holds the game's values
  .pipeline/           the config pipeline's build state (git-ignored, section 3)
```

The asset pipeline across the three tools, run by the server's config
pipeline (section 3) after each save, never by the app:

```
img/asset-gen/<dir>/<name>.png --Sheet Editor (iso-config/asset-sheet-editor/<dir>.json)--> img/asset-gen/<dir>/<name>_fixed.png
img/asset-gen/<dir>/*.png  --Row Composer (iso-config/asset-composer/<dir>.json)-->  img/asset-opti/<dir>/<group>.png
img/asset-opti/<dir>/*.png --Asset Manager (iso-config/asset-manager/<group>.json)-->  the game
```

Each composer group exports to one sheet with the same name; an animation
group (anim layout) exports a folder instead, one PNG per animation:
`Perso-Move` -> `img/asset-opti/<dir>/perso-move/anim-1.png`, `anim-2.png`...
(`@iso-engine/asset/animFolder.ts`). Each app links
to the other: the composer's Group section has an "Asset Manager" link, and
the Asset Manager's Source section has a "Row Composer" link. Deep links:
`/asset-composer/#<config>/<group>` and `/asset-manager/#<dir>/<sheet>.png`
(`#<dir>/<folder>` for an animation folder).

**Animation folders.** The Asset Manager lists a folder whose PNGs are all
`anim-<n>.png` as one item (`SheetInfo.files`), marked with `animIcon`. Its
config is a folder group: `src` is the folder, each image names its `file`
(`{"file":"anim-1.png","label":"perso-move_001"}`), cut from row 0 of that
file (`assetImageSrc`, `assetImageRow` in `@iso-engine/asset/sheetConfig.ts`; the game
loads one PNG per file). In the manager model, the slot of `anim-<k+1>.png`
starts at row `k × span`, so the slot views work as for a sheet.

### Sheet Editor

- **Sources.** The PNGs of `img/asset-gen/<dir>/`, never the `*_fixed.png`
  ones. They are already cut in 192×224 cells (the Sheet Editor does not cut).
- **Modifiers** (`@iso-engine/asset/sheet/model.ts`): shift X/Y, scale, flip H, mirror one half
  onto the other, colours (hue, saturation, contrast, light). They apply at
  three scopes, the tabs of the Modifiers section: the whole sheet, the
  selected row, the selected cell. A cell is drawn once with the sum of the
  three (`effectiveMods`): shifts and colours add, scales multiply, flips
  toggle, the closest mirror wins; the Modifiers section shows that sum for
  the selected cell. Render order of a cell (`web/render.ts`): shift and
  scale around the centre, flip, colours, mirror; nothing leaves its cell.
- **Rebalance on save** (`rebalanceSheetMods`): each changed sheet is
  rewritten so every cell looks the same, but the sheet holds what most of
  its cells share (median), each row what its cells share beyond the sheet,
  each cell only the rest (shifts by difference, scales by ratio at 4
  decimals, flips by parity, a mirror only when all share it). Cell values
  stay near 0: all cells shifted by 1 become a sheet shift of 1.
- **Config** `iso-config/asset-sheet-editor/<dir>.json`: `{ version, dir, sheets: { "<name>.png":
  { sheet, rows: { "<row>": … }, cells: { "<row>:<col>": … } } } }`, only the keys
  that differ from the defaults, one modifier per line (`formatConfig`).
  Every PNG of the folder has an entry, modified or not. Each load (`GET
  /api/state`, so also Reload) creates the missing configs and adds the new
  PNGs of img/asset-gen (`syncConfig`); entries whose PNG is gone are kept
  and reported in the status line.
- **Save** (current folder, Ctrl+S) rebalances the changed sheets and writes
  the config, nothing else. The server's pipeline renders `<name>_fixed.png`
  of each sheet whose source or modifiers changed (`renderSheet` in
  `@iso-engine/asset/sheet/render.ts`), or deletes it when the sheet has no
  modifier left, then exports the composer configs that read the folder. The
  page hears the `build` / `error` events of its folder (status line, files
  read again). **Force** saves, then asks the pipeline to render every
  `_fixed.png` of the folder again (`POST /api/config/build`, `force`). A
  config changed elsewhere is read again, unless the folder has unsaved
  changes (then the status line warns).
- **Sheet section** (first of the right menu): the sheet's name, what is
  modified, the output, Clear modifiers, the Row Composer link. **Rename**
  (`POST /api/rename/:dir`, `renameSheet` in `configFiles.ts`, names in
  `@iso-engine/asset/sheet/rename.ts`) moves `<name>.png` and `<name>_fixed.png`,
  and renames the sheet in `<dir>.json` and in every Row Composer config
  reading `img/asset-gen/<dir>` (`sheets` keys, rows' `file`). Group names
  are the export names (`img/asset-opti/<dir>/<group>.png`, Asset Manager
  `src`): kept. Nothing moves if a name is taken (a PNG, or a config entry
  whose PNG is gone). Unsaved changes of the folder are saved first.
- **Tile iso set / Tile iso apply** (right menu, after Modifiers): the only
  place a tile iso is set. Set: the guides shown, the form of the selected
  cell's row (`sheets[<png>].tiles["<row>"]`, only when not a cube; a preset,
  its details folded by default), its mask, and "Give this form to every
  row". Apply: the auto fit, which writes the Cell modifiers. A column's direction
  is the game's default / 8axes one (NE NW SW SE, then N W S E). A mask is
  part of `<name>_fixed.png`; Clear modifiers keeps the tiles. A sloped form
  (slope, roof corners, pyramid: `SLOPED_KINDS`) has a Start (`b`, levels):
  straight walls up to it, then the slope rises H; Z still lifts the whole
  form. Removed forms
  (half cube, low wall, ramp, pillar, cylinder, vault, tunnel) still read, as
  cube / wall (`LEGACY_KINDS`, `LEGACY_PRESETS` in `tileIsoConfig.ts`).
- **Generated rows** (Tile iso set, "Generate rows"), built from a row's own
  cells (`@iso-engine/asset/tileIso/derive.ts`):
  - a slope row with W = D: its outer and inner roof corners, the slope turned
    k and k + 1, cut on the cell's centre line (even turns, exact) or face by
    face from the geometry (odd turns);
  - a wall row (a box thinner along W than D, as the Wall preset): its wall
    corner (the wall turned k and k + 1 where they stand, the nearer wall in
    front where it has a pixel).
  A missing turn is the mirror of another cell. Stored in
  `sheets[<png>].derive["<row>"]` (kinds of the row's family only), drawn
  under the source rows (by source row, then in DERIVE_KINDS order) in the
  stage and in `<name>_fixed.png`, masked with their own form. Read-only:
  clicking one selects its source row. The Row Composer sees them as more
  rows of the sheet, with their own tile iso (`listSources` tiles). A sheet
  read from its _fixed file (onlyFixed) leaves them out of its height; the
  pipeline writes its source `<name>.png` from the `_fixed` file without them.
- **Tile geometry.** The guide is where the game draws a cell
  (`@iso-engine/asset/placement.ts`, used by the game's `drawAsset.ts`): the
  tile's bottom vertex at (96, 216) of the 192×224 cell, 128×64, one item
  level 78 px. `@iso-engine/asset/tileIso/tests` checks it against the game's
  projector.
- **Row Composer link.** In `img/asset-gen`, the composer lists `<name>.png`
  once and reads `<name>_fixed.png` in its place when it exists
  (`@iso-engine/asset/fixedSheet.ts`, used by `asset-composer/configFiles.ts`). Configs
  never name a `_fixed` file. The Sources tab marks such files "fixed".

### Row Composer

- **Layouts.** Each sheet has a layout, the Asset Manager's `imgType`
  (`default`, `8axes`, `perso`; labels in `ASSET_IMG_TYPES` of
  `asset/sheetConfig.ts`). A composer row is one asset of that layout
  (`@iso-engine/asset/composer/layout.ts`, built on the game's `assetImageCells`). A
  new sheet takes the layout the Asset Manager gives its export, else one
  guessed from its width. A group holds one layout (`_NOT_USED_` takes any).
- **Left column, two tabs.**
  - Groups: the configs and their groups. A click shows the group on the
    stage. A folder of img/asset-gen with no config gets a "+ <dir>" button
    at the bottom of this tab.
  - Sources: the folders of img/asset-gen and their PNG files. A click on a
    file opens its folder's config and shows all the file's rows on the stage,
    each with the group it goes to.
- **Right column** (`ui/inspector.ts`) follows what the stage shows:
  - a group: the Group section (name, layout for all its sheets, export file,
    delete);
  - a file: the Sheet section (its layout, the groups its rows go to, and
    the sheet's scale and shift). Scale and shift are set here only, never on
    a group.
  - a row (click its grip or a cell): the Row section, with its link to the
    Sheet Editor. Nothing is moved or scaled here: no cell modifier. Cell
    params kept by older configs still render; the Row section lists them
    and clears them.
- **Header.** Reload, Save, Force and Force all on the title row; View on the second row.
- **Tile iso** (right menu, after Group): view only. Show the game's
  tile and the rows' forms; the selected row's form comes from the Sheet
  Editor (`GET api/sources` carries each folder's `tiles`, by file and 224px
  row), else its layout's default (a cube, or a perso box for the perso /
  anim layouts). Masks are already in the `_fixed.png`.
- **Groups menu**: an animation group (anim layout) has the animation icon.
- **Save** writes the config, nothing else, then waits for the pipeline's
  report (`configClient.build`) and shows it. The pipeline renders again only
  the PNG whose rows, sheets or params changed (`exportSignatures` /
  `renderJob` in `@iso-engine/asset/composer/export.ts`; `io/exporter.ts`
  keeps the canvas render of the debug API). An animation group is one job
  per animation (`<folder>/anim-<n>.png`); the animations it no longer has are
  deleted (only `anim-<n>.png` inside the output folder); other PNG that are
  no longer exported stay. **Force** renders every PNG of the config again,
  **Force all** of every config (`force` builds, on the server). View
  settings (zoom, shown group, guides) save quietly on their own and render
  nothing. Opening another config with unsaved changes asks to save first.
  When the config or its source sheets change elsewhere (a Sheet Editor save
  rebuilt them), the page reads them again unless it has unsaved changes.

### City Config Editor

- **Config** `iso-config/generator-city/<name>.json`: the game's `CityPathParam`
  plus `version` and `description`, all in
  `@iso-engine/generator/city/conf.ts`, which also holds the field spec
  (`CITY_SECTIONS`: label, kind, range, hint, `unused`), `checkCityConf` and
  `formatCityConf`; the app's inspector, its server and the tests all use
  them. `default.json` (the game's defaults) cannot be deleted.
- **Simulator** (`@iso-engine/generator/city/sim/`): a port of `City`, `GraphTileNode`, `NodeMap`
  and `PathFactory` on the shared map (`@iso-engine/map`, sync off: `MapCityWorld` in
  `city/mapWorld.ts` gives the algorithm tiles and `MapActions`; the editor's buildings are
  `previewBuildings`, the game's come from its building generator). Same logic and sort
  order as the game; `tests/city_test.ts` checks the pathfinder against the
  game's version. When the game's city code changes, port the change here.
- Each road or building is a recorded step with the tiles it changed
  (`Journal`); the replay rebuilds any step from the terrain (`FrameCache`).
  Runs in `web/simWorker.ts` (latest request wins, `simClient.ts`).
- **Map**: the nav map (`lib/web/navMap.ts`), the same as the Map Generator's
  and the World's. Left column: Map config (the map config of
  `iso-config/generator-map/`, the city area's size and building tiles),
  Position, Map filters (with the city's Roads, Buildings, Frise, Graph,
  Power), City configs, Result, Variations. The city is drawn over the map
  (`ui/stage.ts`, the map's `draw` hook).
- **City area**: the square of the world the city grows in, centred on its
  start; a click on the map moves it there. Its terrain is made by the Map
  Generator's engine through the shared map (`BoundedSource` over `GeneratorSource`;
  `regionArrays` in `sim/run.ts` reads it as arrays): the game's levels, water and colours.
  `GET /api/state` also returns the map configs (`readMapConfigs` of
  `libs/server/map/mapConfigs.ts`). `TestSource` (lakes and rocks, in
  `@iso-engine/map/source.ts`) is for the pathfinder tests only.
- The map config, city area, view, filters, layers and replay speed are browser preferences
  (`localStorage` "tools-city"), not part of the config.

### Map Generator

- **Config** `iso-config/generator-map/<name>/`: one file per step of the
  terrain, types in `@iso-engine/generator/map/types.ts`:
  `world` (seed, frequency scale, zoom, grain, water and mountain levels,
  chunks, smoothing), `noise` (octaves, big noise and fold of each noise
  layer), `relief` (peaks, level curve, breaks/levels and the band segments
  of each relief type), `biomes` (saturation, special biomes, 8×8 climate
  matrix, biome list with colour expressions of `lvl` and `flore`), `items`
  (flora rules). `conf.ts` holds the game's defaults (read from
  `@iso-engine/generator/map/defaults/`), the field specs, the checks and the format;
  `default/` cannot be deleted and is written from the defaults when missing.
  Save sends every file and the server rewrites only the changed ones.
- **Generator** (`generate.ts`): the game's terrain, driven by the config. The
  game uses it too (since Phase 9): `iso-game/map/factory/mapGenerator.ts`
  runs it for each chunk and loads `iso-config/generator-map/default` at start,
  so a change saved in `default/` shows in the game after a reload. The old
  game generator is gone; `iso-game/map/tests/` checks the default config
  against `golden_tiles.json`, values dumped from it. Change the defaults on
  purpose → dump the fixture again.
- A region keeps every intermediate field (`MapRegion`); `layers.ts` lists
  the layers by step (Noise, Relief, Biomes, Items, Map) that the app shows.
  `web/worker.ts` keeps the noise step (`NoiseCache`): edits of relief,
  biomes or items skip it.
- **Items tab**: an item's asset must exist in the Asset Manager (`GET
  /api/state` also returns `iso-config/asset-manager` configs; `GET /api/image`
  serves their sheets). Items show as their NE picture, filtered by the game's
  `colorVariation` (`ui/assetThumbs.ts`); the selected one is edited below,
  its asset picked from the Asset Manager's groups. `mod` is a power of 2, 1 to
  256. The Placement graph (`ui/itemGraph.ts`): X level byte (all, ocean,
  plain, mountain), Y flore hash 0–255 (`Y % mod == eq`), overlaps in red
  (`overlaps` in `items.ts`).
- **Map**: the nav map (`lib/web/navMap.ts`), the same as the World's and
  the City Config Editor's, loading only the preview area; its Position
  section (plus the app's Map size and move pad) and Map filters section are
  in the left column.
  The map bar keeps the layer title.
- The preview area (origin, size, tiles per sample), shown layer, filters and
  pinned tile are browser preferences (`localStorage` "generator-map").

### World

- **A world** is a terrain (a map config of `iso-config/generator-map`) plus the
  tiles the game saved (`map_deltas`: one row per changed tile, by chunk).
  One SQLite file per world, opened with the game's `mapServerDatabase`
  (`libs/server/world/serverDatabase.ts`). `default` is the game's
  own db (`SERVER_DB_PATH`, `data/map_data.db`): listed first, never deleted,
  drawn with `generator-map/default/` read live. A new world is
  `WORLD_DB_DIR/<name>.db` (`data/world_data/`, in `@iso-engine/world/const.ts`).
- **Table `world_meta`** (key / value, in every db): `mapConfig`, `mapFiles`
  (a copy of the config's files made with the world, so later edits of the
  config do not change it), `description`, `createdAt`
  (`metaFromRows` / `metaToRows` in `@iso-engine/world/model.ts`).
- **Map**: the nav map (`lib/web/navMap.ts`), the same as the Map
  Generator's and the City Config Editor's, with its Position and Map filters
  sections in the left column (the World adds its Saved area button and its
  own filters, and its own drawing through the hooks). At one sample per
  tile each block reads its saved tiles (`GET api/worlds/:name/deltas`, only
  when one of its chunks is in the db); a saved colour replaces the generated
  one. Only the final map layer is shown. The Saved overlay draws the border
  of each saved chunk (a filled square when too small), never single tiles.
  Frise / Block tint the saved tiles with `isFrise` (blue) / `isBlock` (red)
  at alpha .4; Custom items puts a dot on saved tiles whose items are not the
  generated one (`customItemKeys`); Height draws height lines every N levels
  (N set by the user; a gray line with a lighter gray one on its left, so it
  looks engraved; every 5th line darker). Height + Smooth: the levels are
  blurred and the lines drawn as curves (marching squares, a Path2D
  cached per block) instead of one tile per step. Without Smooth, once a
  sample is 6 CSS px or more the lines follow the tile borders instead of
  filling whole tiles. Drawn lines: 2 px gray + 2 px lighter on its left, 4 px
  at most (`CONTOUR_PX`). Frise, Block and Custom items
  read saved tiles, so they only show at one sample per tile; Height shows at
  every zoom.
- Steep: on the border of two neighbour tiles whose levels differ by more
  than N per tile (N set by the user, default 2), a 2 px red line with a 1 px
  black line above it (3 px at most); painted into the tiles when zoomed out.
- Left column: New world, Worlds, World, Loaded, Filters (the shared ones, then
  Saved, Frise, Block, Custom items). The map bar keeps only the zoom. Right column: Position, Tile.
- The view of each world (centre, pixel size, selected tile) and the filters
  are browser preferences (`localStorage` "game-world").
- **The engine runs here too** (`web/engineWorker.ts`, `web/engine.ts`): the
  `iso-game` worker, headless, one per open world (`?world=<name>&autoSync=0`).
  Edits are saved in the browser (IndexedDB `<WEB_DB_NAME>__<world>`) and pushed
  only by the "Sync to server" button. `serve.ts` adds `addAssetRoutes` (asset
  picker of the Cell panel); run alone it also adds `mapRouter` (the map API of
  the sync). The building list the engine places comes only from the main
  server (an app never imports another app). Details:
  `apps/game-world/.agent/AGENT.md`.

### Building configs (Building Config Editor, Building Asset Editor)

- **One file per building** `iso-config/generator-building/<name>.json`, types in
  `@iso-engine/generator/building/types.ts`, written by `formatBuildingConfig`
  (`config/format.ts`: fixed key order, one asset per line). Two apps share it:
  the Building Config Editor writes the layout (faces, links, phases, weights)
  and the server keeps the stored drawing (`keepDrawings`); the Building Asset
  Editor writes the drawing (`variants`, `pick`, `empty`, `rgb`, `rgbT`) and
  the server keeps the stored layout (`applyDrawings`). Both send `If-Match`.
- **Tile names** are unique in a file: `T<n>` for the tiles, `S<n>` for the
  start tiles (`nameTiles` of `config/normalize.ts`); links and the usage index
  name a tile by them.
- **What a tile draws**: `variants`, each a stack of assets drawn together;
  each cell rolls one variant by `weight` (0: kept, never rolled). `pick:
  "building"` rolls once per building for the tile type (every wall alike);
  no `pick` is `"cell"`. No variant: nothing drawn. The roll is a hash of the
  placement's seed, the cell and the tile name (`assets/pick.ts`), never
  `Math.random`: the same seed gives the same building in the game and the editors.

```json
"name": "T10",
"pick": "building",
"variants": [
  {
    "weight": 3,
    "name": "low",
    "assets": [
      { "key": "fence_corner", "keyR": 0, "h": 0, "sufix": "#H14_S50_C150_B115" }
    ]
  }
]
```

  An asset: `key` (an Asset Manager label), `keyR` (its picture at r0: 0 NE,
  1 NW, 2 SW, 3 SE; each turn of the tile takes the next one, the sheet's
  column order, so the asset turns with the faces: `rotated()` in
  `place.ts`, tested in `place_test.ts`), `h` (height in levels: the item's
  `lvl`), `sufix` (`#H_S_C_B`, the game's colour filter,
  `@iso-engine/asset/sufix.ts`), `off` (`{ x, y }` in tiles at r0, turned
  with the tile). In the Building Asset Editor's Tile tab, a selected asset
  shows its four pictures on each turn: a click on the one that fits sets `keyR`.
- **Names**: `<layout>_<look>`. The same layout with another letter means other
  assets or colours. Sizes (`sizes`) and layer colours (`layerTint`) belong to
  the look (the asset editor saves them). The how-to for people is
  `apps/generator-building-asset/README.md`. Don't write configs from a script:
  use the editor's + New look / New layout…, Whole building → Layers (colour, storeys − / +:
  `layerStorey` in `assets/model.ts`) and Check (`assets/health.ts`: each size,
  20 seeds, warns when the first grow phase's layer is missing). From the
  shell: `deno task building:check [name...]`.
- Deep links: `/generator-building/#<name>` opens that file;
  `/generator-building-asset/#<name>/<tile>[/<variant>]` that tile. Each app
  links to the other (the tile row's "Edit assets", the Edit layout ↗ button),
  and the Asset Manager's "Used by" links to the second.

### Voxel Building

- **3D drawing of the buildings**, `apps/asset-voxel-building/` (port 8093), engine `@iso-engine/asset/voxelBuilding/`.
  Story: `apps/.agent/app-builder/STORY-voxel-building.md`.
- **Configs** `iso-config/asset-voxel-building/`: `kits/<kit>.json` (domain `asset-voxel-kit`: a recipe, archetype
  house | fence | corridor | yard, palette, params) and `looks/<look>.json` (domain `asset-voxel-building`: the kit of each
  layer of a building, storeys, variants, overrides, and `palette`: colours over the kit's, per layer or tile; a list of
  colours = one per building, picked by its seed / `scheme`). `iso-config/generator-building/` is READ ONLY here.
- **Themes**: `tools/themes.ts` writes the kits `house|fence|corridor|yard_<theme>` (timber, stone, tech, colony,
  frontier) and a look per recipe building (`<layout>_a|b|c` of `iso-config/generator-building-recipe/catalogue.json`).
- **For game-world3d**: `buildingFaces(look, building, kits, { seed, envModels, scheme })` (`voxelBuilding/building.ts`,
  pure) gives a whole building as coloured faces.
- **Builder**: a look's save renders `img/asset-gen/voxel-building/vb_<look>.png` (one row per tile, variant, level
  slice); the composer and Asset Manager configs come from `tools/exports.ts`; `tools/looks.ts` makes a look per building.
- **App**: Looks and Kits on the left, the whole building in 3D (three.js, `EnvOrbitView`) over the tiles with their 4
  directions in the centre, the look / tile / kit inspector on the right. Deep link `#<look>[/<tile>]`.

### `@iso-engine/config/paths.ts`

This is the single place for values that more than one part of the project
needs: `SERVER_PORT`, `CONF_DIR`, `ASSET_CONF_DIR`, `BUILDING_CONF_DIR`,
`COMPOSER_CONF_DIR`, `SHEET_EDITOR_CONF_DIR`, `CITY_CONF_DIR`, `MAP_CONF_DIR` (and the file
versions `SHEET_EDITOR_CONF_VERSION`, `CITY_CONF_VERSION`, `MAP_CONF_VERSION`), `ASSET_DIRECTORY_PATH` (`img/asset-opti`),
`ASSET_GEN_DIRECTORY_PATH` (`img/asset-gen`, the composer's sources),
`ASSET_FIXED_SUFFIX` (`_fixed`),
`ASSET_CONFIG_URL`, `ASSET_CONF_NAME`, `ASSET_CONF_VERSION`, the cell size
`ASSET_CELL_W/H` (192×224), and the direction layouts `ASSET_DIRS_*`.

- It must stay **browser-safe**: no `Deno.*` and no imports. The game's web
  worker, the browser apps and the server all import it.
- A new config folder gets a constant here (`MYAPP_CONF_DIR = \`${CONF_DIR}/my-app\``). The folder has the app's name.
  Use the constant on the server and in the app.
- Paths are relative to the repository root, which is also the web root of
  `webServer.ts`.

### Config files

- **One file per logical group**, not one big file. Saving then touches one
  file and git diffs stay small. The file name is the group name, so renaming
  the group renames the file (the asset-manager writes the new file, then
  deletes the old one).
- Put a `version` field in each file, plus any paths it holds, relative to a
  constant root (e.g. an asset `src` is relative to `ASSET_DIRECTORY_PATH`).
- Code that reads files shared with the game keeps its pure types in the
  engine. Example: `@iso-engine/asset/sheetConfig.ts` holds the types,
  `assetImageCells()` (how a sheet is cut) and `fetchAssetConfig()`.
  `libs/server/assetConfigFiles.ts` is the server side (read, validate, format,
  `GET /api/asset-config`). The asset-manager imports these same functions, so
  the tool and the game can't disagree.
- The game reads asset configs once, at start. After a save in a tool, reload
  the game.
- `iso-config/.pipeline/` is the pipeline's build state, not a config: git-ignored,
  safe to delete (the next start checks the outputs again by date and pixels,
  and keeps the ones that match).

## 8. App behaviour conventions

These are the behaviours users rely on in the existing apps:

- Load everything at start (`GET /api/state`), keep a saved copy of each
  config, and compare against it to show a dirty dot. Offer **Save** (current),
  **Save all**, and **Revert**.
- Send every write with `configClient.headers` (or `configClient.sign(init)`),
  and listen with `configClient.onSettled({ domain or affecting: "<app>" }, ..., { others: true })`:
  when a config this app shows (or reads) changed elsewhere, read it again;
  when the user has unsaved changes there, keep them and warn in the status
  line instead. A `resync` change means: read everything again.
- Save means "write the config". Anything made from it (images, checks) is
  the pipeline's job: show its `build` / `error` events, don't redo the work
  in the browser.
- **Ctrl/Cmd+S** saves the current item. Arrow keys move through the list when
  `isTyping()` is false. Warn on `beforeunload` while changes are unsaved.
- Remember the selection, filter and zoom in `localStorage` (one key per app).
  Deep-link the selected item in `location.hash`.
- Report everything in the `#status` line with `setStatusLine`. Show
  validation problems next to the field, and repeat the server's 400 message.
- Re-rendering must not lose focus or the cursor. Restore focus by element id,
  or update in place.
- Draw big images lazily (IntersectionObserver) and cache decoded bitmaps.

## 9. Tests and checks

```sh
deno test -A apps/<app>/tests libs   # lib covers lib/tests, @iso-engine/**/tests and lib/server/config/tests
deno check apps/<app>/web/main.ts apps/<app>/serve<App>.ts
# before you finish, check every app, the engine and the tests together:
deno check apps/*/web/main.ts apps/*/serve*.ts apps/*/web/worker.ts \
  libs apps/*/tests webServer.ts
deno run -A apps/<app>/serve<App>.ts     # standalone, then open http://localhost:<port>/<mount>/
```

- Listen on `window.addEventListener(...)` or `document.addEventListener(...)`,
  never a bare `addEventListener(...)`: when `deno check` also checks a web
  worker (`/// <reference lib="webworker" />`, e.g. generator-city), bare calls
  get the worker's `Event` type and `event.key` stops type-checking.
- Test the engine model (pure, in `@iso-engine/<domain>/.../tests/`) and the
  server's validate and format functions.
- Test a new relation or builder in `lib/server/config/tests/pipeline_test.ts`:
  a sandbox repository (temp dir, its own `ConfigStore`), a change, then the
  `build` / `impact` events in order. A test that writes configs uses a
  `ConfigStore` on a temp root, never the real `iso-config/`.
- Editing a server module restarts the main server (`--watch`), which runs
  the pipeline's startup check on the real repository: check `git status img`
  afterwards, only stale outputs should change.
- Add one test that loads the real `iso-config/<folder>/*.json` files and checks
  that they still validate (see `asset-manager/tests/model_test.ts`).
- Then open the app in a browser on the main server (`deno task start`,
  http://localhost:8090/<mount>/) and use the app menu to check that the other
  apps still open.

## 10. Checklist for a new app

1. Create `apps/<app>/` following section 2, and its engine part in
   `@iso-engine/<domain>/` (section 1). Copy `index.html` and `main.ts` from
   `asset-manager/web/` and rename.
2. Add a config folder constant to `@iso-engine/config/paths.ts` if the app saves files.
   Create the folder.
3. Register the config folder in the config store: an id in
   `CONFIG_DOMAIN_IDS` and its entry in `CONFIG_DOMAINS` (`dependsOn`: the
   domains it reads), its handler in `lib/server/config/domains.ts` (check
   and stable format, seeds, locked names), and a `READS` rule in
   `relations.ts` if it reads only some configs of those domains. If the app
   makes files from its config, add a `Builder` in `builders.ts` (pure engine
   render on a `Raster`), not a browser export.
4. Write `configFiles.ts` (API; writes through `configStore`) and `serve<App>.ts`.
5. Mount the router in `webServer.ts`.
6. Add the app to `APP_LINKS` in `lib/web/appNav.ts`, and call
   `mountAppNav("<id>")` in `main.ts`.
7. In the page, sign writes and listen with `configClient` (section 8).
8. Use `theme.css` and `base.css` classes, with only layout in `styles.css`.
9. Write tests and run section 9.

# App builder: IsoGameAddon web apps

How to build, or change, a tool app under `IsoGameAddon/` (Asset Manager, Row
Composer, Building Config Editor, ...). The apps share one server pattern, one
header with an app menu, one set of browser helpers, one CSS theme, and one
configuration root, `IsoConf/`. Reuse these. Don't copy them into the app.

Reference apps, best one to copy first:

| App | Mount | Folder | Shows how to |
| --- | --- | --- | --- |
| Asset Manager | `/asset-manager/` | `IsoGameAddon/asset-manager/` | One JSON per group in `IsoConf/assets/`, a list / view / inspector layout, a pure model with tests |
| Row Composer | `/asset-composer/` | `IsoGameAddon/asset-composer/` | Server configs only, Save renders only the changed PNG, left-column tabs, an inspector that follows what the stage shows |
| Building Config Editor | `/generator-building/` | `IsoGameAddon/generator-building/` | A side menu made of `details.card` sections, a generator with golden tests |
| Sheet Editor | `/asset-sheet-editor/` | `IsoGameAddon/asset-sheet-editor/` | One config per folder, a stage drawn cell by cell, scope tabs (sheet / row / cell), Save renders only the changed PNG |
| City Config Editor | `/generator-city/` | `IsoGameAddon/generator-city/` | A game generator ported to run on a preview map in a web worker, a replay of its steps, fields made from a spec shared with the game |

`IsoGameAddon/game-iso/` (the game page) and `IsoGameAddon/tools-old/` (older tools)
are older and don't follow this pattern. Don't use them as models.

**Naming.** An app's folder, its mount and its app-menu id are the same name,
with a prefix for its kind: `game-` (the game), `asset-` (the asset pipeline),
`generator-` (generator configs), `tools-` (other tools). `lib/` is the shared
code, not an app.

---

## 1. Folder layout of an app

```
IsoGameAddon/<app>/
  serve<App>.ts        router: API routes + mountWebApp; runs alone with `deno run`
  configFiles.ts       server side: read, validate, write the app's IsoConf files
  web/
    index.html         shell: header.top + the app's columns
    styles.css         this app's styles only (layout, its components)
    main.ts            browser entry: `new XxxApp().start(); mountAppNav("<app>");`
    app.ts             state, loading, saving, keyboard shortcuts
    model.ts           pure functions on the data (no DOM): the code to test
    api.ts             fetch() wrappers of the app's API
    types.ts
    ui/*.ts            one file per panel (list, view, inspector, ...)
  tests/
    model_test.ts      deno test
```

Keep the DOM out of `model.ts`. Render functions in `ui/` read the state and
call back into `app.ts`. They don't save anything themselves.

## 2. Server side

### Router: `serve<App>.ts`

```ts
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../lib/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const MYAPP_MOUNT = "/my-app";
export const myAppRouter = new Router();
addConfigRoutes(myAppRouter);                 // API routes FIRST
mountWebApp(myAppRouter, { mount: MYAPP_MOUNT, webDir: pathFrom(import.meta.url, "./web") });

if (import.meta.main) {
  await serveStandalone(myAppRouter, Number(Deno.env.get("PORT") ?? 8084), MYAPP_MOUNT);
}
```

`mountWebApp` (in `lib/server/webApp.ts`) serves:

- `<mount>/lib/*` from `IsoGameAddon/lib/web/*`. This is how `index.html` loads
  `./lib/css/theme.css`.
- `<mount>/*` from `web/*`. A `.ts` file is bundled with esbuild **on each
  request**, so `./main.ts` arrives as one ES module with its imports, including
  `lib/web/*.ts` and `IsoConf/Constant.ts`. There is no build step.
- `<mount>` redirects to `<mount>/`, so relative URLs resolve.

Register API routes **before** `mountWebApp`: its static route matches every
path under the mount.

Then mount the router in `webServer.ts` (main server, `SERVER_PORT` = 8081,
started with `deno task start`, which uses `--watch`):

```ts
import { myAppRouter } from "./IsoGameAddon/my-app/serveMyApp.ts";
app.use(myAppRouter.routes());
app.use(myAppRouter.allowedMethods());
```

Standalone ports already taken: 8081 (main server), 8082 (asset-composer),
8083 (asset-manager), 8085 (asset-sheet-editor), 8086 (generator-city), 8087 (home).

### API: `configFiles.ts`

Conventions used by the asset-manager and the composer:

- URLs are under `<mount>/api/...`: `GET /api/state` or `/api/configs`,
  `PUT /api/configs/:name` (`?new=1` returns 409 if the file exists),
  `DELETE /api/configs/:name`.
- File names match `^[A-Za-z0-9_-]{1,64}$` (`ASSET_CONF_NAME` in Constant.ts).
- Clean every path from the client with `cleanRel()` (drops `..`, `.`,
  backslashes), so it cannot leave its root. Return 404 or 400 instead of
  touching anything outside the root.
- Validate on the server before writing, and answer 400 with a message the UI
  can show.
- Write JSON in a **stable, diff-friendly format**: known keys in a fixed
  order, one array item per line (see `formatAssetConf` in
  `IsoGame/mapIso/asset/assetConfigFiles.ts`). Then saving an unchanged file
  rewrites the same bytes.
- Build absolute paths with `pathFrom(import.meta.url, "../../" + XXX_CONF_DIR)`.
  Don't use `Deno.cwd()`.

## 3. The header and the app menu

Every app uses the same header, the `.shell` grid from `base.css`:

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
      </div>
      <div class="actions">
        <label class="field">View <input id="viewScale" type="number" value="1"></label>
        <button type="button" id="btnReload">Reload</button>
        <button type="button" class="primary" id="btnSaveAll" disabled>Save all</button>
      </div>
    </div>
    <div class="top-row">
      <div class="status" id="status" role="status" aria-live="polite">Loading…</div>
    </div>
  </header>
  <div class="workspace"> <aside class="sidebar">…</aside> <main>…</main> <aside class="inspector">…</aside> </div>
</div>
</body>
```

- `.brand` holds the title (`h1`) and a one-line hint (`p`). `margin-right: auto`
  pushes `.actions` to the right. Use a second `.top-row` for paths, zoom and the
  status line.
- At most one `.primary` button per group of actions: the main action.
- **App menu.** In `main.ts`, call `mountAppNav("<app id>")` from
  `lib/web/appNav.ts`. It puts a grid button before the title. The button opens
  a floating list of every app, with the current app highlighted. The list
  closes on Escape, on a click outside it, and when a link is followed. The
  HTML needs nothing extra. The menu needs a `header.top .brand` in the page.
- **Adding an app to the menu.** Add an entry to `APP_LINKS` in `appNav.ts`,
  with `id`, `name`, `path`, `hint` and `section` (one of `APP_SECTIONS`:
  "Game", "Assets", "Generators", "Old tools", the folder prefixes). The `id`
  is the app's folder name, the value passed to `mountAppNav`. When an app
  runs standalone on another port, `appHref()` points the other links to the
  main server.
- **Home page** (`IsoGameAddon/home/`, served at `/` and `/home/`): a card per
  `APP_LINKS` entry, by section, with keys 1..n to open them. A new app in
  `APP_LINKS` shows up there too. A new section needs an entry in
  `SECTION_INFO` of `home/web/main.ts`. The menu's first link is `HOME_LINK`.

## 4. Shared browser code: `IsoGameAddon/lib/web/`

Import these with relative paths (`../../lib/web/dom.ts` from `web/`,
`../../../lib/web/dom.ts` from `web/ui/`).

| File | Use it for |
| --- | --- |
| `dom.ts` | `h(tag, props, ...children)` builds elements (`class`, `dataset`, `attrs`, `style`; other props are set as properties). `byId<T>(id)` throws if the element is missing. `esc()` escapes for innerHTML. `delegate(root, type, {selector: handler})` binds one listener that survives re-renders. `data/dataNum/dataPair` read `data-*`. `isTyping()` tells keyboard shortcuts to back off while an input has focus. `writeIdle(input, v)` sets an input's value unless it has focus. `setStatusLine(el, msg, "error"?)`. `downloadBlob/downloadText`. |
| `appNav.ts` | The header's app menu (section 3). |
| `num.ts` | `clampNum(value, {min,max,step?}, fallback)`, `typedNum`, `round2`, for every number typed by the user. |
| `fsAccess.ts` | Local folder access (Chromium File System Access, with an `<input webkitdirectory>` read-only fallback). `pickDirectory`, `getDir`, `listFiles`, `readTextFile`, `writeFile`, `cleanRel`, `safeFileName`, `naturalCompare`, `errorText`. Use it only when the app works on a folder the server doesn't own. Otherwise go through the API. |
| `idb.ts` | `createKvStore(db)`: IndexedDB key/value store, e.g. to remember a folder handle. For simple UI preferences (selection, zoom, filter), `localStorage` under one key per app is enough. |
| `zip.ts` | `zipStore(entries)`: an uncompressed zip Blob, for exports. |
| `fixedSheet.ts` | `fixedName`, `isFixedName`, `originalName`, `sourceSheets`: the `<name>_fixed.png` of img/asset-gen, read in place of `<name>.png` (pure: browser and server). |
| `icons.ts` | Inline SVG icons that use `currentColor` (`gripIcon`). Add new icons here, not in an app. |

Before you write a helper in an app, check whether one of these does the job.
If the helper is generic and a second app could use it, put it in `lib/web`
and add a test to `lib/tests/core_test.ts`.

## 5. Shared CSS: `lib/web/css/`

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
| `.shell`, `.top`, `.top-row`, `.brand`, `.actions` | Page grid and header |
| `.app-nav*`, `.app-link*` | App menu (from `appNav.ts`) |
| `button` / `.btn`, `.primary`, `.danger`, `.danger.solid`, `.ico` | Buttons; every `<button>` is already styled |
| `.field` (label above its control), `.field-row`, `.check` (checkbox and text) | Form controls |
| `.panel-h` (panel title row), `.sec` (small section title) | Panels |
| `.tabs` (a `role="tablist"` of `role="tab"` buttons, the selected one `aria-selected="true"`) | Tabs over a column; the app shows and hides the panels with `hidden` (the Row Composer's Groups / Sources) |
| `.disclose` (a `<details>` with a turning triangle), `.card` + `.card-b` | Disclosure and card sections |
| `.list-tools`, `.folder` (+ `.is-current`), `.folder-items`, `.menu-item` (+ `.is-active`, `.is-drop`, `.name`), `.badge` (`.used`, `.partial`, `.empty`, `.unused`), `.dirty-dot` | Side menu of folders and items: the Asset Manager sheet list and the Row Composer group menu. Reuse it for any left-column list |
| `.hint`, `.mono`, `.count`, `.empty`, `.accent`, `.is-drop`, `.is-dragging`, `.checker` (transparent-pixel backdrop) | Helpers |

App `styles.css` holds only the app's layout (in the asset-manager and the
composer, `.workspace` is a 3-column grid of `.sidebar | main | .inspector`,
collapsing to one column on narrow screens) and its own components. The
`.status` line (with `.status.error`) is still defined in each app's
`styles.css`; copy it from `asset-manager/web/styles.css` (moving it to
`base.css` would be a good cleanup).

**Gotcha:** a class that sets `display` overrides the `hidden` attribute. When
you hide such elements with `hidden`, add `.thing[hidden] { display: none; }`.

## 6. Configuration: `IsoConf/`

```
IsoConf/
  Constant.ts     app constants (paths, port, URLs, sheet geometry)
  assets/         one JSON per asset group (one PNG sheet), read by the game, edited by asset-manager
  buildings/      building generator configs (generator-building app)
  composer/       Row Composer configs: one per folder of img/asset-gen (<dir>.json),
                  plus any other working folder (e.g. 2026-base.json)
  sheet-editor/   Sheet Editor configs: one per folder of img/asset-gen (<dir>.json)
  cities/         City Config Editor: one CityPathParam per city style (<name>.json)
```

The asset pipeline across the three tools:

```
img/asset-gen/<dir>/<name>.png --Sheet Editor (IsoConf/sheet-editor/<dir>.json)--> img/asset-gen/<dir>/<name>_fixed.png
img/asset-gen/<dir>/*.png  --Row Composer (IsoConf/composer/<dir>.json)-->  img/asset-opti/<dir>/<group>.png
img/asset-opti/<dir>/*.png --Asset Manager (IsoConf/assets/<group>.json)-->  the game
```

Each composer group exports to one sheet with the same name. Each app links
to the other: the composer's Group section has an "Asset Manager" link, and
the Asset Manager's Source section has a "Row Composer" link. Deep links:
`/asset-composer/#<config>/<group>` and `/asset-manager/#<dir>/<sheet>.png`.

### Sheet Editor

- **Sources.** The PNGs of `img/asset-gen/<dir>/`, never the `*_fixed.png`
  ones. They are already cut in 192×224 cells (the Sheet Editor does not cut).
- **Modifiers** (`web/model.ts`): shift X/Y, scale, flip H, mirror one half
  onto the other, colours (hue, saturation, contrast, light). They apply at
  three scopes, the tabs of the Modifiers section: the whole sheet, the
  selected row, the selected cell. A cell gets sheet, then row, then cell:
  shifts and colours add, scales multiply, flips toggle, the closest mirror
  wins. Render order of a cell (`web/render.ts`): shift and scale around the
  centre, flip, colours, mirror; nothing leaves its cell.
- **Config** `IsoConf/sheet-editor/<dir>.json`: `{ version, dir, sheets: { "<name>.png":
  { sheet, rows: { "<row>": … }, cells: { "<row>:<col>": … } } } }`, only the keys
  that differ from the defaults, one modifier per line (`formatConfig`).
  Every PNG of the folder has an entry, modified or not. Each load (`GET
  /api/state`, so also Reload) creates the missing configs and adds the new
  PNGs of img/asset-gen (`syncConfig`); entries whose PNG is gone are kept
  and reported in the status line.
- **Save** (current folder, Ctrl+S) writes the config, then for each sheet
  changed since the last save renders `<name>_fixed.png`, or deletes it when
  the sheet has no modifier left. A `_fixed.png` made by another tool is only
  replaced when its sheet is edited here.
- **Row Composer link.** In `img/asset-gen`, the composer lists `<name>.png`
  once and reads `<name>_fixed.png` in its place when it exists
  (`lib/web/fixedSheet.ts`, used by `asset-composer/configFiles.ts`). Configs
  never name a `_fixed` file. The Sources tab marks such files "fixed".

### Row Composer

- **Layouts.** Each sheet has a layout, the Asset Manager's `imgType`
  (`default`, `8axes`, `perso`; labels in `ASSET_IMG_TYPES` of
  `assetOptiConfig.ts`). A composer row is one asset of that layout
  (`asset-composer/web/model/layout.ts`, built on the game's `assetImageCells`). A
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
  - Showing another group or file opens that section and closes the Cell
    section; selecting a cell opens Cell.
- **Header.** The guides (iso tile, raised tile and its distance) sit next to
  View and Save.
- **Save** writes the config, then renders again only the PNG whose rows, cell
  or sheet params changed since the config was opened or last saved
  (`changedJobs` in `io/exporter.ts`). View settings (zoom, shown group,
  guides) save quietly on their own. Opening another config with unsaved
  changes asks to save first.

### City Config Editor

- **Config** `IsoConf/cities/<name>.json`: the game's `CityPathParam`
  (`IsoGame/map/generator/city/pathConfig.ts`) plus `version` and
  `description`. `cityConf.ts` next to it holds the field spec
  (`CITY_SECTIONS`: label, kind, range, hint, `unused`), `checkCityConf` and
  `formatCityConf`; the app's inspector, its server and the tests all use
  them. `default.json` (the game's defaults) cannot be deleted.
- **Simulator** (`web/sim/`): a port of `City`, `GraphTileNode`, `NodeMap`
  and `PathFactory` on a seeded preview terrain (`SimWorld` stands in for
  FactoryMap, Tile, TilesActions and WcBuildActions). Same logic and sort
  order as the game; `tests/city_test.ts` checks the pathfinder against the
  game's version. When the game's city code changes, port the change here.
- Each road or building is a recorded step with the tiles it changed
  (`Journal`); the replay rebuilds any step from the terrain (`FrameCache`).
  Runs in `web/worker.ts` (latest request wins, `simClient.ts`).
- The preview map, start, layers and replay speed are browser preferences
  (`localStorage` "tools-city"), not part of the config.

### `IsoConf/Constant.ts`

This is the single place for values that more than one part of the project
needs: `SERVER_PORT`, `CONF_DIR`, `ASSET_CONF_DIR`, `BUILDING_CONF_DIR`,
`COMPOSER_CONF_DIR`, `SHEET_EDITOR_CONF_DIR`, `CITY_CONF_DIR`, `ASSET_DIRECTORY_PATH` (`img/asset-opti`),
`ASSET_GEN_DIRECTORY_PATH` (`img/asset-gen`, the composer's sources),
`ASSET_FIXED_SUFFIX` (`_fixed`),
`ASSET_CONFIG_URL`, `ASSET_CONF_NAME`, `ASSET_CONF_VERSION`, the cell size
`ASSET_CELL_W/H` (192×224), and the direction layouts `ASSET_DIRS_*`.

- It must stay **browser-safe**: no `Deno.*` and no imports. The game's web
  worker, the browser apps and the server all import it.
- A new config folder gets a constant here (`MYAPP_CONF_DIR = \`${CONF_DIR}/my-app\``).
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
- Code that reads files shared with the game keeps its types next to the game
  code. Example: `IsoGame/mapIso/asset/assetOptiConfig.ts` holds the types,
  `assetImageCells()` (how a sheet is cut) and `fetchAssetConfig()`.
  `assetConfigFiles.ts` next to it is the server side (read, validate, format,
  `GET /api/asset-config`). The asset-manager imports these same functions, so
  the tool and the game can't disagree.
- The game reads asset configs once, at start. After a save in a tool, reload
  the game.

## 7. App behaviour conventions

These are the behaviours users rely on in the existing apps:

- Load everything at start (`GET /api/state`), keep a saved copy of each
  config, and compare against it to show a dirty dot. Offer **Save** (current),
  **Save all**, and **Revert**.
- **Ctrl/Cmd+S** saves the current item. Arrow keys move through the list when
  `isTyping()` is false. Warn on `beforeunload` while changes are unsaved.
- Remember the selection, filter and zoom in `localStorage` (one key per app).
  Deep-link the selected item in `location.hash`.
- Report everything in the `#status` line with `setStatusLine`. Show
  validation problems next to the field, and repeat the server's 400 message.
- Re-rendering must not lose focus or the cursor. Restore focus by element id,
  or update in place.
- Draw big images lazily (IntersectionObserver) and cache decoded bitmaps.

## 8. Tests and checks

```sh
deno test -A IsoGameAddon/<app>/tests IsoGameAddon/lib/tests
deno check IsoGameAddon/<app>/web/main.ts IsoGameAddon/<app>/serve<App>.ts
deno run -A IsoGameAddon/<app>/serve<App>.ts     # standalone, then open http://localhost:<port>/<mount>/
```

- Test `model.ts` (pure) and the server's validate and format functions.
- Add one test that loads the real `IsoConf/<folder>/*.json` files and checks
  that they still validate (see `asset-manager/tests/model_test.ts`).
- Then open the app in a browser on the main server (`deno task start`,
  http://localhost:8081/<mount>/) and use the app menu to check that the other
  apps still open.

## 9. Checklist for a new app

1. Create `IsoGameAddon/<app>/` following section 1. Copy `index.html` and
   `main.ts` from `asset-manager/web/` and rename.
2. Add a config folder constant to `IsoConf/Constant.ts` if the app saves files.
   Create the folder.
3. Write `configFiles.ts` (API, validation, stable formatting) and `serve<App>.ts`.
4. Mount the router in `webServer.ts`.
5. Add the app to `APP_LINKS` in `lib/web/appNav.ts`, and call
   `mountAppNav("<id>")` in `main.ts`.
6. Use `theme.css` and `base.css` classes, with only layout in `styles.css`.
7. Write tests and run section 8.

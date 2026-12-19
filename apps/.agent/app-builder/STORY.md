# STORY: Building Asset Editor, the assets of each tile of a building

## Why

A building config (`iso-config/generator-building/<name>.json`) says **where** tiles go: faces, layers,
links, phases. What the game **draws** on each tile is the `assets` list of each tile of `listFaceKey` /
`startTileOptions`:

```json
{ "name": "T24", "layer": "WH", "face": ["WH_in", "WH_in", "WH_in", "WH_in"],
  "assets": [
    { "h": 2, "key": "roofPoint", "keyR": 3, "sufix": "#H0_S1_C128_B64" },
    { "h": 1, "key": "wallBlock", "keyR": 0, "sufix": "#H4_S20_C150_B115" }
  ] }
```

`placeBuilding` (`@iso-engine/generator/building/place.ts`, `drawTile`) turns each entry into an
`itemAddKey` action: `key` + the direction (`_NW`…, from `keyR` and the tile's rotation) + `sufix`
(the colour modifier), at height `h`, moved by `off`.

Problems today:

- **No tool edits this list.** The Building Config Editor keeps `assets` as `unknown[]` and never shows it.
  The values in `house_a`, `manor_a`, `grave_a`, `lab_*`, `rlab_a` were copied by hand from the old TS
  configs (`__archive__/IsoGame/wcBuildingV2/conf/`). `simple-fence`, `default` and the `_preset-*`
  configs have none, so the game places them as bare ground.
- **One look per tile type.** Every wall of a house is the same wall. No variety.
- **The link is broken.** `relations.ts` reads `asset.label`, but tiles store `key`, so no building reads
  any asset config. A change in the Asset Manager never reaches the buildings, and the Asset Manager
  cannot tell which buildings use an asset.

**Goal:** a new app, **Building Asset Editor**, clean and fast to use, that links each tile type of a
building config to what the game draws on it, with **random weighted variants** for variety. The link
must be known both ways: building → assets, and asset → buildings and tiles.

## Decisions

- **One asset setup per building config.** No "skins": the assets are stored in the building config
  itself. For another look (same layout, stone instead of wood), **duplicate the whole config**
  (the app has a "Duplicate as…" button).
- **A tile has one or more variants.** A variant is a **stack** of assets drawn at the same time (each at its
  height `h`: wall at h 1, roof at h 2, ...). When the building is placed, each cell **picks one variant at
  random by weight**.
- **Format** (replaces `assets` and the single-asset fields `key` / `keyR` / `sufix` / `h` of the tile;
  every config is migrated once, no second path is kept):
  ```json
  { "name": "T24", "layer": "WH", "face": [...],
    "pick": "cell",
    "variants": [
      { "weight": 3, "assets": [
          { "key": "wallBlock", "keyR": 0, "h": 1, "sufix": "#H4_S20_C150_B115" },
          { "key": "roofPoint", "keyR": 3, "h": 2, "sufix": "#H0_S1_C128_B64" } ] },
      { "weight": 1, "name": "window", "assets": [
          { "key": "wallWindow", "keyR": 0, "h": 1, "sufix": "#H4_S20_C150_B115" },
          { "key": "roofPoint", "keyR": 3, "h": 2, "sufix": "#H0_S1_C128_B64" } ] }
    ] }
  ```
  - `weight` ≥ 0 (0 = switched off, kept), default 1. `name` optional (shown in the app).
  - `pick`: `"cell"` (default: each cell rolls) or `"building"` (one roll per building for this tile type:
    every wall of that house gets the same variant, so a building stays consistent while two houses differ).
  - No `variants` or an empty list = nothing drawn (the tile's `empty`, `rgb`, `rgbT`, `functions` still apply).
- **Deterministic pick.** The roll is a hash of (placement seed, x, y, tile name), or (seed, tile name)
  for `pick: "building"`. The same seed gives the same building in the game, the City editor, the
  Building Config Editor and the golden tests.
- **Asset reference = the Asset Manager label** (`wallBlock`), no direction, no `#` part (as `itemAsset()`
  in `@iso-engine/config/relations.ts`). An unknown key is an issue (warning, not a refusal to save).
- **Tile type = one entry of `listFaceKey` / `startTileOptions`, by its `name`.** Names must be unique and
  stable. `normalize.ts` names unnamed tiles once, and the Building Config Editor never renames them by itself.
- **The two building apps share the file.** The new app writes only the drawing fields (`variants`, `pick`,
  `empty`, `rgb`, `rgbT`). The Building Config Editor writes the rest and keeps these fields untouched.
  Both save through `configStore` with `If-Match`: a save over a newer version gets a 409 and the app reloads.
- **The link is engine data, known both ways** (Phase 2): one engine function computes, for every
  building, which labels it uses, tile by tile and variant by variant. The config graph, the pipeline, the
  Asset Manager and the new app all read it.
- Name: folder `apps/generator-building-asset/`, mount `/generator-building-asset/`, app-menu id
  `generator-building-asset`, standalone port **8090**. No new config domain: it writes `generator-building`.

## The app

Three columns, like the Sheet Editor (AGENT.md section 6): list, stage, inspector.

**Left column**
- **Buildings**: the configs of `iso-config/generator-building/`, with a coverage mark (every tile drawn /
  some / none) and an issue count. Buttons: Duplicate as…, Open in Building Config Editor.
- **Tiles** of the selected building, grouped by layer (layer colour from `layerColor`). Each line: the name,
  the four faces in small text, a thumbnail of the first variant, the variant count, a red dot if it has issues.
  Filter: all / not drawn / with issues. Multi-select (shift / ctrl click) for copy and bulk edits.

**Stage** (tabs)
- **Tile**: the selected tile, one column per variant, each drawn in iso in the **four rotations**, with the
  face labels on the edges (so you see which side is the outside of a wall). The share of each variant (%)
  under it. Click an asset in the drawing: selects it in the inspector.
- **Building**: `placeBuilding` on a flat map, every cell drawn with its rolled variant. Seed field,
  "Re-roll" (new seed: see the variety), "Same layout, re-roll variants" (keeps the layout seed, changes only
  the variant rolls). Click a cell: selects its tile type and the variant it rolled.
  Toggles: grid, face labels, highlight the selected tile type.
- Zoom, pan and background (dark / light / checker / grass), kept in the browser (localStorage) per user.

**Inspector**
- **Tile**: `pick` (cell / building), `empty`, ground colours `rgb` / `rgbT` (colour pickers).
- **Variants**: one card per variant: name, weight (number + share %), on/off, duplicate, remove,
  drag to reorder. "+ Variant" (empty, or a copy of the selected one: the usual way to make a variant
  is to copy one and change one asset).
- **Stack** of the selected variant: one row per asset, drawn top (highest `h`) to bottom:
  thumbnail, `key` (click: opens the picker), `keyR` (four direction buttons that show the asset turned),
  `h` (stepper), `sufix` (colour swatch, opens the colour editor), `off` x / y (folded by default), remove.
  Drag to reorder (draw order). "+ Asset".
- **Colour editor** for `sufix` (`#H<hue>_S<sat>_C<contrast>_B<bright>`): four sliders with a live preview
  of the asset, and the text.

**Building colours** (inspector section when no tile is selected): the list of the distinct `sufix`
values of the building, each with its swatch and its use count. Edit one: every asset that uses it
changes (the old `WALL_SUFFIX` / `ROOF_SUFFIX`, without code). Name it (`wall`, `roof`: a label kept in the
app's view state, not in the config). "Pick colour" in the colour editor lists these first.

**Asset picker** (a floating panel; reusable, see "Reuse"): every label of the Asset Manager configs,
search box, grouped by asset group (`Wall-A`, `Roof-A`, `Fence-A`, `Town1`, …), each with its image.
Recently used and "used in this building" first. Hover: the four directions. Click: sets the key. A link
opens the group in the Asset Manager.

**Copy / paste**: copy a variant, a whole tile (all its variants) or one asset; paste on the selected tiles,
in this building or another one. Ctrl+C / Ctrl+V.

**Easy to use**
- Undo / redo (Ctrl+Z / Ctrl+Shift+Z) of every edit until Save.
- Save (Ctrl+S), Reload, dirty mark, unsaved-changes warning on leave (AGENT.md section 8).
- Deep links: `/generator-building-asset/#<building>/<tile>[/<variant>]`.
- The issues of the building (unknown keys, `keyR` out of 0..3, weight sum 0, duplicate names) in a
  footer list. Click one: selects the tile and the asset.

## Reuse

Code that is not specific to this app goes where other apps can use it:

- `@iso-engine/generator/building/assets/` (pure): model, variant pick, checks, usage index.
- `@iso-engine/asset/sufix.ts` (pure): parse / format of the colour modifier, and the colour transform the
  game applies (moved from game code if it lives there), so the previews match the game.
- `lib/web/assetPicker.ts`: the asset picker panel (search, groups, thumbnails, directions). Later usable by
  the Map Generator's items.
- `lib/web/assetStack.ts`: draws a stack of `{ key, keyR, h, sufix, off }` in iso on a canvas, in a given
  rotation. Used by the Tile tab, the Building tab, the thumbnails, and the Asset Manager's "Used by" list.
- `lib/web/history.ts`: undo / redo of a JSON state, if no app has one yet (check first).

## Rules for every phase

- Branch `staging`, one commit per phase.
- Green before each commit (AGENT.md section 9):
  ```sh
  deno check webServer.ts apps/*/serve*.ts apps/*/web/main.ts iso-game/runtime/gameWorker.ts
  deno test -A libs iso-game apps
  ```
- Engine first (AGENT.md section 1): pure code and its tests, then the app calls it. No DOM, no `fetch`.
- Never keep two paths: the format change migrates every file and every reader in the same commit.
- Don't copy code from another app: move it to `lib/web/` or the engine.

---

## Phase 1: Variants in the format and the game

- [x] **1.1 Types.** `@iso-engine/generator/building/types.ts`:
  `TileAsset { key; keyR?; h?; sufix?; off? }`, `TileVariant { weight; name?; assets: TileAsset[] }`,
  on `TileDef`: `variants: TileVariant[]`, `pick?: "cell" | "building"`. Remove `assets`, and `key`, `keyR`,
  `sufix`, `h` from `TileDef`.
- [x] **1.2 Migration** (one script in the scratchpad, run once, not kept): each tile's `assets` → one variant
  of weight 1; a single `key` → one variant with one asset. Every file of `iso-config/generator-building/`.
  The domain's format (`lib/server/config/domains.ts`) writes the keys in a fixed order, one asset per line.
- [x] **1.3 Pick.** `assets/pick.ts`: `pickVariant(def, { seed, x, y })` → the variant or null, a hash, no
  `Math.random`. `place.ts` (`drawTile`) draws the picked variant's assets; `PlacedCell` gets `variant: number`
  (shown in the game's debug panel through `BuildingMark`).
- [x] **1.4 Check** every reader: `grep -rn "\.assets\|keyR\|sufix" --include=*.ts libs iso-game apps`
  (`place.ts`, `normalize.ts`, `relations.ts`, the Building Config Editor, the game adapter).
- [x] **1.5 Tests:** the pick is stable (same seed → same variants), follows the weights (10 000 rolls within
  ±3 %), skips weight 0, `pick: "building"` gives one variant for all cells of a type. The golden
  tests of the generator stay green (the layout doesn't change; update the expected actions only where the
  draw changed, and say why in the commit).

**Done when:** the game places `house_a` and draws it as before.

## Phase 2: The link, both ways

- [x] **2.1 Usage index.** `assets/usage.ts`:
  `buildingAssetUses(name, config)` → `AssetUse[]` with `{ label, building, tile, layer, variant, index }`,
  and `assetUsage(buildings)` → `Map<label, AssetUse[]>`. Labels through `itemAsset()`.
- [x] **2.2 Config graph.** `relations.ts`, rule `generator-building`: the labels from `buildingAssetUses`
  (fixes the `label` / `key` bug). Test: `house_a` reads the asset config that holds `wallBlock` (`Town1`),
  and `graph.downstream("asset-manager/Town1")` lists `generator-building/house_a`.
- [x] **2.3 Pipeline check.** A check-only builder for `generator-building` in `builders.ts` (no file made):
  it runs `checkTileAssets` against the labels of the asset configs and reports `issues`. So when an asset
  is renamed or removed in the Asset Manager, the impacted buildings get an issue event at once, shown by both
  building apps.
- [x] **2.4 API.** `GET /api/config/usage/asset-manager/:name` (in `lib/server/config/routes.ts`): for
  each label of that asset config, its `AssetUse[]`. And for a building, the asset configs and labels it reads.
- [x] **2.5 Asset Manager: "Used by".** In its inspector, for the selected image: the buildings, tiles and
  variants that use the label (thumbnail by `assetStack`), each a deep link to the new app. In its list, a
  mark on the labels used by a building. When the user deletes or renames a used label: a warning that lists the
  users. On rename, a "Rename in the buildings too" option (one store write per building, like
  `@iso-engine/asset/sheet/rename.ts` does for sheet names).
- [x] **2.6 Tests** of the usage index, the graph rule and the check builder.

**Done when:** in the Asset Manager, selecting `wallBlock` lists `house_a` / `manor_a` and their tiles, and
removing it gives those buildings an issue.

## Phase 3: Engine model of the app

- [x] **3.1 `assets/model.ts`:** `tilesOf(config)` (start + listFaceKey, with layer), `tileByName`,
  `setTileDrawing(config, name, drawing)` (returns a new config, changes nothing else),
  variant / asset edits (add, remove, move, duplicate, set weight), `copyDrawing(from, to)`,
  `coverage(config)`, `buildingColours(config)` and `replaceColour(config, from, to)`.
- [x] **3.2 `assets/check.ts`:** `checkTileAssets(config, labels)`: unknown keys, `keyR` out of 0..3, all
  weights 0, duplicate or missing tile names. Returns issues with their path (tile, variant, asset).
- [x] **3.3 `@iso-engine/asset/sufix.ts`:** parse / format (an unknown text is kept as it is) and the colour
  transform. Find the game's transform first (`iso-game/render/`); move its pure part here and make the game
  import it.
- [x] **3.4 Tests:** round trip of every building config (load, set the same drawing, same bytes); every edit;
  colours; checks.

## Phase 4: Server and app shell

- [x] **4.1** `apps/generator-building-asset/` from AGENT.md section 2 (copy `index.html` / `main.ts` from
  `asset-sheet-editor/web/`, the model for side menus).
- [x] **4.2 `configFiles.ts`:** `GET /api/state` (buildings, coverage, issue counts),
  `GET /api/configs/:name`, `PUT /api/configs/:name` (reads the stored config, applies **only** the drawing
  fields with `setTileDrawing`, writes with `If-Match`), `POST /api/configs/:name/duplicate { to }`,
  `GET /api/assets` (every label: group, src, row, cell size).
- [x] **4.3** `serve.ts` on 8090, mounted in `webServer.ts`, `APP_LINKS` entry, `configClient` events.
- [x] **4.4 Tests:** a PUT that also sends changed faces or phases keeps the stored ones; an old rev gets 409;
  duplicate refuses an existing name.

**Done when:** the page opens with the header and lists the buildings with their coverage.

## Phase 5: Shared drawing and picker

- [x] **5.1** `lib/web/assetStack.ts` (iso drawing of a stack in a rotation, uses `rotated()` exported from
  the engine's `place.ts`, never a copy, and the sufix transform).
- [x] **5.2** `lib/web/assetPicker.ts` (search, groups, recent, used-here, directions on hover).
- [x] **5.3** Tests of their pure parts (layout, filtering) in `libs/tests/`.

## Phase 6: The editor

- [x] **6.1** Tile list (layers, thumbnails, filters, multi-select).
- [x] **6.2** Inspector: tile, variants, stack, colour editor.
- [x] **6.3** Stage, Tile tab (variants × 4 rotations, click to select).
- [x] **6.4** Stage, Building tab (`placeBuilding` on a flat `MapStore`, source `flat`, sync `off`,
  see STORY_001; seed, re-roll, re-roll variants only; click a cell).
- [x] **6.5** Building colours.
- [x] **6.6** Copy / paste, undo / redo, shortcuts, deep links, issue footer.
- [x] **6.7** View settings in localStorage (zoom, background, toggles).

## Phase 7: Links and docs

- [x] **7.1** Building Config Editor: in its tile inspector, a thumbnail of the tile's first variant and an
  "Edit assets" link to `/generator-building-asset/#<building>/<tile>`; a link back in the new app.
- [x] **7.2** AGENT.md: the app in the reference table, port 8090, the format of `variants` / `pick` in
  section 7, the usage index and the check builder in section 3, the shared `assetStack` / `assetPicker`
  in section 5.

**Done when:** `simple-fence` gets two fence variants (3:1) in the app, Save, and the game places that
building with both fences mixed; the Asset Manager lists `simple-fence` under the fence labels.

---

## Open questions

1. **Variant per cell inside one wall line:** `pick: "cell"` can put a window next to a window. Is that fine,
   or do you want a rule like "at most N in a row"? Not in this story unless you say so.
2. **Colour names** (`wall`, `roof` in Building colours) are kept in the browser only. Should they go in the
   config (a `colours` map in the building config, with the assets pointing to it)? This would make
   "change the wall colour" a one-field edit for the game too, but adds a second way to write a `sufix`.

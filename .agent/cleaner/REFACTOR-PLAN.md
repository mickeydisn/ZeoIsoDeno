# Cleaner: the refactor plan

What must move so the repo follows [SKILL-clean-structure.md](SKILL-clean-structure.md).
Measured on 19/12/2026 (branch `gailen`, after commit `191ba9a`).

**Start point:** `deno run --allow-read .agent/cleaner/check-deps.ts` →
**20 broken module links, 66 imports** (`_archive/` folders skipped, 3D rules R16-R17 included). Each step below must make this count
go down (or stay equal for steps the script cannot see), never up.

Order: by risk, smallest first. One step = one commit. A step marked
**[owner]** waits for the owner's yes (data, deletion, or a design choice).

---

## Step 0. Make the check a test

- [x] Copy the rules of `check-deps.ts` into `libs/tests/structure_test.ts`
  (or call the script from a test) with a `KNOWN` list of today's 66 broken
  imports. The test fails on a **new** broken import and on a fixed one still
  listed (same pattern as `iso-game/tests/layers_test.ts`, `PHASE_13`).
- [x] Link the skill from the root `AGENT.md` ("Structure rules:
  `.agent/cleaner/SKILL-clean-structure.md`").

---

## Step 1. Repo root (R14)

| Today | Target | Note |
|---|---|---|
| `ebServer.ts` (empty file) | delete | typo of `webServer.ts` |
| `Dockerfile` runs `server.ts` (does not exist), port 8080 | run `webServer.ts` with the flags of `deno task start`, port `SERVER_PORT` (8081) | broken today |
| `map_data.db` (8.5 MB), `apps/map_data.db`, `map_data.session.sql`, `world_data/simple-flat-1.db` | `git mv` into `data/` (**kept in git**, owner's choice 19/12/2026); update every path that names them (`libs/engine/world/const.ts` `WORLD_DB_DIR`, `serverDatabase.ts`, the `.session.sql`) | check first if `apps/map_data.db` is a stray copy of `map_data.db` |
| `apps/other-tools/` (old pallet tools, `_archive/` has broken imports to `apps/iso-game/…`) | **kept** (owner's choice 19/12/2026). `check-deps.ts` skips `_archive/` folders; the live part (`pixel-studio`, `servePallet.ts`) follows the rules | rename to `tools-other`? only with the owner (R13 prefix) |

**Done (19/12/2026).** `ebServer.ts` deleted. Dockerfile runs `webServer.ts`
(port 8090, the real `SERVER_PORT`; 8081 is taken on the owner's PC), files
owned by `deno` so the server can write `data/`. Databases in `data/`:
`map_data.db`, `map_data.session.sql`, `world_data/`; `const.ts` now says
`data/map_data.db` and `data/world_data` (paths stay relative to the repo
root, as before). `apps/map_data.db` (44 KB, NOT a copy of the 7.8 MB one,
used by no code) deleted (owner's yes, 19/12/2026; git history keeps it).
Checked: the server lists the default world (71 chunks) and `simple-flat-1`
from `data/`.

---

## Step 2. No app → app link (R4) — 5 links

| Broken import | Symbol | Move it to |
|---|---|---|
| `apps/game-world/worldFiles.ts` → `apps/generator-map/configFiles.ts` | `readMapConfigs` | `libs/server/map/mapConfigs.ts` (both apps + generator-city import it there) |
| `apps/generator-city/configFiles.ts` → `apps/generator-map/configFiles.ts` | `readMapConfigs` | same file |
| `apps/asset-voxel-building/configFiles.ts` → `apps/asset-voxel-env/configFiles.ts` | `readFolder`, `readOldAssets` | `libs/server/voxel/voxelFiles.ts` |
| `apps/game-world3d/serve.ts` → `apps/game-world/worldFiles.ts` | `addWorldRoutes` | `libs/server/world/worldRoutes.ts` (next to `serverDatabase.ts`) |
| `apps/game-world3d/serve.ts` → `apps/asset-voxel-env/configFiles.ts` | `addConfigRoutes` (as `addVoxelEnvRoutes`) | the page calls `/asset-voxel-env/api/...` over HTTP (an HTTP call is not a code link), or the read part goes to `libs/server/voxel/` |
| `apps/game-world3d/web/actors.ts` → `apps/asset-voxel-rigger/web/client/**` (10 imports) | the character rig | see Step 3b: `constants.ts`, `types.ts` (pure) → `libs/3d-engine/character/`; `pose.ts`, `presets.ts`, `buildCharacter.ts`, `partStyle.ts`, `species.ts` (three.js) → `libs/3d-web/character/` |
| `apps/other-tools/web/_archive/js/main.ts` → `apps/iso-game/…` | dead paths | gone with Step 1 |

**Done (19/12/2026).** No app imports another app any more (R4: 0).
`libs/server/map/mapConfigs.ts` (`readMapConfigs`, `MAP_CONFIG_DIR`);
`libs/server/voxel/voxelFiles.ts` (`readFolder`, `readOldAssets`,
`readVoxelEnvState`, `addVoxelEnvStateRoute`); `apps/game-world/worldFiles.ts`
moved whole to `libs/server/world/worldFiles.ts` (not split into a
`worldRoutes.ts`). game-world3d alone (`serve.ts` standalone) now mounts only
the voxel-env `GET /state` it reads, no longer the editor's save routes.
The 7 rig files are in `libs/3d-web/character/` (all 7, also `constants.ts`
and `types.ts`: see Step 3b). Left on purpose: `apps/game-world3d -> libs/3d-web`
(10 imports, R16), gone when game-world3d moves to `iso-3d/` (Step 3b).

Also written in `KNOWN` of `libs/tests/structure_test.ts` (on purpose, not hidden): the `three` and `libs/3d-web/look` imports of the game on top of the engine
(`apps/game-world3d/web/game/*` and the look files). They leave in Step 3b, with the rest of game-world3d.
check-deps: 20 → 15 links, 66 → 61 imports.

---

## Step 3. Apps → game only through the protocol (R5) — 3 links

| Broken import | Fix |
|---|---|
| `apps/generator-map/web/ui/assetThumbs.ts` → `iso-game/render/asset/assetUtils.ts` (`canvasFilterStrToValue`, `colorVariation`) | Both are pure (only import: `asset/sufix.ts`). Move them to `libs/engine/asset/assetFilter.ts`; the game's `render/` and the apps import it there |
| `apps/game-world3d/web/flora.ts` → same file (`canvasFilterStrToValue`) | same |
| `apps/game-world3d/web/actors.ts` → `iso-game/world/world.ts`, `iso-game/world/entity/cityEntity.ts` | **Decided (owner, 19/12/2026): option A.** game-world3d runs the game through `iso-game/runtime` + `protocol/` like `game-iso`: it starts the game worker and draws the entities it receives as events. If an event is missing (entity positions, facing), add it to `protocol/` and test it in `apps/game-iso/tests/protocol_test.ts`. R5 allows every `game-*` app |

---

## Step 3b. Isolate the 3D (R16, R17) — owner, 19/12/2026

Goal: the 2D runs without the 3D. Test: delete `iso-3d/`, `libs/3d-*`,
`iso-config/3d-*` → the 2D type-checks, starts and passes its tests.

Facts (Haiku analysis, 19/12/2026): `three` is imported by 19 files only:
`apps/game-world3d/web` (8), `apps/asset-voxel-rigger/web/client` (10),
`libs/web/voxelEnvThree.ts` (1). Nothing in `iso-game/`, `libs/engine/`,
`libs/server/`. The voxel engine (`libs/engine/asset/voxelEnv`,
`voxelBuilding`) has no three.js and makes 2D sprite PNG → it stays 2D.

| Today | Target |
|---|---|
| `apps/game-world3d/` | `iso-3d/game-world3d/` (`git mv`) |
| `game-world3d/serve.ts` imports `apps/game-world/worldFiles.ts`, `apps/asset-voxel-env/configFiles.ts` | `libs/server/world/worldRoutes.ts`, `libs/server/voxel/` (Step 2) |
| `game-world3d/web/actors.ts` imports `iso-game/world/world.ts`, `cityEntity.ts` | through `iso-game/protocol` + `runtime` (Step 3, option A); the mapping game event → 3D actor in `iso-3d/bridge/` |
| `game-world3d/web/flora.ts` → `iso-game/render/asset/assetUtils.ts` | `libs/engine/asset/assetFilter.ts` (Step 3) |
| `libs/web/voxelEnvThree.ts` | `libs/3d-web/voxelEnvThree.ts` |
| rigger `web/client/constants.ts`, `types.ts` | `libs/3d-web/character/` (done in Step 2: the rigger imports them everywhere, and a voxel editor may import only `libs/3d-web/`, R16) |
| rigger `pose`, `presets`, `buildCharacter`, `partStyle`, `species` | `libs/3d-web/character/`; the rigger app imports them there |
| voxel editors' 3D view (`asset-voxel-env/web/ui/stage.ts:11`, `asset-voxel-building/web/ui/stage.ts:16`, rigger `main.ts`) | keep in `apps/` (owner's choice); the three.js part is loaded by a dynamic `import()` of `libs/3d-web/`, so the editor still opens and saves if it fails |
| `webServer.ts` mounts `game-world3d` (imports l.26, routes l.161-163) | `iso-3d/serve3d.ts` mounts the 3D routers; `webServer.ts` loads it with a dynamic import **only if the file exists** |
| `libs/web/appNav.ts` l.56-57, 69-72: 3D links in `APP_LINKS` | the 3D links come from `iso-3d/serve3d.ts` (same mechanism as Step 7 `GET /api/apps`) |
| `apps/game-iso/web/indexIsoThree.html`, `indexIsoThree_ref.html` (3D page, three from CDN) | **deleted** 20/12/2026 (owner's choice 19/12/2026), with its `appNav` entry |
| `deno.json` `three`, `three/addons/` | keep; add aliases `@iso-3d/`, `@3d-engine/`, `@3d-web/` |
| `iso-config/`: no 3D-only config today | a new config read only by the 3D goes to `iso-config/3d-<name>/` (domain `3d-<name>`) |
| `iso-config/generator-building-recipe/catalogue.json`: `"looks": [...]` names voxel looks | voxel looks make 2D sprites → allowed (2D → 2D). Check again if a look gets 3D-only fields |

Checks to add: `check-deps.ts` already has R16 (2D never imports 3D) and
R17 (`three` only in `iso-3d/`, `libs/3d-web/`, voxel editors). Add a test
`libs/tests/no_3d_test.ts` that type-checks `webServer.ts` and `apps/game-iso`
with the 3D folders hidden.

---

## Step 4. Tests of libs read real configs (R1, R6) — 3 links

| Broken import | Fix |
|---|---|
| `libs/engine/generator/building/tests/{assets_model,recipe_compile,usage}_test.ts` → `iso-config/generator-building*` | Split: the pure checks use `tests/fixtures/` (folder exists); the "every real config compiles" checks move to `apps/generator-building/tests/` |
| `libs/server/config/tests/voxel_building_pipeline_test.ts` → `iso-config/generator-building/shed_a.json` | copy `shed_a.json` into `libs/server/config/tests/fixtures/` |
| `apps/asset-voxel-env/tools/format.ts` → `iso-config/asset-voxel-env` | read the folder at run time with the path of `config/paths.ts`, not by import |

---

## Step 5. The engine stays pure (R2)

`fetch` in `libs/engine/`:

| File | Function | Called by | Fix |
|---|---|---|---|
| `map/source.ts` | `loadMapConf` (fetch `/generator-map/api/state`) | `iso-game/handlers/game/handler/handlers-init.ts:43` only | the fetch goes to `iso-game/map/persistence/`; the pure part (conf → generator call) stays, without imports of `generator/` (see Step 6) |
| `map/sync.ts` | `serverSync` → `loadChunk`, `saveChunk`, `chunkTimes` | `iso-game/map/persistence/map/cachedPersistence.ts:8` only | move the file to `iso-game/map/persistence/map/serverSync.ts` (+ its test) |
| `asset/sheetConfig.ts` | `fetchAssetConfig` | `apps/asset-composer/web/app.ts:287`, `iso-game/render/asset/assetLoaderOpti.ts:47` | engine keeps `parseAssetConfig(json)`; each caller fetches (2 lines each) |

`iso/isomer.ts` (vendored Isomer) types `OffscreenCanvas`: allowed exception,
written in the file header ("vendored, draws on an OffscreenCanvas given by
the caller"). Nothing else in the engine may name a canvas.

---

## Step 6. Engine layers (R8) — 6 links

`L0 core < L1 iso, raster < L2 config < L3 asset, map < L4 generator < L5 world < L6 registry`

| Broken link | Fix |
|---|---|
| `iso/tileOutline.ts` → `asset/tileIso/tileIsoConfig.ts` | move the tile geometry numbers it reads (tile width/height, forms) down to `iso/tileGeometry.ts`; `tileIsoConfig` imports them |
| `config/relations.ts` → `asset/composer/summary`, `asset/assetLabel`, `asset/voxelBuilding/relations`, `generator/building/assets/usage` | **Invert.** `config/` keeps the generic graph (`ConfigGraph`, types). Each domain exports its own descriptor (`<domain>/configDomain.ts`: dir, label, dependsOn, reads). `registry/domains.ts` lists the 11 descriptors. `config/pipeline.ts` `CONFIG_DOMAIN_IDS` / `CONFIG_DOMAINS` (hard-coded 11 domains) move to the registry too |
| `asset/voxelBuilding/*` → `generator/building/*` (11) | `voxelBuilding` and `voxelEnv` **generate** voxel models: move both to `generator/voxelBuilding/`, `generator/voxelEnv/`. `asset/` keeps the asset data models only (sheet, composer, manager, tileIso, labels) |
| `map/source.ts` → `generator/map/*` | Step 5 moves the fetch out; the rest (map conf → terrain) goes to `generator/map/source.ts` |
| `map/sync.ts` → `world/*` | gone with Step 5 |
| `map/tileDelta.ts` → `world/types.ts` | move the shared type (chunk / delta keys) down to `map/types.ts`; `world/` imports it |

After this step `libs/engine/` has no cycle between domains. Add `registry`
and the moved folders to `ENGINE_LAYER` in `check-deps.ts`.

---

## Step 7. Generic libs know no domain (R10)

### libs/server

| Today | Target |
|---|---|
| `config/domains.ts` (`CONFIG_HANDLERS`, 11 domains hard-coded) | each domain's handler (check, format) next to its server code: `libs/server/<domain>/configHandler.ts`; one `libs/server/registry.ts` lists them |
| `config/builders.ts` (543 l., `BUILDERS`, 6 domains hard-coded) | split by domain: `libs/server/asset/builders.ts` (sheet, composer, manager), `libs/server/voxel/builders.ts` (env, building), `libs/server/building/builders.ts`; registered in `registry.ts` |
| `config/routes.ts` imports `generator/building/assets/usage` | the usage route belongs to the building domain: `libs/server/building/routes.ts` |
| `config/pipeline.ts` imports `asset/composer/summary`, `asset/fixedSheet` | the runner gets the builders from the registry, names no domain |
| `assetConfigFiles.ts`, `assetRoutes.ts` (root) | `libs/server/asset/` |
| `world/mapRouter.ts`, `world/userRouter.ts` mounted by `webServer.ts` itself | they are the **game's** server: mounted by `apps/game-iso/serve.ts` (new, `defineWebApp`). `serverDatabase.ts` stays in `libs/server/world/` (game-world uses it too). `userRouter.ts` l.10 hard-codes the user `"mickey-test"`: make it a parameter |

### libs/web (root = generic only)

| Files | Target folder |
|---|---|
| `dom`, `http`, `history`, `zip`, `idb`, `icons`, `fsAccess`, `configClient`, `appNav`, `worldView` (generic pan/zoom canvas), `css/` | stay at the root |
| `blockMap` (1062 l.), `navMap`, `mapFilters`, `mapPosition`, `mapGenPool`, `mapGenWorker` | `libs/web/map/` |
| `assetStack`, `assetPicker`, `tileIso/*` | `libs/web/asset/` |
| `animPreview` | `libs/web/anim/` |
| `voxelEnvThree` (+ the rig of Step 2) | `libs/3d-web/` (Step 3b) |

- [ ] `appNav.ts` hard-codes `APP_LINKS` (every app): the list is the
  composition of the apps. Serve it from `webServer.ts` (`GET /api/apps`,
  built from the mounted apps) and let `appNav` fetch it; or keep the list
  but in one data file. **[owner]** low priority.
- [ ] Add an alias for `libs/web/` (e.g. `@iso-ui/`) and `libs/server/`
  (`@iso-server/`) so apps stop writing `../../../libs/web/...`. The alias
  `@iso-web/` points to `apps/game-iso/web/` today: rename it
  (`@game-page/`), its name lies (R13).

---

## Step 8. Inside iso-game (R12, layers_test)

Not counted by `check-deps.ts` (same top module), seen in the graph:

| Link | Fix |
|---|---|
| `render/`, `tools/`, `features/itemsBox` → `handlers/game/contexts.ts` | `contexts.ts` holds `GameLoop`, `TGameHandlerContext`, `TGameHandlerAction` (types) + `gameAction()` (runtime). Types → `core/contexts.ts`; `gameAction()` stays in `handlers/` |
| `world/entity/cityEntity.ts` → `render/anim/directionTurner.ts`, `animConf.ts` | the facing of an entity is world state: move `DirectionTurner` and `DIR_TURN_FRAMES_PER_AXIS` to `world/entity/`; `render/` imports them |
| `render/type.ts`, `render/canvasMapDrawer.ts` → `runtime/gameState.ts`, `tools/toolService.ts`, `world/world.ts` | `render/` gets a narrow read interface (`RenderView` in `core/` or `render/type.ts`) filled by `runtime/`; no import of runtime or tools |
| `runtime/` ↔ `handlers/`, `handlers/` ↔ `features/`, `tools/` → `handlers/` | write the order `core < map < world < generators < render < tools < features < handlers < runtime` in `layers_test.ts` as `only:` rules, list today's breaks, then empty the list |
| `iso-game/map/tests/*` → `iso-game/generators/`, `iso-config/generator-building` | these are adapter tests: move to `iso-game/generators/building/tests/` and use fixtures |

---

## Step 9. Apps (R9, R13)

- [ ] Split the god files left from Review_02 Phase 16 (`blockMap.ts` 1062 l. is one of them: split with Step 7).
- [ ] The file-name rename pass (written in `iso-game/.agent/AGENT.md`, not done).
- [ ] `apps/generator-building/building_config_editor.html`, `apps/asset-composer/composer-3.1.html`: old single-file versions? If unused by `web/`, delete **[owner]**.
- [ ] Each app keeps only: `serve.ts`, `configFiles.ts`, `web/`, `tests/`, `tools/`, `README.md`.

---

## Step 10. Docs

- [ ] Root `AGENT.md`, `apps/.agent/app-builder/AGENT.md` (section 1 tree,
  `libs/web` file list), `iso-game/.agent/AGENT.md`: new paths after each
  step; the rules table points to `SKILL-clean-structure.md`.

---

## End state (all checked)

- [ ] `check-deps.ts` → **0 broken links**, and it runs in `deno test -A`.
- [ ] No `fetch`, `Deno.`, DOM in `libs/engine/` (except the vendored Isomer type).
- [ ] `libs/` root folders name no domain; domain code is in `<domain>/` subfolders and wired by one registry.
- [ ] No app imports another app; only game pages reach `iso-game/`, through `protocol/` + `runtime/`.
- [ ] No code imports `iso-config/`.
- [ ] `iso-game/` has no cycle (layers_test, empty `KNOWN_CYCLE_FILES`).
- [ ] The root holds `webServer.ts`, `deno.json`, `Dockerfile` (working), docs, and folders only; every `.db` / `.sql` is in `data/`.

## Owner decisions (19/12/2026)

1. game-world3d → option A (through the game's protocol and runtime).
2. Databases → `data/`, kept in git.
3. `apps/other-tools/` → kept.
4. The 3D is isolated: `iso-3d/` (game-world3d + 3D-only tools), `libs/3d-engine/`, `libs/3d-web/`, `iso-config/3d-*`. 3D → 2D, never 2D → 3D.
5. The voxel editors (`asset-voxel-env`, `asset-voxel-building`, `asset-voxel-rigger`) stay in `apps/`, with an optional 3D preview.
6. `apps/game-iso/web/indexIsoThree.html` and `_ref.html` → deleted (done 20/12/2026).

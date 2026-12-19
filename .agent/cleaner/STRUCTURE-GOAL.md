# ZeoIsoDeno: the structure goal

The shape the repo must reach. The rules that keep it are in
[SKILL-clean-structure.md](SKILL-clean-structure.md); the steps to get there are in
[REFACTOR-PLAN.md](REFACTOR-PLAN.md). The check is `deno run --allow-read .agent/cleaner/check-deps.ts`.

## 1. The idea in five lines

- **`libs/`** = generic modules. They use nothing else of the project (`libs/3d-*`: the 3D ones).
- **`iso-game/`** = the game engine (2D iso first). It uses `libs/engine/` only.
- **`iso-config/`** = all the config, in one place, as data (JSON).
- **`apps/`** = the entry points: one folder per app, thin, never linked to another app.
- **`iso-3d/`** + **`libs/3d-*`** + **`iso-config/3d-*`** = the 3D, isolated ON TOP of the 2D.
- **One feature = one place** per kind of code (model, browser, server, config, editor).

```
   3D  │  iso-3d/ (game-world3d, bridge, tools)  ──►  libs/3d-web  ──►  libs/3d-engine
       │        │ protocol/ + runtime/                      │                 │
  ═════╪════════╪═══════════════════════════════════════════╪═════════════════╪══════
       │        ▼                                           ▼                 ▼
   2D  │  apps/<app> ───► libs/web   libs/server   libs/engine ◄── iso-game/
       │  (game-iso only: protocol/ + runtime/ of iso-game)
       │  iso-config/ : read at run time (store, fetch), never imported
```

Arrows go **down only**. No arrow back up, no arrow sideways between two
apps, and **no arrow from the 2D to the 3D**: delete the 3D and the 2D still
runs. (Only exception: the 3 voxel editors load an optional three.js preview
from `libs/3d-web/`.)

## 2. The full target tree

`(today: …)` says where a folder comes from when it moves.

```
ZeoIsoDeno/
├─ webServer.ts                 composition root: mounts every 2D app router; loads iso-3d/serve3d.ts if present
├─ deno.json                    tasks + aliases: @iso-engine/ @iso-ui/ @iso-server/ @iso-game/ @game-page/
│                               @iso-3d/ @3d-engine/ @3d-web/ (three, three/addons/ for the 3D only)
├─ Dockerfile                   runs webServer.ts (fixed)
├─ AGENT.md                     entry doc, points to .agent/cleaner/
│
├─ libs/                        GENERIC — imports nothing outside libs/
│  ├─ engine/                   PURE TS: no DOM, no Deno., no fetch, no canvas
│  │  ├─ core/        L0        num, rng, color, path, log, simplexNoise, const
│  │  ├─ iso/         L1        Point, Path, Shape, projector, tileOutline, tileGeometry, isomer (vendored)
│  │  ├─ raster/      L1        Raster, png (decode/encode/header)
│  │  ├─ config/      L2        the config MACHINE: types, bus, graph (ConfigGraph), paths (root dirs, ports)
│  │  │                         knows no domain
│  │  ├─ asset/       L3        asset DATA models
│  │  │  ├─ sheet/              Sheet Editor model, renderSheet
│  │  │  ├─ composer/           Row Composer model, renderJob
│  │  │  ├─ manager/            Asset Manager model
│  │  │  ├─ tileIso/            iso tile guide (config, fit, derive)
│  │  │  └─ assetLabel, sheetConfig (parse only), sufix, placement, fixedSheet, animFolder,
│  │  │     assetFilter         (today: iso-game/render/asset/assetUtils.ts, pure part)
│  │  ├─ map/         L3        map DATA model: tile, chunk, store, tileDelta, types, actions/
│  │  ├─ generator/   L4        pure algorithms: (config, seed, view) → result
│  │  │  ├─ map/                terrain, layers, items, paint, view, source (pure part of map/source.ts)
│  │  │  ├─ city/               city sim
│  │  │  ├─ building/           building solver, recipes, assets
│  │  │  ├─ anim/               animation generator
│  │  │  ├─ voxelBuilding/      voxel model → 2D sprite PNG (pure)   (today: asset/voxelBuilding/)
│  │  │  └─ voxelEnv/           voxel model → 2D sprite PNG (pure)   (today: asset/voxelEnv/)
│  │  │                         voxel is a 2D asset SOURCE: it stays 2D; the 3D may read the same models
│  │  ├─ world/       L5        saved worlds: types, model, const
│  │  ├─ registry/    L6        the ONE list of config domains: each domain's descriptor
│  │  │                         (today: hard-coded in config/pipeline.ts + config/relations.ts)
│  │  └─ tests/                 engine-wide tests (no game import, purity)
│  │
│  ├─ web/                      BROWSER helpers — imports libs/engine only
│  │  ├─ dom, http, history, idb, zip, icons, fsAccess, configClient, appNav, worldView
│  │  ├─ css/
│  │  ├─ map/                   blockMap (split), navMap, mapFilters, mapPosition, mapGenPool, mapGenWorker
│  │  ├─ asset/                 assetStack, assetPicker, tileIso/
│  │  └─ anim/                  animPreview
│  │                            (no three.js here: it lives in libs/3d-web/)
│  │
│  ├─ server/                   DENO helpers — imports libs/engine only
│  │  ├─ webApp, files, http
│  │  ├─ config/                store, pipeline runner, routes, http (generic: knows no domain)
│  │  ├─ registry.ts            the ONE place wiring each domain's handler + builders to the store
│  │  ├─ asset/                 assetConfigFiles, assetRoutes, builders (sheet, composer, manager), configHandlers
│  │  ├─ voxel/                 voxelFiles (readFolder, readOldAssets), builders (env, building)
│  │  ├─ building/              builders, usage route
│  │  ├─ map/                   mapConfigs (readMapConfigs — today: apps/generator-map/configFiles.ts)
│  │  └─ world/                 serverDatabase, worldRoutes (today: apps/game-world/worldFiles.ts),
│  │                            mapRouter, userRouter (user as a parameter)
│  │
│  ├─ tests/                    tests of libs/web, libs/server, structure_test (check-deps as a test)
│  │
│  ├─ 3d-engine/                3D ONLY, PURE (no three.js, no DOM) — imports libs/engine only
│  │  ├─ character/             rig constants + types   (today: apps/asset-voxel-rigger/web/client/
│  │  │                                                   constants.ts, types.ts)
│  │  └─ (pure 3D maths: chunk meshing, camera… taken out of game-world3d when shared)
│  │
│  └─ 3d-web/                   3D ONLY, three.js helpers — imports libs/engine, libs/3d-engine, libs/web
│     ├─ voxelEnvThree          EnvMesh → BufferGeometry, orbit view   (today: libs/web/voxelEnvThree.ts)
│     └─ character/             pose, presets, buildCharacter, partStyle, species
│                               (today: apps/asset-voxel-rigger/web/client/)
│
├─ iso-game/                    THE GAME ENGINE (2D iso), web worker side — imports libs/engine only
│  ├─ core/                     message bus, shared types, contexts types (today: handlers/game/contexts.ts)
│  ├─ map/                      game map: gameTile, gameActions, object/, persistence/ (+ serverSync,
│  │                            loadMapConf — the fetch parts, today: libs/engine/map/sync.ts, source.ts)
│  ├─ world/                    runtime world, entities, DirectionTurner (today: render/anim/)
│  ├─ generators/               adapters only: apply a libs/engine generator's result to the map
│  ├─ render/                   canvas drawing, reads a narrow RenderView (no runtime/tools import)
│  ├─ tools/  features/         what a click or a message does
│  ├─ handlers/                 message handlers + gameAction()
│  ├─ runtime/                  worker, loop, services, state — the ONLY entry with protocol/
│  ├─ protocol/                 page ↔ worker types and client
│  └─ tests/                    layers (no cycle), protocol border
│     layer order: core < map < world < generators < render < tools < features < handlers < runtime
│
├─ iso-3d/                     THE 3D WORLD, on top of the 2D — nothing of the 2D imports it
│  ├─ game-world3d/             the 3D app: serve.ts, web/ (scene, chunks, actors, flora, mist…)
│  │                            runs iso-game through runtime/ + protocol/   (today: apps/game-world3d/)
│  ├─ bridge/                   wrappers over the 2D: game events → 3D scene data
│  ├─ tools/                    tools used ONLY by the 3D world
│  └─ serve3d.ts                mounts every 3D router + gives the 3D links of the app menu
│
├─ iso-config/                  ALL THE CONFIG — JSON only, no code, never imported
│  ├─ asset-sheet-editor/  asset-composer/  asset-manager/
│  ├─ asset-voxel-env/  asset-voxel-building/      (2D: they make sprite PNG)
│  ├─ generator-map/  generator-city/  generator-building/  generator-building-recipe/
│  ├─ generator-animation/      one folder per domain = the name of the app that edits it
│  └─ 3d-<name>/                configs read ONLY by the 3D (scene, light, mist, camera, rig presets…)
│                               a 2D config never holds a 3D-only setting
│
├─ apps/                        2D ENTRY POINTS — one folder per app, never imports another app
│  ├─ game-iso/                 the 2D game page + its serve.ts (mounts mapRouter, userRouter)
│  │                            (indexIsoThree.html, indexIsoThree_ref.html: deleted, owner's choice)
│  ├─ game-world/               saved worlds
│  ├─ asset-sheet-editor/  asset-composer/  asset-manager/
│  ├─ asset-voxel-env/  asset-voxel-building/  asset-voxel-rigger/
│  │                            voxel editors: 2D apps with an OPTIONAL 3D preview (dynamic import of
│  │                            libs/3d-web/); they open and save without it
│  ├─ generator-map/  generator-city/  generator-building/  generator-building-asset/  generator-animation/
│  ├─ home/
│  └─ other-tools/              kept as is (owner's choice); web/_archive/ skipped by the check
│     each app:  serve.ts · configFiles.ts · web/{index.html, main.ts, app.ts, api.ts, types.ts, ui/}
│                tests/ (may read real iso-config) · tools/ (CLI, deno task) · README.md
│
├─ data/                        every *.db and *.sql, kept in git
│                               (today: map_data.db, apps/map_data.db, map_data.session.sql, world_data/)
├─ img/                         asset-gen/ (sources), asset-opti/ (generated)
├─ documents/                   docs and reference pictures
└─ .agent/                      agent notes; cleaner/ = this goal, the skill, the plan, the check
```

## 3. Where each feature lives (one place per kind of code)

| Feature | Model / algorithm | Browser | Server | Config | Editor app | In the game |
|---|---|---|---|---|---|---|
| Terrain map | `engine/generator/map/` | `web/map/` | `server/map/` | `generator-map/` | `generator-map` | `iso-game/generators/` (adapter) |
| City | `engine/generator/city/` | `web/map/` | — | `generator-city/` | `generator-city` | `iso-game/generators/city/` |
| Building | `engine/generator/building/` | `web/asset/` | `server/building/` | `generator-building/`, `-recipe/` | `generator-building`, `generator-building-asset` | `iso-game/generators/building/` |
| Sprite sheets | `engine/asset/sheet/`, `composer/`, `manager/`, `tileIso/` | `web/asset/` | `server/asset/` | `asset-sheet-editor/`, `asset-composer/`, `asset-manager/` | the 3 `asset-*` apps | `iso-game/render/asset/` (loader) |
| Voxel env + building (2D sprites) | `engine/generator/voxelEnv/`, `voxelBuilding/` | 3D preview: `3d-web/voxelEnvThree` | `server/voxel/` | `asset-voxel-env/`, `asset-voxel-building/` | `asset-voxel-env`, `asset-voxel-building` | as sprites (`asset-manager`) |
| Character rig | `3d-engine/character/` | `3d-web/character/` | — | `3d-<name>/` if any | `asset-voxel-rigger` | — |
| **3D world** | `3d-engine/` | `3d-web/` | `iso-3d/serve3d.ts` | `3d-<name>/` | — | `iso-3d/game-world3d` (through `bridge/`) |
| Animation | `engine/generator/anim/` | `web/anim/` | `server/asset/` (builder) | `generator-animation/` | `generator-animation` | `iso-game/render/anim/` |
| Saved worlds | `engine/world/` | `web/map/` | `server/world/` | — (`data/`) | `game-world` | `iso-game/map/persistence/` |
| Config store | `engine/config/` + `engine/registry/` | `web/configClient` | `server/config/` + `server/registry.ts` | all | — | — |

## 4. Done when

- `check-deps.ts` → **0 broken links**, run by `deno test -A`.
- No `fetch`, `Deno.`, DOM or canvas in `libs/engine/` (except the vendored Isomer type).
- The root folders of `libs/web/`, `libs/server/` and `libs/engine/config/` name no domain.
- No app imports another app; only `game-iso` and `iso-3d/` reach `iso-game/`, through `protocol/` + `runtime/`.
- Delete `iso-3d/`, `libs/3d-*`, `iso-config/3d-*`: the 2D game, the 2D apps and the sprite pipeline still type-check, start and pass their tests.
- `three` is imported only in `iso-3d/`, `libs/3d-web/` and the 3 voxel editors.
- No code imports `iso-config/`.
- `iso-game/` has no import cycle.
- Each row of section 3 has exactly one place per column.

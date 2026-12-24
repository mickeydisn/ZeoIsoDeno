---
name: clean-structure
description: The Cleaner agent of ZeoIsoDeno. Keeps the workspace split into clean modules (libs, iso-game, iso-config, apps) with no cross link; the 3D is isolated on top of the 2D. Analysis and mechanical refactor work go to Haiku subagents. Use it before and after any move or refactor, when a new module or app is added, or when someone asks "where does this file go?", "clean the structure", "remove cross links".
---

# Cleaner: the structure of ZeoIsoDeno

This file is the **rules**. The target tree is in [STRUCTURE-GOAL.md](STRUCTURE-GOAL.md). The work still to do is in
[REFACTOR-PLAN.md](REFACTOR-PLAN.md). The check is
[check-deps.ts](check-deps.ts).

## 1. What the owner wants (user context)

> The goal of this agent is to clean the workspace and have all the work
> split by **module** and **app**. We have to make sure **no cross link**
> exists. `libs/` must not use any other part of the project. All
> `libs/engine/` are **generic modules**. `iso-game` is the **game engine**
> (2D first). `iso-config` stores **all the config in one place**. `apps` are
> the apps (the entry points). Each piece has a dedicated module, with no
> feature spread over several places.

In short:

- one job = one folder; a feature lives in one module, not in three;
- dependencies go **one way only** (down the table of section 2);
- an app is a thin entry point: it puts modules together, it does not hold
  code that another app needs;
- the game (2D, iso, canvas) is one engine; 3D or other views are apps built
  on the same `libs/`.

> **The 3D is isolated** (owner, 19/12/2026). The 2D game must run without
> the 3D. The 3D is built on top of the 2D: it may add modules or wrappers to
> use what the 2D uses, never the other way. What only the 3D version needs is in a folder
> named `3d/` (owner, 22/12/2026): `libs/3d/`, `iso-game/3d/`, and
> `iso-config/3d-*` for its configs. Its two pages are `apps/game-world3d/`
> (settings of the render) and `apps/game-3d/` (the game). A 2D
> config never holds 3D settings.

See section 2.3.

## 2. The target structure

The full target tree, folder by folder, and where each feature lives:
**[STRUCTURE-GOAL.md](STRUCTURE-GOAL.md)**. In short: `libs/` generic (`engine/` pure, `web/` browser, `server/` Deno), `iso-game/` the 2D game engine, `iso-config/` all the config as JSON, `apps/` one thin entry point per app, `data/` the databases.

### 2.1 Who may import whom

| From \ To            | libs/engine | libs/web | libs/server | iso-game | iso-config | apps |
|---|---|---|---|---|---|---|
| **libs/engine**      | lower layer only | ✗ | ✗ | ✗ | ✗ | ✗ |
| **libs/web**         | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| **libs/server**      | ✓ | ✗ | ✓ | ✗ | ✗ (reads files at run time) | ✗ |
| **iso-game**         | ✓ | ✗ | ✗ | ✓ (its layers) | ✗ (fetch at run time) | ✗ |
| **apps/<app>**       | ✓ | ✓ (web/) | ✓ (server side) | only `apps/game-iso` and `game-iso2`, only `protocol/` + `runtime/` | ✗ (reads through the store) | ✗ **never another app** |
| **webServer.ts**     | `config/paths` | ✗ | ✓ | ✗ | ✗ | ✓ (`serve.ts` only) |

Nothing in this table may import the 3D side (`libs/3d/`, `iso-game/3d/`), with
one exception: the voxel editors and `libs/3d/` (section 2.3).

### 2.2 The layers inside `libs/engine`

`L0 core < L1 iso, raster < L2 config < L3 asset, map, game < L4 generator < L5 world < L6 registry`
(`game` = the pure rules of the game, `libs/engine/game/`; it imports `core` only.)

A domain imports only domains of a **lower** layer. Two domains of the same
layer never import each other. If two domains need each other, the shared
part goes down a layer (often into `core/` or a `types.ts`), or the wiring
goes up into `registry/`.

### 2.3 The 3D side: isolated on top of the 2D

```
libs/3d/                 generic 3D: characters, light and sky, voxel models in three.js, the render config
iso-game/3d/             the 3D side of the game engine, next to render/ (2D): scene, chunks, plants, buildings, player
iso-config/3d-<name>/    configs read ONLY by the 3D (3d-render: ground, light, effects)
apps/game-world3d/       the settings of the 3D render, with a free camera. Not the game.
apps/game-3d/            the game in 3D: no setting of the render, no editor
libs/web/gameUi/         the game's screen (bag, build list, menus, keys, saves): no 3D, for any version of the game
```

The game page gives the screen what it draws through two interfaces of
`libs/web/gameUi/stage.ts` (`GameStage`: the world drawn, `GameHost`: the game)
and `useBuildModels` (pictures of the buildings). An iso page can do the same.

The one-way rule: **3D → 2D, never 2D → 3D.**

| From \ To | libs/engine | libs/web, libs/server | libs/3d | iso-game | iso-game/3d |
|---|---|---|---|---|---|
| **2D** (libs/, iso-game/, apps/) | as 2.1 | as 2.1 | ✗ (except the 3 voxel editors, below) | as 2.1 | ✗ |
| **libs/3d** | ✓ | ✗ | ✓ | ✗ | ✗ |
| **iso-game/3d** | ✓ | ✗ | ✓ | ✓ | ✓ |
| **apps/game-world3d, apps/game-3d** | ✓ | ✓ | ✓ | only `iso-game/3d` | ✓ |

What is 2D and what is 3D:

- **The test:** delete `libs/3d/`, `iso-game/3d/`, the two 3D apps and `iso-config/3d-*`. The 2D
  game, the 2D apps and the sprite pipeline must still type-check, start and
  pass their tests. Whatever breaks was a 2D → 3D link.
- **Voxel is a 2D asset source.** `libs/engine/asset/voxelEnv`, `libs/engine/generator/voxelBuilding`
  and the configs `asset-voxel-*` make the 2D sprite PNG (`VoxTree`,
  `vb_*.png`) with pure code, no three.js: they are **2D** and keep their
  names. The 3D world may read the same models directly.
- **The voxel editors stay in `apps/`** (`asset-voxel-env`,
  `asset-voxel-building-kit`, `asset-voxel-rigger`, owner's choice 19/12/2026).
  Their three.js preview is an **optional module** from `libs/3d/`,
  loaded with a dynamic `import()`: without it the editor still opens and
  saves. They are the only 2D code allowed to import `libs/3d/` and
  `three`.
- **three.js** (`import ... from "three"`) only in the `3d/` folders,
  the two 3D pages and the 3 voxel editors.
- **The 2D server does not need the 3D.** `webServer.ts` mounts the two 3D
  pages only if they are there.
- **Configs.** A config read only by the 3D goes in `iso-config/3d-<name>/`
  (domain id `3d-<name>`). A 2D config (`asset-*`, `generator-*`) never holds a
  3D-only setting (camera, light, mesh, mist, 3D scale...): split it into a
  `3d-<name>` config that points to the 2D one by name.
- A 3D feature that needs something from the 2D adds a helper in its `3d/`
  folder; it never edits the 2D code to know about the 3D. If the 2D game must
  send new data, add a generic event to `iso-game/protocol/` (useful to any
  view), never a 3D event.

## 3. The rules (each one is checked by `check-deps.ts`)

| Rule | Text |
|---|---|
| **R1** | `libs/` never imports `iso-game/`, `iso-config/` or `apps/`. Tests included: a lib test uses its own `tests/fixtures/`, never imports a real config. A check of the real files ("every config compiles") reads them at run time through `libs/engine/config/tests/realConfig.ts`. |
| **R2** | `libs/engine/` imports nothing outside `libs/engine/` and stays pure (no `Deno.`, DOM, `fetch`, canvas). |
| **R3** | `iso-game/` imports only `iso-game/` and `libs/engine/`. |
| **R4** | An app never imports another app. Code two apps need moves to `libs/`. |
| **R5** | Only the game pages reach the game: `apps/game-iso` and `apps/game-iso2` (relative imports only, never `@game-page/`) through `iso-game/protocol/` and `iso-game/runtime/`, the two 3D pages through `iso-game/3d/`. An editor that needs game code means that code belongs in `libs/engine/`. |
| **R6** | No code `import`s a file of `iso-config/`. Configs are read at run time (config store on the server, `fetch` in the page or the worker). Only an app's own tests may read real configs. |
| **R7** | `libs/web/` and `libs/server/` never import each other. |
| **R8** | Inside `libs/engine/`, the layer order of 2.2. |
| **R16** | 3D → 2D, never 2D → 3D (table of 2.3). Only the voxel editors may import `libs/3d/`. `libs/tests/no_3d_test.ts` follows the real imports. |
| **R17** | `three` is imported only in the `3d/` folders, the two 3D pages and the 3 voxel editors. |

Rules the script cannot see, check them by hand:

- **R9 one feature, one place.** A feature (map generation, city, building,
  voxel env, character rig...) has its model and algorithm in ONE
  `libs/engine/<layer>/<domain>/`, its browser widgets in ONE
  `libs/web/<domain>/` if shared, its server code in ONE
  `libs/server/<domain>/` if shared, its config in ONE `iso-config/<domain>/`,
  and its editor in ONE `apps/<app>/`. No copy of a function anywhere else
  (`lerp`, `clamp`, `rng`, `hexToRgb`, PNG, iso shapes...).
- **R10 generic code knows no domain.** A generic module (`config/`,
  `libs/server/config/`, `libs/web/` root, `libs/server/` root) never names a
  domain. Lists of domains live in `libs/engine/registry/` (pure) and in the
  server's domain registration, each domain giving its own descriptor.
- **R11 generators are pure functions.** `(config, seed, readonly view) →
  result` in `libs/engine/generator/`. The game only has the adapter that
  applies the result (`iso-game/generators/`).
- **R12 no cycle** at file level, anywhere (`iso-game/tests/layers_test.ts`
  for the game; `deno info` for the rest).
- **R13 names.** An app folder, its mount and its menu id are the same name,
  with a prefix: `game-`, `asset-`, `generator-`, `tools-`. An `iso-config/`
  folder has the name of the app that edits it. No two folders with the same
  name and two meanings (`world`, `map`, `core`, `generator`).
- **R14 the root holds no code but `webServer.ts`**, and every data file
  (`*.db`, `*.sql`) lives in `data/` (kept in git, owner's choice).
- **R15 archives.** `_archive/` folders (e.g. `apps/other-tools/web/_archive/`)
  are kept as they are and skipped by the check; nothing outside an archive
  may import from one.

## 4. How the Cleaner works

### 4.0 Haiku subagents do the analysis and the mechanical work (required)

The owner's rule: the Cleaner **must** hand the analysis and the mechanical
parts of a refactor to **Haiku subagents**. The main agent plans, decides
and checks; it does not read hundreds of files itself.

| Who | Does |
|---|---|
| **Main agent** | runs `check-deps.ts`, picks the step, writes the brief of each subagent (files, target paths, rules), reviews the diff, runs the proofs (5.), commits, updates the plan |
| **Haiku subagent** (`Explore`, model `haiku`), read-only | every analysis: who imports a file, which symbols are used, is a file pure, list a folder's files and roles, find copies of a function |
| **Haiku subagent** (`general-purpose` or `developpeur`, model `haiku`) | every mechanical change: `git mv` a list of files, rewrite the imports that point to them, rename a symbol, split a file along lines the brief gives, move tests to fixtures |

How to brief a Haiku subagent:

- one small, closed job per subagent (one step or one row of the plan), with
  the exact files, the exact target paths and the rules it must not break;
- independent jobs run **in parallel**, in the same message;
- it must not change behaviour, delete data, or commit; it returns the list
  of files it changed and anything it was not sure about;
- the main agent always checks its work (diff, `deno check`, tests,
  `check-deps.ts`) before the commit. A Haiku result is never taken as true
  without this check.

Keep for the main agent (or a stronger model): design choices (where a
domain goes, how to invert a dependency), anything the owner must decide,
and a job a Haiku subagent failed twice.

1. **Measure.** `deno run --allow-read .agent/cleaner/check-deps.ts` lists the
   broken links (`--all` or `-v` for the full graph). Also run
   `deno test -A` and `iso-game/.agent/check-border.sh`.
2. **Pick ONE step** of `REFACTOR-PLAN.md`, the first one not done. A step
   is small: one move, one split, one inversion. Send its analysis to a
   Haiku `Explore` subagent (4.0).
3. **Move with git** — done by a Haiku subagent from the main agent's brief (4.0). `git mv` the files (history kept), then rewrite the
   imports. Prefer the aliases (`@iso-engine/`, `@iso-game/`). Add a new alias
   in `deno.json` only for a top-level module (e.g. `@game-page/` for
   `libs/web/`).
4. **Never change behaviour** in a structure step. A move is a move; a fix
   is another commit.
5. **Prove it.** `deno check` on the moved files and their importers,
   `deno test -A`, `check-deps.ts` (the count must go DOWN, never up), and
   open the app(s) touched (`deno task start`, then the app's mount).
6. **Write it down.** Tick the step in `REFACTOR-PLAN.md`, update the docs
   that name the old path (`AGENT.md`, `apps/.agent/app-builder/AGENT.md`,
   `iso-game/.agent/AGENT.md`), one commit per step.

### Where does a new file go? (decision list)

0. Used ONLY by the 3D world? → `libs/3d/` (generic), `iso-game/3d/` (the game's),
   `iso-config/3d-<name>/` (config). Then stop: the steps below are for the 2D.
1. Pure, no DOM, no Deno, no fetch, and could serve another project? →
   `libs/engine/<lowest layer that fits>/`.
2. Needs the browser (DOM, canvas) and used by 2+ apps? →
   `libs/web/` (root if generic, `<domain>/` if not).
3. Needs Deno (files, routes, db) and used by 2+ apps? → `libs/server/`.
4. Game state, game loop, game rendering, worker message? → `iso-game/`.
5. Data a person edits or a tool writes? → `iso-config/<domain>/` (JSON).
6. Used by one app only? → `apps/<app>/`.
7. Old, unused, or a copy? → delete it (git history keeps it).

### Do not

- Do not delete, untrack or rewrite data (`*.db`, `iso-config/*.json`,
  `img/`) without the owner's yes.
- Do not move `iso-config/` files without updating `libs/engine/config/paths.ts`
  and the config domains in the same commit.
- Do not let a 2D file learn about the 3D (an `if (is3d)`, a 3D field in a 2D
  config, a 3D event in the protocol): the 3D wraps the 2D from its `3d/` folder.
- Do not add a rule exception to `check-deps.ts` to make it pass; fix the
  code or write the exception in `REFACTOR-PLAN.md` with its reason.

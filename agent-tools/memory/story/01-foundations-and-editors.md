# Foundations and editor apps (2026-02 to 12-20)

## February to August
Isometric tile game in Deno and TypeScript: map drawing in a web worker, tool menu (terrain, colour, asset
pickers, building placement), first building editor, then refactors of state, handlers and entities.
Sessions are not recorded; see the git log.

## 12-12 to 12-15: the editors
- Old HTML tools rebuilt as Deno apps behind one server: building generator (wave-collapse style grow and
  close), asset composer, sheet editor (starts at cell modifiers: the cutting step was not needed), city and
  map generators, asset manager, game world. Shared code moved to a common library. Why: the owner wants one
  shared component and look, no copies.
- Tile configs moved from TypeScript modules to one JSON per sheet.
- Game World got one database per world; a bug had stored empty tiles.
- Player animations (walk, climb, idle, fall), sprite draw order, animation groups, a body-part
  recolouring tool.

## 12-16: structure and configs
- Folders renamed (`iso-engine`, `apps`, `libs`, `iso-config`; the engine later split into `libs/engine`
  and `iso-game`).
- One config store and pipeline: change upstream rebuilds downstream, images included.
- Game menu reviewed: icons only, big tap areas, horizontal phone layout.

## 12-17: one map
- Decision: game, city editor and building editor use one map implementation in `libs/engine/map`; each
  picks a terrain source and a sync mode. Why: editors did not run on the game's real tiles. Separate
  adapters and a second map were rejected. City buildings were switched off; the player's placing stays.
- Plan and phases: `iso-game/.agent/builder/STORY_001.md`, reviews `Review_02.md`, `Review_03.md`.
- Layer tests (guard rails) added. Voxel rigger made an app.

## 12-18 to 12-20
- 3D world app with rigged characters and a city; procedural trees, rocks, plants.
- Building asset editor: weighted variants per tile, "keyR" now means the picture at rotation 0 (2 of 4
  turns were wrong).
- Building recipes compiled to configs (`apps/generator-building-graph/.agent/PLAN.md`).
- Structure goal and rules: `.agent/cleaner/`. The whole backlog became the "big plan" page.

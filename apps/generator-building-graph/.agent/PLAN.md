# PLAN: complex building layouts by recipe, and their looks

Request (apps/.agent/app-builder/HUMAIN.md): new, more complete layouts for
`generator-building` with rules (a corner never touches a corner, a door wall
never touches a corner, a 1-storey part touching a 2-storey part, tunnels
connected or not to the houses, one or more fence rings, ...). Then 2 or 3
looks (asset configs) per layout, drawn with the `img/asset-opti/banana3` sheets.
Don't write them by hand: find a method.

Status: **plan only, nothing built yet.** Questions answered (section 7):
every option is **per recipe**: some layouts use it, some don't. 10 layouts,
5 themes.

---

## 1. What the problem really is

A layout is an edge-label tile set (a WFC):

- a tile = 4 edge labels `[N, E, S, W]`, used in its 4 rotations
  (`generate/faces.ts`);
- two tiles can sit side by side only if their two facing labels are a pair of
  `faceLinks` (`generate/tileset.ts` turns this into bitsets);
- a label is `<layer>_<type>`: `H_l`, `H_r` (along a wall, with a direction),
  `H_out` (the outside), `H_outD` (a door), `H_eq` (the inside).

So **every adjacency rule is a rule on labels**. Today a house wall side is
`H_l` / `H_r` for the corner, the wall and the door wall alike: that is why a
corner can touch a corner (a 2-wide house) and a door can sit next to a corner.

To forbid "corner next to corner", the corner's along-sides need their own
labels (`H_l-c`, `H_r-c`) linked to the plain wall only. Add "door not next to
a corner" and the door wall needs its own labels too, then the links of every
pair must be re-thought. Add 2 storeys (H1, H2), the tunnel docks, 2 fence
rings: each feature **multiplies** the labels and links, and one wrong or
missing link gives cells that never close. By hand it does not scale and
cannot be checked. That is the "be smart" part.

### Things found in the code that the plan must respect

| Fact | Where | Consequence |
| --- | --- | --- |
| Edge type = text after the first `_` | `config/labels.ts` | New labels like `H_l-c` keep layer `H`. |
| 3D reads the type: `out`, `outD`, `l`/`r` (along), anything else = open | `libs/engine/generator/voxelBuilding/edges.ts` `sideKind` | `l-c` would be read as "open": the 3D needs the **base type** (part before `-`). |
| Edge colours are keyed by type | `config/colors.ts` | Same: use the base type. |
| Layer names: letters, digits, `-`, no `_` | `config/compose.ts` | Layers `H1`, `H2`, `F1`, `F2` are fine. |
| A file = layout + look; `<layout>_<look>.json`; the Building Asset Editor owns `variants`, `pick`, `empty`, `rgb`, `rgbT`, `sizes`, `layerTint` | `apps/generator-building-asset/README.md`, `assets/model.ts` (`keepDrawings`, `DRAWING_KEYS`) | A look = the layout file + drawing fields. Re-generating a layout must keep the drawing (reuse `keepDrawings`). |
| Every `*.json` of `iso-config/building-config/` is listed as a building | `configFiles.ts`, `check.ts` | Recipes and themes must live in **another** folder. |
| A check already exists: placement over many seeds per size | `assets/health.ts`, `deno task building:check` | Reuse it as the acceptance gate. |
| banana3 sheets: 4 directions × N rows (Wall-A/B 12, Roof-A/B/C/Dome 12, Fence-A/B/C 10, Walk-Door 6, Wall-Cube 7, TunnelPath 20, TunnelTJoin 10, TunnelCorner 5, TunnelDoor 4, TunnelXJoin 1), labels `Wall-A_005` | `iso-config/asset-manager/*.json` | A look picks `key` + `keyR` (direction) + `h` (storey). |
| Existing configs already hold good picks (e.g. `arcology_a` HouseWall = `Wall-A_002`/`004` at h 0..2 + `Roof-C_006`, keyR 1/3) | `iso-config/building-config/*.json` | Mine them to learn which row/keyR fits which tile role. |
| Uncommitted work in progress on voxel-building | `libs/engine/generator/voxelBuilding/`, `apps/asset-voxel-building/` | Touch only `sideKind` (one line) and agree on it. |

---

## 2. The solution: a recipe compiler

Write **what we want** (a short recipe), let code produce **the labels and
links**, then **prove** it with the generator.

```
recipe (20 lines of JSON)        theme (role -> banana3 assets)
        │                                  │
        ▼                                  ▼
  compileRecipe()  ── layout ──►  applyTheme()  ──►  <layout>_<look>.json
  (pure engine)                    (pure engine)          │
        │                                                 ▼
        └────────── audit: generate N seeds, check rules, health ──► report
```

### 2.1 Sockets, not labels

The compiler works on **sockets**: one per (tile kind, side). A socket says
what the side *is*: `{ layer: "H1", part: "corner", kind: "along", dir: "l" }`.

Compatibility is computed in 3 passes:

1. **Base rules** (always): along `l` meets along `r` of the same layer
   (keeps wall runs oriented); `in` meets `in` of the same layer; an `out`
   meets the `in`/ground of the layer around it (from the module nesting, see
   2.2); `X` meets `X`.
2. **Connectors** from the recipe add cross-layer pairs (tunnel end ↔ house
   door, H2 outside ↔ H1 inside, fence ring 2 outside ↔ ring 1 inside...).
3. **Rules** remove pairs: a rule is a predicate on two sockets,
   e.g. `noCornerCorner = (a, b) => a.part === "corner" && b.part === "corner"`.

The result is a symmetric relation `compat(socketA, socketB)`.

### 2.2 From sockets to the fewest labels (the smart part)

Two sockets that have **exactly the same compatible partners** can share one
label. So:

1. Give each socket its row of the `compat` matrix.
2. Group sockets with identical rows (partition by row, a hash map):
   one group = one label.
3. Name it `<layer>_<baseType>` for the biggest group of that type, and
   `<layer>_<baseType>-<part>` for the others (`H1_l`, `H1_l-c`, `H1_l-d`),
   so a human can still read it in the editor.
4. `faceLinks` = the pairs of groups with `compat` true (written once each).

This gives the **minimum** number of labels for the wanted rules, with no
missing or extra link, by construction. Adding a rule = adding one predicate;
the labels follow.

### 2.3 Modules (the parts a recipe is made of)

Each module is a function `(params) -> tile kinds with sockets + default weights
+ its grow phase`. Tile kinds reuse today's shapes and names so the existing
looks, the 3D and the editors still understand them.

| Module | Layer(s) | Tiles | Params |
| --- | --- | --- | --- |
| `ground` | X | X1..X4 | edge weights (keep 4/4/4/4/1, see README "no H tile") |
| `fences` | F1..Fn | corner, wall, gate (wall with an opening), in | `rings` 0..3; `nested` (ring in ring) or `single`; `gates` none / some / every ring |
| `yard` | FP + props `0` | corner, wall, in, prop | prop density |
| `house` | H1 (and H2, H3 when `storeys` > 1) | single, corner, wall, wallDoor, wallWindow, wallDock, innerCorner, step, in | `storeys`: `[1]`, `[1,2]`, `[1,2,3]`; `stack`: `none`, `core` (H2 grows inside H1: a tall core in a low base), `wing` (H1 and H2 side by side, joined by step walls) or `both` |
| `tunnel` | CL | end, path, corner, T, X | `connect`: `none` (tunnels only reach the yard), `door` (a tunnel end on the house door, `outD`), `dock` (a tunnel end only on a special tunnel door of the wall, `wallDock`, label type `outT`, 3D base type `outD`), `both` (door + yard) |

All these options are chosen **per recipe** (Gaïlen's answer): one layout can
forbid corner-corner and another allow it, one docks tunnels on doors and
another keeps them apart. The compiler and the audit handle any mix.

Nesting gives the base `out ↔ in` pairs: X ⊃ F1 ⊃ F2 ⊃ ... ⊃ FP ⊃ {H1, CL, 0};
`core`: H1 ⊃ H2.

### 2.4 Rule catalogue (first version)

| Id | Rule | User ask |
| --- | --- | --- |
| `noCornerCorner` | scope `outer` (outer corners only) or `all` (inner corners too); off when absent | yes, per recipe |
| `doorNotAtCorner` | a door wall never touches a corner | yes |
| `doorNotAtDoor` | two door walls never side by side | option |
| `gateNotAtCorner` | a fence gate never touches a fence corner | option |
| `stepWall` | where H1 meets H2, only the step tiles are allowed | yes (multi-storey) |
| `tunnelDock` | a tunnel end only on a house door (`connect: door`) | yes |
| `noSingle` | no 1×1 house (weight 0 / tile removed) | needed by `noCornerCorner` |

### 2.5 Static feasibility before any generation

Strict rules can make a layout impossible to close (example: `noCornerCorner`
+ `doorNotAtCorner` = a door wall needs at least 3 wall tiles between two
corners, so a house is at least 3 wide, at least 5 with a door). The compiler
checks, without generating:

- every socket has at least one partner (else: error, name the rule that
  killed it);
- every label can reach a null / X edge (reuse `config/graphCheck.ts`);
- the **smallest closed house** for each storey layer: brute-force the
  rectangles 1×1..6×6 with the tile set (tiny, exhaustive). Report it ("H1
  min 3×3, with a door 3×5") and warn if bigger than the smallest size's
  steps can grow.

### 2.6 The audit (the acceptance gate, automatic)

`auditLayout(cfg, recipe, seeds)`: runs the generator (as `assets/health.ts`
does) on N seeds × each size and reports:

- placed / failed seeds, unresolved cells, repairs used;
- **rule violations found in the grids** (must be 0: proves the compiler);
- per layer: cells, presence rate (house present ≥ 90 %, H2 present when
  asked, tunnel touching a door when `connect: door`);
- size spread (min / median / max cells).

A layout is kept only if the audit passes. A failing one prints which rule or
weight to change.

---

## 3. Layout catalogue: chosen by a matrix, not by hand

Axes: `fences` {0, 1, 2, 3 rings; nested / single; gates} × `storeys`
{[1], [1,2], [1,2,3]} × `stack` {none, core, wing, both} × `connect`
{none, door, dock, both} × `noCornerCorner` {off, outer, all} ×
`doorNotAtCorner` / `doorNotAtDoor` {off, on}.

`matrix.ts` compiles **every** combination, audits each one and writes the
table `.agent/MATRIX.md` (pass / fail, minimum house, cells, time per seed).
The 10 layouts below are then written as recipes, each with its own mix of
options, and each must pass the audit. If one fails, the matrix shows the
closest passing mix.

| Layout | Fences | Storeys / stack | Tunnels | Corner rules | Door rules | Idea |
| --- | --- | --- | --- | --- | --- | --- |
| `cottage` | 1, gate | [1] / none | none | `outer` | not at corner | one clean little house |
| `terrace` | 1 | [1,2] / wing | none | off | not at corner | low and tall houses side by side |
| `keep` | 2 nested | [1,2] / core | none | `all` | not at corner, not at door | a tall core in a low ring |
| `burrow` | 1 | [1] / none | door | `outer` | off | small houses, tunnels end on their doors |
| `bastion` | 2 nested, gates | [1,2] / core | both | `outer` | not at corner | fortified, tunnels to doors and yard |
| `citadel` | 3 nested, gates | [1,2,3] / core | dock | `all` | not at corner, not at door | stress test: everything on |
| `hamlet` | 1, gates | [1] / none | none | off | not at door | many small houses in one yard |
| `manor` | 2 nested | [1,2] / both | none | `outer` | not at corner | big house: tall core + tall wing |
| `warren` | 0 | [1] / none | dock | off | off | tunnel network, small labs on tunnel docks |
| `outpost` | 1 single, no gate | [1,2] / wing | both | `all` | not at corner | compact base, tunnels everywhere |

Existing files are **not** changed. New files only.

---

## 4. Looks: themes applied by code

### 4.1 banana3 catalogue (once)

`iso-config/generator-building-recipe/banana3-roles.json`: for each **role**
(`wall`, `wallWindow`, `wallDoor`, `corner`, `innerCornerRoof`, `roof`,
`roofCorner`, `roofIn`, `fenceWall`, `fenceCorner`, `fenceGate`, `tunnelPath`,
`tunnelCorner`, `tunnelT`, `tunnelX`, `tunnelDoor`, `cube`, `dome`, `walkDoor`)
the rows that fit and their `keyR` per tile turn.

Filled in two ways:

1. **Mined**: read every existing config, group the assets by tile name
   (HouseCorner, HouseWall, T6/T7 fences, T13..T17 tunnels), keep `key`,
   `keyR`, `h`. These are already verified by eye.
2. **Checked by eye** for the rows never used yet: contact sheet of each PNG
   (one image per sheet, rows numbered) generated by a script, then the role
   of each row noted. Only the missing rows need this.

### 4.2 Themes

`iso-config/generator-building-recipe/themes/<theme>.json`: role → sheet
family + options, e.g.

| Theme | Walls | Roofs | Fences | Tunnels | Tint |
| --- | --- | --- | --- | --- | --- |
| `timber` (a) | Wall-A | Roof-A | Fence-A | TunnelPath | warm |
| `stone` (b) | Wall-B | Roof-B | Fence-B | TunnelPath / TJoin | grey |
| `tech` (c) | Wall-A + Wall-Cube | Roof-C | Fence-C | all tunnel sheets | cold (`layerTint`) |
| `colony` (d) | Wall-B + Wall-Cube | Roof-B glass / panel | Fence-B | TunnelPath + TunnelXJoin | white / pale blue |
| `frontier` (e) | Wall-B | Roof-C | Fence-C | TunnelPath + TunnelCorner | rust / sand |

Each layout gets **3 looks** among the 5 themes, chosen to fit it (for
example `cottage`: timber, stone, frontier; `warren`: tech, colony, frontier;
`citadel`: stone, tech, colony). The pairing is a table in the recipe file
(`looks: ["timber", "stone", "frontier"]`), so 10 layouts × 3 = 30 files.

`applyTheme(layout, theme, seed)` writes each tile's `variants`:

- storeys: a tile of layer Hk gets k wall assets at `h` 0..k-1, then its roof
  at `h` k (as in `arcology_a`); windows/doors only on the walls that have an
  `out`/`outD` side;
- 2–4 weighted variants per tile from the theme's rows (variety without hand
  work), `pick: "building"` for walls/roofs so one house stays coherent;
- `sizes` from the layout's grow steps (small / medium / large), `layerTint`
  from the theme;
- files `<layout>_a.json`, `_b.json`, (`_c.json`), `game: true`.

A look edited later by hand in the Building Asset Editor is not overwritten:
the tool skips a look file whose drawing differs from what the theme would
give, unless `--force`.

---

## 5. Where the code goes

```
libs/engine/generator/building/recipe/       (pure, no Deno)
  types.ts        Recipe, Socket, Rule, Theme
  modules.ts      ground, fences, yard, house, tunnel
  rules.ts        the rule catalogue (predicates)
  compile.ts      sockets -> compat -> label groups -> BuildingConfig
  feasible.ts     static checks + smallest closed house
  audit.ts        generate N seeds, rule violations, stats
  theme.ts        applyTheme (role -> variants, storeys, sizes, tint)
  mine.ts         read existing configs -> role priors
libs/engine/generator/building/tests/
  recipe_compile_test.ts   labels minimal, links symmetric, each rule really forbids
  recipe_audit_test.ts     0 violation on fixed seeds, golden counts
iso-config/generator-building-recipe/        (new conf dir, constant in config/paths.ts)
  recipes/<layout>.json
  themes/<theme>.json
  banana3-roles.json
apps/generator-building-graph/tools/
  recipes.ts      CLI: compile + audit + write layouts and looks
  matrix.ts       CLI: every axis combination -> audit table (markdown)
  contactSheet.ts CLI: numbered PNG of a banana3 sheet (for 4.1)
deno.json         tasks building:recipes, building:matrix
```

Small changes outside:

- `voxelBuilding/edges.ts` `sideKind` and `config/colors.ts`: use the base
  type (`l-c` → `l`). One line each, with a test.
- `config/paths.ts`: `BUILDING_RECIPE_DIR`.

Later, optional: a "Recipe" section in the Building Config Editor (edit a
recipe, see the compiled labels and the audit). Not in this first plan.

---

## 6. Steps and gates

| # | Step | Gate (must be true before next step) |
| --- | --- | --- |
| 0 | Agree on this plan (questions in section 7) | done 19/12/2026 |
| 1 | `types.ts`, `modules.ts` (house H1 + ground + 1 fence + yard), `compile.ts` without rules | **done 19/12/2026**: same faces and links as `_preset-house` and `homestead_a`, nested rings OK; `recipe_compile_test.ts`, 64/64 building tests green |
| 2 | `rules.ts` + label grouping; `noCornerCorner`, `doorNotAtCorner` | **done 19/12/2026**: rules `noCornerCorner`, `noCornerCornerAll`, `doorNotAtCorner`, `doorNotAtDoor`, `fenceNoCornerCorner`; `feasible.ts` (`canFillRect`, `smallestRects`): 2×N impossible, min house 3×3, with a door 3×5; probe fence+yard+props+house, 20 seeds × 3 sizes: all placed, house always there, for each rule mix (15→21 labels) |
| 3 | `audit.ts` + `feasible.ts` | **done 19/12/2026**: `auditRecipe` / `auditLayout` / `auditText` (rule violations, link errors, label mismatches, unresolved, repairs, layer presence, ms/seed). Negative control: the same layout compiled without its rules → 332 violations found. Strict rules left knots (1–5/40 seeds unresolved, hand configs: ~0): new close-phase option `repairRadius` (engine, default 3 = unchanged) + `STRICT_CLOSE` (edgeDistance, radius 5) → cottage **0 unresolved in 240 buildings**, house 100 %. 71/71 tests |
| 4 | storeys (`core`, `wing`), fences n rings + gates, tunnel `connect` | **done 19/12/2026**. No new edge type: a gate / dock is an `outD` side with its own part, the compiler splits the label (`F2_outD`, `H_outD-dock`). Core = house `in` a house (its `out` meets `eq`); wing = `touch` (`out`↔`out` between house layers, not doors); tunnel `connect` = extra / removed pairs (`allow`, `forbid` in modules.ts). Audit 40 seeds × 3 sizes, all **PASS, 0 violation**: core, wing (touch 91–100 %), core+wing, gates (2 rings), tunnel door / dock / both (touch 55–100 %). Audit: contacts (share of buildings with both layers where they touch), unresolved tolerance 2 % of all seeds. `STRICT_CLOSE` now radius 6, 600 steps. 77/77 tests |

**Tuning learnt in step 4 (use in the recipes):**
- tunnels: sizes ≥ 50 / 80 / 120 (36 is too small for house + tunnel), weights `door`/`dock`/`end` 80, CL grow `focus`;
- `connect: both` touches the houses less (55 % small): fine for "tunnels everywhere", not for "tunnel to every house";
- core + wing: give H2 at least 15 grow steps (10 → H2 in 88 % only);
- `X` tiles in 0–70 % of the buildings: normal (ground left inside the margin).
| 5 | `matrix.ts`: all combinations → table; write the 10 recipes | **done 19/12/2026**. Layouts are **axes** (`recipe/axes.ts`: fences, gates, storeys, tunnel, corners, doors, fenceCorners, houses) → `recipeFromAxes` (modules, rules, phases, sizes, close). Matrix = **all-pairs design** (`recipe/pairwise.ts`, 28 sets instead of 9 600) → `deno task building:matrix` → `.agent/MATRIX.md`: 5/28 at first, **25/28** after the fixes it showed. Catalogue `iso-config/generator-building-recipe/catalogue.json` (10 layouts as axes + 3 looks each) → `deno task building:recipes`: **10/10 PASS, 40 seeds × 3 sizes, 0 violation**. 81 + 26 tests green |

**What the matrix taught (step 5):**
- a core grown after its house finds the inside full (core / tower 0/16): the building now **starts on the core's inside** (`recipe.start` → `startTileOptions`) and grows inside out (H3 → H2 → H) → H2 / H3 in 100 %;
- the close margin must hold every ring outside a house: `margin = fences + 2` (3 rings with margin 2 left cells unresolved);
- the residual knots (~8 % of strict seeds) are spread over every layer; more repair tries did not help (23 → 19 / 288, +50 % time, removed). Fix: new optional `BuildingConfig.retryUnresolved` (default 0 = old configs unchanged): `generateWithRetries` in place.ts tries more seeds and keeps the fewest unresolved; the audit uses it too;
- 15 more grow steps per fence ring beyond the first;
- known weak mix: 3 fences + tunnel dock + many houses + strict doors (house missing in 17–33 % of the small ones); not used by the catalogue;
- `houses: many` gives several houses only with few rings (hamlet 2–5, warren 2–5); with 2–3 rings it gives 1–2;
- `citadel` (everything on) costs 1.4–2.2 s per building: the slowest layout.
| 6 | `edges.ts`/`colors.ts` base type | **done 19/12/2026**: `baseEdgeType` (labels.ts, text before the first `-`), read by voxel `sideKind` (`H_outD-dock` = door, `H_l-corner` = along), `edgeColor` and the colour defaults of `normalize` (a split type gets its base's colour). Test: every catalogue tile has the **same 3D shape with and without its rules**. Old configs: unchanged (format test). 83 + 29 tests green |
| 7 | banana3 catalogue (mine + contact sheets) | **done 19/12/2026**: `iso-config/generator-building-recipe/banana3-roles.json`, 16 roles (house wall / corner / door / block, roof wall / innerCorner / corner / top, fence wall / corner / gate, tunnel path / corner / t / x / end), rows in styles (A, B, C, Dome, tags plain / window / grille / solar...). Evidence per role: **mined** (`recipe/mine.ts`: the hand-made looks sorted by face shape, the recipe shapes are the same at r0) and **silhouette** (`tools/banana3/silhouette.py`: keyR by matching the 4 direction masks to a row of known keyR; checked on the mined rows: same keyR, margins 0.2–0.7). Sheets are regular: walls / fences = wall, corner pairs (r1, r3); roofs = wall, inner corner, corner triples (r3, r3, r1). No gate sheet: the open arch Walk-Door_001. **To check on a render (step 8)**: TunnelTJoin keyR 1 (never drawn, a tube is too symmetric to tell), TunnelCorner 2–4 keyR 1. 85 tests green |
| 8 | 5 themes + `applyTheme`; write the 30 files `<layout>_a/_b/_c.json` | **done 19/12/2026**. `recipe/theme.ts` (`applyTheme`: a wall per storey h 0..n-1 with the `ground` / `upper` tags, the roof at h n, the door / dock on the ground floor, a block at the top storey of an inside tile, `pick: building` for walls, roofs, fences; tunnels and props per cell; `layerTint` by family). 5 themes in `iso-config/generator-building-recipe/themes/` (timber, stone, tech, colony, frontier). `deno task building:looks` wrote the **30 files** (a hand-edited look is kept unless `--force`; a second run writes 0). `deno task building:check` on the 30: **all ok** (10 seeds × 3 sizes). Render check in the Building Asset Editor (bastion_b, warren_a, cottage_a, citadel_c): walls, roofs, cores, tunnels, tints right; **TunnelTJoin keyR 1 and TunnelCorner 2–4 keyR 1 confirmed** on the 4 turns. Fixed on the way: `apps/generator-building-asset/check.ts` failed on Windows (`URL.pathname` → `fromFileUrl`). 116 tests green |
| 9 | Final check: all tests, `building:check`, open files in the editors | **done 19/12/2026** (step 8 row). Not done: opening the new looks in the 3D voxel-building app (its looks are made per building by its own tool). Nothing committed yet |

---

## 7. Decisions (Gaïlen, 19/12/2026)

1. Storey stack (`core`, `wing`, both): **depends on the config**: a recipe option.
2. Corner rule scope (outer / all): **depends on the config**.
3. Tunnel ↔ house (door / special dock): **depends on the config**; both kinds exist.
4. Fences (nested rings, gates): **depends on the config**.
5. Names: the 6 proposed **+ 4 more** → `hamlet`, `manor`, `warren`, `outpost` (section 3).
6. Looks: `timber / stone / tech` **+ 2 more** → `colony`, `frontier` (section 4.2).
7. (20/12/2026) **Roof-Dome is never used**: out of `banana3-roles.json` (no `roof.top`, the
   `top` theme option is gone: inside tiles are flat blocks), of the themes and of the
   hand-made buildings. Roof-B rows are listed by roof type (wall, inner corner, corner) in
   the Asset Manager and tagged `plain / panel / hatch / glass` in the roles.
8. (20/12/2026) **12 layouts × 4 looks**: `stronghold` and `compound` added (both PASS,
   40 seeds × 3 sizes); 3 more themes `solar`, `hazard`, `glass`; each layout has a 4th
   look (`_d`). Each hand-made family got one more look (restyled rows + layer colour).

## 8. Risks

- Strict rules + small sizes → no house on many seeds. Answer: the feasibility
  report gives the minimum house; sizes get at least that many grow steps.
- More labels → slower generation? Bitsets per face: a few more faces is
  cheap; measured by the audit (time per seed).
- Game code may read tile **names** (`HouseWallDoor`...): keep today's names
  for the same roles, new names only for new tiles (`HouseWallWindow`,
  `HouseStep`, `FenceGate`). Grep `iso-game/` before step 1.
- voxel-building is being written in parallel: change `sideKind` only after
  agreeing, in one small commit.

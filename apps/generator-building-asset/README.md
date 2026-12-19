# Make a new building

A building is one file, `iso-config/generator-building/<layout>_<look>.json`:

- **layout**: how it grows. Its phases, tile weights and sizes. Edit it in the
  Building Config Editor (`/generator-building/`).
- **look**: what it draws. The assets of each tile, layer colours and storeys.
  Edit it in the Building Asset Editor (`/generator-building-asset/`).

Two files with the same layout and a different letter (`townhouse_a`,
`townhouse_b`) grow the same way but look different.

## Another look of a building (most common)

1. In the Building Asset Editor, open the building, for example `townhouse_a`.
2. Click **+ New look** (under the building list). This creates `townhouse_b`, a copy, and opens it.
3. Change what it looks like. The right menu has two tabs: **Whole building**
   (the look of every tile at once) and **Tile** (one tile type):
   - **Whole building → Layers → Colour**: one colour change for a whole layer. For example,
     H (the house) to sand.
   - **Whole building → Layers → − / +**: one storey less or more on every tile of the layer.
     The roofs move up with it.
   - **Tile**: pick a tile type on the left, or click a cell of the building,
     then change its assets (walls, roofs, fences, decorations). A tile type
     with nothing drawn shows **+ Pick the first asset**.
4. **Whole building → Check → Run check**. It places the building with 20 seeds at each size.
   Fix any warning it shows.
5. Click **Save**.

## A new layout

1. Open the existing building closest to what you want, then click
   **New layout…** and give it a new name ending in `_a` (`barn_a`).
2. Click **Edit layout ↗** to change the phases (what grows first, how many
   steps) and the tile weights.
3. Back in the asset editor, go to **Whole building → Sizes** and click **Small / medium /
   large**, or type your own sizes.

Undo / Redo are at the start of the second header row (Ctrl+Z / Ctrl+Y). Every
key is listed in **Whole building → Keys**.
4. Change the look as above, then **Check** and **Save**.

### Which layout to start from

| Start from | You get |
|---|---|
| `shed_a` | Simple: one small house and a fenced yard |
| `homestead_a` | Medium: one house and a big yard |
| `townhouse_a` | Complex: houses with two storeys, a tunnel |
| `arcology_a` | Very complex: blocks with several storeys, corner towers, tunnels |

## Common problems

- **The check says "no H tile"**: on some seeds the building grows no house,
  because its steps went to the yard first. Lower the weights of the outside
  tiles in the layout editor (T1–T5: about 4, and 1 for the last one), or
  give the smallest size more steps.
- **A wall or roof faces the wrong way**: in the Tile tab, select the asset,
  then click the picture that fits (**Facing**), or one of each turn in the
  middle view.
- **A layer colour turns grey walls pink or green**: a hue change also
  changes greys that are slightly blue. Try other hues, or lower S.

## Check from the command line

```sh
deno task building:check                 # every building
deno task building:check shed_a shed_b   # only these ones
deno task building:check --seeds 40      # more seeds per size
```

It checks the asset names and the placement at each size. It exits with an
error when a building has a problem.

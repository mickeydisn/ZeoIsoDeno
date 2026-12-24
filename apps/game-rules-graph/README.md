# Tech tree graph (`/game-rules-graph/`)

The rules of the game (`iso-config/game-rules/`) as a graph: ages, items, recipes,
buildings, technologies, objectives... and the links between them.

## Open it
`deno task start`, then `/game-rules-graph/`.
Alone: `deno run -A apps/game-rules-graph/serve.ts` (port 8100, `PORT` overrides it).

## Use it
- On load: the buildings of age 1. Tick ages and types at the left (`All` / `None`).
- Three views, the last one chosen is remembered:
  - **Map** (default): one titled region per age, in age order. Inside it, dots sit on a grid: a
    column per production step (what is needed first on the left), related dots on neighbouring rows;
    dots with no drawn link are in a `No link` block. `Order by` (production step, type, name, most
    linked) reorders them inside the same regions. Links between ages are fainter; those through hidden
    nodes are dashed. Drag a dot to put it elsewhere in its region; `Reset layout` or another order puts
    all back. Names are whole, on one or two lines: all of them from zoom 0.7, further out those that find
    room, the most linked first. The legend is folded, bottom right. An age with at most 90 links of its own shows them all; in a bigger picture, those through
    materials used more than 12 times show on hover.
  - **Live graph**: a force simulation, with the same age regions (`Group by age`, on by default); neighbours follow a dragged dot, double-click pins,
    `Settings` for forces and sizes. Both kinds of links attract: `Data links` (weight 1) and `Hidden links`
    (0.25, divided by how many entries use the material; 0: none). At rest each node keeps one derived link only, through its most
    particular material.
  - **Columns**: the same nodes in layers.
- Hover or click a node: its links come in (blue) and go out (amber), the rest fades.
- **Local graph**: select a node, then `Focus` or key `F`: only it and its neighbours, depth 1-3,
  whatever the filters. `Back` or `Esc` returns. `Focus` beside the search does the same.
- Red or orange halo: a root error or warning. Dashed ring: only a consequence. `Problems only`
  keeps the problem nodes and their neighbours. Clicking an issue flies to its node.
- Edit fields and links in the right panel; Shift-click a second node to link the two.
  `New…` adds an item, recipe or technology. `Save` writes only the changed files.
- `Check tree` runs the analyzer (`libs/engine/game/rulesAnalysis`, tutorial steps included)
  through `web/analyzer.ts`; it also runs on load and after every edit.

## Where things live
- `web/model/`: graph, links table, derived links, the map (`regions.ts`, `labels.ts`), the simulation (`sim.ts`), the column layout, edits (pure, tested in `tests/graph_test.ts`)
- Loading and saving: the API of `apps/game-rules` (same checks, same file format)

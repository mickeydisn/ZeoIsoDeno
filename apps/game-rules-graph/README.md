# Tech tree graph (`/game-rules-graph/`)

The rules of the game (`iso-config/game-rules/`) as a graph: ages, items, recipes,
buildings, technologies, objectives... and the links between them.

## Open it
`deno task start`, then `/game-rules-graph/`.
Alone: `deno run -A apps/game-rules-graph/serve.ts` (port 8100, `PORT` overrides it).

## Use it
- On load: the buildings of age 1. Tick ages and types at the left (`All` / `None`).
- **Live graph** (default): drag dots and their neighbours follow, drag the ground to pan, wheel to
  zoom, double-click to pin. `Settings` (top left): forces, sizes, text fade, freeze, group by age,
  icons; kept in the browser. **Columns**: the same nodes in layers.
- A link may go through hidden nodes (a building makes what another one costs): display only. Each
  node keeps at rest the one through its most particular material; the others show on hover.
- Hover: a node and its neighbours light up (in blue, out amber), with the material names.
- **Local graph**: select a node, then `Focus` or key `F`: only it and its neighbours, depth 1-3,
  whatever the filters. `Back` or `Esc` returns. `Focus` beside the search does the same.
- Red or orange halo: a root error or warning. Dashed ring: only a consequence. `Problems only`
  keeps the problem nodes and their neighbours. Clicking an issue flies to its node.
- Edit fields and links in the right panel; Shift-click a second node to link the two.
  `New…` adds an item, recipe or technology. `Save` writes only the changed files.
- `Check tree` runs the analyzer (`libs/engine/game/rulesAnalysis`, tutorial steps included)
  through `web/analyzer.ts`; it also runs on load and after every edit.

## Where things live
- `web/model/`: graph, links table, derived links, the simulation (`sim.ts`), the column layout, edits (pure, tested in `tests/graph_test.ts`)
- Loading and saving: the API of `apps/game-rules` (same checks, same file format)

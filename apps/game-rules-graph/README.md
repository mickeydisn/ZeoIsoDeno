# Tech tree graph (`/game-rules-graph/`)

The rules of the game (`iso-config/game-rules/`) as a graph: ages, items, recipes,
buildings, technologies, objectives... and the links between them.

## Open it
`deno task start`, then `/game-rules-graph/`.
Alone: `deno run -A apps/game-rules-graph/serve.ts` (port 8100, `PORT` overrides it).

## Use it
- On load: the buildings of age 1. Tick ages and types at the left (`All` / `None`).
- **Map** (default): dots, coloured by type, bigger with more links, one region per age.
  **Columns**: the same nodes in layers, left to right, wrapped to the screen.
- A dashed link goes through hidden nodes (a building makes what another one costs). It is only
  drawn, never saved. In a big picture
  (more than 90 links), those through common materials (used more than 12 times) show on hover.
- Hover or click a node: its links come in (blue) and go out (amber), the rest fades.
- Red or orange halo: a root error or warning. Dashed: only a consequence. `Problems only` keeps
  the problem nodes and their neighbours. An issue about hidden nodes shows them for a moment.
- Edit fields and links in the right panel; Shift-click a second node to link the two.
  `New…` adds an item, recipe or technology. `Save` writes only the changed files.
- `Check tree` runs the analyzer (`libs/engine/game/rulesAnalysis`, tutorial steps included)
  through `web/analyzer.ts`; it also runs on load and after every edit.

## Where things live
- `web/model/`: graph, links table, derived links, map and column layouts, edits (pure, tested in `tests/graph_test.ts`)
- Loading and saving: the API of `apps/game-rules` (same checks, same file format)

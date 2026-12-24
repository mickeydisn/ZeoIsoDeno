# Tech tree graph (`/game-rules-graph/`)

The rules of the game (`iso-config/game-rules/`) as a graph: ages, items, recipes,
buildings, technologies, objectives... and the links between them.

## Open it
`deno task start`, then `/game-rules-graph/`.
Alone: `deno run -A apps/game-rules-graph/serve.ts` (port 8100, `PORT` overrides it).

## Use it
- Wheel to zoom, drag to pan. Filters at the left, search at the top.
- Click a node: its fields and links, upstream and downstream highlighted.
- Edit fields and links in the right panel; Shift-click a second node to link the two.
  `New…` adds an item, recipe or technology. `Save` writes only the changed files.
- `Check tree` shows the issues of the analyzer (`libs/engine/game/rulesAnalysis`, tutorial steps included),
  through `web/analyzer.ts`. It also runs on load and after every edit.

## Where things live
- `web/model/`: graph, links table, layout, edits (pure, tested in `tests/graph_test.ts`)
- Loading and saving: the API of `apps/game-rules` (same checks, same file format)

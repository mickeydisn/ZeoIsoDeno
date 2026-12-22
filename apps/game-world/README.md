# World editor, top view (`/game-world/`)

Opens a saved world, shows it from above and edits it with the tools of the game.

## Open it
`deno task start`, then `/game-world/`. Alone: `deno run -A apps/game-world/serve.ts` (port 8089).

## What was added
- `web/engineWorker.ts`, `web/engine.ts`: the same game engine as `game-iso`, one worker per open world
- `web/tools.ts`: the toolbar as plain data and pure functions (tested in `tests/tools_test.ts`)
- `web/render/topDown.ts`, `web/ui/`: the top view, the cell panel, the sync bar
- Notes: `.agent/`

## Reuse it
`EngineClient` (`web/engine.ts`) lets any page drive the engine through its
protocol: start a world, ask a region, click a tile.

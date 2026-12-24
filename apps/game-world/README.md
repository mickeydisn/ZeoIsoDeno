# World viewer (`/game-world/`)

Looks at the saved worlds from above. Read only: nothing in a save is written, moved or upgraded.

## Open it
`deno task start`, then `/game-world/`. The saves of the games live in the browser and belong to one address,
so use the main server (the same origin as the games). `deno run -A apps/game-world/serve.ts` (port 8089)
shows only the worlds saved on the server.

## What it shows
- Iso game 2: the games and autosaves of this browser, or an exported file ("Open a save file…").
  Buildings, villages, roads, rails, belts, canals, citizens, penned beasts, trains, places, player, land.
- Iso game and the server's worlds: the map engine saves changed tiles, not buildings. Built items that
  touch are shown as one structure; frozen tiles without items are roads; text boxes; plants.

Drag, wheel or pinch, + / -, F (fit), arrows, Esc. Hover: name. Click: card. Layers panel: switch off,
click a type to light it up. Search jumps to a thing.

## Code
`web/saves/` lists the saves (`SaveSource`), `web/world/openSave.ts` turns one into a world,
`web/map/` draws it, `web/ui/` the panels. Notes: `.agent/AGENT.md`.

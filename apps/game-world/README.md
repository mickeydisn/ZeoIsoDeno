# World Save (`/game-world/`)

Looks at the saved worlds from above, and manages their saves. The map is read only: looking writes nothing
in a game. The saves panel (`libs/web/saves/`) has three tables: Iso game 2 and Iso game (this browser: games
in progress, autosaves, named saves) and the files of the server (`iso-saves/`). Only its "Sync to server"
writes a file there; it goes to Git with the next commit. Clicking a save shows it, tells it in full and links
its map in `/generator-map/`.

## Open it
`deno task start`, then `/game-world/`. The saves of the games live in the browser and belong to one address,
so use the main server (the same origin as the games). `deno run -A apps/game-world/serve.ts` (port 8089) has
no saves API: it shows only what its own address holds in the browser.

## What it shows
- Iso game 2: the games of this browser and of `iso-saves/`, the autosave slots, or an exported file
  (the "Open a save file" icon keeps it in the browser).
  Buildings, villages, roads, rails, belts, canals, citizens, penned beasts, trains, places, player, land.
- Iso game (and the creation world of Iso game 2): the map engine saves changed tiles, not buildings. Built items that
  touch are shown as one structure; frozen tiles without items are roads; text boxes; plants.

Drag, wheel or pinch, + / -, F (fit), arrows, Esc. Hover: name. Click: card. Layers panel: switch off,
click a type to light it up. Search jumps to a thing.

Mondes de test (left column): the mayor's test rounds (`agent-tools/maire-equilibre/parties/runs/`), read only, by round;
each opens on the map and links to its report in `/game-mayor/` (tab Historique).

## Code
`web/saves/` reads the saves (`SaveSource`), `web/world/openSave.ts` turns one into a world,
`web/map/` draws it, `web/ui/` the panels. Notes: `.agent/AGENT.md`.

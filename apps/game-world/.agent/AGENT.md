# World (`apps/game-world/`)

A flat, top view of saved worlds (read only), with the panel that manages the saves. Read `apps/.agent/app-builder/AGENT.md` first.

## Rules
- This app's own code never writes a save (only the panel of `libs/web/saves/` does, on a click). No `gameStore()` / `useGamePrefix` (they repack old saves), no `GameSession`, no game worker
  (it syncs and saves). localStorage goes through `readOnly(...)`; IndexedDB is opened only for names listed by
  `indexedDB.databases()`, without a version, in "readonly" transactions. `tests/saves_test.ts` guards it.
- The game's look comes from `libs/web/gameUi/` (family colours, ground colours, path colours, plants, signs,
  building pictures): change it there, do not copy it here.

## Run and check
```sh
deno task start                        # /game-world/ on the main server
deno check apps/game-world/web/main.ts apps/game-world/serve.ts
deno test -A apps/game-world/tests libs/tests
```
In a browser, with a game of each sort saved: far, middle and near zoom, a card, the layers, the search,
900 px wide, no console error.

## Files
| File | Job |
| --- | --- |
| `web/saves/source.ts` | What a save is for the page (`SaveSource`, `SaveContent`) |
| `web/saves/iso2Saves.ts`, `browserWorlds.ts`, `serverWorlds.ts`, `allSaves.ts` | Lists and reads them |
| `web/saves/saveList.ts` | The list under the panel (autosave slots, server worlds) |
| `web/saves/panelSource.ts` | A line of the panel as a `SaveSource` |
| `web/world/openSave.ts` | The one entry: a save to its worlds |
| `web/world/gameWorld.ts`, `gameBuildings.ts`, `gameWays.ts` | A game of Iso game 2 |
| `web/world/tileWorld.ts`, `structures.ts`, `itemKinds.ts` | A world of saved tiles |
| `web/world/terrain.ts`, `plants.ts`, `query.ts`, `links.ts`, `config.ts`, `model.ts` | Land, plants, counts and search, links |
| `web/map/` | Camera, terrain cache, things, pointer |
| `web/ui/` | Layers, card |

`libs/server/world/worldFiles.ts` stays: the games and the 3D pages use its routes.
`iso-game/features/worldView/` was made for the former editor; no page uses it now.

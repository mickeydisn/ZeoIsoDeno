# Iso game 2 (`/game-iso2/`)

The game in 2D iso. Two pages, each with its own code and its own world.
**Do not touch the creation mode unless the user asks for it.**

| | Play | Creation mode (map tools) |
|---|---|---|
| Page | `web/index.html` | `web/create.html` (`/game-iso2/create.html`) |
| Code, in `web/js/` | `play/`, `ui/` | `main.ts`, `menu/`, `screen/`, `control/`, `hud/`, `main/`, `gameWorker.ts` |
| Minimap | `libs/web/gameUi/map/followMap.ts` | `web/js/page/hud/minimap.ts`, `minimapView.ts` (data: `iso-game/features/minimap/index.ts`) |

`web/js/page/hud/tooltip.ts` serves both. Panels and input of play: `libs/web/gameUi/`. World and drawing: `iso-game/`.

## Saves
- In the browser: `web/js/play/saveMenu/saves.ts`, `libs/web/saves/`.
- On the server (`iso-saves/`, only when asked): `libs/server/saves/routes.ts`, written by `libs/server/saves/store.ts`.

Server of the app: `serve.ts`. Tests: `tests/` (name the files).

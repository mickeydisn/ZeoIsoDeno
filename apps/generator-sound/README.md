# Sound Workshop (`/generator-sound/`)

Gaïlen's "Atelier de sons" (the page is in French): makes sound effects by calculation.
Pick a sound, draw its frequencies, set its layers, place sounds on a scene, export WAV or a .zip for a game.

- `web/sons.js`: the sound library. `web/ecran.js`: the screen. `web/branchements.js`: the export for games.
  `web/vrais-sons.js`: imported recordings (kept in the browser).
- The engine is not copied here: the page loads `libs/web/gameUi/sound/atelier/`, the one the game uses.
- What you make stays in the browser (localStorage). The page does **not** write `iso-config/game-sounds/`.

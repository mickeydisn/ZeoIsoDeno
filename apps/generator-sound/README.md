# Sound Workshop (`/generator-sound/`)

Gaïlen's "Atelier de sons" (the page is in French): makes sound effects by calculation.
Pick a sound, draw its frequencies, set its layers, place sounds on a scene, export WAV or a .zip for a game.

- `web/sons.js`: the sound library. `web/ecran.js`: the screen. `web/branchements.js`: the export for games.
  `web/vrais-sons.js`: imported recordings (kept in the browser).
- The engine is not copied here: the page loads `libs/web/gameUi/sound/atelier/`, the one the game uses.
- Tab **Sons**: the groups "Instruments" and "Dans le jeu" are the files of `iso-config/game-sounds/`. What you make
  stays in the browser until "Mettre dans le jeu", which writes the file the game reads. "Avant" plays the version kept.
- Tab **Musique** (`web/musique.ts`): the pieces `morceau-*.json`, tracks and slow curves over sections. An
  instrument is a recipe `ins-*.json` with its MIDI note. The game plays the same files with the same player
  (`libs/web/gameUi/sound/`: `piece.ts` notes and curves, `tones.ts` what to render, `stage.ts` WebAudio,
  `mixdown.ts` the same mix without WebAudio, for the WAV files and the tests).

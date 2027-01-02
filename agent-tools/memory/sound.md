# Sound and music

- Ambient music in the mood of Carbon Based Lifeforms: calm, slow ambient / psybient (12-25). Match the
  style, never copy or sample tracks; ask before downloading recordings.
- Fully synthesised, no recordings, inside `apps/generator-sound`: instruments and pieces are edited and
  saved there and the game uses those files. The app may be changed for this.
- The owner judges by ear: give WAV extracts or the listening page.
- Add a sound: `iso-config/game-sounds/<name>.json`, its name in `libs/web/gameUi/sound/catalog.ts`, and for a
  short one `SoundName` and a fallback in `libs/web/gameUi/sound/effects/effects.ts`.
- When it plays: rule events, `soundFor` in that `effects.ts`; interface, `sound.play(name)` calls in
  `libs/web/gameUi/play/`; steps and places, `libs/web/gameUi/play/world/soundScape.ts`.
- State (2026-12-30): sounds made (tools by tier, ambience, boats, monorail); whether the music has the wanted style is unsure.

# Display speed, night, effects

How to measure and its pitfalls: `../skills/measure-speed.md`.

## How the picture is built
- In light, medium and pixel art the picture is made of large px (snap: `onPx` in `iso-game/render/scene/camera/screen.ts`), then enlarged. Anything snapped
  to large px beside it trembles; the player is laid apart (`iso-game/render/scene/camera/slip.ts`).
- **Rounding judder** (saccade d'arrondi; 12-31): the finished picture was laid on whole px of the canvas, so an even walk went
  3.33, 3.33, 3.33, 2.67 px. Rule: pieces are placed on whole px of the picture, never the camera; the px part left moves the
  *finished* picture, all of it at once (`slide` in `sheets/pictureCanvas.ts`; in the shader of `effects/palette.ts` for pixel
  art, which only mixes the px across two of the art). A view still for 150 ms goes back on whole px, sharp.
  Never round the camera, nor blocks one by one after the slide: the first jumps, the second shifts them apart.
  Proof: `display-speed/scroll.ts` (`uneven` near 0) and `checks/pixelShift.ts` (`OK`).
- **Player behind something**: one soft window round him (`light/seeThrough.ts`), whatever is in front and in every look:
  what was painted before him is laid back over the rest. No block is chosen, none has an alpha for it. Only he opens it.
- **Snow, rain, petals, mist, fireflies** (12-31) have their place on the land, never on the screen: sizes are px at zoom 1 times
  the zoom (`life/falling.ts`), or they grow as the view goes far. What stands hides them, and they stop on roofs and
  crowns: `light/cover.ts` reads the heights map of the shadows (`tops.ts`), kept by day too when something flies (`air`).
  Pixel art: plain colours of the palette only, half seen ones turn mauve. Force a sky: `scroll.ts --mood={snow:1}`.
- Camera and player are sent with their time and drawn about one picture later, between two known places
  (`iso-game/render/scene/camera/glide.ts`).
- Long page work (rules tick, to-do line) goes after the picture is sent, one per frame (`libs/web/gameUi/play/screen/turns.ts`).
- A cache keyed on an object remade each tick never hits: check that caches hit.
- Spread heavy recomputes over several frames (12-29: a colour table froze 33 ms every 3 s at dusk).
- Lights and shadows are fixed to the world, not the screen, or they shake at each step.
- Light and shadow masks: half size, empty borders cut, identical ones stored once. After redrawing
  buildings run `deno task lights`.
- A kit whose JSON is rewritten with the same content is not redrawn by the server: POST
  `/api/config/build` with `{key, force:true}` (about 4 s each). A change of kit code also needs it.

## Looks the owner wants
- Stepped, dithered light fading to nothing; no visible circle or hard edge, also seen from far.
- Warm fronts against the light, darker night, more contrast.
- Grass like a soft carpet, not waves or stripes; crushed grass bends around the foot, no straight trail.
- Selection highlight on the ground only, light.
- Tree shadows follow the real shape, not a blob.
- Effects and shadows in every graphics version, not only pixel art.
- Calm from far: no flicker (lines drawn flat at eye height flicker less than lines hugging the ground).
- The game stays light on an idle view, a hidden tab and at launch.

## Dropped
Water reflections (not needed), pixel-art clouds (blotchy with few colours), rotating the whole map in
numbers for speed.

## State (2026-12-30)
Open: about 1 picture in 20 late on the age 7 save; tremble and lag at middle zoom with effects; pixel edges
flicker slightly when walking; phone not checked.

## Laying a tile in a big town (2026-12-31, age 7, 6600 path tiles)
The page rebuilds only the path pieces about what changed (`play/network/pathCache.ts`). Never mark every
bridge as changed: with 37 bridges it redid most of the town (network 51 ms a tile, now 23).
The rules, same town: the `path` action 19 to 5 ms, the step after it 32 to 22 ms (it finds the routes again). The path grid is updated
about the changed tiles only (`roads/carry.ts`, `CARRY.check = true` compares each one with a full build); the copy of the
state shares the records no action changes in place (`saves/clone.ts`). In the page the longest picture of a placing goes from 75 to 57 ms.
A plain step takes 8 ms, in the page too: 30 to 55 ms was read under Chrome's trace, which inflates it. Time the rules without a trace.
Check any speed work on the rules by the final state of saved games (`display-speed/ticks.ts` prints its hash) and of a mayor game.
While a line is drawn, the preview is asked at each frame: give the same `paths` object until it changes (`hand/paths.ts`), a new one has
all the courts and the network looked at again. Drawing 30 tiles: 73 late pictures before, 21 after (about 13 of them there without drawing).
A path is laid in one action at the release. A road two wide is works: in a big city the player's is laid whole, for one search of the routes.

## Placing buildings, rails, quarters in a big town (2026-12-31)
All gestures measured, before and after: `documents/audit-lenteurs-interface.md`. The step after a building went from 56 to 23 ms.
`roads/carry.ts` carries the grid when buildings come or go too, and keeps one grid per asker (path kinds and water): the page asks without rules
or land, and with one memory for all it chased away the grid of the rules, and the reverse. A bench of the rules alone did not show it: count
the hits in the page. To know only if an action is refused, use `refusalOf` (state.ts), not `reduce`.

The pauses of 100 to 230 ms in the first 15 s of a big save, and near a new village, were the ground of the 14 neighbour villages looked for on
the page thread, not the images (they are decoded elsewhere). Now looked for 4 ms a picture (`play/things/villages.ts`, `villageSteps` of land.ts)
and a new village lays only its own tiles. Left: the first 2 s after entering (land first drawn).

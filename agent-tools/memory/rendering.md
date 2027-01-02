# Display speed, night, effects

How to measure: [measure-speed](../skills/measure-speed.md).

## How the picture is built
- In light, medium and pixel art the picture is made of large px (snap: `onPx` in
  `iso-game/render/scene/camera/screen.ts`), then enlarged. Anything snapped to large px beside it trembles; the
  player is laid apart (`iso-game/render/scene/camera/slip.ts`).
- **Rounding judder** (saccade d'arrondi): laid on whole px of the canvas, an even walk went 3.33, 3.33, 3.33,
  2.67 px. Rule: pieces go on whole px of the picture, never round the camera (it jumps); the px part left moves
  the *finished* picture, all at once (`slide` in `iso-game/render/scene/sheets/pictureCanvas.ts`; for pixel art
  in the shader of `iso-game/render/scene/effects/palette.ts`, which only mixes the px across two of the art).
  Never round blocks one by one after the slide (they shift apart). A view still for 150 ms goes back on whole px,
  sharp. Proof: `agent-tools/display/scroll.ts` and `agent-tools/display/pixelShift.ts`.
- **Player behind something**: one soft window round him (`iso-game/render/scene/light/seeThrough.ts`), whatever
  is in front, in every look: what was painted before him is laid back over the rest. No block is chosen, none
  has an alpha for it. Only he opens it.
- **Snow, rain, petals, mist, fireflies** have their place on the land, never on the screen: sizes are px at zoom 1
  times the zoom (`iso-game/render/scene/life/falling.ts`), or they grow as the view goes far. What stands hides
  them, they stop on roofs and crowns: `light/cover.ts` reads the heights map of the shadows (`light/tops.ts`),
  kept by day too when something flies (`air`). Pixel art: plain palette colours only (half seen ones turn mauve).
- Camera and player are sent with their time and drawn about one picture later, between two known places
  (`iso-game/render/scene/camera/glide.ts`).
- Long page work (rules tick, to-do line) goes after the picture is sent, one per frame
  (`libs/web/gameUi/play/screen/turns.ts`). Spread heavy recomputes over several frames (a colour table froze
  33 ms every 3 s at dusk).
- A cache keyed on an object remade each tick never hits: check that caches hit.
- Lights and shadows are fixed to the world, not the screen, or they shake at each step.
- **Night of 2027-01-02**: lit windows come from the light masks (`apps/game-iso2/tools/lightMasks.ts` recognises the panes by their
  colour role; `deno task lights` after redrawn buildings), written in the faces picture (facing + 8) and lit without any lamp.
  How many shine by hour: `windowShare` in `iso-game/render/scene/light/mood.ts`. Look: `AMBER`, `PANE`, `HALO`, and `KEPT` (how much
  of the quarter's colour stays on walls, the ground keeps all) in `iso-game/render/scene/effects/lampPower.ts`; moon line: `RIM` in
  `nightPass.ts`. Fires breathe (`FLICKER`, mood.ts), smoke and sparks follow the gust of the trees (`life/wind.ts`, `life/sparks.ts`).
- A lamp carried by someone is the `beam` of its sprite; without `spread` it shines all round (the mayor's lantern).
- Light and shadow masks: half size, empty borders cut, identical ones stored once. After redrawing buildings run
  `deno task lights`.
- A kit whose JSON is rewritten with the same content is not redrawn by the server: POST `/api/config/build`
  with `{key, force:true}` (about 4 s each). A change of kit code also needs it.

## Big towns (age 7, 6600 path tiles; 2026-12-31)
A gesture over about 30 ms is seen. Figures before and after: `documents/audit-lenteurs-interface.md`.
- Windows: one question about many things (28 depots, 14 villages, every good of the bag) shares ONE graph, list or copy:
  `route()` without its last argument builds the whole graph again; `moveWhy` takes `tries`. A pause saves beside the page
  (`saveSoon`); leaving the game must stay on `save()`.
- Page: rebuild only the path pieces about what changed (`apps/game-iso2/web/js/play/network/pathCache.ts`).
  Never mark every bridge as changed (with 37 bridges it redid most of the town).
- Rules: the path grid is updated only about changed tiles and buildings (`libs/engine/game/roads/carry.ts`;
  `CARRY.check = true` compares each with a full build). Keep one grid per asker (path kinds and water): the page
  asks without rules or land, and one shared memory made page and rules chase each other's grid. A rules-only
  bench does not show it: count the hits in the page.
- A tick shares the records that time never changes (`libs/engine/game/saves/clone.ts`): code in a tick never
  changes a shared thing in place, it replaces it.
- To know only whether an action is refused, use `refusalOf` (`libs/engine/game/state.ts`), not `reduce`.
- Speed work on the rules must leave the final state of saved games (hash of `agent-tools/display/ticks.ts`) and of a
  mayor game unchanged.
- Time the rules without a Chrome trace (it showed 30 to 55 ms for a step of 8 ms).
- Preview of a drawn line is asked each frame: give the same `paths` object until it changes
  (`apps/game-iso2/web/js/play/hand/paths.ts`); a new one redoes all courts and the network.
- A path is laid in one action at the release. A road two wide is works: in a big city the player's is laid
  whole, for one search of the routes.
- Never look for the ground of the neighbour villages in one go on the page thread (it gave pauses of 100 to
  230 ms; images were not the cause): 4 ms a picture (`apps/game-iso2/web/js/play/things/villages.ts`,
  `villageSteps` of `libs/engine/generator/map/land.ts`), and a new village lays only its own tiles. Left: the
  first 2 s after entering (land first drawn).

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
Open: about 1 picture in 20 late on an age 7 save; tremble and lag at middle zoom with effects; pixel edges
flicker slightly when walking; phone not checked.
